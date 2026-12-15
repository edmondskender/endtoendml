"""Trägt das ONNX-Modell in die MLflow-Registry ein und vergibt `champion`."""

import argparse
import hashlib
import os
import random
import statistics
from pathlib import Path

import mlflow
import onnx
import torch
from measure_latency import load_predictor, measure
from torchmetrics.detection import MeanAveragePrecision
from train import setup_mlflow

from endtoendml.data import collect_samples, split_by_user
from endtoendml.dataset import GestureDataset

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw" / "hagrid-sample-30k-384p"
TRAIN_EXPERIMENT = "gesten-detektor"
MODEL_NAME = "gesten-detektor"
ALIAS = "champion"
# Grenzen aus PLAN.md
MIN_MAP_50 = 0.40
MAX_LATENCY_MS = 300


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=ROOT / "models" / "detector.onnx")
    parser.add_argument(
        "--train-run", default="kigs-gpu2", help="Name des Trainingslaufs in MLflow"
    )
    parser.add_argument(
        "--threads", type=int, default=2, help="CPU-Threads für die Latenz"
    )
    parser.add_argument("--count", type=int, default=50, help="Bilder für die Latenz")
    parser.add_argument("--seed", type=int, default=0)
    return parser.parse_args()


def find_train_run(name: str) -> str:
    """Sucht die ID des Trainingslaufs, aus dem das Modell stammt."""
    runs = mlflow.search_runs(
        experiment_names=[TRAIN_EXPERIMENT],
        filter_string=f"attributes.run_name = '{name}'",
        output_format="list",
    )
    if len(runs) != 1:
        raise SystemExit(f"{len(runs)} Trainingsläufe namens {name}, erwartet: 1")
    return runs[0].info.run_id


def measure_latency(
    path: Path, dataset: GestureDataset, threads: int, count: int, seed: int
) -> float:
    """Median der Zeit pro Bild in Millisekunden."""
    indices = random.Random(seed).sample(range(len(dataset)), count)
    images = [dataset[index][0] for index in indices]
    predict = load_predictor(path, threads)
    measure(predict, images[:5])  # Aufwärmen
    return statistics.median(measure(predict, images))


def measure_map(path: Path, dataset: GestureDataset) -> dict[str, float]:
    """mAP des ONNX-Modells, Bild für Bild wie später bei der Webcam."""
    metric = MeanAveragePrecision(box_format="xyxy")
    predict = load_predictor(path, threads=os.cpu_count() // 2)
    for index in range(len(dataset)):
        image, target = dataset[index]
        boxes, labels, scores = map(torch.from_numpy, predict(image))
        metric.update([{"boxes": boxes, "labels": labels, "scores": scores}], [target])
    result = metric.compute()
    return {"val_map": result["map"].item(), "val_map_50": result["map_50"].item()}


def main() -> None:
    args = parse_args()
    # MLflow soll keine Nutzungsstatistik verschicken
    os.environ.setdefault("MLFLOW_DISABLE_TELEMETRY", "true")
    setup_mlflow("modell-freigabe")
    train_run_id = find_train_run(args.train_run)

    # 1. Messen, nur auf Validierungsbildern: Die Testdaten kommen ganz zum Schluss
    dataset = GestureDataset(split_by_user(collect_samples(DATA_DIR))["val"])
    latency = measure_latency(args.model, dataset, args.threads, args.count, args.seed)
    print(f"Latenz:  {latency:.0f} ms bei {args.threads} Threads")
    print(f"Messe mAP auf {len(dataset)} Bildern ...")
    metrics = measure_map(args.model, dataset) | {"latency_ms": latency}
    print(f"mAP@0.5: {metrics['val_map_50']:.3f}")

    # 2. Werte und Herkunft loggen, 3. Modell als neue Version eintragen
    with mlflow.start_run():
        mlflow.log_params(
            {
                "train_run": args.train_run,
                "train_run_id": train_run_id,
                "latency_threads": args.threads,
                "latency_images": args.count,
                "seed": args.seed,
                "model_sha256": hashlib.sha256(args.model.read_bytes()).hexdigest(),
            }
        )
        mlflow.log_metrics(metrics)
        info = mlflow.onnx.log_model(
            onnx.load(args.model), name="model", registered_model_name=MODEL_NAME
        )
    version = info.registered_model_version
    print(f"Eingetragen: {MODEL_NAME}, Version {version}")

    # 4. Etikett nur vergeben, wenn beide Grenzen eingehalten sind
    if metrics["val_map_50"] < MIN_MAP_50 or latency >= MAX_LATENCY_MS:
        raise SystemExit(f"Grenzen nicht eingehalten, kein Alias {ALIAS}")
    mlflow.MlflowClient().set_registered_model_alias(MODEL_NAME, ALIAS, version)
    print(f"Alias {ALIAS} zeigt jetzt auf Version {version}")


if __name__ == "__main__":
    main()
