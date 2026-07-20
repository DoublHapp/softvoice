import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

const candidates = [
  { id: '1', tone: '简洁关怀', content: '王阿姨您好，最近用药还顺利吗？' },
  { id: '2', tone: '耐心解释', content: '如有不适，建议先咨询医生或药师。' },
  { id: '3', tone: '自然跟进', content: '需要我帮您联系门店药师吗？' },
]

describe('App', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ candidates }))
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:voice') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  })

  afterEach(() => vi.restoreAllMocks())

  it('显示内置对话、回复侧栏和音色边界', () => {
    render(<App />)
    expect(screen.getByText('药店销售 AI 回复工作台')).toBeInTheDocument()
    expect(screen.getByText(/降压药快吃完了/)).toBeInTheDocument()
    expect(screen.getByText('AI 回复建议')).toBeInTheDocument()
    expect(screen.getByText(/尚未进行音色学习或克隆/)).toBeInTheDocument()
    expect(screen.getByLabelText('客户消息')).toBeInTheDocument()
    expect(screen.getByLabelText('销售回复')).toBeInTheDocument()
  })

  it('加入客户消息但不自动选择或生成候选', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('客户消息'), { target: { value: '新客户消息' } })
    fireEvent.click(screen.getByRole('button', { name: '加入会话' }))
    expect(screen.getByText('新客户消息')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '选择顾客消息：新客户消息' })).toHaveAttribute('aria-pressed', 'false')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('销售可不依赖 AI 候选直接发送手工文字', () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('销售回复'), { target: { value: '手工销售回复' } })
    fireEvent.click(screen.getByRole('button', { name: '发送文字' }))
    expect(screen.getAllByText('手工销售回复').some((element) => element.tagName === 'SPAN')).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('销售手工语音发送编辑文本并显示播放器与下载入口', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(new Blob(['mp3'], { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }))
    render(<App />)
    fireEvent.change(screen.getByLabelText('销售回复'), { target: { value: '手工语音回复' } })
    fireEvent.click(screen.getByRole('button', { name: '语音发送' }))
    await waitFor(() => expect(screen.getByTitle('销售语音回复')).toBeInTheDocument())
    expect(fetch).toHaveBeenCalledWith('/api/tts', expect.objectContaining({ body: JSON.stringify({ text: '手工语音回复' }) }))
    expect(screen.getByRole('link', { name: '下载 MP3' })).toHaveAttribute('href', 'blob:voice')
  })

  it('手工语音失败时不增加消息并保留销售草稿', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ error: { code: 'UPSTREAM_ERROR', message: '语音服务失败' } }, { status: 502 }))
    render(<App />)
    const salesInput = screen.getByLabelText('销售回复')
    fireEvent.change(salesInput, { target: { value: '请保留的草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '语音发送' }))
    expect((await screen.findAllByText('语音生成暂时失败，请稍后重试。')).length).toBeGreaterThan(0)
    expect(salesInput).toHaveValue('请保留的草稿')
    expect(screen.queryByTitle('销售语音回复')).not.toBeInTheDocument()
  })

  it('选择顾客消息、生成候选并发送编辑后的文字', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /选择顾客消息：.*降压药快吃完了/ }))
    fireEvent.click(screen.getByRole('button', { name: '生成 3 条回复' }))
    const editor = await screen.findByDisplayValue(candidates[0].content)
    fireEvent.change(editor, { target: { value: '编辑后的安全回复' } })
    fireEvent.click(screen.getAllByRole('button', { name: '发送文字' })[1])
    expect(screen.getAllByText('编辑后的安全回复').some((element) => element.tagName === 'SPAN')).toBe(true)
  })

  it('显示模型格式专用提示并在重新生成成功后清除错误', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json({ error: { code: 'MODEL_RESPONSE_INVALID' } }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ candidates }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /选择顾客消息：.*降压药快吃完了/ }))
    fireEvent.click(screen.getByRole('button', { name: '生成 3 条回复' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('AI 已返回内容，但回复格式暂不兼容，请重试。')
    expect(screen.queryByDisplayValue(candidates[0].content)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '生成 3 条回复' }))
    expect(await screen.findByDisplayValue(candidates[0].content)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('生成语音后显示播放器和下载入口', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /选择顾客消息：.*降压药快吃完了/ }))
    fireEvent.click(screen.getByRole('button', { name: '生成 3 条回复' }))
    await screen.findByDisplayValue(candidates[0].content)
    vi.mocked(fetch).mockResolvedValueOnce(new Response(new Blob(['mp3'], { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }))
    fireEvent.click(screen.getAllByRole('button', { name: '生成语音并发送' })[0])
    await waitFor(() => expect(screen.getByTitle('销售语音回复')).toBeInTheDocument())
    expect(screen.getByRole('link', { name: '下载 MP3' })).toHaveAttribute('href', 'blob:voice')
  })
})
