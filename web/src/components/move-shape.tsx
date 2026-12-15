import type { Move } from "@/lib/game"

export const MOVE_NAMES: Record<Move, string> = {
  rock: "Stein",
  paper: "Papier",
  scissors: "Schere",
}

// Hintergrund und Schriftfarbe, wenn eine Fläche zu ihrem Material wird
export const MATERIALS: Record<Move, string> = {
  rock: "bg-rock text-white",
  paper: "paper-grid text-foreground",
  scissors: "bg-scissors text-white",
}

const INK = "var(--primary)"

function Rock() {
  return (
    <>
      <path
        fill="#aeb8c2"
        d="M22 124 40 66 92 30 148 44 182 98 170 150 116 174 50 164Z"
      />
      <path fill="#d3dae1" d="M40 66 92 30 148 44 108 82Z" />
      <path fill="#8b97a3" d="M108 82 148 44 182 98 170 150 128 130Z" />
      <path fill="#75818e" d="M50 164 128 130 170 150 116 174Z" />
    </>
  )
}

function Paper() {
  return (
    <g transform="rotate(-7 100 100)" strokeLinejoin="round">
      <path
        fill="#fff"
        stroke={INK}
        strokeWidth="5"
        d="M42 18H132L160 46V182H42Z"
      />
      <path
        stroke="#8fb5e0"
        strokeWidth="3"
        d="M58 72H144M58 94H144M58 116H144M58 138H144M58 160H144"
      />
      <path stroke="var(--scissors)" strokeWidth="3" d="M66 21V180" />
      <path
        fill="var(--paper-line)"
        stroke={INK}
        strokeWidth="5"
        d="M132 18V46H160Z"
      />
    </g>
  )
}

function ScissorHalf({ blade }: { blade: string }) {
  return (
    <g transform="rotate(20 100 116)">
      <path fill={blade} d="M90 122 98 8Q114 60 111 122Z" />
      <path fill={INK} d="M90 112H111L108 142H92Z" />
      <ellipse
        cx="97"
        cy="163"
        rx="18"
        ry="24"
        fill="none"
        stroke={INK}
        strokeWidth="12"
      />
    </g>
  )
}

function Scissors() {
  return (
    <>
      <ScissorHalf blade="#f3f6fa" />
      <g transform="matrix(-1 0 0 1 200 0)">
        <ScissorHalf blade="#cdd6e0" />
      </g>
      <circle cx="100" cy="116" r="6" fill="#f3f6fa" />
    </>
  )
}

const SHAPES = { rock: Rock, paper: Paper, scissors: Scissors }

export function MoveShape({
  move,
  className,
}: {
  move: Move
  className?: string
}) {
  const Shape = SHAPES[move]
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={className}>
      <Shape />
    </svg>
  )
}
