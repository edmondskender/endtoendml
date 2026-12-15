import { LiveDetection } from "@/components/live-detection"

const linkClass = "underline underline-offset-4"

export function App() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Handgesten-Erkennung</h1>
        <p>
          Zeig eine dieser Gesten in die Kamera: 👍 like, 👎 dislike, ✌️ peace,
          ✋ palm, ✊ fist, 👌 ok
        </p>
      </header>
      <main>
        <LiveDetection />
      </main>
      <footer className="flex flex-col gap-2 text-sm text-muted-foreground">
        <p>
          Datenschutz: Solange die Webcam läuft, werden einzelne Bilder zur
          Erkennung an den Server geschickt. Sie werden dort nicht gespeichert.
        </p>
        <p>
          Trainiert mit einer{" "}
          <a
            className={linkClass}
            href="https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p"
          >
            Stichprobe
          </a>{" "}
          des Datensatzes{" "}
          <a className={linkClass} href="https://github.com/hukenovs/hagrid">
            HaGRID
          </a>{" "}
          (
          <a
            className={linkClass}
            href="https://creativecommons.org/licenses/by-sa/4.0/deed.de"
          >
            CC BY-SA 4.0
          </a>
          ).
        </p>
      </footer>
    </div>
  )
}

export default App
