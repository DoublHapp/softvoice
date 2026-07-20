import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSpeechRecognition } from './useSpeechRecognition'

class RecognitionMock extends EventTarget {
  static instance: RecognitionMock
  lang = ''
  continuous = true
  interimResults = true
  start = vi.fn()
  stop = vi.fn()
  abort = vi.fn()
  onresult: ((event: Event & { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null = null
  onerror: ((event: Event & { error: string }) => void) | null = null
  onend: (() => void) | null = null

  constructor() {
    super()
    RecognitionMock.instance = this
  }
}

describe('useSpeechRecognition', () => {
  afterEach(() => {
    delete window.SpeechRecognition
    delete window.webkitSpeechRecognition
  })

  it('在不支持时提供降级状态', () => {
    const { result } = renderHook(() => useSpeechRecognition(vi.fn()))
    expect(result.current.isSupported).toBe(false)
  })

  it('识别中文结果后交给输入框确认', () => {
    window.webkitSpeechRecognition = RecognitionMock as never
    const onResult = vi.fn()
    const { result } = renderHook(() => useSpeechRecognition(onResult))

    act(() => result.current.startListening())
    expect(RecognitionMock.instance.lang).toBe('zh-CN')
    expect(result.current.isListening).toBe(true)
    act(() => RecognitionMock.instance.onresult?.(Object.assign(new Event('result'), {
      results: [{ 0: { transcript: '你好世界' }, isFinal: true }],
    })))
    expect(onResult).toHaveBeenCalledWith('你好世界')
  })

  it('显示权限错误并支持停止', () => {
    window.SpeechRecognition = RecognitionMock as never
    const { result } = renderHook(() => useSpeechRecognition(vi.fn()))
    act(() => result.current.startListening())
    act(() => RecognitionMock.instance.onerror?.(Object.assign(new Event('error'), { error: 'not-allowed' })))
    expect(result.current.error).toContain('麦克风权限')
    act(() => result.current.stopListening())
    expect(RecognitionMock.instance.stop).toHaveBeenCalled()
  })
})
