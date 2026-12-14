"""Zeichnet Vorhersagen des Detektors auf zufällige Validierungsbilder."""

import argparse
import random
from pathlib import Path

import torch
from torchvision.io import decode_image
from torchvision.transforms.functional import resize
from torchvision.utils import draw_bounding_boxes, make_grid, save_image

from endtoendml.data import collect_samples, split_by_user
from endtoendml.dataset import CLASSES, GestureDataset
from endtoendml.model import build_detector

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "raw" / "hagrid-sample-30k-384p"
# liegt unter data/ und landet damit nicht in Git
OUT_PATH = ROOT / "data" / "predictions.png"

TRUTH_COLOR = "lime"
PRED_COLOR = "orange"
# ohne Schriftdatei ignoriert torchvision die Schriftgröße und schreibt winzig
FONT = Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=ROOT / "models" / "detector.pt")
    parser.add_argument("--count", type=int, default=12, help="Anzahl Bilder")
    parser.add_argument("--threshold", type=float, default=0.5, help="Mindest-Score")
    parser.add_argument("--seed", type=int, default=0)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    device = "cuda" if torch.cuda.is_available() else "cpu"

    model = build_detector(num_classes=len(CLASSES), pretrained=False)
    model.load_state_dict(torch.load(args.model, map_location=device))
    model.to(device).eval()

    # nur Validierungsbilder: Personen, die das Modell nie gesehen hat
    val_samples = split_by_user(collect_samples(DATA_DIR))["val"]
    samples = random.Random(args.seed).sample(val_samples, args.count)
    dataset = GestureDataset(samples)

    tiles = []
    for index, sample in enumerate(samples):
        image, target = dataset[index]
        with torch.no_grad():
            prediction = model([image.to(device)])[0]
        keep = prediction["scores"] >= args.threshold

        canvas = decode_image(str(sample.image_path))
        # Wahrheit grün, ohne Text
        canvas = draw_bounding_boxes(
            canvas, target["boxes"], colors=TRUTH_COLOR, width=2
        )
        # Vorhersage orange, mit Klasse und Score
        labels = [
            f"{CLASSES[label]} {score:.2f}"
            for label, score in zip(
                prediction["labels"][keep].tolist(), prediction["scores"][keep].tolist()
            )
        ]
        canvas = draw_bounding_boxes(
            canvas,
            prediction["boxes"][keep].cpu(),
            labels=labels,
            colors=PRED_COLOR,
            width=3,
            font=str(FONT) if FONT.exists() else None,
            font_size=22,
        )
        # alle Kacheln gleich groß, damit sie ins Raster passen
        tiles.append(resize(canvas, [384, 384]))

    grid = make_grid(tiles, nrow=4, padding=4, pad_value=255)
    save_image(grid.float() / 255, OUT_PATH)
    print(f"Gespeichert: {OUT_PATH}  (grün = Wahrheit, orange = Vorhersage)")


if __name__ == "__main__":
    main()
