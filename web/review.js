"use strict";

// Authored prompts are marked separately from evidence derived from this match.
const cues = {
  A2阳台: "对照 A1组的到位时间，看看二楼出入口与坡口何时能同时接上。",
  B二楼: "重点看第一人出二楼和后面队友到达的间隔。把最后一颗闪的生效时间与首人进点时间放在一起看。",
  电视房: "从这里可以继续走后巷，也能回侧道。先核对谁带包，再看分路发生在哪一秒。",
  侧道: "看匪口和电视房两组如何分开，以及有没有人留下道具或回收包。",
  小黑屋: "这里的高低差容易让平面路线重叠。暂停比较 Z 坐标和俯仰角，区分上下层。",
  B后巷: "先看队友在后巷集结的顺序，再对照下水道和 B 二楼的分流时间。",
  丛林: "把拱门、VIP和 A 点三处的换位时间对齐，留意哪一侧先发生变化。",
  警家: "观察 A 点与超市的轮转顺序，结合包状态区分开局分线和回防。",
  A1: "对比 A 二楼与拱门的到位时间，分清坡口等待与正式进点的时间差。",
  匪家: "核对开局配置和 C4 归属。购买人、拾取人和最终携带人可能不同。",
  匪口: "对照VIP烟的生效时间和首人进入中路的时间，看看谁回收、谁继续留在中路。",
  B小: "对比 B 二楼与 B 小两组的进点时间。离开中路后，确认带包人跟着哪一组。",
  中路: "观察队伍在拱门、B 小、下水道三条路线间如何分流。投掷和到位先后比路线数量更有信息。",
  A点: "区分下包前后的职责变化，比较坡口、二楼和拱门的到位次序。",
  VIP: "看中路选手靠近前后，VIP方向的烟和选手离开VIP的时间关系。",
  白车: "将白车附近的道具生效与 B 二楼移动放在同一条时间轴上，留意高低差。",
  B点: "先确认谁带包、何时下包，再比较 B 小、二楼与超市三处的人员变化。",
  A二楼: "把停留时间与 A1进点时间对齐，检查两个入口的行动有没有错开。",
  A1外: "区分在 A1外投掷和真正从 A1进点。看看投掷后有几个人继续向前。",
  跳台: "关注 Z 坐标与俯仰变化。对照拱门与 A 点队友的站位，避免把不同高度看成同一路线。",
  拱门: "对照 A1和中路组到达的时刻，检查拱门组进入 A 点前有没有脱节。",
  下水道: "观察出口选择和折返时机。回撤可以从轨迹核实，动机需要其他证据。",
  超市: "比较进入超市与 B 点下包的时间。看道具先到还是队友先到。",
  警亭: "从警家到警亭要多久？对照 A1 和丛林队员的换位，核对到位次序。",
  A2楼下: "对照 A 二楼上下两层的 Z 坐标与停留时间。平面轨迹重合时，先核实楼层。",
  VIP下: "区分 VIP 里的队员和窗下的队员，观察下水道与中路的汇合时间。",
  拱门口: "比较拱门到 A 点与丛林到 A 点两条路线的到达时间。",
  B小双拱: "观察 B 小与 B 点两组何时在双拱附近会合，注意下层的下水道。",
  B沙发: "对照 B 点和超市队友的进出时间，观察包点两侧人数如何变化。",
  沙袋: "比较先到匪口与晚到沙袋的队员，核对中路停留时长和后续分路。",
  匪跳: "对照 A1 出口与 A 二楼的行动时间，注意匪跳和跳台分处两侧。",
  未标区: "该位置没有匹配到区域。查看坐标与前后路段，避免直接套用邻近区域的分工。",
};
const ctCues = {
  A2阳台: "对照 A 点队友的路线，看看二楼前移后，谁仍留在 A 点附近。",
  B二楼: "对照 B 小和 B 点两名队友的位置，区分短暂前移和持续停留。",
  电视房: "观察离开 B 二楼后与最近队友的距离变化，结合本回合时间看这次绕行持续了多久。",
  侧道: "对照中路队友何时靠近，看看这段远离包点的移动和其他人的换位是否同步。",
  B后巷: "对照 B 点队友动向，看看从二楼到后巷这一段用了多久，之后是否折返。",
  A1: "回看从 A 点进入坡口的时刻，再看 A 二楼一侧的队友有没有同时换位。",
  匪家: "对照队友和包点的距离，看看这段绕路何时开始、何时回到包点附近。",
  匪口: "比较中路、VIP和 B 小队友的位置，看离开中路前还有谁在附近。",
  B小: "对比VIP与 B 点人员的移动时间，区分靠近中路与返回 B 点的两段路线。",
  中路: "留意何时离开VIP、拱门或 B 小。把首次进入中路和队友换位的时间对齐。",
  A点: "对照警家、丛林和跳台的到达顺序，分清留在 A 点的队员和后续回来的队员。",
  B点: "看 B 小和超市的队友分别在什么时候到位。把 B 点人数变化与道具时间对齐。",
  A二楼: "看二楼停留和跳台、丛林队友的移动是否重合，分清前移、停留和回撤。",
  A1外: "把离开坡口与 A 点队友的换位时间对齐。看看这段前移多长时间后才折返。",
  拱门: "队员从中路回到 A 点或从 A 点转向中路？用前后两段路线验证方向。",
};
function reviewCue(zone, side, brief) {
  if (brief) return "该区域仅短暂经过，先核对前后位置，避免把边界切换当作停留。";
  return (side === "CT" && ctCues[zone]) || cues[zone] || cues["未标区"];
}
function slots(p) {
  return `主 ${p[14] ? gear(p[14]) : "—"} · 副 ${p[15] ? gear(p[15]) : "—"}`;
}
function shortGun(p) {
  return p[14] ? gear(p[14]) : p[15] ? `副 ${gear(p[15])}` : "空槽";
}
function allocation() {
  const f = stateAt(tick);
  function team(offset) {
    const opening = round.frames[0].slice(offset + 1, offset + 6);
    const totals = [...opening[0][11]].map((_, k) =>
      opening.reduce((sum, p) => sum + Number(p[11][k]), 0),
    );
    const counts = new Map();
    for (const state of opening) {
      const key = shortGun(state);
      counts.set(key, 1 + (counts.get(key) || 0));
    }
    const config = Array.from(counts, ([k, v]) => esc(k) + " × " + v).join(" · ");
    const util = totals
      .map((n, i) => (n ? ["烟", "闪", "火", "雷", "诱饵"][i] + n : ""))
      .filter(Boolean)
      .join(" ");
    return `<section class="allocation ${offset ? "CT" : "T"}">
       <h3>${esc(round.players[offset].team)}　${offset ? "CT" : "T"}</h3>
       <p>${config}<br>${util || "开局未携带道具"}</p>
       <div class="allocRow headings"><span>选手</span><span>开局主枪 / 副枪</span><span>甲 / 道具</span><span>当前手持</span></div>
       ${opening
         .map((a, k) => {
           const i = offset + k,
             p = round.players[i],
             now = f[i + 1];
           return `<button class="allocRow" data-inspect="${i}">
         <span><b>${k + 1} ${esc(p.name)}</b><small>${esc(p.task?.[0] || p.side)} ${a[9] ? "· C4" : ""}</small></span>
         <span><b>${esc(a[14] ? gear(a[14]) : "无主枪")}</b><small>${esc(gear(a[15]))}</small></span>
         <span>${a[5]}甲${p.helmet ? "盔" : ""}<small>${utils(a[11]) || "无道具"}</small></span>
         <span>${now[4] ? esc(gear(now[6])) : "已出局"}<small>${p.changes.length ? "槽位变化 " + p.changes.length + " 次" : "查看站位 ›"}</small></span>
        </button>`;
         })
         .join("")}</section>`;
  }
  modal(
    `<h2>R${pad(round.n)} · 开局分配</h2><p>按冻结结束时的实际持有统计。右列跟随回放时间 ${time(tick)}，点击队员查看位置与装备变化。</p>${team(0)}${team(5)}`,
  );
}

