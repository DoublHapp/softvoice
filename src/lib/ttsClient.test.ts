import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestSpeech, TtsClientError } from './ttsClient'

describe('requestSpeech', () => {
  afterEach(() => vi.restoreAllMocks())

  it('读取 MP3 Blob', async () => {
    const audio = new Blob(['mp3'], { type: 'audio/mpeg' })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(audio, { headers: { 'Content-Type': 'audio/mpeg' } }))
    const result = await requestSpeech('编辑后的回复')
    expect(result.type).toBe('audio/mpeg')
    expect(fetch).toHaveBeenCalledWith('/api/tts', expect.objectContaining({ body: JSON.stringify({ text: '编辑后的回复' }) }))
  })

  it('映射服务端错误并拒绝非音频响应', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ error: { code: 'RATE_LIMITED' } }, { status: 429 }))
    await expect(requestSpeech('回复')).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    vi.mocked(fetch).mockResolvedValueOnce(new Response('wrong', { headers: { 'Content-Type': 'text/plain' } }))
    await expect(requestSpeech('回复')).rejects.toBeInstanceOf(TtsClientError)
  })
})
