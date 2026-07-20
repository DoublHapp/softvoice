import { useCallback, useEffect, useRef, useState } from 'react'
import { requestSpeech, TtsClientError } from '../lib/ttsClient'
import type { VoiceResource, WorkspaceError } from '../types/workspace'

export function useVoiceMessage() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<WorkspaceError | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const urlsRef = useRef(new Set<string>())

  const generate = useCallback(async (text: string): Promise<VoiceResource | null> => {
    if (abortRef.current || !text.trim()) return null
    const controller = new AbortController()
    abortRef.current = controller
    setIsGenerating(true)
    setError(null)
    try {
      const blob = await requestSpeech(text.trim(), controller.signal)
      const audioUrl = URL.createObjectURL(blob)
      urlsRef.current.add(audioUrl)
      return { audioUrl, fileName: `药店回复-${Date.now()}.mp3` }
    } catch (caught) {
      if (!controller.signal.aborted) {
        const next = caught instanceof TtsClientError
          ? { code: caught.code, message: caught.message }
          : { code: 'NETWORK_ERROR' as const, message: '网络连接中断，请检查网络后重试。' }
        setError(next)
      }
      return null
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setIsGenerating(false)
    }
  }, [])

  const stop = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsGenerating(false)
  }, [])

  const reset = useCallback(() => {
    stop()
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    urlsRef.current.clear()
    setError(null)
  }, [stop])

  useEffect(() => reset, [reset])

  return { isGenerating, error, generate, stop, reset, clearError: () => setError(null) }
}
