import { createSentenceChunker } from './sentenceChunker'
import { describe, expect, it } from 'vitest'

describe('createSentenceChunker', () => {
  it('切分中英文完整句子并保留剩余文本', () => {
    const chunker = createSentenceChunker()

    expect(chunker.push('你好。今')).toEqual(['你好。'])
    expect(chunker.push('天天气不错！Hello')).toEqual(['今天天气不错！'])
    expect(chunker.push(' world. Next')).toEqual(['Hello world.'])
    expect(chunker.flush()).toEqual(['Next'])
  })

  it('支持跨 chunk 标点和空白尾部', () => {
    const chunker = createSentenceChunker()

    expect(chunker.push('可以吗')).toEqual([])
    expect(chunker.push('？  ')).toEqual(['可以吗？'])
    expect(chunker.flush()).toEqual([])
  })

  it('重置后丢弃缓冲内容', () => {
    const chunker = createSentenceChunker()
    chunker.push('未完成')
    chunker.reset()
    expect(chunker.flush()).toEqual([])
  })

  it('完整句优先于软切分', () => {
    const chunker = createSentenceChunker()
    const longSentence = `${'甲'.repeat(31)}。后续`
    expect(chunker.push(longSentence)).toEqual([`${'甲'.repeat(31)}。`])
    expect(chunker.flush()).toEqual(['后续'])
  })

  it('达到阈值时优先从最近停顿符软切分', () => {
    const chunker = createSentenceChunker()
    expect(chunker.push(`${'甲'.repeat(12)}，${'乙'.repeat(19)}`)).toEqual([`${'甲'.repeat(12)}，`])
    expect(chunker.flush()).toEqual(['乙'.repeat(19)])
  })

  it('无停顿符时按 Unicode code point 安全切分', () => {
    const chunker = createSentenceChunker()
    expect(chunker.push(`${'😀'.repeat(32)}尾部`)).toEqual(['😀'.repeat(32)])
    expect(chunker.flush()).toEqual(['尾部'])
  })
})
