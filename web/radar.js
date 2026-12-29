"use strict";
const Radar = (() => {
  const image = new Image();
  image.src = "mirage.png";
  const colors = ["#ffbf5d", "#74c5ff"];
  const dots = {
    flashbang: "#f8f4bd",
    he: "#ff766c",
    smoke: "#bccfe1",
    molotov: "#ff974b",
    decoy: "#d0a4ff",
  };
  function index(frames, t) {
    let l = 0,
      h = frames.length;
    while (l + 1 < h) {
      const m = (l + h) >> 1;
      if (frames[m][0] <= t) l = m;
      else h = m;
    }
    return l;
  }
  function interpolateYaw(a, b, fraction) {
    if (a == null || b == null) return a;
    return a + (((b - a + 540) % 360) - 180) * fraction;
  }
  function endpoint(p, units, scale, mode, focused) {
    if (mode === "off" || p.yaw == null) return null;
    const clipped = mode === "mesh" && p.length != null;
    const horizontal = clipped ? p.length * Math.cos((p.pitch * Math.PI) / 180) : focused ? 1550 : 760;
    const angle = (-p.yaw * Math.PI) / 180;
    // A heading is an orientation cue in screen pixels. It does not measure visibility.
    const length = mode === "facing" ? (focused ? 48 : 31) : (horizontal * scale) / units;
    return {
      x: p.x + Math.cos(angle) * length,
      y: p.y + Math.sin(angle) * length,
      stop: clipped && p.length < MATCH.geometry.maxUnits,
    };
  }
  function utilities(r, t) {
    return r.grenades.filter(
      (g) => g.t <= t && (t <= g.hit + MATCH.hz * 1.4 || (g.until && t < g.until)),
    );
  }
  function draw(canvas, r, t, opt = {}) {
    const mini = !!opt.mini,
      dpr = mini ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const w = mini ? canvas.width : canvas.clientWidth,
      h = mini ? canvas.height : canvas.clientHeight;
    if (!w || !h) return [];
    if (!mini && (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const c = canvas.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const scale = Math.min(w / 887, h / 773) * (opt.zoom || 1);
    const ox = w / 2 - 520 * scale + (opt.dx || 0),
      oy = h / 2 - 512 * scale + (opt.dy || 0);
    const m = MATCH.calibration;
    const xy = (p) => [
      ox + ((p[0] - m.pos_x) / m.scale) * scale,
      oy + ((m.pos_y - p[1]) / m.scale) * scale,
    ];
    const pt = (p) => [ox + p[0] * scale, oy + p[1] * scale];
    function line(path, color, width, alpha = 1, dash = []) {
      c.beginPath();
      path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.globalAlpha = alpha;
      c.setLineDash(dash);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
      c.globalAlpha = 1;
      c.setLineDash([]);
    }
    function circle(x, y, size, color, stroke = "", width = 1) {
      c.beginPath();
      c.arc(x, y, size, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
      if (stroke) {
        c.lineWidth = width;
        c.strokeStyle = stroke;
        c.stroke();
      }
    }
    function label(x, y, text, color, size = 11, bold = true) {
      c.fillStyle = color;
      c.font = (bold ? "bold " : "") + size + "px Segoe UI, Microsoft YaHei UI, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, x, y);
    }
    function cross(x, y, size, color) {
      line(
        [
          [x - size, y - size],
          [x + size, y + size],
        ],
        color,
        2.3,
      );
      line(
        [
          [x - size, y + size],
          [x + size, y - size],
        ],
        color,
        2.3,
      );
    }
    if (image.naturalWidth) {
      c.save();
      c.filter = "brightness(1.26) saturate(.65)";
      c.drawImage(image, ox, oy, 1024 * scale, 1024 * scale);
      c.restore();
    }
    for (const [x, y, site] of [
      [234, 291, "B"],
      [558, 786, "A"],
    ]) {
      const [sx, sy] = pt([x, y]);
      label(sx, sy, site, "#ffd598c7", mini ? 16 : 23);
    }
    if (!mini && opt.callouts) {
      const placed = [];
      for (const [name, , u, v] of MATCH.callouts) {
        const [x, y] = pt([u, v]);
        if (x < 0 || x > w || y < 0 || y > h) continue;
        const size = w < 500 ? 11 : 13;
        c.font = "bold " + size + "px Segoe UI, Microsoft YaHei UI, sans-serif";
        const half = c.measureText(name).width / 2 + 5;
        for (const offs of [0, -22, 22, -44, 44]) {
          const top = y + offs;
          if (
            top < 10 ||
            top > h - 10 ||
            placed.some(([a, b, d]) => Math.abs(x - a) < half + d + 1 && Math.abs(top - b) < 21)
          )
            continue;
          if (offs)
            line(
              [
                [x, y],
                [x, top],
              ],
              "#e7ecf1",
              1,
              0.7,
            );
          c.fillStyle = "#07111de6";
          c.beginPath();
          c.roundRect(x - half, top - 10, half * 2, 20, 4);
          c.fill();
          label(x, top, name, "#ecf3ff", size);
          placed.push([x, top, half]);
          break;
        }
      }
    }
    const fs = r.frames,
      j = index(fs, t),
      f = fs[j],
      next = fs[j + 1] || f;
    const mix = (t - f[0]) / (next[0] - f[0] || 1);
    const compare = opt.overlay;
    const subjects = compare?.filter((x) => x.r === r).map((x) => x.i) || [];
    const enemy = (i) => opt.focus >= 0 && i >= 5 !== opt.focus >= 5;
    const flashes = mini ? new Map() : HUD.flashAt(r, t);
    const layers = [{ r, t, color: compare?.find((x) => x.r === r)?.color }];
    for (const layer of compare || [])
      if (!layers.some((x) => x.r === layer.r && x.t === layer.t)) layers.push(layer);
    const trace = { round: r.n, clones: [], utility: [], labels: [], context: [], busy: false };
    canvas.view = trace;
    const visible = (i) =>
      mini
        ? i < 5
        : (opt.side === "all" || r.players[i]?.side === opt.side) &&
          (!opt.solo || opt.focus === i || enemy(i));
    const marked = (i) => opt.focus === i || opt.highlights?.includes(i);
    const dim = (i) => !mini && opt.focus >= 0 && !marked(i);
    // Paused opening overview only. No future positions or utilities enter the live roster.
    if (opt.routePreview) {
      trace.preview = [];
      for (const { i, color, until } of opt.routePreview) {
        const path = [];
        for (const frame of fs) {
          if (frame[0] > until || !frame[i + 1][4]) break;
          path.push(xy(frame[i + 1]));
        }
        if (path.length < 2) continue;
        const alpha = dim(i) ? 0.18 : 1;
        line(path, "#10161b", 4, 0.75 * alpha);
        line(path, color, 2, alpha, [6, 3]);
        c.globalAlpha = alpha;
        if (fs[index(fs, until)][i + 1][4]) circle(...path.at(-1), 4, "#121920", color, 2);
        else cross(...path.at(-1), 4, "#ff8373");
        c.globalAlpha = 1;
        trace.preview.push({ i, until });
      }
    }
    const positions = [];
    for (let i = 0; i < 10; i++) {
      if (!visible(i) || subjects.includes(i) || compare) continue;
      const a = f[i + 1],
        b = next[i + 1],
        color = opt.paper
          ? ["#ffc76e", "#7cedeb", "#f89dd5", "#9ec5ff", "#bbf580"][i]
          : colors[+(i >= 5)];
      const [x, y] = xy([a[0] + (b[0] - a[0]) * mix, a[1] + (b[1] - a[1]) * mix]);
      if (opt.route || mini) {
        const path = [],
          from = mini || opt.fullRoute || marked(i) ? 0 : index(fs, t - (compare ? 6 : 10) * MATCH.hz);
        for (
          let k = opt.traceStart != null ? Math.min(j, Math.max(from, index(fs, opt.traceStart))) : from;
          k <= j;
          k++
        ) {
          if (!fs[k][i + 1][4]) break;
          path.push(xy(fs[k][i + 1]));
        }
        if (a[4]) path.push([x, y]);
        line(
          path,
          color,
          opt.paper ? 4 : mini ? 2 : marked(i) ? 3 : 1.9,
          mini ? 0.8 : compare ? 0.48 : dim(i) ? (opt.fullRoute ? 0.42 : 0.13) : 0.84,
        );
      }
      if (a[4])
        positions.push({
          x,
          y,
          i,
          yaw: interpolateYaw(a[3], b[3], mix),
          length: a[17],
          pitch: a[7],
          color,
          bomb: a[9],
          blind: flashes.get(i),
        });
      else if (opt.kill) cross(x, y, 4.6, color + "ad");
    }
    // Each unique replay keeps its own time, roster, flash records and utility.
    // A comparison slot can also select a second member of the same round.
    if (compare) {
      for (const layer of layers) {
        const fr = layer.r.frames,
          at = index(fr, layer.t),
          now = fr[at],
          later = fr[at + 1] || now;
        const k = (layer.t - now[0]) / (later[0] - now[0] || 1);
        const blinds = HUD.flashAt(layer.r, layer.t);
        for (let i = 0; i < 10; i++) {
          if (!now[i + 1][4] || compare.some((x) => x.r === layer.r && x.i === i)) continue;
          const a = now[i + 1],
            b = later[i + 1];
          const [x, y] = xy([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
          trace.context.push({ x, y, i, n: layer.r.n });
          if (!opt.context) continue;
          c.globalAlpha = enemy(i) ? 0.84 : 0.42;
          circle(x, y, 5.5, "#0c111a", colors[+(i >= 5)], 1.7);
          circle(x, y, 2, layer.color);
          c.globalAlpha = 1;
          if (blinds.has(i)) HUD.flashRing(c, x, y, 5.5, blinds.get(i));
        }
      }
      for (const layer of compare) {
        const { r: other, t: tick, i, color, slot } = layer;
        const frames = other.frames,
          at = index(frames, tick),
          f = frames[at],
          a = f[i + 1],
          b = (frames[at + 1] || f)[i + 1];
        const k = (tick - f[0]) / (frames[at + 1]?.[0] - f[0] || 1);
        const path = [];
        for (let j = index(frames, layer.from ?? other.a); j <= at && frames[j][i + 1][4]; j++)
          path.push(xy(frames[j][i + 1]));
        const p = a[4] ? xy([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]) : path.at(-1);
        if (!p) continue;
        path.push(p);
        const dash = [[], [9, 4], [3, 4], [13, 4, 3, 4]][slot % 4];
        line(path, "#090e16", 5.3, 0.72, dash);
        line(path, color, 2.8, 1, dash);
        trace.clones.push({
          x: p[0],
          y: p[1],
          i,
          slot,
          color,
          n: other.n,
          t: tick,
          alive: !!a[4],
          blind: a[4] ? HUD.flashAt(other, tick).get(i) : null,
        });
      }
    }
    if (opt.utility && !mini) {
      for (const layer of layers.slice().reverse()) {
        for (const g of utilities(layer.r, layer.t)) {
          const at = layer.t;
          const active = g.until && at >= g.hit && at < g.until;
          const alpha =
            compare && !opt.context && !compare.some((x) => x.r === layer.r && x.i === g.i) ? 0.48 : 1;
          const color = dots[g.kind] || "#fff";
          const path = g.path.filter((p) => p[0] <= at).map((p) => xy(p.slice(1)));
          if (!path.length) continue;
          const [x, y] = path.at(-1);
          const edge = layer.color || (g.i >= 0 ? colors[+(g.i >= 5)] : "#eef3fa");
          trace.utility.push({
            n: layer.r.n,
            i: g.i,
            t: g.t,
            kind: g.kind,
            x,
            y,
            active: !!active,
            owner: layer.r.players[g.i]?.name,
            when: MatchClock.at(g.t, layer.r, true),
            until: active ? MatchClock.at(g.until, layer.r, true) : null,
            at: (g.t - layer.r.a) / MATCH.hz,
            end: active ? (g.until - layer.r.a) / MATCH.hz : null,
          });
          if (at <= g.hit + MATCH.hz * 1.4) {
            line(path, "#080f16", 3.4, 0.65 * alpha);
            line(path, color, 1.85, 0.98 * alpha, [5, 3]);
          }
          c.save();
          c.globalAlpha = alpha;
          if (active) {
            const radius = Math.max(8, (g.kind === "smoke" ? 28 : 21) * scale);
            const grad = c.createRadialGradient(x, y, 0, x, y, radius);
            grad.addColorStop(0, color + "b2");
            grad.addColorStop(0.65, color + "6e");
            grad.addColorStop(1, color + "32");
            circle(x, y, radius, grad, color + "cc", 1.25);
            c.beginPath();
            c.arc(
              x,
              y,
              radius + 1,
              -Math.PI / 2,
              -Math.PI / 2 + (2 * Math.PI * (g.until - at)) / (g.until - g.hit),
            );
            c.strokeStyle = edge;
            c.lineWidth = 2;
            c.stroke();
            HUD.paint(c, g.kind === "smoke" ? "smokegrenade" : "molotov", x, y, 14, "#0f1924");
          } else if (at >= g.hit) {
            const dt = (at - g.hit) / MATCH.hz;
            if (!["last", "cut"].includes(g.method)) {
              c.globalAlpha = alpha * (1 - dt / 1.42);
              circle(x, y, 8 + 11 * dt, color + "42", color + "ba", 1.4);
              if (g.kind === "flashbang") HUD.paint(c, "star", x, y, 22, "#fff7c8");
              c.globalAlpha = 1;
            }
            if (g.kind !== "flashbang" || ["last", "cut"].includes(g.method)) circle(x, y, 3, color);
          } else {
            circle(x, y, 5.3, color, edge, 1.5);
            circle(x, y, 6.5, "#00000000", "#12181b", 1);
          }
          c.restore();
        }
      }
      const preview =
        opt.excerpt ||
        (!opt.precise && !compare && r.grenades.find((g) => g.t === t && g.i === opt.focus));
      if (preview) {
        const pts = preview.path.map((p) => xy(p.slice(1)));
        if (opt.excerpt) {
          // The annotated path is a retrospective overlay. Current effects still use the live tick.
          const pos = xy(fs[index(fs, preview.t)][preview.i + 1]);
          pts.unshift(pos);
          const end = pts.at(-1);
          trace.excerpt = { i: preview.i, t: preview.t, hit: preview.hit, start: pos, end };
          circle(...pos, 8, "#14280f", "#c8fc7a", 2);
          circle(...pos, 3, "#c8fc7a");
          circle(...end, 14, "#c8fc7a22", "#c8fc7a", 2);
        }
        line(pts, "#101419", 4, 0.85);
        line(pts, "#c4f971", opt.excerpt ? 2.7 : 2, 1, [5, 3]);
        circle(...pts.at(-1), 7, "#c4f97144", "#c4f971", 1.5);
      }
    }
    if (opt.kill)
      for (const e of r.events) {
        if (e.k !== "kill" || t < e.t || t > e.t + 1.8 * MATCH.hz || !visible(e.v)) continue;
        const at = fs[index(fs, e.t)],
          to = xy(at[e.v + 1]);
        if (e.i >= 0 && visible(e.i)) line([xy(at[e.i + 1]), to], "#ff786b", 1.6, 0.9, [5, 4]);
        cross(...to, 6, "#ff736e");
      }
    const bomb = compare
      ? null
      : r.events
          .filter((e) => e.t <= t && ["drop", "pickup", "finish_plant", "defuse"].includes(e.k))
          .at(-1);
    if (
      bomb?.pos &&
      (bomb.k === "finish_plant" || (bomb.k === "drop" && opt.side !== "CT" && !opt.solo))
    ) {
      const [x, y] = xy(bomb.pos);
      c.fillStyle = "#ff6654";
      c.fillRect(x - 11, y - 8, 22, 16);
      label(x, y, "C4", "#fff", 10);
    }
    const rad = opt.precise
      ? w < 480
        ? 6
        : 7
      : compare
        ? Math.min(9, Math.max(6, w * 0.013))
        : opt.paper
          ? 16
          : mini
            ? 8
            : Math.min(11, Math.max(8, w * 0.016));
    if (!mini) {
      // A static cap at a sampled tick is geometry evidence, never an opponent marker.
      for (const p of positions.slice().sort((a, b) => +(a.i === opt.focus) - +(b.i === opt.focus))) {
        const focus = p.i === opt.focus;
        const end = endpoint(p, m.scale, scale, opt.ray, focus);
        p.ray = end;
        if (!end) continue;
        const len = Math.hypot(end.x - p.x, end.y - p.y);
        const color = focus ? "#d6ff91" : p.color;
        const alpha = dim(p.i) ? (enemy(p.i) ? 0.52 : 0.16) : focus ? 1 : 0.85;
        if (len < rad + 1) continue;
        const start = [p.x, p.y],
          finish = [end.x, end.y];
        if (opt.ray === "facing") {
          line([start, finish], "#070d15", focus ? 4.4 : 3.5, alpha);
          line([start, finish], color, focus ? 2.4 : 1.7, alpha);
          if (!dim(p.i) || enemy(p.i)) circle(end.x, end.y, focus ? 2.7 : 1.9, color, "#0c111c", 1);
          continue;
        }
        const light = c.createLinearGradient(...start, ...finish);
        light.addColorStop(0, color);
        light.addColorStop(1, color + (end.stop ? (focus ? "ff" : "99") : "00"));
        if (end.stop) line([start, finish], "#07111d", focus ? 3.7 : 2.6, alpha * 0.52);
        line([start, finish], light, focus ? 1.85 : 1.1, alpha);
        if (end.stop && !dim(p.i)) circle(end.x, end.y, focus ? 3.4 : 1.7, color, "#101821", 1);
      }
    }
    const occupied = positions.map((p) => [p.x - rad, p.y - rad, p.x + rad, p.y + rad]);
    if (opt.precise) {
      trace.players = positions;
      trace.radius = rad;
      trace.zoom = opt.zoom || 1;
      for (const p of positions) {
        if (!p.ray) continue;
        for (const a of [0.48, 0.75, 1]) {
          const u = p.x + (p.ray.x - p.x) * a,
            v = p.y + (p.ray.y - p.y) * a;
          occupied.push([u - 4, v - 4, u + 4, v + 4]);
        }
      }
    }
    if (trace.excerpt)
      for (const [x, y] of [trace.excerpt.start, trace.excerpt.end])
        occupied.push([x - 15, y - 15, x + 15, y + 15]);
    for (const p of positions.sort((a, b) => Number(a.i === opt.focus) - Number(b.i === opt.focus))) {
      const { x, y, i, color } = p;
      if (!mini && dim(i) && !p.blind) c.globalAlpha = enemy(i) ? 0.95 : 0.52;
      if (marked(i)) circle(x, y, rad + (opt.precise ? 2.5 : 5), "#bff56744", "#cbff80", 2);
      circle(x, y, rad, p.blind ? "#fff" : color, p.blind ? color : "#0a1018", p.blind ? 3 : 1.8);
      label(x, y + 0.4, String((i % 5) + 1), "#0c1015", opt.precise ? rad + 3 : rad + 1);
      if (p.blind) HUD.flashRing(c, x, y, rad, p.blind);
      if (p.bomb && !mini) circle(x + rad - 1, y + rad - 2, opt.precise ? 2.6 : 4, "#ff6b55", "#1b1615");
      c.globalAlpha = 1;
    }
    if (compare) {
      // Screen coordinates always coincide with the sample. Near-coincident
      // traces get concentric outlines instead of displaced letter labels.
      for (const ghost of trace.clones) {
        const { x, y, slot, color, alive, blind } = ghost;
        const stacked = trace.clones.filter(
          (g) => g.slot < slot && Math.hypot(x - g.x, y - g.y) < 16,
        ).length;
        const radius = 8 + stacked * 4;
        ghost.screen = [x, y];
        if (!alive) {
          cross(x, y, 6, color);
          continue;
        }
        circle(x, y, radius, stacked ? "transparent" : color, "#0b1118", 5);
        circle(x, y, radius, "transparent", color, 3);
        if (!stacked) circle(x, y, 3, "#10151a");
        if (blind) HUD.flashRing(c, x, y, radius, blind);
      }
    }
    const compact =
      opt.declutter &&
      (trace.utility.length >= 3 ||
        r.grenades.filter((g) => g.t <= t && g.t >= t - 3 * MATCH.hz).length >= 3);
    trace.busy = !!compact;
    for (const u of trace.utility) occupied.push([u.x - 10, u.y - 10, u.x + 10, u.y + 10]);
    // In crowded passages, leave numbers and status rings on the map. Details
    // are still available through hover/focus and in the roster.
    if (!mini && !compare && (opt.name || opt.held)) {
      for (const p of [...positions].reverse()) {
        const { x, y, i, color } = p;
        const hover = opt.hover === i;
        if (
          (opt.rosterSide && r.players[i].side !== opt.rosterSide && !hover && !marked(i)) ||
          (dim(i) && !hover) ||
          x < 0 ||
          x > w ||
          y < 0 ||
          y > h
        )
          continue;
        const focused = marked(i) || hover;
        const near =
          opt.declutter && positions.some((a) => a.i !== i && Math.hypot(a.x - x, a.y - y) < rad * 4);
        const name =
          hover || (opt.name && !opt.callouts && (focused || (!compact && !near)))
            ? r.players[i].name.slice(0, 18)
            : "";
        const hand = opt.held && (hover || handTag(r, i, t, opt)) ? f[i + 1][6] : null;
        if (!name && !hand) continue;
        const size = opt.highlights && w > 650 ? (opt.precise ? 13 : 14) : 12;
        c.font = "bold " + size + "px Segoe UI, Microsoft YaHei UI, sans-serif";
        const iconWidth = hand ? HUD.shape(hand).width * 0.57 : 0;
        const l = (c.measureText(name).width + iconWidth + (hand && name ? 6 : 0)) / 2 + 5;
        let best = null;
        for (let distance = rad + 15; distance < (focused ? 115 : 54) && !best; distance += 13) {
          for (const [dx, dy] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ]) {
            const u = x + dx * (distance + l - 6),
              v = y + dy * distance;
            const box = [u - l, v - 11, u + l, v + 11];
            if (u - l <= 1 || u + l > w - 1 || v <= 12 || v >= h - 12) continue;
            if (
              !occupied.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])
            ) {
              best = [u, v];
              occupied.push(box);
              break;
            }
          }
        }
        if (!best) continue;
        const [u, v] = best;
        trace.labels.push({ i, name, hand });
        if (Math.hypot(u - x, v - y) > 31) line([[x, y], best], color, 1, 0.6);
        c.fillStyle = "#0c1520f2";
        c.beginPath();
        c.roundRect(u - l, v - 10, l * 2, 20, 5);
        c.fill();
        if (hand) {
          c.strokeStyle = color;
          c.lineWidth = 1;
          c.stroke();
          HUD.paint(c, hand, u + l - 5 - iconWidth / 2, v, 15, itemColors[utilKind[hand]] || "#fff");
        }
        if (name) label(u - (hand ? (iconWidth + 6) / 2 : 0), v, name, color, size);
      }
    }
    // Label only the selected throw. Skip congested areas rather than hiding
    // a player or moving a point away from the recorded coordinate.
    if (trace.excerpt && opt.excerptLabels) {
      const size = w < 520 ? 12 : 14;
      const padded = (x, y, half) =>
        occupied.some(
          ([l, t, r, b]) => l < x + half + 2 && r > x - half - 2 && t < y + 13 && b > y - 13,
        );
      for (const [k, [x, y]] of [trace.excerpt.start, trace.excerpt.end].entries()) {
        const name = opt.excerptLabels[k];
        c.font = "bold " + size + "px Segoe UI, Microsoft YaHei UI, sans-serif";
        const half = c.measureText(name).width / 2 + 7;
        const place = [
          [x + half + 19, y],
          [x - half - 19, y],
          [x, y + (k ? 30 : -30)],
          [x, y + (k ? -30 : 30)],
        ].find(
          ([a, b]) => a > half + 2 && a < w - half - 2 && b > 14 && b < h - 14 && !padded(a, b, half),
        );
        if (!place) continue;
        const [a, b] = place;
        c.fillStyle = "#12251cf5";
        c.beginPath();
        c.roundRect(a - half, b - 11, half * 2, 22, 5);
        c.fill();
        label(a, b, name, "#d4ffa3", size);
        occupied.push([a - half, b - 11, a + half, b + 11]);
      }
    }
    // Keep at most two lesson landmarks, always at the original map label.
    // Players, their labels and utility take priority over the teaching overlay.
    if (opt.landmarks) {
      trace.landmarks = [];
      for (const name of opt.landmarks) {
        const anchor = MATCH.callouts.find((z) => z[0] === name);
        if (!anchor) continue;
        const [x, y] = pt(anchor.slice(2));
        const size = w < 520 ? 12 : 14;
        c.font = "bold " + size + "px Segoe UI, Microsoft YaHei UI, sans-serif";
        const half = c.measureText(name).width / 2 + 6;
        if (x < half || x > w - half || y < 12 || y > h - 12) continue;
        if (
          occupied.some(
            ([l, t, r, b]) => l < x + half + 2 && r > x - half - 2 && t < y + 13 && b > y - 13,
          )
        )
          continue;
        if (trace.utility.some((u) => Math.abs(u.x - x) < half + 15 && Math.abs(u.y - y) < 26)) continue;
        c.fillStyle = "#0f1b1ce0";
        c.beginPath();
        c.roundRect(x - half, y - 11, half * 2, 22, 5);
        c.fill();
        label(x, y, name, "#d0f6a0", size);
        occupied.push([x - half, y - 11, x + half, y + 11]);
        trace.landmarks.push(name);
      }
    }
    return positions;
  }
  function inspectUtility(e) {
    const canvas = e.currentTarget;
    const near =
      canvas.view?.utility.filter(
        (u) => Math.hypot(e.offsetX - u.x, e.offsetY - u.y) < (u.active ? 18 : 12),
      ) || [];
    canvas.title = near
      .map(
        (u) =>
          `R${u.n} · ${u.owner || "未匹配"} · ${types[u.kind]} · ${u.when} 投掷${u.until ? " · 至 " + u.until : ""}`,
      )
      .join("\n");
  }
  function nearest(items, e, limit = 11) {
    let best;
    for (const p of items) {
      const d = Math.hypot(p.x - e.offsetX, p.y - e.offsetY);
      if (d <= limit) {
        best = p;
        limit = d;
      }
    }
    return best;
  }
  return { nearest, draw, index, image, interpolateYaw, endpoint, utilities, inspectUtility };
})();
