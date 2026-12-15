"""Wertet das `champion`-Modell einmalig auf den Testdaten aus."""

import argparse
import os
from pathlib import Path

import mlflow
import torch
from measure_latency import load_predictor
from register_model import ALIAS, DATA_DIR, MODEL_NAME, ROOT
from torchmetrics.detection import MeanAveragePrecision

from endtoendml.data import collect_samples, split_by_user
from endtoendml.dataset import CLASSES, GestureDataset


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--split",
        choices=["test", "val"],
        default="test",
        help="val = Probelauf, der nichts in MLflow speichert",
    )
    return parser.parse_args()


def evaluate(
    path: Path, dataset: GestureDataset
) -> tuple[dict[str, float], dict[str, float]]:
    """Gibt die mAP insgesamt und die AP@0.5 pro Klasse zurück."""
    overall = MeanAveragePrecision(box_format="xyxy")
    # nur IoU 0,5, damit die Werte pro Klasse zur mAP@0.5 passen
    per_class = MeanAveragePrecision(
        box_format="xyxy", iou_thresholds=[0.5], class_metrics=True
    )
    predict = load_predictor(path, threads=os.cpu_count() // 2)
    for index in range(len(dataset)):
        image, target = dataset[index]
        boxes, labels, scores = map(torch.from_numpy, predict(image))
        prediction = {"boxes": boxes, "labels": labels, "scores": scores}
        overall.update([prediction], [target])
        per_class.update([prediction], [target])

    result = overall.compute()
    totals = {"map": result["map"].item(), "map_50": result["map_50"].item()}
    result = per_class.compute()
    classes = {
        CLASSES[label]: value
        for label, value in zip(
            result["classes"].tolist(), result["map_per_class"].tolist()
        )
    }
    return totals, classes


def main() -> None:
    args = parse_args()
    # MLflow soll keine Nutzungsstatistik verschicken
    os.environ.setdefault("MLFLOW_DISABLE_TELEMETRY", "true")
    mlflow.set_tracking_uri(f"sqlite:///{ROOT / 'mlflow.db'}")
    client = mlflow.MlflowClient()
    version = client.get_model_version_by_alias(MODEL_NAME, ALIAS)

    # Testdaten zählen nur einmal, sonst werden sie zur zweiten Validierung
    metrics = client.get_run(version.run_id).data.metrics
    if args.split == "test" and "test_map_50" in metrics:
        raise SystemExit(
            f"Version {version.version} ist schon ausgewertet: "
            f"mAP@0.5 = {metrics['test_map_50']:.3f}"
        )

    model_dir = mlflow.artifacts.download_artifacts(f"models:/{MODEL_NAME}@{ALIAS}")
    dataset = GestureDataset(split_by_user(collect_samples(DATA_DIR))[args.split])
    print(
        f"{MODEL_NAME} Version {version.version}, {len(dataset)} Bilder ({args.split})"
    )
    totals, classes = evaluate(Path(model_dir) / "model.onnx", dataset)

    print(f"mAP@0.5: {totals['map_50']:.3f}")
    print(f"mAP:     {totals['map']:.3f}")
    print("\nAP@0.5 pro Klasse, schwächste zuerst:")
    for name, value in sorted(classes.items(), key=lambda item: item[1]):
        print(f"  {name:<11} {value:.3f}")

    if args.split == "test":
        # zum selben Run wie mAP und Latenz der Freigabe
        with mlflow.start_run(run_id=version.run_id):
            mlflow.log_metrics(
                {f"test_{name}": value for name, value in totals.items()}
                | {f"test_ap_50_{name}": value for name, value in classes.items()}
            )
        print("\nIn MLflow gespeichert")


if __name__ == "__main__":
    main()
