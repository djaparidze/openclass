import ReactMarkdown from "react-markdown"
import { cn } from "@/lib/utils"

/** Course plans and answers: plain markdown with quiet, readable defaults. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 text-sm leading-relaxed",
        "[&_h1]:font-heading [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mt-2 [&_h2]:font-heading [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-heading [&_h3]:font-semibold",
        "[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_a]:underline",
        className
      )}
    >
      <ReactMarkdown>{children}</ReactMarkdown>
    </div>
  )
}
