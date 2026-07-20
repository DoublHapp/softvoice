import { Mic, Send, Square, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

interface ComposerProps {
  value: string
  isGenerating: boolean
  isListening: boolean
  recognitionSupported: boolean
  error: string | null
  onChange: (value: string) => void
  onSend: () => void
  onStop: () => void
  onToggleListening: () => void
  onDismissError: () => void
}

export function Composer(props: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isSendDisabled = !props.value.trim() || props.value.length > 4_000

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`
  }, [props.value])

  return (
    <div className="composer-area">
      {props.error && (
        <div className="error-banner" role="alert">
          <span>{props.error}</span>
          <button type="button" aria-label="关闭提示" onClick={props.onDismissError}><X size={16} /></button>
        </div>
      )}
      {props.isListening && <div className="listening-status"><i />正在聆听，请自然地说话</div>}
      <div className={`composer ${props.isListening ? 'is-listening' : ''}`}>
        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={4_000}
          value={props.value}
          aria-label="消息输入"
          placeholder="在这里输入想说的话…"
          disabled={props.isGenerating}
          onChange={(event) => props.onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (!props.isGenerating && !isSendDisabled) props.onSend()
            }
          }}
        />
        <div className="composer-actions">
          {props.recognitionSupported ? (
            <button
              type="button"
              className={`mic-button ${props.isListening ? 'is-active' : ''}`}
              aria-label={props.isListening ? '停止语音输入' : '开始语音输入'}
              disabled={props.isGenerating}
              onClick={props.onToggleListening}
            >
              <Mic size={21} />
            </button>
          ) : <span className="voice-unavailable">当前浏览器可使用文字聊天</span>}
          <span className={`character-count ${props.value.length > 3_800 ? 'is-visible' : ''}`}>{props.value.length}/4000</span>
          {props.isGenerating ? (
            <button className="send-button stop-button" type="button" aria-label="停止生成" onClick={props.onStop}>
              <Square size={15} fill="currentColor" />
            </button>
          ) : (
            <button className="send-button" type="button" aria-label="发送消息" disabled={isSendDisabled} onClick={props.onSend}>
              <Send size={19} />
            </button>
          )}
        </div>
      </div>
      <p className="composer-hint">Enter 发送 · Shift + Enter 换行</p>
    </div>
  )
}
