"use strict";
// All labels here are UI representations of recorded game inventory fields.
const economy = {
  pistol: "手枪局",
  partial: "半起 / 强起",
  full: "全枪",
  eco: "ECO",
  unknown: "未分类",
};
function economyOptions() {
  return Object.entries(economy)
    .filter(([k]) => k !== "unknown" || rounds.some((r) => Object.values(r.buy).includes(k)))
    .map(([k, v]) => `<option value="${k}">${v}</option>`)
    .join("");
}
function teamStart(r, side) {
  const j = side === "CT" ? 6 : 1,
    states = r.frames[0].slice(j, j + 5);
  const utils = Array.from({ length: 5 }, (_, k) =>
    states.reduce((sum, s) => sum + Number(s[11][k]), 0),
  );
  const main = states.filter((p) => p[14]).length;
  return { utils, main, value: r.eco[side]?.[0], label: economy[r.buy[side]] };
}
const itemColors = ["#a3cafd", "#ffe387", "#ff9777", "#a7dca2", "#d9b4fc"];
const utilLabel = ["烟", "闪", "火", "雷", "诱"];
const utilKind = {
  smokegrenade: 0,
  flashbang: 1,
  molotov: 2,
  incendiary: 2,
  incgrenade: 2,
  hegrenade: 3,
  decoy: 4,
};
function itemBadge(s, counts = false) {
  return (
    Array.from(s, (n, i) =>
      +n
        ? `<span class="utilTag" style="--item:${itemColors[i]}" title="${utilLabel[i]} × ${n}">${HUD.effect(i)}${utilLabel[i]}${+n > 1 || counts ? "<b>" + n + "</b>" : ""}</span>`
        : "",
    ).join("") || '<span class="emptyKit">无道具</span>'
  );
}
function heldName(x) {
  if (!x) return "未知";
  if (x.startsWith("knife")) return "刀";
  return utilLabel[utilKind[x]] || gear(x);
}

// Use future records only to choose a display window, never to fill in the item.
function actionWindows(r) {
  const timed = [
    ...r.grenades.filter((g) => g.i >= 0).map((g) => ({ t: g.t, i: g.i, type: "utility" })),
    ...r.events.filter((e) => e.k === "kill" && e.i >= 0).map((e) => ({ t: e.t, i: e.i, type: "kill" })),
  ];
  return timed
    .map((a) => {
      const j = Radar.index(r.frames, a.t);
      let k = Math.max(0, j - 1);
      const hand = r.frames[k][a.i + 1]?.[6];
      while (k > 0 && r.frames[k - 1][a.i + 1]?.[6] === hand && r.frames[k - 1][a.i + 1]?.[4]) k--;
      return {
        ...a,
        at: r.frames[k][0],
        prior: k ? heldName(r.frames[k - 1][a.i + 1][6]) : "",
        from: Math.max(a.t - 2 * hz, r.frames[k][0]),
      };
    })
    .sort((a, b) => a.t - b.t);
}
function handTag(r, i, t, opt) {
  if (!opt.held) return "";
  const action = r.windows?.find((w) => w.i === i && opt[w.type] && t >= w.from && t <= w.t + 0.4 * hz);
  if (opt.focus === i || action) {
    const f = r.frames[Radar.index(r.frames, t)],
      p = f[i + 1];
    if (!p[4]) return "";
    const name = heldName(p[6]);
    return action?.prior && action.prior !== name && t <= action.t && t - action.at < 0.9 * hz
      ? action.prior + " → " + name
      : name;
  }
  return "";
}
function configuration(r, side) {
  const a = teamStart(r, side);
  return `<div class="configLine ${side}"><b>${side} · ${a.label}</b><span>${a.main}/5 主槽</span><div class="kitList">${itemBadge(a.utils, true)}</div></div>`;
}
function configPanel(r) {
  return `<section class="configPanel"><b>本局开局配置</b>${configuration(r, "T")}${configuration(r, "CT")}<p>按冻结结束的持有量统计，局中拾取另算。其他配置下需重新核对五人分工和道具数量。</p></section>`;
}
