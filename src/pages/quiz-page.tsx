import { useState } from 'react'
import { format } from 'date-fns'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  ListChecks,
  Loader2,
  RotateCw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { MathText } from '@/components/math-text'
import { errorMessageOf } from '@/lib/api/api-error'
import {
  DEFAULT_QUIZ_COUNT,
  MAX_QUIZ_COUNT,
  MIN_QUIZ_COUNT,
  errorMessageOfQuiz,
  generateQuiz,
  type QuizQuestion,
} from '@/lib/api/quiz-api'
import { listSummaries, type SavedSummaryItem } from '@/lib/api/summarize-api'
import { cn } from '@/lib/utils'

const baseCardClass =
  'glass-blur flex flex-col gap-(--card-spacing) overflow-hidden rounded-[28px] border border-glass-border-strong py-(--card-spacing) text-sm text-card-foreground [--card-spacing:--spacing(4)]'

const SUMMARIES_LIMIT = 50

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

type QuizSession = {
  summaryId: number
  title: string
  questions: QuizQuestion[]
  answers: Array<string | null>
  index: number
  revealed: boolean
  finished: boolean
}

function optionLetter(index: number) {
  return String.fromCharCode(65 + index)
}

function QuestionStep({
  session,
  onSelect,
  onNext,
}: {
  session: QuizSession
  onSelect: (option: string) => void
  onNext: () => void
}) {
  const total = session.questions.length
  const question = session.questions[session.index]
  const selected = session.answers[session.index]
  const revealed = session.revealed
  const isCorrect = selected === question.answer
  const isLast = session.index >= total - 1
  const progress = Math.round(((session.index + 1) / total) * 100)

  return (
    <div className={baseCardClass}>
      <CardHeader className="gap-2 px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <ListChecks className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            <span className="wrap-break-word">{session.title}</span>
          </CardTitle>
          <Badge variant="outline" className="shrink-0">
            Question {session.index + 1} of {total}
          </Badge>
        </div>
        <Progress value={progress} aria-label="Quiz progress" />
      </CardHeader>

      <CardContent className="flex flex-col gap-4 px-5">
        <p className="text-base leading-relaxed font-medium wrap-break-word">
          <MathText text={question.question} />
        </p>

        <div className="flex flex-col gap-2" role="group" aria-label="Answer choices">
          {question.options.map((option, optionIndex) => {
            const isAnswer = option === question.answer
            const isSelected = option === selected
            const showCorrect = revealed && isAnswer
            const showWrong = revealed && isSelected && !isAnswer
            const dimmed = revealed && !isAnswer && !isSelected

            return (
              <button
                key={`${optionIndex}-${option}`}
                type="button"
                disabled={revealed}
                aria-pressed={isSelected}
                onClick={() => onSelect(option)}
                className={cn(
                  'glass-control flex items-start gap-3 rounded-2xl border px-3.5 py-3 text-left text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                  !revealed &&
                    'border-glass-border-strong hover:border-glass-border-hover disabled:opacity-100',
                  showCorrect &&
                    'border-emerald-500/60 bg-emerald-500/10 ring-2 ring-emerald-500/20 dark:border-emerald-400/50',
                  showWrong &&
                    'border-destructive/60 bg-destructive/10 ring-2 ring-destructive/20',
                  dimmed && 'border-glass-border-strong opacity-60',
                )}
              >
                <span
                  className={cn(
                    'flex size-7 shrink-0 items-center justify-center rounded-xl text-xs font-semibold',
                    showCorrect
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : showWrong
                        ? 'bg-destructive/15 text-destructive'
                        : 'bg-violet-500/15 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300',
                  )}
                >
                  {optionLetter(optionIndex)}
                </span>
                <span className="min-w-0 flex-1 leading-relaxed wrap-break-word">
                  <MathText text={option} />
                </span>
                {showCorrect ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                ) : null}
                {showWrong ? (
                  <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                ) : null}
              </button>
            )
          })}
        </div>

        {!revealed ? (
          <p className="text-xs text-muted-foreground">Choose an answer to see the result.</p>
        ) : (
          <div className="glass-blur flex flex-col gap-3 rounded-2xl border border-glass-border-strong p-4">
            <p
              className={cn(
                'flex items-center gap-1.5 text-sm font-medium',
                isCorrect
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-destructive',
              )}
            >
              {isCorrect ? (
                <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="size-4 shrink-0" aria-hidden="true" />
              )}
              {isCorrect ? 'Correct' : 'Not quite'}
            </p>
            <div>
              <p className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Answer
              </p>
              <p className="mt-1 text-sm leading-relaxed wrap-break-word">
                <MathText text={question.answer} />
              </p>
            </div>
            {question.explanation ? (
              <div>
                <p className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                  Explanation
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                  <MathText text={question.explanation} />
                </p>
              </div>
            ) : null}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            className="h-10 rounded-xl px-5"
            disabled={!revealed}
            onClick={onNext}
          >
            {isLast ? 'See results' : 'Next question'}
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </CardContent>
    </div>
  )
}

function QuizResultView({
  session,
  onRetake,
  onNewQuiz,
}: {
  session: QuizSession
  onRetake: () => void
  onNewQuiz: () => void
}) {
  const total = session.questions.length
  const score = session.questions.reduce(
    (count, question, index) => count + (session.answers[index] === question.answer ? 1 : 0),
    0,
  )
  const percent = total === 0 ? 0 : Math.round((score / total) * 100)

  return (
    <div className="flex flex-col gap-4">
      <div className={baseCardClass}>
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
            Quiz result
          </CardTitle>
          <p className="text-sm text-muted-foreground wrap-break-word">{session.title}</p>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 px-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-3xl font-semibold tracking-tight">
              {score} <span className="text-base font-normal text-muted-foreground">/ {total}</span>
            </p>
            <Badge variant="outline" className="shrink-0">
              {percent}% correct
            </Badge>
          </div>
          <Progress value={percent} aria-label="Quiz score" />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" className="h-10 rounded-xl px-5" onClick={onRetake}>
              <RotateCw aria-hidden="true" />
              Try again
            </Button>
            <Button type="button" variant="outline" className="h-10 rounded-xl px-5" onClick={onNewQuiz}>
              <Sparkles aria-hidden="true" />
              New quiz
            </Button>
          </div>
        </CardContent>
      </div>

      <div className={baseCardClass}>
        <CardHeader className="px-5">
          <CardTitle className="text-base">Review</CardTitle>
          <p className="text-sm text-muted-foreground">
            Each question with your answer, the correct answer, and the explanation.
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 px-5">
          {session.questions.map((question, index) => {
            const selected = session.answers[index]
            const isCorrect = selected === question.answer

            return (
              <div
                key={`${index}-${question.question}`}
                className="glass-blur flex flex-col gap-2.5 rounded-2xl border border-glass-border-strong p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-sm leading-relaxed font-medium wrap-break-word">
                    <span className="text-muted-foreground">{index + 1}. </span>
                    <MathText text={question.question} />
                  </p>
                  <Badge
                    variant="outline"
                    className={cn(
                      'shrink-0',
                      isCorrect
                        ? 'border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-destructive/50 text-destructive',
                    )}
                  >
                    {isCorrect ? 'Correct' : 'Incorrect'}
                  </Badge>
                </div>

                <div>
                  <p className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                    Your answer
                  </p>
                  <p
                    className={cn(
                      'mt-1 text-sm leading-relaxed wrap-break-word',
                      isCorrect
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-destructive',
                    )}
                  >
                    {selected ? <MathText text={selected} /> : 'Not answered'}
                  </p>
                </div>

                {!isCorrect ? (
                  <div>
                    <p className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                      Correct answer
                    </p>
                    <p className="mt-1 text-sm leading-relaxed wrap-break-word">
                      <MathText text={question.answer} />
                    </p>
                  </div>
                ) : null}

                {question.explanation ? (
                  <div>
                    <p className="text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
                      Explanation
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                      <MathText text={question.explanation} />
                    </p>
                  </div>
                ) : null}
              </div>
            )
          })}
        </CardContent>
      </div>
    </div>
  )
}

export default function QuizPage() {
  const [generateSummaryId, setGenerateSummaryId] = useState<number | null>(null)
  const [isSummaryPickerOpen, setIsSummaryPickerOpen] = useState(false)
  const [countInput, setCountInput] = useState(String(DEFAULT_QUIZ_COUNT))
  const [session, setSession] = useState<QuizSession | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])

  const summaries = useQuery({
    queryKey: ['summaries', 'list', SUMMARIES_LIMIT],
    queryFn: async ({ signal }) => {
      const result = await listSummaries(SUMMARIES_LIMIT, 0, signal)
      if (!result.ok) throw new Error(errorMessageOf(result))
      return result.list
    },
  })

  const cards = summaries.data?.summaries ?? []
  const selectedSummary = cards.find((item) => item.id === generateSummaryId) ?? null

  const count = Number(countInput)
  const isCountValid =
    Number.isInteger(count) && count >= MIN_QUIZ_COUNT && count <= MAX_QUIZ_COUNT

  const generate = useMutation({
    mutationFn: async ({ summaryId, requestedCount }: { summaryId: number; requestedCount: number }) => {
      const response = await generateQuiz(summaryId, requestedCount)
      if (!response.ok) throw new Error(errorMessageOfQuiz(response))
      return response
    },
    onSuccess: (response, { summaryId }) => {
      setWarnings(response.warnings)

      if (response.questions.length === 0) {
        toast.error('No multiple choice questions were generated', {
          description: 'Try again, or pick another summary.',
          duration: 8000,
        })
        return
      }

      const summary = cards.find((item) => item.id === summaryId) ?? null
      const title = summary
        ? summary.title || summary.file_name || `Summary #${summary.id}`
        : `Summary #${summaryId}`

      setSession({
        summaryId: response.summary_id ?? summaryId,
        title,
        questions: response.questions,
        answers: response.questions.map(() => null),
        index: 0,
        revealed: false,
        finished: false,
      })
      toast.success('Quiz ready', {
        description: `${response.questions.length} multiple choice ${
          response.questions.length === 1 ? 'question' : 'questions'
        } generated.`,
      })
    },
    onError: (mutationError) => {
      toast.error('Unable to generate the quiz', {
        description: mutationError instanceof Error ? mutationError.message : undefined,
        duration: 8000,
      })
    },
  })

  function handleGenerate() {
    if (generate.isPending || generateSummaryId === null || !isCountValid) return
    generate.mutate({ summaryId: generateSummaryId, requestedCount: count })
  }

  function handleSelectAnswer(option: string) {
    setSession((current) => {
      if (!current || current.revealed || current.finished) return current
      const answers = current.answers.slice()
      answers[current.index] = option
      return { ...current, answers, revealed: true }
    })
  }

  function handleNext() {
    setSession((current) => {
      if (!current || !current.revealed) return current
      if (current.index >= current.questions.length - 1) {
        return { ...current, finished: true }
      }
      return { ...current, index: current.index + 1, revealed: false }
    })
  }

  function handleRetake() {
    setSession((current) => {
      if (!current) return current
      return {
        ...current,
        answers: current.questions.map(() => null),
        index: 0,
        revealed: false,
        finished: false,
      }
    })
  }

  function handleNewQuiz() {
    setSession(null)
    setWarnings([])
  }

  function handleSelectSummary(item: SavedSummaryItem) {
    setGenerateSummaryId(item.id)
    setIsSummaryPickerOpen(false)
  }

  return (
    <div className="flex flex-col gap-4">
      {session === null ? (
        <>
          <div className={baseCardClass}>
            <CardHeader className="px-5">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListChecks className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true" />
                Generate quiz
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Pick a saved summary. The AI builds multiple choice questions from the summary.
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
                  <ListChecks className="size-5 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">No saved summaries yet</p>
                  <p className="max-w-xs text-xs text-muted-foreground">
                    Summarize a PDF first. Your summary will appear here for quiz generation.
                  </p>
                </div>
              ) : (
                <>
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

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="quiz-count" className="text-sm font-medium">
                      Number of questions
                    </label>
                    <Input
                      id="quiz-count"
                      type="number"
                      inputMode="numeric"
                      min={MIN_QUIZ_COUNT}
                      max={MAX_QUIZ_COUNT}
                      step={1}
                      value={countInput}
                      aria-invalid={!isCountValid}
                      className="glass-control h-10 max-w-40 rounded-xl border-glass-border-strong px-3.5 text-base md:text-sm"
                      onChange={(event) => setCountInput(event.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      {isCountValid
                        ? `Choose ${MIN_QUIZ_COUNT} to ${MAX_QUIZ_COUNT} questions.`
                        : `Enter a whole number from ${MIN_QUIZ_COUNT} to ${MAX_QUIZ_COUNT}.`}
                    </p>
                  </div>
                </>
              )}

              {generate.isPending ? (
                <div className="flex flex-col gap-1.5">
                  <Progress value={null} className="animate-pulse" />
                  <p className="text-xs text-muted-foreground">
                    Reading the summary and writing your questions. This can take a while…
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  className="h-10 rounded-xl px-5"
                  disabled={generateSummaryId === null || !isCountValid || generate.isPending}
                  onClick={handleGenerate}
                >
                  <Sparkles aria-hidden="true" />
                  {generate.isPending ? 'Generating…' : 'Generate quiz'}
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
                    <ListChecks className="size-3.5" aria-hidden="true" />
                  </span>
                  Choose a summary
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Pick a saved summary. The AI builds the quiz from it.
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
                      onClick={() => handleSelectSummary(item)}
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
        </>
      ) : session.finished ? (
        <QuizResultView session={session} onRetake={handleRetake} onNewQuiz={handleNewQuiz} />
      ) : (
        <>
          <WarningsBox warnings={warnings} />
          <QuestionStep session={session} onSelect={handleSelectAnswer} onNext={handleNext} />
          <div className="flex justify-end">
            <Button type="button" variant="ghost" size="sm" className="rounded-lg" onClick={handleNewQuiz}>
              Quit quiz
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
