"use strict";

// Deterministic CT defensive setup and off-meta play scanner for Mirage.
// Uses only pre-plant/pre-end CT visits, verified utility, and 1:40 sector counts.
// Never uses round outcome (r.win) or planted site (r.plant.site) as features.
const CTRoutes = (() => {
  const sectorOf = (z) => {
    if (["A点", "警亭", "跳台", "丛林", "A2阳台", "A2楼下", "匪跳", "A1", "A1外", "A二楼"].includes(z))
      return 0;
    if (["VIP", "VIP下", "拱门", "拱门口", "中路", "沙袋", "匪口", "下水道", "小黑屋"].includes(z))
      return 1;
    if (["B点", "B沙发", "白车", "超市", "B小", "B小双拱", "B二楼", "B后巷", "电视房"].includes(z))
      return 2;
    return -1;
  };
  const measured = (g) => ["event", "entity", "linked"].includes(g.method);
  const methods = {
    mid_util: ["中路道具反制", "1:30 前在中路、沙袋或匪口生效至少 2 颗 CT 烟或火。"],
    mid_agg: ["中路前压", "1:20 前至少一名 CT 持续进入中路、沙袋或匪口反清。"],
    under: ["抢下水道", "1:20 前至少一名 CT 持续进入下水道拿信息或反清。"],
    a_push: ["A 区前压", "1:20 前至少一名 CT 持续前压至 A1、A1外 或 A二楼。"],
    b2_push: ["B 二楼前压", "1:20 前至少一名 CT 持续前压至 B二楼 或 B后巷。"],
    stack: ["重防 / 赌点", "1:40 五人存活时单区至少 3 人重防，或放空 A/B 任一包点。"],
  };

  function formationLabel(counts, alive) {
    if (alive < 5) return counts.join("-") + "（已减员）";
    const [a, mid, b] = counts;
    const code = `${a}-${mid}-${b}`;
    if (a === 5 || b === 5) return `${code} 全赌${a === 5 ? " A" : " B"}`;
    if (a >= 4 || b >= 4) return `${code} 重赌${a >= 4 ? " A" : " B"}`;
    if (a === 0 || b === 0) return `${code} 放空${a === 0 ? " A" : " B"}`;
    if (a >= 3) return `${code} 重 A`;
    if (b >= 3) return `${code} 重 B`;
    if (mid >= 3) return `${code} 重中`;
    if (a === 2 && mid === 1 && b === 2) return "2-1-2 标准";
    if (mid === 2) return `${code} 双中`;
    return code;
  }

  function inspect(m, r) {
    const hz = m.hz;
    const end = Math.min(r.b, r.plant?.t ?? r.b);
    const limit35 = Math.min(end, r.a + 35 * hz);
    const limit25 = Math.min(end, r.a + 25 * hz);
    const probe15 = Math.min(end, r.a + 15 * hz);

    const st15 = stateAt(probe15, r);
    const counts = [0, 0, 0];
    const snapshot15 = [];
    let alive15 = 0;
    for (let i = 5; i < 10; i++) {
      const fp = st15[i + 1];
      if (!fp || !fp[4]) continue;
      alive15++;
      const zone = m.zones[fp[10]] || "未标区";
      const s = sectorOf(zone);
      if (s >= 0) counts[s]++;
      snapshot15.push({ i, t: probe15, zone, sector: s });
    }

    const hits = {};
    function findVisits(zones) {
      const found = [];
      for (let i = 5; i < 10; i++) {
        const v = r.players[i].visits.find(
          (x) =>
            x.t >= r.a &&
            x.t <= limit35 &&
            Math.min(x.end, end) - x.t >= hz / 2 &&
            zones.includes(m.zones[x.zone]),
        );
        if (v) found.push({ i, t: v.t, end: Math.min(end, v.end), zone: m.zones[v.zone] });
      }
      return found.sort((a, b) => a.t - b.t);
    }

    const under = findVisits(["下水道"]);
    if (under.length) hits.under = { t: under[0].t, facts: under };

    const midAgg = findVisits(["中路", "沙袋", "匪口"]);
    if (midAgg.length) hits.mid_agg = { t: midAgg[0].t, facts: midAgg };

    const aPush = findVisits(["A1", "A1外", "A二楼"]);
    if (aPush.length) hits.a_push = { t: aPush[0].t, facts: aPush };

    const b2Push = findVisits(["B二楼", "B后巷"]);
    if (b2Push.length) hits.b2_push = { t: b2Push[0].t, facts: b2Push };

    const midUtil = r.grenades
      .filter(
        (g) =>
          g.i >= 5 &&
          g.i < 10 &&
          measured(g) &&
          g.hit >= r.a &&
          g.hit <= limit25 &&
          ["smoke", "molotov"].includes(g.kind) &&
          ["中路", "沙袋", "匪口"].includes(m.zones[g.zone]),
      )
      .sort((a, b) => a.hit - b.hit);
    if (midUtil.length >= 2) {
      hits.mid_util = {
        t: midUtil[0].hit,
        facts: midUtil.map((g) => ({
          i: g.i,
          t: g.hit,
          zone: m.zones[g.zone] + (types[g.kind] || g.kind),
        })),
      };
    }

    if (
      alive15 === 5 &&
      (counts[0] >= 3 || counts[1] >= 3 || counts[2] >= 3 || counts[0] === 0 || counts[2] === 0)
    ) {
      const heavySector = counts.indexOf(Math.max(...counts));
      const mainActors = snapshot15.filter((x) => x.sector === heavySector);
      hits.stack = {
        t: probe15,
        facts: mainActors.length ? mainActors : snapshot15,
      };
    }

    return {
      counts,
      alive15,
      code: counts.join("-"),
      formation: formationLabel(counts, alive15),
      snapshot15,
      hits,
      probe15,
    };
  }

  function scan(games, buyFilter = "full") {
    const pool = games.filter((m) => Field.accepts(m, 10));
    let total = 0;
    const rows = [];
    for (const m of pool) {
      for (const r of m.rounds) {
        const isFull = r.buy.T === "full" && r.buy.CT === "full";
        if (buyFilter === "full" && !isFull) continue;
        if (buyFilter === "pistol" && r.buy.CT !== "pistol") continue;
        if (buyFilter === "nonfull" && isFull) continue;
        total++;
        const info = inspect(m, r);
        rows.push({ m, r, ...info });
      }
    }
    return { rows, total, games: pool.length };
  }

  // Verified CT tactical decision branches across defaults, off-meta pushes, and low-buy stacks.
  function branches(ctLessons, fullSample, allSample) {
    const specs = [
      {
        id: "ct-default-mid",
        title: "默认反制与中期换防",
        setup: "全枪局常见默认应对：用道具逼退中路、主动抢中路或无减员换位重排防区。",
        note: "观察 CT 道具生效时刻与队友补位时间差，全局记录无法推定队内语音报点。",
        items: [
          {
            matchId: 2394983,
            n: 7,
            condition: "T 三人经匪口强控中路与 B 小",
            action: "apEX 沙袋火 + 中路烟 + 下水道雷连续拖延，ZywOo 与 flameZ 接力前压 A 二楼",
            stageIdx: 2,
          },
          {
            matchId: 2394983,
            n: 9,
            condition: "决定主动争夺开局中路控制权",
            action: "ropz 先出中路转 B 小，apEX 随后从拱门压出中路，配合沙袋火与匪口雷反清",
            stageIdx: 1,
          },
          {
            matchId: 2394991,
            n: 15,
            condition: "全枪局三人接力彻底反清中路",
            action: "先封 A1 烟与下水道烟，iM、b1t、makazze 依次压出中路，w0nderful 烧沙袋掩护后回 A",
            stageIdx: 1,
          },
          {
            matchId: 2395001,
            n: 20,
            condition: "5v5 无减员、T 在中路长时间控图",
            action: "B 小与白车两人经超市回收 VIP，原 VIP 队友经警家补防 B 点完成换防",
            stageIdx: 1,
          },
        ],
      },
      {
        id: "ct-aggressive-duo",
        title: "前压反清与拿信息",
        setup: "开局 1:47–1:36 主动抢占下水道、A1、A 二楼或 B 二楼，拿到信息后迅速决定留守或转防。",
        note: "开局前压通常需要边路队友单守弱侧并留退路；反清风险和收益取决于后续补位速度。",
        items: [
          {
            matchId: 2394983,
            n: 8,
            condition: "VIP 方向双人开局抢下水道反清",
            action: "ropz 与 flameZ 双下下水道，flameZ 给烟火反出中路，ropz 留守下水道控信息",
            stageIdx: 1,
          },
          {
            matchId: 2394991,
            n: 8,
            condition: "下水道双人蹲守配合 VIP 队友闪光",
            action: "m0NESY 与 NiKo 双抢下水道、kyousuke VIP 掩护，首杀后顺势反清中路与拱门",
            stageIdx: 1,
          },
          {
            matchId: 2394979,
            n: 6,
            condition: "全枪闪光反清 A1 确认空防后立刻重排",
            action: "b1t 闪光压 A1 拿信息，iM 从 VIP 直接经警家换防 B 点形成双 B，makazze 拱门接管中路",
            stageIdx: 1,
          },
          {
            matchId: 2393240,
            n: 21,
            condition: "开局 3B 配置双清 B 二楼拿信息",
            action: "Spinx 与 xertioN 双压 B 二楼确认无人后，Jimpphat 秒回防 A、Spinx 绕后抄底",
            stageIdx: 1,
          },
        ],
      },
      {
        id: "ct-pistol",
        title: "手枪局 CT 开局分支",
        setup: "手枪局道具极少，常见三种博弈：放空边路重中抢主动、双下水道夹 B、或 3-0-2 稳健交叉。",
        note: "手枪局减员极快，重点看开局站位取舍与第一波交火后的存活队员转向。",
        items: [
          {
            matchId: 2394983,
            n: 1,
            condition: "手枪局放弃 A 点静守，主动重中抢控制权",
            action: "0-3-2 放空 A 点，ZywOo 与 apEX 经 VIP 压中路、flameZ 占拱门、ropz 与 mezii 在 B 小夹击",
            stageIdx: 0,
          },
          {
            matchId: 2393238,
            n: 1,
            condition: "手枪局 1-2-2 双下水道配合双 B 二楼前压",
            action: "YEKINDAR 与 yuurih 双抢下水道一换一，molodoy 与 KSCERATO 压进 B 二楼，yuurih 封下水道烟反中",
            stageIdx: 0,
          },
          {
            matchId: 2394983,
            n: 13,
            condition: "手枪局不抢中路，稳健 3-0-2 守两翼交叉",
            action: "放空中路把火力压在 A 点三人与 B 区两人，xertioN 24 秒补 A 二楼烟后退跳台接应",
            rawFallbackSec: 15,
          },
        ],
      },
      {
        id: "ct-lowbuy-stack",
        title: "半起与非对称经济的重防赌点",
        setup: "装备劣势或对手半起时，放弃均衡 2-1-2，主动 4A/5A 赌点或 2-0-3 重防 B 放空中路。",
        note: "赌点前压会主动暴露或放空另一侧，复盘时重点对照前压拿信息的时间与大部队落位。",
        items: [
          {
            matchId: 2394983,
            n: 15,
            condition: "CT 半起对 T 全枪，决定极端赌点",
            action: "5-0-0 五人全赌 A 区（阳台/匪跳/跳台/丛林），xelex 压 A1 拿信息，后期 xertioN 摸 VIP",
            stageIdx: 1,
          },
          {
            matchId: 2395001,
            n: 10,
            condition: "CT 半起对 T 全枪，单 B 重 A 反清",
            action: "karrigan 单守 B 点，TeSeS 封 A 二楼烟后进 A1，m0NESY 匪跳与 NiKo A 点交叉火力",
            stageIdx: 1,
          },
          {
            matchId: 2395001,
            n: 4,
            condition: "对手半起局防快攻 B 区",
            action: "2-0-3 重防 B 区（放空中路 VIP），m0NESY 烧沙袋后撤超市，kyousuke 前探 B 小与小黑屋",
            stageIdx: 0,
          },
        ],
      },
    ];

    const resolved = [];
    for (const group of specs) {
      const cards = [];
      for (const item of group.items) {
        const m = series.find((x) => x.sha === Field.hashes[item.matchId]);
        if (!m) continue;
        const r = m.rounds.find((x) => x.n === item.n);
        if (!r) continue;
        const lesson = ctLessons.find((c) => c.id === item.matchId && c.n === item.n);
        const allIdx = allSample?.rows.findIndex((row) => row.m.sha === m.sha && row.r.n === r.n) ?? -1;
        const fullIdx = fullSample?.rows.findIndex((row) => row.m.sha === m.sha && row.r.n === r.n) ?? -1;
        let tick = r.a;
        let actor = 5;
        let zones = [...Tactics.midZones];
        if (lesson && item.stageIdx != null && lesson.stages[item.stageIdx]) {
          const stg = lesson.stages[item.stageIdx];
          tick = stg.from > r.a ? stg.from : stg.facts[0].t;
          actor = stg.actors[0] ?? 5;
          zones = stg.facts.map((f) => f.zone);
        } else if (item.rawFallbackSec != null) {
          tick = Math.min(r.b, r.a + Math.round(item.rawFallbackSec * m.hz));
          zones = ["B点", "超市", "B小"];
        }
        const ctx = Tactics.context(m, r, tick, { side: "CT", zones, actors: [actor], kind: "ct_counter" });
        const info = inspect(m, r);
        cards.push({
          ...item,
          m,
          r,
          team: r.players[5].team,
          opponent: r.players[0].team,
          formation: info.formation,
          buyTag: `CT ${economy[r.buy.CT]} vs T ${economy[r.buy.T]}`,
          tick,
          clock: MatchClock.at(tick, r, true),
          actor,
          lesson: lesson || null,
          allIdx,
          fullIdx,
          ctx,
        });
      }
      if (cards.length) resolved.push({ ...group, cards });
    }
    return resolved;
  }

  return { inspect, scan, methods, sectorOf, formationLabel, branches };
})();
