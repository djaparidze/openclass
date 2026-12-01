import { TerminalIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/** Shown when no agent session is listening for questions. */
export function ListenerBanner({ alive }: { alive: boolean | null }) {
  if (alive !== false) return null
  return (
    <Alert>
      <TerminalIcon />
      <AlertTitle>No agent is listening</AlertTitle>
      <AlertDescription>Run /openclass in Claude Code or Codex to get answers.</AlertDescription>
    </Alert>
  )
}
