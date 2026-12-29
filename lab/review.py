"""Build replay-only evidence, keeping the observed continuation out of retrieval features."""

from collections import defaultdict
from itertools import groupby, takewhile
from math import hypot


def angular_delta(before, after):
    return (after - before + 180) % 360 - 180


def stable_look(run, i, hz, flashes=()):
    """Longest contiguous view within 6° yaw and 4° pitch of its first sample.
    Test all eligible anchors: a later anchor may last longer than an earlier one.
    Use elapsed game time, not sample counts. Skip recorded flash exposure.
    """
    best = None
    duration = 0

    def valid(t, p):
        return (
            p[3] is not None
            and p[7] is not None
            and p[6]
            and p[6] in p[14:16]
            and not any(a <= t < b for a, b in flashes)
        )

    # Blind event ticks are explicitly sampled. Missing views and exposure break a run.
    samples = [f[i + 1] if valid(f[0], f[i + 1]) else None for f in run]
    for k, anchor in enumerate(samples):
        a = run[k][0]
        if run[-1][0] - a < hz * 0.75 or run[-1][0] - a <= duration:
            break
        if anchor is None:
            continue
        for j in range(k + 1, len(run)):
            p = samples[j]
            if (
                p is None
                or p[6] != anchor[6]
                or abs(angular_delta(anchor[3], p[3])) > 6
                or abs(anchor[7] - p[7]) > 4
            ):
                break
            span = run[j][0] - a
            if span >= hz * 0.75 and span > duration:
                duration = span
                best = [a, run[j][0]]
    return best


def segments(r, i, hz):
    visits = []
    flashes = [
        (e["t"], e["t"] + e["sec"] * hz) for e in r["events"] if e["k"] == "blind" and e["v"] == i
    ]
    live = takewhile(lambda f: f[i + 1][4] > 0, r["frames"])
    for zone, frames in groupby(live, lambda f: f[i + 1][10]):
        run = list(frames)
        first, last = run[0], run[-1]
        visits.append(
            dict(t=first[0], end=last[0], zone=zone, look=stable_look(run, i, hz, flashes))
        )
    return visits


def peers(r, i, visit, hz):
    """Who entered the *same named region* near this time, not inferred communication."""
    if not visit["zone"]:
        return []
    paired = []
    for k, p in enumerate(r["players"]):
        if k == i or p["side"] != r["players"][i]["side"]:
            continue
        candidates = [
            s
            for s in p["visits"]
            if s["zone"] == visit["zone"]
            and s["end"] - s["t"] >= hz / 2
            and abs(visit["t"] - s["t"]) <= 8 * hz
            and min(s["end"], visit["end"]) >= max(visit["t"], s["t"])
        ]
        if candidates:
            other = min(candidates, key=lambda s: abs(visit["t"] - s["t"]))
            paired.append([k, other["t"]])
    return sorted(paired, key=lambda x: x[1])


def signature(r, i, f, hz):
    """Only data observed up to and including this snapshot. No enemy coordinates."""
    p = f[i + 1]
    side = r["players"][i]["side"]
    plant = r["plant"]
    post = bool(plant and plant["t"] <= f[0])
    start = plant["t"] if post else r["a"]
    own = [a for k, a in enumerate(f[1:]) if r["players"][k]["side"] == side and a[4]]
    opponents = sum(bool(a[4]) for a in f[1:]) - len(own)
    features = (
        (f[0] - start) / (20 * hz),
        len(own),
        opponents,
        p[4] / 100,
        p[9],
        int(bool(p[14])),
        *[int(n) / 2 for n in p[11]],
    )
    return (side, p[10], post), features, p[:2]


def cost(a, b):
    _, values, xy = a
    _, other, pos = b
    return (
        sum(abs(x - y) for x, y in zip(values, other)) + hypot(xy[0] - pos[0], xy[1] - pos[1]) / 500
    )


def nearest(pool, n, state, count=3):
    """Return at most one observation per *other* round. No candidate outcome filtering."""
    best = {}
    for rn, j, t, ref in pool:
        if rn == n or state[0] != ref[0]:
            continue
        distance = cost(state, ref)
        if rn not in best or distance < best[rn][0]:
            best[rn] = (distance, rn, j, t)
    return [[rn, j, t] for _, rn, j, t in sorted(best.values())[:count]]


def annotate(d):
    hz = d["hz"]
    pool = defaultdict(list)
    queries = []
    for r in d["rounds"]:
        by_tick = {f[0]: f for f in r["frames"]}
        for i, p in enumerate(r["players"]):
            p["visits"] = segments(r, i, hz)
            p["changes"] = []
            prev = r["frames"][0][i + 1][14:16]
            for f in r["frames"][1:]:
                s = f[i + 1]
                if not s[4]:
                    break
                if s[14:16] != prev:
                    p["changes"].append(f[0])
                    prev = s[14:16]
        for i, p in enumerate(r["players"]):
            for v in p["visits"]:
                if not v["zone"]:
                    continue
                v["peers"] = peers(r, i, v, hz)
                sig = signature(r, i, by_tick[v["t"]], hz)
                pool[sig[0]].append((r["n"], i, v["t"], sig))
                queries.append((r["n"], v, sig))
    for n, v, sig in queries:
        v["neighbors"] = nearest(pool[sig[0]], n, sig)
