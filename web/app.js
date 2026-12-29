"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
if (!window.MATCH || window.MATCH.schema !== 3) {
  $("body").textContent = "尚未生成本地数据。请在项目根目录运行 python -m lab.build 文件路径.dem。";
  throw Error("Missing match.js");
}
const series = window.SERIES.filter(
  (m, i, all) => m?.schema === 3 && m.hz === 64 && all.findIndex((x) => x?.sha === m.sha) === i,
);
let D = window.MATCH,
  rounds = D.rounds,
  hz = D.hz;
const icons = {
  branch: "M4 19H7Q12 19 12 14V10Q12 5 17 5H21M17 1L21 5L17 9M12 13Q12 19 17 19H21M17 15L21 19L17 23",
  study: "M2 9l10-5 10 5-10 5z M6 12v5q6 5 12 0v-5M22 9v8",
  view: "M3 4h18v16H3z M10 8l6 4-6 4z",
  stack: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5",
  search: "M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6",
  db: "M3 6c0-5 18-5 18 0S3 11 3 6v12c0 5 18 5 18 0V6 M3 12c0 5 18 5 18 0",
  print: "M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6z",
  map: "M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17",
  fit: "M3 9V3h6m6 0h6v6m0 6v6h-6M3 15v6h6",
  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  home: "M5 5v14 M19 5 9 12l10 7z",
  prev: "M15 5 8 12l7 7",
  next: "M9 5l7 7-7 7",
  play: "M7 4v16l12-8z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
};
function icon(k) {
  return `<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="${["play", "pause"].includes(k) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[k]}"/></svg>`;
}
$$("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const pad = (x) => String(x).padStart(2, "0");
const stamp = (t, r = round) => MatchClock.at(t, r, true);
const time = (t, r = round) => MatchClock.at(t, r);
const fmt = (x) => Number(x).toLocaleString("en-US");
const types = { smoke: "烟", flashbang: "闪", molotov: "火", he: "雷", decoy: "诱饵" };
const items = {
  smokegrenade: "烟",
  flashbang: "闪",
  molotov: "火",
  incgrenade: "火",
  hegrenade: "雷",
  decoy: "诱饵",
  c4: "C4",
};
const reasons = {
  ct_win: "T 全灭",
  target_saved: "时间耗尽",
  terrorists_win: "CT 全灭",
  bomb_defused: "成功拆包",
  target_bombed: "C4 爆炸",
};

function utils(s) {
  return [...s]
    .map((n, i) => (+n ? ["烟", "闪", "火", "雷", "诱"][i] + (n > 1 ? n : "") : ""))
    .filter(Boolean)
    .join(" ");
}
function gear(s) {
  const labels = {
    m4a1: "M4A4",
    m4a1_silencer: "M4A1-S",
    ak47: "AK-47",
    galilar: "Galil AR",
    deagle: "Deagle",
    usp_silencer: "USP-S",
    ssg08: "SSG 08",
    mac10: "MAC-10",
    fiveseven: "Five-SeveN",
    revolver: "R8",
    tec9: "Tec-9",
    elite: "双枪",
    incgrenade: "火",
    incendiary: "火",
  };
  if (labels[s]) return labels[s];
  return (s || "—")
    .replace("knife_m9_bayonet", "knife")
    .replace(/knife.*/, "knife")
    .replace("usp_silencer", "USP-S")
    .replace("m4a1_silencer", "M4A1-S")
    .replace("ak47", "AK-47")
    .replace("smokegrenade", "烟")
    .replace("flashbang", "闪")
    .replace("hegrenade", "雷")
    .replace(/molotov|incgrenade/, "火")
    .toUpperCase();
}
function loadout(r, i) {
  const p = r.players[i],
    a = r.frames[0][i + 1];
  return (
    [slots(a), a[5] ? a[5] + "甲" + (p.helmet ? "盔" : "") : "", utils(a[11]), a[9] ? "C4" : ""]
      .filter(Boolean)
      .join(" · ") || "—"
  );
}
const tName = (r) => r.players[0].team,
  ctName = (r) => r.players[5].team;
const winner = (r) => (r.win === "T" ? tName(r) : ctName(r));
let first = tName(rounds[0]),
  second = ctName(rounds[0]);
const score = (team) => rounds.filter((r) => winner(r) === team).length;
const base = { hover: -1, declutter: true, focus: -1, solo: false, side: "all", zoom: 1, dx: 0, dy: 0 };
const opt = {
  ...base,
  utility: true,
  route: true,
  name: true,
  held: true,
  callouts: false,
  kill: true,
  ray: D.geometry ? "mesh" : "direction",
};
$("#ray").value = opt.ray;
$("#ray option[value=mesh]").disabled = !D.geometry;
$("#ray").onchange = (e) => {
  opt.ray = e.target.value;
  previous = -1;
  render();
};
let round,
  tick = 0,
  tab = "phase",
  phaseSide = "T",
  phaseList = [],
  activePhaseKey = "",
  playing = false,
  playedAt = 0,
  markers = [],
  previous = -1,
  group = "关键",
  page = "review",
  raf = 0;
const canvas = $("#map");
let clip = null;
function clearClip() {
  clip = null;
  $("#clip").hidden = true;
  $("#loopRange").hidden = true;
}
function repeatView(a, b) {
  go(a);
  opt.ray = opt.ray === "off" ? (D.geometry ? "mesh" : "direction") : opt.ray;
  $("#ray").value = opt.ray;
  clip = { a, b };
  const badge = $("#clip");
  badge.hidden = false;
  badge.textContent = `循环 ${stamp(a)}–${stamp(b)}　×`;
  const range = $("#loopRange");
  range.hidden = false;
  range.style.left = (100 * (a - round.a)) / (round.b - round.a) + "%";
  range.style.width = (100 * (b - a)) / (round.b - round.a) + "%";
  start();
}
const stateAt = (t, r = round) => r.frames[Radar.index(r.frames, t)];
const active = (sel, fn) => $$(sel).forEach((b) => b.classList.toggle("on", fn(b)));
const jump = (t, str, extra = "") =>
  `<button class="jump" data-at="${t}" ${extra} title="tick ${t}">${str}</button>`;
function choose(n, t, detail = "phase") {
  pause();
  clearClip();
  round = rounds.find((r) => r.n === n);
  round.windows ??= actionWindows(round);
  Object.assign(opt, base);
  tab = detail;
  phaseSide = "T";
  activePhaseKey = "";
  group = "关键";
  previous = -1;
  tick = t ?? round.focus;
  $("#rounds").innerHTML = rounds
    .map(
      (r) =>
        `<button class="${r.win} ${r === round ? "on" : ""}" data-round="${r.n}" title="R${r.n} · ${esc(winner(r))} 胜 · ${r.win}">${r.n}</button>`,
    )
    .join("");
  $("#roster").innerHTML = ["T", "CT"]
    .map(
      (side, s) =>
        `<div class="team ${side}"><div class="teamTitle"><strong>${side}</strong><b>${esc(s ? ctName(round) : tName(round))}</b><small title="冻结结束装备总值 · ${esc(round.eco[side]?.[1])}">${economy[round.buy[side]]} · $${fmt(round.eco[side]?.[0] || 0)}</small></div>` +
        round.players
          .slice(s * 5, s * 5 + 5)
          .map(
            (p, k) =>
              `<button class="person" data-p="${s * 5 + k}"><span class="num">${k + 1}</span><div class="grow"><div class="nameLine"><strong>${esc(p.name)}</strong><em></em><span class="flashTime" title="致盲记录剩余时间"></span><b></b></div><div class="bar"><div></div></div><div class="inventory"></div></div></button>`,
          )
          .join("") +
        "</div>",
    )
    .join("");
  $("#overview").innerHTML =
    `<div class="eyebrow split">R${pad(n)} · ${esc(tName(round))} / T <span class="tag">${economy[round.buy.T]} · ${round.curated ? "训练模板" : "实录"}</span></div><h2>${round.title}</h2>`;
  $("#seek").min = round.a;
  $("#seek").max = round.b;
  $("#end").textContent = "";
  $("#ruler").innerHTML = Array.from(
    { length: 11 },
    (_, i) => `<span style="left:${i * 10}%">${time(round.a + ((round.b - round.a) * i) / 10)}</span>`,
  ).join("");
  showTab(tab);
  marks();
  sync();
  render();
}
function sync() {
  active("[data-side]", (b) => b.dataset.side === opt.side);
  active("[data-layer]", (b) => opt[b.dataset.layer]);
  $("#follow").classList.toggle("on", opt.solo);
  $("#follow").disabled = opt.focus === -1;
  active(".person", (b) => +b.dataset.p === opt.focus);
  $("#map").style.cursor = opt.zoom > 1 ? "grab" : "pointer";
}
function showTab(to, i = -1) {
  tab = to;
  active("[data-tab]", (b) => b.dataset.tab === to);
  const detail = $("#detail");
  detail.scrollTop = 0;
  if (to === "guide") {
    detail.replaceChildren();
    drawGuide(stateAt(tick));
  } else if (to === "phase") {
    const g = round.burst;
    activePhaseKey = "";
    if (round.curated && phaseSide === "T") {
      phaseList = round.phases.map(([t, name, desc]) => ({
        t,
        label: name,
        fact: MatchClock.archiveNote(desc),
        curated: true,
      }));
    } else {
      round._autoPhases ??= {};
      phaseList = round._autoPhases[phaseSide] ??= Tactics.roundPhases(D, round, phaseSide);
    }
    detail.innerHTML =
      `<div class="phaseHead"><span class="phaseTag">${round.curated && phaseSide === "T" ? "训练模板阶段" : "自动战术阶段"}</span><div class="phaseSides" role="group" aria-label="阶段视角"><button type="button" data-phase-side="T" aria-pressed="${phaseSide === "T"}">T 攻</button><button type="button" data-phase-side="CT" aria-pressed="${phaseSide === "CT"}">CT 防</button></div></div>` +
      '<div class="phaseList">' +
      phaseList
        .map(
          (ph, idx) =>
            `<button data-at="${ph.t}" data-phase-idx="${idx}" class="phase"><time>${time(ph.t)}</time><div><b>${esc(ph.label)}</b><p>${ph.curated ? ph.fact : esc(ph.fact)}</p></div></button>`,
        )
        .join("") +
      '</div><div id="phaseContext"></div><button data-compare="-1" class="primary">查看位置默认 →</button>' +
      `<details class="fold"><summary>配置、结果与配合证据</summary><div class="foldBody"><p>${round.desc}</p><p>${esc(winner(round))} 胜 · ${esc(reasons[round.reason] || round.reason)}</p>${configPanel(round)}` +
      (g
        ? `<div class="note">${round.plant ? "下包前" : "本回合"}最密集的 5 秒窗口</div>${jump(g.t, `${g.people} 人 · ${g.count} 颗 / ${((g.end - g.t) / hz).toFixed(2)} 秒 ↗`)}`
        : "") +
      (round.links.length
        ? '<div class="note">配合线索 · 记录的致盲时长内出现队友击杀。可能有多颗闪重叠，不能据此归因。</div>' +
          round.links
            .map(
              (k) =>
                '<div class="linkEvidence">' +
                k.blinds
                  .map((e) => jump(e.t, stamp(e.t) + " " + esc(round.players[e.i].name) + " 闪"))
                  .join(" ") +
                " → " +
                jump(
                  k.t,
                  stamp(k.t) +
                    " " +
                    esc(round.players[k.i].name) +
                    " 击杀 " +
                    esc(round.players[k.v].name),
                ) +
                "</div>",
            )
            .join("")
        : "") +
      `</div></details><button class="border" data-action="cards">${round.curated ? "分配五人任务" : "查看五人路线"} →</button>`;
  } else if (to === "cards") {
    detail.innerHTML =
      `<button class="border" data-action="allocation">对照全队开局装备 ↗</button>${configuration(round, "T")}` +
      '<p class="note">' +
      (round.curated
        ? "AI 依据本回合改编的练习建议，序号对应 T 方名单。"
        : "本回合展示实际路线与投掷，尚未编写练习分工。") +
      "</p>" +
      round.players
        .slice(0, 5)
        .map((p, k) => card(p, k))
        .join("") +
      '<button class="primary" data-action="print">分配队员与打印</button>';
    if (i >= 0 && i < 5) {
      const el = $('details[data-card="' + i + '"]');
      el.open = true;
      detail.scrollTop = el.offsetTop - detail.firstElementChild.offsetTop;
    }
  } else {
    detail.innerHTML =
      '<div class="filter">' +
      ["关键", "道具", "致盲", "伤害", "物品", "全部"]
        .map((x) => `<button class="chip ${group === x ? "on" : ""}" data-group="${x}">${x}</button>`)
        .join("") +
      "</div>" +
      (group === "致盲"
        ? '<p class="note">点选记录跳到中闪时刻。秒数为单次事件时长，连续中闪不累加，无法据此还原屏幕白度。</p>'
        : '<p class="note">点击跳到原始 tick。冻结期仅展示记录。</p>') +
      events()
        .filter((e) => group === "全部" || e.group === group)
        .map(
          (e) =>
            `<div class="eventRow"><button class="event ${e.css}" title="tick ${e.t}" ${e.t < round.a ? "disabled" : `data-at="${e.t}"`}><b>${stamp(e.t)}</b>${e.text}</button>${e.actor != null && e.actor >= 0 ? `<button class="chip pre" data-before="${e.t}" data-who="${e.actor}" title="回看事件前两秒">↶ 2s</button>` : ""}</div>`,
        )
        .join("");
  }
  highlight();
}
function card(p, i) {
  const ele = p.task,
    path = p.route.map(([t, z]) => jump(t, D.zones[z])).join(" ");
  const throws = round.grenades
    .filter((g) => g.i === i)
    .map((g) => {
      const f = stateAt(g.t)[i + 1];
      return jump(
        g.t,
        `${stamp(g.t)} ${D.zones[f[10]]} · ${types[g.kind]} → ${g.method === "cut" ? "已截断" : D.zones[g.zone]}`,
        'data-throw="true"',
      );
    });
  const changes = round.items.filter(
    (e) => e.t >= round.a && e.i === i && items[e.item] && ["drop", "pickup"].includes(e.k),
  );
  return `<details data-card="${i}" class="T"><summary><span class="num">${i + 1}</span><div><b>${esc(p.name)}</b>　${ele?.[0] || "路线"}<small class="cardKit">${esc(shortGun(round.frames[0][i + 1]))} · ${utils(round.frames[0][i + 1][11]) || "无道具"}</small></div></summary><div class="card">
    ${ele ? `<b>练习任务</b><div>${MatchClock.archiveNote(ele[1])}</div><p>备选 · ${MatchClock.archiveNote(ele[2])}</p>` : ""}
    <h4>开局实配 · $${fmt(p.value)}</h4>${equipmentInfo(i)}
    <button class="chip" data-inspect="${i}">查看当前位置要点 ↗</button>
    <h4>实录路线 · 点击定位</h4>${path || "缺少区域记录"}
    <h4>实录投掷 · 起点 → 末端</h4>${throws.join("<br>") || "无"}
    <h4>丢弃与拾取记录</h4>${changes.map((e) => jump(e.t, stamp(e.t) + " " + (e.k === "drop" ? "丢" : "拾") + items[e.item])).join(" ") || "无"}
    <p>拾取记录可能重复，不能单独证明交接。落点未匹配时显示轨迹末端。</p>
    <button class="border" data-only="${i}">隐藏其他队友</button></div></details>`;
}
function events() {
  const name = (i) => esc(round.players[i]?.name || "未匹配");
  const rows = round.events.map((e) => {
    const texts = {
      kill: `${name(e.i)} → ${name(e.v)} · ${esc(gear(e.w))} ${e.trade ? "补枪" : ""}`,
      drop: name(e.i) + " 掉包",
      pickup: name(e.i) + " 拾包",
      defuse: name(e.i) + " 拆包",
      finish_plant: name(e.i) + " 在 " + esc(e.site) + " 下包",
      damage: `${name(e.i)} → ${name(e.v)} · −${e.hp} HP`,
      blind: `${name(e.i)} → ${name(e.v)} · ${HUD.relation(e)} ${e.sec}s`,
    };
    return {
      t: e.t,
      text: texts[e.k] || esc(e.k),
      group: e.k === "blind" ? "致盲" : e.k === "damage" ? "伤害" : "关键",
      actor: e.k === "kill" || e.k === "blind" ? e.i : null,
      css:
        e.k === "blind"
          ? "blind"
          : e.k === "kill"
            ? "kill"
            : ["finish_plant", "defuse"].includes(e.k)
              ? "plant"
              : "",
    };
  });
  for (const g of round.grenades) {
    const title = name(g.i) + " · " + types[g.kind];
    rows.push({ t: g.t, actor: g.i, text: title + " → " + D.zones[g.zone], css: "util", group: "道具" });
    if (g.hit <= round.b)
      rows.push({
        t: g.hit,
        text:
          title +
          " · " +
          ({ last: "轨迹结束", cut: "回合截断", linked: "火区关联" }[g.method] || "生效") +
          " " +
          D.zones[g.zone] +
          (g.until ? " / 至 " + stamp(Math.min(round.b, g.until)) : ""),
        group: "道具",
        css: "",
      });
  }
  for (const e of round.items)
    rows.push({
      t: e.t,
      css: "",
      text:
        name(e.i) +
        " · " +
        ({ drop: "丢弃", pickup: "拾取", purchase: "购买" }[e.k] || esc(e.k)) +
        " " +
        esc(e.item) +
        (e.cost ? " $" + e.cost : ""),
      group: "物品",
    });
  return rows.sort((a, b) => a.t - b.t);
}
function marks() {
  const grouped = new Map();
  for (const e of events()) {
    const key = e.t + "/" + e.css;
    if (!grouped.has(key)) grouped.set(key, { ...e });
    else grouped.get(key).text += " · " + e.text;
  }
  $("#marks").innerHTML = [...grouped.values()]
    .filter((e) => e.css && (e.css === "plant" || (e.css === "kill" ? opt.kill : opt.utility)))
    .map(
      (e) =>
        `<button data-at="${e.t}" class="${e.css}" style="left:${((e.t - round.a) * 100) / (round.b - round.a)}%" title="${stamp(e.t)} · ${e.text}"></button>`,
    )
    .join("");
}
function paintPhaseContext(idx) {
  const box = $("#phaseContext");
  if (!box || !phaseList.length) return;
  const i = Math.max(0, Math.min(phaseList.length - 1, idx));
  const key = `${D.sha}/${round.n}/${phaseSide}/${i}`;
  if (key === activePhaseKey) return;
  activePhaseKey = key;
  const ph = phaseList[i];
  const ctx =
    ph.context ??
    Tactics.context(D, round, ph.t, {
      side: phaseSide,
      zones: ph.zones || [],
      actors: ph.actors || [],
      kind: ph.key || "stage",
    });
  box.innerHTML = Tactics.renderContext(ctx, D, round, {
    title: `${ph.label} · 前序核查`,
    compact: true,
  });
}
function highlight() {
  const query = tab === "phase" ? ".phase" : ".event:not(:disabled)";
  if (tab === "cards" || tab === "guide") return;
  const all = $$(query),
    sel = all.filter((b) => Number(b.dataset.at) <= tick).at(-1);
  all.forEach((b) => b.classList.toggle("on", b === sel));
  if (tab === "phase" && sel) paintPhaseContext(Number(sel.dataset.phaseIdx ?? 0));
  if (sel && playing) {
    const el = $("#detail"),
      rect = sel.getBoundingClientRect(),
      box = el.getBoundingClientRect();
    if (rect.bottom > box.bottom || rect.top < box.top) el.scrollTop += rect.top - box.top - 50;
  }
}
function render() {
  const f = stateAt(tick);
  $("#seek").value = tick;
  $("#rail").style.setProperty("--pos", (100 * (tick - round.a)) / (round.b - round.a) + "%");
  $("#now").textContent = stamp(tick);
  $("#seek").setAttribute("aria-valuetext", time(tick));
  $("#tick").textContent = "TICK " + Math.floor(tick);
  if (previous !== f[0]) {
    previous = f[0];
    $$(".person").forEach((button, i) => {
      const p = f[i + 1];
      button.classList.toggle("out", !p[4]);
      button.classList.toggle("critical", p[4] > 0 && p[4] < 30);
      button.querySelector("em").textContent = p[9] ? "C4" : p[13] && p[4] ? "KIT" : "";
      button.querySelector("b").textContent = p[4] || "×";
      button.querySelector(".bar div").style.width = p[4] + "%";
      const kit = button.querySelector(".inventory");
      const key = [p[4] > 0, p[6], p[11], p[14], p[15]].join("|");
      if (kit.dataset.key !== key) {
        kit.innerHTML = HUD.kit(p);
        kit.dataset.key = key;
      }
      button.title = `${round.players[i].name} · ${D.zones[p[10]]} · ${slots(p)} · 手持 ${heldName(p[6])} · 护甲 ${p[5]} · $${fmt(p[12])} · 点击聚焦`;
    });
    const alive = (ps) => ps.filter((p) => p[4]).length;
    $("#live").innerHTML =
      `<b>${alive(f.slice(1, 6))}</b> VS <b>${alive(f.slice(6))}</b> ${round.plant?.t <= tick ? (round.b === tick && round.reason === "bomb_defused" ? "已拆包" : esc(round.plant.site) + " 点已下包") : ""}`;
    const i = opt.focus,
      p = f[i + 1];
    const thrown = round.grenades.find((g) => g.i === i && g.t === f[0]);
    $("#hud").innerHTML =
      i < 0
        ? ""
        : `<strong>${esc(round.players[i].name)} · ${p[4] ? D.zones[p[10]] : "已出局"} · ${p[4]} HP${p[4] ? " · 手持 " + esc(heldName(p[6])) : ""}</strong>${p[4] ? `<span class="coords"><br>XYZ ${p.slice(0, 3).join(" ")} · 速度 ${p[8]}<br>Yaw ${p[3]}° · Pitch ${p[7]}°</span>` : ""} ${thrown ? "· 投" + types[thrown.kind] : ""}`;
    if (tab === "guide") drawGuide(f);
    highlight();
    if (thrown && opt.utility && tick === thrown.t && !playing) {
      $("#hud").insertAdjacentHTML(
        "beforeend",
        "<br>赛后轨迹预览 · " +
          (thrown.method === "cut"
            ? "回合结束时截断"
            : thrown.method === "last"
              ? "仅有末端记录"
              : stamp(thrown.hit) + " 生效"),
      );
    }
  }
  HUD.clockFlash(f, HUD.flashAt(round, tick));
  HUD.feed(round, tick, opt.utility);
  markers = Radar.draw(canvas, round, tick, opt);
}
function pause() {
  playing = false;
  $("#plot").classList.remove("playing");
  cancelAnimationFrame(raf);
  $("#play").innerHTML = icon("play");
}
function go(t) {
  pause();
  clearClip();
  tick = Math.max(round.a, Math.min(round.b, t));
  render();
}
function start() {
  if (playing) return pause();
  if (tick >= round.b) tick = round.a;
  playing = true;
  $("#plot").classList.add("playing");
  previous = -1;
  playedAt = performance.now();
  $("#play").innerHTML = icon("pause");
  raf = requestAnimationFrame(update);
}
function update(stamp) {
  if (!playing) return;
  tick = Math.min(
    round.b,
    tick + (Math.max(0, stamp - playedAt) / 1000) * hz * parseFloat($("#speed").value),
  );
  playedAt = stamp;
  if (clip && tick >= clip.b) tick = clip.a;
  render();
  if (tick >= round.b) pause();
  else raf = requestAnimationFrame(update);
}
function step(n) {
  const j = Radar.index(round.frames, tick);
  const k = n < 0 && round.frames[j][0] < tick ? j : j + n;
  go(round.frames[k]?.[0] ?? tick);
}
function focusPlayer(i, solo = false) {
  if (i !== opt.focus && clip) {
    pause();
    clearClip();
  }
  opt.focus = i;
  opt.solo = solo && i >= 0;
  if (i >= 0) opt.side = "all";
  previous = -1;
  sync();
  render();
}
function reveal(n, t) {
  navigate("review");
  choose(n, t);
  if (innerWidth < 720) $("#stage").scrollIntoView();
}
function morePages(show) {
  const menu = $("#extraPages"),
    b = $("#morePages");
  menu.hidden = !show;
  b.setAttribute("aria-expanded", String(show));
  if (show)
    menu.style.left =
      Math.max(8, Math.min(b.getBoundingClientRect().left, innerWidth - menu.offsetWidth - 10)) + "px";
}
$("#morePages").onclick = () => morePages($("#extraPages").hidden);
document.addEventListener("click", (e) => {
  if (!e.target.closest("#morePages, #extraPages")) morePages(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#extraPages").hidden) {
    morePages(false);
    $("#morePages").focus();
  }
});
function navigate(name, person) {
  morePages(false);
  Learn.stop();
  pause();
  clearClip();
  Openings.stop();
  Examples.stop();
  Midgame.stop();
  page = name;
  for (const m of $$("main")) m.hidden = m.id !== name;
  active("[data-page]", (b) => b.dataset.page === page);
  const extra = $("#extraPages .on");
  $("#morePages").classList.toggle("on", !!extra);
  $("#morePages").textContent =
    (extra?.querySelector("b")?.textContent.trim() || extra?.textContent.trim() || "更多") + " ▾";
  if (page === "learn") Learn.open();
  else if (page === "openings") Openings.open(person);
  else if (page === "midgame") Midgame.open(person);
  else if (page === "library") library();
  else if (page === "cases") cases();
  else if (page === "practice") Practice.open();
  else render();
  window.scrollTo(0, 0);
}
function library() {
  $("#library").innerHTML =
    `<div class="split"><h1>战术库</h1><span class="tag">MIRAGE · T 方</span></div>
  <p>按进攻方检索本场回合。亮色路线为五人全程轨迹，训练模板包含 AI 依据实录改编的分工与备选行动。</p>
  <div class="filters"><input id="query" placeholder="搜索选手、战术或回合" aria-label="搜索">
  <select id="team"><option value="">全部队伍</option>${[first, second].map((x) => `<option>${esc(x)}</option>`).join("")}</select>
  <select id="kind"><option value="yes">训练模板</option><option value="">所有回合</option><option value="no">仅规则提取</option></select>
  <select id="site"><option value="">全部包点</option><option value="A">A 点下包</option><option value="B">B 点下包</option><option value="-">未下包</option></select>
  <select id="result"><option value="">全部结果</option><option value="T">进攻胜</option><option value="CT">进攻负</option></select>
  <select id="buy" aria-label="T 方经济"><option value="">全部经济</option>${economyOptions()}</select><select id="against" aria-label="CT 方经济"><option value="">对手全部经济</option>${economyOptions()}</select><span id="size"></span></div><div id="tiles" class="grid"></div>`;
  function fill() {
    const val = (id) => $("#" + id).value;
    const filtered = rounds
      .filter(
        (r) =>
          (!val("team") || tName(r) === val("team")) &&
          (!val("kind") || r.curated === (val("kind") === "yes")) &&
          (!val("site") || (r.plant?.site || "-") === val("site")) &&
          (!val("result") || r.win === val("result")) &&
          (!val("buy") || r.buy.T === val("buy")) &&
          (!val("against") || r.buy.CT === val("against")) &&
          (
            "R" +
            r.n +
            " " +
            r.title +
            " " +
            r.desc +
            " " +
            r.players
              .slice(0, 5)
              .map((p) => p.name)
              .join(" ")
          )
            .toLowerCase()
            .includes(val("query").trim().toLowerCase()),
      )
      .reverse();
    $("#size").textContent = filtered.length + " / " + rounds.length + " 回合";
    $("#tiles").innerHTML =
      filtered
        .map(
          (
            r,
          ) => `<button class="tile" data-open="${r.n}"><div class="split eyebrow">R${pad(r.n)} · ${esc(tName(r))} · ${r.win === "T" ? "胜" : "负"}<span class="tag">${r.curated ? "训练模板" : "规则提取"}</span></div>
      <canvas width="650" height="310"></canvas><h3>${r.title}</h3><p>${r.desc}</p><div class="libraryEco">T ${economy[r.buy.T]}　/　CT ${economy[r.buy.CT]}</div><div class="summary">用时 ${Math.round((r.b - r.a) / hz)} 秒 · $${fmt(r.eco.T?.[0])} · ${r.grenades.filter((g) => g.i >= 0 && g.i < 5).length} 次投掷</div></button>`,
        )
        .join("") || "<p>没有匹配的回合，试试放宽筛选条件。</p>";
    $$("#tiles canvas").forEach((c, i) => Radar.draw(c, filtered[i], filtered[i].b, { mini: true }));
  }
  if (!rounds.some((r) => r.curated)) $("#kind").value = "";
  $("#library .filters").oninput = fill;
  fill();
  Examples.show();
}
function cases() {
  const raw = rounds.flatMap((r) =>
    r.cases.map((s) => ({ ...s, r, window: r.study.find((w) => w.t === s.t) })),
  );
  const selected = raw.filter((s) => s.window);
  let samples = selected;
  $("#cases").innerHTML =
    `<h1>残局检索</h1><p>从 ${raw.length} 个人数变化与下包节点中，保留 ${selected.length} 段有移动和观察时间的局面，来自 ${new Set(selected.map((s) => s.r.n)).size} 个回合。</p>
  <div class="filters"><select id="caseMode" aria-label="残局筛选"><option value="study">博弈候选</option><option value="duel">低接触 1v1</option><option value="retake">下包后回防候选</option><option value="raw">全部原始节点</option></select><select id="side"><option value="T">从 T 方看</option><option value="CT">从 CT 方看</option></select>
  <select id="numbers"><option value="">全部人数</option>${["1v1", "1v2", "1v3", "2v1", "2v2", "2v3", "3v1", "3v2"].map((v) => "<option>" + v + "</option>").join("")}</select>
  <select id="post"><option value="">全部阶段</option><option value="1">已下包</option><option value="0">未下包</option></select><span id="sizeCase"></span></div>
  <p class="caseHint">筛选需要同一局面持续至少 6 秒，起点前后 3 秒内双方存活选手之间无伤害或致盲记录，且再次接触前有人移动至少 200 单位。回防候选另需 CT 向下包位置接近至少 350 单位。声音、视野和队内报点未知，无法确认“完全无信息”。</p><div class="grid" id="caseList"></div>`;
  function nearest(s, side) {
    function vector(a) {
      const start = a.post ? a.r.plant.t : a.r.a;
      const mine = stateAt(a.t, a.r)
        .slice(1)
        .filter((p, i) => a.r.players[i].side === side && p[4]);
      return [
        (a.t - start) / hz / 20,
        mine.reduce((v, p) => v + p[4], 0) / 100,
        mine.reduce((v, p) => v + [...p[11]].reduce((sum, x) => sum + Number(x), 0), 0) / 2,
      ];
    }
    const v = vector(s);
    const cost = (a) => vector(a).reduce((n, x, i) => n + Math.abs(v[i] - x), 0);
    return samples
      .filter((a) => a.r !== s.r && a.T === s.T && a.CT === s.CT && a.post === s.post)
      .sort((a, b) => cost(a) - cost(b))[0];
  }
  function fill() {
    const mode = $("#caseMode").value;
    samples =
      mode === "raw"
        ? raw
        : mode === "duel"
          ? selected.filter((s) => s.T === 1 && s.CT === 1)
          : mode === "retake"
            ? selected.filter((s) => s.window.retake)
            : selected;
    const side = $("#side").value,
      other = side === "CT" ? "T" : "CT";
    const vs = (s) => s[side] + "v" + s[other];
    const found = samples.filter(
      (s) =>
        (!$("#numbers").value || vs(s) === $("#numbers").value) &&
        (!$("#post").value || +s.post === +$("#post").value),
    );
    $("#sizeCase").textContent =
      found.length + " 个节点 · " + new Set(found.map((s) => s.r.n)).size + " 回合";
    $("#caseList").innerHTML =
      found
        .map((s) => {
          const r = s.r,
            all = stateAt(s.t, r).slice(1);
          const own = r.players
            .map((p, i) =>
              p.side === side && all[i][4]
                ? `${esc(p.name)} ${all[i][4]} HP · ${D.zones[all[i][10]]}`
                : "",
            )
            .filter(Boolean);
          const near = nearest(s, side);
          return `<div class="case"><button class="tile" data-open="${r.n}" data-time="${s.t}"><div class="eyebrow split">R${pad(r.n)} · ${time(s.t, r)}<span class="tag">${s.post ? "下包后" : "下包前"}</span></div>
       <h3>${esc(side === "T" ? tName(r) : ctName(r))} · ${side} ${vs(s)}</h3>
       ${s.window ? `<p class="studyReason">${s.T === 1 && s.CT === 1 ? "低接触 1v1" : "低接触"} · ${((s.window.quiet - s.t) / hz).toFixed(1)} 秒<br>${s.window.retake ? "CT 向包接近 " + s.window.approach + " 单位" : "最大水平位移 " + s.window.move + " 单位"}</p>` : "<p>原始节点 · 未入选</p>"}
       <p>${own.join("<br>")}</p><div class="summary">最终${r.win === side ? "胜" : "负"} · ${esc(reasons[r.reason] || r.reason)}　 跳到现场 →</div></button>
       ${near ? `<button class="similar" data-open="${near.r.n}" data-time="${near.t}">相似案例　R${pad(near.r.n)} · ${time(near.t, near.r)} ↗</button>` : '<p class="similar">其他回合暂无同类状态</p>'}</div>`;
        })
        .join("") || "<p>本场没有匹配状态。</p>";
  }
  $("#cases .filters").oninput = (e) => {
    if (e.target.id === "caseMode") {
      $("#numbers").value = "";
      $("#post").value = "";
    }
    fill();
  };
  fill();
}
function modal(html) {
  Learn.stop();
  pause();
  $("#content").innerHTML = html;
  $("#modal").showModal();
}
function source(Demo = D) {
  const s = Demo.source;
  modal(`<h2>数据来源与局限</h2>
  <p>${esc(s.title)} · ${s.date || ""} Mirage · ${Demo.rounds.length} 回合<br>${s.url ? `<a target="_blank" rel="noopener noreferrer" href="${s.url}">比赛页</a>　<a target="_blank" rel="noopener noreferrer" href="${s.fixture || s.archive}">录像来源</a>　` : ""}<a target="_blank" rel="noopener noreferrer" href="https://github.com/pnxenopoulos/awpy-data/releases/tag/${Demo.radar}">雷达来源</a></p>
  <p>Source 2 · build ${Demo.build} · Awpy ${Demo.parser} · ${Demo.hz} tick/s<br>SHA-256<br><code>${Demo.sha}</code></p>
  <p>实录包含 ${Demo.raw.kills} 条死亡、${Demo.raw.damages} 条伤害和 ${Demo.raw.projectiles} 条投掷物轨迹。回合从 1:55 倒数，下包后切至「包」并按 0:40 估算，判胜可能晚于归零，常规采样 8 Hz，关键事件额外取帧，移动插值只用于显示。左右方向键逐采样帧，空格播放或暂停。</p>
  <p>名单第二行先显示手持图标和名称，灰色图标是收起的主槽或副槽，右侧是剩余道具。白色计时环与名单倒计时来自致盲事件，重叠时取最晚结束记录，不估计画面白度。选中队员或投掷、击杀前最多两秒，地图显示当帧手持。该显示窗口使用赛后事件时间，不能用于判断当时信息。开局分配按冻结结束时的持有记录。点击队员查看当前手持、变动和对应的位置要点。</p>
  <p>图标来自 <a href="https://game-icons.net/" target="_blank" rel="noopener">Game-icons.net</a>，Skoll、Lorc、Delapouite、DarkZaitzev 作，按 CC BY 3.0 缩放、旋转、着色。部分图标代表装备类别，型号以旁边的记录为准。</p>
  <p>中文报点参照 <a href="https://www.vgover.com/news/114734" target="_blank" rel="noopener noreferrer">中英报点表</a> 和 <a href="https://youol.com/news/cs2-map-callouts-guide.html" target="_blank" rel="noopener noreferrer">CS2 中文报点指南</a>，在原始区域上补充近似坐标。用地图下方「报点」切换，位置要点里可核对原始区域。</p>
  <p>选人后保留双方，隐队友只隐藏同队其他人。仅 T / 仅 CT 只过滤选手，双方道具始终由道具开关独立控制。静态射线按视角和视点高度估算首个静态表面，方向线为固定长度。两者都无法确认选手看见了谁。忽略烟雾、动态物件和其他选手，烟火圆仅示意中心和存续时间。雷达版本 ${Demo.radar} 可能与比赛不同。红点标记持包者。</p>
    <p>位置提示由预写的区域问题与程序提取的事件组成。稳定片段只取连续手持同一主枪或副枪的时段，排除记录的致盲时间。相对首帧水平偏角不超过 6°、垂直不超过 4°，持续至少 0.75 秒。近邻仅参考其他回合相似的入区状态，后续动作不参与排序。</p>
  <p>训练模板的阶段与角色为 AI 依据实录改编，无法证明原始计划。窗口统计在下包前或未下包全程取 5 秒内至少两人、三次投掷的最密集片段。仅限本地复盘，不含外部素材的再发布许可。</p>`);
}
function preparePaper() {
  modal(
    `<h2>R${pad(round.n)} · ${round.title}</h2><p>分配 T 方五个位置，留空沿用选手名。打印视图包含完整路线、分工与原始事件时间。</p>` +
      round.players
        .slice(0, 5)
        .map(
          (p, i) =>
            `<label class="assign T"><b class="num">${i + 1}</b><span>${esc(p.name)} · ${p.task?.[0] || "路线"}</span><input maxlength="15" placeholder="队友昵称"></label>`,
        )
        .join("") +
      '<p>请在本地学习使用，外部分享前需确认赛事与雷达素材授权。</p><button class="primary" data-action="confirm">' +
      icon("print") +
      "打印 / 保存 PDF</button>",
  );
}
function paper() {
  const names = $$(".assign input").map((el) => esc(el.value.trim()));
  const r = round;
  $("#paper").innerHTML =
    `<h1>CS2 Tactical Lab　·　Mirage / R${pad(r.n)}　${r.title}</h1>
    <p>${esc(D.source.title)} ${D.source.date || ""}　${esc(tName(r))} / T ${economy[r.buy.T]} 对 ${esc(ctName(r))} / CT ${economy[r.buy.CT]}　开局装备 $${fmt(r.eco.T?.[0])}　${esc(winner(r))} 胜</p>
    <section><canvas width="920" height="800"></canvas><b>训练节奏 · 回合倒计时</b>${r.phases.map(([t, name, note]) => `<p>${stamp(t)} <b>${name}</b>　${MatchClock.archiveNote(note)}</p>`).join("")}</section>` +
    r.players
      .slice(0, 5)
      .map((p, i) => {
        const route = p.route.map(([t, z]) => D.zones[z]).join(" → ");
        const grenades = r.grenades
          .filter((g) => g.i === i)
          .map(
            (g) =>
              '<span style="display:inline-block">' +
              stamp(g.t) +
              " " +
              D.zones[stateAt(g.t)[i + 1][10]] +
              " " +
              types[g.kind] +
              "→" +
              (g.method === "cut" ? "已截断" : D.zones[g.zone]) +
              "</span>",
          )
          .join("　");
        return `<article><b><em style="background:${["#ffc76e", "#7cedeb", "#f89dd5", "#9ec5ff", "#bbf580"][i]}">${i + 1}</em>　${names[i] || esc(p.name)} · ${p.task?.[0] || "实录"}　</b>${names[i] ? esc(p.name) + "　" : ""}${esc(loadout(r, i))}
        ${p.task ? `<p>${MatchClock.archiveNote(p.task[1])} 备选 · ${MatchClock.archiveNote(p.task[2])}</p>` : ""}
        <p>实录　${route}<br>投掷　${grenades || "无"}</p></article>`;
      })
      .join("") +
    `<footer>本地学习 · 角色和备选为 AI 改编建议，开局装备未计途中拾取。区域为近似标注，投掷目标列记录末端。<br>Awpy ${D.parser} · radar ${D.radar} / Valve · SHA-256 ${D.sha.slice(0, 16)} · ticks ${r.a}–${r.b}</footer>`;
  Radar.draw($("#paper canvas"), r, r.focus, { mini: true, paper: true });
}
function zoom(n) {
  opt.zoom = n ? Math.min(3, Math.max(1, opt.zoom + n * 0.35)) : 1;
  if (opt.zoom === 1) opt.dx = opt.dy = 0;
  sync();
  render();
}
let drag = null;
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, opt.dx, opt.dy];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag && e.pointerType !== "touch") {
    Radar.inspectUtility(e);
    const rect = canvas.getBoundingClientRect();
    const dist = (p) => Math.hypot(p.x + rect.left - e.clientX, p.y + rect.top - e.clientY);
    const hit = markers.filter((p) => dist(p) < 14).sort((a, b) => dist(a) - dist(b))[0];
    if (opt.hover !== (hit?.i ?? -1)) {
      opt.hover = hit?.i ?? -1;
      render();
    }
    return;
  }
  if (!drag || opt.zoom === 1) return;
  const max = ((opt.zoom - 1) * Math.min(canvas.clientWidth, canvas.clientHeight)) / 2;
  const clamp = (v) => Math.max(-max, Math.min(max, v));
  opt.dx = clamp(drag[2] + e.clientX - drag[0]);
  opt.dy = clamp(drag[3] + e.clientY - drag[1]);
  render();
};
canvas.onpointerleave = () => {
  if (opt.hover >= 0) {
    opt.hover = -1;
    render();
  }
};
canvas.onpointercancel = () => (drag = null);
canvas.onpointerup = (e) => {
  if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4) {
    const box = canvas.getBoundingClientRect(),
      dist = (p) => Math.hypot(p.x + box.left - e.clientX, p.y + box.top - e.clientY);
    const p = markers.filter((p) => dist(p) < 16).sort((a, b) => dist(a) - dist(b))[0];
    selectPerson(p && opt.focus !== p.i ? p.i : -1);
  }
  drag = null;
};
function selectPerson(i) {
  focusPlayer(i);
  if (tab === "cards" && i < 5) showTab(tab, i);
  else if (i >= 0) showTab("guide", i);
  else if (tab === "guide") showTab("phase");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) {
    const s = e.target.closest("summary");
    if (s && s.parentElement.hasAttribute("data-card")) {
      const target = s.parentElement;
      for (const card of $$("details[data-card]")) if (card !== target) card.open = false;
      focusPlayer(target.open ? -1 : +target.dataset.card);
    }
    return;
  }
  const a = b.dataset;
  if (a.compare !== undefined) {
    navigate("openings", +a.compare >= 0 ? +a.compare : null);
  } else if (a.action === "allocation") allocation();
  else if (a.inspect !== undefined) {
    if ($("#modal").open) $("#modal").close();
    watchPosition(+a.inspect);
  } else if (a.neighbor) {
    choose(+a.neighbor, +a.tick);
    watchPosition(+a.index);
  } else if (a.samples != null) Field.sheet(0);
  else if (a.record != null) {
    $("#modal").close();
    const m = series[+a.record];
    seeRecord(m, m.rounds[0], m.rounds[0].a, null);
  } else if (a.page) navigate(a.page);
  else if (a.open) reveal(+a.open, a.time ? +a.time : undefined);
  else if (a.round) choose(+a.round, rounds.find((r) => r.n === +a.round).a);
  else if (a.side) {
    if (clip) {
      pause();
      clearClip();
    }
    opt.side = a.side;
    opt.focus = -1;
    opt.solo = false;
    previous = -1;
    sync();
    render();
    if (tab === "guide") showTab("guide");
  } else if (a.layer) {
    opt[a.layer] = !opt[a.layer];
    previous = -1;
    sync();
    marks();
    render();
  } else if (a.zoom) zoom(+a.zoom);
  else if (a.tab === "guide") watchPosition(opt.focus);
  else if (a.tab) showTab(a.tab, opt.focus);
  else if (a.phaseSide) {
    phaseSide = a.phaseSide;
    showTab("phase");
  } else if (a.ctxTick !== undefined && page === "review" && !$("#modal").open) {
    const actor = Number(a.ctxActor);
    if (Number.isInteger(actor) && actor >= 0 && actor < 10) focusPlayer(actor, opt.solo);
    previous = -1;
    go(+a.ctxTick);
    if (innerWidth < 720) $("#stage").scrollIntoView();
  } else if (b.id === "flashFeed") {
    const at = Number(b.dataset.tick);
    go(at);
    group = "致盲";
    showTab("events");
    const el = $('.event.blind[data-at="' + at + '"]');
    if (el)
      $("#detail").scrollTop = Math.max(
        0,
        el.getBoundingClientRect().top - $("#detail").getBoundingClientRect().top - 90,
      );
  } else if (a.group) {
    group = a.group;
    showTab("events");
  } else if (a.p !== undefined) {
    selectPerson(opt.focus === +a.p ? -1 : +a.p);
  } else if (a.loop) {
    repeatView(...a.loop.split(",").map(Number));
    if (innerWidth < 720) $("#stage").scrollIntoView();
  } else if (a.before) {
    const person = +a.who,
      t = +a.before;
    opt.held = true;
    focusPlayer(person);
    repeatView(Math.max(round.a, t - 2 * hz), Math.min(round.b, t + 0.5 * hz));
    if (innerWidth < 720) $("#stage").scrollIntoView();
  } else if (a.at) {
    const c = b.closest("details[data-card]");
    if (a.throw) {
      opt.utility = true;
      marks();
    }
    if (c) focusPlayer(+c.dataset.card, opt.solo);
    if (a.peer !== undefined) focusPlayer(+a.peer, false);
    if (a.look && opt.ray === "off") $("#ray").value = opt.ray = D.geometry ? "mesh" : "direction";
    previous = -1;
    go(+a.at);
    if (innerWidth < 720) $("#stage").scrollIntoView();
  } else if (a.only) {
    focusPlayer(+a.only, true);
  } else if (a.action === "cards") showTab("cards");
  else if (a.action === "confirm") {
    paper();
    $("#modal").close();
    window.print();
  } else if (a.action === "print" || b.id === "sheet") preparePaper();
  else if (b.id === "source") {
    const picker = $("#" + page + " .quality");
    if (picker && picker.offsetWidth) Field.sheet(+picker.value);
    else source(page === "learn" ? Learn.source() : D);
  } else if (b.id === "close") $("#modal").close();
  else if (b.id === "reset") {
    if (clip) {
      pause();
      clearClip();
    }
    Object.assign(opt, base);
    sync();
    previous = -1;
    render();
  } else if (b.id === "follow") focusPlayer(opt.focus, !opt.solo);
  else if (b.id === "clip") {
    pause();
    clearClip();
  } else if (b.id === "prev") step(-1);
  else if (b.id === "next") step(1);
  else if (b.id === "home") go(round.a);
  else if (b.id === "play") start();
});
$("#seek").oninput = (e) => go(+e.target.value);
document.onkeydown = (e) => {
  if (page !== "review" || $("#modal").open || e.target.matches("select,input:not([type=range])"))
    return;
  if (e.key === " " || e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    if (e.key === " ") start();
    else step(e.key === "ArrowLeft" ? -1 : 1);
  }
};
window.onbeforeprint = () => {
  if (!$("#paper canvas")) paper();
};
window.onafterprint = () => $("#paper").replaceChildren();
document.onvisibilitychange = () => {
  if (document.hidden) {
    pause();
    Openings.stop();
    Examples.stop();
    Midgame.stop();
    Learn.stop();
  }
};

