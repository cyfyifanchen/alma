# Alma × EverOS

What should a scheduled check-in remember when a new conversation starts with “Morning.”?

This independent fork of [yetone’s Alma](https://github.com/yetone/alma) connects the existing personal check-in to [EverOS 1.8.0](https://github.com/EverMind-AI/EverOS/tree/d2b74780a443c6d7304ca9aa1bfdf36fdc6d7c9b). The base is [cyfyifanchen/alma at 395ab87](https://github.com/cyfyifanchen/alma/tree/395ab873e0a037cddbe57c071395e7cd45655111). The upstream license and credit remain in [LICENSE](../../LICENSE).

Alma already has memories, history search and scheduled check-ins. This fork changes the evidence prepared before a default personal check-in. The existing scheduler, user controls and delivery logic stay in charge. The fork adds no scheduled job, account or permission to act.

## Try the comparison first

The fixture creates temporary Alma SQLite profiles. It puts the same messages in three conversations across ten days and runs the actual check-in preparation code with controlled dates and IDs. The original check-in and each variant read from their own profile. The last configuration also receives a local handbook and an operator-approved revision pair.

| Configuration | Context in the 09:30 snapshot |
| --- | --- |
| Original Alma at 395ab87 | The new conversation, “Morning.” |
| Fork, follow-up rules only | The same conversation. No earlier source is available to the rules. |
| Rules and EverOS Markdown | The revised 11 AM review, reporting preference and current conversation |
| Full integration | The same material plus a section of the metrics handbook. The earlier date is archived. |

At 10:05 the user cancels. The 13:30 check-in and another in a fresh conversation at 17:30 must omit the old offer and document. The test then changes the Markdown Content field, verifies a search hit, deletes that memory, reopens its source and verifies both the deletion and the original chat. Run-specific files contain synthetic data only.

### Install in a disposable checkout

Use macOS or Linux, Node 22+, pnpm 10, Git, Bash and uv. The scripts use Python 3.12 and the pinned EverOS internals. Run these commands from the fork’s root. The replay requires the native better-sqlite3 binding.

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

## Run the fork

Use a dedicated local profile and a private, stable owner identifier for each operator. Choose absolute paths. The example starts the Node server in the foreground. It is also possible to launch a source-built desktop app with the same wrapper. The desktop path needs Alma’s normal Go and native build prerequisites. The upstream installer does not contain this work.

```bash
export ALMA_DATA_DIR="$(mktemp -d)/alma-profile"
mkdir -p "$ALMA_DATA_DIR"
export ALMA_EVEROS_OWNER=demo-owner
integrations/everos/run.sh pnpm serve
```

In Alma, configure the main personal thread, workspace, model, memory retrieval, automatic summarization and proactive check-ins. Keep the built-in check-in prompt. An older conversation needs at least one enabled check-in before you switch threads. The bridge does not bulk-import past chats.

The wrapper sets `ALMA_EVEROS_BRIDGE` and `ALMA_EVEROS_PYTHON` to absolute paths for its child process. The default `ALMA_EVEROS_INDEX=1` enables local indexing and project lookup. Set it to `0` for the lighter Markdown path. To disable cross-chat recall, restart without the wrapper or its environment variables. Same-thread follow-up rules remain part of the fork. Disable proactive check-ins in Alma to stop the routine.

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
* [Go](../../server-go/internal/cronops/mainprep.go) delegates default personal preparation to the same [Node path](../../electron/services/cronService.ts). Custom prompts and outgoing jobs retain their original handling. The bridge allows 6.5 seconds in basic mode and 20 seconds with indexing. A complete Markdown checkpoint can survive index failure. If the bridge fails earlier, the routine falls back to the current chat; its original content can still appear there.

## Local data boundary

`ALMA_DATA_DIR/everos-personal/<partition>/` is a private plaintext directory per owner/workspace. Partitioning prevents accidental mixing and is not access control against another local user with filesystem access. Old conversation snapshots follow Alma’s independent seven-day sweep. Deletion here does not erase prior snapshots, chat source material, backups or historical database versions. Stopping the wrapper does not remove files. Confirm the profile path before removing a test profile.

The bridge performs local retrieval. A configured Alma model can see selected content when it reads the snapshot, including personal text and document excerpts. Alma masks recognized credential formats, but everyday sensitive information may remain. Use synthetic data for demonstrations. Avoid sharing live profile directories, terminal histories or unreviewed documents.
