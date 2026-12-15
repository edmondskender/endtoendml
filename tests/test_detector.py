import numpy as np
import pytest
from PIL import Image

from endtoendml.data import CLASSES
from endtoendml.detector import to_array, to_detections


def test_to_array_puts_channels_first_and_scales():
    # rotes Bild, verschiedene Breite und Höhe, damit ein Vertauschen auffällt
    image = Image.new("RGB", (40, 20), (255, 0, 0))

    result = to_array(image)

    assert result.shape == (3, 20, 40)
    assert result.dtype == np.float32
    assert result[0].min() == 1.0
    assert result[1:].max() == 0.0


def test_to_detections_drops_unsure_and_no_gesture():
    boxes = np.array([[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]], dtype=np.float32)
    labels = np.array(
        [CLASSES.index("peace"), CLASSES.index("no_gesture"), CLASSES.index("ok")]
    )
    scores = np.array([0.9, 0.95, 0.3], dtype=np.float32)

    result = to_detections(boxes, labels, scores, threshold=0.5)

    assert len(result) == 1
    assert result[0].label == "peace"
    assert result[0].score == pytest.approx(0.9)
    assert result[0].box == [1, 2, 3, 4]
