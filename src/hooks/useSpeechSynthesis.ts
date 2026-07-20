import { useCallback, useEffect, useRef, useState } from 'react'
import { createSentenceChunker } from '../lib/sentenceChunker'
import { loadSpeechSettings, saveSpeechSettings } from '../lib/speechSettings'
import { DEFAULT_SPEECH_SETTINGS } from '../types/speech'
import type { SpeechSettings } from '../types/speech'

export function useSpeechSynthesis() {
  const [enabled, setEnabled] = useState(true)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [settings, setSettings] = useState(loadSpeechSettings)
  const queueRef = useRef<string[]>([])
  const chunkerRef = useRef(createSentenceChunker())
  const enabledRef = useRef(enabled)
  const settingsRef = useRef(settings)
  const voicesRef = useRef(voices)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

  const speakNext = useCallback(() => {
    if (!supported || !enabledRef.current || window.speechSynthesis.speaking) return
    const text = queueRef.current.shift()
    if (!text) {
      setIsSpeaking(false)
      return
    }
    const utterance = new SpeechSynthesisUtterance(text)
    const currentSettings = settingsRef.current
    utterance.lang = 'zh-CN'
    utterance.rate = currentSettings.rate
    utterance.volume = currentSettings.volume
    utterance.pitch = currentSettings.pitch
    utterance.voice = voicesRef.current.find((voice) => voice.voiceURI === currentSettings.voiceURI) ?? null
    utterance.onend = speakNext
    utterance.onerror = speakNext
    setIsSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }, [supported])

  const enqueue = useCallback((text: string) => {
    if (!enabledRef.current || !supported) return
    queueRef.current.push(text)
    speakNext()
  }, [speakNext, supported])

  const push = useCallback((chunk: string) => {
    chunkerRef.current.push(chunk).forEach(enqueue)
  }, [enqueue])

  const flush = useCallback(() => {
    chunkerRef.current.flush().forEach(enqueue)
  }, [enqueue])

  const stop = useCallback(() => {
    queueRef.current = []
    chunkerRef.current.reset()
    if (supported) window.speechSynthesis.cancel()
    setIsSpeaking(false)
  }, [supported])

  const toggle = useCallback(() => {
    setEnabled((current) => {
      const next = !current
      enabledRef.current = next
      if (!next) {
        queueRef.current = []
        chunkerRef.current.reset()
        if (supported) window.speechSynthesis.cancel()
        setIsSpeaking(false)
      }
      return next
    })
  }, [supported])

  const updateSettings = useCallback((updates: Partial<SpeechSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...updates }
      settingsRef.current = next
      return next
    })
  }, [])

  const resetSettings = useCallback(() => {
    const next = { ...DEFAULT_SPEECH_SETTINGS }
    settingsRef.current = next
    setSettings(next)
  }, [])

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    settingsRef.current = settings
    saveSpeechSettings(settings)
  }, [settings])

  useEffect(() => {
    if (!supported) return
    const synthesis = window.speechSynthesis
    const loadVoices = () => {
      const available = synthesis.getVoices()
        .filter((voice) => voice.lang.toLowerCase().startsWith('zh'))
        .sort((left, right) => Number(right.localService) - Number(left.localService) || left.name.localeCompare(right.name, 'zh-CN'))
      voicesRef.current = available
      setVoices(available)
    }
    loadVoices()
    synthesis.addEventListener('voiceschanged', loadVoices)
    return () => {
      synthesis.removeEventListener('voiceschanged', loadVoices)
      synthesis.cancel()
    }
  }, [supported])

  return {
    enabled,
    isSpeaking,
    supported,
    voices,
    settings,
    push,
    flush,
    stop,
    toggle,
    setVoiceURI: (voiceURI: string | null) => updateSettings({ voiceURI }),
    setRate: (rate: number) => updateSettings({ rate }),
    setVolume: (volume: number) => updateSettings({ volume }),
    setPitch: (pitch: number) => updateSettings({ pitch }),
    resetSettings,
  }
}