function switchGame(m) {
  pause();
  clearClip();
  D = m;
  rounds = m.rounds;
  first = tName(rounds[0]);
  second = ctName(rounds[0]);
  $("#ray option[value=mesh]").disabled = !m.geometry;
  if (!m.geometry && opt.ray === "mesh") $("#ray").value = opt.ray = "direction";
  $("#match").innerHTML =
    `<select id="recording" aria-label="选择比赛" title="${esc(m.source.title)} · ${m.rounds.length} 回合">${series.map((g, k) => `<option value="${k}">${esc(tName(g.rounds[0]))} · ${esc(ctName(g.rounds[0]))}</option>`).join("")}</select><small>${esc(m.source.title)}　<em>${score(first)} : ${score(second)}</em></small>`;
  $("#recording").value = series.indexOf(m);
  $("#recording").onchange = (e) => {
    switchGame(series[+e.target.value]);
    choose(rounds.find((r) => r.curated)?.n ?? rounds[0].n);
  };
}
function seeRecord(m, r, t, i) {
  if (m !== D) switchGame(m);
  reveal(r.n, t);
  if (i != null) watchPosition(i);
}
switchGame(D);
choose(rounds.at(-1).n);
new ResizeObserver(() => {
  if (page === "review") render();
}).observe(canvas);
Radar.image.onload = () => {
  if (page === "learn") Learn.draw();
  else if (page === "openings") Openings.draw();
  else if (page === "midgame") Midgame.draw();
  else if (page === "library") Examples.draw();
  else if (page === "practice") Practice.redraw();
  else render();
};
Radar.image.onerror = () => ($("#hud").textContent = "缺少 mirage.png，请重新生成地图。");

// Keep local file links usable without a web server or new per-page copies of the match data.
const startPage = location.hash.slice(1);
if (["learn", "midgame", "library", "openings", "practice", "cases"].includes(startPage))
  navigate(startPage);
else if (!startPage && Learn.ready()) navigate("learn");
else if (!startPage && Field.limitDefault()) navigate("openings");
