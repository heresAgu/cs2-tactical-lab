"use strict";
const Practice = (() => {
  let sample,
    side = "T",
    player,
    board,
    last;
  const scenarios = () => rounds.flatMap((r) => r.cases.map((s) => ({ s, r })));

  // Pass only the chosen frame and the friendly roster to the renderer.
  // An empty event list also prevents the global dropped-bomb position from appearing.
  function snapshot(r, s, side) {
    const frame = stateAt(s.t, r);
    const mine = r.players.flatMap((p, i) => (p.side === side && frame[i + 1][4] ? [i] : []));
    const players = r.players.map((p, i) => (mine.includes(i) ? { name: p.name, side } : null));
    const f = [s.t, ...players.map((p, i) => (p ? [...frame[i + 1]] : null))];
    return { mine, players, frames: [f], events: [], grenades: [] };
  }

  function redraw() {
    if (!board || !$("#decisionMap")) return;
    Radar.draw($("#decisionMap"), board, board.frames[0][0], {
      side,
      focus: player,
      name: true,
      ray: "direction",
    });
  }
  function question(alive, post, team) {
    const clockHint = post ? "从下包到现在经过了多久？" : "你还缺哪些位置信息？";
    if (alive === 1) {
      return `己方只剩你一人。${clockHint} 你会留在原区域还是移动？什么信息会让你改变判断？`;
    }
    const group =
      post && team === "CT" ? "看看谁有拆包工具，谁离你最近。" : "先比较你和队友的位置与剩余道具。";
    return `${group} 你会等队友还是先移动？${clockHint}`;
  }

  function open() {
    $("#practice").innerHTML = `<div class="split"><h1>决策练习</h1>
      <div class="segments"><button data-team="T">T 方</button><button data-team="CT">CT 方</button></div></div>
      <p>只看己方存活选手与公开人数，先写下你的判断，再回看最多 3 秒的实际行动。无报点和声音信息。</p>
      <div class="practiceGrid">
       <section class="panel"><div class="toolbar"><b>Mirage · 单帧练习</b><span class="tag">敌方位置已隐藏</span></div>
       <canvas id="decisionMap" aria-label="仅己方存活选手的局势快照"></canvas></section>
       <section class="panel" id="question"></section>
      </div>`;
    $("#practice").onclick = handle;
    $$("#practice [data-team]").forEach(
      (el) =>
        (el.onclick = () => {
          side = el.dataset.team;
          pick();
        }),
    );
    pick();
  }
  function pick() {
    const pool = scenarios();
    if (!pool.length) {
      board = null;
      $("#question").textContent = "这张图没有符合条件的残局。";
      return;
    }
    const others = pool.filter((x) => x.s.t !== last);
    const draw = others.length ? others : pool;
    sample = draw[Math.floor(Math.random() * draw.length)];
    last = sample.s.t;
    board = snapshot(sample.r, sample.s, side);
    player = board.mine[0];
    show();
  }
  function show() {
    const { r, s } = sample,
      foe = side === "T" ? "CT" : "T",
      f = board.frames[0];
    active("#practice [data-team]", (b) => b.dataset.team === side);
    const prompt = s.post
      ? `已下包 · ${time(s.t, r)}`
      : `未下包 · 剩余 ${time(s.t, r)}`;
    $("#question").innerHTML = `<div class="eyebrow">当前局面 · ${side} 方</div>
      <h2>${s[side]} v ${s[foe]}　${prompt}</h2>
      ${board.mine
        .map(
          (
            i,
          ) => `<button class="friendly ${side} ${i === player ? "selected" : ""}" data-friendly="${i}">
        <span class="num">${(i % 5) + 1}</span><span><b>${esc(board.players[i].name)} · ${D.zones[f[i + 1][10]]}</b>
        <small>${f[i + 1][4]} HP · ${esc(shortGun(f[i + 1]))} · ${utils(f[i + 1][11]) || "无道具"} ${f[i + 1][9] ? "· 持包" : ""} ${f[i + 1][13] ? "· KIT" : ""}</small></span></button>`,
        )
        .join("")}
      <div id="decisionPrompt"><h3>如果你是 ${esc(board.players[player].name)}，接下来怎么选？</h3>
      <p>${question(s[side], s.post, side)}</p>
      <textarea id="thought" rows="3" maxlength="300" placeholder="可选 · 写下选择和理由，仅本题可见"></textarea>
      <button class="primary" data-practice="answer">揭晓实际行动</button></div>
      <button class="border nextScenario" data-practice="new">换一个局面</button>`;
    redraw();
  }
  function answer() {
    const { r, s } = sample;
    const end = Math.min(s.t + 3 * hz, r.b);
    const then = stateAt(end, r),
      start = board.frames[0][player + 1],
      finish = then[player + 1];
    const own = esc(r.players[player].name);
    const frames = r.frames.filter((f) => f[0] >= s.t && f[0] <= end && f[player + 1][4]);
    const lastAlive = frames.at(-1)[player + 1];
    const distance = Math.round(Math.hypot(lastAlive[0] - start[0], lastAlive[1] - start[1]));
    const route = [];
    for (const f of frames) {
      const z = f[player + 1][10];
      if (z && route.at(-1) !== D.zones[z]) route.push(D.zones[z]);
    }
    const details = r.grenades
      .filter((g) => g.i === player && g.t > s.t && g.t <= end)
      .map((g) => [g.t, "投掷" + types[g.kind]]);
    for (const e of r.events) {
      if (e.t <= s.t || e.t > end) continue;
      if (e.k === "kill" && e.v === player) details.push([e.t, "出局"]);
      else if (e.k === "kill" && e.i === player) details.push([e.t, "完成击杀"]);
      else if (e.i === player && ["pickup", "drop", "finish_plant", "defuse"].includes(e.k))
        details.push([e.t, { pickup: "拾包", drop: "掉包", finish_plant: "下包", defuse: "拆包" }[e.k]]);
    }
    const written = $("#thought").value.trim();
    $("#decisionPrompt").innerHTML = `<h3>R${pad(r.n)} · ${own} 的实际行动</h3>
    ${written ? `<p>你的判断　${esc(written)}</p>` : ""}
    <div class="cue"><b>回看 ${((then[0] - s.t) / hz).toFixed(2)} 秒 · ${start[4]} → ${finish[4]} HP</b>
    <p>${route.join(" → ") || "位置未标注"}${end === r.b ? " · 已到判胜时刻" : ""}</p>
    <p>${frames.length > 1 ? `本段存活期间首末帧的水平位移为 ${distance} 个游戏单位。` : "仅有一帧存活记录，无法判断移动选择。"}</p>
    ${details
      .sort((a, b) => a[0] - b[0])
      .map(([t, label]) => `<p>+${((t - s.t) / hz).toFixed(2)} 秒　${label}</p>`)
      .join("")}</div>
    <p>当时的报点未知。请区分你能看到的线索和事后才知道的结果。实录只是一种选择。</p>
    <button class="primary" data-practice="review">从此刻打开全局复盘 →</button>`;
  }
  function handle(e) {
    const button = e.target.closest("button");
    if (!button || !board) return;
    const { friendly, practice } = button.dataset;
    if (friendly !== undefined) {
      player = +friendly;
      show();
    } else if (practice === "new") pick();
    else if (practice === "answer") answer();
    else if (practice === "review") {
      reveal(sample.r.n, sample.s.t);
      watchPosition(player);
    }
  }
  window.addEventListener("resize", () => {
    if (page === "practice") redraw();
  });
  return { open, redraw, snapshot };
})();
