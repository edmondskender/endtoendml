"""Misst, wie lange der Detektor auf der CPU für ein Bild braucht."""

import argparse
import random
import statistics
import time
from collections.abc import Callable
from pathlib import Path

import onnxruntime
import torch

from endtoendml.data import collect_samples, split_by_user
from endtoendml.dataset import CLASSES, GestureDataset
from endtoendml.model import build_detector

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw" / "hagrid-sample-30k-384p"
TARGET_MS = 300  # Grenze aus PLAN.md


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--model",
        type=Path,
        default=ROOT / "models" / "detector.onnx",
        help=".onnx (ONNX Runtime) oder .pt (PyTorch)",
    )
    parser.add_argument("--count", type=int, default=50, help="Anzahl Bilder")
    parser.add_argument("--warmup", type=int, default=5, help="Läufe ohne Wertung")
    parser.add_argument(
        "--threads", type=int, nargs="+", default=[1, 2, 4], help="CPU-Threads"
    )
    parser.add_argument("--seed", type=int, default=0)
    return parser.parse_args()


def load_predictor(path: Path, threads: int) -> Callable[[torch.Tensor], object]:
    """Lädt das Modell und gibt eine Funktion zurück, die ein Bild auswertet."""
    if path.suffix == ".onnx":
        # ONNX Runtime legt die Thread-Zahl beim Laden fest
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = threads
        session = onnxruntime.InferenceSession(
            str(path), options, providers=["CPUExecutionProvider"]
        )
        return lambda image: session.run(None, {"image": image.numpy()})

    torch.set_num_threads(threads)
    model = build_detector(num_classes=len(CLASSES), pretrained=False)
    model.load_state_dict(torch.load(path, map_location="cpu"))
    model.eval()
    return lambda image: model([image])


def measure(
    predict: Callable[[torch.Tensor], object], images: list[torch.Tensor]
) -> list[float]:
    """Zeit pro Bild in Millisekunden, immer ein Bild auf einmal."""
    times = []
    for image in images:
        start = time.perf_counter()
        predict(image)
        times.append((time.perf_counter() - start) * 1000)
    return times


def main() -> None:
    args = parse_args()

    val_samples = split_by_user(collect_samples(DATA_DIR))["val"]
    samples = random.Random(args.seed).sample(val_samples, args.count)
    dataset = GestureDataset(samples)
    # vorab laden, damit das Lesen von der Festplatte nicht mitgemessen wird
    images = [dataset[index][0] for index in range(len(dataset))]

    print(f"{args.model.name}: {args.count} Bilder, Ziel: Median < {TARGET_MS} ms")
    print(f"{'Threads':>7} {'Median':>10} {'p95':>10}")
    with torch.inference_mode():
        for threads in args.threads:
            predict = load_predictor(args.model, threads)
            # die ersten Läufe sind langsamer und würden das Ergebnis verfälschen
            measure(predict, images[: args.warmup])
            times = measure(predict, images)

            median = statistics.median(times)
            p95 = statistics.quantiles(times, n=20)[-1]
            verdict = "ok" if median < TARGET_MS else "zu langsam"
            print(f"{threads:>7} {median:>7.0f} ms {p95:>7.0f} ms  {verdict}")


if __name__ == "__main__":
    main()
