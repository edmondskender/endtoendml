// Spielregeln ohne Oberfläche, damit sie sich einzeln testen lassen
import type { Detection } from "@/lib/predict"

export const MOVES = ["rock", "paper", "scissors"] as const
export type Move = (typeof MOVES)[number]
export type RoundResult = "player" | "computer" | "draw"
export type Score = { player: number; computer: number }

export const POINTS_TO_WIN = 3

// Namen der Gesten im Modell
const MOVE_BY_LABEL = new Map<string, Move>([
  ["fist", "rock"],
  ["palm", "paper"],
  ["peace", "scissors"],
])

// welcher Zug welchen schlägt
export const BEATS: Record<Move, Move> = {
  rock: "scissors",
  paper: "rock",
  scissors: "paper",
}

export function randomMove(random: () => number = Math.random): Move {
  return MOVES[Math.floor(random() * MOVES.length)]
}

// Der Fund, bei dem das Modell am sichersten ist
export function bestDetection(detections: Detection[]): Detection | null {
  if (detections.length === 0) return null
  return detections.reduce((a, b) => (b.score > a.score ? b : a))
}

// Liest den Zug aus einem Bild. Es zählt der sicherste Fund, null = kein gültiger Zug.
export function readMove(detections: Detection[]): Move | null {
  const best = bestDetection(detections)
  return best ? (MOVE_BY_LABEL.get(best.label) ?? null) : null
}

// Der Zug muss auf mehr als der Hälfte aller Bilder zu sehen sein, sonst null
export function majorityMove(moves: (Move | null)[]): Move | null {
  return (
    MOVES.find(
      (move) => moves.filter((m) => m === move).length > moves.length / 2
    ) ?? null
  )
}

export function playRound(player: Move, computer: Move): RoundResult {
  if (player === computer) return "draw"
  return BEATS[player] === computer ? "player" : "computer"
}

// Bei Unentschieden bekommt niemand einen Punkt
export function addPoint(score: Score, result: RoundResult): Score {
  if (result === "draw") return score
  return { ...score, [result]: score[result] + 1 }
}

export function matchWinner(score: Score): "player" | "computer" | null {
  if (score.player >= POINTS_TO_WIN) return "player"
  if (score.computer >= POINTS_TO_WIN) return "computer"
  return null
}
