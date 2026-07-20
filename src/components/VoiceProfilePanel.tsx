import { Mic, RotateCcw, Square } from 'lucide-react'
import { useVoiceSampleRecorder } from '../hooks/useVoiceSampleRecorder'

export function VoiceProfilePanel() {
  const recorder = useVoiceSampleRecorder()
  return (
    <section className="voice-profile">
      <div className="section-heading"><span className="icon-box"><Mic size={17} /></span><div><h3>销售音色样本</h3><p>为后续个性化音色准备</p></div></div>
      <p className="voice-disclosure">样本仅保存在当前浏览器；本期发送语音使用 MiniMax 成熟女声，尚未进行音色学习或克隆。</p>
      {recorder.error && <p className="inline-error" role="alert">{recorder.error}</p>}
      {recorder.audioUrl && <audio className="sample-player" controls src={recorder.audioUrl} />}
      <div className="recorder-actions">
        {recorder.status === 'recording' ? <button type="button" className="recording-button" onClick={recorder.stop}><Square size={14} />停止录制</button> : <button type="button" onClick={recorder.start} disabled={recorder.status === 'unsupported'}><Mic size={14} />{recorder.status === 'recorded' ? '重新录制' : '开始录制'}</button>}
        {recorder.status === 'recorded' && <button type="button" className="text-button" onClick={recorder.reset}><RotateCcw size={13} />清除</button>}
      </div>
      {recorder.status === 'unsupported' && <p className="muted-caption">当前浏览器不支持本地录音。</p>}
    </section>
  )
}
