"""Lädt das `champion`-Modell mit Beschreibungsseite zu Hugging Face hoch."""

import argparse
from string import Template

import fetch_champion
import mlflow
from huggingface_hub import CommitOperationAdd, HfApi
from register_model import ALIAS, MODEL_NAME, ROOT

from endtoendml.data import CLASSES

REPO_ID = "edmondskender/gesten-detektor"
CARD_TEMPLATE = ROOT / "docs" / "model_card.md"
# Hugging Face zeigt die README.md eines Modells als Beschreibungsseite an
CARD_PATH = fetch_champion.OUT_PATH.with_name("README.md")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--upload",
        action="store_true",
        help="wirklich öffentlich hochladen, sonst nur Vorschau",
    )
    return parser.parse_args()


def render_card(version: str, metrics: dict[str, float], params: dict[str, str]) -> str:
    """Setzt die Messwerte aus MLflow in die Vorlage ein."""
    rows = [
        f"| `{name}` | {metrics[f'test_ap_50_{name}']:.3f} |" for name in CLASSES[1:]
    ]
    # substitute bricht ab, wenn ein Platzhalter keinen Wert bekommt
    return Template(CARD_TEMPLATE.read_text()).substitute(
        version=version,
        tag=f"v{version}",
        repo_id=REPO_ID,
        map_50=f"{metrics['test_map_50']:.3f}",
        map=f"{metrics['test_map']:.3f}",
        latency=f"{metrics['latency_ms']:.0f}",
        threads=params["latency_threads"],
        class_rows="\n".join(rows),
        classes=CLASSES,
    )


def main() -> None:
    args = parse_args()

    # 1. Modell frisch aus der Registry holen, damit es zu den Messwerten passt
    fetch_champion.main()
    client = mlflow.MlflowClient()
    version = client.get_model_version_by_alias(MODEL_NAME, ALIAS)
    data = client.get_run(version.run_id).data
    if "test_map_50" not in data.metrics:
        raise SystemExit("Testwerte fehlen, zuerst scripts/evaluate_test.py starten")

    # 2. Beschreibungsseite schreiben
    CARD_PATH.write_text(render_card(version.version, data.metrics, data.params))
    print(f"Beschreibungsseite: {CARD_PATH}")
    if not args.upload:
        print("Nur Vorschau. Zum Veröffentlichen mit --upload starten.")
        return

    # 3. Beides in einem Commit hochladen
    api = HfApi()
    api.create_repo(REPO_ID, private=False, exist_ok=True)
    commit = api.create_commit(
        REPO_ID,
        [
            CommitOperationAdd("model.onnx", fetch_champion.OUT_PATH),
            CommitOperationAdd("README.md", CARD_PATH),
        ],
        commit_message=f"{MODEL_NAME} Version {version.version}",
    )
    # 4. Fester Name für diese Version, damit der Image-Bau immer dasselbe lädt.
    # Gibt es ihn schon, bleibt er, wo er ist.
    api.create_tag(
        REPO_ID, tag=f"v{version.version}", revision=commit.oid, exist_ok=True
    )
    print(f"Hochgeladen: https://huggingface.co/{REPO_ID} (v{version.version})")


if __name__ == "__main__":
    main()
