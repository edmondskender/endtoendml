"""Lädt die HaGRID-Stichprobe herunter, prüft ihren Hash und entpackt sie."""

import hashlib
import zipfile
from pathlib import Path

from huggingface_hub import hf_hub_download

REPO_ID = "cj-mills/hagrid-sample-30k-384p"
FILENAME = "hagrid-sample-30k-384p.zip"
# Fester Stand des Datensatzes, damit spätere Änderungen uns nicht treffen.
REVISION = "40b00da827c57b98efb5bc73f5abf49307c713d4"
EXPECTED_SHA256 = "575efb79315ee0de1415bbbacb0ded975ad156cb7c43b1538f27a91c29134861"
RAW_DIR = Path(__file__).resolve().parents[1] / "data" / "raw"


def sha256_of(path: Path) -> str:
    """Gibt den SHA-256-Hash einer Datei als Hex-Text zurück."""
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def main() -> None:
    zip_path = Path(
        hf_hub_download(
            repo_id=REPO_ID,
            filename=FILENAME,
            repo_type="dataset",
            revision=REVISION,
            local_dir=RAW_DIR,
        )
    )
    actual = sha256_of(zip_path)
    if actual != EXPECTED_SHA256:
        raise SystemExit(
            f"Hash stimmt nicht für {zip_path}\n"
            f"  erwartet: {EXPECTED_SHA256}\n"
            f"  gefunden: {actual}"
        )
    with zipfile.ZipFile(zip_path) as archive:
        archive.extractall(RAW_DIR)
    print(f"OK: Daten liegen in {RAW_DIR}")


if __name__ == "__main__":
    main()
