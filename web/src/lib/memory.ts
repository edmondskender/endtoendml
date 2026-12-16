// Merkt sich das Gedächtnis des Computers im Browser (localStorage), damit er
// dich auch nach dem Neuladen noch kennt. Nichts davon geht an den Server.
import { MEMORY_SIZE, type Memory } from "@/lib/bot"
import { MOVES } from "@/lib/game"

export const STORAGE_KEY = "schere-stein-papier:gedaechtnis"

const RESULTS: readonly string[] = ["player", "computer", "draw"]
const MOVE_NAMES: readonly string[] = MOVES

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">

// localStorage kann fehlen oder gesperrt sein, z. B. durch Datenschutzeinstellungen
function defaultStore(): Store | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function isRemembered(value: unknown): value is Memory[number] {
  if (typeof value !== "object" || value === null) return false
  const { player, result } = value as Record<string, unknown>
  return MOVE_NAMES.includes(String(player)) && RESULTS.includes(String(result))
}

// Liest das Gedächtnis; kaputte oder fremde Daten zählen als leer
export function loadMemory(store = defaultStore()): Memory {
  try {
    const data: unknown = JSON.parse(store?.getItem(STORAGE_KEY) ?? "[]")
    if (!Array.isArray(data)) return []
    return data.filter(isRemembered).slice(-MEMORY_SIZE)
  } catch {
    return []
  }
}

// Ohne Speicher (gesperrt oder voll) lernt der Computer nur bis zum Neuladen
export function saveMemory(memory: Memory, store = defaultStore()): void {
  try {
    if (memory.length === 0) store?.removeItem(STORAGE_KEY)
    else store?.setItem(STORAGE_KEY, JSON.stringify(memory))
  } catch {
    // nichts zu tun: das Spiel läuft auch ohne Speicher
  }
}
