import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useVoiceSampleRecorder } from './useVoiceSampleRecorder'

class MediaRecorderMock {
  static isTypeSupported = vi.fn(() => true)
  state = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null

  start() {
    this.state = 'recording'
  }

  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['voice'], { type: this.mimeType }) })
    this.onstop?.()
  }
}

describe('useVoiceSampleRecorder', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('不支持时提供降级状态', () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined })
    vi.stubGlobal('MediaRecorder', undefined)
    const { result } = renderHook(() => useVoiceSampleRecorder())
    expect(result.current.status).toBe('unsupported')
  })

  it('录制、关闭轨道并生成本地 URL', async () => {
    const stopTrack = vi.fn()
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) } })
    vi.stubGlobal('MediaRecorder', MediaRecorderMock)
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:sample') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const { result } = renderHook(() => useVoiceSampleRecorder())
    await act(() => result.current.start())
    expect(result.current.status).toBe('recording')
    act(() => result.current.stop())
    await waitFor(() => expect(result.current.status).toBe('recorded'))
    expect(result.current.audioUrl).toBe('blob:sample')
    expect(stopTrack).toHaveBeenCalled()
  })
})
