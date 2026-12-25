"""Private Alma / EverOS 1.8 bridge. One bounded JSON request per process."""

import asyncio
import contextlib
import hashlib
import json
import os
import re
import sqlite3
import sys
import time
import uuid
from datetime import date
from pathlib import Path

from everos.infra.persistence.markdown import (
    EpisodeReader,
    EpisodeWriter,
    MarkdownEpisodeStore,
)
from everos.infra.persistence.memory_root import MemoryRoot
from everos.memory.models import Episode
from everos.memory.ports import NO_SOURCE_CHECK, Scope

# The bridge runs with python -I. Resolve helper modules next to this trusted file.
sys.path.insert(0, str(Path(__file__).resolve().parent))
SCOPE = Scope("alma", "personal", "owner", "user")
SAFE = re.compile(r"[a-zA-Z0-9_-]{1,160}")


def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()


def short(text):
    text = text.strip()
    if (
        not text
        or len(text) > 500
        or re.search(
            r"[\r\n<>\x00]|\{\{alma-secret:|```|\[redacted|https?://", text, re.I
        )
    ):
        raise ValueError("Expected a short, single-line memory without links or markup")
    return text


async def read(root):
    reader = EpisodeReader(root)
    kwargs = dict(app_id=SCOPE.app_id, project_id=SCOPE.project_id)
    folder = reader.path_for(SCOPE.owner_id, **kwargs).parent
    ids = []
    for file in sorted(folder.glob("episode-????-??-??.md")):
        log = await reader.read_for(
            SCOPE.owner_id, date.fromisoformat(file.stem[8:]), **kwargs
        )
        if log is None:
            raise RuntimeError("A memory file changed during the scan")
        ids.extend(entry.id for entry in log.entries)
    records = await MarkdownEpisodeStore(root).read_many(SCOPE, ids) if ids else []
    if len(records) != len(ids) or len({r.item.parent_id for r in records}) != len(ids):
        raise RuntimeError("Conflicting episode IDs, refusing to resync")
    return {r.item.parent_id: r for r in records}


async def edit(root, record, text):
    writer = EpisodeWriter(root)
    file = root.root / record.ref.md_path
    for section, old in (
        ("Content", record.item.episode),
        ("Summary", record.item.summary),
    ):
        if text != old and not await writer.replace_section(
            file, record.ref.entry_id, section, expected=old, value=text
        ):
            raise RuntimeError("Concurrent Markdown edit, reread before retrying")


async def reconcile(root, db, req):
    # This file is outside .index: rebuilding a search index must not undo a deletion.
    db.execute(
        "CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, original TEXT, forgotten INTEGER)"
    )
    seen = {
        key: (sha, forgotten)
        for key, sha, forgotten in db.execute("SELECT * FROM sources")
    }
    records = await read(root)
    store = MarkdownEpisodeStore(root)
    op = req.get("op", "sync")
    if op not in {
        "sync",
        "add",
        "edit",
        "delete",
        "list",
        "index",
        "search",
        "reflect",
        "kb-add",
        "kb-replace",
        "kb-delete",
        "kb-search",
    }:
        raise ValueError("Unknown command")
    current = {row["id"]: row for row in req.get("rows", [])}
    if len(current) != len(req.get("rows", [])) or len(current) > 400:
        raise ValueError("Expected at most 400 distinct source messages")
    for key, row in current.items():
        if not SAFE.fullmatch(key) or not SAFE.fullmatch(row["thread"]):
            raise ValueError("Invalid source ID")
        short(row["text"])
    if op in ("edit", "delete") and req["id"] not in records:
        raise ValueError("Unknown memory")
    if op == "add":
        key = "note_" + uuid.uuid4().hex
        current[key] = dict(
            id=key,
            thread="manual",
            text=short(req["text"]),
            timestamp=req.get("timestamp", int(time.time() * 1000)),
        )
    forgotten = {k for k, (_, dropped) in seen.items() if dropped or k not in records}
    if req.get("purge"):
        forgotten.update(records)
    elif op == "delete":
        forgotten.add(req["id"])
    elif op == "edit":
        await edit(root, records[req["id"]], short(req["text"]))
        records = await read(root)
    expired = {
        key
        for key, rec in records.items()
        if rec.item.timestamp < req.get("since", 0) and rec.item.session_id != "manual"
    }
    # Expiry differs from an explicit user deletion.
    remove = [
        rec.ref.entry_id for key, rec in records.items() if key in forgotten | expired
    ]
    if remove:
        removed = await store.remove(SCOPE, remove)
        if {ref.entry_id for ref in removed} != set(remove):
            raise RuntimeError("Concurrent change while removing memory")
    for key in forgotten:
        db.execute("INSERT OR REPLACE INTO sources VALUES (?, NULL, 1)", (key,))
    for key in expired - forgotten:
        db.execute("DELETE FROM sources WHERE id=?", (key,))
    for key, rec in records.items():
        if key in forgotten | expired:
            continue
        old = seen.get(key, (digest(rec.item.episode), False))[0]
        # An edited Content section wins over a replay of the chat message.
        # An updated chat replaces the old value only for an unedited mirror.
        if (
            key in current
            and digest(rec.item.episode) == old
            and digest(current[key]["text"]) != old
        ):
            await edit(root, rec, current[key]["text"])
            old = digest(current[key]["text"])
        elif rec.item.summary != rec.item.episode:
            await edit(root, rec, short(rec.item.episode))
        db.execute("INSERT OR REPLACE INTO sources VALUES (?, ?, 0)", (key, old))
    fresh = [
        Episode(
            owner_id="owner",
            session_id=row["thread"],
            parent_id=key,
            subject="Alma follow-up",
            episode=row["text"],
            summary=row["text"],
            timestamp=row["timestamp"],
        )
        for key, row in current.items()
        if key not in forgotten
        and key not in records
        and row["timestamp"] >= req.get("since", 0)
    ]
    if fresh:
        added = await store.append_many(SCOPE, fresh, only_if=NO_SOURCE_CHECK)
        if len(added) != len(fresh):
            raise RuntimeError("Incomplete Markdown append")
        for item in fresh:
            db.execute(
                "INSERT INTO sources VALUES (?, ?, 0)",
                (item.parent_id, digest(item.episode)),
            )
    db.commit()
    records = await read(root)
    originals = dict(db.execute("SELECT id,original FROM sources WHERE forgotten=0"))
    out = []
    for key, rec in records.items():
        item = rec.item
        if key not in originals or not SAFE.fullmatch(key):
            continue
        out.append(
            dict(
                id=key,
                thread=item.session_id,
                text=short(item.episode),
                timestamp=item.timestamp,
                ref=rec.ref.entry_id,
                file=rec.ref.md_path,
                original=originals[key],
                edited=digest(item.episode) != originals[key],
            )
        )
    out.sort(key=lambda r: r["timestamp"])
    suppressed = forgotten | {r["id"] for r in out if r["edited"]}
    return dict(
        written=len(fresh),
        added=[item.parent_id for item in fresh],
        removed=len(remove),
        records=out,
        excluded=[key for key in req.get("currentIds", current) if key in suppressed],
    )


