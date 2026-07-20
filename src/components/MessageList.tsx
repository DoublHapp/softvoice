import { forwardRef } from 'react'
import type { ChatMessage } from '../types/chat'
import { MessageItem } from './MessageItem'

interface MessageListProps {
  messages: ChatMessage[]
  copiedId: string | null
  onCopy: (message: ChatMessage) => void
}

export const MessageList = forwardRef<HTMLDivElement, MessageListProps>(function MessageList(
  { messages, copiedId, onCopy },
  ref,
) {
  return (
    <div className="message-list" ref={ref} aria-live="polite">
      {messages.map((message) => (
        <MessageItem key={message.id} message={message} copied={copiedId === message.id} onCopy={onCopy} />
      ))}
    </div>
  )
})
