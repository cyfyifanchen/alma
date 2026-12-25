"""Build the bilingual article from the same public files as the Go sample."""
import html
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "demo" / "check-ins"
RECEIPTS = HERE.parents[2] / "desktop-native" / "internal" / "checkins" / "samples"
REPO = "https://github.com/cyfyifanchen/alma"
URL = "https://cyfyifanchen.github.io/alma/"
esc = html.escape


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def render(dest, code):
    zh = code == "zh"
    root = "../" if zh else "./"
    data = load(HERE / f"{code}.json")
    prefix = "zh-" if zh else ""
    before = load(RECEIPTS / f"{prefix}baseline-dispatch.json")
    after = load(RECEIPTS / f"{prefix}full-dispatch.json")
    outputs = load(ASSETS / f"readout-{code}.json")["outputs"]
    parts = data.pop("chapters")
    chapters = []
    for i, (head, title, body, action) in enumerate(parts):
        attr = " hidden" if i else ""
        space = "" if zh else " "
        chapters.append(
            f'<div class="chapter" data-next="{esc(action)}"{attr}>'
            f"<h1><span>{esc(head)}</span>{space}{esc(title)}</h1><p>{esc(body)}</p></div>"
        )
    rows = []
    for name, (receipts, mode) in zip(
        data.pop("rows"), [(before, "default"), (after, "default"), (after, "plansOnly")]
    ):
        counts = [r[mode]["requests"] for r in receipts]
        cells = "".join(f"<td>{n}</td>" for n in [*counts, sum(counts)])
        rows.append(f'<tr><th scope="row">{esc(name)}</th>{cells}</tr>')
    data.update(
        lang="zh-CN" if zh else "en", code=code, otherCode="en" if zh else "zh-CN",
        root=root, canonical=URL + ("zh/" if zh else ""), here="./",
        other="../" if zh else "zh/", repo=REPO, next=parts[0][3],
        raw=REPO + "/blob/main/integrations/everos/demo/check-ins",
        baselineQuote=outputs["baseline"]["open"], answer=outputs["full"]["open"],
    )
    tokens = {k: esc(v) for k, v in data.items()}
    tokens.update(chapters="\n".join(chapters), rows="\n".join(rows))
    path = dest / "zh" if zh else dest
    path.mkdir(parents=True, exist_ok=True)
    page = re.sub(r"@@(\w+)@@", lambda m: tokens[m[1]], (HERE / "page.html").read_text())
    (path / "index.html").write_text(page, encoding="utf-8")
    media = dest / "media"
    media.mkdir(exist_ok=True)
    for source, target in [
        (f"{code}-preview.png", f"desktop-{code}.png"),
        (f"social-{code}.png", f"social-{code}.png"),
        (f"poster-{code}.png", f"poster-{code}.png"),
        (f"Alma-EverOS-EP02-{code}-16x9.mp4", f"replay-{code}.mp4"),
    ]:
        if not (ASSETS / source).is_file() and "--draft" in sys.argv:
            continue
        shutil.copyfile(ASSETS / source, media / target)


if __name__ == "__main__":
    dest = Path(sys.argv[1])
    for code in ("en", "zh"):
        render(dest, code)
    for name in ("story.js", "style.css", "mark.svg", "try/index.html"):
        (dest / name).parent.mkdir(exist_ok=True)
        shutil.copyfile(HERE / name, dest / name)
