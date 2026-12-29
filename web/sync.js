"use strict";
const SyncBoard = (() => {
  const { kinds, position } = Coordination;
  const label = (z) => (z === "未标区" ? "图示位置" : z);
  const itemName = ({ dest, g }) => (dest === "未标区" ? "图示" : dest) + types[g.kind];
  const piece = (kind, count = 0) => {
    const j = kinds.indexOf(kind);
    return `<span class="syncIcon" style="color:${itemColors[j]}">${HUD.effect(j)}${count ? `${types[kind]} × ${count}` : ""}</span>`;
  };
  const totals = (items) =>
    kinds
      .map((k) => {
        const n = items.filter((x) => x.g.kind === k).length;
        return n ? piece(k, n) : "";
      })
      .join("");
  const delta = (a, b, m) => ((a - b) / m.hz).toFixed(2);
  function create(c, groups, follow) {
    const { m, r, roles } = c;
    const who = (i) => esc(r.players[i].name);
    const precise = (t) => MatchClock.at(t, r, true);
    const chapters = [
      ...(c.start > r.a ? [{ from: r.a, label: "开局", caption: c.opening || c.title }] : []),
      ...c.stages,
    ];
    let group = 0,
      scope = 0,
      saved,
      key,
      clip,
      t = r.a,
      focus = -1,
      hover = -1,
      raf = 0,
      last = 0,
      points = [],
      speed = 1,
      resumePointer = null,
      paused = false;
    const root = $("#syncBoard");
    root.dataset.faction = c.side;
    const ctPreviewEnd =
      !c.lanes && c.side === "CT" && c.start === r.a ? Math.min(r.b, r.a + 15 * m.hz) : null;
    const ctSectorLabel = (i) => {
      if (!ctPreviewEnd) return "";
      const z = position(c, i, ctPreviewEnd);
      const s = CTRoutes.sectorOf(z);
      return s === 0 ? "A 区" : s === 1 ? "中路" : s === 2 ? "B 区" : "换防";
    };
    const lane = (i) =>
      c.lanes
        ? c.lanes.top.includes(i)
          ? "匪口"
          : c.lanes.under.includes(i)
            ? "下水道"
            : (c.lanes.other?.[i] ?? "A 侧")
        : ctSectorLabel(i);
    const overview = c.lanes
      ? [...roles]
          .sort((a, b) => Number(c.lanes.under.includes(a.i)) - Number(c.lanes.under.includes(b.i)))
          .map(({ i }) => ({
            i,
            until: c.previewEnd,
            color: c.lanes.under.includes(i) ? "#bbf77c" : c.lanes.top.includes(i) ? "#ffbd52" : "#cfdae8",
          }))
      : ctPreviewEnd
        ? roles.map(({ i }) => {
            const s = CTRoutes.sectorOf(position(c, i, ctPreviewEnd));
            return {
              i,
              until: ctPreviewEnd,
              color: s === 1 ? "#bbf77c" : s === 0 ? "#69d7ff" : "#ffbd52",
            };
          })
        : null;
    const previewUntil = c.previewEnd || ctPreviewEnd;
    const previewTag = c.theme || c.ctTag || "";
    root.innerHTML = `
      <div class="syncTop">
        <div class="syncSidebar">
          <div class="syncTabs">${groups.map((p, k) => `<button data-scope="${k}">${p.label} <b>${p.items.length} 颗</b></button>`).join("")}</div>
          <div id="syncTotals"></div>
          <div id="syncRows"></div>
          <div class="syncFoot"><button id="syncExplain">点道具看细节 ⓘ</button><button id="syncPatterns" hidden>哪些常见？ ↗</button></div>
        </div>
        <div class="guideScreen syncScreen">
          <canvas id="syncMap" aria-label="Mirage 队员位置和选定道具的完整轨迹"></canvas>
          <div class="syncClock"><span>MIRAGE</span><b id="syncClock"></b><div class="syncAlive" aria-label="双方存活人数"><b id="aliveT"></b> vs <b id="aliveCT"></b></div></div>
          <div class="syncLinks"><button id="syncReturn">← 返回全程</button><button id="syncCompare" hidden></button></div>
          <div id="routePreview" hidden>${previewTag ? esc(previewTag) + " · " : ""}开局路线预览至 ${previewUntil ? MatchClock.at(previewUntil, r) : ""}</div>
          <div class="facingKey" title="细线表示水平朝向，长度不代表视野或可见距离"><i></i> 朝向</div>
          <button id="syncUnpin" hidden></button>
        </div>
      </div>
      <div id="syncFive" aria-label="该时刻五人站位">${roles.map(({ i }) => `<button data-sync-player="${i}" data-lane="${lane(i)}" title="${who(i)} · ${lane(i)} ${esc(c.roles.find((a) => a.i === i).action)}"><span class="syncNumber">${(i % 5) + 1}</span><span><b>${who(i)}</b><strong></strong></span></button>`).join("")}</div>
      <div class="syncBottom">
        <div class="syncLesson" aria-live="polite"><h2 id="syncSummary"></h2><div class="syncActions"><button id="syncWhy" title="查看当前阶段的前序变化与可核实依据">看变化 <span>?</span></button><button id="syncSheet"><span>对照</span>五人站位 ${icon("next")}</button></div></div>
        <div class="syncTransport">
          <button id="syncPlay"></button>
          <div id="syncMoments"></div>
          <button id="syncNext">下一颗 ${icon("next")}</button>
        </div>
        <div class="syncScrub"><time id="syncCurrent" title="当前倒计时"></time><input type="range" id="syncSeek" step="1" aria-label="当前道具片段"><time id="syncTo" title="结束时的倒计时"></time>
          <select id="syncSpeed" aria-label="配合图倍速"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
        </div>
      </div>`;
    const map = $("#syncMap"),
      seek = $("#syncSeek"),
      crew = $$("#syncFive button");
    const camera = lessonCamera(map, draw, !!c.lanes);
    const expand = document.createElement("button");
    expand.id = "expandRound";
    expand.textContent = "大图";
    expand.title = "放大回放区域，Esc 退出";
    expand.setAttribute("aria-pressed", "false");
    $(".syncScreen .lessonCamera").append(expand);
    expand.onclick = () => {
      const large = root.classList.toggle("expanded");
      expand.textContent = large ? "收起" : "大图";
      expand.setAttribute("aria-pressed", String(large));
      if (!large) scrollList();
    };
    const from = () => clip?.from ?? r.a,
      to = () => clip?.to ?? r.b;
    const moments = () => (clip ? [clip.g.t, clip.g.hit, clip.at] : chapters.map((s) => s.from));
    const chapterAt = () => chapters.findLastIndex((s) => t >= s.from);
    function listScope(k) {
      scope = k;
      const list = groups[k].items;
      $$(".syncTabs button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === k)));
      $("#syncTotals").innerHTML = totals(list);
      $("#syncPatterns").hidden = !list.some((x) => x.rows?.length);
      $("#syncRows").innerHTML = list
        .map(
          (
            x,
            idx,
          ) => `<button data-sync-item="${idx}" aria-pressed="${!!clip && k === group && idx === key}" title="${precise(x.g.t)} · ${who(x.g.i)} · ${label(x.source)} → ${label(x.dest)}">
        <time>${precise(x.g.t)}</time>${piece(x.g.kind)}<b>${itemName(x)}</b><span>${who(x.g.i)}</span></button>`,
        )
        .join("");
      scrollList();
    }
    function configure(labels) {
      root.dataset.mode = clip ? "detail" : "full";
      $("#syncReturn").hidden = !clip;
      $("#syncWhy").hidden = !!clip;
      seek.setAttribute("aria-label", clip ? "当前道具片段" : "全程回放时间轴");
      seek.min = from();
      seek.max = to();
      $("#syncTo").textContent = precise(to());
      $("#syncMoments").innerHTML = moments()
        .map(
          (time, j) =>
            `<button data-moment="${j}"><time>${clip ? precise(time) : MatchClock.at(time, r)}</time><span>${labels[j]}</span></button>`,
        )
        .join("");
      playButton();
      draw();
    }
    function whole() {
      stop();
      const previous = saved;
      saved = clip = null;
      paused = false;
      t = previous?.t ?? r.a;
      focus = previous?.focus ?? -1;
      hover = -1;
      listScope(previous?.scope ?? 0);
      $("#syncCompare").hidden = true;
      $("#syncNext").innerHTML = icon("reset") + "从头看";
      configure(chapters.map((s) => s.label));
      if (previous) {
        camera.restore(previous.camera);
        if (previous.playing && t < r.b) play();
      }
    }
    function select(k, j) {
      if (!clip) saved = { t, focus, playing: !!raf, scope, camera: camera.snapshot() };
      stop();
      group = k;
      key = j;
      paused = false;
      const list = groups[k].items;
      clip = list[key];
      focus = hover = -1;
      const { g, at, actor, target, source, dest, peer, rows } = clip;
      t = g.hit;
      listScope(k);
      $("#syncCompare").hidden = !rows?.length;
      if (rows?.length)
        $("#syncCompare").innerHTML =
          `同类开局 <b>${rows.filter((x) => x.match).length} / ${rows.length}</b> ↗`;
      const after = delta(at, g.hit, m);
      const second = peer
        ? `，${who(peer.i)} ${peer.t === at ? "同时到" : "再晚 " + delta(peer.t, at, m) + " 秒"}`
        : "";
      const subject = who(g.i) + " 的" + itemName(clip);
      $("#syncSummary").innerHTML =
        at - g.hit < m.hz / 4
          ? `${subject}生效和 ${who(actor)} 到${target}几乎同时，相差 <em>${after} 秒</em>。`
          : `${subject}生效后 <em>${after} 秒</em>，${who(actor)} 到${target}${second}。`;
      const labels = ["出手 · " + label(source), "生效 · " + label(dest), who(actor) + " 到" + target];
      $("#syncNext").innerHTML = (key === list.length - 1 ? "第一颗" : "下一颗") + icon("next");
      configure(labels);
      camera.reset();
    }
    function scrollList() {
      const active = $("#syncRows [aria-pressed=true]"),
        listEl = $("#syncRows");
      if (!active || root.hidden) return;
      if (
        active.offsetTop < listEl.scrollTop ||
        active.offsetTop + active.offsetHeight > listEl.scrollTop + listEl.clientHeight
      )
        listEl.scrollTop = active.offsetTop;
      listEl.scrollLeft = Math.max(
        0,
        active.offsetLeft - listEl.clientWidth / 2 + active.offsetWidth / 2,
      );
    }
    const under = c.lanes?.under[0];
    const facts = c.stages.flatMap((s) => s.facts);
    const arrival = under == null ? null : facts.find((f) => f.i === under && f.zone === "中路");
    const loss =
      arrival && facts.find((f) => f.zone === "出局" && c.lanes.top.includes(f.i) && f.t < arrival.t);
    function captionAt(stage) {
      if (t >= r.b) return `回合结束 · ${winner(r)} 获胜`;
      // The underpass example has a loss between the two entries. Only describe
      // it as completed once the recording reaches the corresponding event.
      if (
        loss &&
        arrival &&
        arrival.t - loss.t <= 3 * m.hz &&
        t >= loss.t - 3 * m.hz &&
        t < arrival.t + 2 * m.hz
      ) {
        const name = (i) => r.players[i].name;
        if (t < loss.t) return `看 ${name(under)} 走出下水道时，B 小这边还有谁在场。`;
        if (t < arrival.t) return `${name(loss.i)} 已经出局，${name(under)} 还在下水道一侧。`;
        return `${name(under)} 到中路，比 ${name(loss.i)} 出局晚 ${delta(arrival.t, loss.t, m)} 秒。四人先后参与。`;
      }
      if (t < c.end) return chapters[stage].caption;
      if (r.plant && t >= r.plant.t) return `${r.plant.site} 点下包后，观察双方剩余队员的位置变化。`;
      return "后续回合 · 观察队员的位置和存活人数变化。";
    }
    function draw() {
      if (page !== "learn" || root.hidden) return;
      const { g, actor, source, dest, target, peer } = clip || {};
      const actors =
        focus >= 0 ? [focus] : clip ? [...new Set([g.i, actor, peer?.i].filter((i) => i != null))] : [];
      const preview = overview && !clip && t === r.a && !raf;
      $("#routePreview").hidden = !preview;
      root.classList.toggle("preview", !!preview);
      const clock = precise(t);
      $("#syncClock").textContent = clock;
      $("#syncCurrent").textContent = clock;
      seek.value = t;
      seek.setAttribute("aria-valuetext", clock);
      seek.style.setProperty("--pct", ((t - from()) * 100) / (to() - from()) + "%");
      const stage = clip ? (t < g.t ? -1 : t < g.hit ? 0 : t < clip.at ? 1 : 2) : chapterAt();

      if (!clip) {
        const caption = captionAt(stage);
        if ($("#syncSummary").textContent !== caption) $("#syncSummary").textContent = caption;
        for (const b of $$("#syncRows button")) {
          const { g } = groups[scope].items[+b.dataset.syncItem];
          b.classList.toggle("live", t >= g.t && t <= g.hit + m.hz * 0.5);
        }
      }
      for (const b of $$("#syncMoments button")) {
        const selected = Number(b.dataset.moment) === stage && (!!clip || t < c.end);
        if ((b.getAttribute("aria-current") === "step") !== selected)
          b.setAttribute("aria-current", selected ? "step" : "false");
      }
      for (const b of crew) {
        const i = Number(b.dataset.syncPlayer);
        const z = label(position(c, i, t));
        const el = b.querySelector("strong");
        if (el.textContent !== z) el.textContent = z;
        b.classList.toggle("watch", actors.includes(i));
        b.classList.toggle("out", z === "出局");
        b.classList.toggle("pinned", i === focus);
        b.classList.toggle("owner", i === g?.i);
      }
      const pin = $("#syncUnpin");
      pin.hidden = focus < 0;
      if (
        focus >= 0 &&
        (pin.dataset.person !== String(focus) || pin.dataset.mode !== root.dataset.mode)
      ) {
        pin.dataset.mode = root.dataset.mode;
        pin.dataset.person = focus;
        pin.innerHTML = who(focus) + (clip ? "　× 看配合" : "　× 看全队");
      }
      // Measure the canvas after the roster and caption have taken their final space.
      points = Radar.draw(map, r, t, {
        focus: actors[0] ?? -1,
        highlights: actors,
        hover,
        side: "all",
        route: true,
        utility: true,
        kill: true,
        name: true,
        ...camera.view(),
        rosterSide: c.side,
        routePreview: preview ? overview : null,
        declutter: true,
        traceStart: clip ? clip.from - 2 * m.hz : Math.max(r.a, t - (focus >= 0 ? 13 : 5) * m.hz),
        excerpt: g,
        excerptLabels: [source, dest].map(
          (z, j) => (j ? "落" : "起") + (z === "未标区" ? "" : " · " + z),
        ),
        landmarks: preview
          ? c.lanes
            ? c.lanes.under.length
              ? ["下水道", "匪口"]
              : ["中路", "匪口"]
            : ["VIP", "A二楼"]
          : target !== dest && !["A点", "B点"].includes(target)
            ? [target]
            : [],
      });
      const n = points.filter((p) => p.i < 5).length;
      $("#aliveT").textContent = n;
      $("#aliveCT").textContent = points.length - n;
    }
    function jump(time, person) {
      if (raf) stop();
      t = Math.max(from(), Math.min(to(), time));
      if (Number.isInteger(person) && person >= 0 && person < 10) focus = person;
      playButton();
      draw();
    }
    function playButton() {
      $("#syncPlay").innerHTML =
        icon(raf ? "pause" : "play") +
        (raf ? "暂停" : t >= to() ? "重播" : clip ? "看配合" : t <= r.a ? "播放全程" : "继续播放");
    }
    function stop() {
      resumePointer = null;
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      playButton();
    }
    function frame(ms) {
      t = Math.min(to(), t + (Math.max(0, ms - last) * speed * m.hz) / 1000);
      last = ms;
      draw();
      if (t >= to()) stop();
      else raf = requestAnimationFrame(frame);
    }
    function play() {
      if (raf) {
        stop();
        paused = true;
        return;
      }
      if ((clip && !paused) || t >= to()) t = from();
      last = performance.now();
      raf = requestAnimationFrame(frame);
      playButton();
      draw();
    }
    function step(d) {
      if (!clip) {
        const i = chapterAt() + d;
        return jump(i >= chapters.length ? r.b : chapters[Math.max(0, i)].from);
      }
      const size = groups[group].items.length;
      select(group, (key + d + size) % size);
    }
    function pin(i) {
      focus = focus === i ? -1 : i;
      draw();
    }
    function review() {
      seeRecord(m, r, t, focus < 0 ? (clip?.g.i ?? null) : focus);
    }
    function jobs() {
      modal(`<div class="syncPanel syncRoles">
        <h2>${esc(c.team)} · 五人分工</h2>
        <p>点击姓名看个人路线。点击道具看它的出手位置和去向。</p>
        ${roles
          .map(({ i, action }) => {
            const assigned = groups
              .flatMap((section, k) => section.items.map((x, j) => ({ ...x, k, j })))
              .filter((x) => x.g.i === i)
              .sort((a, b) => a.g.t - b.g.t);
            return `<div class="syncJob">
            <button data-route-seat="${i}">${who(i)} ${icon("next")}</button>
            <div>${action}<div>${assigned.map((x) => `<button data-duty="${x.k},${x.j}" class="${x.k === group ? "current" : ""}" title="${groups[x.k].label} · ${label(x.source)} → ${label(x.dest)}">${piece(x.g.kind)} ${precise(x.g.t)} ${itemName(x)}</button>`).join("") || "<small>本课未选入他的投掷</small>"}</div></div>
          </div>`;
          })
          .join("")}
        <div class="guideLimit">按整堂课选取的实投统计，亮色为当前组。队员可在回合中拾取道具，实投数不等于开局携带数。</div></div>`);
      for (const b of $$("[data-route-seat]"))
        b.onclick = () => {
          $("#modal").close();
          if (clip) follow(+b.dataset.routeSeat);
          else {
            focus = +b.dataset.routeSeat;
            draw();
          }
        };
      for (const b of $$("[data-duty]"))
        b.onclick = () => {
          $("#modal").close();
          select(...b.dataset.duty.split(",").map(Number));
          jump(clip.g.t);
        };
    }
    function matrix() {
      const whole = c.stages.map((s) => ({ label: s.label, t: s.facts.at(-1).t }));
      const items = groups[group].items;
      modal(`<div class="syncPanel">
        <h2>五人站位</h2>
        <div class="matrixModes">
          <button id="matrixSingle" aria-pressed="true">当前道具</button>
          <button id="matrixCourse" aria-pressed="false">整套战术</button>
        </div>
        <div id="matrixDetail"></div>
      </div>`);
      function show(full) {
        $("#matrixSingle").setAttribute("aria-pressed", String(!full));
        $("#matrixCourse").setAttribute("aria-pressed", String(full));
        const times = full ? whole.map((x) => x.t) : moments();
        const heads = full ? whole.map((x) => x.label) : ["出手", "生效", "到位"];
        const intro = full
          ? "每列取该段最后一个关键动作。点位置看这名选手当时在哪。"
          : `${who(clip.g.i)} 的${itemName(clip)}。点位置回到对应画面，点图标看这名队员的投掷。`;
        $("#matrixDetail").innerHTML = `<p>${intro}</p>
        <div class="matrixScroll"><div class="syncMatrix" style="--cols:${times.length}">
          <div class="matrixName head">队员</div>${times.map((time, j) => `<div class="head"><b>${heads[j]}</b><time>${full ? MatchClock.at(time, r) : precise(time)}</time></div>`).join("")}
          ${roles
            .map(
              ({
                i,
              }) => `<div class="matrixName"><b>${who(i)}</b>${full ? "" : `<span>${items.map((x, j) => (x.g.i === i ? `<button data-job-item="${j}" aria-label="${itemName(x)} ${precise(x.g.t)}" title="${precise(x.g.t)} ${itemName(x)}">${piece(x.g.kind)}</button>` : "")).join("") || "—"}</span>`}</div>
          ${times.map((time, j) => `<button class="${j > 0 && position(c, i, time) !== position(c, i, times[j - 1]) ? "moved" : ""}" data-job-time="${time}" data-job-i="${i}">${label(position(c, i, time))}</button>`).join("")}`,
            )
            .join("")}
        </div></div>
        <div class="guideLimit">${full ? "" : "图标只统计这组 " + items.length + " 次实投。"}绿色表示报点相比上一列发生变化。位置取当帧记录。</div>`;
        for (const b of $$("[data-job-time]"))
          b.onclick = () => {
            $("#modal").close();
            if (full && clip) return follow(+b.dataset.jobI, +b.dataset.jobTime);
            focus = +b.dataset.jobI;
            paused = false;
            jump(+b.dataset.jobTime);
          };
        for (const b of $$("[data-job-item]"))
          b.onclick = () => {
            $("#modal").close();
            select(group, +b.dataset.jobItem);
          };
      }
      $(".matrixModes").hidden = !clip;
      $("#matrixSingle").onclick = () => show(false);
      $("#matrixCourse").onclick = () => show(true);
      show(!clip);
    }
    function patterns() {
      const list = groups[scope].items
        .map((item, j) => ({ ...item, j }))
        .filter((x) => x.rows?.length)
        .map((x) => ({ ...x, n: x.rows.filter((y) => y.match).length }))
        .sort((a, b) => b.n - a.n);
      const n = list[0].rows.length;
      const pair = list.filter((x) => x.g.kind === "smoke" && ["匪口", "VIP"].includes(x.dest));
      const both = list[0].rows.filter((_, i) => pair.every((x) => x.rows[i].match)).length;
      modal(`<div class="guidePanel syncPanel"><h2>哪些道具更常出现？</h2>
        <p>在 ${n} 个相似开局中，逐颗对照本局 1:30 前的中路道具。选一行可以核对每场比赛。</p>
        <div class="syncPatterns">${list
          .map(
            ({ j, n: count, g, dest }) => `<button data-pattern="${j}">
          <span>${piece(g.kind)} ${itemName({ g, dest })}</span>
          <i style="--n:${(count * 100) / n}%"></i><b>${count} / ${n}</b>${icon("next")}
        </button>`,
          )
          .join("")}</div>
        <p>VIP 烟和匪口烟在 ${both} 局中一起出现。这个样本只能说明重复出现的组合，无法确定最低用量。</p>
        <div class="guideLimit">比赛周排名前十，双方全枪。按队员早期走位筛选，含本局。相同道具类型和生效区，每回合只计一次。</div></div>`);
      for (const b of $$("[data-pattern]"))
        b.onclick = () => {
          $("#modal").close();
          select(scope, +b.dataset.pattern);
          compare();
        };
    }
    function compare() {
      const { rows } = clip;
      if (!rows?.length) return;
      const matches = rows.filter((x) => x.match);
      const count = matches.length;
      const hits = matches.map((x) => (x.match.hit - x.r.a) / x.m.hz);
      const band =
        count >= 2
          ? `生效倒计时在 ${MatchClock.round(Math.min(...hits), true)} 至 ${MatchClock.round(Math.max(...hits), true)} 之间。`
          : "";
      modal(`<div class="guidePanel syncPanel">
        <h2>${itemName(clip)} · ${count} / ${rows.length} 个相似开局</h2>
        <p>${band}Mirage 双方全枪，比赛周两队均在前十。到 1:30 时，至少两名 T 已分别经过匪口或沙袋进入中路。每个区域连续记录至少半秒。</p>
        <div class="guideList">${rows
          .map(
            ({ m: game, r: round, match, members }, j) => `<button data-sync-sample="${j}">
           <strong>${esc(tName(round))} · R${round.n}</strong>
           <span>${match ? esc(round.players[match.i].name) + "　" + MatchClock.at(match.t, round, true) + " 出手" : "未匹配此道具"}
           <small>对 ${esc(ctName(round))} · ${Field.info(game).city} · ${members.length} 人走中</small></span>${icon("view")}
        </button>`,
          )
          .join("")}</div>
        <p>${new Set(rows.map((x) => x.m.sha)).size} 场比赛，含本局。统计 1:55 至 1:30 出手、同类型同生效区的道具，每局最多计一次。频次不代表必需，也不要求相同阵形。</p>
        <div class="guideLimit">点记录可看原局。未匹配时打开该局第一人进入中路的画面。</div>
      </div>`);
      for (const b of $$("[data-sync-sample]"))
        b.onclick = () => {
          const { m, r, match, members } = rows[+b.dataset.syncSample];
          const first = members.reduce((a, b) => (a.t < b.t ? a : b));
          $("#modal").close();
          seeRecord(m, r, match?.t ?? first.t, match?.i ?? first.i);
        };
    }
    function explain() {
      modal(`<div class="guidePanel"><h2>先看全程，再看一颗</h2>
        <p>整队回放从冻结结束连续播到回合结束。点阶段可以跳看，点「返回全程」回到原来的播放位置。地图上的短线指向水平朝向，长度不代表视野。滚轮可缩放，放大后拖动地图。</p>
        ${c.lanes ? "<p>人数统计到倒计时 1:00，提前下包或结束则截止。计入先经匪口或下水道、后抵达中路或 B 小的队员。每次区域记录至少半秒。左上角为当前双方存活人数。</p>" : ""}
        <p>从列表中选一颗道具，点「出手」「生效」「到位」看同一组人的位置变化。「看配合」从出手前开始连续回放。</p>
        <p>绿色虚线是选中道具的完整轨迹预览。小圈标出手位置，大圈标生效位置，可能在空中。其他道具仍按本局时间显示。中文报点缺失时用「图示位置」。</p>
        <p>「到位」取指定队员在生效后进入指定区域、连续记录至少半秒的起点。建议先观察先后关系，倒计时仅供对照。</p>
        <div class="guideLimit">本组是代表回合内挑选的投掷，数量按实际出手计。${groups[scope].items.some((x) => x.rows) ? "「同类开局」仅覆盖 1:30 前出手的中路道具，点频次查看样本。" : ""}燃烧区域按相近时间与坐标匹配。无法确认投掷意图。</div></div>`);
    }
    function keys(e) {
      if (e.key === " " && !e.target.closest("button")) {
        e.preventDefault();
        play();
      }
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "Escape") {
        if (clip) whole();
        else if (root.classList.contains("expanded")) expand.click();
        else pin(-1);
      }
    }
    root.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const a = b.dataset;
      if (a.scope != null && +a.scope !== scope) {
        listScope(+a.scope);
        draw();
      }
      if (a.syncItem != null) select(scope, +a.syncItem);
      if (a.moment != null) {
        paused = false;
        const resume = !clip && raf;
        jump(moments()[+a.moment]);
        if (resume) play();
      }
      if (a.syncPlayer != null) pin(+a.syncPlayer);
    };
    function inferStageKind(s) {
      const text = (s?.label || "") + (s?.title || "");
      if (/再进/.test(text)) return "reenter";
      if (/回撤|退回|撤出|折返|回收/.test(text)) return "retreat";
      if (/留中|留一人/.test(text)) return "hold";
      if (/分路|分流|分到|两边/.test(text)) return "split";
      if (/提速|快提/.test(text)) return "short";
      return "stage";
    }
    function inspectChange() {
      const idx = Math.max(0, chapterAt());
      const stg = t < c.end ? chapters[idx] : null;
      const probeT = stg?.facts ? (stg.from > r.a ? stg.from : stg.facts[0].t) : t;
      const zones = stg?.facts ? stg.facts.map((f) => f.zone) : c.lanes ? [...Tactics.midZones] : [];
      const ctx = Tactics.context(m, r, probeT, {
        side: c.side,
        zones,
        actors: stg?.actors || [],
        kind: inferStageKind(stg),
      });
      let similarBlock = "";
      let peers = [];
      if (c.lanes) {
        const scan = MidRoutes.scan(series);
        const me = scan.rows.find((row) => row.m.sha === m.sha && row.r.n === r.n);
        if (me) {
          peers = Tactics.similar(me, scan.rows, 3);
          if (peers.length) {
            similarBlock = `<details class="ctxSimilar">
              <summary>同开局后续对照（${peers.length} 局 · 入口与进中节奏相近）</summary>
              <p class="ctxSimIntro">按入口结构与首人到中时间匹配，不以胜负或下包点筛选。点一行跳转原局。</p>
              <div class="guideList">${peers
                .map(({ row, prof, dt, phases: phs }, j) => {
                  const first = phs[0];
                  const chain = phs.map((p) => p.label).join(" → ");
                  return `<button type="button" data-sync-peer="${j}"><time>${first ? MatchClock.at(first.t, row.r) : ""}</time><span><b>${esc(tName(row.r))} · R${row.r.n}</b> · ${esc(prof.label)}（节奏差 ${dt} 秒）<small>${esc(chain)}</small></span>${icon("view")}</button>`;
                })
                .join("")}</div>
            </details>`;
          }
        }
      }
      const factsHtml = stg?.facts?.length
        ? `<h3>实录依据 <small>点击定位</small></h3><div class="guideList">${stg.facts
            .map(
              (f) =>
                `<button type="button" data-sync-ev="${f.t}" data-sync-ev-i="${f.i}"><time>${precise(f.t)}</time><span>${who(f.i)}　${f.zone === "出局" ? f.zone : "到 " + f.zone}</span>${icon("view")}</button>`,
            )
            .join("")}</div>`
        : "";
      modal(`<div class="guidePanel syncPanel">
        <h2>${esc(stg?.title || stg?.label || "当前时刻变化核查")}</h2>
        ${Tactics.renderContext(ctx, m, r, { title: "变化前序核查（" + precise(probeT) + " 前 10 秒）" })}
        ${factsHtml}
        ${stg?.why ? `<h3>一种解读</h3><p>${esc(stg.why)}</p>` : ""}
        ${similarBlock}
        <div class="guideLimit">${Field.stage(m)} · R${r.n} · ${esc(c.team)}<br>前序核查仅统计目标时刻之前的已记录事件；全局对手位置与触发判断严格分离，无法从 Demo 确认语音或预设意图。</div>
      </div>`);
      for (const b of $$("[data-sync-ev]"))
        b.onclick = () => {
          $("#modal").close();
          jump(+b.dataset.syncEv, +b.dataset.syncEvI);
        };
      for (const b of $$("[data-ctx-tick]"))
        b.onclick = () => {
          const tick = +b.dataset.ctxTick;
          const actor = +b.dataset.ctxActor;
          $("#modal").close();
          jump(tick, actor);
        };
      for (const b of $$("[data-sync-peer]"))
        b.onclick = () => {
          const { row, phases: phs } = peers[+b.dataset.syncPeer];
          const node = phs[1] || phs[0];
          $("#modal").close();
          seeRecord(row.m, row.r, node ? node.t : row.r.a, node ? node.actor : null);
        };
    }
    $("#syncPlay").onclick = play;
    $("#syncReturn").onclick = whole;
    $("#syncNext").onclick = () => {
      if (clip) return step(1);
      jump(r.a);
      play();
    };
    $("#syncWhy").onclick = inspectChange;
    $("#syncSheet").onclick = matrix;
    $("#syncPatterns").onclick = patterns;
    $("#syncCompare").onclick = compare;
    $("#syncExplain").onclick = explain;
    $("#syncUnpin").onclick = () => pin(-1);
    $("#syncSpeed").onchange = (e) => (speed = +e.target.value);
    // Freeze the player while the thumb is held. Only the initiating pointer
    // may resume playback, and only if the round was playing when it went down.
    seek.onpointerdown = (e) => {
      if (!raf || !e.isPrimary || e.button !== 0) return;
      seek.setPointerCapture(e.pointerId);
      stop();
      paused = true;
      resumePointer = e.pointerId;
    };
    seek.onpointerup = (e) => {
      if (e.pointerId !== resumePointer) return;
      resumePointer = null;
      if (t < to()) play();
    };
    seek.onpointercancel = seek.onlostpointercapture = (e) => {
      if (e.pointerId === resumePointer) resumePointer = null;
    };
    seek.onkeydown = (e) => {
      if (e.key === " " && !e.repeat) {
        e.preventDefault();
        play();
      }
    };
    seek.oninput = (e) => {
      paused = true;
      jump(+e.target.value);
    };
    const hit = (e) => Radar.nearest(points, e)?.i ?? -1;
    const linked = groups.flatMap((section, k) => section.items.map(({ g }, j) => ({ g, k, j })));
    function itemAt(e) {
      const found = Radar.nearest(map.view?.utility || [], e, 13);
      return found && linked.find((x) => x.g.t === found.t && x.g.i === found.i);
    }
    map.onpointermove = (e) => {
      Radar.inspectUtility(e);
      const i = hit(e);
      map.style.cursor = i >= 0 || itemAt(e) ? "pointer" : camera.view().zoom > 1 ? "grab" : "default";
      if (i !== hover) {
        hover = i;
        draw();
      }
    };
    map.onpointerleave = () => {
      hover = -1;
      draw();
    };
    map.onclick = (e) => {
      const i = hit(e),
        item = itemAt(e);
      if (i < 0 && item) select(item.k, item.j);
      else pin(i);
    };
    whole();
    return {
      draw,
      stop,
      keys,
      review,
      jobs,
      scrollList,
      jump,
      returnToRound: () => {
        if (clip) whole();
      },
    };
  }
  return { create };
})();
