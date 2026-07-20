import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleCandidatesRequest } from './candidates'

const originalEnvironment = { ...process.env }

function request(body: unknown, method = 'POST', contentType = 'application/json') {
  return handleCandidatesRequest(method, contentType, body, new AbortController().signal)
}

function mockModelContent(content: string) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    choices: [{ message: { content } }],
  })))
}

function configureModel() {
  process.env.OPENAI_API_KEY = 'test-key'
  process.env.OPENAI_MODEL = 'test-model'
}

afterEach(() => {
  process.env = { ...originalEnvironment }
  vi.unstubAllGlobals()
})

describe('candidate replies api', () => {
  it('拒绝不是由顾客结尾的对话', async () => {
    const response = await request({ messages: [{ sender: 'sales', content: '你好' }] })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'INVALID_REQUEST', message: '最后一条消息必须来自顾客' },
    })
  })

  it('请求模型并返回三个去重候选回复', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_MODEL = 'test-model'
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      choices: [{ message: { content: '{"candidates":[{"tone":"简洁关怀","content":" 好呀 "},{"tone":"耐心解释","content":"可以"},{"tone":"自然跟进","content":"再见"}]}' } }],
    }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await request({
      messages: [
        { sender: 'sales', content: '最近用药还顺利吗？' },
        { sender: 'customer', content: '有点不舒服。' },
      ],
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ candidates: [
      { id: '1', tone: '简洁关怀', content: '好呀' },
      { id: '2', tone: '耐心解释', content: '可以' },
      { id: '3', tone: '自然跟进', content: '再见' },
    ] })
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer test-key' }),
        signal: expect.any(AbortSignal),
      }),
    )
    const upstreamCall = fetchMock.mock.calls.find(([url]) => url === 'https://api.openai.com/v1/chat/completions')
    const body = JSON.parse(upstreamCall?.[1]?.body as string)
    expect(body).toMatchObject({ model: 'test-model', stream: false, max_tokens: 768 })
  })

  it('为只包含域名的兼容服务地址补充 v1 路径', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_MODEL = 'test-model'
    process.env.OPENAI_BASE_URL = 'http://www.1314mc.net:1314/'
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      choices: [{ message: { content: '{"candidates":[{"tone":"简洁关怀","content":"回复一"},{"tone":"耐心解释","content":"回复二"},{"tone":"自然跟进","content":"回复三"}]}' } }],
    }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await request({ messages: [{ sender: 'customer', content: '您好' }] })

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledWith(
      'http://www.1314mc.net:1314/v1/chat/completions',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('拒绝上游返回的无效候选结构', async () => {
    configureModel()
    mockModelContent('{"candidates":[{"tone":"简洁关怀","content":"只有一个"}]}')

    const response = await request({
      messages: [
        { sender: 'sales', content: '你好' },
        { sender: 'customer', content: '你好呀' },
      ],
    })

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'MODEL_RESPONSE_INVALID', message: 'AI 返回的回复格式暂不兼容' },
    })
  })

  it.each([
    ['完整 Markdown JSON 代码块', '```json\n{"candidates":[{"tone":"简洁关怀","content":"回复一"},{"tone":"耐心解释","content":"回复二"},{"tone":"自然跟进","content":"回复三"}]}\n```'],
    ['外围说明中的平衡 JSON', '以下是结果：\n{"candidates":[{"tone":"简洁关怀","content":"包含 { 提醒 }"},{"tone":"耐心解释","content":"包含 \\"引号\\""},{"tone":"自然跟进","content":"回复三"}]}\n希望能帮到您。'],
    ['固定语气标签', '简洁关怀：回复一\n耐心解释: 回复二第一行\n回复二第二行\n自然跟进：回复三'],
    ['连续编号', '以下是三条建议：\n1. 回复一\n2、回复二\n3）回复三\n以上供参考。'],
    ['全角连续编号', '１．回复一\n２、回复二\n３）回复三'],
  ])('兼容%s', async (_name, content) => {
    configureModel()
    mockModelContent(content)

    const response = await request({ messages: [{ sender: 'customer', content: '您好' }] })

    expect(response.status).toBe(200)
    const payload = await response.json() as { candidates: Array<{ id: string; tone: string; content: string }> }
    expect(payload.candidates).toHaveLength(3)
    expect(payload.candidates.map(({ id, tone }) => ({ id, tone }))).toEqual([
      { id: '1', tone: '简洁关怀' },
      { id: '2', tone: '耐心解释' },
      { id: '3', tone: '自然跟进' },
    ])
    expect(payload.candidates[2].content).toBe('回复三')
  })

  it.each([
    ['普通散文', '建议先关心顾客的情况，再请顾客咨询医生或药师。'],
    ['只有两个编号', '1. 回复一\n2. 回复二'],
    ['存在第四个编号', '1. 回复一\n2. 回复二\n3. 回复三\n4. 回复四'],
    ['编号跳号', '1. 回复一\n3. 回复二\n2. 回复三'],
    ['缺少固定标签', '简洁关怀：回复一\n耐心解释：回复二\n回复三'],
    ['内容重复', '1. 相同回复\n2. 相同回复\n3. 回复三'],
    ['单条内容超长', `1. ${'长'.repeat(501)}\n2. 回复二\n3. 回复三`],
  ])('将%s归类为模型格式错误', async (_name, content) => {
    configureModel()
    mockModelContent(content)

    const response = await request({ messages: [{ sender: 'customer', content: '您好' }] })

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'MODEL_RESPONSE_INVALID' } })
  })

  it('上游非成功响应仍归类为上游错误', async () => {
    configureModel()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: 'bad gateway' }, { status: 500 })))

    const response = await request({ messages: [{ sender: 'customer', content: '您好' }] })

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'UPSTREAM_ERROR' } })
  })
})
