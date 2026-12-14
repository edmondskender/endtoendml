# Stand

Zuletzt aktualisiert: 14.12.2026, abends. Wir sind dem Wochenplan einen Tag voraus.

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

## Als Nächstes (Mi 15.12. laut Plan, jetzt Di)

1. CPU-Latenz des Modells messen (Ziel < 300 ms/Bild)
2. Modell in der MLflow-Registry registrieren, Alias `champion`
   (mAP@0.5 ≥ 0,40 und Latenz < 300 ms)
3. ONNX-Export, Latenz erneut messen
4. Ganz am Ende einmal auf den Testdaten auswerten
5. Danach (Do) FastAPI + Webcam-Seite

## Offen

- Noch nicht committet: `docs/`, `STATUS.md`, Schriftgröße in `scripts/show_predictions.py`
- Aufräumen (nur nach Rückfrage löschen): `models/laptop_abgebrochen.pt`,
  `models/probelauf.pt`; auf dem Server die tmux-Sitzung `mlflow` beenden,
  wenn sie nicht mehr gebraucht wird
- Cloud-Konto: Azure for Students wurde abgelehnt. Bis Sa 19.12. entscheiden:
  Azure Pay-as-you-go (Plan bleibt) oder Google Cloud Run. Beide brauchen eine Karte.
- README (mit HaGRID-Nennung und Link) und `LICENSE` fehlen noch.
  Vor dem Veröffentlichen des Repos ergänzen.
- Idee: Backbone teilweise einfrieren (wie torchvision-Standard), falls nötig
