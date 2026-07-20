import { Keyboard, Mic } from 'lucide-react'

interface EmptyStateProps {
  recognitionSupported: boolean
}

export function EmptyState({ recognitionSupported }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <div className="welcome-orb" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="eyebrow">随时都可以开始</p>
      <h1>你好，想聊些什么？</h1>
      <p className="welcome-copy">我会认真听你说，也会用自然、简洁的方式回应你。</p>
      <div className="ability-row">
        <span><Keyboard size={16} />输入文字</span>
        <i />
        <span className={!recognitionSupported ? 'is-muted' : ''}><Mic size={16} />{recognitionSupported ? '语音输入' : '语音暂不可用'}</span>
      </div>
    </section>
  )
}
