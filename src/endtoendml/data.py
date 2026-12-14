"""Daten der HaGRID-Stichprobe einlesen."""

import json
from dataclasses import dataclass
from pathlib import Path

GESTURES = ["like", "dislike", "peace", "palm", "fist", "ok"]


@dataclass
class Sample:
    image_path: Path
    boxes: list[list[float]]  # [x, y, Breite, Höhe], Anteile 0..1
    labels: list[str]
    user_id: str


def collect_samples(data_dir: Path) -> list[Sample]:
    """Sammelt alle vorhandenen Bilder der Gesten samt Annotation."""
    samples = []
    for gesture in GESTURES:
        annotation_file = data_dir / "ann_train_val" / f"{gesture}.json"
        annotations = json.loads(annotation_file.read_text())

        image_dir = data_dir / "hagrid_30k" / f"train_val_{gesture}"
        for image_path in sorted(image_dir.glob("*.jpg")):
            entry = annotations[image_path.stem]
            samples.append(
                Sample(
                    image_path=image_path,
                    boxes=entry["bboxes"],
                    labels=entry["labels"],
                    user_id=entry["user_id"],
                )
            )
    return samples
