# Rock, Paper, Scissors by Webcam

[![CI/CD](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml/badge.svg)](https://github.com/edmondskender/endtoendml/actions/workflows/ci.yml)

Play rock, paper, scissors against the computer with your own hand. Behind the game is a
complete ML pipeline, from the training data to the public demo: a detector I trained
myself finds hands in the webcam image and recognizes six gestures: 👍 `like`,
👎 `dislike`, ✌️ `peace`, ✋ `palm`, ✊ `fist` and 👌 `ok`.

**[Play the live demo](https://gesten-demo-38074801191.europe-west1.run.app)** (in German, needs a webcam) ·
[Model on Hugging Face](https://huggingface.co/edmondskender/gesten-detektor) ·
[Project page](https://edmondskender.netlify.app/work/rock-paper-scissors/)

<p align="center">
  <a href="https://gesten-demo-38074801191.europe-west1.run.app"><img src="docs/demo.gif" alt="One round: scissors shown to the webcam beat the computer's paper" width="480"></a>
</p>

After a quiet period the first request can take a few seconds while the server starts.
Webcam images are sent to the server only for detection and are never stored.

## The game

✊ is rock, ✋ is paper, ✌️ is scissors. The first to three points wins.

- **Fair:** The computer locks in its move before the countdown ("Schnick, Schnack,
  Schnuck") starts, so it never sees your hand first.
- **Learns how you play:** A Markov chain over your last 200 moves predicts what you will
  play next, and the computer plays the move that beats it. About one round in five is
  random, so it stays hard to read. The memory lives only in your browser
  (`localStorage`), and you can delete it at any time on the start page.
- **Majority vote:** The browser takes three pictures per round. A move counts only if at
  least two of them agree, otherwise the round is repeated.
- **Frugal:** During the game only these pictures go to the server, not the video stream.

A second view, "Live-Erkennung" (live detection), draws boxes around all six gestures in
the running webcam image. For that it sends images to the server continuously.

## Architecture

![Gesture images become a vetted model that runs in a Docker image on Google Cloud Run and evaluates webcam images from the browser](docs/pipeline.png)

| Step | How it works |
|---|---|
| Data | Download script with a checksum. Training stops if the data has changed. |
| Training | PyTorch. Every run is logged in MLflow with its parameters, metrics and a fingerprint of the data. |
| Release | A model becomes `champion` in the MLflow registry only if it reaches mAP@0.5 ≥ 0.40 and stays under 300 ms per image on a CPU. |
| Web app | React, TypeScript, Vite, Tailwind and shadcn/ui |
| Packaging | The released model is hosted on Hugging Face. It goes into a Docker image together with FastAPI and the built web app, without PyTorch or Node. |
| CI/CD | On every pull request and every push to `main`, GitHub Actions lints and tests the API and the web app, builds the image and sends a test picture through the container. On `main`, that exact image goes live only if everything passes. |
| Hosting | Google Cloud Run. GitHub signs in with short-lived credentials (Workload Identity Federation), so no password is stored. |

## Model

Faster R-CNN with a ResNet-18 backbone I implemented myself. Only the backbone starts from
ImageNet weights. The detector itself is not pretrained and learns from the gesture images
alone.

Measured on 1,531 test images of people who do not appear in the training data:

| Metric | Result |
|---|---|
| mAP@0.5 | **0.933** |
| mAP@0.5:0.95 | 0.651 |
| Time per image (ONNX, i5-12500H, 2 threads) | about 97 ms |
| Response time of the live demo including the network (median, blank test image) | about 280 ms |

AP@0.5 per class:

| `ok` | `peace` | `palm` | `fist` | `dislike` | `like` | `no_gesture` |
|---|---|---|---|---|---|---|
| 0.981 | 0.973 | 0.967 | 0.967 | 0.946 | 0.931 | 0.763 |

`no_gesture` stands for hands that show none of the six gestures. The demo hides them.

**Limits:** Very small, distant hands are sometimes missed. The test images come from the
same dataset as the training images, so results can be worse with other cameras or lighting.

## Run it locally

With Docker, after downloading the released model:

```bash
mkdir -p models/champion
curl -L -o models/champion/model.onnx https://huggingface.co/edmondskender/gesten-detektor/resolve/v1/model.onnx
docker build -t gesten-api .
docker run --rm -p 127.0.0.1:8000:8000 gesten-api
```

Or without Docker, using [uv](https://docs.astral.sh/uv/) and [Node.js](https://nodejs.org/) 26
and the same model file:

```bash
npm --prefix web ci
npm --prefix web run build
MODEL_PATH=models/champion/model.onnx uv run --no-default-groups uvicorn endtoendml.api:app
```

Then open <http://127.0.0.1:8000>. You can also call the API directly:

```bash
curl -F file=@hand.jpg http://127.0.0.1:8000/predict
```

## Project structure

| Folder | Contents |
|---|---|
| `src/endtoendml/` | Data, model, detection and API |
| `scripts/` | Download, training, export, release and evaluation |
| `web/` | Web app with the game and live detection, including its own tests ([README](web/README.md), in German) |
| `tests/` | Python tests |
| `docs/` | Architecture diagram, model explanation (`architektur.html`, in German) and model card template |

Code comments and the planning documents are in German. To run the tests and linters:

```bash
uv run pytest
uv run ruff check .
npm --prefix web test
npm --prefix web run lint
```

## Train it yourself

An NVIDIA GPU is recommended. The dataset is about 1 GB.

```bash
uv sync
uv run python scripts/download_data.py
uv run python scripts/train.py
uv run python scripts/export_onnx.py
uv run python scripts/register_model.py --train-run <name of the MLflow run>
uv run python scripts/evaluate_test.py
uv run python scripts/fetch_champion.py
```

To browse the runs: `uv run mlflow ui --backend-store-uri sqlite:///mlflow.db`

## Data and licenses

The model was trained on images from
[hagrid-sample-30k-384p](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p),
a reduced sample of [HaGRID](https://github.com/hukenovs/hagrid)
(Alexander Kapitanov, Andrey Makhlyarchuk, Karina Kvanchiani). HaGRID is released under a
[variant of CC BY-SA 4.0](https://github.com/hukenovs/hagrid/blob/master/license/en_us.pdf).

- Code: [MIT](LICENSE)
- Model weights: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
