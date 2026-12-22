import { type DragEvent, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileText,
  HelpCircle,
  ListChecks,
  RefreshCw,
  Sigma,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  MAX_PDF_BYTES,
  errorMessageOfSummary,
  summarizePdf,
  type SummarizeResult,
  type SummaryQuestion,
} from '@/lib/api/summarize-api'
import { cn } from '@/lib/utils'

const baseCardClass =
  'glass-blur flex flex-col gap-(--card-spacing) overflow-hidden rounded-[28px] border border-white/60 py-(--card-spacing) text-sm text-card-foreground [--card-spacing:--spacing(4)] dark:border-white/15'

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isPdfFile(file: File) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

function SummaryMeta({
  result,
  fallbackName,
}: {
  result: SummarizeResult
  fallbackName: string
}) {
  const title = result.title || result.summary?.title || fallbackName

  return (
    <div className={baseCardClass}>
      <CardHeader className="flex flex-col gap-3 px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-2 text-lg leading-snug font-semibold">
              <Sparkles className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
              <span className="wrap-break-word">{title}</span>
            </CardTitle>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <FileText className="size-3.5" aria-hidden="true" />
                <span className="wrap-break-word">{result.file_name || fallbackName}</span>
              </span>
              {result.page_count !== null ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{result.page_count} pages</span>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {result.cached ? (
              <Badge variant="secondary" className="gap-1">
                <CheckCircle2 aria-hidden="true" />
                Saved summary
              </Badge>
            ) : null}
            {result.provider ? (
              <Badge variant="outline" className="capitalize">
                {result.provider}
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>
    </div>
  )
}

function WarningsBox({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null

  return (
    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        Heads up
      </p>
      <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-4 text-xs text-muted-foreground">
        {warnings.map((warning, index) => (
          <li key={`${index}-${warning}`} className="wrap-break-word">
            {warning}
          </li>
        ))}
      </ul>
    </div>
  )
}

function QuestionCard({ question, index }: { question: SummaryQuestion; index: number }) {
  const [showAnswer, setShowAnswer] = useState(false)

  return (
    <div className="glass-blur flex flex-col gap-2.5 rounded-2xl border border-white/60 p-3.5 dark:border-white/15">
      <div className="flex items-start justify-between gap-2">
        <p className="flex min-w-0 flex-1 items-start gap-2 text-sm leading-snug font-medium">
          <span className="shrink-0 text-violet-600 dark:text-violet-300">{index + 1}.</span>
          <span className="wrap-break-word">{question.question}</span>
        </p>
        <Badge variant="outline" className="shrink-0 capitalize">
          {question.type === 'multiple_choice' ? 'Multiple choice' : 'Open'}
        </Badge>
      </div>
      {question.answer ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start rounded-lg"
            onClick={() => setShowAnswer((current) => !current)}
          >
            {showAnswer ? 'Hide answer' : 'Show answer'}
          </Button>
          {showAnswer ? (
            <p className="rounded-xl border border-white/60 bg-white/35 p-2.5 text-sm text-muted-foreground wrap-break-word dark:border-white/15 dark:bg-white/5">
              {question.answer}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function SummaryView({
  result,
  fallbackName,
}: {
  result: SummarizeResult
  fallbackName: string
}) {
  const summary = result.summary

  if (!summary) {
    return (
      <div className={baseCardClass}>
        <CardContent className="px-5 text-sm text-muted-foreground">
          The server did not return a summary.
        </CardContent>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <SummaryMeta result={result} fallbackName={fallbackName} />
      <WarningsBox warnings={result.warnings} />

      {summary.overview ? (
        <div className={baseCardClass}>
          <CardHeader className="px-5">
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
              Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground wrap-break-word">
              {summary.overview}
            </p>
          </CardContent>
        </div>
      ) : null}

      <div className={baseCardClass}>
        <CardContent className="px-5">
          <Tabs defaultValue="sections" className="gap-4">
            <TabsList className="w-full flex-wrap sm:w-auto">
              <TabsTrigger value="sections" className="flex-1 gap-1.5 sm:flex-none">
                <ListChecks aria-hidden="true" />
                Sections
                <span className="text-xs text-muted-foreground">{summary.sections.length}</span>
              </TabsTrigger>
              <TabsTrigger value="terms" className="flex-1 gap-1.5 sm:flex-none">
                <FileText aria-hidden="true" />
                Terms
                <span className="text-xs text-muted-foreground">{summary.terms.length}</span>
              </TabsTrigger>
              <TabsTrigger value="formulas" className="flex-1 gap-1.5 sm:flex-none">
                <Sigma aria-hidden="true" />
                Formulas
                <span className="text-xs text-muted-foreground">{summary.formulas.length}</span>
              </TabsTrigger>
              <TabsTrigger value="questions" className="flex-1 gap-1.5 sm:flex-none">
                <HelpCircle aria-hidden="true" />
                Questions
                <span className="text-xs text-muted-foreground">{summary.questions.length}</span>
              </TabsTrigger>
              <TabsTrigger value="cheat" className="flex-1 gap-1.5 sm:flex-none">
                <Sparkles aria-hidden="true" />
                Cheat sheet
                <span className="text-xs text-muted-foreground">{summary.cheat_sheet.length}</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="sections">
              {summary.sections.length === 0 ? (
                <EmptyTab text="No sections in this summary." />
              ) : (
                <div className="flex flex-col gap-3">
                  {summary.sections.map((section, index) => (
                    <div
                      key={`${index}-${section.heading}`}
                      className="glass-blur flex flex-col gap-2.5 rounded-2xl border border-white/60 p-4 dark:border-white/15"
                    >
                      {section.heading ? (
                        <h3 className="text-sm font-semibold wrap-break-word">{section.heading}</h3>
                      ) : null}
                      {section.summary ? (
                        <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap wrap-break-word">
                          {section.summary}
                        </p>
                      ) : null}
                      {section.key_points.length > 0 ? (
                        <>
                          <Separator className="bg-white/60 dark:bg-white/10" />
                          <ul className="flex list-disc flex-col gap-1.5 pl-4 text-sm text-foreground">
                            {section.key_points.map((point, pointIndex) => (
                              <li key={`${pointIndex}-${point}`} className="wrap-break-word">
                                {point}
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="terms">
              {summary.terms.length === 0 ? (
                <EmptyTab text="No terms in this summary." />
              ) : (
                <dl className="flex flex-col gap-2.5">
                  {summary.terms.map((term, index) => (
                    <div
                      key={`${index}-${term.term}`}
                      className="glass-blur flex flex-col gap-1 rounded-2xl border border-white/60 p-3.5 dark:border-white/15"
                    >
                      <dt className="text-sm font-medium wrap-break-word">{term.term}</dt>
                      <dd className="text-sm text-muted-foreground wrap-break-word">
                        {term.definition}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </TabsContent>

            <TabsContent value="formulas">
              {summary.formulas.length === 0 ? (
                <EmptyTab text="No formulas in this summary." />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {summary.formulas.map((formula, index) => (
                    <div
                      key={`${index}-${formula.name}`}
                      className="glass-blur flex flex-col gap-2 rounded-2xl border border-white/60 p-3.5 dark:border-white/15"
                    >
                      {formula.name ? (
                        <p className="text-sm font-medium wrap-break-word">{formula.name}</p>
                      ) : null}
                      {formula.formula ? (
                        <code className="overflow-x-auto rounded-xl border border-white/60 bg-black/5 px-3 py-2 font-mono text-sm wrap-break-word dark:border-white/15 dark:bg-black/30">
                          {formula.formula}
                        </code>
                      ) : null}
                      {formula.explanation ? (
                        <p className="text-sm text-muted-foreground wrap-break-word">
                          {formula.explanation}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="questions">
              {summary.questions.length === 0 ? (
                <EmptyTab text="No study questions in this summary." />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {summary.questions.map((question, index) => (
                    <QuestionCard
                      key={`${index}-${question.question}`}
                      question={question}
                      index={index}
                    />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="cheat">
              {summary.cheat_sheet.length === 0 ? (
                <EmptyTab text="No cheat sheet items in this summary." />
              ) : (
                <ul className="flex flex-col gap-2">
                  {summary.cheat_sheet.map((item, index) => (
                    <li
                      key={`${index}-${item}`}
                      className="glass-blur flex items-start gap-2.5 rounded-2xl border border-white/60 p-3 text-sm dark:border-white/15"
                    >
                      <CheckCircle2
                        className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-300"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 wrap-break-word">{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </div>
    </div>
  )
}

function EmptyTab({ text }: { text: string }) {
  return (
    <p className="glass-blur rounded-2xl border border-white/60 px-4 py-6 text-center text-sm text-muted-foreground dark:border-white/15">
      {text}
    </p>
  )
}

export default function SummarizePage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setDragging] = useState(false)
  const [result, setResult] = useState<SummarizeResult | null>(null)
  const [submittedName, setSubmittedName] = useState('')

  const summarize = useMutation({
    mutationFn: async (pdf: File) => {
      const response = await summarizePdf(pdf)
      if (!response.ok) throw new Error(errorMessageOfSummary(response))
      return response
    },
    onSuccess: (response, pdf) => {
      setResult(response)
      setSubmittedName(pdf.name)
      if (response.cached) {
        toast.info('Loaded saved summary', {
          description: 'This PDF was already summarized before. No new AI call was made.',
          duration: 6000,
        })
      } else {
        toast.success('Summary ready', {
          description: 'Your PDF was summarized and saved.',
        })
      }
      requestAnimationFrame(() => {
        document.getElementById('summary-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    },
    onError: (mutationError) => {
      toast.error('Unable to summarize PDF', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  function selectFile(nextFile: File | undefined) {
    if (!nextFile) return

    if (!isPdfFile(nextFile)) {
      toast.error('Unsupported file', { description: 'Choose a PDF file.' })
      return
    }

    if (nextFile.size > MAX_PDF_BYTES) {
      toast.error('PDF is too large', { description: 'Choose a PDF smaller than 20 MB.' })
      return
    }

    setFile(nextFile)
    setResult(null)
    setSubmittedName('')
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    selectFile(event.dataTransfer.files[0])
  }

  function clearFile() {
    if (summarize.isPending) return
    setFile(null)
    setResult(null)
    setSubmittedName('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleSummarize() {
    if (!file || summarize.isPending) return
    summarize.mutate(file)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={baseCardClass}>
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Summarize a PDF
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Upload a study PDF. Get a structured summary with sections, key terms, formulas,
            questions, and a cheat sheet.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 px-5">
          <input
            ref={fileInputRef}
            id="summarize-pdf"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(event) => {
              selectFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />

          {file ? (
            <div className="glass-control flex items-center gap-3 rounded-2xl border border-white/60 p-3.5 dark:border-white/15">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300">
                <FileText className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium" title={file.name}>
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">{formatBytes(file.size)}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove file"
                disabled={summarize.isPending}
                onClick={clearFile}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-10 text-center transition-colors',
                isDragging
                  ? 'border-violet-500/70 bg-violet-500/10'
                  : 'border-white/70 bg-white/20 hover:bg-white/40 dark:border-white/20 dark:bg-white/5 dark:hover:bg-white/10',
              )}
            >
              <Upload className="size-6 text-violet-600 dark:text-violet-300" aria-hidden="true" />
              <span className="text-sm font-medium">Drop a PDF here</span>
              <span className="text-xs text-muted-foreground">
                or click to browse · PDF up to 20 MB · selectable text only
              </span>
            </div>
          )}

          {summarize.isPending ? (
            <div className="flex flex-col gap-1.5">
              <Progress value={null} className="animate-pulse" />
              <p className="text-xs text-muted-foreground">
                Reading the PDF and building your summary. Long PDFs can take a while…
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {file ? (
              <Button
                type="button"
                variant="outline"
                className="glass h-10 rounded-xl px-4"
                disabled={summarize.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                <RefreshCw aria-hidden="true" />
                Replace
              </Button>
            ) : null}
            <Button
              type="button"
              className="h-10 rounded-xl px-5"
              disabled={!file || summarize.isPending}
              onClick={handleSummarize}
            >
              <Sparkles aria-hidden="true" />
              {summarize.isPending ? 'Summarizing…' : 'Summarize'}
            </Button>
          </div>
        </CardContent>
      </div>

      <div id="summary-result" className="scroll-mt-4">
        {result ? (
          <SummaryView result={result} fallbackName={submittedName} />
        ) : !summarize.isPending ? (
          <div className={baseCardClass}>
            <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <FileText className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">No summary yet</p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Upload a PDF and select Summarize. The result will appear here.
              </p>
            </CardContent>
          </div>
        ) : null}
      </div>
    </div>
  )
}
