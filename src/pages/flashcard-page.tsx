import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { format } from 'date-fns'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  History,
  Layers,
  Loader2,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import {
  DEFAULT_FLASHCARD_COUNT,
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
import { MathText } from '@/components/math-text'
import { cn } from '@/lib/utils'

const baseCardClass =
  'glass-blur flex flex-col gap-(--card-spacing) overflow-hidden rounded-[28px] border border-glass-border-strong py-(--card-spacing) text-sm text-card-foreground [--card-spacing:--spacing(4)]'

const SUMMARIES_LIMIT = 50
const FLASHCARDS_PAGE_SIZE = 20
const FLASHCARD_GENERATE_COUNT = DEFAULT_FLASHCARD_COUNT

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

const cardFaceClass =
  'glass-blur absolute inset-0 flex flex-col gap-2 overflow-y-auto rounded-[22px] border border-glass-border-strong p-5 text-left shadow-[var(--glass-control-shadow)] [backface-visibility:hidden]'

function FlashcardFlipCard({ front, back }: { front: string; back: string }) {
  const [flipped, setFlipped] = useState(false)

  return (
    <button
      type="button"
      onClick={() => setFlipped((value) => !value)}
      aria-pressed={flipped}
      aria-label={flipped ? 'Show the front of the card' : 'Show the back of the card'}
      className="relative block h-64 w-full rounded-[22px] outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50 hover:shadow-[var(--glass-shadow)] [perspective:1200px] sm:h-72"
    >
      <div
        className={cn(
          'relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]',
          flipped && '[transform:rotateY(180deg)]',
        )}
      >
        <div className={cardFaceClass}>
          <span className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
            Front
          </span>
          <p className="my-auto text-base font-medium leading-relaxed wrap-break-word">
            <MathText text={front} />
          </p>
        </div>
        <div
          className={cn(
            cardFaceClass,
            'bg-black/5 [transform:rotateY(180deg)] dark:bg-black/30',
          )}
        >
          <span className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
            Back
          </span>
          <p className="my-auto text-sm leading-relaxed text-muted-foreground wrap-break-word">
            <MathText text={back} />
          </p>
        </div>
      </div>
    </button>
  )
}

function FlashcardViewerDialog({
  open,
  onOpenChange,
  detail,
  isPending,
  errorMessage,
  onRetry,
  warnings,
  cardIndex,
  onCardIndexChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  detail: FlashcardDetail | undefined
  isPending: boolean
  errorMessage: string | null
  onRetry: () => void
  warnings: string[]
  cardIndex: number
  onCardIndexChange: (index: number) => void
}) {
  const cards = detail?.cards ?? []
  const total = cards.length
  const safeIndex = total === 0 ? 0 : Math.min(Math.max(cardIndex, 0), total - 1)
  const card = cards[safeIndex]
  const title = detail
    ? detail.title || detail.file_name || `Summary #${detail.summary_id}`
    : 'Flashcards'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="glass-blur max-h-[90vh] gap-4 overflow-y-auto rounded-[28px] border border-glass-border-strong p-5 shadow-[var(--glass-shadow)] ring-1 ring-glass-border sm:max-w-lg"
        style={{ backgroundColor: 'var(--glass-fill)' }}
      >
        <DialogHeader className="pe-8">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300">
              <Layers className="size-3.5" aria-hidden="true" />
            </span>
            <span className="wrap-break-word">{title}</span>
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
            <span className="max-w-full truncate">{detail?.file_name || 'PDF'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {total} {total === 1 ? 'card' : 'cards'}
            </span>
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <Loader2
              className="size-6 animate-spin text-violet-600 dark:text-violet-300"
              aria-hidden="true"
            />
            <p className="text-sm font-medium">Loading flashcards…</p>
            <p className="text-xs text-muted-foreground">Getting the saved cards.</p>
          </div>
        ) : errorMessage ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <AlertTriangle
              className="size-6 text-amber-600 dark:text-amber-300"
              aria-hidden="true"
            />
            <p className="text-sm font-medium">Unable to load these flashcards</p>
            <p className="max-w-sm text-xs text-muted-foreground wrap-break-word">{errorMessage}</p>
            <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : !card ? (
          <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
            <Layers className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">No cards to show</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Generate cards again from this summary.
            </p>
          </div>
        ) : (
          <>
            <WarningsBox warnings={warnings} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="shrink-0">
                Card {safeIndex + 1} of {total}
              </Badge>
              <span className="flex items-center gap-1">
                <RotateCw className="size-3" aria-hidden="true" />
                Click the card to flip
              </span>
            </div>
            <FlashcardFlipCard key={card.id} front={card.front} back={card.back} />
            <DialogFooter className="-mx-0 -mb-0 flex-row items-center justify-between gap-2 rounded-b-none border-none bg-transparent p-0">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={safeIndex <= 0}
                onClick={() => onCardIndexChange(safeIndex - 1)}
              >
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={safeIndex >= total - 1}
                onClick={() => onCardIndexChange(safeIndex + 1)}
              >
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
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
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-glass-border-strong px-4 py-8 text-center">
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
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-glass-border-strong px-4 py-8 text-center">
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
                        : 'border-glass-border-strong hover:border-glass-border-hover',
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
                      <div className="flex flex-col gap-2 border-t border-glass-border-strong px-3.5 py-2.5">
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

function summaryIdFromParam(value: string | null) {
  if (!value) return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

export default function FlashcardPage() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const requestedSummaryId = summaryIdFromParam(searchParams.get('summary'))
  const [selectedId, setSelectedId] = useState<number | null>(requestedSummaryId)
  const [isCardDialogOpen, setIsCardDialogOpen] = useState(requestedSummaryId !== null)
  const [cardIndex, setCardIndex] = useState(0)
  const [generateSummaryId, setGenerateSummaryId] = useState<number | null>(null)
  const [isSummaryPickerOpen, setIsSummaryPickerOpen] = useState(false)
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

  const generate = useMutation({
    mutationFn: async ({ summaryId, cardCount }: { summaryId: number; cardCount: number }) => {
      const response = await generateFlashcards(summaryId, cardCount)
      if (!response.ok) throw new Error(errorMessageOfFlashcards(response))
      return response
    },
    onSuccess: (response: GenerateFlashcardsResult) => {
      if (response.cached) {
        toast.info('Loaded saved flashcards', {
          description: 'Cards already exist for this summary. No new AI call was made.',
          duration: 6000,
        })
      } else {
        toast.success('Flashcards ready', {
          description: `${response.cards.length} cards were generated and saved.`,
        })
      }
      setGenerateWarnings(response.warnings)
      if (response.summary_id !== null) {
        setSelectedId(response.summary_id)
        setCardIndex(0)
        setIsCardDialogOpen(true)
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

  function handleGenerate() {
    if (generate.isPending || generateSummaryId === null) return
    generate.mutate({ summaryId: generateSummaryId, cardCount: FLASHCARD_GENERATE_COUNT })
  }

  function handleDeletedSaved(summaryId: number) {
    if (selectedId === summaryId) {
      setSelectedId(null)
      setIsCardDialogOpen(false)
      setGenerateWarnings([])
    }
  }

  function handleSelectSaved(item: SavedFlashcardItem) {
    setSelectedId(item.summary_id)
    setCardIndex(0)
    setGenerateWarnings([])
    setIsCardDialogOpen(true)
  }

  const selectedSummary = cards.find((item) => item.id === generateSummaryId) ?? null

  return (
    <div className="flex flex-col gap-4">
      <div className={baseCardClass}>
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Generate flashcards
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick a saved summary. The AI builds the cards from the summary.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 px-5">
          {summaries.isPending ? (
            <div className="flex items-center gap-2 rounded-2xl border border-glass-border-strong px-4 py-4 text-sm text-muted-foreground">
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
            <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-glass-border-strong px-4 py-8 text-center">
              <Layers className="size-5 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium">No saved summaries yet</p>
              <p className="max-w-xs text-xs text-muted-foreground">
                Summarize a PDF first. Your summary will appear here for card generation.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium">Summary</p>
              <Button
                type="button"
                variant="outline"
                className="glass-control h-auto w-full justify-between rounded-xl border-glass-border-strong px-3.5 py-2.5 text-left font-normal"
                onClick={() => setIsSummaryPickerOpen(true)}
              >
                <span className="min-w-0 flex-1 truncate">
                  {selectedSummary
                    ? selectedSummary.title ||
                      selectedSummary.file_name ||
                      `Summary #${selectedSummary.id}`
                    : 'Choose a summary'}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Button>
            </div>
          )}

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
              disabled={generateSummaryId === null || generate.isPending}
              onClick={handleGenerate}
            >
              <Sparkles aria-hidden="true" />
              {generate.isPending ? 'Generating…' : 'Generate flashcards'}
            </Button>
          </div>
        </CardContent>
      </div>

      <Dialog open={isSummaryPickerOpen} onOpenChange={setIsSummaryPickerOpen}>
        <DialogContent
          className="glass-blur gap-4 overflow-hidden rounded-[28px] border border-glass-border-strong p-5 shadow-[var(--glass-shadow)] ring-1 ring-glass-border sm:max-w-lg"
          style={{ backgroundColor: 'var(--glass-fill)' }}
        >
          <DialogHeader className="gap-1.5 pe-8">
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300">
                <Sparkles className="size-3.5" aria-hidden="true" />
              </span>
              Choose a summary
            </DialogTitle>
            <DialogDescription className="text-xs">
              Pick a saved summary. The AI builds the cards from it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pe-1">
            {cards.map((item) => {
              const isSelected = generateSummaryId === item.id
              const title = item.title || item.file_name || `Summary #${item.id}`
              const formattedDate = formatSavedDate(item.created_at)

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => {
                    setGenerateSummaryId(item.id)
                    setIsSummaryPickerOpen(false)
                  }}
                  className={cn(
                    'glass-control flex items-start gap-3 rounded-2xl border px-3.5 py-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                    isSelected
                      ? 'border-violet-500/60 ring-2 ring-violet-500/25 dark:border-violet-400/50'
                      : 'border-glass-border-strong hover:border-glass-border-hover',
                  )}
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
                  {isSelected ? (
                    <span className="mt-0.5 shrink-0 text-xs text-violet-600 dark:text-violet-300">
                      Selected
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>

      <SavedFlashcardsCard
        selectedId={selectedId}
        onSelect={handleSelectSaved}
        onDeleted={handleDeletedSaved}
      />

      <FlashcardViewerDialog
        open={isCardDialogOpen && selectedId !== null}
        onOpenChange={(open) => {
          setIsCardDialogOpen(open)
          if (!open) setCardIndex(0)
        }}
        detail={detail.data}
        isPending={detail.isPending}
        errorMessage={
          detail.isError
            ? detail.error instanceof Error
              ? detail.error.message
              : 'Please try again later.'
            : null
        }
        onRetry={() => void detail.refetch()}
        warnings={generateWarnings}
        cardIndex={cardIndex}
        onCardIndexChange={setCardIndex}
      />
    </div>
  )
}
