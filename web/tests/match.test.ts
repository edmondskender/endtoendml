import { describe, expect, test, vi } from "vitest"

import type { Move } from "@/lib/game"
import {
  matchReducer,
  newMatch,
  recognizeHand,
  type Action,
  type Hand,
  type Match,
} from "@/lib/match"
import type { Detection } from "@/lib/predict"

// Der Ablauf schaut nicht in die Bilder hinein, ein leeres Objekt reicht
const frame = () => ({}) as HTMLCanvasElement

function detection(label: string): Detection {
  return { label, score: 0.9, box: [0, 0, 10, 10] }
}

function hand(move: Move): Hand {
  return { move, shot: { frame: frame(), detection: detection("x") } }
}

function run(match: Match, ...actions: Action[]): Match {
  return actions.reduce(matchReducer, match)
}

describe("matchReducer", () => {
  test("zählt den Countdown weiter", () => {
    const match = run(newMatch("rock"), { type: "tick" }, { type: "tick" })

    expect(match.phase).toEqual({ name: "count", step: 2 })
  })

  test("spielt gegen den vorher festgelegten Zug", () => {
    const match = run(newMatch("rock"), { type: "hand", hand: hand("paper") })

    expect(match.phase.name).toBe("reveal")
    expect(match.score).toEqual({ player: 1, computer: 0 })
    expect(match.rounds).toEqual([
      { player: "paper", computer: "rock", result: "player" },
    ])
  })

  test("eine ungültige Runde zählt nicht", () => {
    const invalid = run(newMatch("rock"), { type: "hand", hand: null })
    expect(invalid.phase.name).toBe("invalid")

    const next = run(invalid, { type: "next", computer: "paper" })
    expect(next).toEqual(newMatch("paper"))
  })

  test("endet nach drei Punkten", () => {
    const win: Action[] = [
      { type: "hand", hand: hand("paper") },
      { type: "next", computer: "rock" },
    ]
    const twoWins = run(newMatch("rock"), ...win, ...win)
    expect(twoWins.phase.name).toBe("count")

    const threeWins = run(twoWins, ...win)
    expect(threeWins.phase.name).toBe("over")
    expect(threeWins.score).toEqual({ player: 3, computer: 0 })

    // auch wenn man während des letzten Aufdeckens auf Pause drückt
    const paused = run(twoWins, win[0], { type: "pause" })
    expect(paused.phase.name).toBe("over")
  })

  test("nach der Pause beginnt die Runde neu, der Punktestand bleibt", () => {
    const match = run(
      newMatch("rock"),
      { type: "hand", hand: hand("paper") },
      { type: "next", computer: "rock" },
      { type: "tick" },
      { type: "pause" },
      { type: "next", computer: "scissors" }
    )

    expect(match.phase).toEqual({ name: "count", step: 0 })
    expect(match.score).toEqual({ player: 1, computer: 0 })
  })

  test("eine neue Partie beginnt bei null, das Gedächtnis bleibt", () => {
    const match = run(
      newMatch("rock"),
      { type: "hand", hand: hand("paper") },
      { type: "restart", computer: "paper" }
    )

    expect(match).toEqual(
      newMatch("paper", [{ player: "paper", result: "player" }])
    )
  })

  test("merkt sich jede gespielte Runde, auch Unentschieden", () => {
    const match = run(
      newMatch("rock", [{ player: "scissors", result: "computer" }]),
      { type: "hand", hand: hand("rock") },
      { type: "next", computer: "paper" },
      { type: "hand", hand: null },
      { type: "next", computer: "paper" },
      { type: "hand", hand: hand("rock") }
    )

    expect(match.memory).toEqual([
      { player: "scissors", result: "computer" },
      { player: "rock", result: "draw" },
      { player: "rock", result: "computer" },
    ])
  })

  test("vergessen leert nur das Gedächtnis", () => {
    const match = run(
      newMatch("rock"),
      { type: "hand", hand: hand("paper") },
      { type: "forget" }
    )

    expect(match.memory).toEqual([])
    expect(match.score).toEqual({ player: 1, computer: 0 })
  })
})

describe("recognizeHand", () => {
  const frames = [frame(), frame(), frame()]

  test("hört nach zwei gleichen Bildern auf", async () => {
    const detect = vi.fn(async () => [detection("fist")])

    const result = await recognizeHand(frames, detect)

    expect(result?.move).toBe("rock")
    expect(detect).toHaveBeenCalledTimes(2)
  })

  test("gibt ein Bild zurück, auf dem der Zug zu sehen ist", async () => {
    const detect = vi
      .fn()
      .mockResolvedValueOnce([detection("palm")])
      .mockResolvedValueOnce([detection("peace")])
      .mockResolvedValueOnce([detection("peace")])

    const result = await recognizeHand(frames, detect)

    expect(result?.move).toBe("scissors")
    expect(result?.shot.frame).toBe(frames[1])
    expect(result?.shot.detection.label).toBe("peace")
  })

  test("ohne Mehrheit gibt es kein Ergebnis", async () => {
    expect(await recognizeHand(frames, async () => [])).toBeNull()
  })
})
