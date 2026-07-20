import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useVoiceMessage } from './useVoiceMessage'

describe('useVoiceMessage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('生成对象 URL 并在重置时释放', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Blob(['mp3'], { type: 'audio/mpeg' }), { headers: { 'Content-Type': 'audio/mpeg' } }))
    const createObjectURL = vi.fn(() => 'blob:voice')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const { result } = renderHook(() => useVoiceMessage())
    let resource
    await act(async () => { resource = await result.current.generate('回复内容') })
    expect(resource).toEqual({ audioUrl: 'blob:voice', fileName: expect.stringMatching(/\.mp3$/) })
    expect(createObjectURL).toHaveBeenCalled()
    act(() => result.current.reset())
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:voice')
  })
})
