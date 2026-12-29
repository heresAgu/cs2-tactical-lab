"""Decode one SourceTV recording into round-local, tick-indexed replay data."""

import hashlib
import json
import math
from collections import defaultdict
from functools import lru_cache
from itertools import groupby
from pathlib import Path

import awpy
import polars as pl
from awpy import Demo

from .assets import DATA, SAMPLE, VERSION, prepare
from .mirage import DETAILS, NAMES, refine

T, CT = "terrorist", "counter-terrorist"
# x,y,z,yaw,HP,armor,active,pitch,speed,bomb,zone,utility,cash,kit,primary,secondary,eye Z offset,ray,original region
ITEMS = ("smoke_grenades", "flashbangs", "fire_grenades", "he_grenades", "decoy_grenades")
FIXTURE = dict(
    title="IEM Atlanta 2026",
    date="2026-05-13",
    mapNo=1,
    url="https://www.hltv.org/matches/2394170/b8-vs-vitality-iem-atlanta-2026",
    fixture="https://github.com/pnxenopoulos/awpy-fixtures/releases/tag/hltv-de_mirage-2394170",
)


def side(value):
    return {T: "T", CT: "CT"}[value]


def point(row):
    return [round(float(row[k]), 1) for k in "xyz"]


def inside(rows, a, b, key="tick"):
    return [e for e in rows if a <= e[key] <= b]


def zone_lookup():
    # Preserve the file's precedence for overlapping convex volumes.
    volumes = json.loads((DATA / "callouts.json").read_bytes())["de_mirage"]
    hulls = [(i + 1, v["planes"]) for i, v in enumerate(volumes)]

    @lru_cache(maxsize=100000)
    def raw(x, y, z):
        for i, planes in hulls:
            if all(a * x + b * y + c * z <= d + 1e-4 for a, b, c, d in planes):
                return i
        return 0

    labels = [NAMES[v["name"]] for v in volumes] + DETAILS
    names = ["未标区", *[entry[0] for entry in labels]]
    ids = {name: i for i, name in enumerate(names)}

    def zone(x, y, z):
        i = raw(x, y, z)
        return ids.get(refine(names[i] if i else "", x, y, z), 0)

    zone.raw = raw
    zone.labels = labels
    return names, zone


def projectiles(d):
    # Entity slots are reused. Resolve by serial + lifetime, never by index alone.
    smoke = {(s["entity_id"], s["entity_serial"]): s for s in d.smokes.to_dicts()}
    fires = d.fires.to_dicts()
    bursts = defaultdict(list)
    for kind, name in [
        ("he", "hegrenade_detonate"),
        ("flashbang", "flashbang_detonate"),
        ("decoy", "decoy_started"),
    ]:
        if name in d.events.names:
            for e in d.events[name].to_dicts():
                bursts[kind, int(e["entityid"])].append(e)
    paths = []
    rows = d.grenades.sort("start_tick", "entity_id", "entity_serial", "tick").iter_rows(named=True)
    for (start, eid, serial), seq in groupby(
        rows, lambda x: (x["start_tick"], x["entity_id"], x["entity_serial"])
    ):
        samples = list(seq)
        p = samples[0]
        owner, kind = p["thrower_steamid"], p["type"]
        end = samples[-1]["tick"]
        hit, expire, loc, method = end, None, point(samples[-1]), "last"
        if kind == "smoke" and (eid, serial) in smoke:
            s = smoke[eid, serial]
            hit, expire, loc, method = s["start_tick"], s["end_tick"], point(s), "entity"
        elif kind == "molotov":
            candidates = [
                f
                for f in fires
                if f["thrower_steamid"] == owner
                and abs(f["start_tick"] - end) <= 3
                and math.dist(point(f), loc) < 160
            ]
            if len(candidates) == 1:
                f = candidates[0]
                hit, expire, loc, method = f["start_tick"], f["end_tick"], point(f), "linked"
                fires.remove(f)
        else:
            matches = [
                e
                for e in bursts[kind, eid]
                if abs(e["tick"] - end) <= 8 and math.dist(point(e), loc) < 80
            ]
            if len(matches) == 1:
                hit, loc, method = matches[0]["tick"], point(matches[0]), "event"
        path = [[e["tick"], *point(e)] for e in samples[::4] if e["tick"] < hit]
        path.append([hit, *loc])
        paths.append(
            dict(t=start, hit=hit, until=expire, kind=kind, owner=owner, method=method, path=path)
        )
    return paths


