import { useState } from 'react'
import { ConversationPanel } from './components/ConversationPanel'
import { ReplySidebar } from './components/ReplySidebar'
import { WorkspaceHeader } from './components/WorkspaceHeader'
import { createDemoConversation } from './data/demoConversation'
import { useReplyCandidates } from './hooks/useReplyCandidates'
import { useVoiceMessage } from './hooks/useVoiceMessage'
import type { ConversationMessage } from './types/workspace'

export default function App() {
  const [messages, setMessages] = useState(createDemoConversation)
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null)
  const [isManualVoiceGenerating, setIsManualVoiceGenerating] = useState(false)
  const [recorderKey, setRecorderKey] = useState(0)
  const replies = useReplyCandidates(messages)
  const voice = useVoiceMessage()
  const selectedMessage = messages.find((message) => message.id === replies.selectedMessageId)

  const appendMessage = (message: Omit<ConversationMessage, 'id' | 'createdAt'>) => {
    setMessages((current) => [...current, {
      ...message,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }),
    }])
  }

  const sendVoice = async (content: string, candidateId?: string) => {
    if (candidateId) setActiveVoiceId(candidateId)
    else setIsManualVoiceGenerating(true)
    const resource = await voice.generate(content)
    if (resource) appendMessage({ sender: 'sales', kind: 'audio', content, ...resource })
    if (candidateId) setActiveVoiceId(null)
    else setIsManualVoiceGenerating(false)
    return Boolean(resource)
  }

  const reset = () => {
    replies.reset()
    voice.reset()
    setActiveVoiceId(null)
    setIsManualVoiceGenerating(false)
    setRecorderKey((current) => current + 1)
    setMessages(createDemoConversation())
  }

  return (
    <div className="workspace-shell">
      <WorkspaceHeader onReset={reset} />
      <main className="workspace-main">
        <ConversationPanel
          messages={messages}
          selectedMessageId={replies.selectedMessageId}
          onSelect={replies.selectMessage}
          onAddCustomerMessage={(content) => appendMessage({ sender: 'customer', kind: 'text', content })}
          onAddSalesMessage={(content) => appendMessage({ sender: 'sales', kind: 'text', content })}
          onSendSalesVoice={sendVoice}
          isSalesVoiceGenerating={isManualVoiceGenerating}
          salesVoiceError={voice.error?.message ?? null}
        />
        <ReplySidebar
          selectedContent={selectedMessage?.content ?? null}
          candidates={replies.candidates}
          isGenerating={replies.isGenerating}
          voiceGenerating={voice.isGenerating}
          error={replies.error ?? voice.error}
          onGenerate={replies.generate}
          onStop={replies.stop}
          onSendText={(content) => appendMessage({ sender: 'sales', kind: 'text', content })}
          onSendVoice={sendVoice}
          activeVoiceId={activeVoiceId}
          recorderKey={recorderKey}
        />
      </main>
      <footer>内部演示工作台 · 请勿输入真实顾客敏感信息</footer>
    </div>
  )
}
