"use strict";

// CT defensive defaults & off-meta selector: curated plays, 4 branch groups,
// and full/all-economy CT source scan with automatic CT-perspective phase analysis.
const CTPicker = (() => {
  const palette = ["#69d7ff", "#c2ff6a", "#ffba57", "#d5b2ff", "#ff8da1"];
  const order = ["默认反制", "换防", "中路反清", "下水道", "A 前压", "B 前压", "手枪局", "赌点"];
  const bucket = (c) => c.ctTheme || "换防";

  function phase(c) {
    const [a, b, actors] = c.ctFocus || [0, c.stages.length - 1, [5, 6, 7]];
    const jump =
      c.stages[a].from > c.r.a
        ? c.stages[a].from
        : (c.stages[1]?.from ?? c.stages[0].facts[0]?.t ?? c.r.a);
    return { from: c.stages[a].from, to: c.stages[b].to, jump, actors };
  }

  function thumbnail(canvas, c) {
    const { from, to, actors } = phase(c),
      { pos_x, pos_y, scale } = c.m.calibration;
    const frames = c.r.frames.filter((f) => f[0] >= from && f[0] <= to);
    const paths = actors
      .map((i) =>
        frames
          .map((f) => f[i + 1])
          .filter((p) => p[4])
          .map(([x, y]) => [(x - pos_x) / scale, (pos_y - y) / scale]),
      )
      .filter((p) => p.length);
    const points = paths.flat();
    if (!points.length) return;
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys);
    const w = canvas.width,
      h = canvas.height;
    const k = Math.min(w / 510, (w - 86) / (right - left || 1), (h - 56) / (bottom - top || 1));
    const ox = (w - (left + right) * k) / 2,
      oy = (h - (top + bottom) * k) / 2;
    const badge = canvas.parentElement.querySelector(".midBadge");
    const width = ((badge.offsetWidth + 18) * w) / canvas.clientWidth;
    const height = ((badge.offsetHeight + 18) * h) / canvas.clientHeight;
    const corners = ["tl", "tr", "bl", "br"];
    const scores = corners.map(
      (pos) =>
        points.filter(([x, y]) => {
          const u = ox + x * k,
            v = oy + y * k;
          return (pos[1] === "l" ? u : w - u) < width && (pos[0] === "t" ? v : h - v) < height;
        }).length,
    );
    badge.dataset.corner = corners[scores.indexOf(Math.min(...scores))];
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.filter = "brightness(.84) saturate(.6)";
    ctx.drawImage(Radar.image, ox, oy, 1024 * k, 1024 * k);
    ctx.restore();
    ctx.lineCap = ctx.lineJoin = "round";

    paths.forEach((path, j) => {
      const color = palette[j % palette.length];
      ctx.beginPath();
      for (const [x, y] of path) ctx.lineTo(ox + x * k, oy + y * k);
      ctx.lineWidth = 9;
      ctx.strokeStyle = "#0d131ac9";
      ctx.stroke();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = color;
      ctx.stroke();
      for (const [point, start] of [
        [path[0], true],
        [path.at(-1), false],
      ]) {
        ctx.beginPath();
        ctx.arc(ox + point[0] * k, oy + point[1] * k, start ? 6 : 8, 0, Math.PI * 2);
        ctx.fillStyle = start ? "#121a24" : color;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = start ? color : "#111a24";
        ctx.stroke();
      }
    });
  }

  function card(c, current, j) {
    const { from, to, jump } = phase(c);
    const time = MatchClock.at(jump, c.r, true);
    const buyMap = { partial: "半起", pistol: "手枪", eco: "经济" };
    const buy = buyMap[c.r.buy.CT] ? " · " + buyMap[c.r.buy.CT] : "";
    return `<article class="midCard ${current === c ? "selected" : ""}">
      <button data-ct-pick="${j}" title="从开局看 · ${esc(c.team)} vs ${esc(c.opponent)} · R${c.n}" aria-label="${esc(c.title)}，从开局看">
        <span class="midDrawing"><canvas width="600" height="212" aria-label="重点 CT 路线 ${MatchClock.at(from, c.r, true)} 至 ${MatchClock.at(to, c.r)}"></canvas>
        <span class="midBadge">${esc(c.ctTag || c.ctTheme)}</span></span>
        <strong>${esc(c.title)}</strong>
      </button>
      <div><span>${esc(c.team)} · R${c.n}${buy}</span><button data-ct-time="${j}" title="跳到变化开始的阶段">看变化 <time>${time}</time> ${icon("next")}</button></div>
    </article>`;
  }

  function evidence(row, filter) {
    const { r, hits, snapshot15, probe15, formation } = row;
    const hit = filter ? hits[filter] : null;
    const name = (i) => esc(r.players[i].name);
    if (hit) {
      const point = hit.facts[0];
      const text = hit.facts
        .slice(0, 3)
        .map((f) => `${name(f.i)} ${f.zone}`)
        .join(" · ");
      return { point, text };
    }
    const keys = Object.keys(hits);
    if (keys.length) {
      const first = hits[keys[0]];
      const tags = keys.map((k) => CTRoutes.methods[k][0]).join(" / ");
      return { point: first.facts[0], text: `${formation} · ${tags}` };
    }
    return {
      point: snapshot15[0] || { i: 5, t: probe15 },
      text: `${formation} · 常规落位`,
    };
  }

  function open(lessons, current, onPick, only = "") {
    const fullSample = CTRoutes.scan(series, "full");
    const allSample = CTRoutes.scan(series, "all");
    const scanCache = { full: fullSample, all: allSample };
    const getSample = (eco) => (scanCache[eco] ??= CTRoutes.scan(series, eco));
    const branchGroups = CTRoutes.branches(lessons, fullSample, allSample);
    const phaseCache = new WeakMap();
    const phasesOf = (row) => {
      if (!phaseCache.has(row)) phaseCache.set(row, Tactics.roundPhases(row.m, row.r, "CT"));
      return phaseCache.get(row);
    };
    let view = "selected",
      ecoMode = "full",
      inspectIdx = -1,
      filter = only;

    modal(`<div class="midPicker ctPicker">
      <div class="midPickerTitle"><h2>CT 怎么防</h2>
        <button id="ctSelected" aria-pressed="true">精选 ${lessons.length} 局</button>
        <button id="ctBranches" aria-pressed="false">应对分支 ${branchGroups.length} 组</button>
        <button id="ctData" aria-pressed="false">CT 实录 ${fullSample.rows.length} 局</button>
      </div>
      <div class="midFilters"><div id="midTags"></div>
        <select id="ctEco" aria-label="筛选 CT 实录经济" hidden>
          <option value="full">双方全枪（${fullSample.rows.length} 局）</option>
          <option value="all">全部经济（${allSample.rows.length} 局）</option>
          <option value="pistol">手枪局</option>
          <option value="nonfull">非双全枪（半起/经济）</option>
        </select>
      </div>
      <div id="midIntro"></div>
      <div id="midGrid"></div>
    </div>`);

    const grid = $("#midGrid"),
      picker = $(".midPicker"),
      filtersBar = $(".midFilters"),
      ecoSel = $("#ctEco");

    function paintInspect() {
      const sample = getSample(ecoMode);
      const row = sample.rows[inspectIdx];
      if (!row) {
        inspectIdx = -1;
        return paint();
      }
      const { m, r, formation, hits } = row;
      const phs = phasesOf(row);
      filtersBar.hidden = true;
      grid.classList.remove("raw", "branches");
      grid.classList.add("inspect");
      grid.scrollTop = 0;
      const buyTag = `CT ${economy[r.buy.CT]} / T ${economy[r.buy.T]}`;
      const hitLabels = Object.keys(hits).map((k) => CTRoutes.methods[k][0]).join(" · ") || "均衡默认";
      $("#midIntro").innerHTML = `<div class="midInspectBar">
        <button type="button" id="ctBackRaw">← 返回 CT 实录</button>
        <b>${esc(ctName(r))} · R${r.n}</b>
        <span>vs ${esc(tName(r))} · ${Field.info(m).city} · ${buyTag} · 1:40 ${esc(formation)} · ${esc(hitLabels)}</span>
        <button type="button" class="midOpenReview" data-phase-jump="${phs[1]?.t ?? r.a}" data-phase-actor="${phs[1]?.actor ?? 5}">原局复盘 ↗</button>
      </div>`;
      const phaseCards = phs
        .map(
          (ph, k) => `<article class="midPhaseCard">
            <div class="midPhaseHead">
              <span class="midPhaseIdx">${pad(k + 1)}</span>
              <time>${ph.clock}</time>
              <strong>${esc(ph.label)}</strong>
              <button type="button" data-phase-jump="${ph.t}" data-phase-actor="${ph.actor}">看原局 ↗</button>
            </div>
            <p class="midPhaseFact">${esc(ph.fact)}</p>
            ${Tactics.renderContext(ph.context, m, r, { title: "", compact: true })}
          </article>`,
        )
        .join("");
      grid.innerHTML = `<div class="midPhaseList">${phaseCards}</div>
        <div class="guideLimit">按 CT 视角自动提取开局布防、道具反制、跨区换防、减员与回防阶段；前序核查仅统计目标时刻前 10 秒的已记录事件，不以最终胜负或下包点作为筛选条件。全局视角 T 位置仅作复盘对照。</div>`;
    }

    function paintBranches() {
      ecoSel.hidden = true;
      grid.classList.remove("raw", "inspect");
      grid.classList.add("branches");
      const groupChoices = ["", ...branchGroups.map((g) => g.id)];
      $("#midTags").innerHTML = groupChoices
        .map((key) => {
          const g = branchGroups.find((x) => x.id === key);
          const n = g ? g.cards.length : branchGroups.reduce((s, x) => s + x.cards.length, 0);
          const title = g ? g.title : "全部";
          return `<button data-ct-filter="${key}" aria-pressed="${key === filter}">${esc(title)}<small>${n}</small></button>`;
        })
        .join("");
      $("#midIntro").innerHTML =
        `<span>把 Mirage 防守拆成「默认反制与换防」「前压与拿信息」「手枪局开局」「低经济重防赌点」四类应对分支。每条分支均绑定本地职业录像与精确时刻。</span>`;
      const visible = branchGroups.filter((g) => !filter || g.id === filter);
      grid.innerHTML = visible
        .map((g) => {
          const gIdx = branchGroups.indexOf(g);
          return `<section class="branchGroup" data-branch-side="CT">
            <div class="branchHead">
              <span class="branchSide">CT</span>
              <div><h3>${esc(g.title)}</h3><p>${esc(g.setup)}</p></div>
            </div>
            <div class="branchCards">${g.cards
              .map(
                (item, cIdx) => `<article class="branchCard">
                  <div class="branchCond"><b>防法情境</b><span>${esc(item.condition)}</span></div>
                  <div class="branchAct"><b>本局执行</b><span>${esc(item.action)}</span></div>
                  <p class="branchFact">${esc(item.formation)} · ${esc(item.buyTag)}<br>${esc(item.ctx.headline)}</p>
                  <div class="branchFoot">
                    <span><b>${esc(item.team)} · R${item.r.n}</b> <small>vs ${esc(item.opponent)} · ${item.clock}</small></span>
                    <div class="branchBtns">
                      ${item.lesson ? `<button type="button" class="branchPrimary" data-ct-branch-lesson="${gIdx},${cIdx}">看变化 ↗</button>` : ""}
                      ${item.allIdx >= 0 ? `<button type="button" data-ct-branch-inspect="${item.allIdx}">阶段分析</button>` : ""}
                      <button type="button" data-ct-branch-review="${gIdx},${cIdx}">原局 ↗</button>
                    </div>
                  </div>
                </article>`,
              )
              .join("")}</div>
            <p class="branchNote">${esc(g.note)}</p>
          </section>`;
        })
        .join("");
    }

    function paint() {
      $("#ctSelected").setAttribute("aria-pressed", String(view === "selected"));
      $("#ctBranches").setAttribute("aria-pressed", String(view === "branches"));
      $("#ctData").setAttribute("aria-pressed", String(view === "raw"));
      if (view === "raw" && inspectIdx >= 0) return paintInspect();
      filtersBar.hidden = false;
      grid.classList.remove("inspect", "branches");
      if (view === "branches") return paintBranches();
      const raw = view === "raw";
      const sample = getSample(ecoMode);
      ecoSel.hidden = !raw;
      ecoSel.value = ecoMode;
      const choices = raw ? Object.keys(CTRoutes.methods) : order;
      const count = (key) =>
        raw
          ? sample.rows.filter((row) => !key || row.hits[key]).length
          : lessons.filter((c) => !key || key === bucket(c)).length;
      $("#midTags").innerHTML = ["", ...choices]
        .map((key) => {
          const n = count(key);
          if (!n && key) return "";
          const title = key ? (raw ? CTRoutes.methods[key][0] : key) : "全部";
          return `<button data-ct-filter="${key}" aria-pressed="${key === filter}">${title}<small>${n}</small></button>`;
        })
        .join("");
      grid.classList.toggle("raw", raw);
      grid.scrollTop = 0;

      if (raw) {
        const ecoLabel = { full: "双方全枪", all: "全部经济", pistol: "手枪局", nonfull: "非双全枪" }[ecoMode];
        $("#midIntro").innerHTML =
          `<b>${sample.games} 场 · ${sample.rows.length} 局 CT（${ecoLabel}）</b>
          <span>${filter ? CTRoutes.methods[filter][1] : "每行显示 1:40 A-中-B 阵型与 CT 自动阶段。点左侧跳原局，点「阶段分析」看拆解。"}</span>
          <details><summary>筛选口径</summary>比赛周双方前十。1:40 统计五人存活时按 A / 中 / B 三防区的阵型；早期前压统计 1:20 前连续至少半秒进入对应区域的 CT 队员；中路反制统计 1:30 前在中路、沙袋或匪口生效至少 2 颗 CT 烟/火。仅按位置与道具筛选，不看胜负和下包点。</details>`;
        grid.innerHTML = sample.rows
          .map((row, j) => {
            if (filter && !row.hits[filter]) return "";
            const { point, text } = evidence(row, filter),
              { r, m } = row;
            const chain = phasesOf(row)
              .map((p) => p.label)
              .join(" → ");
            const ecoNote =
              ecoMode === "full" ? "" : ` · ${economy[r.buy.CT]}/${economy[r.buy.T]}`;
            return `<div class="midRawRow"><button data-ct-record="${j}"><time>${MatchClock.at(point.t, r, true)}</time>
            <span><b>${esc(ctName(r))} · R${r.n}</b><small>vs ${esc(tName(r))} · ${Field.info(m).city}${ecoNote}</small></span>
            <span>${text}<small class="midChain">${esc(chain)}</small></span>${icon("view")}</button><button type="button" class="midInspectBtn" data-ct-inspect="${j}" title="查看 CT 视角自动阶段与前序核查">阶段分析</button></div>`;
          })
          .join("");
      } else {
        $("#midIntro").innerHTML =
          `<span>精选 ${lessons.length} 局覆盖默认反制、中期换防、中路反清、双抢下水道、A/B 前压、手枪局与半起赌点。每人一色，空心起点，实心终点。点图从头看，点时间看变化。</span><span id="midKey"></span>`;
        const rows = lessons
          .filter((c) => !filter || filter === bucket(c))
          .sort((a, b) => order.indexOf(bucket(a)) - order.indexOf(bucket(b)));
        grid.innerHTML = rows.map((c) => card(c, current, lessons.indexOf(c))).join("");
        const draw = () =>
          grid
            .querySelectorAll("[data-ct-pick]")
            .forEach((b) => thumbnail(b.querySelector("canvas"), lessons[+b.dataset.ctPick]));
        if (Radar.image.naturalWidth) draw();
        else Radar.image.addEventListener("load", draw, { once: true });
      }
    }

    function legend(e) {
      const key = $("#midKey");
      if (!key) return;
      const j = e.target.closest(".midCard")?.querySelector("[data-ct-pick]")?.dataset.ctPick;
      if (j == null) {
        key.replaceChildren();
        return;
      }
      const c = lessons[+j],
        { actors, from, to } = phase(c);
      key.innerHTML = `${MatchClock.at(from, c.r, true)} – ${MatchClock.at(to, c.r, true)} ${actors.map((i, k) => `<b style="color:${palette[k % palette.length]}">● ${esc(c.r.players[i].name)}</b>`).join("")}`;
    }

    grid.onpointerover = grid.onfocusin = legend;
    grid.onpointerleave = grid.onfocusout = () => $("#midKey")?.replaceChildren();
    ecoSel.onchange = () => {
      ecoMode = ecoSel.value;
      filter = "";
      inspectIdx = -1;
      paint();
    };
    picker.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if (b.id === "ctSelected" || b.id === "ctBranches" || b.id === "ctData") {
        view = b.id === "ctData" ? "raw" : b.id === "ctBranches" ? "branches" : "selected";
        inspectIdx = -1;
        filter = "";
        paint();
        return;
      }
      if (b.id === "ctBackRaw") {
        inspectIdx = -1;
        paint();
        return;
      }
      if (d.ctFilter != null) {
        filter = d.ctFilter;
        paint();
        return;
      }
      if (d.ctInspect != null) {
        view = "raw";
        inspectIdx = +d.ctInspect;
        paint();
        return;
      }
      if (d.ctBranchInspect != null) {
        ecoMode = "all";
        view = "raw";
        inspectIdx = +d.ctBranchInspect;
        paint();
        return;
      }
      if (d.ctBranchLesson != null) {
        const [gi, ci] = d.ctBranchLesson.split(",").map(Number);
        const item = branchGroups[gi].cards[ci];
        $("#modal").close();
        onPick(item.lesson, item.tick);
        return;
      }
      if (d.ctBranchReview != null) {
        const [gi, ci] = d.ctBranchReview.split(",").map(Number);
        const item = branchGroups[gi].cards[ci];
        $("#modal").close();
        seeRecord(item.m, item.r, item.tick, item.actor);
        return;
      }
      if (d.phaseJump != null || d.ctxTick != null) {
        const sample = getSample(ecoMode);
        const row = sample.rows[inspectIdx];
        const tick = +(d.phaseJump ?? d.ctxTick);
        const actor = +(d.phaseActor ?? d.ctxActor);
        $("#modal").close();
        seeRecord(row.m, row.r, tick, Number.isInteger(actor) && actor >= 0 && actor < 10 ? actor : null);
        return;
      }
      if (d.ctRecord != null) {
        const sample = getSample(ecoMode);
        const row = sample.rows[+d.ctRecord];
        const { point } = evidence(row, filter);
        $("#modal").close();
        seeRecord(row.m, row.r, point.t, point.i);
        return;
      }
      if (d.ctPick != null || d.ctTime != null) {
        const c = lessons[+(d.ctPick ?? d.ctTime)];
        $("#modal").close();
        onPick(c, d.ctTime != null ? phase(c).jump : c.r.a);
      }
    };
    paint();
  }

  return { open, bucket, phase, order };
})();
