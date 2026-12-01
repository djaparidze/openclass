import { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router"
import { Header } from "@/components/Header"
import { LottiePlayer } from "@/components/LottiePlayer"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { getCourse, getProject, type Course, type Project } from "@/lib/api"

export function LessonPage() {
  const { slug = "", lesson = "" } = useParams()
  const [params] = useSearchParams()
  const [course, setCourse] = useState<Course | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getCourse(slug).then(setCourse, (e) => setError(e.message))
    getProject(slug, lesson).then(setProject, (e) => setError(e.message))
  }, [slug, lesson])
  const title = course?.lessons.find((l) => l.id === lesson)?.title ?? lesson
  return (
    <div className="min-h-svh">
      <Header trail={<><Link to={`/c/${slug}`} className="truncate hover:text-foreground">{course?.title ?? slug}</Link><span>/</span><span className="truncate text-foreground">{title}</span></>} />
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-6">
        {error && <Alert variant="destructive"><AlertTitle>Could not open this lesson</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}
        {!project && !error && <Skeleton className="aspect-video w-full" />}
        {project && <LottiePlayer base={`/files/${slug}/lessons/${lesson}`} project={project} initialTime={Number(params.get("t") ?? 0) || 0} />}
      </main>
    </div>
  )
}
