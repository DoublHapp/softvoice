import type { IncomingMessage, ServerResponse } from 'node:http'
import { createOpenAITextStream } from './lib/openaiStream.js'
import { validateChatRequest } from './lib/validation.js'

type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'SERVER_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'

const SYSTEM_PROMPT = '你是一个友善、准确的中文语音助手。请使用自然、简洁、适合朗读的纯文本回答。'
const DEFAULT_BASE_URL = 'https://api.openai.com/v1'
const MAX_OUTPUT_TOKENS = 1_024

function errorResponse(status: number, code: ApiErrorCode, message: string): Response {
  return Response.json({ error: { code, message } }, { status })
}

function getEnvironment(): { apiKey: string; baseUrl: string; model: string } | undefined {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  const model = process.env.OPENAI_MODEL?.trim()
  const baseUrl = process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL

  if (!apiKey || !model) return undefined
  return { apiKey, baseUrl: baseUrl.replace(/\/+$/, ''), model }
}

type VercelRequest = IncomingMessage & { body?: unknown }

function parseRequestBody(body: unknown): unknown {
  if (typeof body === 'string') return JSON.parse(body)
  if (body instanceof Uint8Array) return JSON.parse(new TextDecoder().decode(body))
  return body
}

export async function handleChatRequest(
  method: string | undefined,
  contentType: string | undefined,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  if (method !== 'POST') {
    const response = errorResponse(405, 'INVALID_REQUEST', '仅支持 POST 请求')
    response.headers.set('Allow', 'POST')
    return response
  }

  if (contentType?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
    return errorResponse(400, 'INVALID_REQUEST', '请求必须使用 application/json')
  }

  let parsedBody: unknown

  try {
    parsedBody = parseRequestBody(body)
  } catch {
    return errorResponse(400, 'INVALID_REQUEST', '请求体不是有效的 JSON')
  }

  const validation = validateChatRequest(parsedBody)
  if (!validation.success) {
    return errorResponse(400, 'INVALID_REQUEST', validation.message)
  }

  const environment = getEnvironment()
  if (!environment) {
    return errorResponse(500, 'SERVER_NOT_CONFIGURED', '服务端 AI 配置不完整')
  }

  const upstreamController = new AbortController()
  const abortUpstream = () => upstreamController.abort(signal.reason)
  signal.addEventListener('abort', abortUpstream, { once: true })

  let upstream: Response

  try {
    upstream = await fetch(`${environment.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${environment.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: environment.model,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...validation.data.messages],
        stream: true,
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal: upstreamController.signal,
    })
  } catch {
    signal.removeEventListener('abort', abortUpstream)
    return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务暂时不可用')
  }

  if (!upstream.ok || !upstream.body) {
    signal.removeEventListener('abort', abortUpstream)
    upstreamController.abort()

    if (upstream.status === 429) {
      return errorResponse(429, 'RATE_LIMITED', '请求过于频繁，请稍后重试')
    }

    return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务返回异常')
  }

  const stream = createOpenAITextStream(upstream.body, upstreamController.signal)

  return new Response(stream, {
    status: 200,
    headers: {
      'Cache-Control': 'no-cache, no-transform',
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export async function sendResponse(response: ServerResponse, webResponse: Response): Promise<void> {
  response.statusCode = webResponse.status
  webResponse.headers.forEach((value, name) => response.setHeader(name, value))

  if (!webResponse.body) {
    response.end()
    return
  }

  if (webResponse.ok) response.flushHeaders()

  const reader = webResponse.body.getReader()
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!response.write(Buffer.from(value))) {
        await new Promise<void>((resolve) => response.once('drain', resolve))
      }
    }
    response.end()
  } finally {
    reader.releaseLock()
  }
}

export default async function handler(request: VercelRequest, response: ServerResponse): Promise<void> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  request.once('aborted', abort)
  response.once('close', abort)

  const contentType = Array.isArray(request.headers['content-type'])
    ? request.headers['content-type'][0]
    : request.headers['content-type']
  const webResponse = await handleChatRequest(request.method, contentType, request.body, controller.signal)
  await sendResponse(response, webResponse)
}
