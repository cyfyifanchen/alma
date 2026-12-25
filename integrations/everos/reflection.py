"""Use EverOS Reflection on a private copy of a user-selected revision chain.

No LLM by default. Locally reduce a set of explicitly related revisions to
its latest wording. No implicit consolidation of unrelated conversations.
"""

import tempfile
import uuid

import numpy as np
from everalgo.clustering import Cluster
from everalgo.types import Episode as Revision
from everos.infra.persistence import MemoryRoot
from everos.memory.models import AtomicFact, Episode, MemCell, MemcellRecord
from everos.memory.ports import NO_SOURCE_CHECK, SessionKey, Scope
from everos.memory.reflection import ReflectionFinisher, ReflectionOrchestrator
from runtime import Runtime


class RevisionHistory:
    async def areflect(self, episodes, **kwargs):
        ordered = sorted(episodes, key=lambda e: e.timestamp)
        latest = ordered[-1]
        return Revision(
            owner_id=latest.owner_id,
            timestamp=latest.timestamp,
            episode="\n".join(f"{e.timestamp} — {e.episode}" for e in ordered),
            summary=latest.episode,
            subject="Alma revision history",
        )


async def reflect(root, records, ids):
    chain = [r for r in records if r["id"] in ids]
    if not 2 <= len(chain) <= 20 or len(chain) != len(ids):
        raise ValueError("Select 2–20 distinct existing revisions")
    if len({r["timestamp"] for r in chain}) != len(chain):
        raise ValueError("Ambiguous revision order")
    scope = Scope("default", "default", "owner", "user")
    with tempfile.TemporaryDirectory(dir=root.root, prefix=".revision-") as scratch:
        async with Runtime(MemoryRoot(scratch)) as rt:
            stores = rt.stores
            source = [
                Episode(
                    owner_id="owner",
                    episode=r["text"],
                    summary=r["text"],
                    timestamp=r["timestamp"],
                    parent_id=r["id"],
                    session_id="review",
                )
                for r in chain
            ]
            refs = await stores.episode.append_many(
                scope, source, only_if=NO_SOURCE_CHECK
            )
            await stores.memcell.insert_many(
                SessionKey(app_id="default", project_id="default", session_id="review"),
                [
                    MemcellRecord(
                        memcell_id=e.parent_id,
                        cell=MemCell(items=[], timestamp=e.timestamp),
                        raw_type="conversation",
                        message_ids=[e.parent_id],
                        sender_ids=["owner"],
                    )
                    for e in source
                ],
            )
            await rt.refresh()
            cluster_id = "cl_" + uuid.uuid4().hex
            vector = np.mean(
                [await rt.features.embed(e.episode) for e in source], axis=0
            )
            await rt.sqlite.cluster.upsert_with_members(
                Cluster(
                    id=cluster_id,
                    centroid=vector.astype(np.float32),
                    count=len(refs),
                    last_ts=source[-1].timestamp,
                    preview=[],
                    members=[r.entry_id for r in refs],
                ),
                owner_id="owner",
                owner_type="user",
                kind="user_memory",
                member_type="episode",
            )
            pipeline = ReflectionOrchestrator(
                cluster_store=stores.cluster,
                episode_store=stores.episode,
                episode_index=rt.views.episode,
                memcell_store=stores.memcell,
                report_store=stores.reflection_report,
                profile_store=stores.profile,
                reflector=RevisionHistory(),
            )
            events = await pipeline.run(scope=scope)
            if len(events) != 1:
                raise RuntimeError("No eligible revision chain")
            event = events[0]
            merged = event.copies[0].entry_id
            await stores.atomic_fact.append_many(
                scope,
                [
                    AtomicFact(
                        owner_id="owner",
                        content=source[-1].episode,
                        timestamp=source[-1].timestamp,
                        parent_id=merged,
                    )
                ],
                only_if=NO_SOURCE_CHECK,
            )
            await rt.refresh()
            finisher = ReflectionFinisher(
                cluster_store=stores.cluster,
                episode_store=stores.episode,
                atomic_fact_store=stores.atomic_fact,
                atomic_fact_index=rt.views.atomic_fact,
                report_store=stores.reflection_report,
                embedder=rt.features,
            )
            report = await finisher.finish(
                scope=scope, merged_entry_id=merged, context=event.reflection
            )
            if report is None or report.source_count != len(chain):
                raise RuntimeError("Reflection did not commit")
            return dict(
                current=chain[-1]["id"],
                sources=[r["id"] for r in chain],
                timeline=event.episode_text,
                mode=report.mode,
            )
