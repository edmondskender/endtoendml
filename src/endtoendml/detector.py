"""Erkennt Gesten mit dem ONNX-Modell, ohne PyTorch zu brauchen."""

from dataclasses import dataclass
from pathlib import Path

import numpy as np
import onnxruntime
from PIL import Image

from endtoendml.data import CLASSES, GESTURES


@dataclass
class Detection:
    label: str
    score: float
    box: list[float]  # [links, oben, rechts, unten] in Pixeln


def to_array(image: Image.Image) -> np.ndarray:
    """Wandelt ein Bild so um wie im Training: Kanäle zuerst, Werte 0..1."""
    pixels = np.asarray(image.convert("RGB"), dtype=np.float32) / 255
    return pixels.transpose(2, 0, 1)


def to_detections(
    boxes: np.ndarray, labels: np.ndarray, scores: np.ndarray, threshold: float
) -> list[Detection]:
    """Behält nur sichere Funde und lässt `no_gesture` weg."""
    return [
        Detection(CLASSES[label], score, box)
        for box, label, score in zip(boxes.tolist(), labels.tolist(), scores.tolist())
        if score >= threshold and CLASSES[label] in GESTURES
    ]


class Detector:
    def __init__(self, model_path: Path, threshold: float = 0.5, threads: int = 2):
        self.threshold = threshold
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = threads
        # das Laden dauert, deshalb nur einmal hier und nicht bei jedem Bild
        self.session = onnxruntime.InferenceSession(
            str(model_path), options, providers=["CPUExecutionProvider"]
        )

    def predict(self, image: Image.Image) -> list[Detection]:
        boxes, labels, scores = self.session.run(
            ["boxes", "labels", "scores"], {"image": to_array(image)}
        )
        return to_detections(boxes, labels, scores, self.threshold)
