import { useEffect, useState } from "react"
import { Link, useParams } from "react-router"
import { ChevronRightIcon, ListChecksIcon } from "lucide-react"
import { Header } from "@/components/Header"
import { Markdown } from "@/components/Markdown"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { fileUrl, getCourse, type Course, type LessonStatus } from "@/lib/api"

const STATUS: Record<LessonStatus, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  planned: { label: "Planned", variant: "outline" },
  scripted: { label: "Scripted", variant: "secondary" },
  built: { label: "Ready", variant: "default" },
  broken: { label: "Needs fixing", variant: "destructive" },
}

export function CoursePage() {
  const { slug = "" } = useParams()
  const [course, setCourse] = useState<Course | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { getCourse(slug).then(setCourse, (e) => setError(e.message)) }, [slug])

  return (
    <div className="min-h-svh">
      <Header trail={<span className="truncate text-foreground">{course?.title ?? slug}</span>} />
      <main className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        {error && <Alert variant="destructive"><AlertTitle>Could not open this course</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        {!course && !error && <Skeleton className="h-64" />}
        {course && (
          <>
            <section className="flex min-w-0 flex-col gap-6">
              <div className="flex flex-col gap-2">
                <h2 className="font-heading text-3xl font-semibold tracking-tight">{course.title}</h2>
                {course.description && <p className="text-muted-foreground">{course.description}</p>}
              </div>
              {course.plan ? (
                <Card>
                  <CardHeader><CardTitle>The plan</CardTitle></CardHeader>
                  <CardContent><Markdown>{course.plan.replace(/^# .*\n/, "")}</Markdown></CardContent>
                </Card>
              ) : (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon"><ListChecksIcon /></EmptyMedia>
                    <EmptyTitle>No plan yet</EmptyTitle>
                    <EmptyDescription>Ask your agent to plan it: run <code>/openclass new</code> and name this course. It writes the lessons and the questions each one answers, then asks you to approve them.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </section>
            <aside className="flex flex-col gap-3">
              <h3 className="font-heading text-sm font-medium text-muted-foreground">Lessons</h3>
              {course.lessons.length === 0 && <p className="text-sm text-muted-foreground">No lessons yet.</p>}
              {course.lessons.map((l, i) => {
                const s = STATUS[l.status]
                const body = (
                  <Card size="sm" className="transition-shadow hover:shadow-md">
                    {l.thumbnail && <img src={fileUrl(slug, l.thumbnail)} alt="" className="aspect-video w-full object-cover" data-testid="lesson-thumbnail" />}
                    <CardHeader>
                      <CardDescription>Lesson {i + 1}</CardDescription>
                      <CardTitle className="flex items-center gap-2">
                        <span className="flex-1">{l.title}</span>
                        <Badge variant={s.variant}>{s.label}</Badge>
                        {l.status === "built" && <ChevronRightIcon className="text-muted-foreground" />}
                      </CardTitle>
                    </CardHeader>
                  </Card>
                )
                return l.status === "built" ? <Link key={l.id} to={`/c/${slug}/${l.id}`} className="rounded-xl">{body}</Link> : <div key={l.id}>{body}</div>
              })}
            </aside>
          </>
        )}
      </main>
    </div>
  )
}
