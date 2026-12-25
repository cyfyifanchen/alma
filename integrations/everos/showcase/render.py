"""Build Re:Alma from public, synthetic evidence only."""
import html
import json
import re
import shutil
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent / "demo" / "check-ins"
RECEIPTS = HERE.parents[2] / "desktop-native" / "internal" / "checkins" / "samples"
REPO = "https://github.com/cyfyifanchen/alma"
URL = "https://cyfyifanchen.github.io/alma/"
RELEASE = "alma-everos-ep04"
SHANGHAI = timezone(timedelta(hours=8))
esc = html.escape


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def render(dest, code, draft=False):
    zh = code == "zh"
    data = load(HERE / f"{code}.json")
    prefix = "zh-" if zh else ""
    before = load(RECEIPTS / f"{prefix}baseline-dispatch.json")
    after = load(RECEIPTS / f"{prefix}full-dispatch.json")
    outputs = load(ASSETS / f"readout-{code}.json")["outputs"]
    assert [m["at"] for m in before] == [m["at"] for m in after]
    assert [r["preview"]["reason"] for r in after] == ["ready", "cancelled", "cancelled"]
    times = [
        datetime.fromisoformat(row["at"].replace("Z", "+00:00")).astimezone(SHANGHAI).strftime("%H:%M")
        for row in after
    ]
    parts = data.pop("chapters")
    assert len(parts) == len(times) == 3
    root = "../" if zh else "./"
    chapters, buttons, notes = [], [], []
    for i, (head, body, label, sample, desc) in enumerate(parts):
        hidden = " hidden" if i else ""
        pressed = "false" if i else "true"
        art = ("afterimage", "revision", "silence")[i]
        chapters.append(
            f'<div class="chapter"{hidden}><p class="headline">{esc(head)}</p>'
            f'<p class="dek">{esc(body)}</p></div>'
        )
        notes.append(
            f'<div class="moment"{hidden}><time datetime="{times[i]}">{times[i]}</time>'
            f'<h2>{esc(sample)}</h2><p>{esc(desc)}</p></div>'
        )
        buttons.append(
            f'<button type="button" aria-pressed="{pressed}" data-time="{times[i].replace(":","")}" '
            f'aria-label="{times[i]} · {esc(label)}"><img src="{root}art/{art}.webp" alt="">'
            f'<span><time datetime="{times[i]}">{times[i]}</time><b>{esc(label)}</b></span></button>'
        )
    features = []
    for i, (title, note) in enumerate(data.pop("features")):
        features.append(
            f'<details name="memory"{" open" if i == 0 else ""}><summary><b>{esc(title)}</b></summary>'
            f'<p>{esc(note)}</p></details>'
        )
    rows, totals = [], []
    for name, (receipts, mode) in zip(
        data.pop("rows"), [(before, "default"), (after, "default"), (after, "plansOnly")]
    ):
        counts = [r[mode]["requests"] for r in receipts]
        totals.append(sum(counts))
        cells = "".join(f"<td>{n}</td>" for n in [*counts, sum(counts)])
        rows.append(f'<tr><th scope="row">{esc(name)}</th>{cells}</tr>')
    assert totals == [3, 3, 1]
    data.update(
        lang="zh-CN" if zh else "en", code=code, otherCode="en" if zh else "zh-CN",
        font="noto-sc" if zh else "manrope",
        root=root, canonical=URL + ("zh/" if zh else ""), other="../" if zh else "zh/", repo=REPO,
        raw=REPO + "/blob/main/integrations/everos/demo/check-ins",
        release=REPO + "/releases/tag/" + RELEASE,
        setupURL=REPO + ("/blob/main/README.zh-CN.md#本地运行" if zh else "/tree/main/integrations/everos#run-the-fork"),
        baselineQuote=outputs["baseline"]["open"], answer=outputs["full"]["open"],
        oldCount=str(totals[0]), newCount=str(totals[-1]),
    )
    tokens = {k: esc(v) for k, v in data.items()}
    logo = (HERE / "wordmark.svg").read_text().replace("<svg ", '<svg aria-hidden="true" class="wordmark" ')
    tokens.update(
        chapters="\n".join(chapters), rows="\n".join(rows), timelineButtons="\n".join(buttons),
        columns="".join(f'<th scope="col">{t}</th>' for t in times), moments="\n".join(notes),
        features="\n".join(features), logo=logo,
    )
    page = re.sub(r"@@(\w+)@@", lambda m: tokens[m[1]], (HERE / "page.html").read_text())
    path = dest / "zh" if zh else dest
    path.mkdir(parents=True, exist_ok=True)
    (path / "index.html").write_text(page, encoding="utf-8")
    media = dest / "media"
    media.mkdir(exist_ok=True)
    for source, target in [
        (f"{code}-preview.png", f"desktop-{code}.png"),
        (f"social-{code}.jpg", f"rea-{code}.jpg"),
        (f"poster-{code}.png", f"poster-{code}.png"),
        (f"portrait-{code}.png", f"portrait-{code}.png"),
        (f"hero-{code}.jpg", f"film-wide-{code}.jpg"),
        (f"wall-{code}.jpg", f"film-tall-{code}.jpg"),
        (f"ReAlma-Demo-{code}-4x5.mp4", f"portrait-{code}.mp4"),
        (f"ReAlma-Demo-{code}-16x9.mp4", f"replay-{code}.mp4"),
        (f"ReAlma-Film-{code}-16x9.mp4", f"film-wide-{code}.mp4"),
        (f"ReAlma-Film-{code}-9x16.mp4", f"film-tall-{code}.mp4"),
    ]:
        if not (ASSETS / source).is_file() and draft:
            continue
        shutil.copyfile(ASSETS / source, media / target)


if __name__ == "__main__":
    dest = Path(sys.argv[1])
    for code in ("en", "zh"):
        render(dest, code, "--draft" in sys.argv)
    for name in ("story.js", "style.css", "mark.svg", "wordmark.svg", "try/index.html"):
        (dest / name).parent.mkdir(exist_ok=True)
        shutil.copyfile(HERE / name, dest / name)
    for directory in ("art", "type"):
        shutil.copytree(HERE / directory, dest / directory, dirs_exist_ok=True)
