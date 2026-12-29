"use strict";
// Game-icons.net via Iconify. See docs/icons.md for credits.
const HUD = (() => {
  const tools = ["smokegrenade", "flashbang", "molotov", "hegrenade", "decoy"];
  const names = {
    ak47: "ak47",
    galilar: "fn-fal",
    m4a1: "fn-fal",
    m4a1_silencer: "fn-fal",
    famas: "famas",
    awp: "crosshair",
    ssg08: "crosshair",
    mp9: "mp5k",
    mp7: "mp5k",
    mp5sd: "mp5k",
    mag7: "sawed-off-shotgun",
    taser: "lightning-arc",
    mac10: "mac-10",
    glock: "glock",
    deagle: "desert-eagle",
    tec9: "tec-9",
    revolver: "revolver",
    usp_silencer: "colt-m1911",
    fiveseven: "glock",
    elite: "glock",
    p250: "glock",
    hkp2000: "glock",
    knife: "butterfly-knife",
    c4: "time-bomb",
    smokegrenade: "stun-grenade",
    flashbang: "flash-grenade",
    molotov: "molotov",
    hegrenade: "grenade",
    decoy: "sound-waves",
    star: "sparkles",
  };
  const cache = new Map();
  function shape(key) {
    if (key?.startsWith("knife")) key = "knife";
    if (utilKind[key] != null) key = tools[utilKind[key]];
    const name = names[key] || "other";
    if (!cache.has(name)) {
      const [width, d, m] = equipment[name] || [25, "", [1, 0, 0, 1, 0, 0]];
      const path = new Path2D();
      path.addPath(new Path2D(d), new DOMMatrix(m));
      cache.set(name, { width, d, m, path });
    }
    return cache.get(name);
  }
  function glyph(key, cls = "") {
    const { width, d, m } = shape(key);
    return `<svg class="kitIcon ${cls}" viewBox="0 0 ${width} 26" style="--ratio:${width / 26}" aria-hidden="true" fill="currentColor"><path transform="matrix(${m.join(" ")})" d="${d}"/></svg>`;
  }
  function paint(c, key, x, y, size, color) {
    const item = shape(key);
    c.save();
    c.translate(x, y);
    c.scale(size / 26, size / 26);
    c.translate(-item.width / 2, -13);
    c.fillStyle = color;
    c.fill(item.path);
    c.restore();
  }
  function kit(p) {
    if (!p[4]) return '<span class="outKit">出局</span>';
    const active = p[6],
      reserve = p[14] || p[15],
      name = esc(heldName(active)),
      tint = itemColors[utilKind[active]] || "var(--text)";
    const second =
      reserve && reserve !== active
        ? `<span class="reserve" aria-label="收起 ${esc(gear(reserve))}" title="${esc(gear(reserve))}">${glyph(reserve)}</span>`
        : "";
    return `<div class="carrying">
      <span class="inHand" style="color:${tint}" title="手持 ${name}">${glyph(active)}<span>${name}</span></span>${second}
      </div><div class="utilitySlots">${tools
        .map((k, i) => {
          const n = +p[11][i];
          if (i === 4 && !n) return "";
          return `<span class="pocket ${n ? "charged" : ""} ${n && utilKind[active] === i ? "inUse" : ""}" style="--tint:${itemColors[i]}" title="${utilLabel[i]} × ${n}" aria-label="${utilLabel[i]} × ${n}">${glyph(k)}${n > 1 ? `<b>${n}</b>` : ""}</span>`;
        })
        .join("")}</div>`;
  }
  function flashAt(r, t) {
    // An overlapping blind is not additive. Expire at the latest recorded end.
    const hits = new Map();
    for (const e of r.events) {
      if (e.t > t) break;
      if (e.k !== "blind" || e.v < 0 || !(e.sec > 0)) continue;
      const end = e.t + e.sec * MATCH.hz;
      if (t >= end || end <= (hits.get(e.v)?.end ?? 0)) continue;
      hits.set(e.v, {
        e,
        end,
        remaining: (end - t) / MATCH.hz,
        fraction: (end - t) / (e.sec * MATCH.hz),
      });
    }
    return hits;
  }
  function flashText(h) {
    return (Math.ceil(h.remaining * 10 - 1e-8) / 10).toFixed(1) + "s";
  }
  function clockFlash(f, hits) {
    for (const row of $$(".person")) {
      const i = +row.dataset.p,
        hit = f[i + 1][4] ? hits.get(i) : null,
        tag = row.querySelector(".flashTime");
      row.classList.toggle("flashed", !!hit);
      if (hit) {
        row.style.setProperty("--remaining", 100 * hit.fraction + "%");
        const clock = flashText(hit);
        if (tag.dataset.time !== clock) {
          tag.dataset.time = clock;
          tag.innerHTML = glyph("star") + clock;
        }
      } else if (tag.dataset.time) {
        tag.textContent = "";
        delete tag.dataset.time;
      }
    }
  }
  function flashRing(c, x, y, rad, h) {
    const radius = rad + 4;
    c.save();
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.strokeStyle = "#111724";
    c.lineWidth = 5;
    c.stroke();
    c.beginPath();
    c.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.fraction);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 3;
    c.stroke();
    c.shadowColor = "#111";
    c.shadowBlur = 3;
    paint(c, "star", x + rad, y - rad, 13, "#fff");
    c.restore();
  }
  function relation(e) {
    if (!(e.i >= 0 && e.v >= 0)) return "致盲";
    return e.i === e.v ? "自闪" : Math.floor(e.i / 5) === Math.floor(e.v / 5) ? "队友" : "对手";
  }
  // Keep a brief result visible after a short hit has expired. The badges on
  // the player rows and radar, by contrast, disappear at the recorded end.
  function feed(r, t, enabled) {
    const el = $("#flashFeed");
    const last =
      enabled && r.events.findLast((e) => e.k === "blind" && e.t <= t && e.t > t - 4 * MATCH.hz);
    el.hidden = !last;
    if (!last || (Number(el.dataset.tick) === last.t && Number(el.dataset.feedRound) === r.n)) return;
    el.dataset.tick = last.t;
    el.dataset.feedRound = r.n;
    const victims = r.events.filter((e) => e.k === "blind" && e.t === last.t && e.i === last.i);
    const name = (i) => r.players[i]?.name || "未知";
    const badge = (i) => `<b style="color:var(--${i >= 5 ? "ct" : "t"})">${esc(name(i))}</b>`;
    el.title = `${stamp(last.t, r)} · ${name(last.i)} → ${victims.map((e) => name(e.v) + "（" + relation(e) + " " + e.sec + "s）").join("、")} · 点击查看致盲记录`;
    el.innerHTML = `<span>${stamp(last.t, r)}</span> ${badge(last.i)} ${glyph("flashbang")} ${victims
      .slice(0, 2)
      .map((e) => badge(e.v) + " " + e.sec + "s")
      .join("　")} ${victims.length > 2 ? "+" + (victims.length - 2) : ""} ↗`;
  }
  return {
    glyph,
    shape,
    paint,
    kit,
    flashAt,
    flashText,
    clockFlash,
    flashRing,
    relation,
    feed,
    effect: (i) => glyph(tools[i], "effect"),
  };
})();
