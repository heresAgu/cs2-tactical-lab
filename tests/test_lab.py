import hashlib
import json
import unittest

from lab.analyze import burst, cases, flash_links
from lab.assets import DATA, SAMPLE, WEB
from lab.extract import zone_lookup
from lab.mirage import refine
from lab.openings import opening, study_windows
from lab.review import angular_delta, signature, stable_look
from lab.sight import MAX_UNITS, direction, geometry


class FixtureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = json.loads(
            (WEB / "match.js")
            .read_text(encoding="utf8")
            .strip()
            .removeprefix("window.MATCH=")
            .removesuffix(";")
        )
        cls.rr = cls.d["rounds"]

    def test_provenance(self):
        with (DATA / "mirage.dem").open("rb") as f:
            self.assertEqual(hashlib.file_digest(f, "sha256").hexdigest(), SAMPLE)
        self.assertEqual(self.d["sha"], SAMPLE)
        self.assertEqual((self.d["hz"], self.d["map"]), (64, "de_mirage"))
        self.assertEqual(len(self.rr), 18)
        winners = [r["players"][0 if r["win"] == "T" else 5]["team"] for r in self.rr]
        self.assertEqual(winners.count("B8"), 5)
        self.assertEqual(winners.count("Vitality"), 13)
        self.assertEqual(winners[:12].count("B8"), 2)
        self.assertEqual(self.rr[12]["players"][0]["team"], "Vitality")

    def test_events(self):
        events = [e for r in self.rr for e in r["events"]]
        self.assertEqual(
            [
                sum(e["k"] == k for e in events)
                for k in ("kill", "damage", "blind", "finish_plant", "defuse")
            ],
            [123, 418, 147, 7, 2],
        )
        actual = []
        for r in self.rr:
            fs = {f[0]: f for f in r["frames"]}
            for e in r["events"]:
                self.assertIn(e["t"], fs)
                if e["k"] == "kill":
                    self.assertEqual(fs[e["t"]][1 + e["v"]][4], 0)
                    actual.append(
                        (e["t"], r["players"][e["i"]]["name"], r["players"][e["v"]]["name"])
                    )
                if e["k"] == "damage":
                    self.assertTrue(0 <= e["hp"] <= 100)
        self.assertEqual(actual[:2], [(2639, "flameZ", "alex666"), (2696, "ZywOo", "esenthial")])

    def test_positions(self):
        z, locate = zone_lookup()
        self.assertEqual(z, self.d["zones"])
        m = self.d["calibration"]
        for r in self.rr:
            self.assertEqual((r["frames"][0][0], r["frames"][-1][0]), (r["a"], r["b"]))
            previous = r["a"] - 1
            for f in r["frames"]:
                self.assertTrue(0 < f[0] - previous <= 8)
                previous = f[0]
                self.assertEqual(len(f), 11)
                for p in f[1:]:
                    self.assertTrue(0 <= (p[0] - m["pos_x"]) / m["scale"] <= 1024)
                    self.assertTrue(0 <= (m["pos_y"] - p[1]) / m["scale"] <= 1024)
            if r["plant"]:
                e = r["plant"]
                self.assertEqual(z[locate(*e["pos"])], e["site"] + "点")
                x, y, _ = e["pos"]
                px = (x - m["pos_x"]) / m["scale"]
                py = (m["pos_y"] - y) / m["scale"]
                # Bounds read visually from the two marked rectangles of this radar.
                if e["site"] == "A":
                    self.assertTrue(510 <= px <= 605 and 735 <= py <= 820)
                else:
                    self.assertTrue(190 <= px <= 280 and 240 <= py <= 340)

    def test_projectiles(self):
        self.assertEqual(sum(len(r["grenades"]) for r in self.rr), 319)
        for r in self.rr:
            ticks = set(f[0] for f in r["frames"])
            for g in r["grenades"]:
                self.assertIn(g["t"], ticks)
                self.assertTrue(0 <= g["i"] < 10)
                self.assertEqual(g["hit"], g["path"][-1][0])
                self.assertTrue(g["t"] <= g["hit"] <= r["b"])
                self.assertTrue(all(a[0] < b[0] for a, b in zip(g["path"], g["path"][1:])))
                if g["until"]:
                    self.assertTrue(g["until"] >= g["hit"])

    def test_actions(self):
        self.assertEqual([r["n"] for r in self.rr if r["curated"]], [6, 11, 15, 17, 18])
        for r in self.rr:
            self.assertEqual(sum("task" in p for p in r["players"]), 5 if r["curated"] else 0)
            self.assertEqual(sorted(r["phases"], key=lambda p: p[0]), r["phases"])
            self.assertEqual(flash_links(r, 64), r["links"])
        r = self.rr[-1]
        self.assertEqual(r["burst"], dict(t=144919, end=145185, people=4, count=6))
        self.assertEqual(len(r["links"]), 2)
        self.assertEqual(len(r["links"][0]["blinds"]), 2)
        self.assertIsNone(burst([dict(i=1, t=100)] * 4, 201, 64))
        self.assertIsNone(burst([dict(i=0, t=100), dict(i=1, t=115), dict(i=2, t=201)], 201, 64))

    def test_case_prefix(self):
        self.assertEqual(sum(len(r["cases"]) for r in self.rr), 34)
        for r in self.rr:
            for case in r["cases"]:
                t = case["t"]
                prefix = dict(
                    events=[e for e in r["events"] if e["t"] <= t],
                    frames=[f for f in r["frames"] if f[0] <= t],
                    b=t + 1,
                )
                self.assertEqual(cases(prefix)[-1], case)
                self.assertFalse(set(case) - {"t", "T", "CT", "post"})

    def test_gear_and_static_rays(self):
        self.assertEqual(self.d["schema"], 3)
        r = self.rr[-1]
        self.assertEqual(r["players"][1]["name"], "flameZ")
        self.assertEqual(r["frames"][0][2][14:16], ["mac10", "glock"])
        self.assertTrue(
            any(e["item"] == "ak47" and e["i"] == 1 and e["k"] == "purchase" for e in r["items"])
        )
        self.assertTrue(all(s[14] is None for s in self.rr[0]["frames"][0][1:6]))
        mesh = geometry()
        valid = 0
        for r in self.rr:
            for f in r["frames"]:
                for p in f[1:]:
                    if not p[4] or mesh is None:
                        self.assertIsNone(p[17])
                        continue
                    valid += 1
                    self.assertTrue(1 <= p[17] <= MAX_UNITS)
                    if valid % 197:
                        continue
                    eye = (p[0], p[1], p[2] + p[16])

                    def clear(length):
                        return mesh.is_visible(
                            eye, tuple(x + unit * length for x, unit in zip(eye, direction(p)))
                        )

                    self.assertTrue(clear(p[17] - 1))
                    if p[17] < MAX_UNITS:
                        self.assertFalse(clear(p[17]))
        if mesh:
            self.assertEqual(valid, self.d["geometry"]["rays"])
            self.assertEqual(valid, 100703)

    def test_look_wrap_and_threshold(self):
        self.assertEqual(angular_delta(179, -179), 2)
        self.assertEqual(angular_delta(-179, 179), -2)
        run = []
        for t in range(0, 49, 8):
            p = self.rr[-1]["frames"][0][1].copy()
            p[3] = 179 if t < 24 else -179
            p[6] = p[14]
            run.append([t, p])
        self.assertEqual(stable_look(run, 0, 64), [0, 48])
        self.assertIsNone(stable_look(run, 0, 64, [(24, 28)]))
        run[3][1][6] = "flashbang"
        self.assertIsNone(stable_look(run, 0, 64))
        # A later anchor stays within 6 degrees of the rest, though the first does not.
        run[3][1][6] = run[3][1][14]
        run.append([56, run[-1][1].copy()])
        for f, angle in zip(run, [0, 4, 7, 9, 8, 8, 8, 8]):
            f[1][3] = angle
        self.assertEqual(stable_look(run, 0, 64), [8, 56])

    def test_guide_evidence(self):
        self.assertEqual(len(self.d["zones"]), 32)
        refs = {}
        for r in self.rr:
            by_tick = {f[0]: f for f in r["frames"]}
            for i, p in enumerate(r["players"]):
                for visit in p["visits"]:
                    t = visit["t"]
                    self.assertEqual(by_tick[t][i + 1][10], visit["zone"])
                    self.assertTrue(by_tick[t][i + 1][4])
                    self.assertGreaterEqual(visit["end"], t)
                    refs[r["n"], i, t] = signature(r, i, by_tick[t], 64)
                    if visit["look"]:
                        a, b = visit["look"]
                        self.assertTrue(t <= a <= b <= visit["end"])
                        self.assertGreaterEqual(b - a, 48)
                        for e in r["events"]:
                            if e["k"] == "blind" and e["v"] == i:
                                self.assertTrue(e["t"] > b or e["t"] + e["sec"] * 64 <= a)
                        first = by_tick[a][i + 1]
                        for f in r["frames"]:
                            if a <= f[0] <= b:
                                s = f[i + 1]
                                self.assertIn(s[6], s[14:16])
                                self.assertEqual(first[6], s[6])
                                self.assertLessEqual(abs(angular_delta(first[3], s[3])), 6)
                                self.assertLessEqual(abs(first[7] - s[7]), 4)
        for r in self.rr:
            for i, p in enumerate(r["players"]):
                for v in p["visits"]:
                    seen = {r["n"]}
                    for n, k, t in v.get("neighbors", []):
                        self.assertNotIn(n, seen)
                        seen.add(n)
                        self.assertEqual(refs[n, k, t][0], refs[r["n"], i, v["t"]][0])
                    for k, t in v.get("peers", []):
                        self.assertEqual(p["side"], r["players"][k]["side"])
                        self.assertNotEqual(k, i)
                        self.assertEqual(refs[r["n"], k, t][0][1], v["zone"])

    def test_retrieval_has_no_future_or_enemy_locations(self):
        r = self.rr[-1]
        f = next(row for row in r["frames"] if row[0] == 145106)
        original = signature(r, 2, f, 64)
        truncated = dict(a=r["a"], players=[dict(side=p["side"]) for p in r["players"]], plant=None)
        masked = f[:6] + [[None] * 4 + [p[4]] for p in f[6:]]
        self.assertEqual(signature(truncated, 2, masked, 64), original)

    def test_mirage_names_and_floors(self):
        labels = self.d["zones"]
        self.assertEqual([x[0] for x in self.d["callouts"]], labels[1:])
        self.assertEqual([labels[z] for z in (9, 11, 15, 5)], ["A1", "匪口", "VIP", "小黑屋"])
        self.assertEqual(refine("", -1100, -637, -255), "VIP下")
        self.assertEqual(refine("", -1100, -637, -168), "VIP")
        self.assertEqual(refine("", -1180, 213, -168), "B小双拱")
        self.assertEqual(refine("下水道", -1180, 213, -360), "下水道")
        self.assertEqual(refine("A点", 20, -2012, -168), "A2楼下")
        self.assertEqual(refine("A2阳台", 20, -2012, -40), "A2阳台")
        living = [p for r in self.rr for f in r["frames"] for p in f[1:] if p[4]]
        self.assertEqual(sum(p[18] == 0 for p in living), 12961)
        self.assertEqual(sum(p[10] == 0 for p in living), 4486)
        self.assertTrue(all(0 <= p[18] <= 23 and 0 <= p[10] <= 31 for p in living))

    def test_opening_windows(self):
        self.assertEqual(self.rr[-1]["buy"], dict(T="full", CT="partial"))
        self.assertEqual(self.rr[1]["buy"]["T"], "eco")
        self.assertEqual([r["n"] for r in self.rr if r["buy"]["T"] == "pistol"], [1, 13])
        for r in self.rr:
            for i, p in enumerate(r["players"]):
                o = p["opening"]
                self.assertLessEqual(o["dwell"], 9 * 64)
                self.assertTrue(all(r["a"] <= t <= r["a"] + 25 * 64 for t, z in o["path"]))
                if o["arrival"] is not None:
                    self.assertLess(o["arrival"], r["a"] + 15 * 64)
                    self.assertGreaterEqual(o["dwell"], 64)
                # No subsequent visit, survival or result can decide the 6-15s role.
                limit = r["a"] + 15 * 64
                visits = [dict(v, end=min(v["end"], limit)) for v in p["visits"] if v["t"] <= limit]
                prefix = dict(a=r["a"], b=limit, players=[dict(visits=visits)], events=[])
                before = opening(prefix, 0, 64)
                for key in ["zone", "dwell", "arrival"]:
                    self.assertEqual(o[key], before[key])
        self.assertEqual(
            [self.d["zones"][r["players"][7]["opening"]["zone"]] for r in self.rr[:12]],
            ["B点"] * 12,
        )
        for n, expected in [(15, "侧道"), (18, "电视房")]:
            o = self.rr[n - 1]["players"][2]["opening"]
            self.assertEqual(self.d["zones"][o["zone"]], "匪口")
            self.assertEqual(self.d["zones"][o["change"][1]], expected)

    def test_selective_review(self):
        chosen = [(r["n"], w) for r in self.rr for w in r["study"]]
        self.assertEqual([n for n, _ in chosen], [11, 12, 12, 13, 16, 16, 17])
        self.assertEqual(sum(w["retake"] for n, w in chosen), 4)
        for n, w in chosen:
            r = self.rr[n - 1]
            self.assertGreaterEqual(w["end"] - w["t"], 6 * 64)
            self.assertGreater(w["quiet"] - w["t"], 3 * 64)
            self.assertGreaterEqual(w["move"], 200)
            if w["retake"]:
                self.assertGreaterEqual(w["approach"], 350)
                self.assertGreaterEqual(w["t"], r["plant"]["t"])
            self.assertEqual(study_windows(dict(r, win="other"), 64), r["study"])
        r = self.rr[11]
        w = r["study"][0]
        contact = dict(t=w["t"] + 64, k="damage", i=9, v=4)
        self.assertNotIn(w, study_windows(dict(r, events=[*r["events"], contact]), 64))


if __name__ == "__main__":
    unittest.main()
