import { Fragment, useMemo } from 'react'
import katex from 'katex'
import { cn } from '@/lib/utils'

const LATEX_COMMAND = /\\[a-zA-Z]+/

type KatexResult = { ok: true; html: string } | { ok: false }

function renderWithKatex(source: string, displayMode: boolean): KatexResult {
  try {
    const html = katex.renderToString(source, {
      displayMode,
      throwOnError: true,
      strict: 'ignore',
      trust: false,
    })
    return { ok: true, html }
  } catch {
    return { ok: false }
  }
}

function RawSource({ text, block = false }: { text: string; block?: boolean }) {
  if (block) {
    return (
      <div className="overflow-x-auto rounded-xl border border-glass-border-strong bg-black/5 px-3 py-2 dark:bg-black/30">
        <code className="font-mono text-sm whitespace-pre">{text}</code>
      </div>
    )
  }
  return (
    <code className="font-mono break-words whitespace-pre-wrap">{text}</code>
  )
}

export function FormulaBlock({ formula, className }: { formula: string; className?: string }) {
  const result = useMemo(() => {
    if (!LATEX_COMMAND.test(formula)) return { kind: 'text' as const }
    const rendered = renderWithKatex(formula, true)
    return rendered.ok
      ? { kind: 'math' as const, html: rendered.html }
      : { kind: 'raw' as const }
  }, [formula])

  if (result.kind === 'text') {
    return (
      <p className={cn('text-sm leading-relaxed wrap-break-word', className)}>{formula}</p>
    )
  }

  if (result.kind === 'raw') {
    return (
      <div className={className}>
        <RawSource text={formula} block />
      </div>
    )
  }

  return (
    <div className={cn('overflow-x-auto', className)}>
      <div
        className="w-max min-w-full text-sm [&_.katex-display]:my-0 [&_.katex-display]:overflow-visible"
        dangerouslySetInnerHTML={{ __html: result.html }}
      />
    </div>
  )
}

type Segment = { type: 'text' | 'math'; value: string; display?: boolean }

const DELIMITER_PATTERNS: Array<{
  open: string
  close: string
  display: boolean
}> = [
  { open: '$$', close: '$$', display: true },
  { open: '\\[', close: '\\]', display: true },
  { open: '\\(', close: '\\)', display: false },
  { open: '$', close: '$', display: false },
]

function findNextDelimiter(
  text: string,
  from: number,
): { start: number; end: number; contentStart: number; contentEnd: number; display: boolean } | null {
  let best: {
    start: number
    end: number
    contentStart: number
    contentEnd: number
    display: boolean
  } | null = null

  for (const pattern of DELIMITER_PATTERNS) {
    let searchFrom = from
    while (searchFrom < text.length) {
      const start = text.indexOf(pattern.open, searchFrom)
      if (start === -1) break

      let backslashes = 0
      for (let i = start - 1; i >= 0 && text[i] === '\\'; i--) backslashes++
      if (pattern.open === '$' && backslashes % 2 === 1) {
        searchFrom = start + 1
        continue
      }
      if (pattern.open !== '$' && backslashes > 0) {
        searchFrom = start + 1
        continue
      }

      const contentStart = start + pattern.open.length
      const close = text.indexOf(pattern.close, contentStart)
      if (close === -1) break
      const content = text.slice(contentStart, close)
      if (content.trim().length === 0) {
        searchFrom = start + 1
        continue
      }

      const candidate = {
        start,
        end: close + pattern.close.length,
        contentStart,
        contentEnd: close,
        display: pattern.display,
      }
      if (!best || candidate.start < best.start) best = candidate
      break
    }
  }

  return best
}

function splitSegments(text: string): Segment[] {
  const segments: Segment[] = []
  let cursor = 0

  while (cursor < text.length) {
    const match = findNextDelimiter(text, cursor)
    if (!match) {
      if (cursor < text.length) segments.push({ type: 'text', value: text.slice(cursor) })
      break
    }
    if (match.start > cursor) {
      segments.push({ type: 'text', value: text.slice(cursor, match.start) })
    }
    segments.push({
      type: 'math',
      value: text.slice(match.contentStart, match.contentEnd),
      display: match.display,
    })
    cursor = match.end
  }

  return segments
}

function MathSegment({ value, display }: { value: string; display: boolean }) {
  const rendered = useMemo(() => renderWithKatex(value, display), [value, display])

  if (!rendered.ok) return <RawSource text={value} />

  if (display) {
    return (
      <span className="my-1 block overflow-x-auto">
        <span
          className="inline-block [&_.katex-display]:my-0"
          dangerouslySetInnerHTML={{ __html: rendered.html }}
        />
      </span>
    )
  }

  return (
    <span
      className="inline-block max-w-full overflow-x-auto align-middle [&_.katex]:text-base"
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  )
}

function TextSegment({ value }: { value: string }) {
  const result = useMemo(() => {
    if (!LATEX_COMMAND.test(value)) return { kind: 'text' as const }
    const rendered = renderWithKatex(value.trim(), false)
    return rendered.ok
      ? { kind: 'math' as const, html: rendered.html }
      : { kind: 'raw' as const }
  }, [value])

  if (result.kind === 'text') return <>{value}</>

  if (result.kind === 'raw') return <RawSource text={value} />

  return (
    <span
      className="inline-block max-w-full overflow-x-auto align-middle"
      dangerouslySetInnerHTML={{ __html: result.html }}
    />
  )
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const segments = useMemo(() => splitSegments(text), [text])

  return (
    <span className={cn('whitespace-pre-wrap break-words', className)}>
      {segments.map((segment, index) => (
        <Fragment key={index}>
          {segment.type === 'math' ? (
            <MathSegment value={segment.value} display={segment.display ?? false} />
          ) : (
            <TextSegment value={segment.value} />
          )}
        </Fragment>
      ))}
    </span>
  )
}
