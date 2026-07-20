const SENTENCE_END = /[。！？.!?]+(?:[”’」』】）)]+)?(?=\s|$|[^。！？.!?])/u
const SOFT_CHUNK_LENGTH = 32
const PAUSE_MARKS = new Set(['，', ',', '；', ';', '：', ':'])

export interface SentenceChunker {
  push: (chunk: string) => string[]
  flush: () => string[]
  reset: () => void
}

export function createSentenceChunker(): SentenceChunker {
  let buffer = ''

  const takeCompleteSentences = () => {
    const sentences: string[] = []
    let match = SENTENCE_END.exec(buffer)

    while (match) {
      const end = match.index + match[0].length
      const sentence = buffer.slice(0, end).trim()
      buffer = buffer.slice(end)
      if (sentence) sentences.push(sentence)
      match = SENTENCE_END.exec(buffer)
    }

    return sentences
  }

  const takeSoftChunks = () => {
    const chunks: string[] = []
    let characters = Array.from(buffer)

    while (characters.length >= SOFT_CHUNK_LENGTH) {
      let end = SOFT_CHUNK_LENGTH
      for (let index = 0; index < SOFT_CHUNK_LENGTH; index += 1) {
        if (PAUSE_MARKS.has(characters[index])) end = index + 1
      }
      const chunk = characters.slice(0, end).join('').trim()
      buffer = characters.slice(end).join('')
      if (chunk) chunks.push(chunk)
      characters = Array.from(buffer)
    }

    return chunks
  }

  return {
    push(chunk) {
      buffer += chunk
      return [...takeCompleteSentences(), ...takeSoftChunks()]
    },
    flush() {
      const remainder = buffer.trim()
      buffer = ''
      return remainder ? [remainder] : []
    },
    reset() {
      buffer = ''
    },
  }
}
