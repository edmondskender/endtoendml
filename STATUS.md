# Stand

Zuletzt aktualisiert: Mi 16.12.2026. Das MVP und der Ausbau Schere-Stein-Papier sind
fertig, auf `main` und online.

## Als Nächstes

Nächsten Ausbau aussuchen: Ideen stehen in `PLAN.md` unter „Nach dem MVP“.
Vor dem 16.03.2027 entscheiden, ob das Google-Cloud-Konto auf ein bezahltes umgestellt wird, sonst geht die Demo offline.

Notizen zum Uni-Server liegen nur lokal in `SERVER.local.md`.

## Lernender Computer (Mi 16.12.)

Gemergt mit Pull Request 3. Plan in `PLAN.md` unter „Ausbau: Lernender Computer“.

- `web/src/lib/bot.ts`: Vorhersage per Markov-Kette, 20 % Zufall
- `web/src/lib/memory.ts`: letzte 200 Runden in `localStorage`, Fehler werden abgefangen
- Oberfläche: „Spielt noch zufällig“ / „Lernt aus deinen letzten N Zügen“ beim Countdown,
  am Ende „Der Computer kennt N Züge von dir. Vergessen“
- Geprüft: 50 Vitest-Tests, Lint, Typen. Im Browser mit Fake-Kamera und vorgetäuschtem
  `/predict` ganze Partien gespielt (Laptop und 375×667), Neuladen und Vergessen getestet.
- Simulation (3000 Durchläufe, Anteil gewonnener Runden des Computers nach 20 Runden):
  gegen Zufall 34 %, gegen „immer Stein“ 81 %, gegen „Sieg bleiben, Niederlage wechseln“
  41 %, nach 50 Runden 62 %.
- Startseite (gemergt mit Pull Request 4): zeigt, wie viele Züge
  der Computer kennt, mit „Vergessen“. Der Datenschutz-Absatz sagt, dass sich nur der
  Browser die Züge merkt. Im Browser mit Fake-Kamera geprüft (1280×800 und 375×667).
- Mit echter Webcam gespielt (16.12.): alle drei Gesten erkannt. Daraus `docs/demo.gif`
  für README, GitHub-Profil und Portfolio.
- Vorschaubild beim Teilen des Demo-Links: `web/public/og.png`, Angaben in `web/index.html`.
  Ändert sich die Adresse der Demo, dort mit ändern.
- README und Architekturbild (`docs/pipeline.html`, `docs/pipeline.png`) sind auf Englisch,
  passend zu GitHub-Profil und Portfolio. Demo und übrige Doku bleiben deutsch.

## Schere-Stein-Papier (Mi 16.12.)

Alle 7 Schritte aus `PLAN.md` sind fertig, gemergt mit Pull Request 1.

- `web/`: React-Seite mit Spiel und Live-Erkennung, Aufbau und Befehle in `web/README.md`.
  Die alte HTML-Seite ist gelöscht und liegt nur noch in der Git-Historie.
- `docs/entwurf-spiel.html`: freigegebener Design-Entwurf
- `api.py` liefert die Seite aus `web/dist` aus. Ohne `npm --prefix web run build` startet
  die API trotzdem, aber die Adresse `/` gibt einen Fehler.
- `Dockerfile`: eigene Node-Stufe baut die Webseite. Die Node-Version (26) steht dort
  und in `ci.yml`, beide zusammen ändern.
- `ci.yml`: neuer Job `web` (Codestil und Tests), läuft gleichzeitig mit `tests`
- `dependabot.yml`: beobachtet auch die npm-Pakete
- Geprüft: 29 Vitest- und 16 pytest-Tests, Image lokal gebaut, Spiel läuft im Container

Noch offen:

- Auf einem echten Handy testen, bisher nur simulierte Größen
- Zeit nach „Schnuck“ (`HAND_MS` in `web/src/components/game.tsx`, 400 ms): Im Container
  am Laptop reichten in allen 7 protokollierten Runden die ersten zwei Bilder. Am Handy
  noch prüfen.
- Kaltstart auf Cloud Run: Ein Aufruf nach einer Pause dauerte 8 s (einmal gemessen,
  alte Version). Der Browser wartet höchstens 20 s auf eine Erkennung.
- Einmal ging das Spiel im Test von selbst in die Pause, vermutlich war der Tab verdeckt.

## Cloud (Google Cloud Run, seit 15.12.)

- **Demo: https://gesten-demo-38074801191.europe-west1.run.app**
- Webcam-Test am 15.12.: alle sechs Gesten werden gut erkannt
- Projekt `gesten-demo`, Region `europe-west1`, Dienst `gesten-demo`, 2 vCPU, 2 GiB,
  höchstens 4 Anfragen je Instanz und 2 Instanzen
- Antwortzeit vom Laptop aus (30 Anfragen, leeres Testbild, inkl. Netzwerk):
  Median 277 ms, 90 % unter 341 ms. Kaltstart: siehe oben.
