<p align="right"><a href="README.md">简体中文</a> &nbsp;·&nbsp; <strong>English</strong></p>

<a href="https://cyfyifanchen.github.io/alma/film/en.html">
  <img src="integrations/everos/demo/film/summer-en.jpg" width="100%" alt="What you said last week. Watch Re:Alma, built on @yetone’s Alma with EverOS. English subtitles available.">
</a>

<p align="center">
  <a href="https://cyfyifanchen.github.io/alma/film/en.html"><b>▶ Summer screening · Watch with music · 24s</b></a> · <a href="https://cyfyifanchen.github.io/alma/weekly/#try">Try the replay</a> · <a href="integrations/everos/demo/film/README.md#english">Follow along</a> · <a href="#try-it">Install</a> · <a href="https://cyfyifanchen.github.io/alma/">A day by the sea</a> · <a href="https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep07">MP4s and captions</a>
</p>

Press the white button to play, pause or resume the film with [Sea Breeze at 10:05](https://suno.com/song/1867da43-efb7-4d1a-a315-080f2efc70a1). Use the bottom-right control for full screen. The song title opens the Suno player. MP4 downloads include the waves and train sounds only.

# I only want to say “from now on” once.

I built **Re:Alma** on [@yetone’s Alma](https://github.com/yetone/alma) and connected it to [EverOS](https://github.com/EverMind-AI/EverOS). This is an independent fork.

Last week I chose a rule for the weekly report. Only count settled orders. This week, in a different chat, I deliberately drafted the wrong headline. “Orders rose 20%.”

The report was due at 10. The built-in check-in ran at 9:30 with the draft and the order summary. Here are translated excerpts of the [Chinese model outputs](integrations/everos/demo/weekly/study/results/default.json).

| Same draft and order summary | Excerpt from the default check-in |
| --- | --- |
| Original Alma | 32 orders await payment. … Double-check the settlement status. |
| With EverOS Markdown | **There were 88 actual sales this week. Don’t write that orders grew.** |

Total orders went from 100 to 120. That really is up 20%. But 32 orders were still awaiting payment. By last week’s rule, the figure that mattered was 88 compared with 100. **Settled orders fell 12%.**

What if I had chosen a different rule?

[![Recording of a local demonstration using synthetic orders and three recorded memory states.](integrations/everos/demo/weekly/switch.gif)](https://cyfyifanchen.github.io/alma/weekly/#try)

Open [the interactive example](https://cyfyifanchen.github.io/alma/weekly/#try) in your browser. Switch between the two saved decisions or try the deleted version. You can inspect the 32 pending orders and copy a verified line. The [new player](https://cyfyifanchen.github.io/alma/film/en.html) adds English subtitles and a setup guide. The interactive replay is in Chinese.

## What the memory changed

With one additional review instruction shared across configurations, the original returned both correct figures. With the earlier decision available, the model returned the one that belonged in my report. Editing the Markdown memory to include pending orders brought back the 20% figure. The original chat stayed intact.

- EverOS retrieves the earlier decision. In the full setup a manually selected Reflection pair retires the old rule. The handbook defines both metrics.
- The existing personal check-in prepares the context at 9:30. The new conversation contains a deadline and an order summary, with no fresh request to check the math.
- The accompanying local example recalculates both weeks from the synthetic ledger. When the choice is missing, it asks. When the report is submitted, this check stops.

<details>
<summary>Where the arithmetic failed, and how to reproduce it</summary>

With the first ledger, the full configuration recalled 88 but suggested a 10% increase. With the second, the model interpreted a move from 60 to 72 as 12% growth. The interactive example uses a [separate local verifier](integrations/everos/demo/weekly/study/weekly-review/SKILL.md) with narrow rules for two explicit Chinese preferences. It is separate from the default check-in and sends no messages.

We used local Qwen3-4B, synthetic data and independent Alma SQLite profiles. A prior check-in synced the earlier conversation. Tools, calendar access and autonomous search were unavailable to the model. Alma already has memory, history search and check-ins. These two examples cannot rank overall memory quality.

[Default responses](integrations/everos/demo/weekly/study/results/default.json) · [Same instruction](integrations/everos/demo/weekly/study/results/review.json) · [Edited and deleted states](integrations/everos/demo/weekly/study/results/full.json) · [Reversed example](integrations/everos/demo/weekly/study/second/results/review.json) · [Reproduction scripts](integrations/everos/demo/weekly/study/README.md)

</details>

## What happens if plans change?

In [A day by the sea](https://cyfyifanchen.github.io/alma/#try), the user reschedules a review and then cancels. The opt-in Plans only setting skips two later requests.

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

[Vertical film](integrations/everos/demo/check-ins/ReAlma-Film-en-9x16.mp4) · [Wide film](integrations/everos/demo/check-ins/ReAlma-Film-en-16x9.mp4) · [15s story](integrations/everos/demo/check-ins/ReAlma-Story-en-9x16.mp4) · [Three scenes](integrations/everos/demo/check-ins/compare-en.jpg) · [Portrait demo](integrations/everos/demo/check-ins/ReAlma-Demo-en-4x5.mp4) · [Wide demo](integrations/everos/demo/check-ins/ReAlma-Demo-en-16x9.mp4) · [Offline sample and media kit](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep06)

The earlier 24-second film **A day by the sea** keeps its original score in the EP06 archive. The silent 30-second recording shows the running Go view, saved model responses and scheduler counts. [Production notes](integrations/everos/showcase/)

</details>

## Try it

[Watch the new cut](https://cyfyifanchen.github.io/alma/film/en.html) · [Follow the exact Markdown setup](integrations/everos/demo/film/README.md#english) · [Previous weekly report film](https://cyfyifanchen.github.io/alma/weekly/#film) · [EP06 assets](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep06)

**No installation** · [Open the sample](https://cyfyifanchen.github.io/alma/#try) and select 13:30, then 17:30. The browser runs the [same Go view](desktop-native/internal/checkins/view.go) as desktop Settings and reads only the public test records.

**From source** · The [setup guide](integrations/everos/README.md) covers dependencies, an isolated profile, memory commands and the comparison. Once the dependencies and pinned EverOS checkout are ready, run these commands from the repository root.

```sh
export ALMA_EVEROS_OWNER=synthetic
integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof"
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh proof "$PWD/node_modules/.alma-proof-zh"
```

**Scope and privacy** · This is a source preview. The upstream installer does not include it. EverOS and Plans only are opt-in. Custom prompts and the existing schedule remain in place. The bridge reads eligible messages from participating personal conversations, within one owner and workspace. It does not bulk-import history. Local files are plaintext. Selected text can reach the model configured in Alma during a real check-in. English and Chinese rules can miss or confuse plans. Keep exact deadlines in a calendar.

**Chat archives and personal memories are stored separately.** Default check-ins skip incognito chats and the private threads bots use inside rooms, even with Plans only off. If you delete a chat or make it incognito, check-ins exclude automatic memories from that chat. Older EverOS copies may remain on disk. You can [delete individual records](integrations/everos/README.md#edit-memory-and-documents) directly.

[Reproduce the measurements](integrations/everos/demo/check-ins/README.md) · [EP01 memory comparison](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) · [Original build and test notes](https://github.com/cyfyifanchen/alma/blob/395ab873e0a037cddbe57c071395e7cd45655111/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)
