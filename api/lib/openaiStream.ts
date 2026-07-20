interface OpenAIChunk {
  choices?: Array<{
    delta?: {
      content?: unknown
    }
  }>
}

function extractContent(data: string): string {
  const value: unknown = JSON.parse(data)

  if (typeof value !== 'object' || value === null) {
    return ''
  }

  const chunk = value as OpenAIChunk
  const content = chunk.choices?.[0]?.delta?.content
  return typeof content === 'string' ? content : ''
}

function readEventData(event: string): string | undefined {
  const data = event
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())

  return data.length > 0 ? data.join('\n') : undefined
}

export function createOpenAITextStream(
  source: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): ReadableStream<Uint8Array> {
  const reader = source.getReader()
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let cancelled = false

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = ''

      const abort = () => {
        cancelled = true
        void reader.cancel(signal?.reason)
        controller.error(signal?.reason ?? new DOMException('Aborted', 'AbortError'))
      }

      if (signal?.aborted) {
        abort()
        return
      }

      signal?.addEventListener('abort', abort, { once: true })

      try {
        while (!cancelled) {
          const { done, value } = await reader.read()
          buffer += decoder.decode(value, { stream: !done })

          let boundary = buffer.search(/\r?\n\r?\n/)

          while (boundary !== -1) {
            const event = buffer.slice(0, boundary)
            const separator = buffer.slice(boundary).match(/^\r?\n\r?\n/)?.[0]
            buffer = buffer.slice(boundary + (separator?.length ?? 2))
            const data = readEventData(event)

            if (data === '[DONE]') {
              cancelled = true
              await reader.cancel()
              controller.close()
              return
            }

            if (data !== undefined) {
              const content = extractContent(data)
              if (content.length > 0) controller.enqueue(encoder.encode(content))
            }

            boundary = buffer.search(/\r?\n\r?\n/)
          }

          if (done) {
            const data = readEventData(buffer)
            if (data !== undefined && data !== '[DONE]') {
              const content = extractContent(data)
              if (content.length > 0) controller.enqueue(encoder.encode(content))
            }
            controller.close()
            return
          }
        }
      } catch (error: unknown) {
        if (!cancelled) controller.error(error)
      } finally {
        signal?.removeEventListener('abort', abort)
        reader.releaseLock()
      }
    },
    async cancel(reason) {
      cancelled = true
      await reader.cancel(reason)
    },
  })
}
