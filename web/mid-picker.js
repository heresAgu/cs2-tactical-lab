"use strict";
const MidPicker = (() => {
  const palette = ["#c2ff6a", "#ffba57", "#75e8e0", "#d5b2ff"];
  const order = ["留中", "回撤", "再进", "提速", "分路"];
  const formation = (c) =>
    c.lanes.under.length
      ? c.lanes.top.length + " + " + c.lanes.under.length
      : c.lanes.top.length + " 人";
  const bucket = (c) =>
    c.lanes.top.length === 3 && c.lanes.under.length === 1
      ? "3+1"
      : String(c.lanes.top.length + c.lanes.under.length);
  function phase(c) {
    const [a, b, actors] = c.focus;
    return { from: c.stages[a].from, to: c.stages[b].to, actors };
  }
  // A card only plots the players relevant to the change, at the same time
  // scale. Preserve the radar aspect ratio and stop each path on death.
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
    // Keep the count badge off the route when it runs through a corner.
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
      const color = palette[j];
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
    const { from, to } = phase(c);
    const time = MatchClock.at(from, c.r, true);
    return `<article class="midCard ${current === c ? "selected" : ""}">
      <button data-mid-pick="${j}" title="从开局看 · ${esc(c.team)} vs ${esc(c.opponent)} · R${c.n}" aria-label="${esc(c.title)}，从开局看">
        <span class="midDrawing"><canvas width="600" height="212" aria-label="重点队员路线 ${time} 至 ${MatchClock.at(to, c.r)}"></canvas>
        <span class="midBadge">${formation(c)}${c.lanes.under.length ? " 下水道" : ""}</span></span>
        <strong>${esc(c.title)}</strong>
      </button>
      <div><span>${esc(c.team)} · R${c.n}</span><button data-mid-time="${j}" title="跳到变化开始的阶段">看变化 <time>${time}</time> ${icon("next")}</button></div>
    </article>`;
  }
  function evidence(row, filter) {
    const { members, r, hits } = row;
    const facts = hits[filter]?.facts ?? members.map((m) => m.arrival).sort((a, b) => a.t - b.t);
    const point = hits[filter] ? facts.at(-1) : facts[0];
    const same = facts.every((f) => f.i === point.i);
    const name = (i) => esc(r.players[i].name);
    const path = same
      ? name(point.i) + " · " + facts.map((f) => f.zone).join(" → ")
      : facts.map((f) => name(f.i) + " " + f.zone).join(" · ");
    const detail = filter === "hold" ? ` · ${((point.end - point.t) / row.m.hz).toFixed(1)} 秒` : "";
    return { point, text: path + detail };
  }
  function open(lessons, current, onPick, only = "") {
    const fullSample = MidRoutes.scan(series, "full");
    const scanCache = { full: fullSample };
    const getSample = (eco) => (scanCache[eco] ??= MidRoutes.scan(series, eco));
    const branchGroups = Tactics.branches(lessons, fullSample);
    const phaseCache = new WeakMap();
    const phasesOf = (row) => {
      if (!phaseCache.has(row)) phaseCache.set(row, Tactics.phases(row.m, row.r, row.members));
      return phaseCache.get(row);
    };
    let view = "selected", // "selected" | "branches" | "raw"
      ecoMode = "full",
      inspectIdx = -1,
      filter = "",
      group = only;
    const groups = [...new Set(lessons.map(bucket))];
    modal(`<div class="midPicker">
      <div class="midPickerTitle"><h2>中路怎么走</h2>
        <button id="midSelected" aria-pressed="true">精选 ${lessons.length} 局</button>
        <button id="midBranches" aria-pressed="false">条件分支 ${branchGroups.length} 组</button>
        <button id="midData" aria-pressed="false">实录 ${fullSample.rows.length} 局</button>
      </div>
      <div class="midFilters"><div id="midTags"></div>
        <select id="midSize" aria-label="筛选中路人数"><option value="">全部人数</option>${groups.map((key) => `<option value="${key}">${key === "3+1" ? "3 + 1 下水道" : key === "4" ? "4 人匪口" : key + " 人"}</option>`).join("")}</select>
        <select id="midEco" aria-label="筛选实录经济" hidden>
          <option value="full">双方全枪</option>
          <option value="all">全部经济</option>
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
      size = $("#midSize"),
      ecoSel = $("#midEco");
    function paintInspect() {
      const sample = getSample(ecoMode);
      const row = sample.rows[inspectIdx];
      if (!row) {
        inspectIdx = -1;
        return paint();
      }
      const { m, r } = row;
      const prof = Tactics.openingProfile(row);
      const phs = phasesOf(row);
      const peers = Tactics.similar(row, sample.rows, 4);
      filtersBar.hidden = true;
      grid.classList.remove("raw", "branches");
      grid.classList.add("inspect");
      grid.scrollTop = 0;
      const firstClock = MatchClock.at(prof.firstT, r, true);
      const buyTag = `T ${economy[r.buy.T]} / CT ${economy[r.buy.CT]}`;
      $("#midIntro").innerHTML = `<div class="midInspectBar">
        <button type="button" id="midBackRaw">← 返回实录</button>
        <b>${esc(tName(r))} · R${r.n}</b>
        <span>vs ${esc(ctName(r))} · ${Field.info(m).city} · ${buyTag} · ${esc(prof.label)} · 首人 ${firstClock} 到中</span>
        <button type="button" class="midOpenReview" data-phase-jump="${phs[0]?.t ?? r.a}" data-phase-actor="${phs[0]?.actor ?? 0}">原局复盘 ↗</button>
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
      const peerCards = peers.length
        ? `<section class="midPeerSection">
            <h3>同开局对照 <small>按入口结构与首人进中节奏匹配，不看胜负或下包点</small></h3>
            <div class="midPeerList">${peers
              .map(({ row: other, prof: op, dt, phases: oPhs }) => {
                const idx = sample.rows.indexOf(other);
                const chain = oPhs.map((p) => p.label).join(" → ");
                return `<div class="midPeerRow">
                  <button type="button" data-mid-inspect="${idx}">
                    <time>${MatchClock.at(op.firstT, other.r)}</time>
                    <span><b>${esc(tName(other.r))} · R${other.r.n}</b><small>vs ${esc(ctName(other.r))} · ${esc(op.label)} · 节奏差 ${dt} 秒</small></span>
                    <span class="midPeerChain">${esc(chain)}</span>
                    ${icon("next")}
                  </button>
                </div>`;
              })
              .join("")}</div>
          </section>`
        : `<section class="midPeerSection"><p class="ctxEmpty">当前实录筛选范围内无入口和到达节奏相近的其他回合。</p></section>`;
      grid.innerHTML = `<div class="midPhaseList">${phaseCards}</div>${peerCards}
        <div class="guideLimit">阶段按连续半秒以上的报点访问顺序自动切分；前序核查仅统计该时刻前 10 秒的已记录事件，不以最终胜负或下包点作为筛选条件。全局对手位置仅作复盘对照。</div>`;
    }
    function paintBranches() {
      size.hidden = true;
      ecoSel.hidden = true;
      grid.classList.remove("raw", "inspect");
      grid.classList.add("branches");
      const sideChoices = ["", "T", "CT"];
      $("#midTags").innerHTML = sideChoices
        .map((key) => {
          const n = branchGroups.filter((g) => !key || g.side === key).length;
          const title = key ? (key === "T" ? "T 攻应对" : "CT 防反制") : "全部";
          return `<button data-mid-filter="${key}" aria-pressed="${key === filter}">${title}<small>${n}</small></button>`;
        })
        .join("");
      $("#midIntro").innerHTML =
        `<span>同一起手下，根据可核实的局面信号选择不同分支。每条分支均绑定本地职业录像与精确时刻，可一步跳入教学或原局复盘。</span>`;
      const visible = branchGroups.filter((g) => !filter || g.side === filter);
      grid.innerHTML = visible
        .map((g) => {
          const gIdx = branchGroups.indexOf(g);
          return `<section class="branchGroup" data-branch-side="${g.side}">
            <div class="branchHead">
              <span class="branchSide">${g.side}</span>
              <div><h3>${esc(g.title)}</h3><p>${esc(g.setup)}</p></div>
            </div>
            <div class="branchCards">${g.cards
              .map(
                (card, cIdx) => `<article class="branchCard">
                  <div class="branchCond"><b>若观察到</b><span>${esc(card.condition)}</span></div>
                  <div class="branchAct"><b>本局走法</b><span>${esc(card.action)}</span></div>
                  <p class="branchFact">${esc(card.ctx.headline)}</p>
                  <div class="branchFoot">
                    <span><b>${esc(card.team)} · R${card.r.n}</b> <small>vs ${esc(card.opponent)} · ${card.clock}</small></span>
                    <div class="branchBtns">
                      ${card.lesson ? `<button type="button" class="branchPrimary" data-branch-lesson="${gIdx},${cIdx}">看变化 ↗</button>` : ""}
                      ${card.rawIdx >= 0 ? `<button type="button" data-branch-inspect="${card.rawIdx}">阶段分析</button>` : ""}
                      <button type="button" data-branch-review="${gIdx},${cIdx}">原局 ↗</button>
                    </div>
                  </div>
                </article>`,
              )
              .join("")}</div>
            <p class="branchNote">${esc(g.kitNote)}</p>
          </section>`;
        })
        .join("");
    }
    function paint() {
      $("#midSelected").setAttribute("aria-pressed", String(view === "selected"));
      $("#midBranches").setAttribute("aria-pressed", String(view === "branches"));
      $("#midData").setAttribute("aria-pressed", String(view === "raw"));
      if (view === "raw" && inspectIdx >= 0) return paintInspect();
      filtersBar.hidden = false;
      grid.classList.remove("inspect", "branches");
      if (view === "branches") return paintBranches();
      const raw = view === "raw";
      const sample = getSample(ecoMode);
      size.hidden = raw;
      ecoSel.hidden = !raw;
      size.value = group;
      ecoSel.value = ecoMode;
      const choices = raw ? Object.keys(MidRoutes.methods) : order;
      const matching = lessons.filter((c) => !group || bucket(c) === group);
      const count = (key) =>
        raw
          ? sample.rows.filter((row) => !key || row.hits[key]).length
          : matching.filter((c) => !key || key === c.theme).length;
      $("#midTags").innerHTML = ["", ...choices]
        .map((key) => {
          const n = count(key);
          if (!n && key) return "";
          const title = key ? (raw ? MidRoutes.methods[key][0] : key) : "全部";
          return `<button data-mid-filter="${key}" aria-pressed="${key === filter}">${title}<small>${n}</small></button>`;
        })
        .join("");
      grid.classList.toggle("raw", raw);
      grid.scrollTop = 0;
      if (raw) {
        const ecoLabel = { full: "双方全枪", all: "全部经济", pistol: "手枪局", nonfull: "非双全枪" }[ecoMode];
        $("#midIntro").innerHTML =
          `<b>${sample.games} 场 · ${sample.full} 局${ecoLabel} · ${sample.rows.length} 局多人走中</b>
          <span>${filter ? MidRoutes.methods[filter][1] : "点左侧回原局，点「阶段分析」看自动阶段与前序变化。"}</span>
          <details><summary>筛选口径</summary>比赛周双方前十。截至倒计时 1:00，至少两名 T 先经匪口或下水道，再到中路或 B 小。每个报点连续记录至少半秒。后续动作观察至下包或回合结束。每种动作每局最多计一次，同一局可以有多种动作。未匹配的回合仅在全部中展示。动作为位置记录的筛选结果，无法确认战队意图。</details>`;
        grid.innerHTML = sample.rows
          .map((row, j) => {
            if (filter && !row.hits[filter]) return "";
            const { point, text } = evidence(row, filter),
              { r, m } = row;
            const chain = phasesOf(row)
              .map((p) => p.label)
              .join(" → ");
            const ecoNote =
              ecoMode === "full" ? "" : ` · ${economy[r.buy.T]}/${economy[r.buy.CT]}`;
            return `<div class="midRawRow"><button data-mid-record="${j}"><time>${MatchClock.at(point.t, r, true)}</time>
            <span><b>${esc(tName(r))} · R${r.n}</b><small>vs ${esc(ctName(r))} · ${Field.info(m).city} · ${row.members.length} 人${ecoNote}</small></span>
            <span>${text}<small class="midChain">${esc(chain)}</small></span>${icon("view")}</button><button type="button" class="midInspectBtn" data-mid-inspect="${j}" title="查看自动阶段识别、变化前序依据与同开局对照">阶段分析</button></div>`;
          })
          .join("");
      } else {
        $("#midIntro").innerHTML =
          `<span>人数只算走中路或 B 小的队员，图中也有边路队友。每人一色，空心起点，实心终点。点图从头看，点时间看变化。</span><span id="midKey"></span>`;
        const rows = matching
          .filter((c) => !filter || filter === c.theme)
          .sort((a, b) => order.indexOf(a.theme) - order.indexOf(b.theme));
        grid.innerHTML = rows.map((c) => card(c, current, lessons.indexOf(c))).join("");
        const draw = () =>
          grid
            .querySelectorAll("[data-mid-pick]")
            .forEach((b) => thumbnail(b.querySelector("canvas"), lessons[+b.dataset.midPick]));
        if (Radar.image.naturalWidth) draw();
        else Radar.image.addEventListener("load", draw, { once: true });
      }
    }
    function legend(e) {
      const key = $("#midKey");
      if (!key) return;
      const j = e.target.closest(".midCard")?.querySelector("[data-mid-pick]").dataset.midPick;
      if (j == null) {
        key.replaceChildren();
        return;
      }
      const c = lessons[+j],
        { actors, from, to } = phase(c);
      key.innerHTML = `${MatchClock.at(from, c.r, true)} – ${MatchClock.at(to, c.r, true)} ${actors.map((i, k) => `<b style="color:${palette[k]}">● ${esc(c.r.players[i].name)}</b>`).join("")}`;
    }
    grid.onpointerover = grid.onfocusin = legend;
    grid.onpointerleave = grid.onfocusout = () => $("#midKey")?.replaceChildren();
    size.onchange = () => {
      group = size.value;
      filter = "";
      paint();
    };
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
      if (b.id === "midSelected" || b.id === "midBranches" || b.id === "midData") {
        view = b.id === "midData" ? "raw" : b.id === "midBranches" ? "branches" : "selected";
        inspectIdx = -1;
        filter = "";
        paint();
        return;
      }
      if (b.id === "midBackRaw") {
        inspectIdx = -1;
        paint();
        return;
      }
      if (d.midFilter != null) {
        filter = d.midFilter;
        paint();
        return;
      }
      if (d.midInspect != null) {
        view = "raw";
        inspectIdx = +d.midInspect;
        paint();
        return;
      }
      if (d.branchInspect != null) {
        ecoMode = "full";
        view = "raw";
        inspectIdx = +d.branchInspect;
        paint();
        return;
      }
      if (d.branchLesson != null) {
        const [gi, ci] = d.branchLesson.split(",").map(Number);
        const card = branchGroups[gi].cards[ci];
        $("#modal").close();
        onPick(card.lesson, card.tick);
        return;
      }
      if (d.branchReview != null) {
        const [gi, ci] = d.branchReview.split(",").map(Number);
        const card = branchGroups[gi].cards[ci];
        $("#modal").close();
        seeRecord(card.m, card.r, card.tick, card.actor);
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
      if (d.midRecord != null) {
        const sample = getSample(ecoMode);
        const row = sample.rows[+d.midRecord];
        const { point } = evidence(row, filter);
        $("#modal").close();
        seeRecord(row.m, row.r, point.t, point.i);
        return;
      }
      if (d.midPick != null || d.midTime != null) {
        const c = lessons[+(d.midPick ?? d.midTime)];
        $("#modal").close();
        onPick(c, d.midTime != null ? phase(c).from : c.r.a);
      }
    };
    paint();
  }
  return { open, bucket, phase };
})();
