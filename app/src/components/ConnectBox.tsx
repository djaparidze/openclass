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

const AGENTS = {
  claude: { label: "Claude Code", run: "claude", skill: "/openclass" },
  codex: { label: "Codex", run: "codex", skill: "$openclass" },
} as const
type Agent = keyof typeof AGENTS
const KEY = "openclass:agent"

/** Shown instead of the question form while no agent is listening. `home` is the folder the server really uses. */
export function ConnectBox({ home }: { home: string }) {
  const [agent, setAgent] = useState<Agent>(() => (localStorage.getItem(KEY) === "codex" ? "codex" : "claude"))
  const pick = (a: Agent) => { setAgent(a); localStorage.setItem(KEY, a) }
  const a = AGENTS[agent]
  return (
    <section aria-label="Connect your agent" className="flex flex-col gap-3 rounded-lg bg-muted/40 p-3 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Connect your agent</h3>
        <div role="group" aria-label="Agent" className="flex rounded-md bg-muted p-0.5">
          {(Object.keys(AGENTS) as Agent[]).map((k) => (
            <button key={k} type="button" aria-pressed={agent === k} onClick={() => pick(k)}
              className={"rounded px-2 py-0.5 text-xs " + (agent === k ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>
              {AGENTS[k].label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">To ask questions, start your agent:</p>
      <ol className="flex flex-col gap-2">
        <Step n={1} cmd={`cd ${home}`} />
        <Step n={2} cmd={a.run} />
        <Step n={3} cmd={a.skill} />
      </ol>
    </section>
  )
}
