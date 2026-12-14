import pytest

from endtoendml.data import Sample, fingerprint, to_pixel_boxes


def test_to_pixel_boxes():
    # verschiedene Breite und Höhe, damit ein Vertauschen auffällt
    boxes = [[0.25, 0.5, 0.5, 0.25]]

    result = to_pixel_boxes(boxes, width=400, height=200)

    assert result == [pytest.approx([100, 100, 300, 150])]


def test_fingerprint_changes_with_annotation(tmp_path):
    image = tmp_path / "bild.jpg"
    image.write_bytes(b"pixel")
    before = Sample(image, [[0.1, 0.1, 0.2, 0.2]], ["like"], "a")
    after = Sample(image, [[0.1, 0.1, 0.2, 0.2]], ["ok"], "a")

    assert fingerprint([before]) == fingerprint([before])
    assert fingerprint([before]) != fingerprint([after])
