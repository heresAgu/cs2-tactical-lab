"use strict";
// The opening signature is computed independently of kills after 25s, site and result.
// The three lanes are an explicit Mirage convention, not inferred roles or ownership.
const MidAnalysis = (() => {
  const zones = [
    ["A1", "A1外", "匪跳", "跳台", "A2阳台", "A2楼下", "A二楼", "A点", "警亭"],
    [
      "中路",
      "匪口",
      "侧道",
      "拱门口",
      "拱门",
      "VIP下",
      "VIP",
      "小黑屋",
      "B小",
      "B小双拱",
      "沙袋",
      "下水道",
      "丛林",
    ],
    ["B后巷", "B二楼", "B点", "B沙发", "白车", "超市", "电视房"],
  ];
  const lanes = ["A 侧", "中路", "B 侧"];
  const region = new Map(zones.flatMap((row, k) => row.map((z) => [z, k])));
  const lane = (z) => region.get(z) ?? -1;
  const label = (a) => a.map((n, i) => lanes[i] + " " + n).join(" · ");
  function opening(m, r, p) {
    const durations = [0, 0, 0];
    for (const v of p.visits) {
      const j = lane(m.zones[v.zone]);
      if (j < 0) continue;
      durations[j] += Math.max(0, Math.min(v.end, r.a + 24 * m.hz) - Math.max(v.t, r.a + 10 * m.hz));
    }
    const best = Math.max(...durations);
    return best < 3 * m.hz || durations.filter((x) => x === best).length !== 1
      ? -1
      : durations.indexOf(best);
  }
  function snapshot(row, tick) {
    const { r, m, offset } = row;
    const f = stateAt(tick, r).slice(1 + offset, 6 + offset);
    const at = f.map((p) => (p[4] ? m.zones[p[10]] : "出局"));
    const counts = [0, 0, 0];
    for (const z of at) {
      const i = lane(z);
      if (i >= 0) counts[i]++;
    }
    return { f, at, counts };
  }
  function shift(row) {
    const { m, r, end, base } = row;
    // 5 consecutive observations, including both endpoints, cover a two-second interval.
    const hits = [0, 0, 0];
    for (let t = r.a + 25 * m.hz; t <= end; t += m.hz / 2) {
      const { counts } = snapshot(row, t);
      for (let i = 0; i < 3; i++) {
        hits[i] = counts[i] >= 3 && counts[i] > base[i] ? hits[i] + 1 : 0;
        if (hits[i] === 5) return { lane: i, t: t - 2 * m.hz, confirm: t };
      }
    }
    return null;
  }
  function rowFor(m, r, side) {
    const offset = side === "T" ? 0 : 5;
    const end = Math.min(r.b, r.plant?.t ?? r.b);
    if (end < r.a + 25 * m.hz) return null;
    const players = r.players.slice(offset, offset + 5);
    const from = players.map((p) => opening(m, r, p));
    const base = lanes.map((_, i) => from.filter((v) => v === i).length);
    const row = {
      m,
      r,
      side,
      offset,
      players,
      team: players[0].team,
      end,
      from,
      base,
      key: [side, r.buy.T, r.buy.CT, ...base].join("|"),
    };
    row.valid =
      end >= r.a + 45 * m.hz &&
      !from.includes(-1) &&
      snapshot(row, r.a + 25 * m.hz).f.every((p) => p[4] > 0);
    row.shift = row.valid ? shift(row) : null;
    return row;
  }
  let cache;
  function rows() {
    return (cache ??= series
      .flatMap((m) => m.rounds.flatMap((r) => ["T", "CT"].map((side) => rowFor(m, r, side))))
      .filter(Boolean));
  }
  function groups(limit, side, team = "") {
    const byKey = new Map();
    for (const x of rows()) {
      if (!x.valid || x.side !== side || (team && x.team !== team) || !Field.accepts(x.m, limit))
        continue;
      if (!byKey.has(x.key)) byKey.set(x.key, []);
      byKey.get(x.key).push(x);
    }
    return [...byKey.values()].filter((g) => g.length >= 2).sort((a, b) => b.length - a.length);
  }
  function branch(x) {
    return x.shift?.lane ?? 3;
  }
  function representatives(group, seed = group[0]) {
    const start = [seed];
    const candidates = group.filter((x) => x !== seed);
    while (candidates.length && start.length < 3) {
      // Prefer a different path, then a different team. No sorting by match outcome.
      const cost = (x) =>
        2 * Number(start.some((y) => branch(x) === branch(y))) +
        Number(start.some((y) => x.team === y.team));
      candidates.sort((a, b) => cost(a) - cost(b));
      start.push(candidates.shift());
    }
    return start;
  }
  function events(x) {
    const { m, r, end, offset } = x,
      begin = r.a + 25 * m.hz;
    const within = (e) => e.t >= begin && e.t <= end;
    const ev = [];
    const first = r.events.find((e) => e.k === "kill" && within(e) && e.v >= 0);
    if (first) ev.push({ t: first.t, label: esc(r.players[first.v].name) + " 出局" });
    if (x.shift) ev.push({ t: x.shift.t, label: lanes[x.shift.lane] + "增员" });
    const pass = r.events.find((e) => e.k === "pickup" && within(e) && e.i >= 0);
    if (pass) ev.push({ t: pass.t, label: esc(r.players[pass.i].name) + " 拾包" });
    const throws = r.grenades
      .filter((g) => within(g) && g.i >= offset && g.i < offset + 5)
      .sort((a, b) => a.t - b.t);
    let best = 0;
    for (const g of throws) {
      const slice = throws.filter((h) => h.t >= g.t && h.t <= g.t + 5 * m.hz);
      const n = new Set(slice.map((h) => h.i)).size;
      if (n >= 2 && slice.length >= 3 && slice.length > best) {
        best = slice.length;
        const i = ev.findIndex((e) => e.burst);
        if (i >= 0) ev.splice(i, 1);
        ev.push({ t: g.t, label: `${n} 人投 ${best} 颗`, burst: true });
      }
    }
    ev.push({ t: end, label: r.plant ? esc(r.plant.site) + " 点下包" : "回合结束" });
    return ev.sort((a, b) => a.t - b.t);
  }
  return {
    rows,
    groups,
    branch,
    representatives,
    events,
    opening,
    snapshot,
    shift,
    rowFor,
    lane,
    label,
    lanes,
    zones,
  };
})();
