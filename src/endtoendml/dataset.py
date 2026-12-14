"""PyTorch-Datensatz für den Detektor."""

import torch
from PIL import Image
from torch.utils.data import Dataset
from torchvision.transforms.functional import to_tensor

from endtoendml.data import GESTURES, Sample, to_pixel_boxes

# Die Position in der Liste ist die Klassennummer, 0 ist der Hintergrund
CLASSES = ["background", *GESTURES, "no_gesture"]


class GestureDataset(Dataset):
    def __init__(self, samples: list[Sample]):
        self.samples = samples

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, index: int) -> tuple[torch.Tensor, dict[str, torch.Tensor]]:
        sample = self.samples[index]
        image = Image.open(sample.image_path).convert("RGB")
        width, height = image.size

        boxes = to_pixel_boxes(sample.boxes, width, height)
        labels = [CLASSES.index(label) for label in sample.labels]

        target = {
            "boxes": torch.tensor(boxes, dtype=torch.float32),
            "labels": torch.tensor(labels, dtype=torch.int64),
        }
        return to_tensor(image), target
