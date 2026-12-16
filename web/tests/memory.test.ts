import { describe, expect, test } from "vitest"

import { MEMORY_SIZE, type Memory } from "@/lib/bot"
import { loadMemory, saveMemory, STORAGE_KEY } from "@/lib/memory"

// Ersatz für localStorage, damit die Tests ohne Browser laufen
function fakeStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const memory: Memory = [
  { player: "rock", result: "player" },
  { player: "paper", result: "draw" },
]

describe("Gedächtnis im Browser", () => {
  test("speichert und lädt die Runden", () => {
    const store = fakeStore()
    saveMemory(memory, store)

    expect(loadMemory(store)).toEqual(memory)
  })

  test("ohne gespeicherte Daten ist das Gedächtnis leer", () => {
    expect(loadMemory(fakeStore())).toEqual([])
    expect(loadMemory(null)).toEqual([])
  })

  test("kaputte oder fremde Daten zählen als leer", () => {
    expect(loadMemory(fakeStore({ [STORAGE_KEY]: "{kaputt" }))).toEqual([])
    expect(loadMemory(fakeStore({ [STORAGE_KEY]: '{"a":1}' }))).toEqual([])
  })

  test("ungültige Einträge werden übersprungen", () => {
    const data = [
      { player: "rock", result: "player" },
      { player: "lizard", result: "player" },
      { player: "paper" },
      null,
    ]
    const store = fakeStore({ [STORAGE_KEY]: JSON.stringify(data) })

    expect(loadMemory(store)).toEqual([{ player: "rock", result: "player" }])
  })

  test("lädt höchstens die letzten Runden", () => {
    const many = Array.from({ length: MEMORY_SIZE + 10 }, () => memory[0])
    const store = fakeStore({ [STORAGE_KEY]: JSON.stringify(many) })

    expect(loadMemory(store)).toHaveLength(MEMORY_SIZE)
  })

  test("vergessen löscht den Eintrag", () => {
    const store = fakeStore()
    saveMemory(memory, store)
    saveMemory([], store)

    expect(store.data.has(STORAGE_KEY)).toBe(false)
  })

  test("ein voller oder gesperrter Speicher stört das Spiel nicht", () => {
    const store = {
      ...fakeStore(),
      setItem: () => {
        throw new DOMException("voll", "QuotaExceededError")
      },
    }

    expect(() => saveMemory(memory, store)).not.toThrow()
  })
})
