"""Interpretable features. No hidden-intent labels or causal estimates."""

from itertools import groupby

from . import sight
from .assets import SAMPLE
from .lessons import LESSONS
from .openings import add_windows
from .review import annotate


def route(frames, i, hz):
    # Filter brief excursions across callout boundaries. Preserve first entry ticks.
    visits = []
    for zone, group in groupby(frames, lambda f: f[i + 1][10] if f[i + 1][4] else 0):
        run = list(group)
        if zone and run[-1][0] - run[0][0] >= hz / 2 and (not visits or visits[-1][1] != zone):
            visits.append([run[0][0], zone])
    return visits


def burst(throws, cut, hz):
    # A descriptive metric only. Prevent post-plant events dominating pre-plant patterns.
    throws = sorted((g for g in throws if 0 <= g["i"] < 5 and g["t"] < cut), key=lambda g: g["t"])
    groups = []
    for j, g in enumerate(throws):
        hits = [e for e in throws[j:] if e["t"] - g["t"] <= 5 * hz]
        people = len({e["i"] for e in hits})
        if people >= 2 and len(hits) >= 3:
            groups.append(dict(t=g["t"], end=hits[-1]["t"], count=len(hits), people=people))
    return max(groups, key=lambda g: (g["count"], g["people"], g["t"] - g["end"]), default=None)


def flash_links(r, hz):
    """One record per death. Keep competing flash candidates together."""
    flashes = [e for e in r["events"] if e["k"] == "blind" and e["i"] >= 0]
    links = []
    for kill in r["events"]:
        if kill["k"] != "kill" or kill["i"] < 0 or kill["v"] < 0:
            continue
        matches = [
            e
            for e in flashes
            if e["v"] == kill["v"]
            and e["i"] != kill["i"]
            and e["i"] // 5 == kill["i"] // 5 != kill["v"] // 5
            and 0 < kill["t"] - e["t"] <= min(4, e["sec"]) * hz
        ]
        if matches:
            links.append(dict(t=kill["t"], i=kill["i"], v=kill["v"], blinds=matches))
    return links


def cases(r):
    # Only state transitions. Never include a future result or adversary coordinates in a lookup key.
    result = []
    last = None
    groups = groupby(r["events"], lambda e: e["t"])
    states = {f[0]: f[1:] for f in r["frames"]}
    planted = False
    for tick, seq in groups:
        kinds = {e["k"] for e in seq}
        if "finish_plant" in kinds:
            planted = True
        if not kinds & {"kill", "finish_plant"} or tick >= r["b"]:
            continue
        ps = states[tick]
        nt, nc = (sum(p[4] > 0 for p in side) for side in (ps[:5], ps[5:]))
        key = (nt, nc, planted)
        if key != last and 1 <= min(nt, nc) <= 2 and max(nt, nc) <= 3:
            result.append(dict(t=tick, T=nt, CT=nc, post=planted))
        last = key
    return result


def analyze(d):
    sight.attach(d)
    hz = d["hz"]
    for r in d["rounds"]:
        a, b = r["a"], r["b"]
        plant = next((e for e in r["events"] if e["k"] == "finish_plant"), None)
        kills = [e for e in r["events"] if e["k"] == "kill"]
        peak = burst(r["grenades"], plant["t"] if plant else b + 1, hz)
        r.update(
            burst=peak,
            plant=plant,
            cases=cases(r),
            trades=sum(bool(e["trade"]) for e in kills),
            links=flash_links(r, hz),
        )
        for i, p in enumerate(r["players"]):
            p["route"] = route(r["frames"], i, hz)
        lesson = LESSONS.get(r["n"]) if d["sha"] == SAMPLE else None
        if lesson:
            title, desc, focus, stages, cards = lesson
            r["phases"] = [
                [plant["t"] if t == "plant" else a + round(t * hz), name, note]
                for t, name, note in stages
            ]
            for p in r["players"][:5]:
                p["task"] = cards[p["name"]]
            r.update(title=title, desc=desc, focus=a + round(focus * hz), curated=True)
        else:
            phases = [[a, "开局分线", "按左侧编号查看出发位置和移动方向。"]]
            if peak and peak["t"] > a + hz:
                phases.append(
                    [
                        peak["t"],
                        "集中投掷",
                        f"{peak['people']} 人在 5 秒内投出 {peak['count']} 颗道具。",
                    ]
                )
            if kills:
                e = kills[0]
                phases.append(
                    [e["t"], "首次减员", "查看双方距离和后续接应，首杀时间晚于或等于首次接触。"]
                )
            if plant:
                phases.append(
                    [plant["t"], plant["site"] + " 点下包", "查看下包后各队存活人员的分布。"]
                )
            phases.sort(key=lambda p: p[0])
            title = (
                plant["site"] + " 点下包" if plant else ("多人集中投掷" if peak else "未下包回合")
            )
            r.update(
                phases=phases,
                title=title,
                desc="自动提取事件节点，未标注主观意图。",
                focus=phases[min(1, len(phases) - 1)][0],
                curated=False,
            )
    annotate(d)
    add_windows(d)
    return d
