import { useCallback, useEffect, useRef, useState } from 'react'
import { CandidateClientError, requestReplyCandidates } from '../lib/candidateClient'
import type { ConversationMessage, ReplyCandidate, WorkspaceError } from '../types/workspace'

export function useReplyCandidates(messages: ConversationMessage[]) {
  const [candidates, setCandidates] = useState<ReplyCandidate[]>([])
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<WorkspaceError | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const selectMessage = useCallback((id: string) => {
    abortRef.current?.abort()
    abortRef.current = null
    setSelectedMessageId(id)
    setCandidates([])
    setError(null)
    setIsGenerating(false)
  }, [])

  const generate = useCallback(async () => {
    if (!selectedMessageId || abortRef.current) return false
    const index = messages.findIndex((message) => message.id === selectedMessageId && message.sender === 'customer')
    if (index < 0) return false
    const requestMessages = messages.slice(0, index + 1)
      .filter((message) => message.kind === 'text')
      .map(({ sender, content }) => ({ sender, content }))
    const controller = new AbortController()
    abortRef.current = controller
    setIsGenerating(true)
    setError(null)
    try {
      const next = await requestReplyCandidates(requestMessages, controller.signal)
      setCandidates(next)
      return true
    } catch (caught) {
      if (!controller.signal.aborted) {
        const next = caught instanceof CandidateClientError
          ? { code: caught.code, message: caught.message }
          : { code: 'NETWORK_ERROR' as const, message: '网络连接中断，请检查网络后重试。' }
        setError(next)
      }
      return false
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setIsGenerating(false)
    }
  }, [messages, selectedMessageId])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsGenerating(false)
  }, [])

  const reset = useCallback(() => {
    stop()
    setCandidates([])
    setSelectedMessageId(null)
    setError(null)
  }, [stop])

  useEffect(() => stop, [stop])

  return { candidates, selectedMessageId, isGenerating, error, selectMessage, generate, stop, reset, clearError: () => setError(null) }
}
