import { Download, Plus, UserRound } from 'lucide-react'
import { useState } from 'react'
import { demoCustomer } from '../data/demoConversation'
import type { ConversationMessage } from '../types/workspace'

interface ConversationPanelProps {
  messages: ConversationMessage[]
  selectedMessageId: string | null
  onSelect: (id: string) => void
  onAddCustomerMessage: (content: string) => void
}

export function ConversationPanel({ messages, selectedMessageId, onSelect, onAddCustomerMessage }: ConversationPanelProps) {
  const [draft, setDraft] = useState('')
  const submit = () => {
    if (!draft.trim()) return
    onAddCustomerMessage(draft.trim())
    setDraft('')
  }

  return (
    <section className="conversation-panel" aria-label="模拟顾客会话">
      <div className="customer-summary">
        <span className="customer-avatar"><UserRound size={23} /></span>
        <div><strong>{demoCustomer.name}</strong><p>{demoCustomer.age} 岁 · {demoCustomer.tag}</p></div>
        <span className="store-label">{demoCustomer.store}</span>
      </div>
      <div className="conversation-notice">模拟企业微信会话 · 点击顾客消息，让 AI 结合此前上下文生成回复</div>
      <div className="conversation-messages">
        {messages.map((message) => message.sender === 'customer' ? (
          <button
            key={message.id}
            type="button"
            className={`conversation-row customer-row ${selectedMessageId === message.id ? 'is-selected' : ''}`}
            aria-pressed={selectedMessageId === message.id}
            aria-label={`选择顾客消息：${message.content}`}
            onClick={() => onSelect(message.id)}
          >
            <span className="mini-avatar">王</span>
            <span className="message-stack"><span className="message-meta">{demoCustomer.name} · {message.createdAt}</span><span className="message-bubble">{message.content}</span><span className="select-hint">{selectedMessageId === message.id ? '已选中，前往右侧生成回复' : '选择这条消息'}</span></span>
          </button>
        ) : (
          <div key={message.id} className="conversation-row sales-row">
            <div className="message-stack"><span className="message-meta">销售小林 · {message.createdAt}</span><div className={`message-bubble ${message.kind === 'audio' ? 'audio-bubble' : ''}`}>
              <span>{message.content}</span>
              {message.kind === 'audio' && message.audioUrl && <><audio title="销售语音回复" controls src={message.audioUrl} /><a href={message.audioUrl} download={message.fileName}><Download size={13} />下载 MP3</a></>}
            </div></div>
            <span className="mini-avatar sales-avatar">林</span>
          </div>
        ))}
      </div>
      <div className="customer-composer">
        <label htmlFor="customer-message">新增模拟顾客消息</label>
        <div><textarea id="customer-message" aria-label="新增顾客消息" value={draft} maxLength={1000} placeholder="输入顾客刚刚发来的消息…" onChange={(event) => setDraft(event.target.value)} /><button type="button" disabled={!draft.trim()} onClick={submit}><Plus size={16} />加入会话</button></div>
      </div>
    </section>
  )
}
