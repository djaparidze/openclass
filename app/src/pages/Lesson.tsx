import { useCallback, useEffect, useRef, useState } from "react"
import { CircleCheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useParams, useSearchParams } from "react-router"
import { AskPanel } from "@/components/AskPanel"
import { CourseSummaryCard } from "@/components/CourseSummaryCard"
import { lastLessonKey } from "@/pages/Course"
import { Header } from "@/components/Header"
import { ListenerBanner } from "@/components/ListenerBanner"
import { LottiePlayer, type PlayerHandle } from "@/components/LottiePlayer"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { ask, clock, fileUrl, events, getCourse, getListener, getProject, getQuestions, type Course, type Project, type Question } from "@/lib/api"

/** "## grid" sections of script.md → { grid: "first sentence…" } */
function parseScript(md: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of md.split(/^## +/m).slice(1)) {
    const [head, ...body] = part.split("\n")
    out[head.trim()] = body.join(" ").trim()
  }
  return out
}
const titleCase = (id: string) => id.replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase())

export function LessonPage() {
  const { slug = "", lesson = "" } = useParams()
  const [params] = useSearchParams()
  const player = useRef<PlayerHandle>(null)
  const [course, setCourse] = useState<Course | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [script, setScript] = useState<Record<string, string>>({})
  const [questions, setQuestions] = useState<Question[]>([])
  const [alive, setAlive] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [time, setTime] = useState(Number(params.get("t") ?? 0) || 0)
  const [focusKey, setFocusKey] = useState(0)
  const watchedKey = `openclass:watched:${slug}/${lesson}`
  const [watched, setWatched] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem(watchedKey) ?? "[]")))
  const lastT = useRef<number | null>(null)
  /** A chapter counts as watched when playback runs across its end (not when you jump past it). */
  const onTime = useCallback((t: number) => {
    setTime(t)
    const prev = lastT.current
    lastT.current = t
    if (prev == null || !project || t <= prev || t - prev > 1.5) return
    const done = project.scenes.filter((s) => prev < s.end - 0.3 && t >= s.end - 0.3 && !watched.has(s.id))
    if (!done.length) return
    const next = new Set([...watched, ...done.map((s) => s.id)])
    setWatched(next)
    localStorage.setItem(watchedKey, JSON.stringify([...next]))
  }, [project, watched, watchedKey])

  const refresh = useCallback(() => getQuestions(slug, lesson).then(setQuestions, () => {}), [slug, lesson])
  useEffect(() => {
    getCourse(slug).then(setCourse, (e) => setError(e.message))
    getProject(slug, lesson).then(setProject, (e) => setError(e.message))
    fetch(`/files/${slug}/lessons/${lesson}/script.md`).then((r) => (r.ok ? r.text() : "")).then((t) => setScript(parseScript(t)), () => {})
    getListener().then((l) => setAlive(l.alive), () => {})
    refresh()
    localStorage.setItem(lastLessonKey(slug), lesson)
    return events((e) => {
      if (e.type === "listener") setAlive(e.alive)
      else if (e.course === slug && e.lesson === lesson) refresh()
    })
  }, [slug, lesson, refresh])

  const info = course?.lessons.find((l) => l.id === lesson)
  const title = info?.title ?? lesson
  const current = project?.scenes.find((s) => time >= s.start && time < s.end)?.id
  return (
    <div className="min-h-svh">
      <Header trail={<><a href="#about" className="truncate hover:text-foreground">{course?.title ?? slug}</a><span>/</span><span className="truncate text-foreground">{title}</span></>} />
      <main className="mx-auto grid max-w-[1600px] gap-6 px-6 py-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-4">
          {error && <Alert variant="destructive"><AlertTitle>Could not open this lesson</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
          {!project && !error && <Skeleton className="aspect-video w-full" />}
          {project && (
            <LottiePlayer
              ref={player}
              base={`/files/${slug}/lessons/${lesson}`}
              project={project}
              initialTime={time}
              poster={info?.thumbnail ? fileUrl(slug, info.thumbnail) : null}
              markers={questions.map((q) => ({ id: q.id, at: q.at, label: q.text }))}
              onTime={onTime}
              onPause={(t) => { setTime(t); setFocusKey((k) => k + 1) }}
            />
          )}
          {project && (
            <nav aria-label="Chapters" className="grid gap-1 sm:grid-flow-col sm:grid-cols-2" style={{ gridTemplateRows: `repeat(${Math.ceil(project.scenes.length / 2)}, auto)` }}>
              {project.scenes.map((s) => {
                const state = s.id === current ? "current" : watched.has(s.id) ? "watched" : "todo"
                return (
                  <button
                    key={s.id}
                    type="button"
                    data-state={state}
                    title={script[s.id]}
                    onClick={() => { player.current?.seek(s.start); setTime(s.start) }}
                    className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted", state === "current" && "bg-secondary")}
                  >
                    <CircleCheckIcon aria-hidden className={cn("size-5 shrink-0", state === "watched" ? "text-success" : state === "current" ? "text-warning" : "text-muted-foreground/40")} />
                    <span className="w-11 shrink-0 font-medium tabular-nums">{clock(s.start)}</span>
                    <span className="truncate">{s.title || titleCase(s.id)}</span>
                  </button>
                )
              })}
            </nav>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <ListenerBanner alive={alive} />
          <Card>
            <CardHeader><CardTitle>Ask</CardTitle></CardHeader>
            <CardContent>
              <ScrollArea className="max-h-[calc(100svh-16rem)]">
                <AskPanel
                  at={time}
                  questions={questions}
                  focusKey={focusKey}
                  onJump={(t) => { player.current?.pause(); player.current?.seek(t); setTime(t) }}
                  onAsk={async (text) => {
                    player.current?.pause()
                    const at = player.current?.time() ?? time
                    const q = await ask(slug, { lesson, at, text })
                    setQuestions((qs) => [...qs, q])
                  }}
                />
              </ScrollArea>
            </CardContent>
          </Card>
          {course && <CourseSummaryCard course={course} current={lesson} />}
        </aside>
      </main>
    </div>
  )
}
