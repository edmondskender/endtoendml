# Handgesten-Erkennung per Webcam

[![CI/CD](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml/badge.svg)](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml)

Eine komplette ML-Pipeline von den Trainingsdaten bis zur öffentlichen Demo: Das
Modell findet Hände im Webcam-Bild und erkennt sechs Gesten live im Browser:
👍 `like`, 👎 `dislike`, ✌️ `peace`, ✋ `palm`, ✊ `fist` und 👌 `ok`.

**[Live-Demo öffnen](https://gesten-demo-38074801191.europe-west1.run.app)** ·
[Modell auf Hugging Face](https://huggingface.co/edmondskender/gesten-detektor)

Nach einer Pause kann der erste Aufruf etwas länger dauern, weil der Server erst
startet. Webcam-Bilder werden nur zur Erkennung an den Server geschickt und dort
nicht gespeichert.

## Architektur

![Aus Gestenbildern entsteht ein geprüftes Modell, das in einem Docker-Image auf Google Cloud Run läuft und Webcam-Bilder aus dem Browser auswertet](docs/pipeline.png)

| Schritt | Umsetzung |
|---|---|
| Daten | Download-Skript mit Prüfsumme. Das Training bricht ab, wenn sich die Daten geändert haben. |
| Training | PyTorch, jeder Lauf mit Parametern, Metriken und Daten-Fingerabdruck in MLflow |
| Freigabe | Ein Modell wird in der MLflow-Registry nur `champion`, wenn mAP@0.5 ≥ 0,40 und die CPU-Latenz unter 300 ms liegt. |
| Auslieferung | Das freigegebene Modell liegt auf Hugging Face. Es kommt mit FastAPI in ein Docker-Image, ohne PyTorch. |
| CI/CD | GitHub Actions prüft bei jedem Push Codestil und Tests, baut das Image und schickt ein Testbild durch den Container. Nur wenn alles besteht, geht bei einem Push auf `main` genau dieses Image online. |
| Betrieb | Google Cloud Run. GitHub meldet sich dort mit kurzlebigen Ausweisen an (Workload Identity Federation), ein gespeichertes Passwort gibt es nicht. |

## Modell

Faster R-CNN mit einem selbst geschriebenen ResNet-18 als Backbone. Nur das Backbone
startet mit ImageNet-Gewichten. Der Detektor selbst ist nicht vortrainiert, sondern
lernt allein aus den Gestenbildern.

Gemessen auf 1.531 Testbildern von Personen, die im Training nicht vorkamen:

| Messwert | Ergebnis |
|---|---|
| mAP@0.5 | **0,933** |
| mAP@0.5:0.95 | 0,651 |
| Zeit pro Bild (ONNX, i5-12500H, 2 Threads) | ca. 97 ms |
| Antwortzeit der Live-Demo samt Internetweg (Median, leeres Testbild) | ca. 280 ms |

| `ok` | `peace` | `palm` | `fist` | `dislike` | `like` | `no_gesture` |
|---|---|---|---|---|---|---|
| 0,981 | 0,973 | 0,967 | 0,967 | 0,946 | 0,931 | 0,763 |

Die zweite Tabelle zeigt die AP@0.5 pro Klasse. `no_gesture` steht für Hände ohne eine
der sechs Gesten, die Demo blendet sie aus.

**Grenzen:** Sehr kleine, weit entfernte Hände werden teils übersehen. Die Testbilder
stammen aus demselben Datensatz wie die Trainingsbilder, mit anderen Kameras oder
anderem Licht kann die Erkennung schlechter sein.

## Lokal starten

Voraussetzung ist [uv](https://docs.astral.sh/uv/). Zuerst das fertige Modell laden:

```bash
mkdir -p models/champion
curl -L -o models/champion/model.onnx https://huggingface.co/edmondskender/gesten-detektor/resolve/v1/model.onnx
```

Dann die API mit Webseite starten:

```bash
MODEL_PATH=models/champion/model.onnx uv run --no-default-groups uvicorn endtoendml.api:app
```

Oder mit Docker:

```bash
docker build -t gesten-api .
docker run --rm -p 127.0.0.1:8000:8000 gesten-api
```

Danach <http://127.0.0.1:8000> öffnen. Die API lässt sich auch direkt ansprechen:

```bash
curl -F file=@hand.jpg http://127.0.0.1:8000/predict
```

## Selbst trainieren

Dafür ist eine NVIDIA-GPU empfehlenswert. Der Datensatz ist etwa 1 GB groß.

```bash
uv sync
uv run python scripts/download_data.py
uv run python scripts/train.py
uv run python scripts/export_onnx.py
uv run python scripts/register_model.py --train-run <Name des MLflow-Laufs>
uv run python scripts/evaluate_test.py
uv run python scripts/fetch_champion.py
```

Die Läufe zeigt `uv run mlflow ui --backend-store-uri sqlite:///mlflow.db`.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/endtoendml/` | Daten, Modell, Erkennung und API |
| `scripts/` | Download, Training, Export, Freigabe und Auswertung |
| `web/` | Webcam-Seite |
| `tests/` | automatische Tests |
| `docs/` | Architekturbild, Erklärung des Modells (`architektur.html`) und Vorlage der Modellbeschreibung |

Tests und Codestil prüfen:

```bash
uv run pytest
uv run ruff check .
```

## Daten und Lizenzen

Trainiert wurde mit Bildern aus
[hagrid-sample-30k-384p](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p),
einer verkleinerten Stichprobe von [HaGRID](https://github.com/hukenovs/hagrid)
(Alexander Kapitanov, Andrey Makhlyarchuk, Karina Kvanchiani). HaGRID steht unter einer
[Variante der CC BY-SA 4.0](https://github.com/hukenovs/hagrid/blob/master/license/en_us.pdf).

- Code: [MIT](LICENSE)
- Modellgewichte: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de)
