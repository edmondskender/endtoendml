import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { useCamera } from "@/hooks/use-camera"
import { captureFrame, predict, type Detection } from "@/lib/predict"
import { cn } from "@/lib/utils"

const INTERVAL_MS = 300 // Mindestabstand zwischen zwei Bildern
const RETRY_MS = 2000 // Pause nach einem Fehler

type Status = { text: string; isError?: boolean }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function clearOverlay(overlay: HTMLCanvasElement) {
  overlay.getContext("2d")!.clearRect(0, 0, overlay.width, overlay.height)
}

function drawDetections(
  overlay: HTMLCanvasElement,
  frame: HTMLCanvasElement,
  detections: Detection[]
) {
  // gleiche Pixel wie das verschickte Bild, dann passen die Kästen direkt
  overlay.width = frame.width
  overlay.height = frame.height
  const context = overlay.getContext("2d")!
  context.lineWidth = 3
  context.font = "bold 16px system-ui, sans-serif"
  context.textBaseline = "top"

  for (const { label, score, box } of detections) {
    const [left, top, right, bottom] = box
    // das Video ist gespiegelt: links und rechts vertauschen
    const x = overlay.width - right
    context.strokeStyle = "#ffb000"
    context.strokeRect(x, top, right - left, bottom - top)

    const text = `${label} ${Math.round(score * 100)} %`
    const textWidth = context.measureText(text).width + 10
    // Beschriftung im Bild halten, auch wenn die Hand am Rand ist
    const textX = Math.max(0, Math.min(x, overlay.width - textWidth))
    const textY = Math.max(0, top - 22)
    context.fillStyle = "#ffb000"
    context.fillRect(textX, textY, textWidth, 22)
    context.fillStyle = "#1c2430"
    context.fillText(text, textX + 5, textY + 3)
  }
}

export function LiveDetection() {
  const camera = useCamera()
  const { stream } = camera
  const videoRef = useRef<HTMLVideoElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const [result, setResult] = useState<Status | null>(null)

  // Läuft, solange die Kamera an ist
  useEffect(() => {
    const video = videoRef.current
    const overlay = overlayRef.current
    if (!stream || !video || !overlay) return

    video.srcObject = stream
    const controller = new AbortController()
    const { signal } = controller

    // Schickt immer nur ein Bild und wartet auf die Antwort, damit sich nichts staut
    async function run(video: HTMLVideoElement, overlay: HTMLCanvasElement) {
      while (!signal.aborted) {
        const start = performance.now()
        if (!document.hidden && video.videoWidth > 0) {
          try {
            const frame = captureFrame(video)
            const detections = await predict(frame, signal)
            // während des Wartens kann die Kamera ausgeschaltet worden sein
            if (signal.aborted) return
            drawDetections(overlay, frame, detections)
            const duration = Math.round(performance.now() - start)
            setResult({ text: `Antwort in ${duration} ms` })
          } catch (error) {
            if (signal.aborted) return
            clearOverlay(overlay)
            const message = error instanceof Error ? error.message : error
            setResult({
              text: `Erkennung klappt gerade nicht: ${message}`,
              isError: true,
            })
            await sleep(RETRY_MS)
          }
        }
        await sleep(Math.max(0, INTERVAL_MS - (performance.now() - start)))
      }
    }
    run(video, overlay)

    return () => {
      controller.abort()
      video.srcObject = null
      clearOverlay(overlay)
      setResult(null)
    }
  }, [stream])

  let status: Status = { text: "Die Kamera ist aus." }
  if (camera.starting) status = { text: "Warte auf die Kamera …" }
  else if (camera.error) status = { text: camera.error, isError: true }
  else if (stream) status = result ?? { text: "Die Kamera läuft." }

  return (
    <section className="flex flex-col gap-4">
      {/* Video und Zeichenfläche liegen genau übereinander */}
      <div className="relative min-h-60 overflow-hidden rounded-xl bg-primary">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="block w-full -scale-x-100"
        />
        <canvas ref={overlayRef} className="absolute inset-0 size-full" />
      </div>
      <div className="flex items-center gap-4">
        <Button
          size="xl"
          disabled={camera.starting}
          onClick={stream ? camera.stop : camera.start}
        >
          {stream ? "Webcam stoppen" : "Webcam starten"}
        </Button>
        <p role="status" className={cn(status.isError && "text-destructive")}>
          {status.text}
        </p>
      </div>
    </section>
  )
}
