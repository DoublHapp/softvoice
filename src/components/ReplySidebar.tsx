import { MessageSquareText, Send, Sparkles, Square, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReplyCandidate, WorkspaceError } from '../types/workspace'
import { VoiceProfilePanel } from './VoiceProfilePanel'

interface ReplySidebarProps {
  selectedContent: string | null
  candidates: ReplyCandidate[]
  isGenerating: boolean
  voiceGenerating: boolean
  error: WorkspaceError | null
  onGenerate: () => void
  onStop: () => void
  onSendText: (content: string) => void
  onSendVoice: (content: string, candidateId: string) => void
  activeVoiceId: string | null
  recorderKey: number
}

export function ReplySidebar(props: ReplySidebarProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  useEffect(() => setDrafts(Object.fromEntries(props.candidates.map((candidate) => [candidate.id, candidate.content]))), [props.candidates])

  return (
    <aside className="reply-sidebar" aria-labelledby="reply-sidebar-title">
      <section className="reply-card">
        <div className="section-heading"><span className="icon-box"><Sparkles size={17} /></span><div><h2 id="reply-sidebar-title">AI 回复建议</h2><p>基于选中消息之前的完整上下文</p></div></div>
        {props.selectedContent ? <div className="selected-question"><span>正在回复</span><p>{props.selectedContent}</p></div> : <div className="sidebar-empty"><MessageSquareText size={28} /><p>请先在左侧选择一条顾客消息</p><span>销售消息不会成为 AI 提问目标</span></div>}
        {props.error && <p className="inline-error" role="alert">{props.error.message}</p>}
        {props.selectedContent && props.candidates.length === 0 && <button className="primary-button generate-button" type="button" onClick={props.isGenerating ? props.onStop : props.onGenerate}>{props.isGenerating ? <><Square size={14} />停止生成</> : <><Sparkles size={15} />生成 3 条回复</>}</button>}
        <div className="candidate-list">
          {props.candidates.map((candidate, index) => {
            const value = drafts[candidate.id] ?? candidate.content
            const voiceActive = props.voiceGenerating && props.activeVoiceId === candidate.id
            return <article className="candidate-card" key={candidate.id}>
              <div className="candidate-title"><span>建议 {index + 1}</span><em>{candidate.tone}</em></div>
              <textarea aria-label={`${candidate.tone}回复`} value={value} maxLength={500} onChange={(event) => setDrafts((current) => ({ ...current, [candidate.id]: event.target.value }))} />
              <div className="candidate-footer"><span>{value.length}/500</span><div><button type="button" disabled={!value.trim() || props.voiceGenerating} onClick={() => props.onSendText(value)}><Send size={13} />发送文字</button><button className="voice-button" type="button" disabled={!value.trim() || props.voiceGenerating} onClick={() => props.onSendVoice(value, candidate.id)}><Volume2 size={13} />{voiceActive ? '生成中…' : '生成语音并发送'}</button></div></div>
            </article>
          })}
        </div>
      </section>
      <VoiceProfilePanel key={props.recorderKey} />
      <p className="safety-note">AI 建议仅用于日常关怀与咨询引导，不替代医生诊断或专业药师意见。</p>
    </aside>
  )
}
