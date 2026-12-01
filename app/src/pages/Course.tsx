import { useEffect, useState } from "react"
import { Navigate, useParams } from "react-router"
import { ListChecksIcon } from "lucide-react"
import { CourseAbout } from "@/components/CourseAbout"
import { Header } from "@/components/Header"
import { LessonList } from "@/components/LessonList"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { getCourse, type Course } from "@/lib/api"

export const lastLessonKey = (slug: string) => `openclass:last:${slug}`

/** A course opens on the lesson you were watching (or its first ready one). Until a lesson is ready: its plan. */
export function CoursePage() {
  const { slug = "" } = useParams()
  const [course, setCourse] = useState<Course | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { getCourse(slug).then(setCourse, (e) => setError(e.message)) }, [slug])

  if (course) {
    const ready = course.lessons.filter((l) => l.status === "built")
    const last = localStorage.getItem(lastLessonKey(slug))
    const open = ready.find((l) => l.id === last) ?? ready[0]
    if (open) return <Navigate replace to={`/c/${slug}/${open.id}`} />
  }

  return (
    <div className="min-h-svh">
      <Header trail={<span className="truncate text-foreground">{course?.title ?? slug}</span>} />
      <main className="mx-auto grid max-w-6xl gap-8 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        {error && <Alert variant="destructive"><AlertTitle>Could not open this course</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        {!course && !error && <Skeleton className="h-64" />}
        {course && (
          <>
            <div className="flex min-w-0 flex-col gap-6">
              <CourseAbout course={course} />
              {!course.plan && (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon"><ListChecksIcon /></EmptyMedia>
                    <EmptyTitle>No plan yet</EmptyTitle>
                    <EmptyDescription>Ask your agent to plan it: run <code>/openclass new</code> and name this course. It writes the lessons and the questions each one answers, then asks you to approve them.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </div>
            <Card size="sm" className="h-fit">
              <CardHeader><CardTitle>Lessons</CardTitle></CardHeader>
              <CardContent><LessonList course={course} /></CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}
