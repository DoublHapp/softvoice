export type ConversationSender = 'customer' | 'sales'
export type ConversationKind = 'text' | 'audio'

export interface ConversationMessage {
  id: string
  sender: ConversationSender
  kind: ConversationKind
  content: string
  createdAt: string
  audioUrl?: string
  fileName?: string
}

export interface ReplyCandidate {
  id: string
  tone: string
  content: string
}

export interface CandidateRequestMessage {
  sender: ConversationSender
  content: string
}

export type WorkspaceErrorCode =
  | 'INVALID_REQUEST'
  | 'SERVER_NOT_CONFIGURED'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR'
  | 'MODEL_RESPONSE_INVALID'
  | 'NETWORK_ERROR'

export interface WorkspaceError {
  code: WorkspaceErrorCode
  message: string
}

export interface VoiceResource {
  audioUrl: string
  fileName: string
}
