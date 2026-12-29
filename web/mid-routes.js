"use strict";

// Resolve the approach, then examine each participant's own subsequent visits.
// The outcome and destination of the plant are deliberately not features.
const MidRoutes = (() => {
  const methods = {
    hold: ["留在中路", "同一人在中路报点连续停留至少 15 秒。"],
    back: ["退回匪口", "从中路或 B 小退回匪口，连续记录至少 3 秒。"],
    retry: ["回撤再进", "退回匪口至少 3 秒后，再次进入中路或 B 小。"],
    tunnel: ["反走下水道", "从中路或 B 小经下水道回到 B 后巷。"],
    split: ["两边分走", "不同队员分别到达 B 小和拱门，两次到达相隔不超过 10 秒。"],
    short: ["B 小提速", "截至 1:30，至少两人到过 B 小，其中一人已从 B 小走到双拱。"],
  };
  const entryZones = ["匪口", "下水道"];
  const exits = ["中路", "B小"];
  function inspect(m, r) {
    const end = Math.min(r.b, r.plant?.t ?? r.b);
    const limit = Math.min(end, r.a + 55 * m.hz);
    const members = [];
    for (const [i, p] of r.players.slice(0, 5).entries()) {
      const visits = p.visits
        .filter((v) => v.t >= r.a && Math.min(v.end, end) - v.t >= m.hz / 2)
        .map((v) => ({ i, t: v.t, end: Math.min(end, v.end), zone: m.zones[v.zone] }));
      const first = visits.find((v) => v.t <= limit && entryZones.includes(v.zone));
      if (!first) continue;
      const at = visits.findIndex((v) => v.t > first.t && v.t <= limit && exits.includes(v.zone));
      if (at < 0) continue;
      const path = visits.slice(at);
      members.push({ i, via: first.zone, arrival: path[0], path });
    }
    return members;
  }
  function matches(m, r, members) {
    const found = {};
    function record(key, ...facts) {
      const t = facts.at(-1).t;
      if (!found[key] || found[key].t > t) found[key] = { t, facts };
    }
    const shorts = [],
      arches = [];
    for (const { arrival, path } of members) {
      const hold = path.find((v) => v.zone === "中路" && v.end - v.t >= 15 * m.hz);
      if (hold) record("hold", hold);
      const back = path.find((v) => v.zone === "匪口" && v.end - v.t >= 3 * m.hz);
      if (back) {
        record("back", arrival, back);
        const again = path.find((v) => v.t > back.t && exits.includes(v.zone));
        if (again) record("retry", arrival, back, again);
      }
      const under = path.find((v) => v.zone === "下水道");
      const alley = under && path.find((v) => v.t > under.t && v.zone === "B后巷");
      if (alley) record("tunnel", arrival, under, alley);
      shorts.push(...path.filter((v) => v.zone === "B小"));
      arches.push(...path.filter((v) => v.zone === "拱门"));
    }
    for (const a of shorts)
      for (const b of arches) {
        if (a.i !== b.i && Math.abs(a.t - b.t) <= 10 * m.hz)
          record("split", ...[a, b].sort((x, y) => x.t - y.t));
      }
    const limit = r.a + 25 * m.hz;
    const early = shorts.filter((v) => v.t <= limit);
    for (const { i, path } of members) {
      const start = early.find((v) => v.i === i),
        other = early.find((v) => v.i !== i);
      if (!start || !other) continue;
      const arch = path.find((v) => v.zone === "B小双拱" && v.t > start.t && v.t <= limit);
      if (arch) record("short", ...[start, other, arch].sort((a, b) => a.t - b.t));
    }
    return found;
  }
  function scan(games, buyFilter = "full") {
    const pool = games.filter((m) => Field.accepts(m, 10));
    let full = 0;
    const rows = [];
    for (const m of pool)
      for (const r of m.rounds) {
        const isFull = r.buy.T === "full" && r.buy.CT === "full";
        if (buyFilter === "full" && !isFull) continue;
        if (buyFilter === "pistol" && r.buy.T !== "pistol") continue;
        if (buyFilter === "nonfull" && isFull) continue;
        full++;
        const members = inspect(m, r);
        if (members.length < 2) continue;
        const hits = matches(m, r, members);
        rows.push({ m, r, members, hits });
      }
    return { rows, full, games: pool.length };
  }
  return { inspect, scan, methods };
})();
