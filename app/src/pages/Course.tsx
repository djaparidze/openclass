// Placeholder until Task 9.
import { useParams } from "react-router"
import { Header } from "@/components/Header"
export function CoursePage() {
  const { slug } = useParams()
  return <div className="min-h-svh"><Header trail={slug} /></div>
}
