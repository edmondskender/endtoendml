// Der Computer lernt aus deinen bisherigen Zügen, was du als Nächstes spielst
import {
  BEATS,
  MOVES,
  randomMove,
  type Move,
  type RoundResult,
} from "@/lib/game"

// Was sich der Computer von einer Runde merkt: deinen Zug und wie sie ausging
export type Remembered = { player: Move; result: RoundResult }
export type Memory = Remembered[]

export const MEMORY_SIZE = 200 // ältere Runden fallen raus
export const RANDOM_SHARE = 0.2 // so oft spielt er trotzdem zufällig
export const MIN_SEEN = 2 // so oft muss eine Lage vorgekommen sein, damit sie zählt

export function remember(memory: Memory, round: Remembered): Memory {
  const entry = { player: round.player, result: round.result }
  return [...memory, entry].slice(-MEMORY_SIZE)
}

function count(moves: Move[]): Map<Move, number> {
  const counts = new Map<Move, number>()
  for (const move of moves) counts.set(move, (counts.get(move) ?? 0) + 1)
  return counts
}

// Was du jeweils in der Runde nach einer gespielt hast, auf die `fits` zutrifft
function countNext(
  memory: Memory,
  fits: (previous: Remembered) => boolean
): Map<Move, number> {
  const next = memory.slice(1).filter((_, i) => fits(memory[i]))
  return count(next.map((round) => round.player))
}

function total(counts: Map<Move, number>): number {
  return [...counts.values()].reduce((sum, n) => sum + n, 0)
}

// Häufigste Züge; mehrere, wenn sie gleich oft vorkamen
function mostFrequent(counts: Map<Move, number>): Move[] {
  const max = Math.max(...counts.values())
  return MOVES.filter((move) => counts.get(move) === max)
}

// Sagt deinen nächsten Zug voraus (Markov-Kette erster Ordnung).
// Zuerst zählt, was du nach demselben Zug mit demselben Ausgang gespielt hast.
// Gab es diese Lage zu selten, nur nach demselben Zug, dann über alle Runden.
// Ergibt die Liste der wahrscheinlichsten Züge, leer = noch zu wenig Daten.
export function predictMoves(memory: Memory): Move[] {
  const last = memory.at(-1)
  if (!last) return []
  const levels = [
    countNext(
      memory,
      (prev) => prev.player === last.player && prev.result === last.result
    ),
    countNext(memory, (prev) => prev.player === last.player),
    count(memory.map((round) => round.player)),
  ]
  const counts = levels.find((level) => total(level) >= MIN_SEEN)
  return counts ? mostFrequent(counts) : []
}

// Der Zug, der `move` schlägt
export function counterMove(move: Move): Move {
  return MOVES.find((m) => BEATS[m] === move)!
}

// Legt den Zug des Computers fest, bevor du spielst
export function botMove(
  memory: Memory,
  random: () => number = Math.random
): Move {
  const likely = predictMoves(memory)
  if (likely.length === 0 || random() < RANDOM_SHARE) return randomMove(random)
  const guess = likely[Math.floor(random() * likely.length)]
  return counterMove(guess)
}
