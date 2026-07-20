import { describe, expect, it } from 'vitest'
import { validateCandidateRequest, validateTtsRequest } from './validation'

describe('candidate request validation', () => {
  it('要求最后一条消息来自顾客', () => {
    const result = validateCandidateRequest({ messages: [{ sender: 'sales', content: '你好' }] })

    expect(result).toEqual({ success: false, message: '最后一条消息必须来自顾客' })
  })

  it('只保留消息所需字段', () => {
    const result = validateCandidateRequest({
      messages: [
        { sender: 'sales', content: '你好', ignored: true },
        { sender: 'customer', content: '你好呀', ignored: true },
      ],
      ignored: true,
    })

    expect(result).toEqual({
      success: true,
      data: {
        messages: [
          { sender: 'sales', content: '你好' },
          { sender: 'customer', content: '你好呀' },
        ],
      },
    })
  })
})

describe('tts request validation', () => {
  it.each([
    [{}, '请求体必须包含待合成文本'],
    [{ text: '   ' }, '待合成文本不能为空'],
    [{ text: '好'.repeat(501) }, '待合成文本不能超过 500 个字符'],
  ])('拒绝无效参数 %#', (value, message) => {
    expect(validateTtsRequest(value)).toEqual({ success: false, message })
  })

  it('只保留服务端允许的文本字段', () => {
    expect(validateTtsRequest({ text: ' 你好 ', voiceId: 'untrusted', ignored: true })).toEqual({
      success: true,
      data: { text: '你好' },
    })
  })
})
