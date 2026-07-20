import type { ServerResponse } from 'node:http'
import { errorResponse, getContentType, parseJsonRequest, sendWebResponse } from './lib/http.js'
import type { VercelRequest } from './lib/http.js'
import { validateCandidateRequest } from './lib/validation.js'

const DEFAULT_BASE_URL = 'https://api.openai.com/v1'
const SYSTEM_PROMPT = '你是连锁药店的私域销售回复助手。根据截至最后一条顾客消息的完整对话，生成三条自然、简短、适合老年人阅读和朗读的中文回复，语气依次为“简洁关怀”“耐心解释”“自然跟进”。只可进行复购提醒、日常关怀、客观产品信息说明和医生或专业药师咨询引导；不得诊断，不得建议停药、换药、改变剂量，不得承诺疗效，不得虚构库存、价格、订单、病史或药师结论，不得利用老年人的信息差施压销售。遇到药物不适、剂量、停换药或病情变化时，必须建议联系医生或专业药师；遇到紧急症状时建议及时就医。只返回 JSON 对象，格式为 {"candidates":[{"tone":"简洁关怀","content":"回复"},{"tone":"耐心解释","content":"回复"},{"tone":"自然跟进","content":"回复"}]}。'

function getEnvironment(): { apiKey: string; baseUrl: string; model: string } | undefined {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  const model = process.env.OPENAI_MODEL?.trim()
  const configuredBaseUrl = process.env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URL
  if (!apiKey || !model) return undefined
  const url = new URL(configuredBaseUrl)
  if (url.pathname === '/' || url.pathname === '') url.pathname = '/v1'
  return { apiKey, baseUrl: url.toString().replace(/\/+$/, ''), model }
}

interface CandidateReply {
  id: string
  tone: string
  content: string
}

function readCandidates(value: unknown): CandidateReply[] | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const choices = (value as { choices?: unknown }).choices
  if (!Array.isArray(choices) || typeof choices[0] !== 'object' || choices[0] === null) return undefined
  const message = (choices[0] as { message?: unknown }).message
  if (typeof message !== 'object' || message === null) return undefined
  const content = (message as { content?: unknown }).content
  if (typeof content !== 'string') return undefined

  let parsed: unknown
  try {
    const normalizedContent = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    parsed = JSON.parse(normalizedContent)
  } catch {
    return undefined
  }

  if (typeof parsed !== 'object' || parsed === null) return undefined
  const candidates = (parsed as { candidates?: unknown }).candidates
  if (!Array.isArray(candidates)) return undefined

  if (candidates.length !== 3) return undefined
  const normalized = candidates.map((candidate, index) => {
    if (typeof candidate !== 'object' || candidate === null) return undefined
    const tone = (candidate as { tone?: unknown }).tone
    const content = (candidate as { content?: unknown }).content
    if (typeof tone !== 'string' || !tone.trim() || typeof content !== 'string') return undefined
    const trimmed = content.trim()
    if (!trimmed || trimmed.length > 500) return undefined
    return { id: `${index + 1}`, tone: tone.trim(), content: trimmed }
  })
  if (normalized.some((candidate) => !candidate)) return undefined
  const replies = normalized as CandidateReply[]
  return new Set(replies.map((candidate) => candidate.content)).size === 3 ? replies : undefined
}

export async function handleCandidatesRequest(
  method: string | undefined,
  contentType: string | undefined,
  body: unknown,
  signal: AbortSignal,
): Promise<Response> {
  const parsedBody = parseJsonRequest(method, contentType, body)
  if (parsedBody instanceof Response) return parsedBody

  const validation = validateCandidateRequest(parsedBody)
  if (!validation.success) return errorResponse(400, 'INVALID_REQUEST', validation.message)

  const environment = getEnvironment()
  if (!environment) return errorResponse(500, 'SERVER_NOT_CONFIGURED', '服务端 AI 配置不完整')

  let upstream: Response
  try {
    upstream = await fetch(`${environment.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${environment.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: environment.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...validation.data.messages.map((message) => ({
            role: message.sender === 'customer' ? 'user' : 'assistant',
            content: message.content,
          })),
        ],
        stream: false,
        max_tokens: 768,
      }),
      signal,
    })
  } catch {
    return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务暂时不可用')
  }

  if (upstream.status === 429) return errorResponse(429, 'RATE_LIMITED', '请求过于频繁，请稍后重试')
  if (!upstream.ok) return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务返回异常')

  try {
    const upstreamBody = await upstream.json()
    const candidates = readCandidates(upstreamBody)
    if (!candidates) return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务返回异常')
    return Response.json({ candidates }, { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch {
    return errorResponse(502, 'UPSTREAM_ERROR', 'AI 服务返回异常')
  }
}

export default async function handler(request: VercelRequest, response: ServerResponse): Promise<void> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  request.once('aborted', abort)
  response.once('close', abort)
  const webResponse = await handleCandidatesRequest(request.method, getContentType(request), request.body, controller.signal)
  await sendWebResponse(response, webResponse)
}
