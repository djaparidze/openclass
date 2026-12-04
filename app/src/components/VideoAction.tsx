import { useState } from "react"
import { VideoIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import type { Question } from "@/lib/api"

/** Under an answer: ask for a short video, or show where that request stands. */
export function VideoAction({ q, alive, onVideo }: { q: Question; alive: boolean | null; onVideo: (id: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  if (q.video === "requested" || q.video === "making")
    return <p data-testid="video-status" className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner />Video requested — your agent is making it</p>
  if (q.video === "later")
    return <p data-testid="video-status" className="text-sm text-muted-foreground">Video: not available yet</p>
  const offline = alive === false
  const press = async () => {
    setBusy(true)
    try { await onVideo(q.id) } catch { /* the page refreshes from the server's events */ } finally { setBusy(false) }
  }
  return (
    <div className="flex flex-col items-start gap-1">
      {q.suggestVideo && <p className="text-sm text-muted-foreground">Your agent suggests a short video for this.</p>}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={offline ? 0 : undefined}>
              <Button type="button" size="sm" variant={q.suggestVideo ? "default" : "secondary"} disabled={offline || busy} onClick={press}>
                <VideoIcon data-icon="inline-start" />
                Explain with a video
              </Button>
            </span>
          </TooltipTrigger>
          {offline && <TooltipContent>Connect your agent to ask for a video.</TooltipContent>}
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
