# Build the public replay

The [published article](https://cyfyifanchen.github.io/alma/) wraps the same [Go component](../../../desktop-native/internal/checkins/view.go) as **Settings → Check-ins → Sample day**. The WebAssembly build contains the sample, its public records, rendering dependencies and locale data. It excludes Alma’s running application, account, API client and memory store. The article has no analytics or third-party scripts. It reads the published counts and model outputs at build time.

## Static build

Use Bash, Python 3.10+, gzip, and the Go version in [desktop-native/go.mod](../../../desktop-native/go.mod). Run from the repository root. The destination must be empty. To test the build, serve it locally and visit [the English page](http://127.0.0.1:8000/) or [the Chinese page](http://127.0.0.1:8000/zh/).

```bash
export BUILD_DIR="$(mktemp -d)"
export PUBLIC_DIR="$BUILD_DIR/public"
integrations/everos/showcase/build.sh "$PUBLIC_DIR"
python3 integrations/everos/showcase/offline.py "$PUBLIC_DIR" "$BUILD_DIR/Alma-EverOS-EP02-offline.html"
python3 -m http.server 8000 --directory "$PUBLIC_DIR" --bind 127.0.0.1
```

The offline HTML bundles Go’s WebAssembly runtime, compressed code, the recorded synthetic data and notices. Open the file in a modern browser to use the sample. The comparison link opens the public site only when clicked.

## Native screenshots

Use Alma’s regular Go desktop build dependencies. The harness runs with the recorded data, a temporary settings profile and a local HTTP test server. It clicks controls in the real application view. No user profile is read. It exports both languages and both themes for the timeline, plus light-mode previews.

```bash
export ALMA_CHECKIN_SHOTS="$(mktemp -d)"
(cd desktop-native && TZ=Asia/Shanghai go test -count=1 ./internal/app -run '^TestEverOS')
```

## Portrait comparisons

From the repository root, use the Node dependencies and Chrome. The following command renders both 1080 × 1350 PNGs offline. It reads the exact model replies and the independent scheduler counts from the published JSON files, then adds a QR code linking to the corresponding English or Chinese demo.

```bash
export COMPARISONS="$(mktemp -d)"
node integrations/everos/showcase/comparison.mjs "$COMPARISONS"
```

## Screen recordings and link cards

Keep the local server running and use a second terminal at the repository root. Install the repository’s Node dependencies, Chrome and FFmpeg with H.264 support. These scripts accept a loopback server. All four recordings last 30 seconds at 30 fps. The player renders a real browser frame for each interaction. Still periods are held and the visible cursor follows the automated mouse. There is no voice track.

```bash
export RECORDINGS="$(mktemp -d)"
for language in en zh; do
  for aspect in 16x9 4x5; do
    node integrations/everos/showcase/capture.mjs http://127.0.0.1:8000/ "$RECORDINGS" "$language" "$aspect"
  done
done
node integrations/everos/showcase/cards.mjs http://127.0.0.1:8000/ "$RECORDINGS"
```

The 2:1 link cards render a separate headline layout around a live instance of the sample. [Published assets and test scope](../demo/check-ins/) include the source of each screenshot and recording.
