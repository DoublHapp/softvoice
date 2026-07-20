import { useCallback, useEffect, useRef, useState } from 'react'

type RecorderStatus = 'idle' | 'recording' | 'recorded' | 'unsupported' | 'error'

export function useVoiceSampleRecorder() {
  const supported = typeof navigator.mediaDevices?.getUserMedia === 'function'
    && typeof (globalThis as { MediaRecorder?: unknown }).MediaRecorder === 'function'
  const [status, setStatus] = useState<RecorderStatus>(supported ? 'idle' : 'unsupported')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const clearAudio = useCallback(() => {
    setAudioUrl((current) => {
      if (current) URL.revokeObjectURL(current)
      return null
    })
  }, [])

  const start = useCallback(async () => {
    if (!supported) return
    clearAudio()
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      const preferred = ['audio/webm;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported?.(type))
      const recorder = new MediaRecorder(stream, preferred ? { mimeType: preferred } : undefined)
      recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size) setAudioUrl(URL.createObjectURL(blob))
        releaseStream()
        setStatus(blob.size ? 'recorded' : 'idle')
      }
      recorder.start()
      setStatus('recording')
    } catch {
      releaseStream()
      setStatus('error')
      setError('无法使用麦克风，请检查浏览器权限和录音设备。')
    }
  }, [clearAudio, releaseStream, supported])

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    else releaseStream()
  }, [releaseStream])

  const reset = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    recorderRef.current = null
    releaseStream()
    clearAudio()
    setError(null)
    setStatus(supported ? 'idle' : 'unsupported')
  }, [clearAudio, releaseStream, supported])

  useEffect(() => reset, [reset])

  return { status, audioUrl, error, start, stop, reset }
}
