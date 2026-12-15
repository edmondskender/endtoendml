"""Holt das `champion`-Modell aus der Registry und legt es für Docker bereit."""

import os

import mlflow
import onnx
from register_model import ALIAS, MODEL_NAME, ROOT

# fester Platz, von dem das Dockerfile das Modell kopiert
OUT_PATH = ROOT / "models" / "champion" / "model.onnx"


def main() -> None:
    # MLflow soll keine Nutzungsstatistik verschicken
    os.environ.setdefault("MLFLOW_DISABLE_TELEMETRY", "true")
    mlflow.set_tracking_uri(f"sqlite:///{ROOT / 'mlflow.db'}")
    client = mlflow.MlflowClient()
    version = client.get_model_version_by_alias(MODEL_NAME, ALIAS)

    # feste Versionsnummer statt Alias: der könnte inzwischen umgehängt sein
    model = mlflow.onnx.load_model(f"models:/{MODEL_NAME}/{version.version}")
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    # MLflow trennt Aufbau und Gewichte, hier wird wieder eine Datei daraus
    onnx.save(model, OUT_PATH)

    metrics = client.get_run(version.run_id).data.metrics
    print(f"{MODEL_NAME} Version {version.version} ({ALIAS})")
    for name in ("test_map_50", "val_map_50", "latency_ms"):
        if name in metrics:
            print(f"  {name:<12} {metrics[name]:.3f}")
    print(f"Gespeichert: {OUT_PATH} ({OUT_PATH.stat().st_size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
