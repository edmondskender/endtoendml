---
license: cc-by-sa-4.0
pipeline_tag: object-detection
library_name: onnx
datasets:
  - cj-mills/hagrid-sample-30k-384p
---

# Handgesten-Detektor

Findet Hände in einem Bild und erkennt sechs Gesten: `like`, `dislike`, `peace`,
`palm`, `fist` und `ok`. Dazu kommt `no_gesture` für Hände ohne bestimmte Geste.

Das Modell ist ein Faster R-CNN mit einem ResNet-18 als Backbone und liegt im
ONNX-Format vor. Nur das Backbone startete mit ImageNet-Gewichten, der Detektor
wurde mit Gestenbildern trainiert.

## Ergebnisse (Version $version)

Gemessen auf 1.531 Testbildern von Personen, die im Training nicht vorkamen.

| Messwert | Wert |
|---|---|
| mAP@0.5 | $map_50 |
| mAP@0.5:0.95 | $map |
| Zeit pro Bild (CPU i5-12500H, $threads Threads, Median) | $latency ms |

| Klasse | AP@0.5 |
|---|---|
$class_rows

## Benutzung

Eingabe `image`: ein RGB-Bild als `float32`, Form `[3, Höhe, Breite]`, Werte 0 bis 1.
Ausgabe: `boxes` (links, oben, rechts, unten in Pixeln), `labels` und `scores`.

```python
import numpy as np
import onnxruntime
from huggingface_hub import hf_hub_download
from PIL import Image

CLASSES = $classes

path = hf_hub_download("$repo_id", "model.onnx", revision="$tag")
session = onnxruntime.InferenceSession(path, providers=["CPUExecutionProvider"])

image = np.asarray(Image.open("hand.jpg").convert("RGB"), dtype=np.float32) / 255
boxes, labels, scores = session.run(None, {"image": image.transpose(2, 0, 1)})
for box, label, score in zip(boxes, labels, scores):
    if score >= 0.5:
        print(CLASSES[label], round(float(score), 2), box)
```

## Grenzen

- Die Testbilder stammen aus demselben Datensatz wie die Trainingsbilder. Mit
  anderen Kameras oder anderem Licht kann die Erkennung schlechter sein.
- Sehr kleine, weit entfernte Hände werden manchmal übersehen.
- `no_gesture` wird deutlich schlechter erkannt als die Gesten.

## Daten und Lizenz

Trainiert mit 7.433 Bildern aus
[hagrid-sample-30k-384p](https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p),
einer verkleinerten Stichprobe von [HaGRID](https://github.com/hukenovs/hagrid)
(Alexander Kapitanov, Andrey Makhlyarchuk, Karina Kvanchiani). HaGRID steht unter
einer [Variante der CC BY-SA 4.0](https://github.com/hukenovs/hagrid/blob/master/license/en_us.pdf).

Die Modellgewichte stehen unter
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.de).
