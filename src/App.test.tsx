import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function textStream(text: string) {
  return new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text))
      controller.close()
    },
  }))
}

describe('App', () => {
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(textStream('你好，很高兴见到你。'))
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: false,
        speak: vi.fn(),
        cancel: vi.fn(),
        getVoices: vi.fn(() => []),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    })
    class Utterance {
      lang = ''
      rate = 1
      volume = 1
      pitch = 1
      voice: SpeechSynthesisVoice | null = null
      onend: (() => void) | null = null
      onerror: (() => void) | null = null
      constructor(public text: string) {}
    }
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance })
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() })
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('发送文字并流式显示 AI 回复', async () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('消息输入'), { target: { value: '你好' } })
    fireEvent.click(screen.getByLabelText('发送消息'))

    expect(await screen.findByText('你好，很高兴见到你。')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/chat', expect.objectContaining({
      body: JSON.stringify({ messages: [{ role: 'user', content: '你好' }] }),
    }))
    expect(screen.getByLabelText('消息输入')).toHaveValue('')
  })

  it('生成期间即时滚动并在完成后平滑滚动', async () => {
    const scrollTo = vi.mocked(HTMLElement.prototype.scrollTo)
    render(<App />)
    fireEvent.change(screen.getByLabelText('消息输入'), { target: { value: '滚动测试' } })
    fireEvent.click(screen.getByLabelText('发送消息'))

    await screen.findByText('你好，很高兴见到你。')

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }))
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'smooth' }))
  })

  it('不支持语音识别时保留文字聊天并给出提示', () => {
    render(<App />)
    expect(screen.getByText('语音暂不可用')).toBeInTheDocument()
    expect(screen.getByText('当前浏览器可使用文字聊天')).toBeInTheDocument()
    expect(screen.getByLabelText('消息输入')).toBeEnabled()
  })

  it('新建对话前确认并清空消息', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<App />)
    fireEvent.change(screen.getByLabelText('消息输入'), { target: { value: '测试消息' } })
    fireEvent.click(screen.getByLabelText('发送消息'))
    expect(await screen.findByText('你好，很高兴见到你。')).toBeInTheDocument()
    fireEvent.click(screen.getByText('新对话'))
    await waitFor(() => expect(screen.getByText('你好，想聊些什么？')).toBeInTheDocument())
    expect(window.confirm).toHaveBeenCalled()
  })

  it('复制回复后显示短暂成功反馈', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    render(<App />)
    fireEvent.change(screen.getByLabelText('消息输入'), { target: { value: '测试复制' } })
    fireEvent.click(screen.getByLabelText('发送消息'))
    fireEvent.click(await screen.findByText('复制'))
    expect(await screen.findByText('已复制')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith('你好，很高兴见到你。')
  })

  it('打开语音设置并修改参数后恢复默认', () => {
    render(<App />)
    fireEvent.click(screen.getByLabelText('打开语音设置'))
    expect(screen.getByRole('dialog', { name: '语音设置' })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: '语速' }), { target: { value: '1.6' } })
    fireEvent.change(screen.getByRole('slider', { name: '音量' }), { target: { value: '0.5' } })
    fireEvent.change(screen.getByRole('slider', { name: '音调' }), { target: { value: '1.3' } })
    expect(screen.getByText('1.6x')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('1.3')).toBeInTheDocument()
    fireEvent.click(screen.getByText('恢复默认'))
    expect(screen.getByText('1.0x')).toBeInTheDocument()
  })

  it('按 Escape 和点击外部关闭语音设置', () => {
    render(<App />)
    fireEvent.click(screen.getByLabelText('打开语音设置'))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '语音设置' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('打开语音设置'))
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('dialog', { name: '语音设置' })).not.toBeInTheDocument()
  })
})
