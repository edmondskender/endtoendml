import { Credits } from "@/components/credits"
import { LiveDetection } from "@/components/live-detection"
import { Button } from "@/components/ui/button"

export function LiveScreen({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-col items-start gap-2">
        <Button
          size="xl"
          variant="quiet"
          className="-ml-2 px-2"
          onClick={onBack}
        >
          Zurück zum Spiel
        </Button>
        <h1 className="font-heading text-3xl leading-tight">Live-Erkennung</h1>
        <p className="text-lg">
          So sieht das Modell deine Hand. Es kennt sechs Gesten: 👍 like, 👎
          dislike, ✌️ peace, ✋ palm, ✊ fist, 👌 ok
        </p>
      </header>
      <main>
        <LiveDetection />
      </main>
      <footer className="flex flex-col gap-2">
        <p className="text-sm">
          Solange die Webcam läuft, werden einzelne Bilder zur Erkennung an den
          Server geschickt. Sie werden dort nicht gespeichert.
        </p>
        <Credits />
      </footer>
    </div>
  )
}
