"""Regenerate the local display font from a Noto Serif SC variable font.

Run with Python and fonttools[woff]. Only the publishing workflow needs this.
"""
import json
import sys
from pathlib import Path

from fontTools import subset

here = Path(__file__).resolve().parent
inputs = sorted(here.glob("*.json"))
inputs.append(here.parent / "demo" / "check-ins" / "readout-zh.json")
copy = "".join(json.dumps(json.loads(p.read_text()), ensure_ascii=False) for p in inputs)
copy += "".join(p.read_text() for pat in ("*.html", "*.js", "*.mjs") for p in here.glob(pat))
copy += "".join(p.read_text() for p in (here / "film").glob("*.mjs"))
points = {ord(ch) for ch in copy if 0x2000 <= ord(ch) <= 0xFFFF}
options = subset.Options()
options.flavor = "woff2"
font = subset.load_font(sys.argv[1], options)
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=points)
subsetter.subset(font)
subset.save_font(font, str(here / "type" / "noto-sc.woff2"), options)
