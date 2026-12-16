import { useState } from "react"

import { Credits } from "@/components/credits"
import { MATERIALS, MOVE_NAMES, MoveShape } from "@/components/move-shape"
import { Button } from "@/components/ui/button"
import type { Move } from "@/lib/game"
import { loadMemory, saveMemory } from "@/lib/memory"
import { cn } from "@/lib/utils"

const GESTURES: [Move, string][] = [
  ["scissors", "Zwei Finger zeigen"],
  ["rock", "Faust machen"],
  ["paper", "Flache Hand zeigen"],
]

type StartScreenProps = {
  starting: boolean
  error: string | null
  onPlay: () => void
  onShowLive: () => void
}

export function StartScreen({
  starting,
  error,
  onPlay,
  onShowLive,
}: StartScreenProps) {
  const [memory, setMemory] = useState(() => loadMemory())

  function forget() {
    saveMemory([])
    setMemory([])
  }

  return (
    <main className="grid min-h-dvh landscape:grid-cols-2">
      <section className="flex flex-col justify-between gap-6 bg-blotter px-5 pt-7 pb-5 landscape:px-[5vw] landscape:pt-[6dvh]">
        <div className="my-auto flex flex-col items-start gap-5">
          <h1 className="font-heading text-[13.5vw] leading-[1.02] landscape:text-[min(7vw,15dvh)]">
            Schere, Stein, Papier
          </h1>
          <p className="max-w-[44ch] text-lg">
            Spiel mit deiner Hand gegen den Computer. Deine Webcam erkennt, was
            du zeigst. Wer zuerst drei Punkte hat, gewinnt.
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Button size="xl" disabled={starting} onClick={onPlay}>
              {starting
                ? "Warte auf die Kamera …"
                : "Kamera einschalten und spielen"}
            </Button>
            <Button
              size="xl"
              variant="quiet"
              className="px-2"
              disabled={starting}
              onClick={onShowLive}
            >
              Live-Erkennung ansehen
            </Button>
          </div>
          <p className="max-w-[44ch]">
            {memory.length === 0 ? (
              "Der Computer lernt mit jeder Runde, wie du spielst."
            ) : (
              <>
                <strong>Willkommen zurück.</strong> Der Computer kennt schon{" "}
                {memory.length === 1 ? "einen Zug" : `${memory.length} Züge`}{" "}
                von dir.{" "}
                <Button
                  variant="quiet"
                  className="h-auto p-0 text-base"
                  disabled={starting}
                  onClick={forget}
                >
                  Vergessen
                </Button>
              </>
            )}
          </p>
          {error && (
            <p role="alert" className="max-w-[44ch] text-lg font-bold">
              {error}
            </p>
          )}
          <p className="max-w-[44ch]">
            Nach jedem Countdown gehen bis zu drei Bilder zur Erkennung an den
            Server. Gespeichert wird keins davon. Deine Züge merkt sich nur dein
            Browser.
          </p>
        </div>
        <Credits />
      </section>

      <section className="grid auto-rows-fr" aria-label="Die drei Gesten">
        {GESTURES.map(([move, hint]) => (
          <div
            key={move}
            className={cn(
              "flex items-center gap-4 px-5 py-2 landscape:gap-[3vw] landscape:px-[4vw]",
              MATERIALS[move]
            )}
          >
            <MoveShape
              move={move}
              className="size-19 shrink-0 landscape:size-[24dvh]"
            />
            <div>
              <h2 className="font-heading text-2xl leading-tight landscape:text-[min(3.6vw,7dvh)]">
                {MOVE_NAMES[move]}
              </h2>
              <p className="text-lg">{hint}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  )
}
