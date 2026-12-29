"use strict";

// Deterministic tactical phase recognition and verifiable pre-transition context.
// Strictly causal: only inspects Demo records at or before the target tick, and
// never uses round outcome (r.win) or planted site (r.plant.site) as features.
// Global opponent positions are isolated separately and never treated as known intel.
const Tactics = (() => {
  const midZones = new Set([
    "中路",
    "VIP",
    "VIP下",
    "拱门",
    "拱门口",
    "B小",
    "B小双拱",
    "小黑屋",
    "沙袋",
    "下水道",
    "匪口",
  ]);
  const advanceZones = new Set(["拱门", "VIP", "B小双拱"]);
  const measured = (g) => ["event", "entity", "linked"].includes(g.method);
  const labelZone = (z) => (!z || z === "未标区" ? "图示位置" : z);
  const sideOffset = (side) => (side === "CT" ? 5 : 0);
  const sameSide = (i, offset) => i >= offset && i < offset + 5;
  const oppSide = (i, offset) => i >= 0 && i < 10 && !sameSide(i, offset);
  const sec = (dt, hz) => Number((dt / hz).toFixed(1));
  const unique = (arr) => [...new Set(arr)];

  function zoneAt(m, r, i, t) {
    const f = stateAt(t, r)[i + 1];
    if (!f) return "";
    if (!f[4]) return "出局";
    return m.zones[f[10]] || "未标区";
  }

  function aliveZoneNear(m, r, i, t) {
    const z = zoneAt(m, r, i, Math.max(r.a, t - 2));
    return z && z !== "出局" && z !== "未标区" ? z : "";
  }

  function buildScope(zones) {
    if (!zones || !zones.length) return midZones;
    const scope = new Set();
    for (const z of zones) {
      if (!z || z === "出局" || z === "未标区") continue;
      scope.add(z);
      const laneIdx = MidAnalysis.lane(z);
      if (laneIdx >= 0) {
        for (const item of MidAnalysis.zones[laneIdx]) scope.add(item);
      }
    }
    return scope.size ? scope : midZones;
  }

  function describeTeamLanes(m, st, offset) {
    const counts = [0, 0, 0];
    let alive = 0;
    for (let j = 0; j < 5; j++) {
      const p = st[1 + offset + j];
      if (!p || !p[4]) continue;
      alive++;
      const l = MidAnalysis.lane(m.zones[p[10]]);
      if (l >= 0) counts[l]++;
    }
    const text = counts
      .map((n, i) => (n ? MidAnalysis.lanes[i] + " " + n : ""))
      .filter(Boolean)
      .join(" · ");
    return { alive, counts, text: text || "—" };
  }

  function locateC4(m, r, st, tick) {
    if (r.plant && tick >= r.plant.t) return { status: "planted", text: "已下包", i: -1, zone: "" };
    for (let i = 0; i < 5; i++) {
      const p = st[1 + i];
      if (p && p[4] && p[9]) {
        const z = labelZone(m.zones[p[10]]);
        return {
          status: "carried",
          i,
          name: r.players[i].name,
          zone: z,
          text: `${r.players[i].name}（${z}）`,
        };
      }
    }
    return { status: "dropped", i: -1, zone: "", text: "掉落 / 未持包" };
  }

  function pickQuestion(kind, ctx) {
    const { hasSignals, signals, side } = ctx;
    if (ctx.opening) return "先看开局路线分工与首轮道具，再对照进入中路的时间差。";
    if (!hasSignals) {
      if (kind === "retreat" || kind === "retreat_top" || kind === "retreat_tunnel")
        return "没有明显减员或新反制道具时，回看 C4 位置与边路队友走位，观察撤回是否与整体转点同步。";
      if (kind === "hold")
        return "这段停留前无明显交火，观察留中队员停留时，边路队友推进到了哪一侧。";
      if (kind === "reenter")
        return "观察第二轮进入中路的领头队员与第一轮是否相同，间隔了多久。";
      return "前序窗口无明显交火或新道具，回看此前 5 秒全队走位与 C4 位置，判断这次变化是否与队友到位同步。";
    }
    const hasLoss = signals.some((s) => s.kind === "loss");
    const hasPick = signals.some((s) => s.kind === "pick");
    const hasOppUtil = signals.some((s) => s.kind === "opp_util" || s.kind === "blind");
    const hasFade = signals.some((s) => s.kind === "smoke_fade");
    const hasTeamUtil = signals.some((s) => s.kind === "team_util");
    if (side === "CT") {
      if (hasLoss || hasPick) return "减员发生后，邻近区域由谁补位、谁保持原防区？";
      if (hasOppUtil) return "对手道具生效后，防守队员是后撤重架还是换防另一条通道？";
      return "对照各防区人数变化，观察这次换位是单人补位还是多人联动。";
    }
    if (kind === "retreat" || kind === "retreat_top" || kind === "retreat_tunnel") {
      if (hasLoss) return "减员后哪名队员先离开中路，其余人走同一退路还是分路撤离？";
      if (hasOppUtil || hasFade) return "道具窗口变化后，先退的人和最后离开中路的人间隔多久？";
      return "观察退回顺序，看看是否还有队友留在中路或 VIP 下。";
    }
    if (kind === "reenter") {
      if (hasTeamUtil) return "再进前新补的道具落点在哪，领头队员与第一轮是不是同一人？";
      return "第二轮进中时，哪些人的路线和第一轮发生了变化？";
    }
    if (kind === "hold") {
      if (hasLoss) return "中路减员后留下的队员站位有何调整，另一侧队友何时开始推进？";
      return "留中控图期间，C4 跟着哪一路移动，边路队友是否同步展开？";
    }
    if (kind === "split" || kind === "short" || kind === "advance") {
      if (hasTeamUtil) return "铺垫道具生效后，两条路线的到位时间差是多少？";
      if (hasPick) return "取得击杀后，中路队员是如何分配前进出口的？";
      return "对照各路到达出口的时间差，观察哪一侧先动、哪一侧跟进。";
    }
    if (hasLoss) return "减员后全队重心有没有回收，后续移动发生在减员后几秒？";
    if (hasOppUtil || hasFade) return "对方道具生效或烟雾散去后，队员是继续前压、原地等待还是换路？";
    if (hasTeamUtil) return "这轮道具生效后，谁最先借助窗口进入下一区域？";
    return "把前序事件时刻和下一步移动放在同一条时间轴上对照，区分先后与因果。";
  }

  function makeHeadline(ctx) {
    const { opening, windowSec, snapshot, signals, side } = ctx;
    const { alive, c4 } = snapshot;
    if (opening) {
      return `开局 ${alive.text}（冻结结束）${side === "T" && c4.status === "carried" ? `，C4 在 ${c4.text}` : ""}。`;
    }
    if (!signals.length) {
      const c4Note = side === "T" && c4.status === "carried" ? `，C4 在 ${c4.text}` : "";
      return `未观察到明确触发事件：此前 ${windowSec} 秒内 ${alive.text}，相关区无减员、显著掉血或新道具生效${c4Note}。`;
    }
    const sorted = [...signals].sort((a, b) => b.priority - a.priority || b.t - a.t);
    const chosen = [];
    const seenKinds = new Set();
    for (const s of sorted) {
      if (chosen.length >= 2) break;
      if (seenKinds.has(s.kind) && chosen.length >= 1) continue;
      chosen.push(s);
      seenKinds.add(s.kind);
    }
    const noKills = !signals.some((s) => s.kind === "loss" || s.kind === "pick");
    const prefix = noKills ? `${alive.text} 无新减员；` : `${alive.text}；`;
    return prefix + chosen.map((s) => s.short).join("；") + "。";
  }

  function context(m, r, rawTick, opts = {}) {
    const hz = m.hz;
    const side = opts.side || "T";
    const offset = sideOffset(side);
    const oppOffset = offset ? 0 : 5;
    const tick = Math.max(r.a, Math.min(r.b, Math.round(rawTick)));
    const windowSec = opts.windowSec ?? 10;
    const start = Math.max(r.a, tick - Math.round(windowSec * hz));
    const scope = buildScope(opts.zones);
    const st = stateAt(tick, r);

    const teamInfo = describeTeamLanes(m, st, offset);
    const oppInfo = describeTeamLanes(m, st, oppOffset);
    const c4 = locateC4(m, r, st, tick);
    const snapshot = {
      t: tick,
      clock: MatchClock.at(tick, r, true),
      alive: { team: teamInfo.alive, opp: oppInfo.alive, text: `${teamInfo.alive}v${oppInfo.alive}` },
      lanes: teamInfo,
      c4,
    };

    // Global opponent locations in relevant zones (strictly isolated from signals).
    const globalOpp = [];
    for (let j = 0; j < 5; j++) {
      const i = oppOffset + j;
      const p = st[1 + i];
      if (!p || !p[4]) continue;
      const z = m.zones[p[10]] || "未标区";
      if (scope.has(z)) globalOpp.push({ i, name: r.players[i].name, zone: z });
    }

    if (tick <= r.a) {
      const result = {
        t: tick,
        side,
        windowSec,
        opening: true,
        hasSignals: false,
        signals: [],
        snapshot,
        globalOpp,
      };
      result.headline = makeHeadline(result);
      result.question = pickQuestion(opts.kind, result);
      return result;
    }

    const signals = [];
    const oppLabel = side === "T" ? "CT" : "T";
    const teamLabel = side;

    // 1. Kills within window (both sides are globally visible via kill feed).
    const kills = r.events.filter((e) => e.k === "kill" && e.t >= start && e.t <= tick && e.v >= 0);
    const deadRecent = new Map();
    for (const e of kills) {
      const isLoss = sameSide(e.v, offset);
      const vName = r.players[e.v].name;
      const aName = e.i >= 0 ? r.players[e.i].name : "";
      const vZone = aliveZoneNear(m, r, e.v, e.t);
      const dt = sec(tick - e.t, hz);
      deadRecent.set(e.v, e.t);
      const where = vZone ? `（${vZone}）` : "";
      signals.push({
        t: e.t,
        dt,
        kind: isLoss ? "loss" : "pick",
        actor: isLoss ? e.v : e.i >= 0 ? e.i : e.v,
        priority: isLoss ? 100 : 88,
        short: `此前 ${dt} 秒${isLoss ? "己方 " : "对方 "}${vName}${where}出局`,
        text: `${isLoss ? "己方减员" : "对方减员"}：${aName ? aName + " 击杀 " : ""}${vName}${where}`,
      });
    }

    // 2. Opponent blinds on our players (group simultaneous flashes by thrower + tick).
    const blinds = r.events.filter(
      (e) =>
        e.k === "blind" &&
        e.t >= start &&
        e.t <= tick &&
        e.sec >= 1.0 &&
        sameSide(e.v, offset) &&
        oppSide(e.i, offset),
    );
    const blindGroups = new Map();
    for (const e of blinds) {
      const key = `${e.t}|${e.i}`;
      if (!blindGroups.has(key)) blindGroups.set(key, []);
      blindGroups.get(key).push(e);
    }
    for (const group of blindGroups.values()) {
      group.sort((a, b) => b.sec - a.sec);
      const first = group[0];
      const names = unique(group.map((e) => r.players[e.v].name));
      const dt = sec(tick - first.t, hz);
      const maxSec = Number(first.sec.toFixed(1));
      const bZone = aliveZoneNear(m, r, first.v, first.t);
      const where = bZone ? `（${bZone}）` : "";
      signals.push({
        t: first.t,
        dt,
        kind: "blind",
        actor: first.v,
        priority: (bZone && scope.has(bZone) ? 78 : 66) + Math.min(10, names.length * 3),
        short: `此前 ${dt} 秒 ${names.join("、")}${where}受 ${oppLabel} 致盲（最长 ${maxSec} 秒）`,
        text: `受敌方闪光：${names.join("、")}${where}致盲记录最长 ${maxSec} 秒（投掷：${r.players[first.i].name}）`,
      });
    }

    // 3. Opponent & team utility detonations (and still-active opponent smokes/molotovs) in relevant zones.
    for (const g of r.grenades) {
      if (!measured(g) || g.i < 0 || g.i >= 10) continue;
      const z = m.zones[g.zone] || "未标区";
      if (!scope.has(z)) continue;
      const isOpp = oppSide(g.i, offset);
      const isTeam = sameSide(g.i, offset);
      if (!isOpp && !isTeam) continue;

      const active = g.until && g.hit <= tick && g.until > tick && (g.kind === "smoke" || g.kind === "molotov");
      const inWindow = g.hit >= start && g.hit <= tick && ["smoke", "molotov", "he"].includes(g.kind);
      if (inWindow || (isOpp && active)) {
        const dt = sec(tick - g.hit, hz);
        const kName = types[g.kind] || g.kind;
        const who = r.players[g.i].name;
        const activeTag = active ? "（此时仍在生效）" : "";
        signals.push({
          t: g.hit,
          dt,
          kind: isOpp ? "opp_util" : "team_util",
          actor: g.i,
          priority: isOpp
            ? active
              ? 86
              : g.kind === "smoke" || g.kind === "molotov"
                ? 82
                : 74
            : g.kind === "smoke" || g.kind === "molotov"
              ? 64
              : 54,
          short: `此前 ${dt} 秒 ${isOpp ? oppLabel : teamLabel} 在 ${z} 生效${kName}${active ? "（仍在生效）" : ""}`,
          text: `${isOpp ? oppLabel + " 反制道具" : teamLabel + " 铺垫道具"}：${who} 在 ${z} 生效${kName}${activeTag}`,
        });
      }

      // 4. Smoke dissipation in relevant zones within window.
      if (g.kind === "smoke" && g.until && g.until >= start && g.until <= tick) {
        const dt = sec(tick - g.until, hz);
        signals.push({
          t: g.until,
          dt,
          kind: "smoke_fade",
          actor: g.i,
          priority: 72,
          short: `此前 ${dt} 秒 ${isOpp ? oppLabel : teamLabel} 的 ${z} 烟散去`,
          text: `烟雾散去：${isOpp ? oppLabel : teamLabel}（${r.players[g.i].name}）在 ${z} 的烟雾结束`,
        });
      }
    }

    // 5. Significant non-lethal damage bursts (>= 25 HP within 1.5s, skipping imminent deaths).
    const dmgEvents = r.events.filter(
      (e) =>
        e.k === "damage" &&
        e.t >= start &&
        e.t <= tick &&
        e.i >= 0 &&
        e.v >= 0 &&
        e.i < 10 &&
        e.v < 10 &&
        sameSide(e.i, offset) !== sameSide(e.v, offset),
    );
    const dmgBursts = [];
    for (const e of dmgEvents) {
      const deathT = deadRecent.get(e.v);
      if (deathT != null && Math.abs(deathT - e.t) <= 2 * hz) continue;
      const last = dmgBursts.find(
        (b) => b.i === e.i && b.v === e.v && e.t - b.end <= Math.round(1.5 * hz),
      );
      if (last) {
        last.hp += e.hp;
        last.end = e.t;
      } else {
        dmgBursts.push({ i: e.i, v: e.v, t: e.t, end: e.t, hp: e.hp, w: e.w });
      }
    }
    for (const b of dmgBursts) {
      if (b.hp < 25) continue;
      const isTeamHit = sameSide(b.v, offset);
      const vZone = aliveZoneNear(m, r, b.v, b.t);
      if (vZone && !scope.has(vZone) && !isTeamHit) continue;
      const dt = sec(tick - b.end, hz);
      const vName = r.players[b.v].name;
      const aName = r.players[b.i].name;
      const via = b.w ? `（${gear(b.w)}）` : "";
      const where = vZone ? `（${vZone}）` : "";
      signals.push({
        t: b.end,
        dt,
        kind: isTeamHit ? "team_dmg" : "opp_dmg",
        actor: b.v,
        priority: isTeamHit ? (vZone && scope.has(vZone) ? 72 : 62) : 58,
        short: `此前 ${dt} 秒 ${vName}${where}损失 ${b.hp} HP`,
        text: `${isTeamHit ? "己方受损" : "对方受损"}：${aName} 对 ${vName}${where}造成 ${b.hp} 伤害${via}`,
      });
    }

    // 6. C4 pickup/drop events within window for T side.
    if (side === "T") {
      const c4Ev = r.events
        .filter((e) => (e.k === "pickup" || e.k === "drop") && e.t >= start && e.t <= tick && e.i >= 0)
        .at(-1);
      if (c4Ev) {
        const dt = sec(tick - c4Ev.t, hz);
        const z = aliveZoneNear(m, r, c4Ev.i, c4Ev.t);
        const verb = c4Ev.k === "pickup" ? "拾取 C4" : "丢下 C4";
        signals.push({
          t: c4Ev.t,
          dt,
          kind: "c4",
          actor: c4Ev.i,
          priority: 48,
          short: `此前 ${dt} 秒 ${r.players[c4Ev.i].name} ${verb}`,
          text: `C4 变动：${r.players[c4Ev.i].name} ${verb}${z ? "（" + z + "）" : ""}`,
        });
      }
    }

    signals.sort((a, b) => a.t - b.t || b.priority - a.priority);

    const result = {
      t: tick,
      side,
      windowSec,
      opening: false,
      hasSignals: signals.length > 0,
      signals,
      snapshot,
      globalOpp,
    };
    result.headline = makeHeadline(result);
    result.question = pickQuestion(opts.kind, result);
    return result;
  }

  // Group events of the same tactical kind that occur within gapSec seconds.
  function cluster(items, gapTicks) {
    const sorted = [...items].sort((a, b) => a.t - b.t);
    const groups = [];
    for (const item of sorted) {
      const prev = groups.at(-1);
      if (prev && item.t - prev.at(-1).t <= gapTicks) prev.push(item);
      else groups.push([item]);
    }
    return groups;
  }

  // Automatic tactical phase recognition for multi-player mid-approach rounds.
  // Purely uses visits, timestamps and economy-independent positional rules.
  function phases(m, r, preMembers) {
    const members = preMembers ?? MidRoutes.inspect(m, r);
    if (members.length < 2) return [];
    const hz = m.hz;
    const end = Math.min(r.b, r.plant?.t ?? r.b);
    const name = (i) => r.players[i].name;
    const out = [];

    // Phase 1: Initial mid approach.
    const arrivals = members.map((x) => ({ ...x.arrival, via: x.via })).sort((a, b) => a.t - b.t);
    const topN = members.filter((x) => x.via === "匪口").length;
    const underN = members.filter((x) => x.via === "下水道").length;
    const formation = underN ? `${topN} 匪口 + ${underN} 下水道` : `${topN} 人经匪口`;
    const span = sec(arrivals.at(-1).t - arrivals[0].t, hz);
    out.push({
      key: "approach",
      label: "进中落位",
      t: arrivals[0].t,
      end: arrivals.at(-1).t,
      actor: arrivals[0].i,
      actors: arrivals.map((a) => a.i),
      zones: unique(arrivals.map((a) => a.zone)),
      fact: `${formation}进入中路/B小；${name(arrivals[0].i)} 先到${arrivals[0].zone}${
        arrivals.length > 1 ? `，末位 ${name(arrivals.at(-1).i)} 相隔 ${span} 秒` : ""
      }。`,
    });

    // Collect post-arrival action events from each participant.
    const holds = [];
    const backs = [];
    const retries = [];
    const tunnels = [];
    const shorts = [];
    const arches = [];
    const vips = [];

    for (const mem of members) {
      const hold = mem.path.find((v) => v.zone === "中路" && v.end - v.t >= 15 * hz);
      if (hold) holds.push(hold);

      const back = mem.path.find((v) => v.zone === "匪口" && v.end - v.t >= 3 * hz);
      if (back) {
        backs.push(back);
        const again = mem.path.find((v) => v.t > back.t && (v.zone === "中路" || v.zone === "B小"));
        if (again) retries.push({ ...again, afterBack: back.t });
      }

      const under = mem.path.find((v) => v.zone === "下水道");
      const alley = under && mem.path.find((v) => v.t > under.t && v.zone === "B后巷");
      if (alley) tunnels.push({ ...under, alleyT: alley.t, dest: "B后巷" });

      shorts.push(...mem.path.filter((v) => v.zone === "B小"));
      arches.push(...mem.path.filter((v) => v.zone === "拱门"));
      vips.push(...mem.path.filter((v) => v.zone === "VIP"));
    }

    const candidates = [];

    // Early B-short burst (same rule as MidRoutes.methods.short).
    const shortLimit = r.a + 25 * hz;
    const earlyShorts = shorts.filter((v) => v.t <= shortLimit);
    let burstFact = null;
    for (const mem of members) {
      const startV = earlyShorts.find((v) => v.i === mem.i);
      const otherV = earlyShorts.find((v) => v.i !== mem.i);
      if (!startV || !otherV) continue;
      const arch = mem.path.find((v) => v.zone === "B小双拱" && v.t > startV.t && v.t <= shortLimit);
      if (arch && (!burstFact || arch.t < burstFact.t)) {
        burstFact = { arch, startV, otherV };
      }
    }
    if (burstFact) {
      candidates.push({
        key: "short",
        label: "B 小提速",
        t: burstFact.arch.t,
        actor: burstFact.arch.i,
        actors: unique([burstFact.startV.i, burstFact.otherV.i, burstFact.arch.i]),
        zones: ["B小", "B小双拱"],
        fact: `1:30 前至少两人到过 B 小，${name(burstFact.arch.i)} 率先推进到 B 小双拱。`,
      });
    }

    // Hold mid (>= 15s sustained in 中路).
    for (const grp of cluster(holds, 12 * hz)) {
      const first = grp[0];
      const names = unique(grp.map((v) => name(v.i)));
      const maxDur = Math.max(...grp.map((v) => sec(v.end - v.t, hz)));
      candidates.push({
        key: "hold",
        label: names.length > 1 ? "多人留中" : "留中控图",
        t: first.t,
        actor: first.i,
        actors: unique(grp.map((v) => v.i)),
        zones: ["中路"],
        fact: `${names.join("、")}在中路连续停留最长 ${maxDur} 秒。`,
      });
    }

    // Retreat back to 匪口 (>= 3s).
    for (const grp of cluster(backs, 12 * hz)) {
      const first = grp[0];
      const names = unique(grp.map((v) => name(v.i)));
      const lastT = grp.at(-1).t;
      const st = stateAt(lastT, r);
      const stillMid = members
        .filter((x) => !grp.some((g) => g.i === x.i))
        .filter((x) => {
          const p = st[1 + x.i];
          return p && p[4] && ["中路", "VIP下", "B小", "拱门"].includes(m.zones[p[10]]);
        })
        .map((x) => `${name(x.i)}（${m.zones[st[1 + x.i][10]]}）`);
      const remainNote = stillMid.length ? `；此时 ${stillMid.join("、")} 仍留在中路一带` : "";
      candidates.push({
        key: "retreat_top",
        label: "退回匪口",
        t: first.t,
        actor: first.i,
        actors: unique(grp.map((v) => v.i)),
        zones: ["匪口", "中路"],
        fact: `${names.join("、")}从中路/B小${names.length > 1 ? "依次" : ""}退回匪口${remainNote}。`,
      });
    }

    // Retreat via underpass to B alley.
    for (const grp of cluster(tunnels, 14 * hz)) {
      const first = grp[0];
      const names = unique(grp.map((v) => name(v.i)));
      candidates.push({
        key: "retreat_tunnel",
        label: "反走下水道",
        t: first.t,
        actor: first.i,
        actors: unique(grp.map((v) => v.i)),
        zones: ["下水道", "B后巷"],
        fact: `${names.join("、")}经下水道撤回 B 后巷。`,
      });
    }

    // Re-enter mid/short after retreating to 匪口.
    for (const grp of cluster(retries, 12 * hz)) {
      const first = grp[0];
      const names = unique(grp.map((v) => name(v.i)));
      const dests = unique(grp.map((v) => v.zone));
      candidates.push({
        key: "reenter",
        label: "回撤再进",
        t: first.t,
        actor: first.i,
        actors: unique(grp.map((v) => v.i)),
        zones: dests,
        fact: `退回匪口后，${names.join("、")}再次进入${dests.join(" / ")}。`,
      });
    }

    // Split across B小 + 拱门 (<=10s) or VIP + 拱门 (<=15s).
    let bestSplit = null;
    for (const a of shorts) {
      for (const b of arches) {
        if (a.i === b.i || Math.abs(a.t - b.t) > 10 * hz) continue;
        const pair = [a, b].sort((x, y) => x.t - y.t);
        if (!bestSplit || pair[1].t < bestSplit.t) {
          bestSplit = {
            t: pair[1].t,
            pair,
            label: "两边分走",
            zones: ["B小", "拱门"],
            fact: `${name(pair[0].i)}到${pair[0].zone}、${name(pair[1].i)}到${pair[1].zone}，相隔 ${sec(pair[1].t - pair[0].t, hz)} 秒。`,
          };
        }
      }
    }
    if (!bestSplit) {
      for (const a of vips) {
        for (const b of arches) {
          if (a.i === b.i || Math.abs(a.t - b.t) > 15 * hz) continue;
          const pair = [a, b].sort((x, y) => x.t - y.t);
          if (!bestSplit || pair[1].t < bestSplit.t) {
            bestSplit = {
              t: pair[1].t,
              pair,
              label: "VIP/拱门分路",
              zones: ["VIP", "拱门"],
              fact: `${name(pair[0].i)}进${pair[0].zone}、${name(pair[1].i)}转${pair[1].zone}，相隔 ${sec(pair[1].t - pair[0].t, hz)} 秒。`,
            };
          }
        }
      }
    }
    if (bestSplit) {
      candidates.push({
        key: "split",
        label: bestSplit.label,
        t: bestSplit.t,
        actor: bestSplit.pair[1].i,
        actors: bestSplit.pair.map((p) => p.i),
        zones: bestSplit.zones,
        fact: bestSplit.fact,
      });
    }

    // Forward advance into 拱门 / VIP / B小双拱 if not already captured near that tick.
    const advances = [];
    for (const mem of members) {
      const adv = mem.path.find((v) => advanceZones.has(v.zone));
      if (adv) advances.push(adv);
    }
    if (advances.length) {
      const firstGrp = cluster(advances, 8 * hz)[0];
      const firstAdv = firstGrp[0];
      const covered =
        candidates.some(
          (c) => (c.key === "split" || c.key === "short") && Math.abs(c.t - firstAdv.t) <= 8 * hz,
        ) || (bestSplit && bestSplit.pair.some((p) => p.t === firstAdv.t));
      if (!covered) {
        const names = unique(firstGrp.map((v) => name(v.i)));
        const dests = unique(firstGrp.map((v) => v.zone));
        candidates.push({
          key: "advance",
          label: dests[0] + "前推",
          t: firstAdv.t,
          actor: firstAdv.i,
          actors: unique(firstGrp.map((v) => v.i)),
          zones: dests,
          fact: `${names.join("、")}从中路继续推进至${dests.join("、")}。`,
        });
      }
    }

    // Mid-round lane shift (3+ players sustained in A or B flank) if not overlapping.
    const row = MidAnalysis.rowFor(m, r, "T");
    if (row?.shift && row.shift.lane !== 1 && row.shift.t > arrivals[0].t + 3 * hz && row.shift.t <= end) {
      const near = candidates.some((c) => Math.abs(c.t - row.shift.t) <= 6 * hz);
      if (!near) {
        const snap = MidAnalysis.snapshot(row, row.shift.t);
        const laneName = MidAnalysis.lanes[row.shift.lane];
        const inLane = snap.at
          .map((z, i) => ({ i, z }))
          .filter((x) => MidAnalysis.lane(x.z) === row.shift.lane);
        candidates.push({
          key: "shift",
          label: laneName + "增员",
          t: row.shift.t,
          actor: inLane[0]?.i ?? arrivals[0].i,
          actors: inLane.map((x) => x.i),
          zones: unique(inLane.map((x) => x.z)),
          fact: `${laneName}聚集 ${snap.counts[row.shift.lane]} 人并持续至少 2 秒。`,
        });
      }
    }

    candidates.sort((a, b) => a.t - b.t);
    for (const item of candidates) {
      // If a sustained hold starts at the exact same tick as the initial entry, fold it
      // into the opening phase so we don't repeat an identical timestamp and context.
      if (item.key === "hold" && item.t === out[0].t) {
        out[0] = {
          ...out[0],
          key: "hold",
          label: "进中并留中",
          fact: out[0].fact + " " + item.fact,
        };
        continue;
      }
      out.push(item);
    }

    return out.map((ph) => ({
      ...ph,
      clock: MatchClock.at(ph.t, r, true),
      context: context(m, r, ph.t, {
        side: "T",
        zones: ph.zones,
        actors: ph.actors,
        kind: ph.key,
      }),
    }));
  }

  // Opening signature for similarity comparison: only opening structure and first arrival rhythm.
  // Never uses hits, subsequent actions, plant site or winner as filter criteria.
  function openingProfile(row) {
    const { m, r, members } = row;
    const top = members.filter((x) => x.via === "匪口").length;
    const under = members.filter((x) => x.via === "下水道").length;
    const firstT = Math.min(...members.map((x) => x.arrival.t));
    return {
      n: members.length,
      top,
      under,
      firstT,
      firstSec: (firstT - r.a) / m.hz,
      label: under ? `${top} + ${under} 下水道` : `${top} 人匪口`,
    };
  }

  function similar(target, pool, limit = 4) {
    const base = openingProfile(target);
    const targetKey = Object.keys(target.hits || {})
      .sort()
      .join(",");
    const candidates = pool
      .filter((row) => !(row.m.sha === target.m.sha && row.r.n === target.r.n))
      .map((row) => {
        const prof = openingProfile(row);
        const dt = Math.abs(prof.firstSec - base.firstSec);
        const exactStruct = prof.top === base.top && prof.under === base.under;
        const closeSize = Math.abs(prof.n - base.n) <= 1;
        return { row, prof, dt, exactStruct, closeSize };
      })
      .filter((x) => (x.exactStruct && x.dt <= 14) || (x.closeSize && x.dt <= 8));

    // Rank strictly by opening closeness first; among equally close openings, prefer
    // rounds that show a different subsequent mid pattern for side-by-side comparison.
    candidates.sort((a, b) => {
      const aDiff =
        Object.keys(a.row.hits || {})
          .sort()
          .join(",") !== targetKey
          ? 0
          : 1;
      const bDiff =
        Object.keys(b.row.hits || {})
          .sort()
          .join(",") !== targetKey
          ? 0
          : 1;
      const aScore = (a.exactStruct ? 0 : 12) + a.dt + aDiff * 4;
      const bScore = (b.exactStruct ? 0 : 12) + b.dt + bDiff * 4;
      return aScore - bScore || a.row.r.n - b.row.r.n;
    });

    return candidates.slice(0, limit).map(({ row, prof, dt, exactStruct }) => ({
      row,
      prof,
      dt: Number(dt.toFixed(1)),
      exactStruct,
      phases: phases(row.m, row.r, row.members),
    }));
  }

  function renderContext(ctx, m, r, opts = {}) {
    const { open = false, title = "变化前序核查", compact = false } = opts;
    const { snapshot, signals, globalOpp, side, windowSec, opening } = ctx;
    const oppLabel = side === "T" ? "CT" : "T";
    const meta = [
      `<span><b>${snapshot.clock}</b></span>`,
      `<span>人数 <b>${snapshot.alive.text}</b></span>`,
      `<span>己方分布 ${esc(snapshot.lanes.text)}</span>`,
      side === "T" ? `<span>C4 ${esc(snapshot.c4.text)}</span>` : "",
    ]
      .filter(Boolean)
      .join("");
    const evList = signals.length
      ? `<div class="ctxList">${signals
          .map(
            (s) =>
              `<button type="button" data-ctx-tick="${s.t}" data-ctx-actor="${s.actor}"><time>${MatchClock.at(s.t, r, true)}</time><span>${esc(s.text)}<small>前 ${s.dt} 秒</small></span>${icon("view")}</button>`,
          )
          .join("")}</div>`
      : `<p class="ctxEmpty">${opening ? "冻结期结束，尚无前序回合事件。" : `此前 ${windowSec} 秒内未观察到明确触发事件。`}</p>`;
    const oppList = globalOpp.length
      ? globalOpp
          .map(
            (p) =>
              `<button type="button" class="ctxOppChip" data-ctx-tick="${ctx.t}" data-ctx-actor="${p.i}">${esc(p.name)} · ${esc(p.zone)}</button>`,
          )
          .join("")
      : `<span class="ctxOppNone">此时相关区域未记录到存活 ${oppLabel}</span>`;
    return `<section class="tacticBox${compact ? " compact" : ""}" data-has-signals="${ctx.hasSignals}">
      ${title ? `<div class="ctxHead"><h3>${esc(title)}</h3><div class="ctxMeta">${meta}</div></div>` : `<div class="ctxMeta">${meta}</div>`}
      <p class="ctxFact">${esc(ctx.headline)}</p>
      <p class="ctxAsk"><b>观察：</b>${esc(ctx.question)}</p>
      <details class="ctxMore"${open ? " open" : ""}>
        <summary>展开时间证据（${signals.length} 条）与全局视角对手位置</summary>
        ${evList}
        <div class="ctxGlobal">
          <div class="ctxGlobalHead"><b>全局视角 ${oppLabel} 位置</b><small>上帝视角记录，无证据表明己方当时已知，不能直接当作撤退或转向原因</small></div>
          <div class="ctxOppRow">${oppList}</div>
        </div>
      </details>
    </section>`;
  }

  // General tactical phase recognition for ANY Mirage round (all 259 rounds, T or CT).
  // Strictly causal before plant; never reads r.win or future plant site for pre-plant phases.
  function roundPhases(m, r, side = "T") {
    const hz = m.hz;
    const offset = sideOffset(side);
    const end = Math.min(r.b, r.plant?.t ?? r.b);
    const name = (i) => r.players[i].name;
    const ecoText =
      typeof economy !== "undefined"
        ? `T ${economy[r.buy.T] || r.buy.T} / CT ${economy[r.buy.CT] || r.buy.CT}`
        : `${r.buy.T} vs ${r.buy.CT}`;

    // Opening distribution snapshot around 18s (or mid-point for very short rounds).
    const openProbe = Math.min(end, r.a + Math.min(18 * hz, Math.round((end - r.a) / 2)));
    const openLanes = describeTeamLanes(m, stateAt(openProbe, r), offset);
    const stages = [
      {
        key: "opening",
        label: side === "T" ? "开局展开" : "开局布防",
        t: r.a,
        actor: offset,
        actors: [offset, offset + 1, offset + 2, offset + 3, offset + 4],
        zones: [],
        fact: `${ecoText}；${MatchClock.at(openProbe, r)} ${side} 分布为 ${openLanes.text}。`,
      },
    ];

    const nearExisting = (t, gapSec = 4) => stages.some((s) => Math.abs(s.t - t) <= gapSec * hz);

    if (side === "T") {
      // 1. Reuse fine-grained mid-round phases if >=2 T take mid.
      const midMembers = MidRoutes.inspect(m, r);
      if (midMembers.length >= 2) {
        const midPhases = phases(m, r, midMembers);
        const keyRank = {
          approach: 4,
          short: 5,
          retreat_top: 5,
          retreat_tunnel: 5,
          reenter: 5,
          split: 5,
          hold: 3,
          advance: 3,
          shift: 2,
        };
        const picked =
          midPhases.length <= 5
            ? midPhases
            : [...midPhases]
                .sort((a, b) => (keyRank[b.key] || 1) - (keyRank[a.key] || 1) || a.t - b.t)
                .slice(0, 5)
                .sort((a, b) => a.t - b.t);
        for (const ph of picked) {
          stages.push({
            key: ph.key,
            label: ph.label,
            t: ph.t,
            actor: ph.actor,
            actors: ph.actors,
            zones: ph.zones,
            fact: ph.fact,
          });
        }
      } else {
        // Non-mid round: detect earliest multi-player flank push into A1/A二楼 or B二楼/B后巷.
        const flankSets = [
          { label: "A 侧推进", zones: ["A1", "A二楼", "A2阳台", "A点"] },
          { label: "B 侧推进", zones: ["B二楼", "B点", "B小双拱"] },
        ];
        let bestFlank = null;
        for (const fs of flankSets) {
          const hits = [];
          for (let i = 0; i < 5; i++) {
            const v = r.players[i].visits.find(
              (x) =>
                x.t >= r.a &&
                x.t <= end &&
                Math.min(x.end, end) - x.t >= hz / 2 &&
                fs.zones.includes(m.zones[x.zone]),
            );
            if (v) hits.push({ i, t: v.t, zone: m.zones[v.zone] });
          }
          hits.sort((a, b) => a.t - b.t);
          if (hits.length >= 2 && (!bestFlank || hits[1].t < bestFlank.t)) {
            bestFlank = {
              t: hits[0].t,
              actor: hits[0].i,
              actors: hits.slice(0, 3).map((x) => x.i),
              zones: unique(hits.slice(0, 3).map((x) => x.zone)),
              label: fs.label,
              fact: `${hits
                .slice(0, 3)
                .map((x) => name(x.i))
                .join("、")}先后进入${unique(hits.slice(0, 3).map((x) => x.zone)).join("、")}。`,
            };
          }
        }
        if (bestFlank && bestFlank.t > r.a + 2 * hz) {
          stages.push({ key: "flank", ...bestFlank });
        }
      }

      // 2. Sustained 3+ player lane shift from MidAnalysis (if not already covered).
      const row = MidAnalysis.rowFor(m, r, "T");
      if (row?.shift && row.shift.t <= end && !nearExisting(row.shift.t, 5)) {
        const snap = MidAnalysis.snapshot(row, row.shift.t);
        const laneName = MidAnalysis.lanes[row.shift.lane];
        const inLane = snap.at
          .map((z, i) => ({ i, z }))
          .filter((x) => MidAnalysis.lane(x.z) === row.shift.lane);
        stages.push({
          key: "shift",
          label: laneName + "集结",
          t: row.shift.t,
          actor: inLane[0]?.i ?? 0,
          actors: inLane.map((x) => x.i),
          zones: unique(inLane.map((x) => x.z)),
          fact: `${laneName}持续 2 秒以上聚集 ${snap.counts[row.shift.lane]} 人（${inLane
            .map((x) => name(x.i))
            .join("、")}）。`,
        });
      }

      // 3. Coordinated utility burst before plant (if distinct from existing stages).
      if (r.burst && r.burst.t > r.a + 2 * hz && r.burst.t <= end && !nearExisting(r.burst.t, 4)) {
        const winThrows = r.grenades.filter(
          (g) => g.i >= 0 && g.i < 5 && g.t >= r.burst.t && g.t <= r.burst.end && measured(g),
        );
        const targetZones = unique(winThrows.map((g) => m.zones[g.zone]).filter((z) => z && z !== "未标区")).slice(
          0,
          3,
        );
        const firstThrower = winThrows[0]?.i ?? 0;
        stages.push({
          key: "burst",
          label: "集中投掷",
          t: r.burst.t,
          actor: firstThrower,
          actors: unique(winThrows.map((g) => g.i)),
          zones: targetZones,
          fact: `${r.burst.people} 人在 5 秒内投出 ${r.burst.count} 颗道具${targetZones.length ? `，落点集中在 ${targetZones.join("、")}` : ""}。`,
        });
      }
    } else {
      // CT side: counter-utility in mid/flanks, mid-round rotation/shift, and retake.
      const ctMidCounter = r.grenades
        .filter(
          (g) =>
            g.i >= 5 &&
            g.i < 10 &&
            measured(g) &&
            g.hit > r.a + 3 * hz &&
            g.hit <= end &&
            (g.kind === "smoke" || g.kind === "molotov") &&
            ["中路", "沙袋", "匪口", "A1", "A二楼", "B二楼"].includes(m.zones[g.zone]),
        )
        .sort((a, b) => a.hit - b.hit)[0];
      if (ctMidCounter && !nearExisting(ctMidCounter.hit, 4)) {
        const z = m.zones[ctMidCounter.zone];
        stages.push({
          key: "ct_counter",
          label: z + "反制",
          t: ctMidCounter.hit,
          actor: ctMidCounter.i,
          actors: [ctMidCounter.i],
          zones: [z],
          fact: `${name(ctMidCounter.i)} 在 ${z} 生效${types[ctMidCounter.kind] || ctMidCounter.kind}，压制或拖延进攻通道。`,
        });
      }

      const ctRow = MidAnalysis.rowFor(m, r, "CT");
      if (ctRow?.shift && ctRow.shift.t <= end && !nearExisting(ctRow.shift.t, 5)) {
        const snap = MidAnalysis.snapshot(ctRow, ctRow.shift.t);
        const laneName = MidAnalysis.lanes[ctRow.shift.lane];
        const inLane = snap.at
          .map((z, j) => ({ i: 5 + j, z }))
          .filter((x) => MidAnalysis.lane(x.z) === ctRow.shift.lane);
        stages.push({
          key: "ct_rotate",
          label: laneName + "协防",
          t: ctRow.shift.t,
          actor: inLane[0]?.i ?? 5,
          actors: inLane.map((x) => x.i),
          zones: unique(inLane.map((x) => x.z)),
          fact: `${laneName}协防人数增至 ${snap.counts[ctRow.shift.lane]} 人并持续至少 2 秒。`,
        });
      } else {
        // Detect earliest CT cross-lane rotation (e.g. B -> VIP/A or A -> B) via 警家/超市.
        let rot = null;
        for (let i = 5; i < 10; i++) {
          const vs = r.players[i].visits
            .filter((v) => v.t >= r.a + 12 * hz && v.t <= end && Math.min(v.end, end) - v.t >= hz / 2)
            .map((v) => ({ t: v.t, z: m.zones[v.zone], lane: MidAnalysis.lane(m.zones[v.zone]) }))
            .filter((v) => v.lane >= 0);
          if (vs.length < 2) continue;
          const initLane = vs[0].lane;
          const moved = vs.find((v) => v.lane !== initLane && Math.abs(v.lane - initLane) === 2);
          if (moved && (!rot || moved.t < rot.t)) {
            rot = { i, t: moved.t, from: MidAnalysis.lanes[initLane], to: MidAnalysis.lanes[moved.lane], z: moved.z };
          }
        }
        if (rot && !nearExisting(rot.t, 5)) {
          stages.push({
            key: "ct_rotate",
            label: "跨区换防",
            t: rot.t,
            actor: rot.i,
            actors: [rot.i],
            zones: [rot.z],
            fact: `${name(rot.i)} 从${rot.from}跨区补防至${rot.to}（${rot.z}）。`,
          });
        }
      }
    }

    // 4. First kill before plant if not close to an already captured stage.
    const firstKill = r.events.find((e) => e.k === "kill" && e.t > r.a && e.t <= end && e.v >= 0);
    if (firstKill && !nearExisting(firstKill.t, 4)) {
      const st = stateAt(firstKill.t, r);
      const tAlive = describeTeamLanes(m, st, 0).alive;
      const ctAlive = describeTeamLanes(m, st, 5).alive;
      const vZone = aliveZoneNear(m, r, firstKill.v, firstKill.t);
      const killer = firstKill.i >= 0 ? name(firstKill.i) + " 击杀 " : "";
      const ratio = side === "T" ? `${tAlive}v${ctAlive}` : `${ctAlive}v${tAlive}`;
      stages.push({
        key: "first_kill",
        label: "首次减员",
        t: firstKill.t,
        actor: firstKill.i >= 0 ? firstKill.i : firstKill.v,
        actors: unique([firstKill.i, firstKill.v].filter((x) => x >= 0)),
        zones: vZone ? [vZone] : [],
        fact: `${killer}${name(firstKill.v)}${vZone ? `（${vZone}）` : ""}，${side} 视角人数变为 ${ratio}。`,
      });
    }

    // 5. Plant / Post-plant stage (strictly at r.plant.t).
    if (r.plant && r.plant.t <= r.b) {
      const st = stateAt(r.plant.t, r);
      const tAlive = describeTeamLanes(m, st, 0).alive;
      const ctAlive = describeTeamLanes(m, st, 5).alive;
      const ratio = side === "T" ? `${tAlive}v${ctAlive}` : `${ctAlive}v${tAlive}`;
      const planter = r.plant.i >= 0 ? name(r.plant.i) : "进攻方";
      const siteZone = r.plant.site + "点";
      stages.push({
        key: "plant",
        label: side === "T" ? `${r.plant.site} 点下包` : `${r.plant.site} 点回防`,
        t: r.plant.t,
        actor: side === "T" ? (r.plant.i >= 0 ? r.plant.i : 0) : 5,
        actors: side === "T" && r.plant.i >= 0 ? [r.plant.i] : [],
        zones: [siteZone],
        fact:
          side === "T"
            ? `${planter} 在 ${r.plant.site} 点完成下包，进入 ${ratio} 守包残局。`
            : `进攻方在 ${r.plant.site} 点下包，CT 进入 ${ratio} 回防阶段。`,
      });
    }

    stages.sort((a, b) => a.t - b.t);
    return stages.map((st) => ({
      ...st,
      clock: MatchClock.at(st.t, r, true),
      context: context(m, r, st.t, {
        side,
        zones: st.zones,
        actors: st.actors,
        kind: st.key,
      }),
    }));
  }

  // Verified decision-branch cards for 5-stack study (T 3-mid, T 2-mid, CT mid counterplay).
  // Every branch resolves directly against local SHA-verified demos and Tactics.context.
  function branches(lessons, scan) {
    const specs = [
      {
        id: "t-3-top",
        side: "T",
        title: "3 人匪口控中 · 条件分支",
        setup: "3 人经匪口进中路/B小，其余 2 人分守边路（样本均来自双方全枪局）。",
        kitNote: "常见起手道具为 VIP 烟 + B 小/匪口烟 + 中路/沙袋闪；实投含局内拾取，不等于最低购买要求。",
        items: [
          {
            matchId: 2394979,
            n: 5,
            condition: "首轮进中无减员、中路通道未受阻",
            action: "三人 1.5 秒内连续过拱门直推 A，A1 同步进点",
            stageIdx: 2,
          },
          {
            matchId: 2394983,
            n: 7,
            condition: "5v5 但遇 CT 中路烟且 VIP/B 小烟散",
            action: "三人依次退回匪口，第二轮重补 VIP 烟 + 拱门烟火再分走拱门与 B 小",
            stageIdx: 1,
          },
          {
            matchId: 2394991,
            n: 12,
            condition: "1:45 前迅速到 B 小并配合 VIP 三雷清点",
            action: "前排直接提速穿 B 小双拱夹 B，后排回收匪口牵制",
            stageIdx: 2,
          },
        ],
      },
      {
        id: "t-2-top",
        side: "T",
        title: "2 人匪口控中 · 条件分支",
        setup: "2 人经匪口控中，其余 3 人在 A 侧或 B 侧展开（样本均来自双方全枪局）。",
        kitNote: "常见起手为 VIP 烟 + 匪口烟（4/5 同类开局同时出现），再按局面决定留人、分路或回撤。",
        items: [
          {
            matchId: 2394979,
            n: 18,
            condition: "5v5 到 VIP 下且烟雾窗口刚结束",
            action: "两人从 VIP 下分路，一人进 VIP、一人回中转拱门夹 A",
            stageIdx: 2,
          },
          {
            matchId: 2395002,
            n: 10,
            condition: "中路首人出局但边路换掉对手（4v4）",
            action: "第二人留在中路控图牵制，B 侧三人直接从二楼提速进 B",
            stageIdx: 2,
          },
          {
            matchId: 2394983,
            n: 9,
            condition: "留中期间遇 CT 中路烟封路（5v3）",
            action: "退回匪口等待并拾包，3 秒后再进中路转拱门",
            phaseKey: "retreat_top",
          },
          {
            matchId: 2395001,
            n: 11,
            condition: "A 侧先掉两人（3v5）且中路吃闪、双烟散去",
            action: "两人不挤同一出口，分走电视房与下水道去 B 后巷重聚",
            stageIdx: 2,
          },
        ],
      },
      {
        id: "ct-mid",
        side: "CT",
        title: "CT 中路反制与换防 · 条件分支",
        setup: "防守方在对手多人进中时的反制道具、时间拖延与中期换位样本（复盘视角）。",
        kitNote: "CT 反制重点看反中路烟/沙袋火生效时间与换防衔接，全局记录不能直接推定局内报点。",
        items: [
          {
            matchId: 2394983,
            n: 7,
            condition: "3 名 T 经匪口进中路与 B 小",
            action: "apEX 1:32.50 补中路烟 + 下水道雷，5v5 逼退三人回匪口",
            ctProbeSec: 22.5,
            ctActorName: "apEX",
            ctZones: ["中路", "VIP", "下水道"],
          },
          {
            matchId: 2393238,
            n: 6,
            condition: "4 名 T 经匪口分批控中",
            action: "KSCERATO 续中路烟 + 拱门火，配合反清闪致盲三人拖慢节奏",
            ctProbeSec: 39.0,
            ctActorName: "KSCERATO",
            ctZones: ["中路", "拱门", "小黑屋"],
          },
          {
            matchId: 2395001,
            n: 20,
            condition: "5v5 无减员、T 在中路持续控图停留",
            action: "B 小与白车两人经超市回收至 VIP，原 VIP 队员补防 B 点",
            ctLesson: true,
            stageIdx: 1,
          },
        ],
      },
    ];

    const allCourses = [...Lessons.available(series), ...(lessons || [])];
    const resolved = [];
    for (const group of specs) {
      const cards = [];
      for (const item of group.items) {
        const m = series.find((x) => x.sha === Field.hashes[item.matchId]);
        if (!m) continue;
        const r = m.rounds.find((x) => x.n === item.n);
        if (!r) continue;
        const lesson = allCourses.find(
          (c) => c.id === item.matchId && c.n === item.n && c.side === group.side,
        );
        const rawIdx = scan?.rows.findIndex((row) => row.m.sha === m.sha && row.r.n === r.n) ?? -1;
        let tick = r.a;
        let actor = group.side === "CT" ? 5 : 0;
        let zones = [...midZones];
        let kind = "stage";
        if (lesson && item.stageIdx != null && lesson.stages[item.stageIdx]) {
          const stg = lesson.stages[item.stageIdx];
          tick = stg.from > r.a ? stg.from : stg.facts[0].t;
          actor = stg.actors[0] ?? actor;
          zones = stg.facts.map((f) => f.zone);
        } else if (item.phaseKey && rawIdx >= 0) {
          const ph = phases(m, r, scan.rows[rawIdx].members).find((p) => p.key === item.phaseKey);
          if (ph) {
            tick = ph.t;
            actor = ph.actor;
            zones = ph.zones;
            kind = ph.key;
          }
        } else if (item.ctProbeSec != null) {
          tick = Math.min(r.b, r.a + Math.round(item.ctProbeSec * m.hz));
          const found = r.players.findIndex((p, idx) => idx >= 5 && p.name === item.ctActorName);
          if (found >= 5) actor = found;
          zones = item.ctZones || zones;
          kind = "ct_counter";
        }
        const ctx = context(m, r, tick, { side: group.side, zones, actors: [actor], kind });
        const team = group.side === "T" ? r.players[0].team : r.players[5].team;
        const opponent = group.side === "T" ? r.players[5].team : r.players[0].team;
        cards.push({
          ...item,
          m,
          r,
          team,
          opponent,
          tick,
          clock: MatchClock.at(tick, r, true),
          actor,
          lesson: lesson || null,
          rawIdx,
          ctx,
        });
      }
      if (cards.length) resolved.push({ ...group, cards });
    }
    return resolved;
  }

  return {
    context,
    phases,
    roundPhases,
    openingProfile,
    similar,
    branches,
    renderContext,
    midZones,
  };
})();
