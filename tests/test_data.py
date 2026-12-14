import pytest

from endtoendml.data import to_pixel_boxes


def test_to_pixel_boxes():
    # verschiedene Breite und Höhe, damit ein Vertauschen auffällt
    boxes = [[0.25, 0.5, 0.5, 0.25]]

    result = to_pixel_boxes(boxes, width=400, height=200)

    assert result == [pytest.approx([100, 100, 300, 150])]
