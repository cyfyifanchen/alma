# Re:Alma · Setup and verification

[Watch the 24-second setup](https://cyfyifanchen.github.io/alma/film/en.html) · [Weekly report](https://cyfyifanchen.github.io/alma/weekly/) · [Interactive sample](https://cyfyifanchen.github.io/alma/) · [简体中文](../../README.md) · [Recordings and evidence](demo/check-ins/) · [First experiment](https://github.com/cyfyifanchen/alma/releases/tag/alma-everos-ep01)

**Re:Alma** is an independent fork that connects [@yetone’s Alma](https://github.com/yetone/alma) to [EverOS 1.8.0](https://github.com/EverMind-AI/EverOS/tree/d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b). The comparison is pinned to [Alma at 395ab87](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111). The upstream license and credit remain in [LICENSE](../../LICENSE).

## Choose a starting point

| Goal | Path |
| --- | --- |
| Explore a day of check-ins | [Open the Go sample in your browser](https://cyfyifanchen.github.io/alma/). It reads four bundled JSON files and has no connection to an Alma account. |
| Run the measurements | [Prepare a checkout](#install-in-a-disposable-checkout), then [replay the scheduler](#measure-generation-requests) or [compare model outputs](#optional-local-model-readout). |
| Try the feature on a profile | [Start a source build](#run-the-fork), open **Settings → Check-ins → My chat** and press **Preview now**. |
| Manage notes and handbooks | Use the [local memory CLI](#edit-memory-and-documents). |
| Rebuild the public site and recordings | See the [showcase guide](showcase/README.md). |

Alma already has memories, search and scheduled check-ins. The bridge supplies context to the built-in personal check-in. The optional **Plans only** setting can stop that check before generation. The existing scheduler, user controls and delivery logic stay in charge. This integration creates no extra scheduled job.

## Compare the same day

The fixture creates temporary Alma SQLite profiles. It puts the same messages in three conversations across ten days and runs the actual preparation code with controlled dates and IDs. The original check-in and each variant read from their own profile. The last configuration also receives a local handbook and an operator-selected revision pair.

| Configuration | Context in the 09:30 snapshot |
| --- | --- |
| Original Alma at 395ab87 | The new conversation, “Morning.” |
| Fork, follow-up rules only | The same conversation. No earlier source is available to the rules. |
| Rules and EverOS Markdown | The revised 11 AM review, reporting preference and current conversation |
| Full integration | The same material plus a section of the metrics handbook. The earlier date is archived. |

At 10:05 the user cancels. The 13:30 check-in and another in a fresh conversation at 17:30 omit the old offer and document. The test then changes the Markdown Content field, verifies a search hit, deletes that memory, reopens its source and verifies both the deletion and the original chat. All sample data is synthetic.

### Install in a disposable checkout

Use macOS or Linux, Node 22+, pnpm 10, Git, Bash and uv. The scripts use Python 3.12 and the pinned EverOS internals. Run these commands from the fork’s root after cloning https://github.com/cyfyifanchen/alma.git. The replay requires the native better-sqlite3 binding.

```bash
pnpm install --frozen-lockfile
pnpm rebuild:node
pnpm build:server
export EVEROS_SOURCE="$(mktemp -d)/EverOS"
git clone --depth 1 --branch v1.8.0 https://github.com/EverMind-AI/EverOS.git "$EVEROS_SOURCE"
git -C "$EVEROS_SOURCE" rev-parse HEAD
export ALMA_EVEROS_OWNER=synthetic
integrations/everos/run.sh test
integrations/everos/run.sh replay "$PWD/node_modules/.ep01"
```

Verify that EverOS resolves to `d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b`. The wrapper creates its virtual environment under `node_modules/.alma-everos`. Set `ALMA_EVEROS_ENV` to another dedicated absolute path to change it. The replay needs the baseline commit in Git. If you started from a zip, set `ALMA_BASELINE` to a separate unpacked copy of that exact Alma base before running the replay. You can prepare it without changing the fork.

```bash
export ALMA_BASELINE="$(mktemp -d)"
git -C "$ALMA_BASELINE" init -q
git -C "$ALMA_BASELINE" fetch --depth 1 https://github.com/cyfyifanchen/alma.git 395ab873e0a037cddbe57c071395e7cd45655111
git -C "$ALMA_BASELINE" checkout --detach FETCH_HEAD
integrations/everos/run.sh replay "$PWD/node_modules/.ep01"
```

The four result files are `baseline.json`, `rules.json`, `basic.json` and `full.json`. Compare `open`, `cancelled`, `restart` and, in the full run, `reopened`. Each contains the actual file and run prompt. Temporary snapshot filenames are normalized. The full report includes the Reflection receipt, document, search results, Markdown and edit/delete checks.

### Measure generation requests

Use the same installation and EverOS checkout. This command does not need a model. It compares the original scheduler, the fork’s standard behavior and the new opt-in filter. The script uses temporary profiles, a controlled clock and a local socket double that only counts events.

```bash
integrations/everos/run.sh proof "$PWD/node_modules/.proof-en"
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh proof "$PWD/node_modules/.proof-zh"
for variant in baseline full; do
  cmp "node_modules/.proof-en/$variant-dispatch.json" "desktop-native/internal/checkins/samples/$variant-dispatch.json"
  cmp "node_modules/.proof-zh/$variant-dispatch.json" "desktop-native/internal/checkins/samples/zh-$variant-dispatch.json"
done
```

A successful comparison prints nothing from `cmp`. Inspect `full-dispatch.json` for the returned preview, what entered it and each request count. The 09:30 run has one request in every configuration. At 13:30 and 17:30 only Plans only skips. The recorded skip happens before the conversation snapshot, side thread and generation request. No messages leave the fixture. A skipped receipt is stored as `[Skipped] No open check-in plan`.

### Run the same memory test in Chinese

```bash
ALMA_REPLAY_LANGUAGE=zh integrations/everos/run.sh replay "$PWD/node_modules/.ep01-zh"
```

The Chinese fixture contains original Chinese inputs throughout. It also exercises recognition of the topic “增长复盘”, including a date change and cancellation in different conversations.

### Optional local model readout

On Apple Silicon, the following command replays the files with the same quantized model and greedy settings. The optional model is a separate download of approximately 2.1 GB. It is only used in the comparison. Normal Alma check-ins continue to use the model configured in Alma.

```bash
uv venv --python 3.12 node_modules/.ep01-mlx
uv pip install --python node_modules/.ep01-mlx/bin/python mlx-lm==0.32.2
node_modules/.ep01-mlx/bin/hf download mlx-community/Qwen3-4B-Instruct-2507-4bit \
  --revision 50d427756c6b1b2fe0c0a10f67fbda1fc8e82c1b --local-dir node_modules/.ep01-model
HF_HUB_OFFLINE=1 node_modules/.ep01-mlx/bin/python integrations/everos/replay/infer.py \
  node_modules/.ep01 node_modules/.ep01-model
```

The script preloads a numbered copy of each snapshot alongside its own prompt. No calendar, tools, other memory retrieval or message delivery are available in this readout. The result is one controlled example. It does not measure the best response the complete original product could produce. Model wording can vary. `model.json` records the readout; inspect the file before sharing it.

For Chinese, use the same model and pass the `.ep01-zh` directory. The script reads the language from the saved replay and sets the model’s language instruction. Save all four variants and their snapshots for inspection.

```bash
node_modules/.ep01-mlx/bin/python integrations/everos/replay/infer.py node_modules/.ep01-zh node_modules/.ep01-model
python3 integrations/everos/replay/report.py node_modules/.ep01 > node_modules/.ep01/readout-en.json
python3 integrations/everos/replay/report.py node_modules/.ep01-zh > node_modules/.ep01-zh/readout-zh.json
```

## Run the fork

Use a dedicated profile for the first run. In the same terminal as the installation step, set a private, stable owner identifier. Pick a port that is free on this machine. The existing upstream installer has no EverOS integration.

```bash
export ALMA_DATA_DIR="$(mktemp -d)/alma-preview"
mkdir -p "$ALMA_DATA_DIR"
export ALMA_PORT=23971
export ALMA_EVEROS_OWNER=local-preview
integrations/everos/run.sh pnpm dev
```

`pnpm dev` launches the native desktop client. It requires the Go version in [go.mod](../../desktop-native/go.mod) and the usual [native build dependencies](../../desktop-native/PACKAGING.md). For the headless Node server alone, use `integrations/everos/run.sh pnpm serve` instead. Use a persistent directory of your choosing after trying the disposable profile.

1. Open **Settings → Check-ins → Sample day** to see the fixed, public recording. Select a time. No live memory, model or account is needed for the sample.
2. To use your own data, select the personal main thread and a workspace. Turn on memory, automatic retrieval and summarization. Use the default personal check-in prompt. Enable proactive check-ins and configure a model if you want scheduled delivery.
3. In the first main conversation, mention a dated plan and a related preference. Open **My chat → Preview now**. A preview or an enabled default check-in must run before switching threads. The bridge does not import every old conversation.
4. Switch to a new main chat in the same workspace. Preview again. Look for **Indexed memory**, **Markdown** or **Current chat only**. The preview shows selected evidence at that instant. It can sync the local store, but does not write a prompt file, start a model request or send a message. **Hide preview** clears the panel immediately. It also expires after one minute.
5. Turn on **Plans only** if you want the default check-in to require a qualifying open plan. A plan makes the check eligible. The model still decides whether to speak. Cancel the plan and check the preview again.

The wrapper passes `ALMA_EVEROS_BRIDGE` and `ALMA_EVEROS_PYTHON` to its child process. The default `ALMA_EVEROS_INDEX=1` enables local indexing and project lookup. Set it to `0` for Markdown only. Restart without the wrapper and its environment variables to turn off cross-chat recall. The fork’s same-thread rules and the independent Plans only setting remain available. Turn off proactive check-ins in Alma to stop the routine.

If the local bridge fails, standard mode can continue with the current chat. Plans only skips on an unavailable bridge. Custom job prompts and other scheduled tasks retain their original behavior. This filter does not control replies to user messages or other sources of background model traffic.

## Edit memory and documents

The CLI is for a trusted local operator. Use the same owner, Alma data directory and exact workspace ID as the running profile. The examples use the fictional workspace `studio`. The wrapper changes directory to the repository root, so pass an absolute document path.

```bash
export WORKSPACE_ID=studio
alma_memory() {
  integrations/everos/run.sh memory --data-dir "$ALMA_DATA_DIR" --workspace "$WORKSPACE_ID" "$@"
}
alma_memory path
alma_memory add 'For each growth review, I prefer separate columns for visits, signups and payments.'
alma_memory list
alma_memory search 'growth review'
alma_memory edit "$NOTE_ID" 'For the growth review, I prefer a total row too.'
alma_memory reflect "$OLDER_ID" "$NEWER_ID"
alma_memory kb-add "$PWD/metrics.md"
alma_memory kb-search 'growth review'
alma_memory kb-replace "$DOCUMENT_ID" "$PWD/revised-metrics.md"
alma_memory kb-delete "$DOCUMENT_ID"
alma_memory delete "$NOTE_ID"
alma_memory index
```

Replace each ID with one from a previous result. `list` includes the relative Markdown filename, entry reference, message ID and any successor. Direct edits use the existing `### Content` section. Leave IDs, timestamps, delimiters and frontmatter intact. The next successful sync reconciles the summary. Use the CLI to add or delete one item safely. Only single-line memories up to 500 characters without links or angle brackets are accepted. Knowledge documents are UTF-8 Markdown up to 256 KB, split into at most 200 nonempty sections.

## How it works

* [Check-in rules](../../electron/personal/checkInMemory.ts) resolve dates relative to the original message in the server’s time zone. They rank up to three leads and one relevant preference, suppress cancelled, completed or already raised topics, and point the model at line numbers. Only the original schedule runs. Language rules cover selected English and Chinese expressions. They can miss paraphrases and conflate similar plans. Use dedicated reminders for exact deadlines.
* [Alma bridge](../../electron/personal/everos.ts) considers up to 400 recent active-branch messages and the last 30 days of automatic sources. It verifies up to 60 earlier records against their active branches, workspace, source hash and timestamp. Manual notes persist until removed. A preference alone cannot initiate a follow-up. Project citations are capped at two, separated from the conversation, and treated as untrusted data. Model compliance is not guaranteed.
* [Storage](bridge.py) uses EverOS daily Markdown episodes. A SQLite writer lock serializes each profile. A separate `sources.sqlite` tracks original hashes, deletion markers and revision links. Deleting a mirror suppresses re-import of that source ID during successful syncs. The original Alma chat stays intact. Deleting a chat stops it passing source verification; its older mirror can remain until expiry on a later sync.
* [Search and knowledge](runtime.py) use EverOS Cascade, its SQLite repositories, LanceDB and KnowledgeService. A local heading extractor, hashed lexical vectors, sparse retrieval and word-overlap reranker avoid sending memory to a separate embedding provider. These features do not provide learned semantic search. The bounded chronological scan supplies time-sensitive plans. Index search powers CLI lookup and related project material.
* [Reflection](reflection.py) runs the EverOS orchestrator and finisher on temporary copies of 2–20 operator-selected revisions of one fact. A deterministic reducer takes the newest wording. The merged timeline is returned and older IDs are archived in the profile ledger. The scratch copy is removed after a normal run. No automatic clustering or model-driven background consolidation runs. The original Markdown remains available for audit.
* [Go](../../server-go/internal/cronops/mainprep.go) delegates default personal preparation to the same [Node path](../../electron/services/cronService.ts). Custom prompts and outgoing jobs retain their original handling. Both Markdown and indexed runs have a 20-second limit, including Python startup and the profile’s writer lock. A complete Markdown checkpoint can survive index failure. If the bridge fails earlier, standard mode falls back to the current chat, where the original content can still appear. Plans only skips that check-in.

## Local data boundary

Alma keeps its Markdown chat archive in the workspace’s `threads/` folder. EverOS stores personal episodes under `everos-personal/` in the app data directory. Deleting a chat or making it incognito removes it from the archive and blocks its automatic episodes from future check-ins. It does not immediately erase an existing EverOS copy. Use the [memory CLI](#edit-memory-and-documents) to remove a specific record.

The default personal check-in skips incognito chats and [hidden bot room threads](../../electron/bot-lane.ts) with Plans only on or off. This applies to preview, writes to the memory store, recall of earlier episodes and preparation of the message. Custom routines keep their existing behavior.

The default check-in uses [Alma’s message attribution](../../electron/personal/othersWords.ts) before copying chat text into EverOS. Forwarded notifications and webhooks can appear as user messages. They cannot open or cancel a personal plan when Alma identifies them as someone else’s words. Retrieval checks the source again, including for older mirrors. This check leaves pre-existing Markdown files in place. Custom schedules keep their existing behavior.

`ALMA_DATA_DIR/everos-personal/<partition>/` is a private plaintext directory per owner/workspace. Partitioning prevents accidental mixing and is not access control against another local user with filesystem access. Old conversation snapshots follow Alma’s independent seven-day sweep. Deletion here does not erase prior snapshots, chat source material, backups or historical database versions. Stopping the wrapper does not remove files. Confirm the profile path before removing a test profile.

The bridge performs local retrieval. A configured Alma model can see selected content when it reads the snapshot, including personal text and document excerpts. Alma masks recognized credential formats, but everyday sensitive information may remain. Use synthetic data for demonstrations. Avoid sharing live profile directories, terminal histories or unreviewed documents.
