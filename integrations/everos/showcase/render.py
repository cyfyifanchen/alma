"""Build the public demos and the film player from checked-in assets."""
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
RELEASE = "alma-everos-ep06"
SHANGHAI = timezone(timedelta(hours=8))
esc = html.escape

SUN = '<circle cx="12" cy="12" r="4.4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3 20 4"/>'
MORNING = '<path d="M1 17h22m-17 4h12m-12-4a6 6 0 0 1 12 0M12 2v5M4 8l2 2m14-2-2 2M1 13h2m18 0h2"/>'
MOON = '<path d="M21 14a9.4 9.4 0 0 1-12-12 9.7 9.7 0 1 0 12 12Z"/>'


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
    times = [
        datetime.fromisoformat(row["at"].replace("Z", "+00:00")).astimezone(SHANGHAI).strftime("%H:%M")
        for row in after
    ]
    assert [r["preview"]["reason"] for r in after] == ["ready", "cancelled", "cancelled"]
    chapters, buttons, notes, features = [], [], [], []
    for index, (head, description) in enumerate(data.pop("nextSteps")):
        hidden = " hidden" if index else ""
        notes.append(
            f'<div class="moment"{hidden}><h2>{esc(head)}</h2>'
            f'<p>{esc(description)}</p></div>'
        )
    for i, (title, note) in enumerate(data.pop("features")):
        features.append(
            f'<details name="memory"{" open" if i == 0 else ""}><summary>{esc(title)}</summary>'
            f'<p>{esc(note)}</p></details>'
        )
    shorts = data.pop("shorts")
    totals = dict(
        before=sum(row["default"]["requests"] for row in before),
        after=sum(row["plansOnly"]["requests"] for row in after),
    )
    assert list(totals.values()) == [3, 1]
    assert sum(r["default"]["requests"] for r in after) == 3
    parts = data.pop("chapters")
    assert len(parts) == len(times) == 3
    for i, (head, body, end, label) in enumerate(parts):
        tag = "h1" if not i else "h2"
        hidden = " hidden" if i else ""
        pressed = "false" if i else "true"
        icon = [MORNING, SUN, MOON][i]
        sep = "" if zh else " "
        line, endline = [esc(text.format(**totals)) for text in shorts[i]]
        chapters.append(
            f'<div class="chapter"{hidden}><{tag}>{esc(head)}</{tag}>'
            f'<p data-line="{line}" data-end="{endline}">{esc(body)}{sep}<span>{esc(end)}</span></p></div>'
        )
        buttons.append(
            f'<button type="button" data-time="{times[i].replace(":","")}" aria-pressed="{pressed}" aria-label="{times[i]} · {esc(label)}">'
            f'<svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>{times[i]}</button>'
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
        font="noto-sc" if zh else "eb-garamond",
        root="../" if zh else "./", canonical=URL + ("zh/" if zh else ""),
        other="../" if zh else "zh/", repo=REPO,
        siteName=URL.removeprefix("https://") + ("zh/" if zh else ""),
        raw=REPO + "/blob/main/integrations/everos/demo/check-ins",
        release=REPO + "/releases/tag/" + RELEASE,
        screening="film/" if zh else "film/en.html",
        setupURL=REPO + ("/blob/main/README.md#本地运行" if zh else "/tree/main/integrations/everos#run-the-fork"),
        baselineQuote=outputs["baseline"]["open"], answer=outputs["full"]["open"],
    )
    tokens = {k: esc(v) for k, v in data.items()}
    tokens.update(
        oldCount=str(totals["before"]), newCount=str(totals["after"]),
        moments="\n".join(notes), features="\n".join(features),
        chapters="\n".join(chapters), rows="\n".join(rows), timelineButtons="\n".join(buttons),
        columns="".join(f'<th scope="col">{t}</th>' for t in times),
    )
    page = re.sub(r"@@(\w+)@@", lambda m: tokens[m[1]], (HERE / "page.html").read_text())
    path = dest / "zh" if zh else dest
    path.mkdir(parents=True, exist_ok=True)
    (path / "index.html").write_text(page, encoding="utf-8")
    media = dest / "media"
    media.mkdir(exist_ok=True)
    for source, target in [
        (f"{code}-preview.png", f"desktop-{code}.png"),
        (f"social-{code}.jpg", f"seaside-{code}.jpg"),
        (f"poster-{code}.png", f"poster-{code}.png"),
        (f"portrait-{code}.png", f"portrait-{code}.png"),
        (f"wall-{code}.jpg", f"film-tall-{code}.jpg"),
        (f"hero-{code}.jpg", f"film-wide-{code}.jpg"),
        (f"ReAlma-Film-{code}-9x16.mp4", f"film-tall-{code}.mp4"),
        (f"ReAlma-Film-{code}-16x9.mp4", f"film-wide-{code}.mp4"),
        (f"ReAlma-Demo-{code}-4x5.mp4", f"portrait-{code}.mp4"),
        (f"ReAlma-Story-{code}-9x16.mp4", f"short-{code}.mp4"),
        (f"ReAlma-Demo-{code}-16x9.mp4", f"replay-{code}.mp4"),
    ]:
        if not (ASSETS / source).is_file() and draft:
            continue
        shutil.copyfile(ASSETS / source, media / target)


