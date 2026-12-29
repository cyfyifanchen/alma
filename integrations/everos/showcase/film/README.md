# A day by the sea

[English film](https://cyfyifanchen.github.io/alma/#reel) · [中文发布片](https://cyfyifanchen.github.io/alma/zh/#reel) · [Silent recording](https://cyfyifanchen.github.io/alma/#film) · [Files and transcripts](../../demo/check-ins/)

The 24-second film follows a fictional growth review across three chats. A red local train bridges the morning greeting and the cancellation. The [30-second screen recording](../capture.mjs) shows the actual Go sample, saved outputs and request counts.

| Time | Scene |
| --- | --- |
| 0–4.37 s | A new chat begins with “Morning.” |
| 4.37–10.10 s | The train crosses the bay. Alma recalls the revised time and the report layout. |
| 10.10–14.90 s | The review is cancelled at 10:05. The 13:30 check skips generation. |
| 14.90–20.13 s | The cancellation holds across a new conversation at 17:30. |
| 20.13–24 s | The flower opens over the bay. |

The request counts come from a [separate local scheduler replay](../../demo/check-ins/README.md#two-measurements). Original Alma and standard EverOS each requested three generations. With the optional **Plans only** switch enabled, Alma requested one. The test delivered no messages.

## Artwork and motion

- The [three scenes and phone portrait](../art/) plus [the empty bay](bay.webp) are original illustrations made with OpenAI image generation. The character is fictional.
- [rail.mjs](rail.mjs) draws two electric cars, rotating wheels, overhead wires and bridge geometry in perspective. The still bay, moving light on the water and foreground handrail are separate layers. The eight-second loop also appears in the [memory section](https://cyfyifanchen.github.io/alma/#memory).
- [compose.mjs](compose.mjs) sets separate wide and vertical compositions, adds animated petals, gulls and stars, and exports the captions. [When the Clouds Part](When-Clouds-Part.flac) is the final 24-second mix. The piano and strings return to the opening phrase at dusk. The music, sea air and train sounds were made with OpenAI Sound. The [weekly report](../../demo/weekly/When-Clouds-Part.flac) uses a separate mix timed to its own cuts. The film contains no narration.
- The [flower](../mark.svg), [display fonts and their licenses](../type/) are local. The offline sample and desktop application do not depend on this renderer.

## Rebuild

Use Node.js with `@napi-rs/canvas` (tested with 0.1.88), FFmpeg with H.264 and AAC, and Python 3 with `fonttools[woff]`. From the repository root, choose a fresh directory for each run.

```bash
export FILM_OUT="$(mktemp -d)"
bash integrations/everos/showcase/film/build.sh "$FILM_OUT"
```

Add `--proof` after the output path to inspect contact sheets and selected frames before encoding the film. The build is local and writes only under that directory. It also exports the 1080p loop, `rail.mp4` at 720p and `rail.jpg` at 1600 × 900. Copy the latter two to `showcase/art/` to update the website.

A full build exports English and Chinese MP4s at 1920 × 1080 and 1080 × 1920, with 720 frames per film at 30 fps. `wall-*.jpg` are portrait posters. The SRT files transcribe on-screen text for both shapes. When changing Chinese copy, refresh the [font subset](../README.md#artwork-and-fonts) before rendering.
