import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SPEECH_SETTINGS } from '../types/speech'
import { loadSpeechSettings, normalizeSpeechSettings, saveSpeechSettings, SPEECH_SETTINGS_STORAGE_KEY } from './speechSettings'

describe('speechSettings', () => {
  beforeEach(() => localStorage.clear())

  it('读取合法设置并收敛越界数值', () => {
    localStorage.setItem(SPEECH_SETTINGS_STORAGE_KEY, JSON.stringify({ voiceURI: 'voice-a', rate: 3, volume: -1, pitch: 1.4 }))
    expect(loadSpeechSettings()).toEqual({ voiceURI: 'voice-a', rate: 2, volume: 0, pitch: 1.4 })
  })

  it('损坏或字段异常时回退对应默认值', () => {
    localStorage.setItem(SPEECH_SETTINGS_STORAGE_KEY, '{bad')
    expect(loadSpeechSettings()).toEqual(DEFAULT_SPEECH_SETTINGS)
    expect(normalizeSpeechSettings({ voiceURI: 1, rate: 'fast', volume: 0.6 })).toEqual({
      voiceURI: null,
      rate: 1,
      volume: 0.6,
      pitch: 1,
    })
  })

  it('存储不可用时静默处理', () => {
    const storage = { setItem: vi.fn(() => { throw new Error('blocked') }) }
    expect(() => saveSpeechSettings(DEFAULT_SPEECH_SETTINGS, storage)).not.toThrow()
  })
})
