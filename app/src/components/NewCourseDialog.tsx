import { useState } from "react"
import { CheckIcon, CopyIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

const COMMAND = "/openclass new"

/** A new course starts in your agent: it asks what you want to learn, plans the lessons, then builds them. */
export function NewCourseDialog() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(COMMAND).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button><PlusIcon data-icon="inline-start" />New course</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New course</DialogTitle>
          <DialogDescription>Courses are made by your agent. Run this in Claude Code or Codex:</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 rounded-lg border bg-muted px-3 py-2">
          <code className="flex-1 font-mono text-sm">{COMMAND}</code>
          <Button variant="ghost" size="sm" onClick={copy} aria-label={copied ? "Copied" : "Copy command"}>
            {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-muted-foreground">
          <li>Tell it what you want to learn and what you already know.</li>
          <li>It plans the lessons and asks you to approve them.</li>
          <li>The course appears here, and each lesson as soon as it is built.</li>
        </ol>
      </DialogContent>
    </Dialog>
  )
}
