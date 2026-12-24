import { useState } from 'react'
import { format } from 'date-fns'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ChevronRight,
  History,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEFAULT_FLASHCARD_COUNT,
  MAX_FLASHCARD_COUNT,
  MIN_FLASHCARD_COUNT,
  deleteFlashcards,
  errorMessageOfFlashcards,
  generateFlashcards,
  getFlashcardDetail,
  listFlashcards,
  type FlashcardDetail,
  type GenerateFlashcardsResult,
  type SavedFlashcardItem,
} from '@/lib/api/flashcard-api'
import { errorMessageOf } from '@/lib/api/api-error'
import { listSummaries } from '@/lib/api/summarize-api'
import { cn } from '@/lib/utils'

const baseCardClass =
  'glass-blur flex flex-col gap-(--card-spacing) overflow-hidden rounded-[28px] border border-white/60 py-(--card-spacing) text-sm text-card-foreground [--card-spacing:--spacing(4)] dark:border-white/15'

const SUMMARIES_LIMIT = 50
const FLASHCARDS_PAGE_SIZE = 20

function formatSavedDate(value: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return format(date, 'MMM d, yyyy')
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

function FlashcardGrid({
  cards,
}: {
  cards: { id: number; front: string; back: string }[]
}) {
  if (cards.length === 0) {
    return (
      <div className={baseCardClass}>
        <CardContent className="px-5 text-sm text-muted-foreground">
          There are no cards to show.
        </CardContent>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card, index) => (
        <div
          key={card.id}
          className="glass-blur flex flex-col gap-3 rounded-2xl border border-white/60 p-4 dark:border-white/15"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
              Card {index + 1}
            </span>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300">
              <Layers className="size-3.5" aria-hidden="true" />
            </span>
          </div>
          <p className="text-sm font-medium leading-relaxed wrap-break-word">{card.front}</p>
          <div className="rounded-xl border border-white/60 bg-black/5 p-3 dark:border-white/15 dark:bg-black/30">
            <p className="text-sm leading-relaxed text-muted-foreground wrap-break-word">
              {card.back}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}

function SavedFlashcardsCard({
  selectedId,
  onSelect,
  onDeleted,
}: {
  selectedId: number | null
  onSelect: (item: SavedFlashcardItem) => void
  onDeleted: (summaryId: number) => void
}) {
  const queryClient = useQueryClient()
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const deleteMutation = useMutation({
    mutationFn: async (summaryId: number) => {
      const response = await deleteFlashcards(summaryId)
      if (response.ok) return { alreadyGone: false, deleted: response.deleted }
      if (response.status === 404) return { alreadyGone: true, deleted: 0 }
      throw new Error(errorMessageOf(response))
    },
    onSuccess: ({ alreadyGone, deleted }, summaryId) => {
      toast.success(alreadyGone ? 'Flashcards were already deleted' : 'Flashcards deleted', {
        description: alreadyGone
          ? undefined
          : `${deleted} ${deleted === 1 ? 'card was' : 'cards were'} deleted. The summary is kept.`,
      })
      setConfirmDeleteId(null)
      onDeleted(summaryId)
      void queryClient.invalidateQueries({ queryKey: ['flashcards'] })
    },
    onError: (mutationError) => {
      toast.error('Unable to delete flashcards', {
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
    queryKey: ['flashcards', 'list'],
    queryFn: async ({ pageParam, signal }) => {
      const result = await listFlashcards(FLASHCARDS_PAGE_SIZE, pageParam, signal)
      if (!result.ok) throw new Error(errorMessageOf(result))
      return result.list
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.count >= lastPage.limit ? lastPage.offset + lastPage.count : undefined,
  })

  const items = data?.pages.flatMap((page) => page.flashcards) ?? []

  return (
    <div className={cn(baseCardClass, 'lg:sticky lg:top-4')}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 px-5">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Saved flashcards
          </CardTitle>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Your summaries with saved cards, newest first.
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
            <p className="text-sm text-muted-foreground">Loading your flashcards…</p>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-6 text-center">
            <p className="text-sm font-medium">Unable to load your flashcards</p>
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
            <Layers className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">No saved flashcards yet</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Generate cards from a summary. Your saved flashcards will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="flex max-h-[32rem] flex-col gap-2 overflow-y-auto pe-1 lg:max-h-[calc(100vh-12rem)]">
              {items.map((item) => {
                const isSelected = selectedId === item.summary_id
                const title = item.title || item.file_name || `Summary #${item.summary_id}`
                const formattedDate = formatSavedDate(item.created_at)

                const isConfirming = confirmDeleteId === item.summary_id
                const isDeleting =
                  deleteMutation.isPending && deleteMutation.variables === item.summary_id

                return (
                  <div
                    key={item.summary_id}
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
                          <Layers className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium" title={title}>
                            {title}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="max-w-full truncate">{item.file_name || 'PDF'}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.card_count} {item.card_count === 1 ? 'card' : 'cards'}
                            </span>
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
                        aria-label={`Delete flashcards for ${title}`}
                        className="mt-2 me-1.5 shrink-0 rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        disabled={deleteMutation.isPending}
                        onClick={() => setConfirmDeleteId(isConfirming ? null : item.summary_id)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    {isConfirming ? (
                      <div className="flex flex-col gap-2 border-t border-white/60 px-3.5 py-2.5 dark:border-white/15">
                        <p className="text-xs text-muted-foreground">
                          Delete these flashcards? The summary is kept. This cannot be undone.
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
                            onClick={() => deleteMutation.mutate(item.summary_id)}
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

function FlashcardDetailView({
  detail,
  warnings,
}: {
  detail: FlashcardDetail
  warnings: string[]
}) {
  const title = detail.title || detail.file_name || `Summary #${detail.summary_id}`

  return (
    <div className="flex flex-col gap-4">
      <div className={baseCardClass}>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3 px-5">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-lg leading-snug font-semibold">
              <Layers
                className="size-4 shrink-0 text-violet-600 dark:text-violet-300"
                aria-hidden="true"
              />
              <span className="wrap-break-word">{title}</span>
            </CardTitle>
            <p className="mt-1.5 text-xs text-muted-foreground wrap-break-word">
              {detail.file_name || 'PDF'}
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">
            {detail.card_count} {detail.card_count === 1 ? 'card' : 'cards'}
          </Badge>
        </CardHeader>
      </div>
      <WarningsBox warnings={warnings} />
      <FlashcardGrid cards={detail.cards} />
    </div>
  )
}

export default function FlashcardPage() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [generateSummaryId, setGenerateSummaryId] = useState<number | null>(null)
  const [count, setCount] = useState<string>(String(DEFAULT_FLASHCARD_COUNT))
  const [generateWarnings, setGenerateWarnings] = useState<string[]>([])

  const summaries = useQuery({
    queryKey: ['summaries', 'list', SUMMARIES_LIMIT],
    queryFn: async ({ signal }) => {
      const result = await listSummaries(SUMMARIES_LIMIT, 0, signal)
      if (!result.ok) throw new Error(errorMessageOf(result))
      return result.list
    },
  })

  const detail = useQuery({
    queryKey: ['flashcards', 'detail', selectedId],
    queryFn: async ({ signal }) => {
      const response = await getFlashcardDetail(selectedId as number, signal)
      if (!response.ok || !response.detail) throw new Error(errorMessageOfFlashcards(response))
      return response.detail
    },
    enabled: selectedId !== null,
    retry: false,
  })

  const cards = summaries.data?.summaries ?? []
  const parsedCount = Number(count)
  const countIsValid =
    Number.isInteger(parsedCount) &&
    parsedCount >= MIN_FLASHCARD_COUNT &&
    parsedCount <= MAX_FLASHCARD_COUNT

  const generate = useMutation({
    mutationFn: async ({ summaryId, cardCount }: { summaryId: number; cardCount: number }) => {
      const response = await generateFlashcards(summaryId, cardCount)
      if (!response.ok) throw new Error(errorMessageOfFlashcards(response))
      return response
    },
    onSuccess: (response: GenerateFlashcardsResult) => {
      toast.success('Flashcards ready', {
        description: `${response.cards.length} cards were generated and saved.`,
      })
      setGenerateWarnings(response.warnings)
      if (response.summary_id !== null) setSelectedId(response.summary_id)
      void queryClient.invalidateQueries({ queryKey: ['flashcards'] })
      requestAnimationFrame(() => {
        document
          .getElementById('flashcard-detail')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    },
    onError: (mutationError) => {
      toast.error('Unable to generate flashcards', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  function handleGenerate() {
    if (generate.isPending || generateSummaryId === null || !countIsValid) return
    generate.mutate({ summaryId: generateSummaryId, cardCount: parsedCount })
  }

  function handleDeletedSaved(summaryId: number) {
    if (selectedId === summaryId) {
      setSelectedId(null)
      setGenerateWarnings([])
    }
  }

  function handleSelectSaved(item: SavedFlashcardItem) {
    setSelectedId(item.summary_id)
    setGenerateWarnings([])

    if (window.matchMedia('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => {
        document
          .getElementById('flashcard-detail')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={baseCardClass}>
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Generate flashcards
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick a saved summary and choose how many cards to make. The AI builds the cards from the
            summary.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 px-5">
          {summaries.isPending ? (
            <div className="flex items-center gap-2 rounded-2xl border border-white/60 px-4 py-4 text-sm text-muted-foreground dark:border-white/15">
              <Loader2
                className="size-4 animate-spin text-violet-600 dark:text-violet-300"
                aria-hidden="true"
              />
              Loading your summaries…
            </div>
          ) : summaries.isError ? (
            <div className="flex flex-col items-start gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-4">
              <p className="text-sm font-medium">Unable to load your summaries</p>
              <p className="text-xs text-muted-foreground wrap-break-word">
                {summaries.error instanceof Error
                  ? summaries.error.message
                  : 'Please try again later.'}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => void summaries.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : cards.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/60 px-4 py-8 text-center dark:border-white/15">
              <Layers className="size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">No saved summaries yet</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Summarize a PDF first. Your summary will appear here for card generation.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="flashcard-summary">Summary</Label>
                <Select
                  value={generateSummaryId !== null ? String(generateSummaryId) : ''}
                  onValueChange={(value) => setGenerateSummaryId(Number(value))}
                >
                  <SelectTrigger
                    id="flashcard-summary"
                    className="glass-control h-10 w-full rounded-xl border-white/70 px-3.5 dark:border-white/20"
                  >
                    <SelectValue placeholder="Choose a summary" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="rounded-xl">
                    {cards.map((item) => (
                      <SelectItem key={item.id} value={String(item.id)} className="rounded-lg py-2">
                        {item.title || item.file_name || `Summary #${item.id}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="flashcard-count">Number of cards</Label>
                <Input
                  id="flashcard-count"
                  type="number"
                  min={MIN_FLASHCARD_COUNT}
                  max={MAX_FLASHCARD_COUNT}
                  step={1}
                  value={count}
                  onChange={(event) => setCount(event.target.value)}
                  aria-invalid={!countIsValid}
                  className="glass-control h-10 rounded-xl border-white/70 px-3.5 dark:border-white/20"
                />
              </div>
            </div>
          )}

          {!countIsValid ? (
            <p className="text-xs text-destructive">
              Choose a whole number between {MIN_FLASHCARD_COUNT} and {MAX_FLASHCARD_COUNT}.
            </p>
          ) : null}

          {generate.isPending ? (
            <div className="flex flex-col gap-1.5">
              <Progress value={null} className="animate-pulse" />
              <p className="text-xs text-muted-foreground">
                Reading the summary and writing your cards. This can take a while…
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              className="h-10 rounded-xl px-5"
              disabled={generateSummaryId === null || !countIsValid || generate.isPending}
              onClick={handleGenerate}
            >
              <Sparkles aria-hidden="true" />
              {generate.isPending ? 'Generating…' : 'Generate flashcards'}
            </Button>
          </div>
        </CardContent>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
        <SavedFlashcardsCard
          selectedId={selectedId}
          onSelect={handleSelectSaved}
          onDeleted={handleDeletedSaved}
        />

        <div id="flashcard-detail" className="scroll-mt-4">
          {selectedId !== null ? (
            detail.isPending ? (
              <div className={baseCardClass}>
                <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <Loader2
                    className="size-6 animate-spin text-violet-600 dark:text-violet-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium">Loading flashcards…</p>
                  <p className="text-xs text-muted-foreground">Getting the saved cards.</p>
                </CardContent>
              </div>
            ) : detail.isError ? (
              <div className={baseCardClass}>
                <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                  <AlertTriangle
                    className="size-6 text-amber-600 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium">Unable to load these flashcards</p>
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
              <FlashcardDetailView detail={detail.data} warnings={generateWarnings} />
            ) : null
          ) : !generate.isPending ? (
            <div className={baseCardClass}>
              <CardContent className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <Layers className="size-6 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">No flashcards yet</p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Choose a saved summary and select Generate flashcards, or open saved flashcards
                  from the list.
                </p>
              </CardContent>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
