import { useState, type FormEvent } from "react"
import { useNavigate } from "react-router"
import { PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { createCourse } from "@/lib/api"

/** Topic first, in words: a title and a description. Your agent plans the lessons from them. */
export function NewCourseDialog() {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return setError("Give the course a title")
    setBusy(true)
    try {
      const { slug } = await createCourse({ title, description })
      setOpen(false)
      nav(`/c/${slug}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setError(null) }}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon data-icon="inline-start" />
          New course
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
          <DialogHeader>
            <DialogTitle>New course</DialogTitle>
            <DialogDescription>Say what you want to learn. Your agent plans the lessons and asks you to approve them.</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={!!error || undefined}>
              <FieldLabel htmlFor="nc-title">Title</FieldLabel>
              <Input id="nc-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="Fourier series, slowly" aria-invalid={!!error || undefined} autoFocus />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="nc-desc">Description</FieldLabel>
              <Textarea id="nc-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="What you want to understand, what you already know, how long it should be." />
              <FieldDescription>Plain words are enough.</FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy && <Spinner data-icon="inline-start" />}
              Create course
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
