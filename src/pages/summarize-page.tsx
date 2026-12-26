import { type DragEvent, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { format } from 'date-fns'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileText,
  History,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  Sigma,
  Sparkles,
  Trash2,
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
  DEFAULT_FLASHCARD_COUNT,
  errorMessageOfFlashcards,
  generateFlashcards,
} from '@/lib/api/flashcard-api'
import {
  MAX_PDF_BYTES,
  deleteSummary,
  errorMessageOfSummary,
  getSummary,
  listSummaries,
  summarizePdf,
  type SavedSummaryItem,
  type SummarizeResult,
} from '@/lib/api/summarize-api'
import { errorMessageOf } from '@/lib/api/api-error'
import { cn } from '@/lib/utils'

const baseCardClass =
  'glass-blur flex flex-col gap-(--card-spacing) overflow-hidden rounded-[28px] border border-white/60 py-(--card-spacing) text-sm text-card-foreground [--card-spacing:--spacing(4)] dark:border-white/15'

const SUMMARIES_PAGE_SIZE = 20

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatSavedDate(value: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return format(date, 'MMM d, yyyy')
}

function isPdfFile(file: File) {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

function SummaryMeta({
  result,
  fallbackName,
  onGenerateFlashcards,
  isGeneratingFlashcards,
}: {
  result: SummarizeResult
  fallbackName: string
  onGenerateFlashcards?: (summaryId: number) => void
  isGeneratingFlashcards?: boolean
}) {
  const title = result.title || result.summary?.title || fallbackName
  const summaryId = result.id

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
            {summaryId !== null && onGenerateFlashcards ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-xl"
                disabled={isGeneratingFlashcards}
                onClick={() => onGenerateFlashcards(summaryId)}
              >
                {isGeneratingFlashcards ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Layers aria-hidden="true" />
                    Generate flashcards
                  </>
                )}
              </Button>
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

function SummaryView({
  result,
  fallbackName,
  onGenerateFlashcards,
  generatingSummaryId,
}: {
  result: SummarizeResult
  fallbackName: string
  onGenerateFlashcards?: (summaryId: number) => void
  generatingSummaryId?: number | null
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
      <SummaryMeta
        result={result}
        fallbackName={fallbackName}
        onGenerateFlashcards={onGenerateFlashcards}
        isGeneratingFlashcards={
          generatingSummaryId != null && result.id === generatingSummaryId
        }
      />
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

function SavedSummariesCard({
  selectedId,
  onSelect,
  onDeleted,
}: {
  selectedId: number | null
  onSelect: (item: SavedSummaryItem) => void
  onDeleted: (id: number) => void
}) {
  const queryClient = useQueryClient()
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await deleteSummary(id)
      if (response.status === 204) return { alreadyGone: false }
      if (response.status === 404) return { alreadyGone: true }
      throw new Error(errorMessageOf(response))
    },
    onSuccess: ({ alreadyGone }, id) => {
      toast.success(alreadyGone ? 'Summary was already deleted' : 'Summary deleted')
      setConfirmDeleteId(null)
      onDeleted(id)
      void queryClient.invalidateQueries({ queryKey: ['summaries'] })
    },
    onError: (mutationError) => {
      toast.error('Unable to delete summary', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })
  const {
    data,
    error,
    isPending,
    isError,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['summaries'],
    queryFn: async ({ pageParam, signal }) => {
      const result = await listSummaries(SUMMARIES_PAGE_SIZE, pageParam, signal)
      if (!result.ok) throw new Error(errorMessageOf(result))
      return result.list
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.count >= lastPage.limit ? lastPage.offset + lastPage.count : undefined,
  })

  const items = data?.pages.flatMap((page) => page.summaries) ?? []

  return (
    <div className={cn(baseCardClass, 'lg:sticky lg:top-4')}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 px-5">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Saved summaries
          </CardTitle>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Your previous summaries, newest first.
          </p>
        </div>
        {items.length > 0 ? (
          <Badge variant="outline" className="mt-0.5 shrink-0">
            {items.length}
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 px-5">
        {isPending ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/60 px-4 py-8 text-center dark:border-white/15">
            <Loader2
              className="size-5 animate-spin text-violet-600 dark:text-violet-300"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">Loading your summaries…</p>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-6 text-center">
            <p className="text-sm font-medium">Unable to load your summaries</p>
            <p className="text-xs text-muted-foreground wrap-break-word">
              {error instanceof Error ? error.message : 'Please try again later.'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/60 px-4 py-8 text-center dark:border-white/15">
            <FileText className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">No saved summaries yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Upload a PDF and select Summarize. Your summary will be saved here.
            </p>
          </div>
        ) : (
          <>
            <div className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto pe-1 lg:max-h-[calc(100vh-12rem)]">
              {items.map((item) => {
                const isSelected = selectedId === item.id
                const title = item.title || item.file_name || 'Untitled summary'
                const formattedDate = formatSavedDate(item.created_at)

                const isConfirming = confirmDeleteId === item.id
                const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id

                return (
                  <div
                    key={item.id}
                    className={cn(
                      'glass-control rounded-2xl border transition-colors',
                      isSelected
                        ? 'border-violet-500/60 ring-2 ring-violet-500/25 dark:border-violet-400/50'
                        : 'border-white/60 hover:border-white/80 dark:border-white/15',
                    )}
                  >
                    <div className="flex items-start gap-1">
                      <button
                        type="button"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => onSelect(item)}
                        className="flex min-w-0 flex-1 items-start gap-3 rounded-2xl px-3.5 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <span
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-xl',
                            isSelected
                              ? 'bg-violet-500/20 text-violet-600 dark:text-violet-300'
                              : 'bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300',
                          )}
                        >
                          <FileText className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium" title={title}>
                            {title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="max-w-full truncate">{item.file_name || 'PDF'}</span>
                            {item.page_count !== null ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.page_count} pages</span>
                              </>
                            ) : null}
                            {formattedDate ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formattedDate}</span>
                              </>
                            ) : null}
                          </span>
                        </span>
                        <ChevronRight
                          className={cn(
                            'mt-1 size-4 shrink-0',
                            isSelected
                              ? 'text-violet-600 dark:text-violet-300'
                              : 'text-muted-foreground',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${title}`}
                        className="mt-2 me-1.5 shrink-0 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        disabled={deleteMutation.isPending}
                        onClick={() => setConfirmDeleteId(isConfirming ? null : item.id)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    {isConfirming ? (
                      <div className="flex flex-col gap-2 border-t border-white/60 px-3.5 py-2.5 dark:border-white/15">
                        <p className="text-xs text-muted-foreground">
                          Delete this summary? This cannot be undone.
                        </p>
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-lg"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            className="rounded-lg"
                            disabled={isDeleting}
                            onClick={() => deleteMutation.mutate(item.id)}
                          >
                            {isDeleting ? 'Deleting…' : 'Delete'}
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
            {hasNextPage ? (
              <Button
                type="button"
                variant="outline"
                className="glass h-9 self-center rounded-xl px-4"
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Loading…
                  </>
                ) : (
                  'Load more'
                )}
              </Button>
            ) : null}
          </>
        )}
      </CardContent>
    </div>
  )
}

export default function SummarizePage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setDragging] = useState(false)
  const [result, setResult] = useState<SummarizeResult | null>(null)
  const [submittedName, setSubmittedName] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const detail = useQuery({
    queryKey: ['summaries', 'detail', selectedId],
    queryFn: async ({ signal }) => {
      const response = await getSummary(selectedId as number, signal)
      if (!response.ok) throw new Error(errorMessageOfSummary(response))
      return response
    },
    enabled: selectedId !== null,
    retry: false,
  })

  const generateFlashcardsMutation = useMutation({
    mutationFn: async (summaryId: number) => {
      const response = await generateFlashcards(summaryId, DEFAULT_FLASHCARD_COUNT)
      if (!response.ok) throw new Error(errorMessageOfFlashcards(response))
      return response
    },
    onSuccess: (response) => {
      const action =
        response.summary_id !== null
          ? {
              label: 'Open flashcards',
              onClick: () => navigate(`/dashboard/flashcards?summary=${response.summary_id}`),
            }
          : undefined

      if (response.cached) {
        toast.info('Loaded saved flashcards', {
          description: 'Cards already exist for this summary. No new AI call was made.',
          duration: 6000,
          action,
        })
      } else {
        toast.success('Flashcards ready', {
          description: `${response.cards.length} cards were generated and saved.`,
          action,
        })
      }
      void queryClient.invalidateQueries({ queryKey: ['flashcards'] })
    },
    onError: (mutationError) => {
      toast.error('Unable to generate flashcards', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  const summarize = useMutation({
    mutationFn: async (pdf: File) => {
      const response = await summarizePdf(pdf)
      if (!response.ok) throw new Error(errorMessageOfSummary(response))
      return response
    },
    onSuccess: (response, pdf) => {
      setSelectedId(null)
      setResult(response)
      setSubmittedName(pdf.name)
      void queryClient.invalidateQueries({ queryKey: ['summaries'] })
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
    setSelectedId(null)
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
    setSelectedId(null)
    setResult(null)
    setSubmittedName('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleSelectSaved(item: SavedSummaryItem) {
    setSelectedId(item.id)
    setResult(null)
    setSubmittedName('')

    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => {
        document
          .getElementById('summary-result')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

  function handleSummarize() {
    if (!file || summarize.isPending) return
    summarize.mutate(file)
  }

  function handleDeletedSaved(id: number) {
    if (selectedId === id) setSelectedId(null)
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

      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
        <SavedSummariesCard
          selectedId={selectedId}
          onSelect={handleSelectSaved}
          onDeleted={handleDeletedSaved}
        />

        <div id="summary-result" className="scroll-mt-4">
          {selectedId !== null ? (
            detail.isPending ? (
              <div className={baseCardClass}>
                <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <Loader2
                    className="size-6 animate-spin text-violet-600 dark:text-violet-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium">Loading summary…</p>
                  <p className="text-xs text-muted-foreground">
                    Getting your saved summary.
                  </p>
                </CardContent>
              </div>
            ) : detail.isError ? (
              <div className={baseCardClass}>
                <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <AlertTriangle
                    className="size-6 text-amber-600 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium">Unable to load this summary</p>
                  <p className="max-w-sm text-xs text-muted-foreground wrap-break-word">
                    {detail.error instanceof Error
                      ? detail.error.message
                      : 'Please try again later.'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    onClick={() => void detail.refetch()}
                  >
                    Try again
                  </Button>
                </CardContent>
              </div>
            ) : detail.data ? (
              <SummaryView
                result={detail.data}
                fallbackName=""
                onGenerateFlashcards={(summaryId) => generateFlashcardsMutation.mutate(summaryId)}
                generatingSummaryId={
                  generateFlashcardsMutation.isPending
                    ? (generateFlashcardsMutation.variables ?? null)
                    : null
                }
              />
            ) : null
          ) : result ? (
            <SummaryView
              result={result}
              fallbackName={submittedName}
              onGenerateFlashcards={(summaryId) => generateFlashcardsMutation.mutate(summaryId)}
              generatingSummaryId={
                generateFlashcardsMutation.isPending
                  ? (generateFlashcardsMutation.variables ?? null)
                  : null
              }
            />
          ) : !summarize.isPending ? (
            <div className={baseCardClass}>
              <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <FileText className="size-6 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">No summary yet</p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Upload a PDF and select Summarize, or open a saved summary from the list.
                </p>
              </CardContent>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
