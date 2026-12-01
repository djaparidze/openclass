import { Link } from "react-router"
import { PlayIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { fileUrl, type Course, type LessonStatus } from "@/lib/api"
import { cn } from "@/lib/utils"

export const STATUS: Record<LessonStatus, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  planned: { label: "Planned", variant: "outline" },
  scripted: { label: "Scripted", variant: "secondary" },
  built: { label: "Ready", variant: "default" },
  broken: { label: "Needs fixing", variant: "destructive" },
}

/** The course's lessons as a playlist: thumbnail, number, title; only ready lessons are links. */
export function LessonList({ course, current }: { course: Course; current?: string }) {
  return (
    <nav aria-label="Lessons" className="flex flex-col gap-1">
      {course.lessons.length === 0 && <p className="text-sm text-muted-foreground">No lessons yet.</p>}
      {course.lessons.map((l, i) => {
        const ready = l.status === "built", here = l.id === current
        const body = (
          <>
            <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
              {l.thumbnail
                ? <img src={fileUrl(course.slug, l.thumbnail)} alt="" className="size-full object-cover" data-testid="lesson-thumbnail" />
                : <div className="flex size-full items-center justify-center text-muted-foreground"><PlayIcon /></div>}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-xs text-muted-foreground">Lesson {i + 1}</span>
              <span className="line-clamp-2 text-sm font-medium">{l.title}</span>
              {!ready && <Badge variant={STATUS[l.status].variant} className="w-fit">{STATUS[l.status].label}</Badge>}
            </div>
          </>
        )
        const cls = cn("flex gap-3 rounded-lg p-2 transition-colors", here && "bg-chip", ready && !here && "hover:bg-chip/60", !ready && "opacity-70")
        return ready
          ? <Link key={l.id} to={`/c/${course.slug}/${l.id}`} aria-current={here ? "page" : undefined} className={cls}>{body}</Link>
          : <div key={l.id} className={cls}>{body}</div>
      })}
    </nav>
  )
}
