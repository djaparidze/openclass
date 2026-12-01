import { useId, useState } from "react"
import { ChevronDownIcon } from "lucide-react"
import { LessonList } from "@/components/LessonList"
import { Markdown } from "@/components/Markdown"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Separator } from "@/components/ui/separator"
import type { Course } from "@/lib/api"
import { cn } from "@/lib/utils"

/** Beside the player: the course in short (expand for the full description and plan), then its lessons. */
export function CourseSummaryCard({ course, current }: { course: Course; current?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <Card size="sm" id="about">
      <section aria-labelledby={id} className="contents">
        <CardHeader className="flex flex-col gap-1">
          <h2 id={id} className="font-heading text-base font-semibold">{course.title}</h2>
          <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-2">
            {course.description && <p className={cn("text-sm text-muted-foreground", !open && "line-clamp-2")}>{course.description}</p>}
            <CollapsibleContent>
              {course.plan && <Markdown className="pt-1">{course.plan.replace(/^# .*\n/, "")}</Markdown>}
            </CollapsibleContent>
            <CollapsibleTrigger asChild>
              <Button variant="link" size="sm" className="h-auto w-fit p-0">
                {open ? "Show less" : "Show more"}
                <ChevronDownIcon data-icon="inline-end" className={cn("transition-transform", open && "rotate-180")} />
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </CardHeader>
        <Separator />
        <CardContent><LessonList course={course} current={current} /></CardContent>
      </section>
    </Card>
  )
}
