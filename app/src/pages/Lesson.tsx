import { useCallback, useEffect, useRef, useState } from "react"
import { useParams, useSearchParams } from "react-router"
import { AskPanel } from "@/components/AskPanel"
import { CourseSummaryCard } from "@/components/CourseSummaryCard"
import { lastLessonKey } from "@/pages/Course"
import { Header } from "@/components/Header"
import { ListenerBanner } from "@/components/ListenerBanner"
import { LottiePlayer, type PlayerHandle } from "@/components/LottiePlayer"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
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
              onTime={setTime}
              onPause={(t) => { setTime(t); setFocusKey((k) => k + 1) }}
            />
          )}
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
            {info?.description && <p className="text-muted-foreground">{info.description}</p>}
          </div>
          {project && (
            <nav className="flex flex-wrap gap-2" aria-label="Chapters">
              {project.scenes.map((s) => (
                <Button
                  key={s.id}
                  variant={s.id === current ? "secondary" : "ghost"}
                  size="sm"
                  title={script[s.id]}
                  onClick={() => { player.current?.seek(s.start); setTime(s.start) }}
                  className="gap-2"
                >
                  <span className="text-muted-foreground tabular-nums">{clock(s.start)}</span>
                  {s.title || titleCase(s.id)}
                </Button>
              ))}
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
