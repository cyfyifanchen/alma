# Re:Alma

[Launch film](https://cyfyifanchen.github.io/alma/#reel) · [Screen recording](https://cyfyifanchen.github.io/alma/#film) · [Interactive replay](https://cyfyifanchen.github.io/alma/#try) · [中文](https://cyfyifanchen.github.io/alma/zh/) · [Presentation view](https://cyfyifanchen.github.io/alma/?view=focus)

Select a time, press the left or right arrow keys on the timeline, or swipe across a scene on a phone. The scene and the embedded **Sample day** view stay in sync. A link with `?at=1330` or `?at=1730` opens directly at that check. Each film has its own **Copy link** action. Direct links open quietly, with a poster if autoplay is blocked.

The browser runs the [Go component from desktop Settings](../../../desktop-native/internal/checkins/view.go) against public synthetic data. The example has no access to an Alma account, private chats, memory store or provider. [render.py](render.py) uses saved scheduler counts and model outputs to render the text comparison at build time. No analytics, remote fonts or third-party scripts are loaded. The artwork and comparison can be viewed without starting WebAssembly. The embedded runtime loads on approach or when requested. The glass loop respects reduced motion and data saver settings where supported.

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
  for aspect in 4x5 16x9; do
    node integrations/everos/showcase/capture.mjs http://127.0.0.1:8000/ "$RECORDINGS" "$language" "$aspect"
  done
done
node integrations/everos/showcase/cards.mjs http://127.0.0.1:8000/ "$RECORDINGS"
```

- The silent, 30-second recordings show the working Go example, both model outputs, cancellation and request counts. The capture script adds a cursor or touch ring and holds frames for reading. The GIF selects moments from the landscape cut.
- The [bilingual cards](print.json) use [the scheduler receipts](../../../desktop-native/internal/checkins/samples/). Each language has a README image (1800 × 864), link preview (1280 × 640), feed cover and three-scene panel (1080 × 1350) and story poster (1080 × 1920).
- The 24-second launch film has an [independent motion and audio build](film/). The [published assets](../demo/check-ins/) distinguish the film, recordings, native screenshots and test records.

## Art and type

The fictional adult portrait, optical still and evening scene were created for this edition with OpenAI image generation. The red filter in the motion sequence is a separate, procedural 3D object. [Desktop artwork](../../../desktop-native/internal/checkins/scenes/) ships in the native app. The [web art](art/), [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope), [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) and [SIL Open Font License notices](type/) are local. The two points in the custom [wordmark](wordmark.svg) recur in the [symbol](mark.svg) and the film.

After changing Chinese text, regenerate the display subset with `fonttools[woff]` and the Noto Sans SC variable TTF. The checked-in fonts work without this step.

```bash
python3 integrations/everos/showcase/subset.py "$NOTO_SANS_SC_TTF"
```
