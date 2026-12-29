"use strict";

// The selectors are scoped to Lessons' SHA-verified fixtures. Pick the teaching
// question here, then resolve every throw, coordinate and arrival from the demo.
const Coordination = (() => {
  const plans = {
    "2394979/18": [
      {
        label: "中路",
        sample: true,
        // Granule: player slot, type, observed endpoint, player to follow, next zone.
        entries: [
          [1, "smoke", "VIP", 0, "匪口"],
          [3, "smoke", "匪口", 2, "匪口"],
          [2, "molotov", "VIP下", 2, "沙袋"],
          [2, "he", "中路", 2, "沙袋"],
          [0, "he", "拱门", 0, "沙袋"],
          [0, "flashbang", "沙袋", 2, "沙袋"],
          [0, "smoke", "拱门", 0, "拱门"],
        ],
      },
      {
        label: "同期 A 侧",
        entries: [
          [3, "smoke", "A点", 2, "VIP下"],
          [3, "molotov", "未标区", 2, "VIP下"],
          [3, "flashbang", "未标区", 2, "VIP下"],
          [4, "flashbang", "A点", 2, "VIP下"],
          [3, "flashbang", "未标区", 2, "VIP下"],
        ],
      },
    ],
    "2394979/5": [
      {
        label: "中路",
        entries: [
          [4, "smoke", "VIP", 2, "匪口"],
          [3, "smoke", "匪口", 2, "匪口"],
          [1, "smoke", "拱门", 0, "匪口"],
          [1, "smoke", "拱门", 1, "拱门"],
        ],
      },
      {
        label: "同期 A 侧",
        entries: [
          [4, "molotov", "A点", 4, "A1"],
          [4, "flashbang", "未标区", 4, "A1"],
          [4, "flashbang", "未标区", 4, "A1"],
          [1, "he", "A点", 1, "A点"],
        ],
      },
    ],
    "2394991/20": [
      {
        label: "中路与 B 小",
        entries: [
          [4, "smoke", "匪口", 1, "匪口"],
          [0, "smoke", "VIP", 0, "匪口"],
          [3, "flashbang", "下水道", 3, "电视房"],
          [2, "smoke", "拱门", 2, "拱门"],
          [2, "molotov", "B小", 1, "B小"],
        ],
      },
    ],
    "2394979/19": [
      {
        label: "两路合看",
        entries: [
          [2, "smoke", "VIP", 4, "沙袋"],
          [1, "smoke", "匪口", 1, "匪口"],
          [4, "molotov", "VIP下", 4, "沙袋"],
          [2, "flashbang", "下水道", 2, "下水道"],
          [0, "flashbang", "沙袋", 1, "匪口"],
          [0, "smoke", "拱门", 0, "B小"],
          [0, "molotov", "拱门", 0, "小黑屋"],
          [0, "smoke", "B小", 4, "B小"],
        ],
      },
    ],
    "2394983/6": [
      {
        label: "转点",
        entries: [
          [2, "smoke", "VIP", 1, "匪家"],
          [4, "smoke", "拱门", 3, "侧道"],
          [4, "molotov", "拱门", 1, "匪家"],
          [4, "flashbang", "拱门", 2, "电视房"],
          [3, "molotov", "白车", 3, "B点"],
        ],
      },
    ],
    "2395002/13": [
      {
        label: "两路进 B",
        entries: [
          [2, "smoke", "VIP", 1, "B小"],
          [3, "smoke", "拱门", 1, "B小"],
          [0, "flashbang", "未标区", 2, "B小双拱"],
          [0, "flashbang", "未标区", 0, "B二楼"],
          [4, "molotov", "未标区", 1, "B小双拱"],
        ],
      },
    ],
    "2393240/21": [
      {
        label: "第一轮",
        entries: [
          [1, "smoke", "跳台", 3, "A1"],
          [3, "flashbang", "未标区", 2, "A1外"],
          [2, "smoke", "A点", 0, "A点"],
          [4, "molotov", "A点", 3, "A1"],
          [2, "flashbang", "未标区", 3, "A1"],
          [4, "flashbang", "A2阳台", 0, "A点"],
        ],
      },
      {
        label: "后续",
        entries: [
          [4, "flashbang", "A2阳台", 0, "A点"],
          [2, "flashbang", "未标区", 1, "A1"],
          [4, "he", "A2阳台", 3, "匪跳"],
          [1, "flashbang", "未标区", 3, "A点"],
          [3, "flashbang", "未标区", 4, "A2阳台"],
          [1, "flashbang", "未标区", 2, "A点"],
        ],
      },
    ],
    "2393238/18": [
      {
        label: "二楼进 B",
        entries: [
          [0, "flashbang", "未标区", 1, "B点"],
          [2, "smoke", "超市", 0, "B点"],
          [4, "flashbang", "B点", 1, "B点"],
          [1, "flashbang", "B点", 1, "B点"],
          [2, "flashbang", "未标区", 1, "B点"],
          [0, "flashbang", "未标区", 1, "B点"],
          [3, "molotov", "白车", 0, "B二楼"],
          [2, "flashbang", "未标区", 0, "B点"],
        ],
      },
    ],
    "2395001/20": [
      {
        label: "换位前后",
        entries: [
          [7, "smoke", "中路", 9, "B小双拱"],
          [6, "smoke", "B二楼", 9, "B点"],
        ],
      },
    ],
  };
  const kinds = ["smoke", "flashbang", "molotov", "he", "decoy"];
  const measured = (g) => ["event", "entity", "linked"].includes(g.method);
  const position = (c, i, t) => {
    const p = stateAt(t, c.r)[i + 1];
    return p[4] ? c.m.zones[p[10]] : "出局";
  };
  function visit(m, r, i, from, zone) {
    return r.players[i].visits.find(
      (v) => v.t >= from && v.end - v.t >= m.hz / 2 && m.zones[v.zone] === zone,
    );
  }
  // Select only by routes and economy. Do not use the items we measure or who won.
  function midRounds(matches) {
    const out = [];
    for (const m of matches) {
      if (!Field.accepts(m, 10)) continue;
      for (const r of m.rounds) {
        if (r.buy.T !== "full" || r.buy.CT !== "full") continue;
        const limit = r.a + m.hz * 25;
        const members = [];
        for (let i = 0; i < 5; i++) {
          const start = r.players[i].visits.find(
            (v) => v.end - v.t >= m.hz / 2 && ["匪口", "沙袋"].includes(m.zones[v.zone]),
          );
          if (!start) continue;
          const mid = visit(m, r, i, start.t, "中路");
          if (mid && mid.t <= limit) members.push({ i, t: mid.t });
        }
        if (members.length >= 2) out.push({ m, r, members, limit });
      }
    }
    return out;
  }
  let sample;
  function compare(item) {
    const { g, dest } = item;
    return (sample ??= midRounds(series)).map((row) => {
      const { m, r, limit } = row;
      const match = r.grenades.find(
        (x) =>
          x.i >= 0 &&
          x.i < 5 &&
          x.t >= r.a &&
          x.t <= limit &&
          measured(x) &&
          x.kind === g.kind &&
          m.zones[x.zone] === dest,
      );
      return { ...row, match };
    });
  }
  function resolve(c, g, actor, target) {
    const { m, r } = c;
    if (!measured(g) || !g.path.length || g.hit < g.t || g.path.at(-1)[0] !== g.hit) return null;
    const entry = visit(m, r, actor, g.hit, target);
    if (!entry || entry.t > c.end || entry.t - g.hit > 10 * m.hz) return null;
    const at = entry.t;
    const peer = c.roles
      .flatMap(({ i }) => {
        if (i === actor) return [];
        const v = visit(m, r, i, at, target);
        return v && v.t - at <= 1.5 * m.hz && v.t <= c.end ? [{ i, t: v.t }] : [];
      })
      .sort((a, b) => a.t - b.t)[0];
    return {
      g,
      actor,
      target,
      at,
      peer,
      source: position(c, g.i, g.t),
      dest: m.zones[g.zone],
      from: Math.max(r.a, g.t - m.hz),
      to: Math.min(r.b, (peer?.t ?? at) + m.hz / 2),
    };
  }
  function compile(c) {
    const plan = c.throws ?? plans[c.id + "/" + c.n];
    if (!plan) return [];
    const { r, m } = c;
    // Repeated identical throws are consumed once, chronologically per player.
    const used = new Set(),
      groups = [];
    for (const p of plan) {
      const items = [];
      for (const [i, kind, zone, actor, target] of p.entries) {
        const g = r.grenades.find(
          (x) =>
            x.t >= r.a &&
            x.t <= c.end &&
            x.i === i &&
            x.kind === kind &&
            m.zones[x.zone] === zone &&
            !used.has(x),
        );
        const item = g && resolve(c, g, actor, target);
        if (!item) {
          console.warn("配合节点无法核对", c.id, c.n, i, kind, zone, target);
          return [];
        }
        used.add(g);
        if (p.sample && g.t <= r.a + 25 * m.hz) item.rows = compare(item);
        items.push(item);
      }
      groups.push({ label: p.label, items: items.sort((a, b) => a.g.t - b.g.t) });
    }
    return groups;
  }
  return { compile, kinds, position, midRounds };
})();
