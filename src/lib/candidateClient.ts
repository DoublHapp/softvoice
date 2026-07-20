import type { CandidateRequestMessage, ReplyCandidate, WorkspaceErrorCode } from '../types/workspace'

const messages: Record<WorkspaceErrorCode, string> = {
  INVALID_REQUEST: '对话内容无效，请检查后重试。',
  SERVER_NOT_CONFIGURED: 'AI 回复服务尚未配置，请联系管理员。',
  RATE_LIMITED: '当前请求较多，请稍后再试。',
  UPSTREAM_ERROR: 'AI 回复暂时不可用，请稍后重试。',
  MODEL_RESPONSE_INVALID: 'AI 已返回内容，但回复格式暂不兼容，请重试。',
  NETWORK_ERROR: '网络连接中断，请检查网络后重试。',
}

export class CandidateClientError extends Error {
  constructor(public code: WorkspaceErrorCode, message = messages[code]) {
    super(message)
    this.name = 'CandidateClientError'
  }
}

export async function requestReplyCandidates(requestMessages: CandidateRequestMessage[], signal?: AbortSignal) {
  let response: Response
  try {
    response = await fetch('/api/candidates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: requestMessages }),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new CandidateClientError('NETWORK_ERROR')
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new CandidateClientError('UPSTREAM_ERROR')
  }

  if (!response.ok) {
    const code = readErrorCode(payload)
    throw new CandidateClientError(code)
  }

  const candidates = typeof payload === 'object' && payload !== null && 'candidates' in payload
    ? (payload as { candidates: unknown }).candidates
    : null
  if (!Array.isArray(candidates) || candidates.length !== 3 || !candidates.every(isCandidate)) {
    throw new CandidateClientError('UPSTREAM_ERROR')
  }
  return candidates as ReplyCandidate[]
}

function isCandidate(value: unknown): value is ReplyCandidate {
  return typeof value === 'object' && value !== null
    && typeof (value as ReplyCandidate).id === 'string'
    && typeof (value as ReplyCandidate).tone === 'string'
    && typeof (value as ReplyCandidate).content === 'string'
    && Boolean((value as ReplyCandidate).content.trim())
}

function readErrorCode(payload: unknown): WorkspaceErrorCode {
  const code = typeof payload === 'object' && payload !== null && 'error' in payload
    ? (payload as { error?: { code?: unknown } }).error?.code
    : null
  return typeof code === 'string' && code in messages ? code as WorkspaceErrorCode : 'UPSTREAM_ERROR'
}