- Frei pro Monat: 180.000 vCPU-Sekunden, 360.000 GiB-Sekunden, 2 Mio. Anfragen.
  Mit 2 vCPU und 2 GiB sind das 25 Stunden Rechenzeit, danach ca. 0,19 $/Stunde.
- Obergrenze `gesten-demo-budget`: 5 €/Monat, nur für Cloud Run, pausiert die Demo
  (verzögert, ohne Abzug von Guthaben)
- Testphase: 300 $ bis 16.03.2027. Ohne Upgrade wird danach alles gestoppt.
- **Deployment läuft automatisch:** Jeder Push auf `main` geht nach bestandenen Tests
  online (`ci.yml`). Das Image heißt wie der Commit.
- Vier Jobs: `tests`, `web`, `image`, `deploy`. Nur `deploy` darf sich bei Google anmelden.
  Das geprüfte Image kommt als Artefakt dorthin (wird nach einem Tag gelöscht).
- Anmeldung ohne Passwort: Dienstkonto `github-deploy`, Pool `github`, Anbieter
  `endtoendml`. Erlaubt sind nur die Repo-Nummer 1498412597 und `main`. Wird das Repo
  neu angelegt, muss die Nummer bei Google angepasst werden.
- Zurück zur vorigen Version: `gcloud run revisions list --service=gesten-demo --region=europe-west1`,
  dann `gcloud run services update-traffic gesten-demo --region=europe-west1 --to-revisions=<Name>=100`.
  Danach bekommen neue Versionen erst wieder Besucher mit `--to-latest` statt `--to-revisions`.
- Alte Images: Regel in `deploy/aufraeumen.json`, behält die neuesten 9 Einträge
  (3 je Version, also 3 Versionen)

## Erledigt (Di 15.12.)

- `rpn_post_nms_top_n_test=100` statt 1000 in `build_detector`: viel schneller,
  kein messbarer mAP-Verlust, kein neues Training nötig
- `scripts/measure_latency.py`: CPU-Latenz für `.onnx` und `.pt`
- `scripts/export_onnx.py`: Export nach `models/detector.onnx` mit Vergleich gegen
  PyTorch. Nutzt `dynamo=False`, der neue Exporter scheitert an Faster R-CNN.
- `scripts/register_model.py`: misst, trägt das Modell in die Registry ein und
  vergibt `champion` nur bei mAP@0.5 ≥ 0,40 und Latenz < 300 ms (2 Threads).
  Die Messwerte liegen im Experiment `modell-freigabe`.
- `scripts/evaluate_test.py`: einmalige Auswertung auf den Testdaten, ein zweiter
  Lauf für dieselbe Version bricht ab. `--split val` = Probelauf.
- `scripts/fetch_champion.py`: legt `champion` nach `models/champion/model.onnx`
- `scripts/upload_model.py`: lädt Modell und Beschreibungsseite
  (`docs/model_card.md`) zu Hugging Face hoch, ohne `--upload` nur Vorschau
- `src/endtoendml/detector.py`: Erkennung ohne PyTorch, lässt Funde unter 0,5
  und `no_gesture` weg
- `src/endtoendml/api.py`: `POST /predict`, `GET /health`, Webseite unter `/`.
  Uploads über 1 MB werden abgelehnt, damit nichts auf der Festplatte landet.
- `web/index.html`: Webcam-Seite (am 16.12. durch die React-Seite ersetzt)
- Pakete getrennt: `dependencies` = API, Gruppen `dev` und `train`.
  Trainingspakete mit `uv add --group train <paket>` hinzufügen.
- `Dockerfile`, `.dockerignore`: Image `gesten-api` (748 MB), läuft lokal mit Webcam
- `.github/workflows/ci.yml`: Tests, danach Image bauen und Container prüfen

## Sicherheitsprüfung (Di 15.12.)

Ganzes Repo durchgesehen, keine kritische Lücke gefunden. Umgesetzt:

- Actions in `ci.yml` auf feste Commit-Hashes gesetzt, Deployment in eigenem Job
- `api.py` lehnt Bilder mit einem Seitenverhältnis über 1:10 mit Fehler 400 ab.
  Vorher brach das Modell bei extrem schmalen Bildern ab (Fehler 500).
- `.github/dependabot.yml`: einmal im Monat Updates für Actions und Python-Pakete als
  Pull Request. Die CI testet keine Trainingspakete, nach deren Updates einen
  Probelauf machen: `uv run python scripts/train.py --limit 50 --epochs 1`
- `src/endtoendml/rate_limit.py`: höchstens 50 Bilder in 10 Sekunden je IP-Adresse,
  danach Fehler 429. Jede Instanz zählt für sich und nur im Arbeitsspeicher. An
  der Live-Demo geprüft: von 200 schnellen Anfragen wurden 148 gebremst.

Bekannte Lücken in den Paketen melden die Dependabot-Warnungen (seit 15.12. aktiv).
Nicht geprüft: HTML-Dateien in `docs/` und die Rechte in Google Cloud.

