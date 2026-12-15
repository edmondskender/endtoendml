import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from endtoendml.api import MAX_BYTES, app
from endtoendml.detector import Detection


class FakeDetector:
    """Ersetzt das echte Modell, das nicht im Git liegt."""

    def predict(self, image):
        return [Detection("peace", 0.9, [0, 0, image.width, image.height])]


@pytest.fixture
def client():
    # ohne "with" läuft der Start-Code nicht, es wird also kein Modell geladen
    app.state.detector = FakeDetector()
    return TestClient(app)


def image_bytes(width: int, height: int) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height)).save(buffer, format="PNG")
    return buffer.getvalue()


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_index_serves_page(client):
    response = client.get("/")

    assert response.status_code == 200
    assert "Webcam starten" in response.text


def test_predict_returns_detections(client):
    response = client.post("/predict", files={"file": image_bytes(40, 20)})

    assert response.status_code == 200
    assert response.json() == {
        "detections": [{"label": "peace", "score": 0.9, "box": [0, 0, 40, 20]}]
    }


@pytest.mark.parametrize(
    ("content", "status"),
    [
        (b"kein Bild", 400),
        (image_bytes(200, 200)[:60], 400),  # abgeschnittene Datei
        (b"x" * (MAX_BYTES + 1), 413),
        (image_bytes(3000, 3000), 413),  # kleine Datei, aber zu viele Pixel
        (image_bytes(1, 11), 400),  # zu schmal
        (image_bytes(11, 1), 400),  # zu flach
    ],
)
def test_predict_rejects_bad_files(client, content, status):
    response = client.post("/predict", files={"file": content})

    assert response.status_code == status
