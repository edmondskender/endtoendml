import { useEffect, useRef } from "react"

import type { Shot } from "@/lib/match"
import { cn } from "@/lib/utils"

// Zeigt das ausgewertete Bild mit Kasten, gespiegelt wie das Kamerabild
export function ShotPreview({
  shot,
  atBottom,
}: {
  shot: Shot
  atBottom: boolean // hochkant nach unten, wenn oben ein Streifen liegt
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { frame, detection } = shot

  useEffect(() => {
    const canvas = ref.current!
    canvas.width = frame.width
    canvas.height = frame.height
    const context = canvas.getContext("2d")!
    context.drawImage(frame, 0, 0)
    const [left, top, right, bottom] = detection.box
    context.lineWidth = 10
    context.strokeStyle = "#fff"
    context.strokeRect(left, top, right - left, bottom - top)
  }, [frame, detection])

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Dein Bild mit der erkannten Hand"
      className={cn(
        "absolute left-3 w-24 -scale-x-100 rounded-md border-4 border-white bg-white landscape:top-16 landscape:bottom-auto landscape:left-6 landscape:w-[min(30%,210px)]",
        atBottom ? "bottom-3" : "top-11"
      )}
    />
  )
}
