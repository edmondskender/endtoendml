# Projektregeln

## Kontext

End-to-End-ML-Projekt: Handgesten-Erkennung per Webcam (Objekterkennung).
Der vollständige Plan und alle Entscheidungen stehen in `PLAN.md`. Bei
Abweichungen vom Plan erst nachfragen.

Der Nutzer kennt PyTorch und Training gut. MLflow, Docker und Cloud sind neu:
dort Schritte klein halten und Begriffe kurz erklären.

## Arbeitsweise

- Ein Teilproblem nach dem anderen, in der Reihenfolge aus `PLAN.md`.
- Nach jedem Teilproblem kurz zeigen, was fertig ist und wie man es prüft.
- `sudo`-Befehle nicht selbst ausführen, sondern dem Nutzer geben.
- Konten (Azure, GitHub, Hugging Face) legt der Nutzer selbst an.
- Zu Beginn `STATUS.md` lesen und am Ende eines Arbeitstags aktualisieren.
- Der Nutzer will lernen: zuerst erklären, was und warum, in kleinen Schritten
  und ohne zu viel auf einmal. Befehle, Commits und Code macht er selbst, außer
  er überlässt sie ausdrücklich.
- Editor ist VS Code.

## Technik

- Python-Umgebung und Pakete nur über `uv` (`uv add`, `uv run`).
- Code in `src/`, Tests in `tests/`, Skripte in `scripts/`, Frontend in `web/`.
- Vor jedem Commit: `uv run ruff check . && uv run ruff format . && uv run pytest`.
- Zufallsseeds setzen; jeder Trainingslauf loggt Parameter, Metriken und
  den Daten-Fingerabdruck in MLflow.
- Kein auf COCO oder HaGRID vortrainierter Detektor; nur das Backbone darf
  ImageNet-Gewichte haben.

## Nicht ins Git

Daten, `mlruns/`, `mlflow.db`, Modellgewichte, `.env` und Zugangsdaten.

## Datenschutz und Lizenzen

- Webcam-Bilder werden nie gespeichert oder geloggt.
- HaGRID (CC-BY-SA-4.0-Variante) in README und Webseite nennen und verlinken.
- Code: MIT. Modellgewichte: CC BY-SA 4.0.
