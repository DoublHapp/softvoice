import { useCallback, useEffect, useRef, useState } from 'react'
import { MAX_CONTEXT_TURNS, MAX_MESSAGE_LENGTH, MAX_TOTAL_LENGTH } from '../../shared/chatLimits'
import { ChatStreamError, streamChat } from '../lib/chatStream'
import type { ApiMessage, ChatError, ChatMessage } from '../types/chat'

interface UseChatOptions {
  onAssistantChunk?: (chunk: string) => void
  onAssistantComplete?: () => void
  onStop?: () => void
}

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`

export function buildRequestMessages(messages: ChatMessage[], content: string): ApiMessage[] {
  const history = messages
    .filter((message) => message.content.trim())
    .map(({ role, content: messageContent }) => ({ role, content: messageContent }))
  const userIndexes = history.reduce<number[]>((indexes, message, index) => {
    if (message.role === 'user') indexes.push(index)
    return indexes
  }, [])
  const firstIndex = userIndexes[Math.max(0, userIndexes.length - MAX_CONTEXT_TURNS)] ?? history.length
  const requestMessages: ApiMessage[] = [
    ...history.slice(firstIndex),
    { role: 'user', content },
  ]

  while (requestMessages.reduce((total, message) => total + message.content.length, 0) > MAX_TOTAL_LENGTH) {
    const nextTurn = requestMessages.findIndex((message, index) => index > 0 && message.role === 'user')
    if (nextTurn < 0) break
    requestMessages.splice(0, nextTurn)
  }

  return requestMessages
}

export function useChat(options: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<ChatError | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const messagesRef = useRef<ChatMessage[]>([])
  const optionsRef = useRef(options)
  const pendingUiRef = useRef('')
  const frameRef = useRef<number | null>(null)
  const streamingAssistantRef = useRef<string | null>(null)
  optionsRef.current = options

  const updateMessages = useCallback((updater: ChatMessage[] | ((current: ChatMessage[]) => ChatMessage[])) => {
    setMessages((current) => {
      const next = typeof updater === 'function' ? updater(current) : updater
      messagesRef.current = next
      return next
    })
  }, [])

  const flushPendingUi = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
    const pending = pendingUiRef.current
    const assistantId = streamingAssistantRef.current
    pendingUiRef.current = ''
    if (!pending || !assistantId) return
    updateMessages((current) => current.map((message) =>
      message.id === assistantId ? { ...message, content: message.content + pending } : message,
    ))
  }, [updateMessages])

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    flushPendingUi()
    setIsGenerating(false)
    updateMessages((current) => current.map((message) => ({ ...message, streaming: false })))
    optionsRef.current.onStop?.()
  }, [flushPendingUi, updateMessages])

  const send = useCallback(async (rawContent: string) => {
    const content = rawContent.trim()
    if (!content || abortRef.current) return false
    setError(null)

    if (content.length > MAX_MESSAGE_LENGTH) {
      setError({ code: 'INVALID_REQUEST', message: `每条消息最多 ${MAX_MESSAGE_LENGTH.toLocaleString()} 个字符。` })
      return false
    }

    const requestMessages = buildRequestMessages(messagesRef.current, content)

    const userMessage: ChatMessage = { id: makeId(), role: 'user', content }
    const assistantId = makeId()
    const assistantMessage: ChatMessage = { id: assistantId, role: 'assistant', content: '', streaming: true }
    updateMessages((current) => [...current, userMessage, assistantMessage])
    streamingAssistantRef.current = assistantId
    const controller = new AbortController()
    abortRef.current = controller
    setIsGenerating(true)

    try {
      await streamChat({
        messages: requestMessages,
        signal: controller.signal,
        onChunk(chunk) {
          optionsRef.current.onAssistantChunk?.(chunk)
          pendingUiRef.current += chunk
          if (frameRef.current === null) {
            frameRef.current = requestAnimationFrame(() => {
              frameRef.current = null
              flushPendingUi()
            })
          }
        },
      })
      flushPendingUi()
      optionsRef.current.onAssistantComplete?.()
    } catch (caught) {
      if (!controller.signal.aborted) {
        const chatError = caught instanceof ChatStreamError
          ? { code: caught.code, message: caught.message }
          : { code: 'NETWORK_ERROR' as const, message: '网络连接中断，请检查网络后重试。' }
        setError(chatError)
      }
    } finally {
      flushPendingUi()
      if (abortRef.current === controller) abortRef.current = null
      if (streamingAssistantRef.current === assistantId) streamingAssistantRef.current = null
      setIsGenerating(false)
      updateMessages((current) => current
        .map((message) => message.id === assistantId ? { ...message, streaming: false } : message)
        .filter((message) => message.role === 'user' || message.content.length > 0))
    }

    return true
  }, [flushPendingUi, updateMessages])

  const reset = useCallback(() => {
    stop()
    updateMessages([])
    setError(null)
  }, [stop, updateMessages])

  return { messages, isGenerating, error, send, stop, reset, clearError: () => setError(null) }
}
