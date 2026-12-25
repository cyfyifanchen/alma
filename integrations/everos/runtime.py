"""Private, on-demand EverOS 1.8 projection. No API keys or network required."""

import functools
import hashlib
import math
import os
import re
from collections import Counter
from dataclasses import asdict

from everalgo.types import KnowledgeMemory, ParsedContent
from everos.component.parser import aparse_file
from everos.component.rerank import RerankResult
from everos.component.tokenizer import build_tokenizer
from everos.config import load_settings
from everos.infra.cascade import CascadeOrchestrator
from everos.infra.persistence.factories import (
    build_derived_index,
    build_indexes,
    build_stores,
)
from everos.infra.persistence.markdown import MarkdownKnowledgeStore
from everos.infra.persistence.sqlite import (
    SqliteDatabase,
    SqliteRepos,
    SqliteKnowledgeCatalog,
)
from everos.memory.ports import eq, all_of, is_null
from everos.memory.search.recall import KnowledgeTopicRecaller, RecallerDeps
from everos.service.knowledge import KnowledgeService

PROJECT = dict(app_id="alma", project_id="personal")


def terms(text):
    # Deterministic, language-light lexical features. No claims of semantic similarity.
    words = re.findall(r"[a-z][a-z0-9-]{2,}|[一-鿿]+", text.casefold())
    return set(
        t
        for w in words
        for t in ([w[i : i + 2] for i in range(len(w) - 1)] if w[0] >= "一" else [w])
        if t not in {"the", "you", "and", "for", "our", "明天", "今天", "提醒", "记得"}
    )


class LocalFeatures:
    def __init__(self, dim):
        self.dim = dim

    async def embed(self, text):
        counts = Counter(
            int.from_bytes(hashlib.blake2s(t.encode(), digest_size=4).digest(), "big")
            % self.dim
            for t in terms(text)
        )
        if not counts:
            counts[0] = 1
        norm = math.sqrt(sum(v * v for v in counts.values()))
        return [counts[i] / norm for i in range(self.dim)]

    async def embed_batch(self, texts):
        return [await self.embed(text) for text in texts]

    async def rerank(self, query, documents, instruction=None):
        q = terms(query)
        return sorted(
            [
                RerankResult(index=i, score=len(q & terms(d)) / max(1, len(q)))
                for i, d in enumerate(documents)
            ],
            key=lambda x: -x.score,
        )


class Headings:
    async def aextract(self, parsed, *, doc_id, title, category_id, **kwargs):
        sections = []
        name, lines = title, []
        for line in parsed.text.splitlines() + ["# EOF"]:
            match = re.match(r"^#{1,6}\s+(.+)", line)
            if not match:
                lines.append(line)
                continue
            body = "\n".join(lines).strip()
            if body:
                sections.append((name, body))
            name, lines = match[1].strip()[:120], []
        if not sections or len(sections) > 200:
            raise ValueError("Expected 1–200 non-empty Markdown sections")
        return [
            KnowledgeMemory(
                doc_id=doc_id,
                topic_index=0,
                topic=title,
                summary=title,
                content="",
                depth=0,
                category_id=category_id,
                topic_path=title,
            )
        ] + [
            KnowledgeMemory(
                doc_id=doc_id,
                topic_index=i,
                topic=name,
                summary=name + " " + body[:400],
                content=body,
                depth=1,
                parent_index=0,
                children_index=[],
                topic_path=title + " > " + name,
                category_id=category_id,
            )
            for i, (name, body) in enumerate(sections, 1)
        ]


class Runtime:
    def __init__(self, root):
        os.environ["EVEROS_ROOT"] = str(root.root)
        load_settings.cache_clear()
        cfg = load_settings()
        if cfg.index.backend != "lancedb":
            raise ValueError("This private store requires LanceDB")
        self.db = SqliteDatabase(root, cfg.sqlite)
        self.sqlite = SqliteRepos.over(self.db)
        self.stores = build_stores(root, self.sqlite)
        self.index = build_derived_index(cfg, root)
        self.views = build_indexes(self.index)
        self.features = LocalFeatures(cfg.embedding.dim)
        self.tokenizer = build_tokenizer()
        self.make_cascade = functools.partial(
            CascadeOrchestrator,
            memory_root=root,
            index=self.index,
            sqlite=self.sqlite,
            tokenizer=self.tokenizer,
            embedding=self.features,
            watcher_enabled=False,
        )
        self.kb = KnowledgeService(
            store=MarkdownKnowledgeStore(root),
            catalog=SqliteKnowledgeCatalog(
                self.sqlite.knowledge_document, self.sqlite.knowledge_topic
            ),
            extractor=Headings(),
            embedding=self.features,
            reranker=self.features,
            recaller=KnowledgeTopicRecaller(
                RecallerDeps(tokenizer=self.tokenizer), self.views.knowledge_topic
            ),
            search_config=cfg.knowledge.search,
            parse_file=functools.partial(aparse_file, llm=None),
        )

    async def __aenter__(self):
        try:
            await self.db.create_schema()
            await self.index.ensure_business_indexes()
            await self.sqlite.md_change_state.recover_orphan_processing()
            await self.refresh()
        except BaseException:
            await self.close()
            raise
        return self

    async def __aexit__(self, *_):
        await self.close()

    async def close(self):
        try:
            await self.index.shutdown()
        finally:
            await self.db.dispose()

    async def refresh(self):
        # One CLI drain per orchestrator. Reusing a previous optimizer waits for
        # its long-running server cooldown when a second batch lands.
        await self.make_cascade().drain_fully()
        state = await self.sqlite.md_change_state.queue_summary()
        if state.pending or state.failed_retryable or state.failed_permanent:
            raise RuntimeError("EverOS projection incomplete")

    async def search(self, query):
        where = all_of(
            eq("owner_id", "owner"),
            eq("app_id", "alma"),
            eq("project_id", "personal"),
            is_null("deprecated_by"),
        )
        idx = self.views.episode
        tokens = self.tokenizer.tokenize(query)
        sparse = await idx.sparse_search(tokens, where, limit=20) if tokens else []
        dense = await idx.dense_search(
            await self.features.embed(query), where, limit=20
        )
        ranked = Counter()
        for hits in (sparse, dense):
            for i, hit in enumerate(hits):
                if terms(query) & terms(hit.stored.item.episode):
                    ranked[hit.stored.item.parent_id] += 1 / (60 + i)
        return [key for key, _ in ranked.most_common()]

    async def knowledge(self, op, req):
        doc = req.get("doc")
        if doc and not re.fullmatch(r"d_[a-zA-Z0-9_-]{1,80}", doc):
            raise ValueError("Invalid document id")
        if op == "kb-search":
            q = req["query"]
            result = await self.kb.search_knowledge(
                query=q, method="hybrid", top_k=4, include_content=True, **PROJECT
            )
            return [
                dict(
                    doc=h.document.doc_id,
                    title=h.document.title,
                    topic=h.topic_name,
                    ref=h.topic_id,
                    text=(h.content or "").strip()[:500],
                )
                for h in result.hits
                if terms(q) & terms(h.topic_name + " " + (h.content or ""))
            ]
        if op == "kb-delete":
            result = await self.kb.delete_document(doc, **PROJECT)
        elif op in ("kb-add", "kb-replace"):
            fn = self.kb.create_document if op == "kb-add" else self.kb.replace_document
            result = await fn(
                parsed=ParsedContent(text=req["text"]),
                title=req["title"],
                category_id="Alma",
                doc_id=doc,
                **PROJECT,
            )
        else:
            raise ValueError("Unknown knowledge operation")
        await self.refresh()
        return asdict(result)
