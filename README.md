# Alma × EverOS

[简体中文](README.zh-CN.md) · **[Try the interactive demo](https://cyfyifanchen.github.io/alma/)** · [Watch 30 seconds](https://cyfyifanchen.github.io/alma/#film) · [Build from source](integrations/everos/README.md#run-the-fork)

I opened a new chat and said **“Morning.”** At the next scheduled check-in, Alma remembered I’d moved the growth review to 11 AM. It also found my reporting format and the payment rule in our handbook.

Then I cancelled the review. **The next two checks skipped the model entirely**, even after I switched chats again.

[![Step through 09:30, 13:30 and 17:30 in Alma’s Check-ins view. The rescheduled review is open at 09:30. After cancellation, Plans only sends zero generation requests at the remaining two checks.](integrations/everos/demo/check-ins/demo-en.gif)](https://cyfyifanchen.github.io/alma/)

[Landscape MP4](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep02/Alma-EverOS-EP02-en-16x9.mp4) · [Portrait MP4](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep02/Alma-EverOS-EP02-en-4x5.mp4) · [Screenshots and evidence](integrations/everos/demo/check-ins/) · [Offline demo and media kit](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep02)

This is an independent fork of [yetone’s Alma](https://github.com/yetone/alma), built with [EverOS](https://github.com/EverMind-AI/EverOS). Alma already has memory, search and scheduled check-ins. This fork changes **what the default personal check-in can bring forward, how you inspect its sources and when it can skip generation**. The story above is a controlled replay with synthetic conversations. No messages were delivered.

## Before and after

Same ten days of messages, same new chat, same local Qwen3-4B model. We gave it each version’s check-in snapshot at 09:30.

| | [Original Alma · 395ab87](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111) | Alma × EverOS |
| --- | --- | --- |
| Available context | The new conversation, “Morning.” | The greeting, updated 11 AM time, preferred columns and the relevant section of the Metrics handbook |
| Actual output | `(no output)` | Growth review at 11 AM — let’s confirm: should we include the “settled payments only” filter from the Metrics handbook as you’d prefer? |

[Save the 4:5 comparison](integrations/everos/demo/check-ins/compare-en.png) · [See all four variants and the exact inputs](integrations/everos/demo/check-ins/readout-en.json) · [Read the separate Chinese run](README.zh-CN.md)

The model had no tools, calendar or independent search in this readout. It would be a mistake to generalize one reply to everything the original app can do.

### Silence can still take a model call

A separate replay counted generation requests at the scheduler. **Plans only** is a new opt-in switch. It checks for an open plan before asking a model to respond.

| Configuration | 09:30 · New chat | 13:30 · After cancellation | 17:30 · Another chat | Total |
| --- | ---: | ---: | ---: | ---: |
| Original Alma | 1 | 1 | 1 | 3 |
| EverOS, standard | 1 | 1 | 1 | 3 |
| **EverOS, Plans only** | **1** | **0** | **0** | **1** |

The user cancelled at 10:05. The [scheduler replay](integrations/everos/replay/dispatch.ts.in) counted `generate_response` events on a local test socket. It made no paid calls. These are [counts for one example](desktop-native/internal/checkins/samples/), with no estimate of typical cost savings or notification volume.

## What changed in the app

Open **Settings → Check-ins** in a source build. Choose **Sample day** to explore the recorded example without a model or account. Choose **My chat → Preview now** to check the plan, preference and project reference that could shape a real check-in. The preview labels its search scope and clears after a minute. It can sync enabled local memory without asking the model or sending a message.

[![Alma Settings showing the new Plans only switch and three sources under Why now, rendered with a recorded API response.](integrations/everos/demo/check-ins/en-preview.png)](integrations/everos/demo/check-ins/en-preview.png)

[See the cancellation in dark mode](integrations/everos/demo/check-ins/en-cancel.png) · [See the following chat](integrations/everos/demo/check-ins/en-restart.png)

| Improvement | What you can do |
| --- | --- |
| [Editable Markdown](integrations/everos/README.md#edit-memory-and-documents) | Add, list, search, correct and delete a note locally. Edit the Markdown Content section without rewriting the original chat. |
| [Markdown + SQLite + LanceDB](integrations/everos/bridge.py) | Keep readable notes, track sources and deletions in SQLite, and use local lexical retrieval with LanceDB. |
| [Reflection](integrations/everos/reflection.py) | Select revisions of one fact, keep the newest active and archive the earlier versions. In the demo this retires the old meeting time. |
| [Workspace knowledge base](integrations/everos/runtime.py) | Import a Markdown handbook. A relevant section can accompany a plan, with its title and heading. A document alone cannot start a check-in. |
| [Proactive follow-up](electron/personal/checkInMemory.ts) | Rank time-sensitive plans and suppress recognized cancellations, completions, opt-outs and unanswered nudges. Preview the sources. Turn on **Plans only** to skip generation when no plan qualifies. |

## Try it

**No installation** · [Open the sample](https://cyfyifanchen.github.io/alma/) and select 13:30, then 17:30. The browser runs the [same Go view](desktop-native/internal/checkins/view.go) as desktop Settings and reads only the public test records.

**From source** · The [setup guide](integrations/everos/README.md) covers dependencies, an isolated profile, memory commands and the comparison. Once the dependencies and pinned EverOS checkout are ready, run these commands from the repository root.

```sh
export ALMA_EVEROS_OWNER=synthetic
integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof"
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof-zh"
```

**Scope and privacy** · This is a source preview. The upstream installer does not include it. EverOS and Plans only are opt-in. Custom prompts and the existing schedule remain in place. The bridge reads eligible messages from participating personal conversations, within one owner and workspace. It does not bulk-import history. Local files are plaintext. Selected text can reach the model configured in Alma during a real check-in. English and Chinese rules can miss or confuse plans. Keep exact deadlines in a calendar.

[Reproduce the measurements](integrations/everos/demo/check-ins/README.md) · [EP01 memory comparison](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [Original build and test notes](https://github.com/cyfyifanchen/alma/blob/395ab873e0a037cddbe57c071395e7cd45655111/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