if __name__ == "__main__":
    dest = Path(sys.argv[1])
    for code in ("en", "zh"):
        render(dest, code, "--draft" in sys.argv)
    for name in ("story.js", "style.css", "mark.svg", "try/index.html"):
        (dest / name).parent.mkdir(exist_ok=True)
        shutil.copyfile(HERE / name, dest / name)
    for directory in ("art", "type"):
        shutil.copytree(HERE / directory, dest / directory, dirs_exist_ok=True)

    weekly = dest / "weekly"
    weekly.mkdir(exist_ok=True)
    shutil.copytree(ASSETS.parent / "weekly" / "tide", weekly / "tide", dirs_exist_ok=True)
    for name in ("index.html", "window.jpg", "weekly.jpg", "weekly-9x16.jpg", "weekly.mp4", "weekly-9x16.mp4"):
        shutil.copyfile(ASSETS.parent / "weekly" / name, weekly / name)

    for license_file in (ASSETS.parent / "weekly").glob("*-OFL.txt"):
        shutil.copyfile(license_file, weekly / license_file.name)

    # Only allow the public player and local film assets. Suno streams its own music.
    # Keep source tests, documentation, and local review artefacts out of Pages.
    film = dest / "film"
    film.mkdir(exist_ok=True)
    for name in (
        "index.html", "en.html", "film.css", "film.js",
        "mark.svg", "memory.png", "coast.jpg", "ui.woff2",
        "book.woff2", "title.woff2", "fonts.txt", "ReAlma-16x9.mp4",
        "ReAlma-X-4x5.mp4", "ReAlma.zh-CN.srt", "ReAlma.en.srt", "poster-16x9.jpg",
        "poster-4x5.jpg", "teaser.webp", "ReAlma.zh-CN.vtt", "ReAlma.en.vtt",
        "SHA256SUMS",
        "train.jpg",
        "train-tall.jpg",
        "harbor.jpg",
        "harbor-tall.jpg",
        "pool.jpg",
        "sunflowers.webp",
        "sunflowers-tall.webp",
        "pool-tall.webp",
        "coast-tall.webp",
        "ReAlma-Summer-4x3.mp4",
        "ReAlma-Summer-9x16.mp4",
        "summer-zh.jpg",
        "summer-en.jpg",
        "summer-teaser.webp",
        "ReAlma-Summer-4x5.mp4",
        "ReAlma-Summer-16x9.mp4",
        "summer-4x5-en.jpg",
        "summer-4x5-zh.jpg",
        "summer-9x16-en.jpg",
        "summer-9x16-zh.jpg",
        "SUMMER-SHA256SUMS",
    ):
        shutil.copyfile(ASSETS.parent / "film" / name, film / name)
