"""Exercise actual EverOS storage, never a user's memory root."""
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
        self.row = {"id": "m1", "thread": "a", "timestamp": 1798180800123,
                    "text": "2026年12月25日面试。"}

    def sync(self, **kw):
        req = dict(root=self.root, partition="a" * 64, rows=[], since=0)
        req.update(kw)
        result = subprocess.run([sys.executable, "-I", str(BRIDGE)],
                                input=json.dumps(req), capture_output=True,
                                text=True, check=True, timeout=15)
        return json.loads(result.stdout)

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
        self.assertEqual(self.sync(rows=[revised])["removed"], 1)
        self.assertEqual([m["text"] for m in self.sync()["history"]], [revised["text"]])
        self.assertEqual(self.sync(since=self.row["timestamp"] + 1)["removed"], 1)
        self.assertEqual(self.sync()["history"], [])
        self.sync(rows=[self.row])
        self.assertEqual(self.sync(purge=True)["removed"], 1)
        self.assertEqual(self.sync()["history"], [])


if __name__ == "__main__":
    unittest.main()
