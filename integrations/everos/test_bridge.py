"""Exercise actual EverOS storage, never a user's memory root."""

import asyncio
import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BRIDGE = Path(__file__).with_name("bridge.py")


class RoundTrip(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = tmp.name
        self.row = {
            "id": "m1",
            "thread": "a",
            "timestamp": 1798180800123,
            "text": "2026年12月25日面试。",
        }

    def sync(self, **kw):
        req = dict(root=self.root, partition="a" * 64, rows=[], since=0)
        req.update(kw)
        result = subprocess.run(
            [sys.executable, "-I", str(BRIDGE)],
            input=json.dumps(req),
            capture_output=True,
            text=True,
            check=True,
            timeout=60,
        )
        return json.loads(result.stdout)

    def projected(self, **kw):
        # Exercise the entire storage stack in the same interpreter for the
        # projection tests. The replay suite covers cold child processes.
        if not hasattr(self, "runner"):
            self.runner = asyncio.Runner()
            self.addCleanup(self.runner.close)
        sys.path.insert(0, str(BRIDGE.resolve().parent))
        try:
            from bridge import sync
        finally:
            sys.path.pop(0)
        req = dict(root=self.root, partition="a" * 64, rows=[], since=0, indexed=True)
        req.update(kw)
        log = io.StringIO()
        with contextlib.redirect_stdout(log):
            try:
                return self.runner.run(sync(req))
            except Exception:
                print(log.getvalue(), file=sys.stderr)
                raise

    def test_checkpoint_precedes_the_index(self):
        req = dict(
            root=self.root,
            partition="a" * 64,
            rows=[self.row],
            indexed=True,
            stream=True,
        )
        result = subprocess.run(
            [sys.executable, "-I", str(BRIDGE)],
            input=json.dumps(req),
            capture_output=True,
            text=True,
            check=True,
            timeout=90,
        )
        first, second = [json.loads(line) for line in result.stdout.splitlines()]
        self.assertEqual(first, {"stage": "markdown", "history": [], "excluded": []})
        self.assertTrue(second["indexed"])
        self.assertEqual(second["written"], 1)
        self.assertEqual(self.sync()["history"][0]["id"], self.row["id"])

    def test_concurrent_idempotence(self):
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda _: self.sync(rows=[self.row]), range(2)))
        self.assertEqual(sum(r["written"] for r in results), 1)
        history = self.sync()["history"]
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]["timestamp"], self.row["timestamp"])
        self.assertEqual(history[0]["text"], self.row["text"])
        self.assertEqual(self.sync(partition="b" * 64)["history"], [])

    def test_replace_expire_and_purge(self):
        self.sync(rows=[self.row])
        revised = {**self.row, "text": "面试取消了。"}
        self.assertEqual(self.sync(rows=[revised])["removed"], 0)
        self.assertEqual([m["text"] for m in self.sync()["history"]], [revised["text"]])
        self.assertEqual(self.sync(since=self.row["timestamp"] + 1)["removed"], 1)
        self.assertEqual(self.sync()["history"], [])
        self.sync(rows=[self.row])
        self.assertEqual(self.sync(purge=True)["removed"], 1)
        self.assertEqual(self.sync()["history"], [])

    def test_external_edit_is_durable_and_not_resurrected(self):
        self.sync(rows=[self.row])
        path = next(Path(self.root).rglob("episode-*.md"))
        text = path.read_text()
        updated = "明天面试改到下周。"
        path.write_text(
            text.replace("### Content\n" + self.row["text"], "### Content\n" + updated)
        )
        replay = self.sync(rows=[self.row])
        self.assertEqual(replay["excluded"], ["m1"])
        self.assertTrue(replay["history"][0]["edited"])
        self.assertEqual(replay["history"][0]["text"], updated)
        self.assertEqual(path.read_text().count(updated), 2)
        path.unlink()
        replay = self.sync(rows=[self.row])
        self.assertEqual(replay["excluded"], ["m1"])
        self.assertEqual(replay["written"], 0)
        self.assertEqual(replay["history"], [])

    def test_delete_blocks_reimport_without_retaining_markdown(self):
        self.sync(rows=[self.row])
        self.sync(op="delete", id="m1")
        self.assertEqual(self.sync(currentIds=["m1"])["excluded"], ["m1"])
        self.assertEqual(self.sync(rows=[self.row])["written"], 0)
        self.assertEqual(self.sync()["history"], [])
        self.assertFalse(
            any(
                self.row["text"] in file.read_text()
                for file in Path(self.root).rglob("*.md")
            )
        )

    def test_manual_add_edit_and_delete(self):
        result = self.sync(op="add", text="I prefer a growth summary.", timestamp=1)
        note = result["added"][0]
        self.assertRegex(note, r"^note_[a-f0-9]{32}$")
        result = self.sync(
            op="edit", id=note, text="I prefer a growth table.", since=99
        )
        self.assertEqual(result["history"][0]["text"], "I prefer a growth table.")
        self.assertEqual(self.sync(op="delete", id=note)["records"], [])

    def test_search_reflect_delete_and_replay(self):
        a = dict(self.row, text="My growth review is due today.")
        b = dict(
            a,
            id="m2",
            timestamp=a["timestamp"] + 1000,
            text="The growth review moved to tomorrow.",
        )
        self.projected(rows=[a, b], indexed=True)
        self.assertEqual(len(self.projected(op="search", query="growth")["records"]), 2)
        reflection = self.projected(op="reflect", ids=["m2", "m1"])["reflection"]
        self.assertEqual(reflection["current"], "m2")
        self.assertEqual(reflection["sources"], ["m1", "m2"])
        self.assertEqual(
            [r["id"] for r in self.projected(op="search", query="growth")["records"]],
            ["m2"],
        )
        self.projected(op="delete", id="m2", indexed=True)
        self.assertEqual(self.projected(op="search", query="growth")["records"], [])
        replay = self.projected(rows=[a, b])
        self.assertEqual(set(replay["excluded"]), {"m1", "m2"})
        self.assertEqual(replay["history"], [])

    def test_knowledge_is_separate_replaceable_and_removable(self):
        doc = dict(
            doc="d_qa", title="Metrics", text="# Growth review\nCount settled payments."
        )
        receipt = self.projected(op="kb-add", **doc)["knowledge"]
        self.assertEqual(receipt["doc_id"], doc["doc"])
        first = self.projected(op="kb-search", query="growth review")["knowledge"]
        self.assertEqual(first[0]["text"], "Count settled payments.")
        self.assertEqual(
            self.projected(op="kb-search", partition="b" * 64, query="growth review")[
                "knowledge"
            ],
            [],
        )
        self.assertEqual(
            self.projected(op="search", query="growth review")["records"], []
        )
        doc["text"] = "# Growth review\nReport refunds separately."
        self.projected(op="kb-replace", **doc)
        revised = self.projected(op="kb-search", query="growth review")["knowledge"]
        self.assertEqual([h["text"] for h in revised], ["Report refunds separately."])
        self.projected(op="kb-delete", doc=doc["doc"])
        self.assertEqual(
            self.projected(op="kb-search", query="growth review")["knowledge"], []
        )

    def test_invalid_input_never_becomes_memory(self):
        for text in ("", "a\nb", "<tag>", "https://example.org", "x" * 501):
            with self.assertRaises(subprocess.CalledProcessError):
                self.sync(op="add", text=text)
        with self.assertRaises(subprocess.CalledProcessError):
            self.sync(partition="../invalid")
        self.assertEqual(self.sync()["history"], [])


if __name__ == "__main__":
    unittest.main()
