# Stand

Zuletzt aktualisiert: 14.12.2026

## Erledigt (Mo 14.12.)

- git-Repository, `.gitignore`
- uv-Projekt (Python 3.12, `ruff`, `pytest`, `ipykernel`)
- Docker Engine installiert und mit `hello-world` getestet (Aufruf mit `sudo`)
- `scripts/download_data.py`: Download, Hash-Prüfung, Entpacken nach `data/raw/`
- `src/endtoendml/data.py`: `collect_samples` (10.539 Bilder, 2.412
  `no_gesture`-Hände) und `split_by_user` (7.433 / 1.575 / 1.531, Seed 42)
- `notebooks/explore_data.ipynb` zum Ausprobieren

## Als Nächstes (Di 15.12.)

- ResNet-18 selbst nachbauen, ImageNet-Gewichte laden
- Boxen umrechnen: `[x, y, Breite, Höhe]` (Anteile) → `[x1, y1, x2, y2]` (Pixel)
- Klassen: 0 = Hintergrund, dann 6 Gesten und `no_gesture`
- Trainingsskript mit Faster-R-CNN-Kopf und MLflow
- Hash über die gefilterten Trainingsdaten in MLflow loggen
- Erster Test für `split_by_user` (noch gibt es keine Tests)

## Offen

- Cloud-Konto: Azure for Students wurde abgelehnt. Bis Sa 19.12. entscheiden:
  Azure Pay-as-you-go (Plan bleibt) oder Google Cloud Run. Beide brauchen eine Karte.
- README (mit HaGRID-Nennung und Link) und `LICENSE` fehlen noch.
  Vor dem Veröffentlichen des Repos ergänzen.
