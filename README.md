# Schere, Stein, Papier per Webcam

[![CI/CD](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml/badge.svg)](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml)

Spiel mit deiner Hand gegen den Computer. Dahinter steckt eine komplette ML-Pipeline von
den Trainingsdaten bis zur öffentlichen Demo: Ein selbst trainiertes Modell findet Hände
im Webcam-Bild und erkennt sechs Gesten: 👍 `like`, 👎 `dislike`, ✌️ `peace`, ✋ `palm`,
✊ `fist` und 👌 `ok`.

**[Live-Demo öffnen](https://gesten-demo-38074801191.europe-west1.run.app)** ·
[Modell auf Hugging Face](https://huggingface.co/edmondskender/gesten-detektor)

<p align="center">
  <a href="https://gesten-demo-38074801191.europe-west1.run.app"><img src="docs/demo.gif" alt="Eine Runde: Schere vor der Webcam schlägt das Papier des Computers" width="480"></a>
</p>

Nach einer Pause kann der erste Aufruf etwas länger dauern, weil der Server erst
startet. Webcam-Bilder werden nur zur Erkennung an den Server geschickt und dort
nicht gespeichert.

## Das Spiel

✊ ist Stein, ✋ ist Papier, ✌️ ist Schere. Wer zuerst drei Punkte hat, gewinnt.

- **Fair:** Der Computer legt seinen Zug fest, bevor der Countdown
  „Schnick, Schnack, Schnuck“ beginnt. Er sieht deine Hand also nie vorher.
- **Lernt dich kennen:** Der Computer merkt sich deine letzten 200 Züge und rät, was du
  als Nächstes spielst (Markov-Kette). Dafür schaut er, was du früher in derselben
  Situation gemacht hast, zum Beispiel nachdem du mit Stein gewonnen hast. Hat er dazu
  zu wenig gesehen, fragt er gröber: was du nach Stein spielst, egal wie die Runde
  ausging, und zuletzt, was du überhaupt am häufigsten spielst. Dann spielt er den Zug,
  der gegen seinen Tipp gewinnt. Im Schnitt jede fünfte Runde würfelt er trotzdem, damit er nicht
  durchschaubar wird, und am Anfang, solange er dich noch nicht kennt, sowieso.
  Das Gedächtnis bleibt über mehrere Partien und liegt nur in deinem Browser
  (`localStorage`), nicht auf dem Server. Am Ende einer Partie lässt es sich löschen.
- **Mehrheit zählt:** Nach „Schnuck“ nimmt der Browser drei Bilder auf. Ein Zug gilt, wenn
  er auf mindestens zwei davon erkannt wird, sonst wird die Runde wiederholt.
- **Sparsam:** Im Spiel gehen nur diese Bilder an den Server, nicht das laufende Video.

Die zweite Ansicht „Live-Erkennung“ zeigt alle sechs Gesten mit Kästen im laufenden
Webcam-Bild. Dafür schickt sie fortlaufend Bilder an den Server.

## Architektur

![Aus Gestenbildern entsteht ein geprüftes Modell, das in einem Docker-Image auf Google Cloud Run läuft und Webcam-Bilder aus dem Browser auswertet](docs/pipeline.png)

| Schritt | Umsetzung |
|---|---|
| Daten | Download-Skript mit Prüfsumme. Das Training bricht ab, wenn sich die Daten geändert haben. |
| Training | PyTorch, jeder Lauf mit Parametern, Metriken und Daten-Fingerabdruck in MLflow |
| Freigabe | Ein Modell wird in der MLflow-Registry nur `champion`, wenn mAP@0.5 ≥ 0,40 und die CPU-Latenz unter 300 ms liegt. |
| Webseite | React, TypeScript, Vite, Tailwind und shadcn/ui |
| Auslieferung | Das freigegebene Modell liegt auf Hugging Face. Es kommt mit FastAPI und der fertig gebauten Webseite in ein Docker-Image, ohne PyTorch und Node. |
| CI/CD | GitHub Actions prüft bei jedem Pull Request und jedem Push auf `main` Codestil und Tests von API und Webseite, baut das Image und schickt ein Testbild durch den Container. Nur wenn alles besteht, geht bei einem Push auf `main` genau dieses Image online. |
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

Zuerst das fertige Modell laden:

```bash
mkdir -p models/champion
curl -L -o models/champion/model.onnx https://huggingface.co/edmondskender/gesten-detektor/resolve/v1/model.onnx
```

Dann die Webseite bauen und die API starten. Das braucht
[uv](https://docs.astral.sh/uv/) und [Node.js](https://nodejs.org/) 26:

```bash
npm --prefix web ci
npm --prefix web run build
MODEL_PATH=models/champion/model.onnx uv run --no-default-groups uvicorn endtoendml.api:app
```

Oder nur mit Docker, das alles andere selbst mitbringt:

```bash
docker build -t gesten-api .
docker run --rm -p 127.0.0.1:8000:8000 gesten-api
```

Danach <http://127.0.0.1:8000> öffnen. Die API lässt sich auch direkt ansprechen:

```bash
curl -F file=@hand.jpg http://127.0.0.1:8000/predict
```

Wie man an der Webseite entwickelt, steht in [web/README.md](web/README.md).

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
| `web/` | Webseite mit Spiel und Live-Erkennung, samt eigener Tests |
| `tests/` | automatische Tests für Python |
| `docs/` | Architekturbild, Erklärung des Modells (`architektur.html`) und Vorlage der Modellbeschreibung |

Tests und Codestil prüfen:

```bash
uv run pytest
uv run ruff check .
npm --prefix web test
npm --prefix web run lint
```

## Daten und Lizenzen

Trainiert wurde mit Bildern aus
[hagrid-sample-30k-384p](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p),
einer verkleinerten Stichprobe von [HaGRID](https://github.com/hukenovs/hagrid)
(Alexander Kapitanov, Andrey Makhlyarchuk, Karina Kvanchiani). HaGRID steht unter einer
[Variante der CC BY-SA 4.0](https://github.com/hukenovs/hagrid/blob/master/license/en_us.pdf).

- Code: [MIT](LICENSE)
- Modellgewichte: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de)
