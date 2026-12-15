import { useState } from "react"

import { Game } from "@/components/game"
import { LiveScreen } from "@/components/live-screen"
import { StartScreen } from "@/components/start-screen"
import { useCamera } from "@/hooks/use-camera"

export function App() {
  const camera = useCamera()
  const [showLive, setShowLive] = useState(false)

  if (showLive) return <LiveScreen onBack={() => setShowLive(false)} />
  if (camera.stream) {
    return <Game stream={camera.stream} onQuit={camera.stop} />
  }
  return (
    <StartScreen
      starting={camera.starting}
      error={camera.error}
      onPlay={camera.start}
      onShowLive={() => setShowLive(true)}
    />
  )
}

export default App
