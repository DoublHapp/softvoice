import { streamChat } from './chatStream'
import { afterEach, describe, expect, it, vi } from 'vitest'

describe('streamChat', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    performance.clearMarks()
    performance.clearMeasures()
  })

  it('按 UTF-8 增量读取响应', async () => {
    const bytes = new TextEncoder().encode('你好')
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 2))
        controller.enqueue(bytes.slice(2))
        controller.close()
      },
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(stream))
    const chunks: string[] = []

    await streamChat({ messages: [{ role: 'user', content: '嗨' }], onChunk: (chunk) => chunks.push(chunk) })

    expect(chunks.join('')).toBe('你好')
    expect(fetch).toHaveBeenCalledWith('/api/chat', expect.objectContaining({ method: 'POST' }))
    expect(performance.getEntriesByName('voice-chat:headers')).toHaveLength(1)
    expect(performance.getEntriesByName('voice-chat:first-chunk')).toHaveLength(1)
    expect(performance.getEntriesByName('voice-chat:complete')).toHaveLength(1)
  })

  it('将稳定错误码映射为用户错误', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: { code: 'RATE_LIMITED' } }, { status: 429 }))

    await expect(streamChat({ messages: [], onChunk: vi.fn() })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      message: '当前请求较多，请稍后再试。',
    })
  })

  it('保留请求取消异常', async () => {
    const controller = new AbortController()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      controller.abort()
      throw new DOMException('aborted', 'AbortError')
    })

    await expect(streamChat({ messages: [], signal: controller.signal, onChunk: vi.fn() })).rejects.toHaveProperty('name', 'AbortError')
  })
})
