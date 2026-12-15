from torch import nn
from torchvision.models import ResNet18_Weights
from torchvision.models.detection import FasterRCNN
from torchvision.models.detection.rpn import AnchorGenerator
from torchvision.ops import MultiScaleRoIAlign


class BasicBlock(nn.Module):
    def __init__(self, in_channels: int, out_channels: int, stride: int = 1):
        super().__init__()

        self.conv1 = nn.Conv2d(
            in_channels,
            out_channels,
            kernel_size=3,
            stride=stride,
            padding=1,
            bias=False,
        )
        self.bn1 = nn.BatchNorm2d(out_channels)
        self.relu = nn.ReLU(inplace=True)

        self.conv2 = nn.Conv2d(
            out_channels, out_channels, kernel_size=3, stride=1, padding=1, bias=False
        )
        self.bn2 = nn.BatchNorm2d(out_channels)

        self.downsample = None
        if stride != 1 or in_channels != out_channels:
            self.downsample = nn.Sequential(
                nn.Conv2d(
                    in_channels, out_channels, kernel_size=1, stride=stride, bias=False
                ),
                nn.BatchNorm2d(out_channels),
            )

    def forward(self, x):
        identity = x  # Eingang für skip

        out = self.conv1(x)
        out = self.bn1(out)
        out = self.relu(out)
        out = self.conv2(out)
        out = self.bn2(out)

        if self.downsample is not None:
            identity = self.downsample(x)

        out += identity
        return self.relu(out)


def make_layer(in_channels: int, out_channels: int, stride: int) -> nn.Sequential:
    return nn.Sequential(
        BasicBlock(in_channels, out_channels, stride),
        BasicBlock(out_channels, out_channels),
    )


class ResNet18(nn.Module):
    out_channels = 512  # braucht Faster R-CNN später

    def __init__(self):
        super().__init__()
        # Stem
        self.conv1 = nn.Conv2d(3, 64, kernel_size=7, stride=2, padding=3, bias=False)
        self.bn1 = nn.BatchNorm2d(64)
        self.relu = nn.ReLU(inplace=True)
        self.maxpool = nn.MaxPool2d(kernel_size=3, stride=2, padding=1)

        # Stufen
        self.layer1 = make_layer(64, 64, stride=1)
        self.layer2 = make_layer(64, 128, stride=2)
        self.layer3 = make_layer(128, 256, stride=2)
        self.layer4 = make_layer(256, 512, stride=2)

    def forward(self, x):
        x = self.conv1(x)
        x = self.bn1(x)
        x = self.relu(x)
        x = self.maxpool(x)
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        return x


def load_imagenet_weights(model: ResNet18) -> None:
    """Lädt die ImageNet-Gewichte von torchvision in das eigene ResNet-18."""
    state = ResNet18_Weights.IMAGENET1K_V1.get_state_dict(check_hash=True)
    # fc ist der Klassifikator für 1000 Klassen, den das Backbone nicht hat
    del state["fc.weight"]
    del state["fc.bias"]
    model.load_state_dict(state)


def build_detector(num_classes: int = 8, pretrained: bool = True) -> FasterRCNN:
    """Faster R-CNN mit dem eigenen ResNet-18 als Backbone."""
    backbone = ResNet18()
    if pretrained:
        load_imagenet_weights(backbone)

    # Größen und Formen (Höhe/Breite) passend zu den Händen in den Trainingsdaten
    anchor_generator = AnchorGenerator(
        sizes=((24, 48, 96, 160),),
        aspect_ratios=((1.0, 1.5, 2.0),),
    )
    # "0" ist der Name der einzigen Merkmalskarte
    roi_pooler = MultiScaleRoIAlign(
        featmap_names=["0"], output_size=7, sampling_ratio=2
    )

    return FasterRCNN(
        backbone,
        num_classes=num_classes,
        rpn_anchor_generator=anchor_generator,
        box_roi_pool=roi_pooler,
        min_size=384,
        rpn_post_nms_top_n_test=100,  # weniger Vorschläge, viel schneller auf der CPU
    )
