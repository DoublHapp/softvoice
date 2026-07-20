import { afterEach, describe, expect, it, vi } from 'vitest'
import { CandidateClientError, requestReplyCandidates } from './candidateClient'

describe('requestReplyCandidates', () => {
  afterEach(() => vi.restoreAllMocks())

  it('请求固定三条候选', async () => {
    const candidates = [
      { id: '1', tone: '简洁关怀', content: '您好，最近用药还顺利吗？' },
      { id: '2', tone: '耐心解释', content: '您好，如有用药疑问可以咨询药师。' },
      { id: '3', tone: '自然跟进', content: '您好，需要我们帮您联系药师吗？' },
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ candidates }))

    await expect(requestReplyCandidates([{ sender: 'customer', content: '最近不太舒服' }])).resolves.toEqual(candidates)
    expect(fetch).toHaveBeenCalledWith('/api/candidates', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ messages: [{ sender: 'customer', content: '最近不太舒服' }] }),
    }))
  })

  it('映射稳定错误并拒绝异常协议', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ error: { code: 'SERVER_NOT_CONFIGURED' } }, { status: 503 }))
    await expect(requestReplyCandidates([])).rejects.toMatchObject({ code: 'SERVER_NOT_CONFIGURED' })

    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ candidates: [] }))
    await expect(requestReplyCandidates([])).rejects.toBeInstanceOf(CandidateClientError)
  })
})
