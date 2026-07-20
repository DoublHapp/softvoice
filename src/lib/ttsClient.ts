import type { WorkspaceErrorCode } from '../types/workspace'

const messages: Record<WorkspaceErrorCode, string> = {
  INVALID_REQUEST: '回复内容无效，请修改后重试。',
  SERVER_NOT_CONFIGURED: '语音服务尚未配置，请联系管理员。',
  RATE_LIMITED: '语音请求较多，请稍后再试。',
  UPSTREAM_ERROR: '语音生成暂时失败，请稍后重试。',
  MODEL_RESPONSE_INVALID: '语音生成暂时失败，请稍后重试。',
  NETWORK_ERROR: '网络连接中断，请检查网络后重试。',
}

export class TtsClientError extends Error {
  constructor(public code: WorkspaceErrorCode, message = messages[code]) {
    super(message)
    this.name = 'TtsClientError'
  }
}

export async function requestSpeech(text: string, signal?: AbortSignal) {
  let response: Response
  try {
    response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new TtsClientError('NETWORK_ERROR')
  }

  if (!response.ok) {
    let code: WorkspaceErrorCode = 'UPSTREAM_ERROR'
    try {
      const payload = await response.json() as { error?: { code?: WorkspaceErrorCode } }
      if (payload.error?.code && payload.error.code in messages) code = payload.error.code
    } catch {
      code = 'UPSTREAM_ERROR'
    }
    throw new TtsClientError(code)
  }

  if (!response.headers.get('Content-Type')?.toLowerCase().startsWith('audio/mpeg')) {
    throw new TtsClientError('UPSTREAM_ERROR')
  }
  return response.blob()
}
