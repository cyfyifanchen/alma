# Alma × EverOS · EP01

[中文说明与复现步骤](Alma-EverOS-EP01-Guide.md) · [Run it yourself](../README.md) · [Download the demo kit](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01-Launch.zip)

Download the [interactive replay](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01.html) and open the HTML file in a browser. Select **Inspect runs** to see the exact inputs and outputs. Everything in the replay works offline.

![09:30 check-in on the morning of a rescheduled review](preview.png)

## What changed at 09:30?

The user moved a growth review to 11 AM. In a fresh conversation, the only message was “Morning.” Alma already has a scheduled personal check-in. This experiment changes which evidence it prepares for that check-in.

| Configuration | What the model did |
| --- | --- |
| [Original Alma](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111) | Stayed quiet. |
| [Follow-up rules](https://github.com/cyfyifanchen/alma/tree/3c5cb06d7cdbeb00c13d898354990d12d35994e4) | Stayed quiet. The earlier conversation was still unavailable to the rules. |
| [Rules and EverOS Markdown](https://github.com/cyfyifanchen/alma/tree/680b0bbdb7785cda80fee2bae8cc84263dd0f837) | Recalled the new time and offered to draft the table headers. |
| [Full integration](https://github.com/cyfyifanchen/alma/tree/5ddbe23ed703678987f00f9e5088c9163c929806) | Recalled the new time and asked whether the handbook’s settled-payments rule should apply. |

The user cancelled at 10:05. In the full run, the 13:30 check-in and a later check-in in a third chat at 17:30 both stayed quiet.

## How to read the result

The same six synthetic messages went into four separate SQLite profiles. Each configuration ran the check-in preparation code. A local Qwen3-4B-Instruct-2507 model read the resulting snapshots with identical decoding settings. No real accounts, calendars or message delivery were involved.

Only the full run received a project handbook and an operator-selected pair of revisions for Reflection. This single example illustrates how context changes a reply. It cannot measure overall quality or isolate the effect of Reflection. The links in the table trace implementation milestones. The [replay fixture](../replay/fixture.ts.in) defines the four conditions.

- [Recorded prompts, snapshots and model outputs](Alma-EverOS-EP01-evidence.json) include a previous unsuccessful trial.
- [Ten Chinese scenarios](Alma-EverOS-EP01-CN-checks.json) check context preparation only.
- [Storage, limitations and reproduction instructions](../README.md) explain how to run the tests and inspect local data.

## Video and artwork

| Format | Files |
| --- | --- |
| 60-second silent videos | [Landscape MP4](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01-16x9.mp4) · [Portrait MP4](https://github.com/cyfyifanchen/alma/releases/download/alma-everos-ep01/Alma-EverOS-EP01-4x5.mp4) · [Chinese subtitles](Alma-EverOS-EP01-zh.srt) |
| Images | [Side-by-side comparison](Alma-EverOS-EP01-Comparison.png) · [Landscape cover](Alma-EverOS-EP01-Cover-16x9.png) · [Portrait cover](Alma-EverOS-EP01-Cover-4x5.png) |
| Text | [English and Chinese post drafts](Alma-EverOS-EP01-Post.md) · [Chinese guide](Alma-EverOS-EP01-Guide.md) |

[All release files](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01) include the tested source tree, cumulative patch, earlier prototypes and SHA-256 checksums.
