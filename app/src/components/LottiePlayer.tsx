import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react"
import CanvasKitInit, { type CanvasKit, type Surface } from "canvaskit-wasm/full"
import { PauseIcon, PlayIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { clock, type Project } from "@/lib/api"
import { cn } from "@/lib/utils"
import { AudioClock } from "@/player/clock"
import { loadFonts, loadScene, localFrame, sceneAt, type Scene } from "@/player/scenes"

let ckPromise: Promise<CanvasKit> | null = null
const canvasKit = () => (ckPromise ??= CanvasKitInit({ locateFile: (f: string) => `/canvaskit/${f}` }))

export type PlayerHandle = { seek: (t: number) => void; pause: () => void; play: () => void; time: () => number }
export type Marker = { id: string; at: number; label?: string }

type Props = {
  base: string
  project: Project
  markers?: Marker[]
  initialTime?: number
  onTime?: (t: number) => void
  onPause?: (t: number) => void
  onMarker?: (id: string) => void
  ref?: Ref<PlayerHandle>
  className?: string
}

/** Live Lottie playback: one CanvasKit surface, every frame draws the scene at the clock's time. */
export function LottiePlayer({ base, project, markers = [], initialTime = 0, onTime, onPause, onMarker, ref, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const clockRef = useRef<AudioClock | null>(null)
  const dirty = useRef(true)
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(initialTime)
  const [sceneError, setSceneError] = useState<string | null>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const cb = useRef({ onTime, onPause })
  cb.current = { onTime, onPause }

  const seek = useCallback((t: number) => {
    const c = clockRef.current
    if (!c) return
    c.seek(Math.max(0, Math.min(project.duration, t)))
    dirty.current = true
    setTime(c.now())
  }, [project.duration])
  const pause = useCallback(() => {
    const c = clockRef.current
    if (!c?.playing) return
    c.pause()
    setPlaying(false)
    cb.current.onPause?.(c.now())
  }, [])
  const play = useCallback(() => {
    const c = clockRef.current
    if (!c || c.playing) return
    void c.play()
    setPlaying(true)
  }, [])
  useImperativeHandle(ref, () => ({ seek, pause, play, time: () => clockRef.current?.now() ?? 0 }), [seek, pause, play])

  useEffect(() => {
    let cancelled = false, raf = 0
    let surface: Surface | null = null
    let scenes: Scene[] = []
    const clk = new AudioClock(project.duration)
    clockRef.current = clk
    clk.seek(initialTime)
    ;(async () => {
      try {
        const ck = await canvasKit()
        const fonts = await loadFonts(project.fonts ?? [])
        if (project.audio) await clk.load(`${base}/${project.audio}`).catch(() => {})
        const loaded = await Promise.all(project.scenes.map((s) => loadScene(ck, base, s, fonts)))
        if (cancelled) return loaded.forEach((s) => s.anim?.delete())
        scenes = loaded
        const el = canvasRef.current!
        surface = ck.MakeWebGLCanvasSurface(el) ?? ck.MakeSWCanvasSurface(el)
        if (!surface) throw new Error("This browser could not start the player (no WebGL).")
        setLoading(false)
        const paper = ck.Color(244, 243, 239, 1)
        const [W, H] = project.size
        let last = -1, lastShown = -1, lastError: string | null | undefined
        const loop = () => {
          if (cancelled) return
          let t = clk.now()
          if (clk.playing && t >= project.duration - 1e-3) {
            clk.pause(); clk.seek(project.duration); t = project.duration
            setPlaying(false)
            cb.current.onPause?.(t)
          }
          if (t !== last || dirty.current) {
            const s = sceneAt(scenes, Math.min(t, project.duration - 1e-3))
            const c = surface!.getCanvas()
            c.clear(paper)
            if (s?.anim) {
              s.anim.seekFrame(localFrame(s, t))
              c.save()
              c.scale(el.width / W, el.height / H)
              s.anim.render(c, ck.LTRBRect(0, 0, W, H))
              c.restore()
            }
            surface!.flush()
            const err = s?.anim ? null : s?.error ?? null
            if (err !== lastError) { lastError = err; setSceneError(err) }
            if (last < 0 || dirty.current) setReady(true)
            last = t
            dirty.current = false
            if (Math.floor(t * 4) !== lastShown) { lastShown = Math.floor(t * 4); setTime(t); cb.current.onTime?.(t) }
          }
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      } catch (e) {
        if (!cancelled) { setFatal((e as Error).message); setLoading(false) }
      }
    })()
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      clk.pause()
      void clk.ctx.close()
      scenes.forEach((s) => s.anim?.delete())
      surface?.delete()
      clockRef.current = null
      setReady(false)
    }
  }, [base, project]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (e.code !== "Space" || tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return
      e.preventDefault()
      if (clockRef.current?.playing) pause()
      else play()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [play, pause])

  const d = project.duration
  return (
    <div className={cn("flex flex-col gap-3", className)} data-ready={ready ? "1" : undefined}>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-[#F4F3EF] shadow-sm">
        <canvas ref={canvasRef} width={1920} height={1080} className="size-full" onClick={() => (clockRef.current?.playing ? pause() : play())} />
        {(loading || sceneError || fatal) && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            {fatal ?? sceneError ?? "Loading…"}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button size="icon" variant="secondary" onClick={() => (playing ? pause() : play())} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <div className="relative flex-1">
          <Slider value={[Math.min(time, d)]} min={0} max={d} step={0.1} onValueChange={([v]) => { pause(); seek(v) }} aria-label="Position" />
          {markers.map((m) => (
            <Tooltip key={m.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="marker"
                  aria-label={`Question at ${clock(m.at)}`}
                  onClick={() => { pause(); seek(m.at); onMarker?.(m.id) }}
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-primary"
                  style={{ left: `${(m.at / d) * 100}%` }}
                />
              </TooltipTrigger>
              <TooltipContent>{m.label ?? clock(m.at)}</TooltipContent>
            </Tooltip>
          ))}
        </div>
        <span data-testid="time" className="w-24 text-right text-sm text-muted-foreground tabular-nums">{`${clock(time)} / ${clock(d)}`}</span>
      </div>
    </div>
  )
}
