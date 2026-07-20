export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  streaming?: boolean
}

export type ChatErrorCode =
  | 'INVALID_REQUEST'
  | 'SERVER_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'NETWORK_ERROR'
  | 'CONTEXT_LIMIT'

export interface ChatError {
  code: ChatErrorCode
  message: string
}

export interface ApiMessage {
  role: ChatRole
  content: string
}
