[![Re:Alma · “Morning.” A day by the sea.](hero-en.jpg)](https://cyfyifanchen.github.io/alma/)

[Play the film](https://cyfyifanchen.github.io/alma/#reel) · [Try the example](https://cyfyifanchen.github.io/alma/#try) · [中文发布页](https://cyfyifanchen.github.io/alma/zh/) · [Media kit](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep05) · [Social copy](POSTS.md) · [Source setup](../../README.md)

## A day by the sea

At 09:30 Alma finds a rescheduled review in a previous chat. At 10:05 the user cancels. Follow the same fictional review into the [afternoon](https://cyfyifanchen.github.io/alma/?at=1330#try) and [evening](https://cyfyifanchen.github.io/alma/?at=1730#try). The optional **Plans only** check happens before a generation request.

| Format | English | 中文 |
| --- | --- | --- |
| Film · 24s · 1080 × 1920 | [Vertical](ReAlma-Film-en-9x16.mp4) | [竖版发布片](ReAlma-Film-zh-9x16.mp4) |
| Film · 24s · 1920 × 1080 | [Landscape](ReAlma-Film-en-16x9.mp4) | [横版发布片](ReAlma-Film-zh-16x9.mp4) |
| Story · 15s · 1080 × 1920 | [Silent story](ReAlma-Story-en-9x16.mp4) | [无声竖版故事](ReAlma-Story-zh-9x16.mp4) |
| Transcript for the 24s film | [English](ReAlma-Film-en.srt) | [中文](ReAlma-Film-zh.srt) |
| Recording · 30s · 1080 × 1350 | [Portrait](ReAlma-Demo-en-4x5.mp4) | [竖版实录](ReAlma-Demo-zh-4x5.mp4) |
| Recording · 30s · 1920 × 1080 | [Watch](https://cyfyifanchen.github.io/alma/#film) · [Download](ReAlma-Demo-en-16x9.mp4) | [播放](https://cyfyifanchen.github.io/alma/zh/#film) · [横版实录](ReAlma-Demo-zh-16x9.mp4) |
| Artwork | [Three scenes](compare-en.jpg) · [Cover](cover-en.jpg) · [Story](wall-en.jpg) · [Link preview](social-en.jpg) | [三格对比](compare-zh.jpg) · [封面](cover-zh.jpg) · [竖屏海报](wall-zh.jpg) · [分享卡片](social-zh.jpg) |
| Native Settings | [Preview](en-preview.png) · [09:30](en-open.png) · [13:30](en-cancel.png) · [17:30](en-restart.png) | [预览](zh-preview.png) · [早晨](zh-open.png) · [午后](zh-cancel.png) · [傍晚](zh-restart.png) |

The **film** is an interpretation of the synthetic scenario, with an original piano and string score, an illustrated seaside town and a [train crossing the bay](../../showcase/film/). The shorter **story** preserves the original illustrated three-stop timeline. The [eight-second train loop](../../showcase/art/rail.mp4) is silent. The **recording** uses the running Go WebAssembly view, saved model outputs and scheduler counts. The [capture script](../../showcase/capture.mjs) adds a pointer or tap ring and holds frames for reading.

[Alma’s native MyGo tests](../../../../desktop-native/internal/app/settings_checkins_test.go) render the desktop PNGs. A local test server supplies the recorded **My chat** preview. No private profile or live provider session is shown. No messages were delivered.

## What the fixture does

All dates are in December 2026, Asia/Shanghai. [The fixture](../../replay/fixture.ts.in) controls time and identifiers. The three chats share a synthetic workspace.

| Time | Event |
| --- | --- |
| Dec 15 | The user prefers separate columns for visits, signups and payments. The review is initially scheduled for Dec 24 at 10 AM. |
| Dec 18 | The review moves to Dec 25 at 11 AM. The full variant runs Reflection on the two selected revisions and imports a short Markdown handbook. |
| Dec 25, 08:05 | A new main chat starts with “Morning.” or “早。” |
| 09:30 | The full preview selects the rescheduled plan, reporting preference and the handbook rule about settled payments. |
| 10:05 | The user cancels the growth review. |
| 13:30 | Plans only skips before the scheduler requests a generation. |
| 17:30 | Another chat has started. The cancellation is still effective. |

The test also edits and deletes the mirrored preference, confirms it stays out of retrieval when the source thread reopens and checks that the original Alma message is still present.

## Two measurements

**1. Context and model response.** The original [395ab87](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111), rules only, Markdown and full configurations each use a fresh SQLite history. The full configuration adds the handbook and an explicitly selected revision pair. The script preattaches each numbered snapshot to its own prompt. It runs the same local MLX Qwen3-4B-Instruct-2507 4-bit model with greedy decoding, a 160-token limit and no tools. This comparison tests the supplied context. It cannot establish how a complete app with search or different models will respond. The English readout asks about the handbook rule. The Chinese one offers to start a draft. No work is performed on the user’s behalf.

- [English input, snapshots, prompt and model output](readout-en.json)
- [Chinese input, snapshots, prompt and model output](readout-zh.json)

The Chinese original readout mentions a requirements document that never appeared in the input. The English original returned a quiet marker. We publish both. The raw strings include localized variants of the quiet marker. Their appearance on a delivery channel was not tested.

**2. Scheduler decisions.** The [dispatch probe](../../replay/dispatch.ts.in) calls Alma’s Node `CronService.runJobNow` at controlled times and records `generate_response` frames on a counting socket. It compares unmodified preparation, the fork with the switch off, and the same fork with the switch on. No external model is called here. The first two send one frame per check. The opt-in switch sends one, then zero and zero. These are generation requests in a specific replay. They do not measure token cost, user satisfaction, notification frequency or general accuracy. A [Go scheduler test](../../../../server-go/internal/cron/checkin_test.go) separately checks that a skip creates no side thread or delivery.

| Scenario | Original receipt | EverOS standard and Plans only |
| --- | --- | --- |
| English | [Original](../../../../desktop-native/internal/checkins/samples/baseline-dispatch.json) | [Full](../../../../desktop-native/internal/checkins/samples/full-dispatch.json) |
| 中文 | [原版](../../../../desktop-native/internal/checkins/samples/zh-baseline-dispatch.json) | [两种模式](../../../../desktop-native/internal/checkins/samples/zh-full-dispatch.json) |

## Reproduce the measurements

1. [Install the dependencies and pinned EverOS checkout](../../README.md#install-in-a-disposable-checkout).
2. [Run the scheduler comparison and compare all four JSON receipts byte for byte](../../README.md#measure-generation-requests).
3. Optionally [run both languages with the local model](../../README.md#optional-local-model-readout). Exact words can change across runtimes.
4. [Rebuild the standalone view and regenerate recordings](../../showcase/README.md).

[EP03 archive](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep03) · [Original EP01 memory comparison](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [Attribution and license](../../../../LICENSE)
