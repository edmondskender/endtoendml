"""Exportiert den Detektor nach ONNX und vergleicht ihn mit dem PyTorch-Modell."""

import argparse
import random
from pathlib import Path

import numpy as np
import onnxruntime
import torch

from endtoendml.data import collect_samples, split_by_user
from endtoendml.dataset import CLASSES, GestureDataset
from endtoendml.model import build_detector

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw" / "hagrid-sample-30k-384p"
OUTPUT_NAMES = ["boxes", "labels", "scores"]
# erlaubte Abweichung: Boxen in Pixeln, Scores zwischen 0 und 1
BOX_TOLERANCE = 0.1
SCORE_TOLERANCE = 0.001


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=ROOT / "models" / "detector.pt")
    parser.add_argument("--out", type=Path, default=ROOT / "models" / "detector.onnx")
    parser.add_argument("--count", type=int, default=50, help="Bilder im Vergleich")
    parser.add_argument("--threshold", type=float, default=0.5, help="Mindest-Score")
    parser.add_argument("--seed", type=int, default=0)
    return parser.parse_args()


def export(model: torch.nn.Module, image: torch.Tensor, path: Path) -> None:
    torch.onnx.export(
        model,
        ([image],),
        str(path),
        input_names=["image"],
        output_names=OUTPUT_NAMES,
        # diese Größen dürfen sich von Bild zu Bild ändern
        dynamic_axes={
            "image": {1: "height", 2: "width"},
            "boxes": {0: "count"},
            "labels": {0: "count"},
            "scores": {0: "count"},
        },
        opset_version=17,
        # der neue Exporter scheitert an der variablen Boxenzahl in Faster R-CNN
        dynamo=False,
    )


def same_predictions(
    expected: dict[str, np.ndarray], actual: dict[str, np.ndarray], threshold: float
) -> bool:
    """Vergleicht nur Boxen über dem Mindest-Score, der Rest wird nie angezeigt."""
    expected_keep = expected["scores"] >= threshold
    actual_keep = actual["scores"] >= threshold
    # np.allclose braucht gleich viele Boxen, daher zuerst die Klassen
    return (
        np.array_equal(expected["labels"][expected_keep], actual["labels"][actual_keep])
        and np.allclose(
            expected["boxes"][expected_keep],
            actual["boxes"][actual_keep],
            rtol=0,
            atol=BOX_TOLERANCE,
        )
        and np.allclose(
            expected["scores"][expected_keep],
            actual["scores"][actual_keep],
            rtol=0,
            atol=SCORE_TOLERANCE,
        )
    )


def main() -> None:
    args = parse_args()

    model = build_detector(num_classes=len(CLASSES), pretrained=False)
    model.load_state_dict(torch.load(args.model, map_location="cpu"))
    model.eval()

    val_samples = split_by_user(collect_samples(DATA_DIR))["val"]
    samples = random.Random(args.seed).sample(val_samples, args.count)
    dataset = GestureDataset(samples)

    export(model, dataset[0][0], args.out)
    print(f"Gespeichert: {args.out} ({args.out.stat().st_size / 1e6:.0f} MB)")

    session = onnxruntime.InferenceSession(
        str(args.out), providers=["CPUExecutionProvider"]
    )
    different = 0
    for index in range(len(dataset)):
        image = dataset[index][0]
        with torch.inference_mode():
            prediction = model([image])[0]
        expected = {name: prediction[name].numpy() for name in OUTPUT_NAMES}
        outputs = session.run(OUTPUT_NAMES, {"image": image.numpy()})
        actual = dict(zip(OUTPUT_NAMES, outputs))
        if not same_predictions(expected, actual, args.threshold):
            different += 1
            print(f"Abweichung: {samples[index].image_path.name}")

    if different:
        raise SystemExit(f"{different} von {args.count} Bildern weichen ab")
    print(f"PyTorch und ONNX stimmen auf {args.count} Bildern überein")


if __name__ == "__main__":
    main()
