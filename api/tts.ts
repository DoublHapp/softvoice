import type { ServerResponse } from 'node:http'
import { errorResponse, getContentType, parseJsonRequest, sendWebResponse } from './lib/http.js'
import type { VercelRequest } from './lib/http.js'
import { validateTtsRequest } from './lib/validation.js'

const DEFAULT_BASE_URL = 'https://api.minimax.io'
const DEFAULT_MODEL = 'speech-2.8-turbo'
const DEFAULT_VOICE_ID = 'female-chengshu'

function getEnvironment(): { apiKey: string; baseUrl: string; model: string; voiceId: string } | undefined {
  const apiKey = process.env.MINIMAX_API_KEY?.trim()
  const baseUrl = process.env.MINIMAX_BASE_URL?.trim() || DEFAULT_BASE_URL
  const model = process.env.MINIMAX_TTS_MODEL?.trim() || DEFAULT_MODEL
  const voiceId = process.env.MINIMAX_VOICE_ID?.trim() || DEFAULT_VOICE_ID
  if (!apiKey) return undefined
  return { apiKey, baseUrl: baseUrl.replace(/\/+$/, ''), model, voiceId }
}

function decodeHexAudio(value: unknown): Uint8Array | undefined {
  if (typeof value !== 'string' || value.length === 0 || value.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(value)) {
    return undefined
  }
  const audio = new Uint8Array(value.length / 2)
  for (let index = 0; index < audio.length; index += 1) {
    audio[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16)
  }
  return audio
}

function readAudio(value: unknown): Uint8Array | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const response = value as {
    data?: { audio?: unknown }
    base_resp?: { status_code?: unknown }
  }
  if (response.base_resp?.status_code !== 0) return undefined
  return decodeHexAudio(response.data?.audio)
}

export async function handleTtsRequest(
  method: string | undefined,
  contentType: string | undefined,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  const parsedBody = parseJsonRequest(method, contentType, body)
  if (parsedBody instanceof Response) return parsedBody

  const validation = validateTtsRequest(parsedBody)
  if (!validation.success) return errorResponse(400, 'INVALID_REQUEST', validation.message)

  const environment = getEnvironment()
  if (!environment) return errorResponse(500, 'SERVER_NOT_CONFIGURED', '服务端 MiniMax TTS 配置不完整')

  let upstream: Response
  try {
    upstream = await fetch(`${environment.baseUrl}/v1/t2a_v2`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${environment.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: environment.model,
        text: validation.data.text,
        stream: false,
        output_format: 'hex',
        voice_setting: {
          voice_id: environment.voiceId,
          speed: 1,
          vol: 1,
          pitch: 0,
        },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
        language_boost: 'Chinese',
      }),
      signal,
    })
  } catch {
    return errorResponse(502, 'UPSTREAM_ERROR', '语音服务暂时不可用')
  }

  if (upstream.status === 429) return errorResponse(429, 'RATE_LIMITED', '请求过于频繁，请稍后重试')
  if (!upstream.ok) return errorResponse(502, 'UPSTREAM_ERROR', '语音服务返回异常')

  try {
    const audio = readAudio(await upstream.json())
    if (!audio) return errorResponse(502, 'UPSTREAM_ERROR', '语音服务返回异常')
    return new Response(audio, {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Disposition': 'inline; filename="pharmacy-reply.mp3"',
        'Content-Type': 'audio/mpeg',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return errorResponse(502, 'UPSTREAM_ERROR', '语音服务返回异常')
  }
}

export default async function handler(request: VercelRequest, response: ServerResponse): Promise<void> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  request.once('aborted', abort)
  response.once('close', abort)
  const webResponse = await handleTtsRequest(request.method, getContentType(request), request.body, controller.signal)
  await sendWebResponse(response, webResponse)
}
