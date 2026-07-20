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
    expect(screen.getByLabelText('新增顾客消息')).toBeInTheDocument()
  })

  it('选择顾客消息、生成候选并发送编辑后的文字', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /选择顾客消息：.*降压药快吃完了/ }))
    fireEvent.click(screen.getByRole('button', { name: '生成 3 条回复' }))
    const editor = await screen.findByDisplayValue(candidates[0].content)
    fireEvent.change(editor, { target: { value: '编辑后的安全回复' } })
    fireEvent.click(screen.getAllByRole('button', { name: '发送文字' })[0])
    expect(screen.getAllByText('编辑后的安全回复').some((element) => element.tagName === 'SPAN')).toBe(true)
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
