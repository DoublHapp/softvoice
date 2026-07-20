import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ConversationPanel } from './ConversationPanel'

const defaultProps = {
  messages: [],
  selectedMessageId: null,
  onSelect: vi.fn(),
  onAddCustomerMessage: vi.fn(),
  onAddSalesMessage: vi.fn(),
  onSendSalesVoice: vi.fn(async () => true),
  isSalesVoiceGenerating: false,
  salesVoiceError: null,
}

describe('ConversationPanel', () => {
  it('隔离客户与销售草稿并只清空已提交的一侧', () => {
    const onAddCustomerMessage = vi.fn()
    const onAddSalesMessage = vi.fn()
    render(<ConversationPanel {...defaultProps} onAddCustomerMessage={onAddCustomerMessage} onAddSalesMessage={onAddSalesMessage} />)
    const customerInput = screen.getByLabelText('客户消息')
    const salesInput = screen.getByLabelText('销售回复')
    fireEvent.change(customerInput, { target: { value: '客户草稿' } })
    fireEvent.change(salesInput, { target: { value: '销售草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '加入会话' }))
    expect(onAddCustomerMessage).toHaveBeenCalledWith('客户草稿')
    expect(customerInput).toHaveValue('')
    expect(salesInput).toHaveValue('销售草稿')
    fireEvent.click(screen.getByRole('button', { name: '发送文字' }))
    expect(onAddSalesMessage).toHaveBeenCalledWith('销售草稿')
    expect(salesInput).toHaveValue('')
  })

  it('禁用空白提交并执行 Enter、Shift+Enter 与组合输入保护', () => {
    const onAddCustomerMessage = vi.fn()
    render(<ConversationPanel {...defaultProps} onAddCustomerMessage={onAddCustomerMessage} />)
    const customerInput = screen.getByLabelText('客户消息')
    expect(screen.getByRole('button', { name: '加入会话' })).toBeDisabled()
    fireEvent.change(customerInput, { target: { value: '第一行' } })
    fireEvent.keyDown(customerInput, { key: 'Enter', shiftKey: true })
    expect(onAddCustomerMessage).not.toHaveBeenCalled()
    expect(customerInput).toHaveValue('第一行')
    fireEvent.keyDown(customerInput, { key: 'Enter', isComposing: true })
    expect(onAddCustomerMessage).not.toHaveBeenCalled()
    expect(customerInput).toHaveValue('第一行')
    fireEvent.keyDown(customerInput, { key: 'Enter' })
    expect(onAddCustomerMessage).toHaveBeenCalledWith('第一行')
  })

  it('通过可访问的角色按钮切换且保留两侧草稿', () => {
    render(<ConversationPanel {...defaultProps} />)
    const customerTab = screen.getByRole('button', { name: '客户输入' })
    const salesTab = screen.getByRole('button', { name: '销售输入' })
    expect(customerTab).toHaveAttribute('aria-pressed', 'true')
    expect(salesTab).toHaveAttribute('aria-pressed', 'false')
    fireEvent.change(screen.getByLabelText('客户消息'), { target: { value: '客户草稿' } })
    fireEvent.click(salesTab)
    fireEvent.change(screen.getByLabelText('销售回复'), { target: { value: '销售草稿' } })
    fireEvent.click(customerTab)
    expect(screen.getByLabelText('客户消息')).toHaveValue('客户草稿')
    expect(screen.getByLabelText('销售回复')).toHaveValue('销售草稿')
  })

  it('销售语音成功后清空草稿，失败时保留草稿', async () => {
    const onSendSalesVoice = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    render(<ConversationPanel {...defaultProps} onSendSalesVoice={onSendSalesVoice} />)
    const salesInput = screen.getByLabelText('销售回复')
    fireEvent.change(salesInput, { target: { value: '语音草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '语音发送' }))
    await waitFor(() => expect(onSendSalesVoice).toHaveBeenCalledWith('语音草稿'))
    expect(salesInput).toHaveValue('语音草稿')
    fireEvent.click(screen.getByRole('button', { name: '语音发送' }))
    await waitFor(() => expect(salesInput).toHaveValue(''))
  })

  it('语音生成期间禁用销售输入和操作并展示状态与错误', () => {
    render(<ConversationPanel {...defaultProps} isSalesVoiceGenerating salesVoiceError="语音生成失败" />)
    expect(screen.getByLabelText('销售回复')).toBeDisabled()
    expect(screen.getByRole('button', { name: '发送文字' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '正在生成语音' })).toBeDisabled()
    expect(screen.getByText('语音生成失败')).toBeInTheDocument()
  })
})
