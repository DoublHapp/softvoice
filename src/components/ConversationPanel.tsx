import { Download, LoaderCircle, Plus, Send, UserRound, Volume2 } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { demoCustomer } from '../data/demoConversation'
import type { ConversationMessage } from '../types/workspace'

interface ConversationPanelProps {
  messages: ConversationMessage[]
  selectedMessageId: string | null
  onSelect: (id: string) => void
  onAddCustomerMessage: (content: string) => void
  onAddSalesMessage: (content: string) => void
  onSendSalesVoice: (content: string) => Promise<boolean>
  isSalesVoiceGenerating: boolean
  salesVoiceError: string | null
}

export function ConversationPanel({ messages, selectedMessageId, onSelect, onAddCustomerMessage, onAddSalesMessage, onSendSalesVoice, isSalesVoiceGenerating, salesVoiceError }: ConversationPanelProps) {
  const [customerDraft, setCustomerDraft] = useState('')
  const [salesDraft, setSalesDraft] = useState('')
  const [activeComposer, setActiveComposer] = useState<'customer' | 'sales'>('customer')

  const submitCustomer = () => {
    const content = customerDraft.trim()
    if (!content) return
    onAddCustomerMessage(content)
    setCustomerDraft('')
  }

  const submitSalesText = () => {
    const content = salesDraft.trim()
    if (!content || isSalesVoiceGenerating) return
    onAddSalesMessage(content)
    setSalesDraft('')
  }

  const submitSalesVoice = async () => {
    const content = salesDraft.trim()
    if (!content || isSalesVoiceGenerating) return
    if (await onSendSalesVoice(content)) setSalesDraft('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, submit: () => void) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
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
      <div className="composer-role-switch" aria-label="消息输入角色">
        <button type="button" aria-pressed={activeComposer === 'customer'} onClick={() => setActiveComposer('customer')}>客户输入</button>
        <button type="button" aria-pressed={activeComposer === 'sales'} onClick={() => setActiveComposer('sales')}>销售输入</button>
      </div>
      <div className="dual-composer">
        <section className={`composer-card customer-composer-card ${activeComposer === 'customer' ? 'is-active' : ''}`}>
          <div className="composer-card-heading"><span>客户消息</span><small>加入左侧客户会话</small></div>
          <label htmlFor="customer-message">客户消息</label>
          <textarea id="customer-message" aria-label="客户消息" value={customerDraft} maxLength={1000} placeholder="输入客户刚刚发来的消息…" onChange={(event) => setCustomerDraft(event.target.value)} onKeyDown={(event) => handleKeyDown(event, submitCustomer)} />
          <div className="composer-actions"><span>{customerDraft.length}/1000</span><button type="button" disabled={!customerDraft.trim()} onClick={submitCustomer}><Plus size={15} />加入会话</button></div>
        </section>
        <section className={`composer-card sales-composer-card ${activeComposer === 'sales' ? 'is-active' : ''}`}>
          <div className="composer-card-heading"><span>销售回复</span><small>直接发送到右侧</small></div>
          <label htmlFor="sales-message">销售回复</label>
          <textarea id="sales-message" aria-label="销售回复" value={salesDraft} maxLength={500} disabled={isSalesVoiceGenerating} placeholder="输入你想直接回复客户的内容…" onChange={(event) => setSalesDraft(event.target.value)} onKeyDown={(event) => handleKeyDown(event, submitSalesText)} />
          {salesVoiceError && <p className="composer-error" role="alert">{salesVoiceError}</p>}
          <div className="composer-actions"><span>{salesDraft.length}/500</span><div><button type="button" disabled={!salesDraft.trim() || isSalesVoiceGenerating} onClick={submitSalesText}><Send size={14} />发送文字</button><button type="button" className="voice-send-button" disabled={!salesDraft.trim() || isSalesVoiceGenerating} onClick={submitSalesVoice}>{isSalesVoiceGenerating ? <LoaderCircle className="is-spinning" size={14} /> : <Volume2 size={14} />}{isSalesVoiceGenerating ? '正在生成语音' : '语音发送'}</button></div></div>
        </section>
      </div>
    </section>
  )
}
