"use strict";

// Keep camera locations in radar pixels. Only the projection changes on zoom.
function lessonCamera(canvas, redraw, mid) {
  const controls = document.createElement("div");
  controls.className = "lessonCamera";
  controls.innerHTML = `${mid ? '<button data-view="mid" title="放大中路和下水道">中路</button>' : ""}
    <button data-view="in" aria-label="放大地图">＋</button>
    <button data-view="out" disabled aria-label="缩小地图">−</button>
    <button data-view="reset" aria-label="恢复全图" title="恢复全图">全图</button>`;
  canvas.parentElement.append(controls);
  let zoom = 1,
    x = 520,
    y = 512,
    drag,
    moved;
  const clamp = (a, b, n) => Math.max(a, Math.min(b, n));
  function scale() {
    return Math.min(canvas.clientWidth / 887, canvas.clientHeight / 773) * zoom;
  }
  function paint() {
    x = clamp(520 - 443 * (1 - 1 / zoom), 520 + 443 * (1 - 1 / zoom), x);
    y = clamp(512 - 386 * (1 - 1 / zoom), 512 + 386 * (1 - 1 / zoom), y);
    controls.querySelector("[data-view=out]").disabled = zoom === 1;
    controls.querySelector("[data-view=in]").disabled = zoom === 4;
    controls.querySelector("[data-view=reset]").title =
      "恢复全图 · 当前 " + Math.round(zoom * 100) + "%";

    canvas.dataset.zoomed = String(zoom > 1);
    redraw();
  }
  function change(factor, u = 0, v = 0) {
    const before = scale();
    zoom = clamp(1, 4, zoom * factor);
    const offset = 1 / before - 1 / scale();
    x += u * offset;
    y += v * offset;
    paint();
  }
  controls.onclick = (e) => {
    const action = e.target.dataset.view;
    if (action === "mid") {
      zoom = 2.05;
      x = 565;
      y = 415;
      paint();
    }
    if (action === "reset") reset();
    if (action === "in" || action === "out") change(action === "in" ? 1.4 : 1 / 1.4);
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      change(
        e.deltaY < 0 ? 1.2 : 1 / 1.2,
        e.offsetX - canvas.clientWidth / 2,
        e.offsetY - canvas.clientHeight / 2,
      );
    },
    { passive: false },
  );
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    if (zoom <= 1) return;
    drag = { x, y, u: e.clientX, v: e.clientY, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const u = e.clientX - drag.u,
        v = e.clientY - drag.v;
      if (!moved && Math.hypot(u, v) < 4) return;
      moved = true;
      e.stopImmediatePropagation();
      x = drag.x - u / scale();
      y = drag.y - v / scale();
      paint();
    },
    true,
  );
  canvas.addEventListener("lostpointercapture", () => (drag = null));
  canvas.addEventListener(
    "click",
    (e) => {
      if (moved) e.stopImmediatePropagation();
      moved = false;
    },
    true,
  );
  function reset() {
    zoom = 1;
    x = 520;
    y = 512;
    paint();
  }
  function view() {
    const k = scale();
    return { precise: true, ray: "facing", zoom, dx: (520 - x) * k, dy: (512 - y) * k };
  }
  function restore(state) {
    ({ zoom, x, y } = state);
    paint();
  }
  return { view, reset, restore, snapshot: () => ({ zoom, x, y }) };
}

