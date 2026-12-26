<p align="right"><a href="README.md">简体中文</a> &nbsp;·&nbsp; <strong>English</strong></p>

[![Re:Alma · “Morning.” A day by the sea.](integrations/everos/demo/check-ins/hero-en.jpg)](https://cyfyifanchen.github.io/alma/)

<p align="center">
  <a href="https://cyfyifanchen.github.io/alma/#reel"><b>Watch the 24s film</b></a> &nbsp; · &nbsp;
  <a href="https://cyfyifanchen.github.io/alma/#try">Try the replay</a> &nbsp; · &nbsp;
  <a href="https://cyfyifanchen.github.io/alma/#film">30s screen recording</a> &nbsp; · &nbsp;
  <a href="#try-it">Run locally</a> &nbsp; · &nbsp;
  <a href="https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep05">Media kit</a>
</p>

I built **Re:Alma** on [@yetone’s Alma](https://github.com/yetone/alma) and connected it to [EverOS](https://github.com/EverMind-AI/EverOS). This is an independent fork.

When I move a meeting to 11, I only want to say it once. If I cancel it later, once should be enough, too.

[**09:30**](https://cyfyifanchen.github.io/alma/#try)　I said “Morning.” in a new chat. She found the updated time, my usual three report columns and the line in our handbook that says which payments count.

[**13:30**](https://cyfyifanchen.github.io/alma/?at=1330#try)　I’d cancelled the review at 10:05. With **Plans only** on, the afternoon check stopped before it reached the model.

[**17:30**](https://cyfyifanchen.github.io/alma/?at=1730#try)　Another new chat. “Back at my desk.” The cancelled review stayed cancelled.

This is an independent source preview. The replay uses ten days of synthetic chats. No messages were sent.

## Before and after

[Original Alma](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111) already has memory, search and scheduled check-ins. What changed here is the context of the default personal check-in. At 09:30, the original snapshot contained just the new chat. The EverOS snapshot also included the rescheduled plan, a reporting preference and a section from the Metrics handbook.

The local Qwen3-4B model returned `(no output)` for the original. Here’s its reply with EverOS.

> Growth review at 11 AM — let’s confirm: should we include the “settled payments only” filter from the Metrics handbook as you’d prefer?

<details>
<summary>Inspect all four input snapshots and both languages</summary>

Each configuration used a separate SQLite history. The model had no tools, calendar or independent search. In a separate Chinese run the original response mentioned a requirements document absent from the input. One reply can change with the language, model or prompt.

[English readout](integrations/everos/demo/check-ins/readout-en.json) · [Chinese readout](integrations/everos/demo/check-ins/readout-zh.json) · [Method](integrations/everos/demo/check-ins/README.md#two-measurements)

</details>

Silence can still take a model call. The new **Plans only** switch, off by default, checks for an open plan before requesting a generation. In a separate scheduler replay, original Alma and standard EverOS each requested three generations. Plans only requested one.

<details>
<summary>Inspect the requests at each check</summary>

| Configuration | 09:30 · New chat | 13:30 · After cancellation | 17:30 · Another chat | Total |
| --- | ---: | ---: | ---: | ---: |
| Original Alma | 1 | 1 | 1 | 3 |
| EverOS, standard | 1 | 1 | 1 | 3 |
| **EverOS, Plans only** | **1** | **0** | **0** | **1** |

The user cancelled at 10:05. The [scheduler replay](integrations/everos/replay/dispatch.ts.in) counted `generate_response` events on a local test socket. It made no paid calls. These are [counts for one example](desktop-native/internal/checkins/samples/), with no estimate of typical cost savings or notification volume.

</details>

## See what she remembered

Open **Settings → Check-ins → My chat → Preview now** to see the plan, preference and handbook passage that could shape the next check-in. The preview shows its search scope and clears after a minute. It can sync enabled local memory without asking the model or sending a message.

[![The Plans only switch and three sources in Alma’s native Settings, rendered with a recorded test response.](integrations/everos/demo/check-ins/en-preview.png)](integrations/everos/demo/check-ins/en-preview.png)

Choose **Sample day** to explore without an account or a model. [Morning](integrations/everos/demo/check-ins/en-open.png) · [After cancellation](integrations/everos/demo/check-ins/en-cancel.png) · [Another chat](integrations/everos/demo/check-ins/en-restart.png)

## What EverOS adds

- **[Editable Markdown](integrations/everos/README.md#edit-memory-and-documents)** lets you add, list, search, correct and delete notes. Edit the `Content` section directly and keep the original chat intact.
- **[Local storage](integrations/everos/bridge.py)** keeps text in Markdown, tracks sources, versions and deletions in SQLite, and uses LanceDB for local lexical retrieval.
- **[Reflection](integrations/everos/reflection.py)** takes revisions you select, keeps the newest one active and archives earlier versions. That retires the old meeting time in the example.
- **[Workspace knowledge base](integrations/everos/runtime.py)** brings in a relevant section of an imported Markdown handbook. A document alone cannot trigger a check-in.
- **[Proactive follow-up](electron/personal/checkInMemory.ts)** ranks plans by time and handles recognized rescheduling, cancellations, completions, opt-outs and unanswered nudges.

<details>
<summary>A day by the sea · Film, recordings and artwork</summary>

[![Selections from the recording of the three checks](integrations/everos/demo/check-ins/demo-en.gif)](https://cyfyifanchen.github.io/alma/#film)

[Vertical film](integrations/everos/demo/check-ins/ReAlma-Film-en-9x16.mp4) · [Wide film](integrations/everos/demo/check-ins/ReAlma-Film-en-16x9.mp4) · [15s story](integrations/everos/demo/check-ins/ReAlma-Story-en-9x16.mp4) · [Three scenes](integrations/everos/demo/check-ins/compare-en.jpg) · [Portrait demo](integrations/everos/demo/check-ins/ReAlma-Demo-en-4x5.mp4) · [Wide demo](integrations/everos/demo/check-ins/ReAlma-Demo-en-16x9.mp4) · [Offline sample and media kit](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep05)

The original seaside illustrations return in **A day by the sea**, a 24-second film with an original score and a passing train. The silent 30-second recording shows the running Go view, saved model responses and scheduler counts. [Production notes](integrations/everos/showcase/)

</details>

## Try it

**No installation** · [Open the sample](https://cyfyifanchen.github.io/alma/#try) and select 13:30, then 17:30. The browser runs the [same Go view](desktop-native/internal/checkins/view.go) as desktop Settings and reads only the public test records.

**From source** · The [setup guide](integrations/everos/README.md) covers dependencies, an isolated profile, memory commands and the comparison. Once the dependencies and pinned EverOS checkout are ready, run these commands from the repository root.

```sh
export ALMA_EVEROS_OWNER=synthetic
integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof"
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof-zh"
```

**Scope and privacy** · This is a source preview. The upstream installer does not include it. EverOS and Plans only are opt-in. Custom prompts and the existing schedule remain in place. The bridge reads eligible messages from participating personal conversations, within one owner and workspace. It does not bulk-import history. Local files are plaintext. Selected text can reach the model configured in Alma during a real check-in. English and Chinese rules can miss or confuse plans. Keep exact deadlines in a calendar.

[Reproduce the measurements](integrations/everos/demo/check-ins/README.md) · [EP01 memory comparison](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [Original build and test notes](https://github.com/cyfyifanchen/alma/blob/395ab873e0a037cddbe57c071395e7cd45655111/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
