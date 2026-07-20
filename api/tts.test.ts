import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleTtsRequest } from './tts'

const originalEnvironment = { ...process.env }

function request(body: unknown, method = 'POST', contentType = 'application/json') {
  return handleTtsRequest(method, contentType, body, new AbortController().signal)
}

afterEach(() => {
  process.env = { ...originalEnvironment }
  vi.unstubAllGlobals()
})

describe('minimax tts api', () => {
  it('在配置缺失时不调用上游', async () => {
    delete process.env.MINIMAX_API_KEY
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const response = await request({ text: '你好' })

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'SERVER_NOT_CONFIGURED', message: '服务端 MiniMax TTS 配置不完整' },
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('调用 MiniMax 并将十六进制音频转换为 mp3', async () => {
    process.env.MINIMAX_API_KEY = 'tts-key'
    const fetchMock = vi.fn().mockResolvedValue(Response.json({
      data: { audio: '49443304', status: 2 },
      base_resp: { status_code: 0, status_msg: 'success' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await request({ text: '你好', voiceId: 'untrusted-client-voice' })

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('audio/mpeg')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('Content-Disposition')).toContain('pharmacy-reply.mp3')
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([0x49, 0x44, 0x33, 0x04])
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.minimax.io/v1/t2a_v2',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer tts-key', 'Content-Type': 'application/json' },
        signal: expect.any(AbortSignal),
      }),
    )
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)
    expect(body).toEqual({
      model: 'speech-2.8-turbo',
      text: '你好',
      stream: false,
      output_format: 'hex',
      voice_setting: { voice_id: 'female-chengshu', speed: 1, vol: 1, pitch: 0 },
      audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
      language_boost: 'Chinese',
    })
  })

  it('不透传 MiniMax 错误详情', async () => {
    process.env.MINIMAX_API_KEY = 'tts-key'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      base_resp: { status_code: 1004, status_msg: 'secret upstream detail' },
    })))

    const response = await request({ text: '你好' })

    expect(response.status).toBe(502)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'UPSTREAM_ERROR', message: '语音服务返回异常' },
    })
  })
})
