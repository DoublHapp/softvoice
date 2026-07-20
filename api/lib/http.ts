import type { IncomingMessage, ServerResponse } from 'node:http'

export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'SERVER_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'MODEL_RESPONSE_INVALID'

export type VercelRequest = IncomingMessage & { body?: unknown }

export function errorResponse(status: number, code: ApiErrorCode, message: string): Response {
  return Response.json({ error: { code, message } }, { status })
}

export function parseJsonRequest(method: string | undefined, contentType: string | undefined, body: unknown): Response | unknown {
  if (method !== 'POST') {
    const response = errorResponse(405, 'INVALID_REQUEST', '仅支持 POST 请求')
    response.headers.set('Allow', 'POST')
    return response
  }

  if (contentType?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
    return errorResponse(400, 'INVALID_REQUEST', '请求必须使用 application/json')
  }

  try {
    if (typeof body === 'string') return JSON.parse(body)
    if (body instanceof Uint8Array) return JSON.parse(new TextDecoder().decode(body))
    return body
  } catch {
    return errorResponse(400, 'INVALID_REQUEST', '请求体不是有效的 JSON')
  }
}

export function getContentType(request: IncomingMessage): string | undefined {
  const contentType = request.headers['content-type']
  return Array.isArray(contentType) ? contentType[0] : contentType
}

export async function sendWebResponse(response: ServerResponse, webResponse: Response): Promise<void> {
  response.statusCode = webResponse.status
  webResponse.headers.forEach((value, name) => response.setHeader(name, value))

  if (!webResponse.body) {
    response.end()
    return
  }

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
