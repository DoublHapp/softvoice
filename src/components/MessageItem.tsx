import { Check, Copy } from 'lucide-react'
import type { ChatMessage } from '../types/chat'

interface MessageItemProps {
  message: ChatMessage
  copied: boolean
  onCopy: (message: ChatMessage) => void
}

export function MessageItem({ message, copied, onCopy }: MessageItemProps) {
  const isAssistant = message.role === 'assistant'

  return (
    <article className={`message ${isAssistant ? 'assistant-message' : 'user-message'}`}>
      {isAssistant && <span className="assistant-avatar">轻</span>}
      <div className="message-body">
        <div className="message-content">
          {message.content}
          {message.streaming && <span className="typing-dots" aria-label="正在生成"><i /><i /><i /></span>}
        </div>
        {isAssistant && message.content && !message.streaming && (
          <button className="copy-button" type="button" onClick={() => onCopy(message)}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? '已复制' : '复制'}
          </button>
        )}
      </div>
    </article>
  )
}