function equipmentInfo(i) {
  const p = round.players[i],
    f = round.frames[0][i + 1];
  const purchases = round.items.filter((e) => e.i === i && e.t <= round.a && e.k === "purchase");
  const history = round.items.filter(
    (e) =>
      e.i === i &&
      e.t <= round.a &&
      ["drop", "pickup"].includes(e.k) &&
      !items[e.item] &&
      e.item &&
      !e.item.startsWith("knife"),
  );
  const changes = p.changes
    .map((t) => jump(t, `${stamp(t)} ${esc(slots(stateAt(t)[i + 1]))}`))
    .join(" ");
  return `<div class="equipment">
     <b>${esc(slots(f))}</b><div>${f[5]}甲${p.helmet ? " · 头盔" : ""} · ${utils(f[11]) || "无道具"}${f[9] ? " · C4" : ""}${f[13] ? " · KIT" : ""}</div>
     <p>冻结期购买记录 · ${purchases.map((e) => esc(gear(e.item))).join(" / ") || "无记录"}${history.length ? "<br>其他变动 · " + history.map((e) => (e.k === "drop" ? "丢出 " : "拾起 ") + esc(gear(e.item))).join("，") : ""}</p>
     ${changes ? `局中主副槽变化${changes}` : ""}</div>`;
}

