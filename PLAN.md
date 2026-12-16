# Plan: Handgesten-Erkennung – End-to-End-ML-Pipeline

Stand: 16.12.2026 · Deadline MVP: So 20.12.2026 (fertig seit 15.12.)

## Ziel

Portfolio-Projekt mit öffentlicher Live-Demo: Besucher schalten ihre Webcam ein,
das Modell erkennt Handgesten live (Kästen + Gestenname). Gezeigt wird die
komplette Pipeline: Daten → Training mit Experiment-Tracking → Model Registry →
API → Docker → CI/CD → Cloud.

Referenz-Zielbild: `End-to-End ML-Pipeline.pdf`.

## Entscheidungen

| Bereich | Entscheidung |
|---|---|
| Aufgabe | Objekterkennung (Bounding Boxes) |
| Datensatz | HaGRID-Stichprobe `cj-mills/hagrid-sample-30k-384p` (Hugging Face, ~1 GB, 384 px) |
| Klassen | `like`, `dislike`, `peace`, `palm`, `fist`, `ok` + `no_gesture` |
| Datenversionierung | Download-Skript + Fingerabdruck (Hash) der Daten; Hash wird in MLflow geloggt, Training bricht bei Abweichung ab. Kein DVC. |
| Modell | Selbst geschriebenes ResNet-18 als Backbone, ImageNet-Gewichte geladen, Faster-R-CNN-Kopf aus `torchvision`, Eingabe ~384 px |
| Rückfallebene | `fasterrcnn_mobilenet_v3_large_320_fpn` mit ImageNet-Backbone |
| Kein Schummeln | Kein auf COCO/HaGRID vortrainierter Detektor |
| Training | Lokal auf RTX 3080 Ti (16 GB); Uni-GPU-Server nur bei Zeitdruck oder für Lauf „von null“ |
| Tracking | MLflow lokal, SQLite-Backend |
| Registry | Alias `champion`, wenn mAP@0.5 ≥ 0,40 **und** CPU-Latenz < 300 ms/Bild (Schwelle nach erstem Lauf prüfen) |
| Inferenz | ONNX-Export für schnelle CPU-Inferenz |
| API | FastAPI, `POST /predict` |
| Frontend | MVP: HTML-Seite, Webcam-Bild alle ~300 ms an `/predict`, Kästen im Browser zeichnen. Ausbau: React, siehe „Ausbau: Schere-Stein-Papier“. Bilder werden nicht gespeichert (Hinweis auf der Seite) |
| Container | Docker-Image mit `champion`-Modell |
| CI/CD | GitHub Actions: Tests + Image-Build bei jedem Push; Auto-Deploy als Ausbau |
| Cloud | Google Cloud Run, Region `europe-west1` (Belgien). Geändert am 15.12.2026, weil Azure for Students abgelehnt wurde |
| Werkzeuge | `uv`, `ruff`, `pytest` |
| Lizenzen | Code: MIT · Modellgewichte: CC BY-SA 4.0 · HaGRID in README und auf der Webseite nennen (Lizenz: CC-BY-SA-4.0-Variante) |

## Wochenplan (MVP)

| Tag | Teilproblem | Fertig, wenn … |
|---|---|---|
| Mo 14.12. | Setup: git, uv, Docker Engine, Azure for Students; Datenskript | Daten liegen gefiltert vor, Hash-Prüfung läuft |
| Di 15.12. | ResNet-18 nachbauen, Trainingsskript mit MLflow | Erster Lauf in MLflow sichtbar |
| Mi 16.12. | Evaluation, Registry, ONNX-Export, Latenz messen | Modell mit Alias `champion` in der Registry |
| Do 17.12. | FastAPI + Webcam-Oberfläche | Live-Erkennung läuft lokal im Browser |
| Fr 18.12. | Dockerfile + GitHub Actions | Image baut lokal und in CI, Tests grün |
| Sa 19.12. | Deployment auf Google Cloud Run | Öffentliche HTTPS-URL funktioniert |
| So 20.12. | README mit Architekturbild, Puffer | Repo ist vorzeigbar |

## Nach dem MVP

- Monitoring (Latenz, Fehler, Logs)
- Drift-Erkennung (z. B. Helligkeit der Bilder, Konfidenzen)
- Retraining-Schleife
- WebSocket statt HTTP-Polling
- ~~Schere-Stein-Papier-Spiel (`fist`, `palm`, `peace`)~~ (erledigt am 16.12.2026, siehe unten)
- Vergleichslauf ohne Vortraining auf dem Uni-Server
- Größere Datenmenge (`hagrid-sample-120k-384p`)
- ~~Automatisches Deployment aus GitHub Actions~~ (erledigt am 15.12.2026)

## Ausbau: Schere-Stein-Papier (ab 16.12.2026)

Besucher spielen per Webcam gegen den Computer. Modell und `/predict` bleiben
unverändert. Die Live-Erkennung mit Kästen bleibt als zweite Ansicht.

| Bereich | Entscheidung |
|---|---|
| Gesten | Stein = `fist`, Papier = `palm`, Schere = `peace` |
| Spielende | Wer zuerst 3 Punkte hat |
| Ablauf | Countdown „Schnick, Schnack, Schnuck“, danach etwa 3 Bilder an `/predict`, die Mehrheit zählt |
| Ungültig | Keine, unklare oder andere Geste: Runde wird wiederholt |
| Fairness | Der Computer legt seinen Zug vor dem Countdown fest. Seit 16.12.2026 lernt er dabei aus deinen bisherigen Zügen (siehe „Lernender Computer“) |
| Datenschutz | Im Spiel gehen nur nach dem Countdown Bilder an den Server |
| Technik | React, TypeScript, Vite, Tailwind, shadcn/ui in `web/` |
| Design | Geteilter Bildschirm, jede Hälfte nimmt beim Aufdecken das Material ihrer Geste an |
| Auslieferung | Docker baut das Frontend, FastAPI liefert es aus |

| Schritt | Teilproblem | Fertig, wenn … |
|---|---|---|
| 1 | Plan und Branch | Plan liegt auf dem Branch `schere-stein-papier` |
| 2 | Grundgerüst in `web/` | Leere React-Seite mit einem shadcn-Button läuft lokal |
| 3 | Live-Erkennung in React | Läuft genauso wie die alte HTML-Seite |
| 4 | Spiellogik | Gewinner, Mehrheit und Punkte sind getestet |
| 5 | Spieloberfläche | Eine ganze Partie ist spielbar, auch am Handy |
| 6 | Auslieferung | Image und CI bauen das Frontend mit, Tests grün |
| 7 | Abschluss | Webcam-Test, README, Merge auf `main`, Demo ist live |

## Ausbau: Lernender Computer (16.12.2026)

Statt rein zufällig sagt der Computer deinen nächsten Zug voraus und spielt dagegen.

| Bereich | Entscheidung |
|---|---|
| Vorhersage | Markov-Kette erster Ordnung. 1. Was hast du nach demselben Zug mit demselben Ausgang gespielt? 2. Zu wenig Beispiele (unter 2): was nach demselben Zug, egal wie die Runde ausging? 3. Immer noch zu wenig: dein häufigster Zug |
| Zufall | In 20 % der Runden zufällig, ohne Daten immer zufällig |
| Fairness | Zug steht weiter vor dem Countdown fest, nur vergangene Runden zählen |
| Gedächtnis | Letzte 200 Runden, über Partien hinweg, im Browser (`localStorage`), löschbar |
| Spielende | Bleibt bei 3 Punkten; gelernt wird über mehrere Partien statt durch längere Partien |
