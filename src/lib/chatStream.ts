import type { ApiMessage, ChatError, ChatErrorCode } from '../types/chat'

interface StreamChatOptions {
  messages: ApiMessage[]
  signal?: AbortSignal
  onChunk: (chunk: string) => void
}

const ERROR_MESSAGES: Record<ChatErrorCode, string> = {
  INVALID_REQUEST: '消息内容不符合要求，请检查后重试。',
  SERVER_NOT_CONFIGURED: 'AI 服务尚未配置，请联系体验链接提供者。',
  RATE_LIMITED: '当前请求较多，请稍后再试。',
  UPSTREAM_ERROR: 'AI 服务暂时不可用，请稍后重试。',
  NETWORK_ERROR: '网络连接中断，请检查网络后重试。',
  CONTEXT_LIMIT: '当前对话已较长，请新建对话后继续。',
}

const PERFORMANCE_PREFIX = 'voice-chat'
const REQUEST_MARK = `${PERFORMANCE_PREFIX}:request-start`
const HEADERS_MARK = `${PERFORMANCE_PREFIX}:headers-received`
const FIRST_CHUNK_MARK = `${PERFORMANCE_PREFIX}:first-chunk-received`
const COMPLETE_MARK = `${PERFORMANCE_PREFIX}:stream-complete`
const MEASURES = [
  `${PERFORMANCE_PREFIX}:headers`,
  `${PERFORMANCE_PREFIX}:first-chunk`,
  `${PERFORMANCE_PREFIX}:complete`,
]

function startPerformanceMeasurement() {
  if (!import.meta.env.DEV) return false
  for (const name of MEASURES) performance.clearMeasures(name)
  for (const name of [REQUEST_MARK, HEADERS_MARK, FIRST_CHUNK_MARK, COMPLETE_MARK]) performance.clearMarks(name)
  performance.mark(REQUEST_MARK)
  return true
}

export class ChatStreamError extends Error implements ChatError {
  code: ChatErrorCode

  constructor(code: ChatErrorCode, message = ERROR_MESSAGES[code]) {
    super(message)
    this.name = 'ChatStreamError'
    this.code = code
  }
}

function isErrorCode(value: unknown): value is ChatErrorCode {
  return typeof value === 'string' && value in ERROR_MESSAGES
}

async function getResponseError(response: Response) {
  try {
    const body = await response.json() as { error?: { code?: unknown } }
    const code = body.error?.code
    if (isErrorCode(code)) return new ChatStreamError(code)
  } catch {
    return new ChatStreamError('UPSTREAM_ERROR')
  }
  return new ChatStreamError(response.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR')
}

export async function streamChat({ messages, signal, onChunk }: StreamChatOptions) {
  let response: Response
  const measurePerformance = startPerformanceMeasurement()
  let receivedFirstChunk = false

  try {
    response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    })
  } catch (error) {
    if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) throw error
    throw new ChatStreamError('NETWORK_ERROR')
  }

  if (measurePerformance) {
    performance.mark(HEADERS_MARK)
    performance.measure(MEASURES[0], REQUEST_MARK, HEADERS_MARK)
  }

  if (!response.ok) throw await getResponseError(response)
  if (!response.body) throw new ChatStreamError('UPSTREAM_ERROR')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = decoder.decode(value, { stream: true })
      if (chunk) {
        if (measurePerformance && !receivedFirstChunk) {
          receivedFirstChunk = true
          performance.mark(FIRST_CHUNK_MARK)
          performance.measure(MEASURES[1], REQUEST_MARK, FIRST_CHUNK_MARK)
        }
        onChunk(chunk)
      }
    }
    const finalChunk = decoder.decode()
    if (finalChunk) {
      if (measurePerformance && !receivedFirstChunk) {
        receivedFirstChunk = true
        performance.mark(FIRST_CHUNK_MARK)
        performance.measure(MEASURES[1], REQUEST_MARK, FIRST_CHUNK_MARK)
      }
      onChunk(finalChunk)
    }
    if (measurePerformance) {
      performance.mark(COMPLETE_MARK)
      performance.measure(MEASURES[2], REQUEST_MARK, COMPLETE_MARK)
    }
  } finally {
    reader.releaseLock()
  }
}
