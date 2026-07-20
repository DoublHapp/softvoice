import { DEFAULT_SPEECH_SETTINGS, SPEECH_SETTING_RANGES } from '../types/speech'
import type { SpeechSettings } from '../types/speech'

export const SPEECH_SETTINGS_STORAGE_KEY = 'voice-tool:speech-settings'

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function normalizeSpeechSettings(value: unknown): SpeechSettings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_SPEECH_SETTINGS }
  const settings = value as Record<string, unknown>
  const voiceURI = settings.voiceURI === null || typeof settings.voiceURI === 'string'
    ? settings.voiceURI
    : DEFAULT_SPEECH_SETTINGS.voiceURI
  const rate = typeof settings.rate === 'number' && Number.isFinite(settings.rate)
    ? clamp(settings.rate, SPEECH_SETTING_RANGES.rate.min, SPEECH_SETTING_RANGES.rate.max)
    : DEFAULT_SPEECH_SETTINGS.rate
  const volume = typeof settings.volume === 'number' && Number.isFinite(settings.volume)
    ? clamp(settings.volume, SPEECH_SETTING_RANGES.volume.min, SPEECH_SETTING_RANGES.volume.max)
    : DEFAULT_SPEECH_SETTINGS.volume
  const pitch = typeof settings.pitch === 'number' && Number.isFinite(settings.pitch)
    ? clamp(settings.pitch, SPEECH_SETTING_RANGES.pitch.min, SPEECH_SETTING_RANGES.pitch.max)
    : DEFAULT_SPEECH_SETTINGS.pitch

  return { voiceURI, rate, volume, pitch }
}

export function loadSpeechSettings(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(SPEECH_SETTINGS_STORAGE_KEY)
    return saved ? normalizeSpeechSettings(JSON.parse(saved)) : { ...DEFAULT_SPEECH_SETTINGS }
  } catch {
    return { ...DEFAULT_SPEECH_SETTINGS }
  }
}

export function saveSpeechSettings(settings: SpeechSettings, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(SPEECH_SETTINGS_STORAGE_KEY, JSON.stringify(normalizeSpeechSettings(settings)))
  } catch {
    return
  }
}
