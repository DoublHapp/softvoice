import { MAX_MESSAGE_LENGTH, MAX_REQUEST_MESSAGES, MAX_TOTAL_LENGTH } from '../../shared/chatLimits.js'

export type ChatRole = 'user' | 'assistant'

export interface ChatMessage {
  role: ChatRole
  content: string
}

export interface ChatRequest {
  messages: ChatMessage[]
}

export interface CandidateMessage {
  sender: 'customer' | 'sales'
  content: string
}

export interface CandidateRequest {
  messages: CandidateMessage[]
}

export interface TtsRequest {
  text: string
}

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; message: string }

type ChatValidationResult =
  | { success: true; data: ChatRequest }
  | { success: false; message: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function validateMessages(value: unknown): ChatValidationResult {
  if (!isRecord(value) || !Array.isArray(value.messages)) {
    return { success: false, message: '请求体必须包含消息数组' }
  }

  if (value.messages.length === 0 || value.messages.length > MAX_REQUEST_MESSAGES) {
    return { success: false, message: `消息数量必须在 1 到 ${MAX_REQUEST_MESSAGES} 之间` }
  }

  const messages: ChatMessage[] = []
  let totalLength = 0

  for (const valueMessage of value.messages) {
    if (!isRecord(valueMessage)) {
      return { success: false, message: '消息格式无效' }
    }

    const { role, content } = valueMessage

    if (role !== 'user' && role !== 'assistant') {
      return { success: false, message: '消息角色无效' }
    }

    if (typeof content !== 'string' || content.trim().length === 0) {
      return { success: false, message: '消息内容不能为空' }
    }

    if (content.length > MAX_MESSAGE_LENGTH) {
      return { success: false, message: `单条消息不能超过 ${MAX_MESSAGE_LENGTH} 个字符` }
    }

    totalLength += content.length

    if (totalLength > MAX_TOTAL_LENGTH) {
      return { success: false, message: `消息总长度不能超过 ${MAX_TOTAL_LENGTH} 个字符` }
    }

    messages.push({ role, content })
  }

  return { success: true, data: { messages } }
}

export function validateChatRequest(value: unknown): ChatValidationResult {
  const result = validateMessages(value)
  if (!result.success) return result

  if (result.data.messages[result.data.messages.length - 1]?.role !== 'user') {
    return { success: false, message: '最后一条消息必须来自用户' }
  }

  return result
}

export function validateCandidateRequest(value: unknown): ValidationResult<CandidateRequest> {
  if (!isRecord(value) || !Array.isArray(value.messages)) {
    return { success: false, message: '请求体必须包含消息数组' }
  }

  if (value.messages.length === 0 || value.messages.length > MAX_REQUEST_MESSAGES) {
    return { success: false, message: `消息数量必须在 1 到 ${MAX_REQUEST_MESSAGES} 之间` }
  }

  const messages: CandidateMessage[] = []
  let totalLength = 0

  for (const valueMessage of value.messages) {
    if (!isRecord(valueMessage)) return { success: false, message: '消息格式无效' }

    const { sender, content } = valueMessage
    if (sender !== 'customer' && sender !== 'sales') return { success: false, message: '消息发送者无效' }
    if (typeof content !== 'string' || content.trim().length === 0) {
      return { success: false, message: '消息内容不能为空' }
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return { success: false, message: `单条消息不能超过 ${MAX_MESSAGE_LENGTH} 个字符` }
    }

    totalLength += content.length
    if (totalLength > MAX_TOTAL_LENGTH) {
      return { success: false, message: `消息总长度不能超过 ${MAX_TOTAL_LENGTH} 个字符` }
    }
    messages.push({ sender, content })
  }

  if (messages[messages.length - 1]?.sender !== 'customer') {
    return { success: false, message: '最后一条消息必须来自顾客' }
  }

  return { success: true, data: { messages } }
}

export function validateTtsRequest(value: unknown): ValidationResult<TtsRequest> {
  if (!isRecord(value) || !Object.prototype.hasOwnProperty.call(value, 'text')) {
    return { success: false, message: '请求体必须包含待合成文本' }
  }

  if (typeof value.text !== 'string' || value.text.trim().length === 0) {
    return { success: false, message: '待合成文本不能为空' }
  }

  if (value.text.length > 500) {
    return { success: false, message: '待合成文本不能超过 500 个字符' }
  }

  return { success: true, data: { text: value.text.trim() } }
}
