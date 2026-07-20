export interface SpeechSettings {
  voiceURI: string | null
  rate: number
  volume: number
  pitch: number
}

export const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  voiceURI: null,
  rate: 1,
  volume: 1,
  pitch: 1,
}

export const SPEECH_SETTING_RANGES = {
  rate: { min: 0.5, max: 2, step: 0.1 },
  volume: { min: 0, max: 1, step: 0.1 },
  pitch: { min: 0.5, max: 2, step: 0.1 },
} as const
