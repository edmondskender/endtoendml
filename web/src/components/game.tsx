import {
  useEffect,
  useReducer,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react"

import { MATERIALS, MOVE_NAMES, MoveShape } from "@/components/move-shape"
import { ShotPreview } from "@/components/shot-preview"
import { Button } from "@/components/ui/button"
import { botMove, MIN_SEEN, type Memory } from "@/lib/bot"
import { matchWinner, type Move, type Score } from "@/lib/game"
import {
  COUNTDOWN,
  matchReducer,
  newMatch,
  recognizeHand,
  type Match,
  type Round,
} from "@/lib/match"
import { loadMemory, saveMemory } from "@/lib/memory"
import { captureFrame, predict } from "@/lib/predict"
import { cn } from "@/lib/utils"

const WORD_MS = 750 // so lange steht jedes Wort des Countdowns
const HAND_MS = 400 // Zeit, die Hand nach „Schnuck“ ruhig zu halten
const FRAME_MS = 120 // Abstand zwischen den Bildern einer Runde
const FRAMES = 3
const REVEAL_MS = 3500
const INVALID_MS = 3000

const WIN_TEXT: Record<Move, string> = {
  rock: "Stein macht die Schere stumpf.",
  paper: "Papier wickelt den Stein ein.",
  scissors: "Schere schneidet Papier.",
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Nimmt alle Bilder gleich auf, damit die Hand danach wieder runter darf
async function captureHand(video: HTMLVideoElement) {
  await sleep(HAND_MS)
  const frames = [captureFrame(video)]
  while (frames.length < FRAMES) {
    await sleep(FRAME_MS)
    frames.push(captureFrame(video))
  }
  return frames
}

function ScoreBoard({ score, label }: { score: Score; label: string }) {
  return (
    <div className="absolute top-3 left-3 z-20 rounded-lg border-3 border-primary bg-white px-4 pt-1.5 pb-1 text-foreground landscape:left-1/2 landscape:-translate-x-1/2 landscape:px-5 landscape:text-center">
      <p
        className="font-heading text-2xl leading-none landscape:text-3xl"
        aria-label={`Du ${score.player}, Computer ${score.computer}`}
      >
        {score.player} : {score.computer}
      </p>
      <p className="text-base">{label}</p>
    </div>
  )
}

function Headline({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-heading text-[1.7rem] leading-[1.05] text-balance landscape:text-[clamp(1.5rem,4.4vw,3.6rem)]">
      {children}
    </h2>
  )
}

// Streifen aus Löschpapier für Ansagen, die beide Seiten betreffen
function Strip({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 top-1/2 z-10 flex min-h-33 -translate-y-1/2 flex-col items-center justify-center gap-1 bg-blotter px-4 py-2 text-center text-lg text-balance landscape:top-auto landscape:bottom-0 landscape:h-[33dvh] landscape:translate-y-0 landscape:gap-2">
      {children}
    </div>
  )
}

function StripContent({
  match,
  onResume,
  onQuit,
}: {
  match: Match
  onResume: () => void
  onQuit: () => void
}) {
  const { phase } = match
  const buttons = (label: string) => (
    <div className="flex flex-wrap items-center justify-center gap-x-2">
      <Button size="xl" onClick={onResume}>
        {label}
      </Button>
      <Button size="xl" variant="quiet" onClick={onQuit}>
        Beenden
      </Button>
    </div>
  )

  switch (phase.name) {
    case "count":
    case "evaluate": {
      const step = phase.name === "count" ? phase.step : COUNTDOWN.length - 1
      let hint = "Zeig deine Hand bei „Schnuck“"
      if (phase.name === "evaluate") hint = "Wird ausgewertet …"
      else if (step === COUNTDOWN.length - 1) hint = "Hand kurz ruhig halten"
      return (
        <>
          <p className="font-heading text-[16vw] leading-none landscape:text-[min(14vw,20dvh)]">
            {COUNTDOWN[step]}
          </p>
          <p>{hint}</p>
        </>
      )
    }
    case "reveal":
      return (
        <>
          <Headline>Unentschieden</Headline>
          <p>Kein Punkt, gleich geht es weiter.</p>
        </>
      )
    case "invalid":
      return (
        <>
          <Headline>Keine Geste erkannt</Headline>
          <p>
            Halte Faust, flache Hand oder zwei Finger ganz ins Bild. Die Runde
            wird wiederholt.
          </p>
        </>
      )
    case "error":
      return (
        <>
          <Headline>Erkennung klappt gerade nicht</Headline>
          <p>{phase.message}. Dein Punktestand bleibt.</p>
          {buttons("Runde wiederholen")}
        </>
      )
    case "paused":
      return (
        <>
          <Headline>Pause</Headline>
          {buttons("Weiterspielen")}
        </>
      )
    case "over":
      return null
  }
}

// Alle Runden mit Punkt als kleine Bildpaare: oben du, unten der Computer
function RoundHistory({ rounds }: { rounds: Round[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2.5">
      {rounds
        .filter((round) => round.result !== "draw")
        .map(({ player, computer, result }, index) => (
          <li
            key={index}
            aria-label={`Du ${MOVE_NAMES[player]}, Computer ${MOVE_NAMES[computer]}: Punkt für ${result === "player" ? "dich" : "den Computer"}`}
            className="overflow-hidden rounded-lg border-2 border-primary bg-white"
          >
            {[player, computer].map((move, side) => (
              <div
                key={side}
                className={cn(
                  MATERIALS[move],
                  result === "computer" && "opacity-45"
                )}
              >
                <MoveShape move={move} className="size-11 p-1" />
              </div>
            ))}
          </li>
        ))}
    </ul>
  )
}

// Zeigt, ob der Computer schon aus deinen Zügen lernt
function BotStatus({ memory }: { memory: Memory }) {
  if (memory.length < MIN_SEEN) return <p>Spielt noch zufällig</p>
  return <p>Lernt aus deinen letzten {memory.length} Zügen</p>
}

type HalfProps = {
  name: string
  side: "you" | "computer"
  move?: Move
  compact?: boolean // Platz lassen für Rundenliste und Knöpfe
  strip?: boolean // ein Streifen verdeckt einen Teil der Hälfte
  children?: ReactNode
}

function Half({ name, side, move, compact, strip, children }: HalfProps) {
  const isYou = side === "you"
  return (
    <section
      aria-label={name}
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden px-5 text-center",
        move ? MATERIALS[move] : "bg-primary text-primary-foreground",
        isYou ? "portrait:order-2" : "portrait:pt-12",
        // schmale Linie, falls beide Seiten dieselbe Farbe haben
        !isYou && strip && "landscape:border-l-6 landscape:border-primary",
        strip
          ? isYou
            ? "portrait:pt-18"
            : "portrait:pb-18"
          : "landscape:pt-20 landscape:pb-6",
        strip && "landscape:pt-4 landscape:pb-[35dvh]"
      )}
    >
      <p
        className={cn(
          "absolute z-10 text-lg font-bold landscape:top-5",
          isYou ? "left-4 landscape:left-6" : "top-4 right-4 landscape:right-6",
          isYou && (strip ? "top-19" : "top-3"),
          isYou && !move && "rounded-md bg-primary px-3 landscape:top-4"
        )}
      >
        {name}
      </p>
      {move && (
        <MoveShape
          key={move}
          move={move}
          className={cn(
            "min-h-0 shrink animate-slam motion-reduce:animate-none",
            compact
              ? "h-[22dvh] short:hidden"
              : "h-[20dvh] landscape:h-[40dvh]",
            strip && "landscape:h-[36dvh]"
          )}
        />
      )}
      {children}
    </section>
  )
}

export function Game({
  stream,
  onQuit,
}: {
  stream: MediaStream
  onQuit: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [match, dispatch] = useReducer(matchReducer, null, () => {
    const memory = loadMemory()
    return newMatch(botMove(memory), memory)
  })
  const { phase, score, rounds, memory } = match

  useEffect(() => saveMemory(memory), [memory])

  useEffect(() => {
    const video = videoRef.current!
    video.srcObject = stream
    return () => {
      video.srcObject = null
    }
  }, [stream])

  // Jede Phase stößt die nächste an. Beim Wechsel wird alles Laufende verworfen.
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // der nächste Zug steht fest, bevor der Countdown beginnt
    const next = () => dispatch({ type: "next", computer: botMove(memory) })
    const fail = (error: unknown) => {
      if (signal.aborted) return
      const message = error instanceof Error ? error.message : String(error)
      dispatch({ type: "failed", message })
    }
    let timer: number | undefined

    switch (phase.name) {
      case "count":
        if (phase.step < COUNTDOWN.length - 1) {
          timer = window.setTimeout(() => dispatch({ type: "tick" }), WORD_MS)
        } else {
          captureHand(videoRef.current!).then((frames) => {
            if (!signal.aborted) dispatch({ type: "captured", frames })
          }, fail)
        }
        break
      case "evaluate":
        recognizeHand(phase.frames, (frame) => predict(frame, signal)).then(
          (hand) => {
            if (!signal.aborted) dispatch({ type: "hand", hand })
          },
          fail
        )
        break
      case "reveal":
        timer = window.setTimeout(next, REVEAL_MS)
        break
      case "invalid":
        timer = window.setTimeout(next, INVALID_MS)
        break
    }
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
    // das Gedächtnis ändert sich nur zusammen mit der Phase oder nach Spielende
  }, [phase, memory])

  // Solange die Runde von selbst weiterläuft, lässt sie sich anhalten
  const running = !["error", "paused", "over"].includes(phase.name)

  // Pause, wenn der Besucher den Tab wechselt
  useEffect(() => {
    if (!running) return
    const onChange = () => {
      if (document.hidden) dispatch({ type: "pause" })
    }
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [running])

  const isOver = phase.name === "over"
  const shown =
    phase.name === "reveal" ? phase.round : isOver ? rounds.at(-1) : null
  const winner = shown && shown.result !== "draw" ? shown.result : null
  const strip = !winner
  const isFinalReveal = phase.name === "reveal" && matchWinner(score) !== null

  let announcement = ""
  if (phase.name === "invalid") {
    announcement = "Keine Geste erkannt. Die Runde wird wiederholt."
  } else if (isOver) {
    announcement = `${winner === "player" ? "Du hast" : "Der Computer hat"} gewonnen.`
  } else if (shown) {
    const result = {
      player: "Punkt für dich",
      computer: "Punkt für den Computer",
      draw: "Unentschieden",
    }[shown.result]
    announcement = `Du ${MOVE_NAMES[shown.player]}, Computer ${MOVE_NAMES[shown.computer]}. ${result}.`
  }

  // Text in der Hälfte, die den Punkt oder die Partie gewonnen hat
  function winnerContent(side: "player" | "computer") {
    if (!shown || winner !== side) return null
    const isYou = side === "player"
    if (!isOver) {
      return (
        <>
          <Headline>
            {isYou ? "Punkt für dich" : "Punkt für den Computer"}
          </Headline>
          <p className="text-lg">{WIN_TEXT[shown[side]]}</p>
        </>
      )
    }
    return (
      <>
        <Headline>
          {isYou ? "Du hast gewonnen" : "Der Computer hat gewonnen"}
        </Headline>
        <RoundHistory rounds={rounds} />
        <div className="flex flex-wrap items-center justify-center gap-x-2">
          <Button
            size="xl"
            variant={shown[side] === "paper" ? "default" : "secondary"}
            onClick={() =>
              dispatch({ type: "restart", computer: botMove(memory) })
            }
          >
            Noch eine Partie
          </Button>
          <Button size="xl" variant="quiet" onClick={onQuit}>
            Beenden
          </Button>
        </div>
        {memory.length > 0 && (
          <p>
            Der Computer kennt{" "}
            {memory.length === 1 ? "einen Zug" : `${memory.length} Züge`} von
            dir.{" "}
            <Button
              variant="quiet"
              className="h-auto p-0 text-base"
              onClick={() => dispatch({ type: "forget" })}
            >
              Vergessen
            </Button>
          </p>
        )}
      </>
    )
  }

  return (
    <main className="relative h-dvh overflow-hidden bg-primary">
      <h1 className="sr-only">Schere, Stein, Papier</h1>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <ScoreBoard
        score={score}
        label={isOver ? "Endstand" : `Runde ${rounds.length + (shown ? 0 : 1)}`}
      />

      <div
        className="duel h-full"
        style={
          {
            "--you": winner === "player" ? "1.7fr" : "1fr",
            "--computer": winner === "computer" ? "1.7fr" : "1fr",
            // erst aufdecken, dann wächst die Hälfte des Gewinners
            transitionDelay: winner ? "350ms" : "0ms",
          } as CSSProperties
        }
      >
        <Half
          name="Du"
          side="you"
          move={shown?.player}
          compact={isOver && winner === "player"}
          strip={strip}
        >
          {/* ganzes Kamerabild zeigen: Was man nicht sieht, könnte trotzdem zählen */}
          <div
            className={cn(
              "absolute inset-x-0 top-16.5 bottom-0 landscape:top-0 landscape:bottom-[33dvh]",
              shown && "invisible"
            )}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="size-full -scale-x-100 object-contain"
            />
          </div>
          {phase.name === "reveal" && (
            <ShotPreview shot={phase.shot} atBottom={strip} />
          )}
          {winnerContent("player")}
        </Half>
        <Half
          name="Computer"
          side="computer"
          move={shown?.computer}
          compact={isOver && winner === "computer"}
          strip={strip}
        >
          {(phase.name === "count" || phase.name === "evaluate") && (
            <>
              <p className="text-lg">Hat sich schon entschieden</p>
              <BotStatus memory={memory} />
            </>
          )}
          {winnerContent("computer")}
        </Half>
      </div>

      {strip && (
        <Strip>
          <StripContent
            match={match}
            onResume={() =>
              dispatch({ type: "next", computer: botMove(memory) })
            }
            onQuit={onQuit}
          />
        </Strip>
      )}

      {running && !isFinalReveal && (
        <Button
          size="xl"
          variant="secondary"
          className="absolute top-13 right-3 z-20 landscape:top-auto landscape:right-6 landscape:bottom-5 short:top-13 short:bottom-auto"
          onClick={() => dispatch({ type: "pause" })}
        >
          Pause
        </Button>
      )}
    </main>
  )
}
