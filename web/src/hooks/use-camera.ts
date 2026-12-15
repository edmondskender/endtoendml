import { useCallback, useEffect, useRef, useState } from "react"

function stopTracks(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop())
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    return "Der Zugriff auf die Kamera wurde nicht erlaubt."
  }
  const message = error instanceof Error ? error.message : String(error)
  return `Kamera lässt sich nicht starten: ${message}`
}

// Schaltet die Webcam ein und aus. `stream` ist null, solange sie aus ist.
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Kamera auch dann ausschalten, wenn die Ansicht verschwindet
  useEffect(() => {
    if (!stream) return
    // zum Beispiel, wenn die Webcam abgezogen wird
    const onEnded = () => {
      setStream(null)
      setError("Die Kamera wurde getrennt.")
    }
    const tracks = stream.getTracks()
    tracks.forEach((track) => track.addEventListener("ended", onEnded))
    return () => {
      tracks.forEach((track) => track.removeEventListener("ended", onEnded))
      stopTracks(stream)
    }
  }, [stream])

  const start = useCallback(async () => {
    setStarting(true)
    setError(null)
    try {
      // ohne HTTPS (außer auf localhost) gibt es mediaDevices nicht
      if (!navigator.mediaDevices) throw new Error("die Seite braucht HTTPS")
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      // die Ansicht kann inzwischen verschwunden sein
      if (mounted.current) setStream(stream)
      else stopTracks(stream)
    } catch (error) {
      setError(describeError(error))
    } finally {
      setStarting(false)
    }
  }, [])

  const stop = useCallback(() => setStream(null), [])

  return { stream, starting, error, start, stop }
}
