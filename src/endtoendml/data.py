"""Daten der HaGRID-Stichprobe einlesen."""

import hashlib
import json
import random
from dataclasses import dataclass
from pathlib import Path

GESTURES = ["like", "dislike", "peace", "palm", "fist", "ok"]
# Die Position in der Liste ist die Klassennummer, 0 ist der Hintergrund
CLASSES = ["background", *GESTURES, "no_gesture"]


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


def split_by_user(samples: list[Sample], seed: int = 42) -> dict[str, list[Sample]]:
    """Teilt nach Personen in 70 % train, 15 % val, 15 % test."""
    users = sorted({sample.user_id for sample in samples})
    random.Random(seed).shuffle(users)

    train_end = int(0.70 * len(users))
    val_end = int(0.85 * len(users))
    split_of_user = {}
    for index, user in enumerate(users):
        if index < train_end:
            split_of_user[user] = "train"
        elif index < val_end:
            split_of_user[user] = "val"
        else:
            split_of_user[user] = "test"

    splits = {"train": [], "val": [], "test": []}
    for sample in samples:
        splits[split_of_user[sample.user_id]].append(sample)
    return splits


def to_pixel_boxes(
    boxes: list[list[float]], width: int, height: int
) -> list[list[float]]:
    """[x, y, Breite, Höhe] in Anteilen → [x1, y1, x2, y2] in Pixeln."""
    result = []
    for x, y, w, h in boxes:
        x1 = x * width
        y1 = y * height
        x2 = (x + w) * width
        y2 = (y + h) * height
        result.append([x1, y1, x2, y2])
    return result


def fingerprint(samples: list[Sample]) -> str:
    """SHA-256 über Bildinhalte und Annotationen, unabhängig von der Reihenfolge."""
    digest = hashlib.sha256()
    for sample in sorted(samples, key=lambda s: s.image_path.name):
        image_hash = hashlib.sha256(sample.image_path.read_bytes()).hexdigest()
        entry = [
            sample.image_path.name,
            image_hash,
            sample.boxes,
            sample.labels,
            sample.user_id,
        ]
        digest.update(json.dumps(entry).encode() + b"\n")
    return digest.hexdigest()
