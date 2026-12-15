import { describe, expect, test } from "vitest"

import {
  addPoint,
  majorityMove,
  matchWinner,
  playRound,
  randomMove,
  readMove,
} from "@/lib/game"
import type { Detection } from "@/lib/predict"

function detection(label: string, score = 0.9): Detection {
  return { label, score, box: [0, 0, 10, 10] }
}

describe("playRound", () => {
  // alle neun Kombinationen
  test.each([
    ["rock", "rock", "draw"],
    ["rock", "paper", "computer"],
    ["rock", "scissors", "player"],
    ["paper", "rock", "player"],
    ["paper", "paper", "draw"],
    ["paper", "scissors", "computer"],
    ["scissors", "rock", "computer"],
    ["scissors", "paper", "player"],
    ["scissors", "scissors", "draw"],
  ] as const)("%s gegen %s: %s", (player, computer, result) => {
    expect(playRound(player, computer)).toBe(result)
  })
})

describe("readMove", () => {
  test.each([
    ["fist", "rock"],
    ["palm", "paper"],
    ["peace", "scissors"],
  ])("%s ist %s", (label, move) => {
    expect(readMove([detection(label)])).toBe(move)
  })

  test("ohne Hand gibt es keinen Zug", () => {
    expect(readMove([])).toBeNull()
  })

  test("andere Gesten sind kein Zug", () => {
    expect(readMove([detection("like")])).toBeNull()
  })

  test("bei mehreren Funden zählt der sicherste", () => {
    const fist = detection("fist", 0.6)
    const palm = detection("palm", 0.95)

    expect(readMove([fist, palm])).toBe("paper")
    expect(readMove([palm, fist])).toBe("paper")
    // die andere Geste ist sicherer, also kein gültiger Zug
    expect(readMove([fist, detection("ok", 0.95)])).toBeNull()
  })
})

describe("majorityMove", () => {
  test("zwei von drei Bildern reichen", () => {
    expect(majorityMove(["rock", "paper", "rock"])).toBe("rock")
    expect(majorityMove([null, "scissors", "scissors"])).toBe("scissors")
  })

  test("ohne Mehrheit ist die Runde ungültig", () => {
    expect(majorityMove(["rock", "paper", "scissors"])).toBeNull()
    expect(majorityMove(["rock", null, null])).toBeNull()
    expect(majorityMove(["rock", "paper"])).toBeNull()
    expect(majorityMove([])).toBeNull()
  })
})

describe("randomMove", () => {
  test("jeder Zug bekommt ein Drittel", () => {
    expect(randomMove(() => 0)).toBe("rock")
    expect(randomMove(() => 0.34)).toBe("paper")
    expect(randomMove(() => 0.67)).toBe("scissors")
    expect(randomMove(() => 0.999)).toBe("scissors")
  })
})

describe("Punktestand", () => {
  test("nur der Gewinner bekommt einen Punkt", () => {
    const score = { player: 1, computer: 1 }

    expect(addPoint(score, "player")).toEqual({ player: 2, computer: 1 })
    expect(addPoint(score, "computer")).toEqual({ player: 1, computer: 2 })
    expect(addPoint(score, "draw")).toEqual(score)
  })

  test("wer zuerst drei Punkte hat, gewinnt", () => {
    expect(matchWinner({ player: 2, computer: 2 })).toBeNull()
    expect(matchWinner({ player: 3, computer: 2 })).toBe("player")
    expect(matchWinner({ player: 0, computer: 3 })).toBe("computer")
  })
})