async def sync(req, checkpoint=None):
    partition = req["partition"]
    if not re.fullmatch(r"[a-f0-9]{64}", partition):
        raise ValueError("Invalid partition")
    folder = Path(req["root"]) / partition
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    root = MemoryRoot(folder)
    # This lock also serializes independent CLI commands and Node check-ins.
    with contextlib.closing(sqlite3.connect(folder / "writer.lock", timeout=8)) as lock:
        lock.execute("BEGIN IMMEDIATE")
        with contextlib.closing(sqlite3.connect(folder / "sources.sqlite")) as ledger:
            return await locked_sync(root, ledger, req, checkpoint)


async def locked_sync(root, ledger, req, checkpoint):
    result = await reconcile(root, ledger, req)
    op = req.get("op", "sync")
    records = result.pop("records")
    # Reflect only confirmed revision chains. Superseded versions stay
    # hidden even when their successor is forgotten. Never store prose here.
    with ledger:
        ledger.execute(
            "CREATE TABLE IF NOT EXISTS archived (id TEXT PRIMARY KEY, successor TEXT)"
        )
        archived = dict(ledger.execute("SELECT id,successor FROM archived"))
    current = {r["id"] for r in req.get("rows", [])}
    result["excluded"] += sorted(
        set(req.get("currentIds", current)).intersection(archived)
    )
    active = [r for r in records if r["id"] not in archived]
    for r in records:
        if r["id"] in archived:
            r["superseded_by"] = archived[r["id"]]

    result["history"] = [r for r in active if r["id"] not in current or r["edited"]][
        -60:
    ]
    if op != "sync":
        result["records"] = records
    elif req.get("indexed") and checkpoint:
        # The ledger and tombstones are durable at this point. Emit a bounded
        # Markdown-only result first so a slow or broken index cannot revive
        # suppressed sources, or silently discard an otherwise valid plan.
        checkpoint(
            {
                "stage": "markdown",
                "history": result["history"],
                "excluded": result["excluded"],
            }
        )
    if (
        req.get("indexed")
        or op in ("search", "reflect", "index")
        or op.startswith("kb-")
    ):
        from runtime import Runtime

        async with Runtime(root) as rt:
            if op.startswith("kb-"):
                result["knowledge"] = await rt.knowledge(op, req)
            elif op == "search":
                ranked = await rt.search(req["query"])
                lookup = {r["id"]: r for r in active}
                result["records"] = [lookup[k] for k in ranked if k in lookup]
            elif op == "reflect":
                from reflection import reflect

                result["reflection"] = await reflect(root, active, req["ids"])
                review = result["reflection"]
                with ledger:
                    ledger.executemany(
                        "INSERT INTO archived VALUES (?, ?)",
                        [(k, review["current"]) for k in review["sources"][:-1]],
                    )
            elif op == "sync" and root.knowledge_dir("alma", "personal").exists():
                query = " ".join(r["text"] for r in active[-6:])[:1500]
                if query:
                    result["knowledge"] = await rt.knowledge(
                        "kb-search", {"query": query}
                    )
            result["indexed"] = True
    return result


if __name__ == "__main__":
    os.umask(0o077)
    request = json.load(sys.stdin)
    output = sys.stdout

    def write_line(data):
        print(json.dumps(data, ensure_ascii=False), file=output, flush=True)

    with contextlib.redirect_stdout(sys.stderr):
        result = asyncio.run(
            sync(request, write_line if request.get("stream") else None)
        )
    write_line(result)
