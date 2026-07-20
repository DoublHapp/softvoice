import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { streamChat } from '../lib/chatStream'
import type { ChatMessage } from '../types/chat'
import { buildRequestMessages, useChat } from './useChat'

vi.mock('../lib/chatStream', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/chatStream')>()
  return { ...original, streamChat: vi.fn() }
})

const message = (index: number, role: 'user' | 'assistant', content = `${role}-${index}`): ChatMessage => ({
  id: `${role}-${index}`,
  role,
  content,
})

describe('useChat', () => {
  afterEach(() => vi.clearAllMocks())

  it('仅保留最近 10 轮完整历史和当前问题', () => {
    const history = Array.from({ length: 12 }, (_, index) => [
      message(index, 'user'),
      message(index, 'assistant'),
    ]).flat()

    const request = buildRequestMessages(history, 'current')

    expect(request).toHaveLength(21)
    expect(request[0]).toEqual({ role: 'user', content: 'user-2' })
    expect(request.at(-1)).toEqual({ role: 'user', content: 'current' })
  })

  it('超出总长度时从最早完整轮次开始裁剪', () => {
    const history = [
      message(0, 'user', 'a'.repeat(4_000)),
      message(0, 'assistant', 'b'.repeat(4_000)),
      message(1, 'user', 'c'.repeat(4_000)),
      message(1, 'assistant', 'd'.repeat(4_000)),
      message(2, 'user', 'e'.repeat(4_000)),
      message(2, 'assistant', 'f'.repeat(4_000)),
    ]

    const request = buildRequestMessages(history, 'current')

    expect(request[0]).toEqual({ role: 'user', content: 'c'.repeat(4_000) })
    expect(request.reduce((total, item) => total + item.content.length, 0)).toBeLessThanOrEqual(20_000)
  })

  it('同一帧合并 UI 更新且逐块通知朗读', async () => {
    let releaseStream: (() => void) | undefined
    vi.mocked(streamChat).mockImplementation(async ({ onChunk }) => {
      onChunk('你')
      onChunk('好')
      await new Promise<void>((resolve) => { releaseStream = resolve })
    })
    let frameCallback: FrameRequestCallback | undefined
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      frameCallback = callback
      return 1
    })
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined)
    const onAssistantChunk = vi.fn()
    const { result } = renderHook(() => useChat({ onAssistantChunk }))

    act(() => { void result.current.send('问题') })
    await act(async () => Promise.resolve())

    expect(onAssistantChunk.mock.calls).toEqual([['你'], ['好']])
    expect(result.current.messages.at(-1)?.content).toBe('')

    act(() => frameCallback?.(0))
    expect(result.current.messages.at(-1)?.content).toBe('你好')

    await act(async () => releaseStream?.())
  })
})
