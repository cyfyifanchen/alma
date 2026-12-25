# Re:Alma · Film

[Watch in English](https://cyfyifanchen.github.io/alma/#reel) · [中文版](https://cyfyifanchen.github.io/alma/zh/#reel) · [Screen recording](https://cyfyifanchen.github.io/alma/#film) · [Test records](../../demo/check-ins/README.md#two-measurements)

The 24-second release film follows a fictional growth review. It uses a separate composition for each language and aspect ratio. [compose.mjs](compose.mjs) draws the vector letters, animated type and editorial cuts at 30 fps. [plates.metal](plates.metal) renders a red filter and ten glass plates with refraction and reflections. The portrait and evening scene remain still. The original instrumental score [Glass](Glass.flac) was made with OpenAI Sound for this film. The two strikes match the points in the wordmark. There is no narration.

| Time | Picture |
| --- | --- |
| 0–2.4s | The portrait and the wordmark appear. |
| 2.4–4.8s | The new chat contains one greeting. |
| 4.8–11.4s | The review moves from Dec 24, 10 AM to Dec 25, 11 AM. The three report columns return with the handbook’s settled-payments rule. |
| 11.4–14s | The user cancels the review at 10:05. |
| 14–20.4s | The afternoon and evening checks skip generation. The scheduler comparison shows three requests for the original and one with Plans only enabled in this replay. |
| 20.4–24s | Two points and the Re:Alma signature close the film. |

## Rebuild

Use the repository’s Node dependencies, Python 3 with `fonttools[woff]`, Bash and FFmpeg with libx264 and AAC. The Metal version also requires macOS, a Metal GPU and Apple’s command line developer tools. The script writes to a separate empty directory. Run from the repository root.

```bash
# Fast contact sheets from the lower-resolution optical study bundled with the site.
bash integrations/everos/showcase/film/build.sh "$(mktemp -d)" portable --proof

# Full 1620 × 1620 ray trace, 1080-square loop and four 1080p films.
export FILM_OUT="$(mktemp -d)"
bash integrations/everos/showcase/film/build.sh "$FILM_OUT" metal
```

Use `portable` without `--proof` for finished cuts on systems without Metal. That path decodes the 848-square study. To change only the type and cuts, keep the existing frames and static faces and run one composition again.

```bash
node integrations/everos/showcase/film/compose.mjs zh 9x16 \
    "$FILM_OUT/plates" "$FILM_OUT/faces" "$FILM_OUT"
```

This build is separate from the [interactive view and its recordings](../README.md). Building the site or desktop app never invokes the film renderer.
