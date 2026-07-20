import { EventEmitter } from 'node:events'
import type { ServerResponse } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAX_REQUEST_MESSAGES } from '../shared/chatLimits'
import { handleChatRequest, sendResponse } from './chat'

const originalEnvironment = { ...process.env }

function request(body: unknown, method = 'POST', contentType = 'application/json') {
  return handleChatRequest(method, contentType, body, new AbortController().signal)
}

afterEach(() => {
  process.env = { ...originalEnvironment }
  vi.unstubAllGlobals()
})

describe('chat api', () => {
  it('拒绝无效消息', async () => {
    const response = await request({ messages: [] })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_REQUEST' } })
  })

  it('拒绝超过共享消息上限的请求', async () => {
    const messages = Array.from({ length: MAX_REQUEST_MESSAGES + 1 }, (_, index) => ({
      role: index === MAX_REQUEST_MESSAGES ? 'user' : index % 2 === 0 ? 'user' : 'assistant',
      content: `${index}`,
    }))

    const response = await request({ messages })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'INVALID_REQUEST' } })
  })

  it('在配置缺失时不泄露环境信息', async () => {
    delete process.env.OPENAI_API_KEY
    delete process.env.OPENAI_MODEL
    const response = await request({ messages: [{ role: 'user', content: '你好' }] })
    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      error: { code: 'SERVER_NOT_CONFIGURED', message: '服务端 AI 配置不完整' },
    })
  })

  it('将上游 SSE 转换为纯文本流', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_MODEL = 'test-model'
    const encoder = new TextEncoder()
    const fetchMock = vi.fn().mockResolvedValue(new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"你"}}]}\n\n'))
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"好"}}]}\n\ndata: [DONE]\n\n'))
        controller.close()
      },
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const response = await request({ messages: [{ role: 'user', content: '你好' }] })

    expect(response.status).toBe(200)
    await expect(response.text()).resolves.toBe('你好')
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('映射上游限流错误', async () => {
    process.env.OPENAI_API_KEY = 'test-key'
    process.env.OPENAI_MODEL = 'test-model'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 429 })))
    const response = await request({ messages: [{ role: 'user', content: '你好' }] })
    expect(response.status).toBe(429)
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'RATE_LIMITED' } })
  })

  it('成功流提前发送响应头并在背压解除后继续写入', async () => {
    const events = new EventEmitter()
    const calls: string[] = []
    let writes = 0
    const response = Object.assign(events, {
      statusCode: 0,
      setHeader: vi.fn(),
      flushHeaders: vi.fn(() => calls.push('headers')),
      write: vi.fn(() => {
        writes += 1
        calls.push(`write-${writes}`)
        if (writes === 1) queueMicrotask(() => events.emit('drain'))
        return writes > 1
      }),
      end: vi.fn(() => calls.push('end')),
    }) as unknown as ServerResponse
    const encoder = new TextEncoder()
    const webResponse = new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('一'))
        controller.enqueue(encoder.encode('二'))
        controller.close()
      },
    }))

    await sendResponse(response, webResponse)

    expect(calls).toEqual(['headers', 'write-1', 'write-2', 'end'])
  })
})
