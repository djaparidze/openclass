import { useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

function Step({ n, cmd }: { n: number; cmd: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(cmd) } catch { /* no clipboard: the command is still on screen */ }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <li className="flex items-center gap-2">
      <span className="w-4 text-sm text-muted-foreground tabular-nums">{n}.</span>
      <code className="flex-1 truncate rounded-md bg-muted px-2 py-1 font-mono text-sm">{cmd}</code>
      <Button type="button" variant="ghost" size="icon-sm" onClick={copy} aria-label={`Copy ${cmd}`}>
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </li>
  )
}

/** Shown instead of the question form while no agent is listening. */
export function ConnectBox({ home }: { home: string }) {
  return (
    <section aria-label="Connect your agent" className="flex flex-col gap-3 rounded-lg bg-muted/40 p-3 ring-1 ring-foreground/10">
      <h3 className="text-sm font-semibold">Connect your agent</h3>
      <p className="text-sm text-muted-foreground">To ask questions, start your agent:</p>
      <ol className="flex flex-col gap-2">
        <Step n={1} cmd={`cd ${home}`} />
        <Step n={2} cmd="claude" />
        <Step n={3} cmd="/openclass" />
      </ol>
      <p className="text-xs text-muted-foreground">Codex works too.</p>
    </section>
  )
}