const Learn = (() => {
  let mode = "sync",
    board,
    camera,
    mids,
    cts;
  let all,
    current,
    lastT,
    lastCT,
    index = 0,
    at,
    raf = 0,
    last = 0,
    chosen = -1,
    hover = -1,
    speed = 1,
    points = [];
  function ready() {
    if (!all) {
      all = Lessons.available(series);
      mids = [...all.filter((c) => c.lanes), ...Lessons.variants(series)];
      cts = [...all.filter((c) => c.side === "CT"), ...Lessons.ctVariants(series)];
      if (mids.length && !all.some((c) => c.lanes)) all.unshift(mids[0]);
    }
    return all.length > 0;
  }
  function chooseRoute(c) {
    if (c.lanes) {
      const quick = mids.map(MidPicker.bucket);
      return `<div id="midChoices" role="group" aria-label="中路参与路线">${quick
        .map((key, i) => {
          if (quick.indexOf(key) !== i) return "";
          const name = key === "3+1" ? "3 + 1 下水道" : key + " 人";
          return `<button data-variant="${i}" aria-pressed="${key === MidPicker.bucket(c)}" title="再点一次，查看这组的其他走法">${name}</button>`;
        })
        .join(
          "",
        )}<button id="midBrowse" aria-haspopup="dialog">${icon("branch")} ${mids.length} 种走法</button></div>`;
    }
    if (c.side === "CT" && cts.length > 1) {
      const quickThemes = ["默认反制", "换防", "中路反清", "下水道", "A 前压", "手枪局", "赌点"];
      const activeTheme = CTPicker.bucket(c);
      return `<div id="ctChoices" role="group" aria-label="CT 防守路线">${quickThemes
        .map((theme) => {
          const i = cts.findIndex((x) => CTPicker.bucket(x) === theme);
          if (i < 0) return "";
          return `<button data-ct-variant="${i}" aria-pressed="${theme === activeTheme}" title="再点一次，查看这类的其他防法">${theme}</button>`;
        })
        .join(
          "",
        )}<button id="ctBrowse" aria-haspopup="dialog">${icon("branch")} ${cts.length} 种防法</button></div>`;
    }
    return "";
  }
  const source = () => current?.m;
  const step = () => current.stages[index];
  const clock = (t) => MatchClock.at(t, current.r);
  const who = (i) => esc(current.r.players[i].name);
  const observer = new ResizeObserver(() => draw());

  function open() {
    if (!ready()) {
      $("#learn").innerHTML = "<p>本地没有与课程匹配的录像。请从回合复盘打开已有比赛。</p>";
      return;
    }
    if (!current) load(0);
    else draw();
  }
  function load(k, selected = all[k]) {
    stop();
    observer.disconnect();
    current = selected;
    if (current.side === "CT") lastCT = current;
    else lastT = current;
    const { team, opponent, side, r, topic, stages } = current;
    hover = -1;
    const sets = Coordination.compile(current);
    const routeBar = chooseRoute(current);
    const ctIndex = all.findIndex((c) => c.side === "CT");
    $("#learn").innerHTML = `
      <div class="studyHeading" data-course-side="${side}">
        <div class="studyTop">
          <div id="sideSwitch" role="group" aria-label="切换 T 进攻或 CT 防守">
            <button type="button" data-side-jump="T" aria-pressed="${side === "T"}" title="查看 T 进攻战术课">T 进攻</button>
            <button type="button" data-side-jump="CT" aria-pressed="${side === "CT"}" title="查看 CT 防守默认与非常规">CT 防守</button>
          </div>
          <button id="guideMenu" aria-label="更换战术课">${icon("stack")} 选课 ▾</button>
          <h1>${topic}</h1>
          <div class="grow"></div>
          <div class="lessonModes" ${sets.length ? "" : "hidden"}>
            <button id="syncMode">整队回放</button>
            <button id="guideMode">分段讲解</button>
          </div>
          <button id="guideRoles">五人分工</button>
          <button id="guideReview">原局复盘 ↗</button>
        </div>
        <div class="studySub">
          ${routeBar || `<span class="studySubTitle">${esc(current.title)}</span>`}
          <span class="guideGame"><b>${esc(team)}</b> vs ${esc(opponent)}　R${r.n} · ${side} · ${economy[r.buy[side]]}</span>
        </div>
      </div>
      <section id="syncBoard" hidden></section>
      <section class="guidePlayer">
        <div class="guideScreen">
          <canvas id="guideMap" aria-label="Mirage 二维回放，点击选手可单独关注"></canvas>
          <div class="guideTime"><span>MIRAGE</span><b id="guideClock"></b></div>
          <button id="guideFollow" hidden></button>
        </div>
        <div class="guideNote" aria-live="polite">
          <div id="guideCount"></div>
          <div><h2 id="guideTitle"></h2><p id="guideCaption"></p></div>
          <button id="guideWhy">为什么这样走 <span>?</span></button>
        </div>
        <div id="guideSteps">${stages.map((s, j) => `<button data-stage-key="${j}"><time>${clock(s.from)}</time>${s.label}</button>`).join("")}</div>
        <div class="guideControls">
          <button id="guidePlay" aria-label="播放本段"></button>
          <button id="guideAgain" title="回到本段开头" aria-label="回到本段开头">${icon("reset")}</button>
          <input id="guideSeek" type="range" min="${current.start}" max="${current.end}" step="1" aria-label="课程时间轴">
          <select id="guideSpeed" aria-label="播放速度">${[0.5, 1, 1.5, 2].map((v) => `<option value="${v}">${v}×</option>`).join("")}</select>
          <button id="guideNext"></button>
        </div>
      </section>`;
    $("#guideMenu").onclick = menu;
    const showLesson = (choice, tick) => {
      mode = "sync";
      const idx = all.findIndex((x) => x.topic === choice.topic);
      load(idx >= 0 ? idx : k, choice);
      if (tick != null && tick > choice.r.a) board?.jump(tick);
    };
    for (const b of $$("[data-side-jump]")) {
      b.onclick = () => {
        const want = b.dataset.sideJump;
        if (want === side) {
          if (want === "CT" && cts.length > 1) CTPicker.open(cts, current, showLesson);
          else menu();
          return;
        }
        if (want === "CT" && ctIndex >= 0) load(ctIndex, lastCT || all[ctIndex]);
        else if (want === "T") load(0, lastT || all[0]);
      };
    }
    if (current.lanes) {
      $("#midBrowse").onclick = () => MidPicker.open(mids, current, showLesson);
      for (const b of $$("[data-variant]"))
        b.onclick = () => {
          const choice = mids[+b.dataset.variant];
          if (MidPicker.bucket(current) === MidPicker.bucket(choice))
            MidPicker.open(mids, current, showLesson, MidPicker.bucket(choice));
          else showLesson(choice);
        };
    }
    if (current.side === "CT" && cts.length > 1) {
      $("#ctBrowse").onclick = () => CTPicker.open(cts, current, showLesson);
      for (const b of $$("[data-ct-variant]"))
        b.onclick = () => {
          const choice = cts[+b.dataset.ctVariant];
          if (CTPicker.bucket(current) === CTPicker.bucket(choice))
            CTPicker.open(cts, current, showLesson, CTPicker.bucket(choice));
          else showLesson(choice);
        };
    }
    $("#guideWhy").onclick = evidence;
    board = sets.length
      ? SyncBoard.create(current, sets, (i, t) => {
          setMode("guide");
          seek(t ?? current.roles.find((x) => x.i === i).watch, i);
        })
      : null;
    $("#syncMode").onclick = () => (syncOn() ? board.returnToRound() : setMode("sync"));
    $("#guideMode").onclick = () => setMode("guide");
    $("#guideRoles").onclick = () => (syncOn() ? board.jobs() : roles());
    $("#guideReview").onclick = () =>
      syncOn() ? board.review() : seeRecord(current.m, r, at, chosen < 0 ? null : chosen);
    $("#guideSteps").onclick = (e) => {
      const b = e.target.closest("[data-stage-key]");
      if (b) goStage(+b.dataset.stageKey);
    };
    $("#guideSpeed").value = speed;
    $("#guideSpeed").onchange = (e) => {
      speed = +e.target.value;
    };
    $("#guidePlay").onclick = toggle;
    $("#guideAgain").onclick = () => goStage(index, step().from, chosen);
    $("#guideNext").onclick = advance;
    $("#guideSeek").oninput = (e) => seek(+e.target.value, chosen);
    $("#guideFollow").onclick = () => {
      stop();
      focus(-1);
    };
    const map = $("#guideMap");
    camera = lessonCamera(map, draw, !!current.lanes);
    const hit = (e) => Radar.nearest(points, e)?.i ?? -1;
    map.onpointermove = (e) => {
      Radar.inspectUtility(e);
      const i = hit(e);
      map.style.cursor = i >= 0 ? "pointer" : camera.view().zoom > 1 ? "grab" : "default";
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
      const i = hit(e);
      stop();
      focus(i === chosen ? -1 : i);
    };
    observer.observe(map);
    if (board) observer.observe($("#syncMap"));
    goStage(0);
    setMode(mode);
  }
  function syncOn() {
    return mode === "sync" && !!board;
  }
  function setMode(next) {
    stop();
    mode = next;
    const sync = syncOn();
    $("#syncBoard").hidden = !sync;
    $(".guidePlayer").hidden = sync;
    $("#guideMode").setAttribute("aria-pressed", String(!sync));
    $("#syncMode").setAttribute("aria-pressed", String(sync));
    if (sync) board.scrollList();
    draw();
  }

  function menu() {
    const courseBtn = (c, j) => `<button data-course-key="${j}" class="${current.topic === c.topic ? "selected" : ""}">
        <strong>${c.topic}</strong><span>${
          c.lanes && mids.length > 1
            ? mids.length + " 种走法 · 留中、回撤、再进、提速、分路 + 28 局实录"
            : c.side === "CT" && cts.length > 1
              ? cts.length + " 种防法 · 默认反制、换防、反清、下水道、手枪局、赌点 + 189 局实录"
              : c.title
        }<small>${
          c.lanes && mids.length > 1
            ? "含 3 组应对分支卡，点「" + mids.length + " 种走法」自由切换"
            : c.side === "CT" && cts.length > 1
              ? "含 4 组 CT 应对分支卡，点下方分类或「" + cts.length + " 种防法」自由切换"
              : `${esc(c.team)} · R${c.r.n} · ${c.side} · ${economy[c.r.buy[c.side]]}`
        }</small></span>${icon("next")}
      </button>`;
    const tCourses = all.map((c, j) => ({ c, j })).filter(({ c }) => c.side === "T");
    const ctCourses = all.map((c, j) => ({ c, j })).filter(({ c }) => c.side === "CT");
    const ctThemes = CTPicker.order
      .map((theme) => ({
        theme,
        items: cts.filter((x) => CTPicker.bucket(x) === theme),
      }))
      .filter((x) => x.items.length > 0);
    modal(`<div class="guidePanel">
      <h2>选择战术课</h2>
      <p>Mirage · 先按 T 进攻或 CT 防守选大类，再挑具体回合与路线</p>
      <div class="courseGroup">
        <div class="courseGroupHead"><span class="courseBadge T">T 进攻</span><b>进攻战术</b><small>${tCourses.length} 个主题 · 含 ${mids.length} 种中路走法</small></div>
        <div class="guideList">${tCourses.map(({ c, j }) => courseBtn(c, j)).join("")}</div>
      </div>
      <div class="courseGroup">
        <div class="courseGroupHead"><span class="courseBadge CT">CT 防守</span><b>防守默认与非常规</b><small>${cts.length} 种防法 · ${ctThemes.length} 类防法 + 4 组应对分支</small></div>
        <div class="guideList">${ctCourses.map(({ c, j }) => courseBtn(c, j)).join("")}</div>
        ${
          ctThemes.length
            ? `<div class="ctQuickGrid">${ctThemes
                .map(
                  ({ theme, items }) =>
                    `<button type="button" data-ct-quick="${esc(theme)}" class="${current.side === "CT" && CTPicker.bucket(current) === theme ? "selected" : ""}"><b>${esc(theme)}</b><small>${items.length} 局</small></button>`,
                )
                .join("")}</div>`
            : ""
        }
      </div>
    </div>`);
    for (const b of $$("[data-course-key]"))
      b.onclick = () => {
        $("#modal").close();
        load(+b.dataset.courseKey);
      };
    for (const b of $$("[data-ct-quick]"))
      b.onclick = () => {
        const theme = b.dataset.ctQuick;
        const hit = cts.find((x) => CTPicker.bucket(x) === theme);
        const ctIdx = all.findIndex((x) => x.side === "CT");
        $("#modal").close();
        if (hit) {
          mode = "sync";
          load(ctIdx >= 0 ? ctIdx : 0, hit);
        }
      };
  }
  function inferStageKind(s) {
    const text = (s.label || "") + (s.title || "");
    if (/再进/.test(text)) return "reenter";
    if (/回撤|退回|撤出|折返|回收/.test(text)) return "retreat";
    if (/留中|留一人/.test(text)) return "hold";
    if (/分路|分流|分到|两边/.test(text)) return "split";
    if (/提速|快提/.test(text)) return "short";
    return "stage";
  }
  function evidence() {
    const s = step();
    const { m, r } = current;
    const change = s.context;
    const probeT = s.from > r.a ? s.from : s.facts[0]?.t ?? s.from;
    const ctx = Tactics.context(m, r, probeT, {
      side: current.side,
      zones: s.facts.map((f) => f.zone),
      actors: s.actors,
      kind: inferStageKind(s),
    });
    modal(`<div class="guidePanel">
       <h2>${s.title}</h2>
       <h3>实录依据 <small>点击定位</small></h3>
       <div class="guideList">${s.facts
         .map(
           (f) => `<button data-evidence="${f.t}">
         <time>${MatchClock.at(f.t, r, true)}</time><span>${who(f.i)}　${f.zone === "出局" ? f.zone : "到 " + f.zone}</span>${icon("view")}</button>`,
         )
         .join("")}</div>
       ${change ? `<p class="guideGap">${change.t ? `<button data-evidence="${change.t}">${MatchClock.at(change.t, r, true)} ↗</button> ` : ""}${esc(change.text)}</p>` : ""}
       ${Tactics.renderContext(ctx, m, r, { title: "变化前序核查（" + MatchClock.at(probeT, r, true) + " 前 10 秒）" })}
       <h3>一种解读</h3><p>${s.why}</p>
       <div class="guideLimit">${Field.stage(m)} · R${r.n} · ${esc(current.team)}<br>按选定的报点和出局事件切段。入区取连续记录至少半秒的起点。点位有边界误差，无法从 Demo 确认语音和原计划。</div>
      </div>`);
    for (const b of $$("[data-evidence]"))
      b.onclick = () => {
        $("#modal").close();
        seek(+b.dataset.evidence);
      };
    for (const b of $$("[data-ctx-tick]"))
      b.onclick = () => {
        const tick = +b.dataset.ctxTick;
        const actor = +b.dataset.ctxActor;
        const focusIdx = Number.isInteger(actor) && actor >= 0 && actor < 10 ? actor : -1;
        $("#modal").close();
        if (tick >= current.start && tick <= current.end) {
          seek(tick, focusIdx);
        } else if (board) {
          setMode("sync");
          board.jump(tick, focusIdx);
        } else {
          seeRecord(m, r, tick, focusIdx < 0 ? null : focusIdx);
        }
      };
  }
  const checkpoint = ({ t, zone, present }) =>
    clock(t) + (zone === "出局" ? " 出局" : (present ? " 已在" : " 到") + zone);
  function roles() {
    const { r } = current;
    modal(`<div class="guidePanel"><h2>${esc(current.team)} · 五人分工</h2>
      <p>点选一人，从关键动作前看起。图标表示开局持有的道具。</p>
      <div class="guideList guideJobs">${current.roles
        .map(
          ({ i, action, t, zone, present }) => `<button data-guide-person="${i}">
        <span><strong>${who(i)}</strong><small>${checkpoint({ t, zone, present })}</small></span>
        <span>${action}<span class="kitList">${itemBadge(r.frames[0][i + 1][11])}</span></span>${icon("next")}
      </button>`,
        )
        .join("")}</div></div>`);
    for (const b of $$("[data-guide-person]"))
      b.onclick = () => {
        const i = +b.dataset.guidePerson;
        const role = current.roles.find((x) => x.i === i);
        $("#modal").close();
        seek(role.watch, i);
      };
  }
  function focus(i) {
    chosen = i;
    $("#guideFollow").hidden = i < 0;
    if (i >= 0) $("#guideFollow").innerHTML = who(i) + "　× 返回本段";
    const role = current.roles.find((x) => x.i === i);
    $("#guideTitle").textContent = role
      ? current.r.players[i].name + " · " + checkpoint(role)
      : step().title;
    $("#guideWhy").hidden = !!role;
    $("#guideCaption").textContent = role ? role.action : step().caption;
    playLabel();
    draw();
  }
  function seek(t, i = -1) {
    const j = current.stages.findIndex((s) => t < s.to);
    goStage(j < 0 ? current.stages.length - 1 : j, t, i);
  }
  function goStage(j, t = current.stages[j].from, i = -1) {
    stop();
    index = j;
    at = t;
    chapterLabel();
    focus(i);
  }
  function chapterLabel() {
    const j = index,
      n = current.stages.length;
    $("#guideCount").innerHTML = `<b>${pad(j + 1)}</b> / ${pad(n)}`;
    $("#guideNext").innerHTML = (j === n - 1 ? "换一课" : "下一段") + icon("next");
    $$("#guideSteps button").forEach((b, k) =>
      b.setAttribute("aria-current", k === j ? "step" : "false"),
    );
    if (chosen >= 0 && !current.roles.some((x) => x.i === chosen)) {
      $("#guideTitle").textContent = step().title;
      $("#guideCaption").textContent = step().caption;
    }
  }
  function advance() {
    if (index === current.stages.length - 1) menu();
    else goStage(index + 1);
  }
  function draw() {
    if (!current || page !== "learn") return;
    if (syncOn()) return board.draw();
    const { r } = current,
      s = step();
    const map = $("#guideMap");
    const highlights = chosen >= 0 ? [chosen] : s.actors;
    points = Radar.draw(map, r, at, {
      focus: highlights[0],
      highlights,
      hover,
      side: "all",
      route: true,
      utility: true,
      kill: true,
      held: false,
      declutter: true,
      ...camera.view(),
      name: true,
      landmarks: s.targets,
      traceStart: chosen >= 0 ? current.start : s.from - 2 * current.m.hz,
    });
    $("#guideClock").textContent = clock(at);
    const rail = $("#guideSeek");
    rail.value = at;
    rail.setAttribute("aria-valuetext", clock(at));
    rail.style.setProperty("--pct", (100 * (at - current.start)) / (current.end - current.start) + "%");
  }
  function playLabel() {
    const btn = $("#guidePlay");
    if (!btn) return;
    if (chosen < 0)
      $("#guideCaption").textContent =
        at >= step().to ? step().summary || step().caption : step().caption;
    const label = raf ? "暂停" : (at >= playEnd() ? "重播" : "播放") + (chosen >= 0 ? "路线" : "本段");
    btn.setAttribute("aria-label", label);
    btn.innerHTML = icon(raf ? "pause" : "play") + label;
  }
  function stop() {
    board?.stop();
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    playLabel();
  }
  const playEnd = () => (chosen >= 0 ? current.end : step().to);
  function frame(now) {
    at = Math.min(playEnd(), at + (speed * Math.max(0, now - last) * current.m.hz) / 1000);
    last = now;
    if (chosen >= 0 && at >= step().to && index + 1 < current.stages.length) {
      while (index + 1 < current.stages.length && at >= step().to) index++;
      chapterLabel();
    }
    draw();
    if (at >= playEnd()) stop();
    else raf = requestAnimationFrame(frame);
  }
  function toggle() {
    if (raf) return stop();
    if (at >= playEnd()) {
      if (chosen >= 0) seek(current.roles.find((x) => x.i === chosen)?.watch ?? current.start, chosen);
      else {
        at = step().from;
        draw();
      }
    }
    last = performance.now();
    raf = requestAnimationFrame(frame);
    playLabel();
  }
  document.addEventListener("keydown", (e) => {
    if (
      page !== "learn" ||
      !current ||
      $("#modal").open ||
      !$("#extraPages").hidden ||
      e.target.matches("input,select") ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (syncOn()) return board.keys(e);
    if (e.key === " " && !e.target.closest("button")) {
      e.preventDefault();
      toggle();
    }
    if (e.key === "ArrowLeft") goStage(Math.max(0, index - 1));
    if (e.key === "ArrowRight") advance();
    if (e.key === "Escape") {
      stop();
      focus(-1);
    }
  });
  return { ready, open, stop, draw, source };
})();
