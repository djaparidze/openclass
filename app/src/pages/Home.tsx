import { useEffect, useState } from "react"
import { Link } from "react-router"
import { GraduationCapIcon } from "lucide-react"
import { Header } from "@/components/Header"
import { NewCourseDialog } from "@/components/NewCourseDialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { fileUrl, getCourses, type CourseSummary } from "@/lib/api"

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`

export function Home() {
  const [courses, setCourses] = useState<CourseSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { getCourses().then(setCourses, (e) => setError(e.message)) }, [])

  return (
    <div className="min-h-svh">
      <Header actions={<NewCourseDialog />} />
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Could not load your courses</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!courses && !error && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
          </div>
        )}
        {courses?.length === 0 && (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><GraduationCapIcon /></EmptyMedia>
              <EmptyTitle>No courses yet</EmptyTitle>
              <EmptyDescription>Click New course, or run <code>/openclass new</code> in your agent.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {!!courses?.length && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <Link key={c.slug} to={`/c/${c.slug}`} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <Card className="h-full transition-shadow hover:shadow-md">
                  {c.thumbnail
                    ? <img src={fileUrl(c.slug, c.thumbnail)} alt="" className="aspect-video w-full object-cover" data-testid="course-thumbnail" />
                    : <div className="flex aspect-video w-full items-center justify-center bg-muted text-muted-foreground" data-testid="course-thumbnail-empty"><GraduationCapIcon /></div>}
                  <CardHeader>
                    <CardTitle>{c.title}</CardTitle>
                    <CardDescription className="line-clamp-2">{c.description || "No description yet."}</CardDescription>
                  </CardHeader>
                  <CardFooter className="mt-auto gap-2 text-sm text-muted-foreground">
                    <span>{plural(c.lessons.length, "lesson")}</span>
                    {c.openQuestions > 0 && <Badge variant="secondary">{plural(c.openQuestions, "open question")}</Badge>}
                    {c.broken && <Badge variant="destructive">Needs fixing</Badge>}
                  </CardFooter>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
