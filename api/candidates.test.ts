import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleCandidatesRequest } from './candidates'

const originalEnvironment = { ...process.env }

function request(body: unknown, method = 'POST', contentType = 'application/json') {
  return handleCandidatesRequest(method, contentType, body, new AbortController().signal)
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
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_MODEL = 'test-model'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      choices: [{ message: { content: '{"candidates":[{"tone":"简洁关怀","content":"只有一个"}]}' } }],
    })))

    const response = await request({
      messages: [
        { sender: 'sales', content: '你好' },
        { sender: 'customer', content: '你好呀' },
      ],
    })

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'UPSTREAM_ERROR' } })
  })
})
