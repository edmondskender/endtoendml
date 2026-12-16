// Ablauf einer Partie: welche Phase läuft und was als Nächstes kommt
import { remember, type Memory } from "@/lib/bot"
import {
  addPoint,
  bestDetection,
  majorityMove,
  matchWinner,
  playRound,
  readMove,
  type Move,
  type RoundResult,
  type Score,
} from "@/lib/game"
import type { Detection } from "@/lib/predict"

export const COUNTDOWN = ["Schnick", "Schnack", "Schnuck"] as const

export type Round = { player: Move; computer: Move; result: RoundResult }

// Das Bild, auf dem der Zug erkannt wurde
export type Shot = { frame: HTMLCanvasElement; detection: Detection }
export type Hand = { move: Move; shot: Shot }

export type Phase =
  | { name: "count"; step: number }
  | { name: "evaluate"; frames: HTMLCanvasElement[] }
  | { name: "reveal"; round: Round; shot: Shot }
  | { name: "invalid" }
  | { name: "error"; message: string }
  | { name: "paused" }
  | { name: "over" }

export type Match = {
  phase: Phase
  computer: Move // steht schon vor dem Countdown fest
  score: Score
  rounds: Round[]
  memory: Memory // deine Züge über alle Partien, daraus lernt der Computer
}

export type Action =
  | { type: "restart"; computer: Move }
  | { type: "next"; computer: Move }
  | { type: "tick" }
  | { type: "captured"; frames: HTMLCanvasElement[] }
  | { type: "hand"; hand: Hand | null }
  | { type: "failed"; message: string }
  | { type: "pause" }
  | { type: "forget" }

export function newMatch(computer: Move, memory: Memory = []): Match {
  return {
    phase: { name: "count", step: 0 },
    computer,
    score: { player: 0, computer: 0 },
    rounds: [],
    memory,
  }
}

export function matchReducer(match: Match, action: Action): Match {
  switch (action.type) {
    case "restart":
      return newMatch(action.computer, match.memory)
    case "next":
      if (matchWinner(match.score)) return { ...match, phase: { name: "over" } }
      return {
        ...match,
        phase: { name: "count", step: 0 },
        computer: action.computer,
      }
    case "tick":
      if (match.phase.name !== "count") return match
      return {
        ...match,
        phase: { name: "count", step: match.phase.step + 1 },
      }
    case "captured":
      return { ...match, phase: { name: "evaluate", frames: action.frames } }
    case "hand": {
      if (!action.hand) return { ...match, phase: { name: "invalid" } }
      const { move, shot } = action.hand
      const result = playRound(move, match.computer)
      const round = { player: move, computer: match.computer, result }
      return {
        ...match,
        phase: { name: "reveal", round, shot },
        score: addPoint(match.score, result),
        rounds: [...match.rounds, round],
        memory: remember(match.memory, round),
      }
    }
    case "failed":
      return { ...match, phase: { name: "error", message: action.message } }
    case "pause":
      // nach dem letzten Punkt gibt es nichts mehr anzuhalten
      if (matchWinner(match.score)) return { ...match, phase: { name: "over" } }
      return { ...match, phase: { name: "paused" } }
    case "forget":
      return { ...match, memory: [] }
  }
}

// Wertet die Bilder nacheinander aus und hört auf, sobald die Mehrheit feststeht
export async function recognizeHand(
  frames: HTMLCanvasElement[],
  detect: (frame: HTMLCanvasElement) => Promise<Detection[]>
): Promise<Hand | null> {
  const moves: (Move | null)[] = frames.map(() => null)
  const shots: Shot[] = []
  for (const [i, frame] of frames.entries()) {
    const detections = await detect(frame)
    moves[i] = readMove(detections)
    if (moves[i]) shots[i] = { frame, detection: bestDetection(detections)! }
    const move = majorityMove(moves)
    if (move) return { move, shot: shots[moves.indexOf(move)] }
  }
  return null
}
