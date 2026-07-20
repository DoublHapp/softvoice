import { useCallback, useEffect, useRef, useState } from 'react'

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
}

const RECOGNITION_ERRORS: Record<string, string> = {
  'not-allowed': '麦克风权限未开启，请允许访问后重试。',
  'service-not-allowed': '浏览器禁止使用语音识别，请检查权限设置。',
  'audio-capture': '未检测到可用麦克风，请检查设备。',
  'no-speech': '没有听清，请靠近麦克风后重试。',
  network: '语音识别网络异常，请稍后重试。',
}

export function useSpeechRecognition(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const resultRef = useRef(onResult)
  resultRef.current = onResult
  const Constructor = typeof window === 'undefined'
    ? undefined
    : window.SpeechRecognition ?? window.webkitSpeechRecognition
  const isSupported = Boolean(Constructor)

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [])

  const startListening = useCallback(() => {
    if (!Constructor || isListening) return
    setError(null)
    const recognition = new Constructor()
    recognition.lang = 'zh-CN'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? '')
        .join('')
        .trim()
      if (transcript) resultRef.current(transcript)
      else setError('没有识别到文字，请再试一次。')
    }
    recognition.onerror = (event) => {
      setError(RECOGNITION_ERRORS[event.error] ?? '语音识别失败，请重试。')
      setIsListening(false)
    }
    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
    }
    recognitionRef.current = recognition
    setIsListening(true)
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setIsListening(false)
      setError('无法启动语音识别，请稍后重试。')
    }
  }, [Constructor, isListening])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  return { isSupported, isListening, error, startListening, stopListening, clearError: () => setError(null) }
}
