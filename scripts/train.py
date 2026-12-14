"""Trainiert den Gesten-Detektor und protokolliert den Lauf in MLflow."""

import argparse
import math
import os
import random
import time
from pathlib import Path

import mlflow
import torch
from torch.utils.data import DataLoader

from endtoendml.data import collect_samples, fingerprint, split_by_user
from endtoendml.dataset import CLASSES, GestureDataset
from endtoendml.model import build_detector

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw" / "hagrid-sample-30k-384p"
MODEL_PATH = ROOT / "models" / "detector.pt"
# Fingerabdruck der Trainingsdaten. Weicht er ab, haben sich die Daten geändert.
EXPECTED_DATA_HASH = "a19726a4b802f60f1bbb797e6c7fd0912815bd62a7617e0e1363facc28b3ab1c"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--epochs", type=int, default=15)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--lr", type=float, default=0.01)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--limit", type=int, help="nur so viele Bilder (Probelauf)")
    return parser.parse_args()


def collate(batch):
    # Bilder sind verschieden groß und lassen sich nicht stapeln: Listen statt Tensor
    images, targets = zip(*batch)
    return list(images), list(targets)


def setup_mlflow(experiment: str) -> None:
    mlflow.set_tracking_uri(f"sqlite:///{ROOT / 'mlflow.db'}")
    if mlflow.get_experiment_by_name(experiment) is None:
        mlflow.create_experiment(experiment, (ROOT / "mlruns").as_uri())
    mlflow.set_experiment(experiment)


def main() -> None:
    args = parse_args()
    # MLflow soll keine Nutzungsstatistik verschicken
    os.environ.setdefault("MLFLOW_DISABLE_TELEMETRY", "true")

    # 1. Seeds setzen
    random.seed(args.seed)
    torch.manual_seed(args.seed)

    # 2. + 3. Daten laden, aufteilen, Fingerabdruck prüfen
    train_samples = split_by_user(collect_samples(DATA_DIR))["train"]
    data_hash = fingerprint(train_samples)
    if data_hash != EXPECTED_DATA_HASH:
        raise SystemExit(
            "Die Trainingsdaten haben sich geändert.\n"
            f"  erwartet: {EXPECTED_DATA_HASH}\n"
            f"  gefunden: {data_hash}"
        )
    if args.limit:
        train_samples = random.sample(train_samples, args.limit)

    # 4. DataLoader
    loader = DataLoader(
        GestureDataset(train_samples),
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=8,
        collate_fn=collate,
    )

    # 5. Modell, Optimizer, Lernraten-Plan
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = build_detector(num_classes=len(CLASSES)).to(device)
    optimizer = torch.optim.SGD(
        model.parameters(), lr=args.lr, momentum=0.9, weight_decay=5e-4
    )
    total_steps = args.epochs * len(loader)
    warmup_steps = max(1, min(500, total_steps // 10))

    def lr_factor(step: int) -> float:
        # erst langsam hochfahren, im letzten Drittel auf ein Zehntel senken
        if step < warmup_steps:
            return (step + 1) / warmup_steps
        return 0.1 if step >= total_steps * 2 / 3 else 1.0

    scheduler = torch.optim.lr_scheduler.LambdaLR(optimizer, lr_factor)

    # 6. MLflow-Run starten und Parameter loggen
    setup_mlflow("probelauf" if args.limit else "gesten-detektor")
    with mlflow.start_run():
        mlflow.log_params(
            {
                **vars(args),
                "data_hash": data_hash,
                "train_images": len(train_samples),
            }
        )

        # 7. Trainingsschleife
        MODEL_PATH.parent.mkdir(exist_ok=True)
        for epoch in range(1, args.epochs + 1):
            model.train()
            start = time.time()
            sums = {}
            for images, targets in loader:
                images = [image.to(device) for image in images]
                targets = [{k: v.to(device) for k, v in t.items()} for t in targets]

                losses = model(images, targets)  # Dictionary mit vier Losses
                loss = sum(losses.values())
                if not math.isfinite(loss.item()):
                    raise SystemExit(f"Loss ist {loss.item()}, Training abgebrochen")

                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
                scheduler.step()

                for name, value in {**losses, "loss": loss}.items():
                    sums[name] = sums.get(name, 0.0) + value.item()

            means = {name: value / len(loader) for name, value in sums.items()}
            mlflow.log_metrics(means, step=epoch)
            seconds = time.time() - start
            print(f"Epoche {epoch}: loss {means['loss']:.3f} ({seconds:.0f} s)")

            # nach jeder Epoche speichern, damit ein Abbruch nicht alles kostet
            torch.save(model.state_dict(), MODEL_PATH)

        # 8. Modell zum Run legen
        mlflow.log_artifact(str(MODEL_PATH))


if __name__ == "__main__":
    main()
