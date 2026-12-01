import type { ReactNode } from "react"
import { Link } from "react-router"

/** The top bar: the name (links home), an optional trail, and actions on the right. */
export function Header({ trail, actions }: { trail?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 border-b bg-background/80 px-6 py-3 backdrop-blur">
      <Link to="/" className="flex items-center gap-2 font-heading text-base font-semibold tracking-tight">
        <img src="/favicon.svg" alt="" className="size-6" />
        <h1>OpenClass</h1>
      </Link>
      {trail && <span className="text-muted-foreground">/</span>}
      <div className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">{trail}</div>
      <div className="flex items-center gap-2">{actions}</div>
    </header>
  )
}
