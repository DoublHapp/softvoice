import { MessageCircleMore, Plus, Settings2, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { SpeechSettings } from '../types/speech'
import { SpeechSettingsPanel } from './SpeechSettingsPanel'

interface HeaderProps {
  autoSpeak: boolean
  speechSupported: boolean
  voices: SpeechSynthesisVoice[]
  speechSettings: SpeechSettings
  onToggleSpeak: () => void
  onVoiceChange: (voiceURI: string | null) => void
  onRateChange: (rate: number) => void
  onVolumeChange: (volume: number) => void
  onPitchChange: (pitch: number) => void
  onResetSpeechSettings: () => void
  onNewChat: () => void
}

export function Header(props: HeaderProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!settingsOpen) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!settingsRef.current?.contains(event.target as Node)) setSettingsOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [settingsOpen])

  return (
    <header className="header">
      <div className="brand" aria-label="轻语 AI">
        <span className="brand-mark"><MessageCircleMore size={19} strokeWidth={1.8} /></span>
        <span>轻语</span>
      </div>
      <div className="header-actions">
        <button
          className={`speak-toggle ${props.autoSpeak ? 'is-on' : ''}`}
          type="button"
          role="switch"
          aria-checked={props.autoSpeak}
          disabled={!props.speechSupported}
          onClick={props.onToggleSpeak}
        >
          {props.autoSpeak ? <Volume2 size={17} /> : <VolumeX size={17} />}
          <span>自动朗读</span>
          <span className="switch-track"><span /></span>
        </button>
        <div className="speech-settings" ref={settingsRef}>
          <button
            className={`speech-settings-button ${settingsOpen ? 'is-open' : ''}`}
            type="button"
            aria-label="打开语音设置"
            aria-expanded={settingsOpen}
            disabled={!props.speechSupported}
            onClick={() => setSettingsOpen((current) => !current)}
          >
            <Settings2 size={17} />
          </button>
          {settingsOpen && (
            <SpeechSettingsPanel
              voices={props.voices}
              settings={props.speechSettings}
              onVoiceChange={props.onVoiceChange}
              onRateChange={props.onRateChange}
              onVolumeChange={props.onVolumeChange}
              onPitchChange={props.onPitchChange}
              onReset={props.onResetSpeechSettings}
            />
          )}
        </div>
        <button className="new-chat" type="button" onClick={props.onNewChat}>
          <Plus size={18} />
          <span>新对话</span>
        </button>
      </div>
    </header>
  )
}
