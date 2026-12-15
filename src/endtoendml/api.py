"""HTTP-API: nimmt ein Bild an und gibt die erkannten Gesten zurück."""

import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import BinaryIO

from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import BaseModel

from endtoendml.detector import Detection, Detector
from endtoendml.rate_limit import RateLimiter, client_key

MODEL_PATH = Path(os.environ.get("MODEL_PATH", "models/detector.onnx"))
# entsteht mit "npm --prefix web run build" und liegt nicht im Git
WEB_DIR = Path("web/dist")
# Ab 1 MB würde Starlette den Upload auf der Festplatte zwischenspeichern.
# Webcam-Bilder sollen aber nur im Arbeitsspeicher liegen.
MAX_BYTES = 1_000_000
MAX_PIXELS = 4_000_000  # kleine Dateien können riesige Bilder enthalten
# Extrem schmale Bilder schrumpfen im Modell auf 0 Pixel Breite, dann bricht es ab.
MAX_ASPECT_RATIO = 10
# Die Webseite schickt höchstens rund 33 Bilder in 10 Sekunden.
limiter = RateLimiter(max_requests=50, window_seconds=10)


class PredictResponse(BaseModel):
    detections: list[Detection]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # läuft einmal beim Start, damit nicht jede Anfrage das Modell neu lädt
    app.state.detector = Detector(MODEL_PATH)
    yield


app = FastAPI(title="Handgesten-Erkennung", lifespan=lifespan)


@app.middleware("http")
async def limit_upload_size(request: Request, call_next):
    """Lehnt zu große Anfragen ab, bevor ihr Inhalt gelesen wird."""
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if not length.isdecimal():
            return JSONResponse({"detail": "Content-Length fehlt"}, status_code=411)
        if int(length) > MAX_BYTES:
            return JSONResponse({"detail": "Bild ist zu groß"}, status_code=413)
    return await call_next(request)


@app.middleware("http")
async def limit_requests(request: Request, call_next):
    """Bremst Besucher, die sehr viele Bilder schicken, bevor das Modell rechnet."""
    if request.method == "POST" and not limiter.allow(client_key(request)):
        return JSONResponse(
            {"detail": "Zu viele Anfragen, bitte kurz warten"},
            status_code=429,
            headers={"Retry-After": str(limiter.window_seconds)},
        )
    return await call_next(request)


def read_image(file: BinaryIO) -> Image.Image:
    try:
        image = Image.open(file, formats=["JPEG", "PNG"])
        # die Größe steht am Dateianfang, das Bild ist hier noch nicht entpackt
        if image.width * image.height > MAX_PIXELS:
            raise HTTPException(413, "Bild hat zu viele Pixel")
        if max(image.size) > MAX_ASPECT_RATIO * min(image.size):
            raise HTTPException(400, "Bild ist zu schmal")
        return image.convert("RGB")
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as error:
        raise HTTPException(400, "Datei ist kein lesbares JPEG oder PNG") from error


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    # Der Browser fragt jedes Mal nach, ob die Seite noch aktuell ist. Eine alte
    # Seite würde nach einem Deployment auf Dateien zeigen, die es nicht mehr gibt.
    return FileResponse(WEB_DIR / "index.html", headers={"Cache-Control": "no-cache"})


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# ohne async: FastAPI rechnet dann in einem eigenen Thread und bleibt erreichbar
@app.post("/predict")
def predict(request: Request, file: UploadFile) -> PredictResponse:
    image = read_image(file.file)
    return PredictResponse(detections=request.app.state.detector.predict(image))


# Skripte, Stile und Schriften der Webseite. Muss nach den Adressen oben stehen, weil
# "/" auf alles passt. Ohne check_dir startet die API auch ohne gebautes Frontend.
app.mount("/", StaticFiles(directory=WEB_DIR, check_dir=False), name="web")
