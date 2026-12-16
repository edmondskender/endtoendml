# Webseite

Schere-Stein-Papier und Live-Erkennung, gebaut mit React, TypeScript, Vite, Tailwind und
shadcn/ui. Die Spielregeln stehen in der [README des Projekts](../README.md).

## Entwickeln

Alle Befehle laufen im Hauptordner des Projekts. Einmalig die Pakete installieren:

```bash
npm --prefix web ci
```

Dann in zwei Terminals die API und die Webseite starten. Ohne `MODEL_PATH` nimmt die API
das Modell `models/detector.onnx`.

```bash
MODEL_PATH=models/champion/model.onnx uv run uvicorn endtoendml.api:app --reload
```

```bash
npm --prefix web run dev
```

Die Seite läuft auf <http://localhost:5173> und übernimmt Änderungen sofort. Anfragen an
`/predict` leitet Vite an die API auf Port 8000 weiter.

| Befehl | Zweck |
|---|---|
| `npm --prefix web test` | Tests der Spiellogik |
| `npm --prefix web run lint` | Codestil prüfen |
| `npm --prefix web run format` | Code formatieren |
| `npm --prefix web run build` | Typen prüfen und nach `web/dist` bauen, von dort liefert FastAPI die Seite aus |

## Aufbau

| Datei | Inhalt |
|---|---|
| `src/lib/game.ts` | Spielregeln: Zug erkennen, Mehrheit, Gewinner, Punkte |
| `src/lib/match.ts` | Ablauf einer Partie vom Countdown bis zum Ende |
| `src/lib/bot.ts` | Zug des Computers: lernt aus deinen bisherigen Zügen |
| `src/lib/memory.ts` | Gedächtnis des Computers im Browser speichern (`localStorage`) |
| `src/lib/predict.ts` | Webcam-Bild verkleinern und an die API schicken |
| `src/hooks/use-camera.ts` | Kamera ein- und ausschalten |
| `src/components/start-screen.tsx` | Startseite |
| `src/components/game.tsx` | Spieloberfläche, oben stehen die Zeiten als Konstanten |
| `src/components/live-detection.tsx` | Live-Erkennung mit Kästen |
| `src/components/ui/` | Komponenten von shadcn/ui |
| `tests/` | Tests für `game.ts`, `match.ts`, `bot.ts` und `memory.ts` |

Eine weitere shadcn-Komponente hinzufügen (im Ordner `web/`):

```bash
npx shadcn@latest add <name>
```
