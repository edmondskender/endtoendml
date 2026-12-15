# Plan: Handgesten-Erkennung – End-to-End-ML-Pipeline

Stand: 13.12.2026 · Deadline MVP: So 20.12.2026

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
| Frontend | HTML-Seite: Webcam-Bild alle ~300 ms an `/predict`, Kästen im Browser zeichnen; Bilder werden nicht gespeichert (Hinweis auf der Seite) |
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
- Schere-Stein-Papier-Spiel (`fist`, `palm`, `peace`)
- Vergleichslauf ohne Vortraining auf dem Uni-Server
- Größere Datenmenge (`hagrid-sample-120k-384p`)
- ~~Automatisches Deployment aus GitHub Actions~~ (erledigt am 15.12.2026)
