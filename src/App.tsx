import { useEffect, useRef, useState } from 'react'
import { Composer } from './components/Composer'
import { EmptyState } from './components/EmptyState'
import { Header } from './components/Header'
import { MessageList } from './components/MessageList'
import { useChat } from './hooks/useChat'
import { useSpeechRecognition } from './hooks/useSpeechRecognition'
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis'
import type { ChatMessage } from './types/chat'

export default function App() {
  const [draft, setDraft] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const messagesRef = useRef<HTMLDivElement>(null)
  const speech = useSpeechSynthesis()
  const chat = useChat({
    onAssistantChunk: speech.push,
    onAssistantComplete: speech.flush,
    onStop: speech.stop,
  })
  const recognition = useSpeechRecognition((text) => {
    setDraft((current) => current.trim() ? `${current.trimEnd()} ${text}` : text)
  })

  useEffect(() => {
    const container = messagesRef.current
    if (container) container.scrollTo({
      top: container.scrollHeight,
      behavior: chat.isGenerating ? 'auto' : 'smooth',
    })
  }, [chat.isGenerating, chat.messages])

  const handleSend = async () => {
    const value = draft
    const accepted = await chat.send(value)
    if (accepted) setDraft('')
  }

  const handleNewChat = () => {
    if (chat.messages.length > 0 && !window.confirm('要开始一段新对话吗？当前内容会被清空。')) return
    recognition.stopListening()
    chat.reset()
    setDraft('')
  }

  const handleCopy = async (message: ChatMessage) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error()
      await navigator.clipboard.writeText(message.content)
      setCopiedId(message.id)
      window.setTimeout(() => setCopiedId(null), 1_800)
    } catch {
      chat.clearError()
      window.alert('复制失败，请手动选择文字复制。')
    }
  }

  const visibleError = chat.error?.message ?? recognition.error

  return (
    <div className="app-shell">
      <Header
        autoSpeak={speech.enabled}
        speechSupported={speech.supported}
        voices={speech.voices}
        speechSettings={speech.settings}
        onToggleSpeak={speech.toggle}
        onVoiceChange={speech.setVoiceURI}
        onRateChange={speech.setRate}
        onVolumeChange={speech.setVolume}
        onPitchChange={speech.setPitch}
        onResetSpeechSettings={speech.resetSettings}
        onNewChat={handleNewChat}
      />
      <main className={`chat-main ${chat.messages.length ? 'has-messages' : ''}`}>
        {chat.messages.length === 0 ? (
          <EmptyState recognitionSupported={recognition.isSupported} />
        ) : (
          <MessageList ref={messagesRef} messages={chat.messages} copiedId={copiedId} onCopy={handleCopy} />
        )}
        <Composer
          value={draft}
          isGenerating={chat.isGenerating}
          isListening={recognition.isListening}
          recognitionSupported={recognition.isSupported}
          error={visibleError}
          onChange={setDraft}
          onSend={handleSend}
          onStop={chat.stop}
          onToggleListening={recognition.isListening ? recognition.stopListening : recognition.startListening}
          onDismissError={() => {
            chat.clearError()
            recognition.clearError()
          }}
        />
      </main>
      <footer>AI 的回答可能有误，请注意核实重要信息</footer>
    </div>
  )
}
