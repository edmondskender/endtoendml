// Kurze Bildseite wie im Training
const SHORT_SIDE = 384
const TIMEOUT_MS = 20_000 // der Server braucht nach einer Pause etwas zum Starten

export type Detection = {
  label: string
  score: number
  box: [left: number, top: number, right: number, bottom: number]
}

// Verkleinert das aktuelle Videobild. Die Kästen der API beziehen sich auf diese Größe.
export function captureFrame(video: HTMLVideoElement): HTMLCanvasElement {
  if (video.videoWidth === 0) throw new Error("Die Kamera liefert kein Bild")
  const scale = SHORT_SIDE / Math.min(video.videoWidth, video.videoHeight)
  const frame = document.createElement("canvas")
  frame.width = Math.round(video.videoWidth * scale)
  frame.height = Math.round(video.videoHeight * scale)
  frame.getContext("2d")!.drawImage(video, 0, 0, frame.width, frame.height)
  return frame
}

export async function predict(
  frame: HTMLCanvasElement,
  signal?: AbortSignal
): Promise<Detection[]> {
  const blob = await new Promise<Blob | null>((resolve) =>
    frame.toBlob(resolve, "image/jpeg", 0.85)
  )
  if (!blob) throw new Error("Bild lässt sich nicht umwandeln")

  const form = new FormData()
  form.append("file", blob, "frame.jpg")
  const timeout = AbortSignal.timeout(TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch("/predict", {
      method: "POST",
      body: form,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error("Der Server ist nicht erreichbar", { cause: error })
  }
  if (!response.ok) throw new Error(`Server antwortet mit ${response.status}`)
  return (await response.json()).detections
}
