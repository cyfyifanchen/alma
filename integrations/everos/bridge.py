"""Local Alma episode adapter for EverOS 1.8.0. One JSON request on stdin."""
import asyncio
import json
import os
import re
import sqlite3
import sys
from datetime import date
from pathlib import Path

from everos.infra.persistence.markdown import EpisodeReader
from everos.infra.persistence.markdown.stores import MarkdownEpisodeStore
from everos.infra.persistence.memory_root import MemoryRoot
from everos.memory.models import Episode
from everos.memory.ports import NO_SOURCE_CHECK, Scope


async def sync(request):
    partition = request["partition"]
    if not re.fullmatch(r"[a-f0-9]{64}", partition):
        raise ValueError("invalid partition")
    directory = Path(request["root"]) / partition
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Serialize the read/deduplicate/append sequence even across Node workers.
    with sqlite3.connect(directory / "writer.lock", timeout=2) as lock:
        lock.execute("BEGIN IMMEDIATE")
        root = MemoryRoot(directory)
        scope = Scope("alma", "personal", "owner", "user")
        store = MarkdownEpisodeStore(root)
        reader = EpisodeReader(root)
        kwargs = dict(app_id=scope.app_id, project_id=scope.project_id)
        folder = reader.path_for(scope.owner_id, **kwargs).parent
        ids = []
        for file in sorted(folder.glob("episode-????-??-??.md")):
            day = date.fromisoformat(file.stem[8:])
            log = await reader.read_for(scope.owner_id, day, **kwargs)
            if log:
                ids.extend(entry.id for entry in log.entries)
        records = await store.read_many(scope, ids) if ids else []
        if request.get("purge"):
            await store.remove(scope, ids)
            return {"removed": len(ids)}
        rows = request["rows"]
        current = {row["id"]: row for row in rows}
        stale, kept, history = [], set(), []
        for record in records:
            item = record.item
            key = item.parent_id
            if (item.timestamp < request["since"] or
                    (key in current and current[key]["text"] != item.episode)):
                stale.append(record.ref.entry_id)
                continue
            kept.add(key)
            if key not in current:
                history.append(dict(id=key, thread=item.session_id, text=item.episode,
                                    timestamp=item.timestamp, ref=record.ref.entry_id))
        if stale:
            await store.remove(scope, stale)
        fresh = [Episode(owner_id=scope.owner_id, session_id=r["thread"],
                         parent_id=r["id"], subject="Alma follow-up",
                         episode=r["text"], summary=r["text"], timestamp=r["timestamp"])
                 for r in current.values() if r["id"] not in kept]
        refs = await store.append_many(scope, fresh, only_if=NO_SOURCE_CHECK)
        return dict(written=len(refs), removed=len(stale),
                    history=sorted(history, key=lambda r: r["timestamp"])[-60:])


if __name__ == "__main__":
    os.umask(0o077)
    print(json.dumps(asyncio.run(sync(json.load(sys.stdin))), ensure_ascii=False))
