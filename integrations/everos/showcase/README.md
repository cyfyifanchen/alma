# The illustrated replay

[English](https://cyfyifanchen.github.io/alma/) · [中文](https://cyfyifanchen.github.io/alma/zh/) · [Phone story](https://cyfyifanchen.github.io/alma/?view=short) · [Presentation mode](https://cyfyifanchen.github.io/alma/?view=focus)

The page follows one rescheduled review from morning to dusk. Select a time, use the left and right arrow keys on the timeline, or swipe across the scene on a phone. The scene and the embedded **Sample day** view stay in sync. A link with `?at=1330` or `?at=1730` opens directly at that check. The comparison also works without loading WebAssembly. [The player](https://cyfyifanchen.github.io/alma/#film) opens the 30-second recording in a format suited to the screen. [The short cut](https://cyfyifanchen.github.io/alma/#reel) opens the 15-second story directly.

The embedded view is compiled from the [Go component in desktop Settings](../../../desktop-native/internal/checkins/view.go). The browser runs this view with recorded synthetic data. It has no access to the user's Alma, account, chat history, memory store or model. [render.py](render.py) reads the saved scheduler counts and model outputs at build time. There are no analytics, remote fonts or third-party scripts.

## Static build

Use Bash, Python 3.10+, gzip and the Go toolchain specified in [desktop-native/go.mod](../../../desktop-native/go.mod). From the repository root, build into a fresh directory. Serve it locally to test [English](http://127.0.0.1:8000/) and [Chinese](http://127.0.0.1:8000/zh/).

```bash
export BUILD_DIR="$(mktemp -d)"
export PUBLIC_DIR="$BUILD_DIR/public"
integrations/everos/showcase/build.sh "$PUBLIC_DIR"
python3 integrations/everos/showcase/offline.py "$PUBLIC_DIR" "$BUILD_DIR/Alma-EverOS-EP03-offline.html"
python3 -m http.server 8000 --directory "$PUBLIC_DIR" --bind 127.0.0.1
```

The offline file bundles the read-only Go example, its WebAssembly runtime, synthetic records and license notices. Open it in a modern browser. Changing languages works offline. The link to the full comparison opens the site only when clicked.

To check the built site with Chrome and the repository’s Playwright dependency, run `node integrations/everos/showcase/check.mjs http://127.0.0.1:8000/` in a second terminal. It exercises the timeline, language links, scheduler totals and both player modes on desktop and mobile.

## Native screenshots

With Alma’s usual Go desktop dependencies installed, run the Settings tests. The harness opens a temporary profile and a local HTTP test server with the recorded response. It clicks the native controls and exports English and Chinese shots for both themes, plus the two light-mode previews.

```bash
export ALMA_CHECKIN_SHOTS="$(mktemp -d)"
(cd desktop-native && TZ=Asia/Shanghai go test -count=1 ./internal/app -run '^TestEverOS')
```

## Capture the story and the application

Keep the local server running. In a second terminal at the repository root, use the Node dependencies, Chrome and FFmpeg with H.264 support. The scripts accept only a loopback server. The output folder is separate from the [published files](../demo/check-ins/).

```bash
export RECORDINGS="$(mktemp -d)"
for language in en zh; do
  for aspect in 9x16 4x5 16x9; do
    node integrations/everos/showcase/capture.mjs http://127.0.0.1:8000/ "$RECORDINGS" "$language" "$aspect"
  done
done
node integrations/everos/showcase/cards.mjs http://127.0.0.1:8000/ "$RECORDINGS"
for language in en zh; do
  ffmpeg -i "$RECORDINGS/Alma-EverOS-EP03-$language-9x16.mp4" -frames:v 1 -q:v 2 "$RECORDINGS/reel-$language.jpg"
done
```

- **9:16** is a 15-second recording of `?view=short`, a phone layout of the three illustrated scenes. The final count comes from the recorded scheduler events. The [reel posters](art/) are the first frames, for browsers that block playback on a fresh visit.
- **16:9 and 4:5** are separate 30-second recordings of `?view=focus`. They show the running WebAssembly view, the original model outputs, a cancellation and the generation counts. Every interaction uses the browser. Static moments hold a frame for reading. The cursor and tap ring are added for visibility. There is no audio. The GIF selects eight moments from the landscape recording.
- **Stills** include 1800 × 840 README artwork, a 1280 × 640 sharing image, and a 1080 × 1350 cover and three-panel comparison in each language. [cards.mjs](cards.mjs) uses [the bilingual captions](print.json) and [original counts](../../../desktop-native/internal/checkins/samples/). These are editorial illustrations. The application screenshots come from the native tests above.

## Artwork and fonts

The original seaside illustrations were generated for this independent fork with OpenAI image generation. The [desktop crops](../../../desktop-native/internal/checkins/scenes/) ship inside the app. [The web artwork](art/) and [font files and notices](type/) are served locally. The browser uses EB Garamond, Manrope and a subset of Noto Serif SC under the SIL Open Font License. Upstream sources are [EB Garamond](https://github.com/google/fonts/tree/main/ofl/ebgaramond), [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) and [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc).

The checked-in fonts work without a build step. After changing Chinese display text, regenerate the subset with `fonttools[woff]` and the Noto Serif SC variable TTF.

```bash
python3 integrations/everos/showcase/subset.py "$NOTO_SERIF_SC_TTF"
```
