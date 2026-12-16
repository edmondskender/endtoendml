import { describe, expect, test } from "vitest"

import {
  botMove,
  counterMove,
  MEMORY_SIZE,
  predictMoves,
  remember,
  type Memory,
} from "@/lib/bot"
import { MOVES, type Move } from "@/lib/game"

// Zufallszahlen der Reihe nach, damit die Tests nicht vom Zufall abhängen
function sequence(...values: number[]) {
  let i = 0
  return () => values[i++ % values.length]
}

// Fester Startwert: immer dieselben „zufälligen“ Zahlen
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32
    return seed / 2 ** 32
  }
}

function played(...moves: Move[]): Memory {
  return moves.map((player) => ({ player, result: "draw" }))
}

describe("counterMove", () => {
  test("wählt den Zug, der gewinnt", () => {
    expect(counterMove("rock")).toBe("paper")
    expect(counterMove("paper")).toBe("scissors")
    expect(counterMove("scissors")).toBe("rock")
  })
})

describe("remember", () => {
  test("behält nur die letzten Runden", () => {
    let memory: Memory = []
    for (let i = 0; i < MEMORY_SIZE + 5; i++) {
      memory = remember(memory, { player: MOVES[i % 3], result: "draw" })
    }

    expect(memory).toHaveLength(MEMORY_SIZE)
    expect(memory.at(-1)?.player).toBe(MOVES[(MEMORY_SIZE + 4) % 3])
  })
})

describe("predictMoves", () => {
  test("ohne genug Runden gibt es keine Vorhersage", () => {
    expect(predictMoves([])).toEqual([])
    expect(predictMoves(played("rock"))).toEqual([])
  })

  test("erkennt, was du nach einem Zug spielst", () => {
    // nach Stein kommt immer Papier
    const memory = played(
      "rock",
      "paper",
      "rock",
      "paper",
      "rock",
      "paper",
      "rock"
    )

    expect(predictMoves(memory)).toEqual(["paper"])
  })

  test("achtet darauf, ob du die Runde davor gewonnen hast", () => {
    // nach einem Sieg mit Stein bleibst du bei Stein, nach einer Niederlage wechselst du
    const memory: Memory = []
    for (let i = 0; i < 3; i++) {
      memory.push({ player: "rock", result: "player" })
      memory.push({ player: "rock", result: "computer" })
      memory.push({ player: "scissors", result: "draw" })
    }
    memory.push({ player: "rock", result: "player" })

    expect(predictMoves(memory)).toEqual(["rock"])
  })

  test("nimmt bei zu wenig Daten die Häufigkeit über alle Runden", () => {
    expect(predictMoves(played("scissors", "scissors", "paper"))).toEqual([
      "scissors",
    ])
  })

  test("gibt bei Gleichstand alle häufigsten Züge zurück", () => {
    expect(predictMoves(played("rock", "paper", "scissors"))).toEqual(MOVES)
  })
})

describe("botMove", () => {
  const predictable = played("rock", "rock", "rock", "rock")

  test("spielt den Zug, der deine Vorhersage schlägt", () => {
    expect(botMove(predictable, () => 0.5)).toBe("paper")
  })

  test("spielt manchmal trotzdem zufällig", () => {
    // 0.1 liegt unter dem Zufallsanteil, 0.9 ergibt dann Schere
    expect(botMove(predictable, sequence(0.1, 0.9))).toBe("scissors")
  })

  test("spielt zufällig, solange er dich nicht kennt", () => {
    expect(botMove([], () => 0)).toBe("rock")
    expect(botMove([], () => 0.9)).toBe("scissors")
  })

  test("wählt bei Gleichstand zufällig unter den Vorhersagen", () => {
    const tie = played("rock", "paper", "scissors")

    // 0.5 = nicht zufällig spielen, 0.9 = dritte Vorhersage (Schere) → Stein
    expect(botMove(tie, sequence(0.5, 0.9))).toBe("rock")
  })

  test("schlägt einen Spieler, der immer dasselbe macht", () => {
    const random = seeded(1)
    let memory: Memory = []
    let wins = 0
    for (let round = 0; round < 100; round++) {
      const computer = botMove(memory, random)
      if (computer === "paper") wins++
      memory = remember(memory, { player: "rock", result: "draw" })
    }

    // Zufall allein gewinnt ein Drittel; mit Lernen deutlich mehr
    expect(wins).toBeGreaterThan(60)
  })
})
