import { Markdown } from "@/components/Markdown"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Course } from "@/lib/api"

/** Course title, description and plan (course.md). */
export function CourseAbout({ course }: { course: Course }) {
  return (
    <section id="about" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">{course.title}</h2>
        {course.description && <p className="text-muted-foreground">{course.description}</p>}
      </div>
      {course.plan && (
        <Card>
          <CardHeader><CardTitle>About this course</CardTitle></CardHeader>
          <CardContent><Markdown>{course.plan.replace(/^# .*\n/, "")}</Markdown></CardContent>
        </Card>
      )}
    </section>
  )
}
