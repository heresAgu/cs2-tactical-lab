"use strict";
// Only the player/round observations are counted. Individual frames carry no weight.
const Openings = (() => {
  const palette = ["#bafd69", "#60d9ff", "#ffab69", "#d8a1ff"];
  const preferred = {
    T: ["B后巷", "匪口", "A二楼", "A1外", "下水道", "侧道", "电视房"],
    CT: ["B点", "A点", "VIP", "B小", "拱门", "B小双拱", "警亭"],
  };
  let side = "T",
    area = "B后巷",
    limit,
    splitBy = "squad",
    buy = "full",
    team = "",
    person = "",
    align = false,
    context = false,
    utility = true;
  let all,
    groups = [],
    picks = [],
    detail = null,
    only = -1,
    clock = 21,
    low = 0,
    high = 25,
    raf = 0,
    last = 0;
  const unique = (a) => [...new Set(a)];
  const median = (list) => {
    const a = [...list].sort((a, b) => a - b);
    return (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2;
  };
  const count = (a, key) => {
    const out = new Map();
    for (const x of a) {
      const k = key(x);
      if (!out.has(k)) out.set(k, []);
      out.get(k).push(x);
    }
    return [...out].sort((a, b) => b[1].length - a[1].length);
  };
  const options = (values, current) =>
    values
      .map(
        ([v, label]) =>
          `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(label)}</option>`,
      )
      .join("");
  // Count distinct teammates with at least a second of continuous overlapping presence.
  function peers(r, p, z, hz) {
    const start = r.a + 6 * hz,
      end = r.a + 15 * hz;
    const spans = p.visits.filter((v) => v.zone === z && v.t < end && v.end > start);
    return r.players
      .filter(
        (q) =>
          q !== p &&
          q.side === p.side &&
          q.visits.some(
            (v) =>
              v.zone === z &&
              v.t < end &&
              v.end > start &&
              spans.some((w) => Math.min(v.end, w.end, end) - Math.max(v.t, w.t, start) >= hz),
          ),
      )
      .map((q) => q.name);
  }
  function collect() {
    return series.flatMap((m) =>
      m.rounds.flatMap((r) =>
        r.players.flatMap((p, i) => {
          const o = p.opening;
          if (!o.zone || o.arrival == null) return [];
          const z = m.zones[o.zone],
            turn = o.change,
            end = r.a + 25 * m.hz;
          const resident = p.visits
            .filter((v) => v.zone === o.zone)
            .reduce((s, v) => s + Math.max(0, Math.min(end, v.end) - Math.max(r.a + 15 * m.hz, v.t)), 0);
          if (!turn && (r.b < end || o.death || resident < 8 * m.hz)) return [];
          const throws = r.grenades.filter((g) => g.i === i && g.t <= end).sort((a, b) => a.t - b.t);
          return [
            {
              m,
              r,
              p,
              i,
              z,
              exit: turn ? m.zones[turn[1]] : "",
              arrival: (o.arrival - r.a) / m.hz,
              time: turn ? (turn[0] - r.a) / m.hz : 25,
              throws,
              peers: peers(r, p, o.zone, m.hz),
              side: p.side,
              team: p.team,
              buy: r.buy[p.side],
            },
          ];
        }),
      ),
    );
  }
  const label = (z) => (z ? "转" + z : "原区停留");
  const nRound = (xs) => unique(xs.map((x) => x.r)).length;
  const nGame = (xs) => unique(xs.map((x) => x.m)).length;
  function summarize(name, xs) {
    const mid = median(xs.map((x) => x.time)),
      arr = median(xs.map((x) => x.arrival));
    const score = (x) => Math.abs(x.time - mid) + 0.28 * Math.abs(x.arrival - arr);
    const sorted = [...xs].sort((a, b) => score(a) - score(b));
    const elapsed = median(xs.map((x) => x.time - x.arrival));
    return { name, xs: sorted, mid, arr, elapsed, example: sorted[0] };
  }
  const modes = { squad: "队伍", support: "同区队友", first: "首投", pace: "节奏" };
  const available = (g) => Object.keys(modes).filter((k) => variants(g, k).length > 1);
  function variants(g, mode = splitBy) {
    // One split at a time. Never infer a call or an assignment from the route.
    if (mode !== "pace") {
      const key = {
        squad: (x) => esc(x.team),
        support: (x) => (x.peers.length ? `同区队友 ${x.peers.length} 人` : "无同区队友"),
        first: (x) => (x.throws[0] ? types[x.throws[0].kind] + " 起手" : "1:55–1:30 无投掷"),
      }[mode];
      return count(g.xs, key).map(([k, xs]) => summarize(k, xs));
    }
    const key = g.example.exit ? "time" : "arrival";
    const times = g.xs.map((x) => x[key]);
    if (Math.max(...times) - Math.min(...times) < 0.5) return [];
    const split = median(times);
    const threshold = split === Math.max(...times) ? Math.min(...times) : split;
    return count(g.xs, (x) => (x[key] <= threshold ? "较早" : "较晚")).map(([k, xs]) =>
      summarize(k + (key === "time" ? "换区" : "到位"), xs),
    );
  }
  function open(i) {
    all ??= collect();
    limit ??= Field.limitDefault();
    if (i !== undefined) {
      const p = round.players[i ?? (opt.side === "CT" ? 5 : 0)];
      if (!Field.accepts(D, limit)) limit = 0;
      side = p.side;
      buy = round.buy[side];
      person = "";
      team = "";
      area = i != null && p.opening.zone ? D.zones[p.opening.zone] : preferred[side][0];
      detail = null;
    }
    render();
  }
  function render() {
    stop();
    only = -1;
    const allowed = new Set(series.filter((m) => Field.accepts(m, limit)));
    const sidePool = all.filter((x) => x.side === side && allowed.has(x.m));
    const teams = unique(sidePool.map((x) => x.team)).sort();
    const teamPool = sidePool.filter((x) => !team || x.team === team);
    const names = unique(teamPool.map((x) => x.p.name)).sort();
    const pool = teamPool.filter((x) => (!person || x.p.name === person) && (!buy || x.buy === buy));
    const zones = unique([...preferred[side], ...count(sidePool, (x) => x.z).map(([z]) => z)]);
    const areas = count(pool, (x) => x.z);
    const current = pool.filter((x) => x.z === area);
    groups = count(current, (x) => x.exit).map(([z, xs]) => summarize(label(z), xs));
    detail = null;
    picks = groups.slice(0, 3);
    $("#openings").innerHTML =
      `<div class="courseTop"><h1>位置默认</h1><span>Mirage · ${allowed.size} 场 ${[...allowed].reduce((s, m) => s + m.rounds.length, 0)} 回合</span><button class="chip" data-field="${limit}">选样与排名</button><button class="chip" data-about>如何归类？</button></div>
  <div class="courseFilters">
  <div class="segments">${["T", "CT"].map((k) => `<button data-oside="${k}" class="${k === side ? "on" : ""}">${k === "T" ? "T 进攻" : "CT 防守"}</button>`).join("")}</div>
  <select aria-label="开局位置" id="oArea">${options(
    zones.map((z) => [z, z + "  ·  " + (areas.find(([n]) => n === z)?.[1].length || 0) + " 人次"]),
    area,
  )}</select>
  <div class="segments ecoChoices">${["full", "partial", "pistol", "eco", ""].map((k) => `<button class="${buy === k ? "on" : ""}" data-economy="${k}">${economy[k] || "全部"}</button>`).join("")}</div>
  ${Field.choose(limit)}<select id="oTeam" aria-label="队伍">${options([["", "所有队伍"], ...teams.map((k) => [k, k])], team)}</select>
  <select id="oName" aria-label="选手">${options([["", "所有选手"], ...names.map((k) => [k, k])], person)}</select>
  <button class="chip" data-default>重置</button></div>
  <div class="places">${preferred[side].map((z) => `<button class="${area === z ? "on" : ""}" data-zone="${z}">${z}</button>`).join("")}</div>
  <section class="courseGrid" id="lesson"></section>`;
    $("#openings .quality").onchange = (e) => {
      limit = +e.target.value;
      team = person = "";
      render();
    };
    $("#oArea").onchange = (e) => {
      area = e.target.value;
      render();
    };
    $("#oTeam").onchange = (e) => {
      team = e.target.value;
      person = "";
      render();
    };
    $("#oName").onchange = (e) => {
      person = e.target.value;
      render();
    };
    $("#openings").onclick = handle;
    view();
  }
  function fit(layers) {
    // Stable viewport from the full 25-second paths, independent of playback time.
    const m = D.calibration,
      points = layers.flatMap(({ r, i }) =>
        r.frames
          .filter((f) => f[0] <= r.a + 25 * hz && f[i + 1][4] > 0)
          .map((f) => [(f[i + 1][0] - m.pos_x) / m.scale, (m.pos_y - f[i + 1][1]) / m.scale]),
      );
    const axis = (i) => [Math.min(...points.map((p) => p[i])), Math.max(...points.map((p) => p[i]))];
    const [left, right] = axis(0),
      [top, bottom] = axis(1);
    return [left, right, top, bottom];
  }
  let bounds;
  function view() {
    stop();
    if (!picks.length) {
      $("#lesson").innerHTML =
        `<article class="panel noPair"><h2>${area} 暂无符合条件的记录</h2><p>换经济或位置试试。上方人数仅统计已归类开局。</p><button class="primary" data-widen>看该位置全部样本</button></article>`;
      return;
    }
    const data = detail ? variants(detail) : groups;
    const pool = data.flatMap((g) => g.xs);
    const active = only < 0 ? picks : [picks[only]];
    bounds = fit(active.map((g) => g.example));
    const origins = active.map((g) => (align ? g.example.arrival : 0));
    low = -Math.min(...origins);
    high = 25 - Math.max(...origins);
    clock = Math.min(high, Math.max(low, clock));
    const byTeam = detail && splitBy === "squad";
    const unit = byTeam ? "支队伍" : detail ? "种细节" : "种走法";
    const totals = new Map(
      byTeam
        ? count(
            groups.flatMap((g) => g.xs),
            (x) => x.team,
          ).map(([k, xs]) => [k, xs.length])
        : [],
    );
    const comparingHolds = !!detail && !detail.example.exit;
    const metric = comparingHolds ? "arr" : align ? "elapsed" : "mid";
    const basis = comparingHolds ? "到位时间" : align ? "到位至换区用时" : "开局至换区用时";
    const timing = picks
      .filter((g) => (g.example.exit || comparingHolds) && g.xs.length >= 2)
      .sort((a, b) => a[metric] - b[metric]);
    let line = pool.length < 3 ? "样本较少，只作个例观察。" : "对照各组到位时间和 1:55–1:30 的个人投掷。";
    if (timing.length >= 2 && !(detail && splitBy === "pace")) {
      const first = timing[0],
        last = timing.at(-1);
      const delta = last[metric] - first[metric];
      line =
        delta < 0.05
          ? `${first.name}和${last.name}的${basis}中位数相近。`
          : `${basis}中位数，${first.name}比${last.name}${comparingHolds ? "早" : "短"} <b>${delta.toFixed(1)} 秒</b>。`;
    }
    if (detail && splitBy === "pace")
      line = "按本组" + (comparingHolds ? "到位" : "换区") + "时间中位数分早晚，观察两组的首投差别。";
    $("#lesson").innerHTML = `<article class="panel courseMap">
    <div class="courseBar"><strong>${esc(area)} · ${detail ? detail.name : "开局对照"}</strong><div class="segments">
     <button data-origin="start" class="${align ? "" : "on"}">开局对齐</button><button data-origin="arrival" class="${align ? "on" : ""}">到位对齐</button></div></div>
    <div class="scene"><canvas id="overlay" aria-label="同一位置代表路线"></canvas></div>
    <div class="courseBar switches">
      <label><input type="checkbox" id="context" ${context || only >= 0 ? "checked" : ""} ${only >= 0 ? "disabled" : ""}>全图与双方</label>
      <label><input type="checkbox" id="allUtility" ${utility ? "checked" : ""}>双方道具</label>
      <span>${only >= 0 ? "单条实录" : context ? "全图 · 双方位置" : "局部放大 · 同色即同一走法"}</span>
    </div>
    <div class="coursePlayer"><button class="primary" id="duoPlay">${icon("play")}</button><b id="duoClock"></b>
      <input id="duoTime" aria-label="走法时间" type="range" min="${low}" max="${high}" step="0.015625" value="${clock}">
      <button class="chip" data-move="${low}">开局</button><button class="chip" data-move="${align ? 0 : 15}">${align ? "到位" : "1:40"}</button>
    </div></article>
    <aside class="courseSide">
      <div class="summaryBox"><div class="split"><h2>${area}${detail ? " / " + detail.name : ""} · ${data.length}${unit}</h2>${detail ? '<button class="chip" data-back>返回走法</button>' : ""}</div>
      ${
        detail
          ? `<div class="segments splitModes">${available(detail)
              .map(
                (k) =>
                  `<button data-splitby="${k}" class="${k === splitBy ? "on" : ""}">${modes[k]}</button>`,
              )
              .join("")}</div>`
          : ""
      }
      <p>${byTeam ? "本路线" : team ? esc(team) : unique(pool.map((x) => x.team)).length + " 支队伍"} · ${nGame(pool)} 场 / ${nRound(pool)} 回合 / ${pool.length} 人次</p>
      <div>${line}</div>
      ${data.length > 3 ? `<div class="moreRoutes">最多选 3 种 ${data.map((g, k) => `<button data-pivot="${k}" class="chip ${picks.some((p) => p.name === g.name) ? "on" : ""}">${g.name} · ${g.xs.length}</button>`).join("")}</div>` : ""}
      </div>
      ${picks
        .map((g, k) => {
          const x = g.example,
            p = x.p;
          const move = x.exit
            ? MatchClock.round(x.time) + " 到" + x.exit
            : "1:40–1:30 内至少 8 秒在" + x.z;
          const event = x.throws[0];
          const openingAction = event
            ? stamp(event.t, x.r) + " 投" + types[event.kind]
            : "1:55–1:30 无投掷";
          const total = byTeam ? totals.get(x.team) : pool.length;
          const rate = ((g.xs.length / total) * 100).toFixed(1);
          const sample = byTeam
            ? `队内 ${g.xs.length}/${total} 人次`
            : g.xs.length === 1
              ? "单例"
              : g.xs.length + " 人次";
          const first = count(g.xs, (a) => (a.throws.length ? types[a.throws[0].kind] : "无投掷"))[0];
          const snap = x.r.frames[0][x.i + 1];
          return `<section class="panel routeCard ${only >= 0 && only !== k ? "dim" : ""}" style="--mark:${palette[k]}">
          <div class="split"><button class="routeTitle" data-isolate="${k}" title="只看这条走法或返回对照"><i></i>${g.name}</button><b>${sample} · ${rate}%</b></div>
          <div class="meter"><i style="width:${rate}%"></i></div>
          <div class="metrics">${x.exit ? (align ? "到位后换区中位 " + g[metric].toFixed(1) + "s" : "换区中位 " + MatchClock.round(g[metric])) : "到位中位 " + MatchClock.round(g.arr)}　·　${first[0] === "无投掷" ? "无投掷" : "首投" + first[0]} ${first[1].length}/${g.xs.length}</div>
          <div class="gameLine"><small>实录</small> ${esc(p.name)}　${Field.team(x.m, p.team)} vs ${Field.team(x.m, side === "T" ? ctName(x.r) : tName(x.r))} · R${pad(x.r.n)}</div>
          <div class="sampleMove">${MatchClock.round(x.arrival)} 到${x.z} → ${move} · ${openingAction}</div>
          <div class="sampleKit"><small title="${esc(x.peers.join("、"))}">${x.peers.length ? "同区队友 " + x.peers.length + " 人" : "无同区队友"}</small><span>${HUD.glyph(snap[14] || snap[15])}${esc(shortGun(snap))}</span>${itemBadge(snap[11])}</div>
          <div class="split"><span class="where"></span><div class="tools">
          ${!detail && available(g).length ? `<button class="chip" data-deeper="${k}">比细节</button>` : ""}
          <button class="chip" data-isolate="${k}">${only === k ? "叠加" : "单看"}</button>
          ${Math.min(x.r.b, x.r.plant?.t ?? x.r.b) > x.r.a + 25 * hz ? `<button class="chip" data-nextstage="${k}">中期</button>` : ""}
          <button class="chip" data-replay="${k}">复盘 ↗</button></div></div></section>`;
        })
        .join("")}

    </aside>`;
    $("#duoTime").oninput = (e) => {
      stop();
      clock = +e.target.value;
      draw();
    };
    $("#context").onchange = (e) => {
      context = e.target.checked;
      draw();
    };
    $("#allUtility").onchange = (e) => {
      utility = e.target.checked;
      draw();
    };
    $("#overlay").onpointermove = Radar.inspectUtility;
    draw();
  }
  const at = (x) =>
    Math.max(
      x.r.a,
      Math.min(x.r.a + 25 * hz, x.r.a + Math.round((clock + (align ? x.arrival : 0)) * hz)),
    );
  function draw() {
    if (page !== "openings" || !$("#duoTime")) return;
    $("#duoClock").textContent = align
      ? (clock > 0 ? "+" : "") + clock.toFixed(2) + "s"
      : MatchClock.round(clock);
    $("#duoTime").value = clock;
    const layers = picks
      .map(({ example: x }, k) => {
        const t = at(x),
          f = stateAt(t, x.r)[x.i + 1];
        $$(".routeCard .where")[k].textContent =
          only >= 0 && only !== k ? "" : stamp(t, x.r) + " · " + (f[4] ? x.m.zones[f[10]] : "已出局");
        return { r: x.r, t, i: x.i, slot: k, color: palette[k] };
      })
      .filter((l) => only < 0 || l.slot === only);
    const first = layers[0];
    const canvas = $("#overlay");
    const [left, right, top, bottom] = bounds;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      scale = Math.min(w / 887, h / 773);
    if (!scale) return;
    const zoom =
      context || only >= 0
        ? 1
        : Math.max(
            1,
            Math.min(2.35, w / (right - left + 145) / scale, h / (bottom - top + 165) / scale),
          );
    const dx = zoom > 1 ? (520 - (left + right) / 2) * scale * zoom : 0,
      dy = zoom > 1 ? (512 - (top + bottom) / 2) * scale * zoom : 0;
    Radar.draw(canvas, first.r, first.t, {
      zoom,
      dx,
      dy,
      side: "all",
      focus: first.i,
      overlay: layers,
      utility,
      context: context || only >= 0,
      ray: "off",
    });
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    if ($("#duoPlay")) $("#duoPlay").innerHTML = icon("play");
  }
  function animate(now) {
    clock = Math.min(high, clock + Math.max(0, now - last) / 1000);
    last = now;
    draw();
    if (clock >= high) stop();
    else raf = requestAnimationFrame(animate);
  }
  function handle(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset;
    if (a.field != null) return Field.sheet(limit);
    if (a.about !== undefined) {
      stop();
      return modal(
        `<h2>从一个位置看几种选择</h2><p>开局位置取 1:49–1:40 停留最久的区域，累计至少一秒。1:40–1:30 内第一个连续出现至少一秒的其他区域决定分组。没有稳定换区且在原区至少八秒、活到 1:30才算原区停留。其余样本不计入分母。</p><p>开局对齐统计开局至换区的时间，到位对齐统计每人从到达该位置至换区的用时，再取中位数。每名选手每局只计一次。比例按当前筛选下已分类人次计算。按队伍细分时，「队内」分母是该队在当前筛选位置全部已分类走法的人次，分子是其中走这条路线的人次。首投指 1:55–1:30 的第一颗个人道具，装备取冻结结束帧。每组优先展示最接近换区时间中位数、到位时间也接近中位数的一条实录。</p><p>「比细节」按队伍、同区队友数、首投或节奏细分，只列出有差异的维度。开局 1:49–1:40 内，与本人在同一报点连续重叠至少 1 秒的不同队友分别计数，不代表互相看得见或有预设分工。节奏跨度至少半秒时，按换区或到位时间中位数分早晚，中位数恰好是最大值时分开最早一组和其余记录。不同颜色在原坐标叠加，点单看可看该回合双方。可观察到的开局不等于预设指令。</p>`,
      );
    }
    if (b.id === "duoPlay") {
      if (raf) return stop();
      if (clock >= high) clock = low;
      b.innerHTML = icon("pause");
      last = performance.now();
      raf = requestAnimationFrame(animate);
      return;
    }
    if (a.move != null) {
      stop();
      clock = +a.move;
      return draw();
    }
    if (a.origin) {
      align = a.origin === "arrival";
      clock = 0;
      return view();
    }
    if (a.isolate != null) {
      only = only === +a.isolate ? -1 : +a.isolate;
      return view();
    }
    if (a.nextstage != null) {
      const x = picks[+a.nextstage].example;
      return navigate("midgame", { limit, r: x.r, i: x.i });
    }
    if (a.replay != null) {
      const x = picks[+a.replay].example;
      return seeRecord(x.m, x.r, at(x), x.i);
    }
    if (a.deeper != null || a.splitby) {
      if (a.deeper != null) detail = picks[+a.deeper];
      splitBy = a.splitby || available(detail)[0];
      picks = variants(detail).slice(0, 3);
      only = -1;
      return view();
    }
    if (a.pivot != null) {
      const list = detail ? variants(detail) : groups,
        clicked = list[+a.pivot];
      const idx = picks.findIndex((g) => g.name === clicked.name);
      if (idx >= 0 && picks.length > 1) picks.splice(idx, 1);
      else if (idx === -1) {
        if (picks.length === 3) picks.pop();
        picks.push(clicked);
      }
      only = -1;
      return view();
    }
    if (a.oside || a.default != null) {
      side = a.oside || "T";
      area = preferred[side][0];
      team = person = "";
      if (!a.oside) {
        align = false;
        limit = Field.limitDefault();
        buy = "full";
        context = false;
        utility = true;
        clock = 21;
      }
    }
    if (a.zone) area = a.zone;
    if (a.economy != null) buy = a.economy;
    if (a.widen != null) {
      limit = 0;
      team = person = buy = "";
    }
    render();
  }
  window.addEventListener("resize", draw);
  return { open, stop, draw, collect };
})();
