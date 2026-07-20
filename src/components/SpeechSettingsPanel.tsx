import type { SpeechSettings } from '../types/speech'
import { SPEECH_SETTING_RANGES } from '../types/speech'

interface SpeechSettingsPanelProps {
  voices: SpeechSynthesisVoice[]
  settings: SpeechSettings
  onVoiceChange: (voiceURI: string | null) => void
  onRateChange: (rate: number) => void
  onVolumeChange: (volume: number) => void
  onPitchChange: (pitch: number) => void
  onReset: () => void
}

export function SpeechSettingsPanel(props: SpeechSettingsPanelProps) {
  return (
    <div className="speech-settings-panel" role="dialog" aria-label="语音设置">
      <div className="settings-heading">
        <strong>语音设置</strong>
        <button type="button" onClick={props.onReset}>恢复默认</button>
      </div>
      <label className="voice-field">
        <span>中文音色</span>
        <select
          aria-label="中文音色"
          value={props.voices.some((voice) => voice.voiceURI === props.settings.voiceURI) ? props.settings.voiceURI ?? '' : ''}
          disabled={props.voices.length === 0}
          onChange={(event) => props.onVoiceChange(event.target.value || null)}
        >
          <option value="">系统默认中文音色</option>
          {props.voices.map((voice) => (
            <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}（{voice.lang}）</option>
          ))}
        </select>
      </label>
      <label className="range-field">
        <span><span>语速</span><output>{props.settings.rate.toFixed(1)}x</output></span>
        <input
          aria-label="语速"
          type="range"
          {...SPEECH_SETTING_RANGES.rate}
          value={props.settings.rate}
          onChange={(event) => props.onRateChange(event.currentTarget.valueAsNumber)}
        />
      </label>
      <label className="range-field">
        <span><span>音量</span><output>{Math.round(props.settings.volume * 100)}%</output></span>
        <input
          aria-label="音量"
          type="range"
          {...SPEECH_SETTING_RANGES.volume}
          value={props.settings.volume}
          onChange={(event) => props.onVolumeChange(event.currentTarget.valueAsNumber)}
        />
      </label>
      <label className="range-field">
        <span><span>音调</span><output>{props.settings.pitch.toFixed(1)}</output></span>
        <input
          aria-label="音调"
          type="range"
          {...SPEECH_SETTING_RANGES.pitch}
          value={props.settings.pitch}
          onChange={(event) => props.onPitchChange(event.currentTarget.valueAsNumber)}
        />
      </label>
    </div>
  )
}
