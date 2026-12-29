"""Cross-event fixture integrity checks. No network or parsing required."""

import hashlib
import json
import unittest
from collections import Counter
from pathlib import Path

from lab.series import GAMES, archive_url

ROOT = Path(__file__).resolve().parents[1]


class SeriesTest(unittest.TestCase):
    def test_catalog(self):
        self.assertEqual(len({g["sha"] for g in GAMES}), 11)
        self.assertEqual(len({g["id"] for g in GAMES}), 11)
        self.assertEqual(sum(sum(g["score"]) for g in GAMES), 241)
        index = (ROOT / "web/index.html").read_text("utf8")
        field = (ROOT / "web/field.js").read_text("utf8")
        for g in GAMES:
            self.assertEqual(index.count(f"match-{g['id']}.js"), 1)
            self.assertIn(g["sha"], field)
            self.assertIn(str(g["id"]), g["file"])
            self.assertIn(f"-m{g['mapNo']}-mirage.dem", g["file"])
            self.assertIn("/blob/", archive_url(g))

    def test_source_digests(self):
        for g in GAMES:
            with self.subTest(match=g["id"]):
                path = ROOT / f"data/{g['id']}.dem"
                if not path.is_file():
                    self.skipTest(f"Optional recording missing: {path.name}")
                with path.open("rb") as f:
                    self.assertEqual(hashlib.file_digest(f, "sha256").hexdigest(), g["sha"])

    def test_replay_builds(self):
        for g in GAMES:
            with self.subTest(match=g["id"]):
                path = ROOT / f"web/match-{g['id']}.js"
                if not path.is_file():
                    self.skipTest(f"Optional replay missing: {path.name}")
                raw = path.read_text("utf8").strip()
                d = json.loads(raw.removeprefix("window.SERIES.push(").removesuffix(");"))
                self.assertEqual(d["map"], "de_mirage")
                self.assertEqual(d["build"], 10752 if g.get("event") == "rio" else 10772)
                self.assertEqual(d["sha"], g["sha"])
                self.assertEqual(d["source"]["date"], g["date"])
                self.assertEqual(d["source"]["archive"], archive_url(g))
                self.assertEqual(d["hz"], 64)
                self.assertEqual([r["n"] for r in d["rounds"]], list(range(1, sum(g["score"]) + 1)))
                wins = Counter()
                for r in d["rounds"]:
                    self.assertEqual([p["side"] for p in r["players"]], ["T"] * 5 + ["CT"] * 5)
                    self.assertEqual({p["team"] for p in r["players"]}, set(g["teams"]))
                    self.assertEqual(len(set(p["name"] for p in r["players"])), 10)
                    self.assertTrue(all(len(f) == 11 for f in r["frames"]))
                    self.assertTrue(
                        all(
                            p["opening"]["arrival"] is None
                            or r["a"] <= p["opening"]["arrival"] <= r["a"] + 15 * d["hz"]
                            for p in r["players"]
                        )
                    )
                    wins[r["players"][0 if r["win"] == "T" else 5]["team"]] += 1
                self.assertEqual(dict(wins), dict(zip(g["teams"], g["score"])))
