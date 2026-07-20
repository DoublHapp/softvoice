import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSpeechSynthesis } from './useSpeechSynthesis'

class UtteranceMock {
  lang = ''
  rate = 1
  volume = 1
  pitch = 1
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(public text: string) {}
}

describe('useSpeechSynthesis', () => {
  const spoken: UtteranceMock[] = []
  const synthesis = {
    speaking: false,
    getVoices: vi.fn<() => SpeechSynthesisVoice[]>(() => []),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: vi.fn((utterance: UtteranceMock) => {
      spoken.push(utterance)
      synthesis.speaking = true
    }),
    cancel: vi.fn(() => { synthesis.speaking = false }),
  }

  beforeEach(() => {
    spoken.length = 0
    synthesis.speaking = false
    synthesis.speak.mockClear()
    synthesis.cancel.mockClear()
    synthesis.getVoices.mockReset().mockReturnValue([])
    synthesis.addEventListener.mockClear()
    synthesis.removeEventListener.mockClear()
    localStorage.clear()
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: UtteranceMock })
    vi.stubGlobal('SpeechSynthesisUtterance', UtteranceMock)
  })

  afterEach(() => vi.unstubAllGlobals())

  it('按完整句子排队朗读并刷新尾部', () => {
    const { result } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.push('第一句。第二'))
    expect(spoken[0]?.text).toBe('第一句。')
    act(() => result.current.flush())
    act(() => {
      synthesis.speaking = false
      spoken[0]?.onend?.()
    })
    expect(spoken[1]?.text).toBe('第二')
  })

  it('关闭或停止时取消朗读', () => {
    const { result } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.push('一句话。'))
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(false)
    expect(synthesis.cancel).toHaveBeenCalled()
    act(() => result.current.stop())
    expect(synthesis.cancel).toHaveBeenCalledTimes(2)
  })

  it('只加载中文音色并应用保存的参数', () => {
    const chineseVoice = { voiceURI: 'zh-local', name: '中文', lang: 'zh-CN', localService: true } as SpeechSynthesisVoice
    const remoteVoice = { voiceURI: 'zh-remote', name: '远程中文', lang: 'zh-TW', localService: false } as SpeechSynthesisVoice
    const englishVoice = { voiceURI: 'en', name: 'English', lang: 'en-US', localService: true } as SpeechSynthesisVoice
    synthesis.getVoices.mockReturnValue([remoteVoice, englishVoice, chineseVoice])
    localStorage.setItem('voice-tool:speech-settings', JSON.stringify({ voiceURI: 'zh-local', rate: 1.5, volume: 0.6, pitch: 1.2 }))
    const { result } = renderHook(() => useSpeechSynthesis())

    expect(result.current.voices.map((voice) => voice.voiceURI)).toEqual(['zh-local', 'zh-remote'])
    act(() => result.current.push('测试。'))
    expect(spoken[0]).toMatchObject({ lang: 'zh-CN', rate: 1.5, volume: 0.6, pitch: 1.2, voice: chineseVoice })
  })

  it('修改参数从下一句生效并支持恢复默认', () => {
    const { result } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.push('第一句。'))
    act(() => result.current.setRate(1.8))
    act(() => result.current.push('第二句。'))
    act(() => {
      synthesis.speaking = false
      spoken[0]?.onend?.()
    })
    expect(spoken[0]?.rate).toBe(1)
    expect(spoken[1]?.rate).toBe(1.8)
    act(() => result.current.resetSettings())
    expect(result.current.settings).toMatchObject({ rate: 1, volume: 1, pitch: 1, voiceURI: null })
  })
})