def frame(row, zone):
    return [
        *point(row),
        round(row["yaw"], 1) if row["yaw"] is not None else None,
        row["health"],
        row["armor"],
        row["active_weapon"],
        round(row["pitch"], 1) if row["pitch"] is not None else None,
        round(row["velocity"] or 0),
        int(row["has_bomb"] or 0),
        zone(row["x"], row["y"], row["z"]),
        "".join(str(row[k] or 0) for k in ITEMS),
        row["money"],
        int(row["has_defuser"] or 0),
        row["primary_weapon"],
        row["secondary_weapon"],
        round(row["view_z"], 2) if row["view_z"] is not None else None,
        None,
        zone.raw(row["x"], row["y"], row["z"]),
    ]


def decode(path: Path):
    with path.open("rb") as f:
        if f.read(8) != b"PBDEMS2\0":
            raise ValueError("需要已解压的 Source 2 .dem")
        f.seek(0)
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    d = Demo(path)
    if d.header["map_name"] != "de_mirage":
        raise ValueError("本版仅支持 de_mirage")
    calibration = prepare()
    zones, zone = zone_lookup()
    hz = int(d.tick_rate)
    if d.tick_rate != 64:
        raise ValueError("本版仅验证了 64 tick/s 的 SourceTV")
    d.load(
        "rounds",
        "players",
        "round_economy",
        "kills",
        "damages",
        "bomb",
        "grenades",
        "smokes",
        "fires",
        "item_events",
        "blinds",
    )
    roster = {p["steamid"]: p["team_clan_name"] for p in d.players.to_dicts()}
    tables = {
        key: getattr(d, key).to_dicts()
        for key in ("kills", "damages", "bomb", "item_events", "blinds")
    }
    project = projectiles(d)
    rounds = [
        r
        for r in d.rounds.to_dicts()
        if not r["is_knife_round"]
        and r["freeze_end_tick"]
        and r["end_tick"]
        and r["winner_side"] in (T, CT)
    ]
    if not rounds:
        raise ValueError("找不到已完成的正式回合")
    ticks = set()
    for r in rounds:
        a, b = r["freeze_end_tick"], r["end_tick"]
        ticks.update(range(a, b, hz // 8))
        ticks.add(b)
        for key, rows in tables.items():
            if key != "item_events":
                ticks.update(e["tick"] for e in inside(rows, a, b))
        for g in inside(project, a, b, "t"):
            ticks.add(g["t"])
            if g["hit"] <= b:
                ticks.add(g["hit"])
    samples = sorted(ticks)
    prop = "m_vecViewOffset.m_vecZ"
    heights = (
        d.ticks([prop])
        .filter(pl.col("tick").is_in(samples))
        .select("tick", "steamid", pl.col(prop).cast(pl.Float64, strict=False).alias("view_z"))
    )
    shots = (
        d.snapshots(ticks=samples)
        .join(heights, on=["tick", "steamid"], how="left", validate="m:1")
        .sort("tick", "steamid")
    )
    frames = iter(groupby(shots.iter_rows(named=True), lambda s: s["tick"]))
    output = []
    for r in rounds:
        a, b, n = r["freeze_end_tick"], r["end_tick"], r["round_num"]
        timeline = []
        index = {}
        players = []
        for tick, rows in frames:
            if tick < a:
                continue
            people = [s for s in rows if s["side"] in (T, CT)]
            if len(people) != 10 or len({p["steamid"] for p in people}) != 10:
                raise ValueError(f"R{n} tick {tick} 缺少十名有效选手")
            if not index:
                if tick != a or sum(p["side"] == T for p in people) != 5:
                    raise ValueError(f"R{n} 缺少完整开局")
                for p in sorted(people, key=lambda s: (s["side"] != T, s["name"].lower())):
                    sid = p["steamid"]
                    index[sid] = len(players)
                    team = roster.get(sid) or side(p["side"])
                    if digest == SAMPLE:
                        team = {"B8 Esports": "B8", "Team Vitality": "Vitality"}[team]
                    players.append(
                        dict(
                            name=p["name"],
                            team=team,
                            side=side(p["side"]),
                            inventory=p["inventory"],
                            value=p["equipment_value"],
                            helmet=p["has_helmet"],
                        )
                    )
            states = [None] * 10
            for p in people:
                states[index[p["steamid"]]] = frame(p, zone)
            timeline.append([tick, *states])
            if tick == b:
                break
        if not timeline or timeline[-1][0] != b:
            raise ValueError(f"R{n} 录像不完整")
        events = []
        for key, kind in [("kills", "kill"), ("damages", "damage"), ("blinds", "blind")]:
            for e in inside(tables[key], a, b):
                if kind == "blind" and e["victim_steamid"] not in index:
                    continue  # Observer entities can receive flash events too.
                entry = dict(
                    t=e["tick"],
                    k=kind,
                    i=index.get(e["attacker_steamid"], -1),
                    v=index.get(e["victim_steamid"], -1),
                    w=e.get("weapon"),
                )
                if kind == "damage":
                    entry.update(hp=e["health_pre"] - e["health_post"], raw=e["dmg_health"])
                elif kind == "blind":
                    entry.update(sec=round(e["duration"], 2))
                else:
                    entry.update(trade=e["is_trade"], hs=e["headshot"])
                events.append(entry)
        for e in inside(tables["bomb"], a, b):
            events.append(
                dict(
                    t=e["tick"],
                    k=e["event"],
                    i=index.get(e["steamid"], -1),
                    site=e["bombsite"],
                    pos=point(e) if e["x"] is not None else None,
                )
            )
        items = [
            dict(t=e["tick"], i=index[e["steamid"]], k=e["action"], item=e["item"], cost=e["cost"])
            for e in inside(tables["item_events"], r["start_tick"], b)
            if e["steamid"] in index
        ]
        grenades = []
        for g in inside(project, a, b, "t"):
            x, y, z = g["path"][-1][1:]
            grenade = {k: v for k, v in g.items() if k != "owner"} | dict(
                i=index.get(g["owner"], -1), zone=zone(x, y, z)
            )
            if g["hit"] > b:
                # Exclude post-round endpoint evidence from the active round.
                path = [point for point in g["path"] if point[0] <= b]
                if not path:
                    continue
                grenade.update(path=path, hit=path[-1][0], until=None, method="cut", zone=0)
            grenades.append(grenade)
        eco = {
            side(e["side"]): [e["equipment_value"], e["buy_type"]]
            for e in d.round_economy.to_dicts()
            if e["round_num"] == n and e["side"] in (T, CT)
        }
        output.append(
            dict(
                n=n,
                a=a,
                b=b,
                win=side(r["winner_side"]),
                reason=r["reason_name"],
                players=players,
                eco=eco,
                frames=timeline,
                items=items,
                grenades=grenades,
                events=sorted(events, key=lambda e: e["t"]),
            )
        )
    counts = {k: len(v) for k, v in tables.items()} | dict(
        projectiles=len(project),
        smokes=len(d.smokes),
        fires=len(d.fires),
        trajectories=len(d.grenades),
    )
    return dict(
        schema=3,
        callouts=zone.labels,
        source=FIXTURE if digest == SAMPLE else dict(title="本地 Demo"),
        sha=digest,
        parser=awpy.__version__,
        build=d.header["build_num"],
        hz=hz,
        map="de_mirage",
        radar=VERSION,
        calibration=calibration,
        zones=zones,
        raw=counts,
        rounds=output,
    )
