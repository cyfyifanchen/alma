"""Create static faces in the render directory so Skia can use the web type."""
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

base = Path(__file__).resolve().parent.parent / "type"
target = Path(sys.argv[1])
target.mkdir(exist_ok=True, parents=True)
for name in ("manrope", "noto-sc"):
    for weight in (600, 800):
        face = TTFont(base / (name + ".woff2"))
        instantiateVariableFont(face, {"wght": weight}, inplace=True)
        face.flavor = None
        face.save(target / f"{name}-{weight}.ttf")