function visitAt(p, t) {
  return p.visits.find((v) => v.t <= t && v.end >= t);
}
// Post-round interpretation. Do not call from Practice, which sees just one friendly snapshot.
function inspectTiming(i, v) {
  if (!v.zone || v.end - v.t < hz / 2) return "";
  const p = round.players[i];
  const area = D.zones[v.zone];
  const site = {
    A1: "A点",
    A二楼: "A点",
    A2阳台: "A点",
    匪跳: "A点",
    拱门口: "A点",
    B小双拱: "B点",
    拱门: "A点",
    B二楼: "B点",
    白车: "B点",
    B小: "B点",
  }[area];
  const name = (k) => esc(round.players[k].name);
  const event = (k, t, str) => jump(t, `${name(k)} ${stamp(t)} ${str}`, `data-peer="${k}"`);
  const span = (a, b) => (Math.abs(a - b) / hz).toFixed(2);
  const group = round.players.map((q, j) => [q, j]).filter(([q]) => q.side === p.side);
  if (site && p.side === "T") {
    const arrivals = group
      .flatMap(([q, j]) =>
        q.visits.filter((x) => D.zones[x.zone] === site && x.end - x.t >= hz / 2).map((x) => [j, x.t]),
      )
      .sort((a, b) => a[1] - b[1]);
    const lead = arrivals[0];
    if (lead && lead[1] >= v.t && lead[1] <= v.end + hz * 2) {
      const flash = round.grenades
        .filter(
          (g) =>
            g.i >= 0 &&
            g.i < 5 &&
            g.i !== lead[0] &&
            g.kind === "flashbang" &&
            g.method === "event" &&
            D.zones[g.zone] === site &&
            Math.abs(g.hit - lead[1]) <= hz * 3,
        )
        .sort((a, b) => Math.abs(a.hit - lead[1]) - Math.abs(b.hit - lead[1]))[0];
      if (flash) {
        const interval = span(flash.hit, lead[1]);
        return `<div class="timing"><b>进点和闪光 · 实录对照</b><p>${name(lead[0])} 最先在 ${site} 连续出现至少半秒。离入区最近的同区队友闪光与入区${flash.hit === lead[1] ? "同一帧" : "相差 " + interval + " 秒"}。${+interval <= 0.125 ? "两者在一次常规采样间隔内，不判断先后。" : ""}</p>${event(lead[0], lead[1], "入区")} ${event(flash.i, flash.hit, "闪生效")}</div>`;
      }
    }
  }
  const bomb = round.events.find((e) => e.i === i && e.t >= v.t && e.t <= v.end && e.k === "pickup");
  if (bomb) {
    const drop = round.events.filter((e) => e.k === "drop" && e.i >= 0 && e.t <= bomb.t).at(-1);
    if (drop)
      return `<div class="timing"><b>C4 流转 · 实录对照</b><p>上一次掉包到本次拾包相隔 ${span(bomb.t, drop.t)} 秒。是否事先约定交接未知。</p>${event(drop.i, drop.t, "掉包")} ${event(i, bomb.t, "拾包")}</div>`;
  }
  const throws = round.grenades.filter((g) => g.i === i && g.t >= v.t && g.t <= v.end);
  if (throws.length) {
    const first = throws[0];
    const adjacent = round.grenades
      .filter(
        (g) => g.i !== i && round.players[g.i]?.side === p.side && Math.abs(g.t - first.t) <= hz * 3,
      )
      .sort((a, b) => Math.abs(a.t - first.t) - Math.abs(b.t - first.t))[0];
    if (adjacent)
      return `<div class="timing"><b>投掷间隔 · 实录对照</b><p>本段首颗道具与 ${name(adjacent.i)} 的投掷相隔 ${span(adjacent.t, first.t)} 秒。对照两人的位置和末端，检查是否在配合同一方向。</p>${event(i, first.t, types[first.kind])} ${event(adjacent.i, adjacent.t, types[adjacent.kind])}</div>`;
  }
  const near = v.peers?.slice().sort((a, b) => Math.abs(a[1] - v.t) - Math.abs(b[1] - v.t))[0];
  if (near) {
    const [k, t] = near;
    return `<div class="timing"><b>到位时间 · 实录对照</b><p>${name(i)} 与 ${name(k)} ${t === v.t ? "在同一采样帧进入" : "相隔 " + span(t, v.t) + " 秒进入"}${area}。同区不代表互相可见。</p>${event(i, v.t, "")} ${event(k, t, "")}</div>`;
  }
  const first = stateAt(v.t)[i + 1],
    last = stateAt(v.end)[i + 1];
  const dist = Math.round(Math.hypot(last[0] - first[0], last[1] - first[1]));
  return `<div class="timing"><b>本段位移 · 实录对照</b><p>连续记录 ${span(v.t, v.end)} 秒，水平起终点相差 ${dist} 游戏单位。回看途中有没有折返。</p>${event(i, v.t, "到达")} ${event(i, v.end, "末帧")}</div>`;
}
function watchPosition(i) {
  if (i < 0) {
    const states = stateAt(tick);
    const options = round.players
      .map((_, j) => j)
      .filter((j) => opt.side === "all" || round.players[j].side === opt.side);
    i =
      options.find((j) => states[j + 1][9] && states[j + 1][4]) ??
      options.find((j) => states[j + 1][4]) ??
      options[0];
  }
  focusPlayer(i, opt.solo);
  showTab("guide", i);
}
function drawGuide(f) {
  const i = opt.focus;
  if (i < 0) {
    $("#detail").innerHTML =
      '<p class="note">点选任意一名 T 或 CT 选手，查看当前区域、携带配置与动作证据。</p>';
    return;
  }
  const p = round.players[i],
    s = f[i + 1],
    v = visitAt(p, f[0]);
  const id = `${i}-${v?.t ?? "out"}`;
  if ($("#guide")?.dataset.key !== id) {
    $("#detail").innerHTML = `<div id="guide" class="${p.side}" data-key="${id}">
    <div class="split"><select id="pick" aria-label="切换复盘选手">${round.players.map((q, j) => `<option value="${j}" ${j === i ? "selected" : ""}>${q.side} ${(j % 5) + 1} · ${esc(q.name)}</option>`).join("")}</select>
    <button class="chip" data-action="allocation">全队配置 ↗</button></div>
    <div id="nowGear"></div>
    ${v ? visitPanel(i, p, v) : `<p>该选手已出局。${p.visits.length ? jump(p.visits.at(-1).end, "回到最后存活帧") : ""}</p>`}
    <button class="primary" data-compare="${i}">比较同位置的开局 →</button>
    <details class="fold"><summary>开局实配与变动</summary><div class="foldBody">${equipmentInfo(i)}</div></details>
    <details class="fold"><summary>路线回看</summary><div class="foldBody paths">${p.route.map(([t, z]) => jump(t, `${stamp(t)} ${D.zones[z]}`)).join(" ") || "无稳定区域记录"}</div></details>
    </div>`;
    $("#pick").onchange = (e) => watchPosition(+e.target.value);
    $("#detail").scrollTop = 0;
  }
  const hand = $("#nowGear");
  const key = [s[4] > 0, s[6], s[11], s[14], s[15], s[18]].join("|");
  if (hand.dataset.items !== key) {
    hand.dataset.items = key;
    hand.innerHTML = s[4]
      ? `<div class="split"><strong>手持 · ${esc(heldName(s[6]))}</strong><div class="kitList">${itemBadge(s[11])}</div></div>
      <div>${esc(slots(s))}</div>${s[10] !== s[18] ? `<small>近似报点 · 原区域为${D.zones[s[18]]}</small>` : ""}`
      : "已出局";
  }
}
function visitPanel(i, p, v) {
  const zone = D.zones[v.zone],
    arr = p.visits;
  const after = arr
    .slice(arr.indexOf(v) + 1)
    .find((x) => x.zone && x.zone !== v.zone && x.end - x.t >= hz / 2);
  const brief = v.end - v.t < hz / 2;
  const peers = (v.peers || []).map(([k, t]) =>
    jump(
      t,
      `${esc(round.players[k].name)} ${t === v.t ? "同时" : (t < v.t ? "早" : "晚") + (Math.abs(t - v.t) / hz).toFixed(2) + "s"}`,
      `data-peer="${k}"`,
    ),
  );
  const inSpan = (e) => e.i === i && e.t >= v.t && e.t <= v.end;
  const actions = round.grenades.filter(inSpan).map((g) => ({
    t: g.t,
    str: `${types[g.kind]} → ${g.method === "cut" ? "截断" : D.zones[g.zone]}`,
    type: "throw",
  }));
  const key = { pickup: "拾包", drop: "掉包", finish_plant: "下包", defuse: "拆包" };
  for (const e of round.events.filter(inSpan)) {
    if (key[e.k]) actions.push({ t: e.t, str: key[e.k] });
  }
  const acts = actions
    .sort((a, b) => a.t - b.t)
    .map((a) => jump(a.t, `${stamp(a.t)} ${a.str}`, a.type ? 'data-throw="true"' : ""));
  const nearest = v.neighbors || [];
  const look = v.look;
  const gaze = look
    ? `<div class="evidence"><b>朝向稳定 ${((look[1] - look[0]) / hz).toFixed(2)} 秒</b>
      <div>${jump(look[0], stamp(look[0]) + " 起点", 'data-look="true"')} ${jump(look[1], stamp(look[1]) + " 末帧", 'data-look="true"')} <button class="chip" data-loop="${look.join(",")}">循环 ↻</button></div>
      <p>可作为预瞄复看片段。射线只反映游戏视角，无法确认目标或注意力。</p></div>`
    : '<p class="note">这段未找到持续 0.75 秒的稳定持枪朝向。筛选已跳过记录的致盲时段。</p>';
  return `<div class="placeHead"><b>${zone}${v.zone && D.callouts[v.zone - 1] ? `<small> / ${D.callouts[v.zone - 1][1]}</small>` : ""}</b><span>${stamp(v.t)}–${stamp(v.end)}</span></div>
     <div class="cue"><b>${p.side} 方复盘要点 · 训练提示</b><p>${reviewCue(zone, p.side, brief)}</p></div>
     ${inspectTiming(i, v)}
     ${gaze}
     <details class="fold"><summary>到位、队友与切换记录</summary><div class="foldBody">
     ${round.windows
       .filter((w) => w.i === i && w.t >= v.t && w.t <= v.end)
       .map((w) =>
         jump(
           w.from,
           `${stamp(w.from)} ${w.type === "kill" ? "击杀" : "投掷"}前 · ${esc(heldName(stateAt(w.from)[i + 1][6]))}`,
         ),
       )
       .join(" ")}
     <div>${jump(v.t, "到达 " + stamp(v.t))} ${after ? jump(after.t, `后续 ${D.zones[after.zone]} ${stamp(after.t)}`) : ""}</div>
     ${peers.length ? `<p>同区队友 · 相对到达时间</p>${peers.join(" ")}` : ""}
     ${acts.length ? `<p>投掷与包事件</p>${acts.join(" ")}` : ""}
     </div></details>
     <details class="fold"><summary>本场相近局面 · ${nearest.length} 条</summary><div class="foldBody">
     <p>${nearest.length ? "按进入时的状态匹配。下方是各自 3 秒后的实录，未用结果排序。" : "没有相同阵营、区域及下包阶段的其他回合。"}</p>
     ${nearest
       .map(([n, j, t]) => {
         const r = rounds.find((x) => x.n === n),
           future = t + 3 * hz;
         const st = stateAt(Math.min(future, r.b), r)[j + 1];
         const continuation = future > r.b ? "回合已结束" : !st[4] ? "已出局" : D.zones[st[10]];
         return `<button class="neighbor split" data-neighbor="${n}" data-index="${j}" data-tick="${t}"><span>R${pad(n)} · ${esc(r.players[j].name)}</span><span>${continuation} ↗</span></button>`;
       })
       .join("")}
     <p>区域相同不代表互相可见。此处仅检索本场，不能据此推荐最优选择。</p></div></details>`;
}
