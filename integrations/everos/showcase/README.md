# Re:Alma

[Watch with Suno](https://cyfyifanchen.github.io/alma/film/en.html) · [Coastal archive](https://cyfyifanchen.github.io/alma/#reel) · [Screen recording](https://cyfyifanchen.github.io/alma/#film) · [Interactive replay](https://cyfyifanchen.github.io/alma/#try) · [中文](https://cyfyifanchen.github.io/alma/zh/) · [Presentation view](https://cyfyifanchen.github.io/alma/?view=focus)

Select a time, press the left or right arrow keys on the timeline, or swipe across a scene on a phone. The scene and the embedded **Sample day** view stay in sync. A link with `?at=1330` or `?at=1730` opens directly at that check. Each film has its own **Copy link** action. Direct links open quietly, with a poster if autoplay is blocked.

The browser runs the [Go component from desktop Settings](../../../desktop-native/internal/checkins/view.go) against public synthetic data. The example has no access to an Alma account, private chats, memory store or provider. [render.py](render.py) uses saved scheduler counts and model outputs to render the text comparison at build time. No analytics, remote fonts or third-party scripts are loaded. The artwork and comparison can be viewed without starting WebAssembly. The embedded runtime loads on approach or when requested. The train loop respects reduced motion and data saver settings where supported.

## Static build

Use Bash, Python 3.10+, gzip and the Go toolchain from [desktop-native/go.mod](../../../desktop-native/go.mod). Build into an empty directory. Run the following from the repository root.

```bash
export BUILD_DIR="$(mktemp -d)"
export PUBLIC_DIR="$BUILD_DIR/public"
integrations/everos/showcase/build.sh "$PUBLIC_DIR"
python3 integrations/everos/showcase/offline.py "$PUBLIC_DIR" "$BUILD_DIR/ReAlma-offline.html"
python3 -m http.server 8000 --directory "$PUBLIC_DIR" --bind 127.0.0.1
```

Visit [English](http://127.0.0.1:8000/) or [Chinese](http://127.0.0.1:8000/zh/). The standalone HTML file contains the read-only Go example, its runtime, synthetic records and license notices. Language switching works offline. Opening the full comparison link requires a connection.

With Chrome and the repository’s Playwright dependency installed, open a second terminal. The checks cover the two-way timeline, model request totals, lazy loading, film selection, share links, sound controls and reduced motion. The optional WebKit check needs Playwright's matching WebKit build.

```bash
node integrations/everos/showcase/check.mjs http://127.0.0.1:8000/
node integrations/everos/showcase/check.mjs http://127.0.0.1:8000/ webkit
node integrations/everos/showcase/check-weekly.mjs http://127.0.0.1:8000/
node integrations/everos/showcase/check-weekly.mjs http://127.0.0.1:8000/ webkit
```

## Native screenshots

The Settings tests open a temporary profile and a local HTTP server serving the recorded response. They operate the native controls and export English and Chinese shots in both themes, plus two light-mode previews.

```bash
export ALMA_CHECKIN_SHOTS="$(mktemp -d)"
(cd desktop-native && TZ=Asia/Shanghai go test -count=1 ./internal/app -run '^TestEverOS')
```

## Recordings and print artwork

Keep the server running. Use the Node dependencies, Chrome and FFmpeg with H.264 support. The scripts require a loopback build with public sample data.

```bash
export RECORDINGS="$(mktemp -d)"
for language in en zh; do
  for aspect in 4x5 16x9 9x16; do
    node integrations/everos/showcase/capture.mjs http://127.0.0.1:8000/ "$RECORDINGS" "$language" "$aspect"
  done
done
node integrations/everos/showcase/cards.mjs http://127.0.0.1:8000/ "$RECORDINGS"
```

- The silent, 30-second recordings show the working Go example, both model outputs, cancellation and request counts. The capture script adds a cursor or touch ring and holds frames for reading. The GIF selects moments from the landscape cut.
- The [bilingual cards](print.json) use [the scheduler receipts](../../../desktop-native/internal/checkins/samples/). Each language has a README image (1800 × 840), link preview (1280 × 640), feed cover and three-scene panel (1080 × 1350). The launch film renderer exports separate story posters (1080 × 1920).
- The silent 15-second cut uses the phone timeline at `?view=short`. The published cut preserves the [original illustrated recording](https://github.com/cyfyifanchen/alma/tree/688ca80f3264b37977b84a6226e6ff35a5905b08/integrations/everos/showcase).
- The 24-second launch film has an [independent motion and audio build](film/). The [published assets](../demo/check-ins/) distinguish the film, recordings, native screenshots and test records.

## Artwork and fonts

The current morning, noon and evening scenes use the train, conservatory and harbor illustrations in [art](art/). The weekly report has [separate wide and portrait artwork](../demo/weekly/tide/). The films and earlier screen recordings retain their original illustrations. The web replay and Settings use the same sample data.

The original seaside illustrations were generated for this independent fork with OpenAI image generation. The [desktop crops](../../../desktop-native/internal/checkins/scenes/) ship inside the app. [The web artwork](art/) and [font files and notices](type/) are served locally. The browser uses EB Garamond, Manrope and a subset of Noto Serif SC under the SIL Open Font License. Upstream sources are [EB Garamond](https://github.com/google/fonts/tree/main/ofl/ebgaramond), [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) and [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc).

The checked-in fonts work without a build step. After changing Chinese display text, regenerate the subset with `fonttools[woff]` and the Noto Serif SC variable TTF.

```bash
python3 integrations/everos/showcase/subset.py "$NOTO_SERIF_SC_TTF"
```

## Weekly report

[Watch with Suno](https://cyfyifanchen.github.io/alma/film/en.html), [open the earlier film](https://cyfyifanchen.github.io/alma/weekly/#film) or [change the saved decision](https://cyfyifanchen.github.io/alma/weekly/#try). The renderer copies the public films and interactive example from [the weekly report folder](../demo/weekly/). The [replay guide](../demo/weekly/study/README.md) covers the synthetic orders, model outputs, limitations and local checks.

## Launch film

[What you said last week](https://cyfyifanchen.github.io/alma/film/en.html) follows the Markdown-only run. The desktop and mobile compositions share the same 24-second timeline. [Open the Chinese player](https://cyfyifanchen.github.io/alma/film/) or [check the evidence and MP4s](../demo/film/README.md). The site build copies the public player and both cuts from `../demo/film/` into `film/`. Music comes from the official [Suno player](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1). The video files play independently with ambient sound. The site build, chapters, captions and local data checks need no Suno connection.

Run `node --test integrations/everos/demo/film/film.test.cjs` from the repository root to check the media, captions and source claims.
