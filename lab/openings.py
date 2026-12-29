"""Post-match windows for opening comparisons and clutch review. No policy training."""

from collections import defaultdict
from math import hypot

BUY = {"full": "full", "eco": "eco", "force": "partial", "half": "partial", "pistol": "pistol"}


def opening(r, i, hz):
    """Most observed area during seconds 6-15. The continuation is computed separately."""
    a = r["a"]
    left, pivot, end = (min(r["b"], a + sec * hz) for sec in (6, 15, 25))
    visits = r["players"][i]["visits"]
    spans = defaultdict(int)
    # Sum tick spans, never frame counts: events add irregularly spaced samples.
    for v in visits:
        spans[v["zone"]] += max(0, min(pivot, v["end"]) - max(left, v["t"]))
    z = max(spans, key=spans.get, default=0)
    if spans[z] < hz:
        z = 0
    arrival = next(
        (v["t"] for v in visits if z and v["zone"] == z and v["end"] > left and v["t"] < pivot),
        None,
    )
    change = next(
        (
            [v["t"], v["zone"]]
            for v in visits
            if v["zone"] and v["zone"] != z and min(end, v["end"]) - max(pivot, v["t"]) >= hz
        ),
        None,
    )
    # Intervals are clipped; no view of a future location after the first 25s.
    path = []
    for v in visits:
        if (
            v["zone"]
            and min(end, v["end"]) - v["t"] >= hz / 2
            and (not path or path[-1][1] != v["zone"])
        ):
            path.append([v["t"], v["zone"]])
    death = next(
        (e["t"] for e in r["events"] if e["k"] == "kill" and e["v"] == i and e["t"] <= end), None
    )
    return dict(
        zone=z, dwell=spans[z] if z else 0, arrival=arrival, change=change, path=path, death=death
    )


def distance(a, b):
    return hypot(a[0] - b[0], a[1] - b[1])


def study_windows(r, hz):
    """Retrospective inclusion only. Keep these labels out of the raw practice snapshots."""
    selected = []
    for j, s in enumerate(r["cases"]):
        t = s["t"]
        end = r["cases"][j + 1]["t"] if j + 1 < len(r["cases"]) else r["b"]
        if end - t < 6 * hz:
            continue
        frames = [f for f in r["frames"] if t <= f[0] < end]
        start = frames[0][1:]
        live = {i for i, p in enumerate(start) if p[4]}
        # No direct damage or flash *between the survivors* for 3s either side.
        contacts = [
            e["t"]
            for e in r["events"]
            if e["k"] in ("damage", "blind")
            and t - 3 * hz <= e["t"] < end
            and e["i"] in live
            and e["v"] in live
            and e["i"] // 5 != e["v"] // 5
        ]
        if any(tick <= t + 3 * hz for tick in contacts):
            continue
        quiet = min(contacts, default=end)
        before = [f for f in frames if f[0] < quiet]
        moved = max((distance(start[i], f[i + 1]) for f in before for i in live), default=0)
        if moved < 200:
            continue
        site = r["plant"]["pos"] if s["post"] else None
        approach = (
            max(
                (
                    distance(start[i], site) - distance(f[i + 1], site)
                    for i in live
                    if i >= 5
                    for f in before
                ),
                default=0,
            )
            if site
            else 0
        )
        selected.append(
            dict(
                t=t,
                end=end,
                quiet=quiet,
                move=round(moved),
                retake=approach >= 350,
                approach=round(approach),
            )
        )
    return selected


def add_windows(d):
    for r in d["rounds"]:
        r["buy"] = {
            side: BUY.get((r["eco"].get(side) or [0, None])[1], "unknown") for side in ("T", "CT")
        }
        for i, p in enumerate(r["players"]):
            p["opening"] = opening(r, i, d["hz"])
        r["study"] = study_windows(r, d["hz"])