## Champion-Modell

- Registry: `gesten-detektor` Version 1, Alias `champion`, aus Run `kigs-gpu2`
- Öffentlich: https://huggingface.co/edmondskender/gesten-detektor, Tag `v1`
- **Testdaten: mAP@0.5 = 0,933, mAP = 0,651** (Validierung: 0,932 / 0,645).
  Pro Klasse (AP@0.5): `ok` 0,981, `peace` 0,973, `palm` 0,967, `fist` 0,967,
  `dislike` 0,946, `like` 0,931, `no_gesture` 0,763
- Validierung im Training: 0,936. Der Unterschied kommt von der Batch-Größe
  (16 statt 1), Einzelbilder entsprechen der Webcam.
- Latenz (ONNX, i5-12500H): ca. 185 / 97 / 53 ms bei 1 / 2 / 4 Threads
- Das Modell wird wegen des Testergebnisses nicht mehr geändert.

## Befehle

- API lokal: `uv run uvicorn endtoendml.api:app --reload`
- Webseite beim Entwickeln: `npm --prefix web run dev`, dann `http://localhost:5173`
- Image: `sudo docker build -t gesten-api .`, dann
  `sudo docker run --rm -it -p 127.0.0.1:8000:8000 gesten-api`
- Im Browser `http://127.0.0.1:8000` öffnen, nicht `0.0.0.0`: Dort sperrt der
  Browser die Kamera.
- MLflow: `uv run mlflow ui --backend-store-uri sqlite:///mlflow.db`

## Neues Modell freigeben

1. `export_onnx.py`, `register_model.py`, `evaluate_test.py` (`register_model.py`
   mit `--train-run <Name>`)
2. `upload_model.py --upload`
3. In `ci.yml` Version in `MODEL_URL` und `MODEL_SHA256` anpassen
4. Pushen, dann geht die neue Version automatisch online

## Erledigt (Mo 14.12.)

- git-Repository, `.gitignore`
- uv-Projekt (Python 3.12, `ruff`, `pytest`, `ipykernel`, `torch`, `torchvision`,
  `mlflow`, `torchmetrics`, `pycocotools`)
- Docker Engine installiert und mit `hello-world` getestet (Aufruf mit `sudo`)
- `scripts/download_data.py`: Download, Hash-Prüfung, Entpacken nach
  `data/raw/hagrid-sample-30k-384p/`
- `src/endtoendml/data.py`: `collect_samples` (10.539 Bilder), `split_by_user`
  (7.433 / 1.575 / 1.531, Seed 42), `to_pixel_boxes`, `fingerprint`
- `src/endtoendml/model.py`: eigenes `BasicBlock` + `ResNet18` (Namen wie
  torchvision, geprüft), `load_imagenet_weights`, `build_detector`
  (Faster R-CNN, 1 Merkmalskarte, Anker 24/48/96/160 px × 1,0/1,5/2,0, `min_size=384`)
- `src/endtoendml/dataset.py`: `GestureDataset`, `CLASSES` (0 = Hintergrund, 7 = `no_gesture`)
- `scripts/train.py`: Training mit SGD, Warmup, Lernrate ab 2/3 der Schritte ÷10,
  Validierung je Epoche (`val_loss`, `val_map`, `val_map_50`), speichert die
  beste Epoche, MLflow (SQLite), bricht bei geändertem Daten-Hash ab.
  `--limit N` = Probelauf (eigenes Experiment `probelauf`, `models/probelauf.pt`)
- `scripts/show_predictions.py`: 12 Validierungsbilder mit Wahrheit (grün) und
  Vorhersage (orange) → `data/predictions.png`
- `tests/test_data.py`: 2 Tests (`to_pixel_boxes`, `fingerprint`)
- `docs/architektur.html`: Architektur visuell erklärt (für die README gedacht)

## Erster echter Trainingslauf

- Auf dem KI-GPU-Server der OTH (GPU 2, RTX 6000 Ada), 15 Epochen, ~2 min/Epoche
  (Laptop: ~4 min/Epoche ohne Validierung)
- Beste Epoche 14: **mAP@0.5 = 0,936**, mAP = 0,651, `val_loss` 0,037. Kein Overfitting.
- Beispielbilder: fast alles richtig; eine sehr kleine, weit entfernte Hand wurde übersehen.
- Modell: `models/detector.pt` (sha256 `0d25ce1c…`)
- Lokales MLflow: Experiment `gesten-detektor`, Run `kigs-gpu2`
  (per Skript vom Server übertragen, Modell als Artefakt). Der Run
  `capable-auk-759` dort ist der abgebrochene Laptop-Lauf.

## Offen

- Sehr kleine, weit entfernte Hände: werden teils übersehen, einmal kamen zwei
  Kästen übereinander
- Auf dem Server läuft nichts mehr von uns (MLflow und Tunnel beendet), VPN getrennt.
- Idee: Backbone teilweise einfrieren (wie torchvision-Standard), falls nötig
