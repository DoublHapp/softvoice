import { RotateCcw, ShieldCheck } from 'lucide-react'
import { demoCustomer } from '../data/demoConversation'

interface WorkspaceHeaderProps {
  onReset: () => void
}

export function WorkspaceHeader({ onReset }: WorkspaceHeaderProps) {
  return (
    <header className="workspace-header">
      <div className="workspace-brand">
        <span className="workspace-logo">和</span>
        <div>
          <div className="title-line"><h1>药店销售 AI 回复工作台</h1><span className="demo-badge">DEMO</span></div>
          <p><ShieldCheck size={14} /> 安全关怀 · 专业药师咨询引导</p>
        </div>
      </div>
      <div className="workspace-header-actions">
        <span className="customer-pill">当前顾客：{demoCustomer.name}</span>
        <button className="secondary-button" type="button" onClick={onReset}><RotateCcw size={15} />重置演示</button>
      </div>
    </header>
  )
}
