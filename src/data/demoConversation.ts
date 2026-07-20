import type { ConversationMessage } from '../types/workspace'

export const demoCustomer = {
  name: '王阿姨',
  age: 68,
  tag: '慢病关怀客户',
  store: '春和大药房 · 湖滨店',
}

export const demoConversation: ConversationMessage[] = [
  { id: 'demo-customer-1', sender: 'customer', kind: 'text', content: '小林你好，上次买的降压药快吃完了，最近天气热，我有时候会觉得没力气。', createdAt: '09:18' },
  { id: 'demo-sales-1', sender: 'sales', kind: 'text', content: '王阿姨您好，我记得您。天气热要注意休息和补水，用药仍按医生交代的方案来。', createdAt: '09:22' },
  { id: 'demo-customer-2', sender: 'customer', kind: 'text', content: '好的。那我这两天要不要少吃一点？你们店里药师今天在吗？', createdAt: '09:26' },
]

export const createDemoConversation = () => demoConversation.map((message) => ({ ...message }))
