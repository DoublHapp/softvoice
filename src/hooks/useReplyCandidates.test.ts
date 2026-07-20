import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReplyCandidates } from './useReplyCandidates'

describe('useReplyCandidates', () => {
  afterEach(() => vi.restoreAllMocks())

  it('按选中顾客消息截断上下文并在重选时清空候选', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ candidates: [
      { id: '1', tone: '简洁关怀', content: '一' },
      { id: '2', tone: '耐心解释', content: '二' },
      { id: '3', tone: '自然跟进', content: '三' },
    ] }))
    const messages = [
      { id: 'c1', sender: 'customer' as const, kind: 'text' as const, content: '第一问', createdAt: '09:00' },
      { id: 's1', sender: 'sales' as const, kind: 'text' as const, content: '第一次回复', createdAt: '09:01' },
      { id: 'c2', sender: 'customer' as const, kind: 'text' as const, content: '第二问', createdAt: '09:02' },
    ]
    const { result } = renderHook(() => useReplyCandidates(messages))
    act(() => result.current.selectMessage('c1'))
    await act(() => result.current.generate())
    expect(fetch).toHaveBeenCalledWith('/api/candidates', expect.objectContaining({
      body: JSON.stringify({ messages: [{ sender: 'customer', content: '第一问' }] }),
    }))
    expect(result.current.candidates).toHaveLength(3)
    act(() => result.current.selectMessage('c2'))
    await waitFor(() => expect(result.current.candidates).toEqual([]))
  })
})
