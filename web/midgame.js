"use strict";
const Midgame = (() => {
  const A = MidAnalysis;
  const colors = ["#bafa69", "#6cdcff", "#ffaf72"];
  // Notes are tied to the exact recorded map, side, round and checkpoint. The table below
  // never supplies the labels for automated group membership.
  const guides = [
    {
      id: 2394983,
      side: "T",
      title: "MOUZ · 两翼回收",
      player: "Spinx",
      at: 55,
      note: "看 1:00 的 Spinx。三局由 A 侧起步，后来分别出现在 B 后巷、A1 外和沙袋。",
      chapters: [
        [20, "开局"],
        [32, "两翼变化"],
        [45, "回收途中"],
        [55, "三种去向"],
        [70, "后续"],
      ],
      rounds: [
        [
          6,
          "三人回 B 后巷",
          "Brollan 在 1:28 附近出局。Spinx 经匪家回收，和 torzsi、xelex 在后巷会合。",
        ],
        [
          7,
          "B 侧回收到 A1 外",
          "Brollan 从 B 后巷经电视房、匪家转 A1 外。Spinx 和他先后从 A1 进入 A 点。",
        ],
        [11, "A 二楼回到中路", "Spinx 经匪家回到匪口。1:00 有四人在沙袋或匪口，Brollan 在另一侧。"],
      ],
    },
    {
      id: 2394991,
      side: "T",
      title: "NAVI · 进 A 快慢",
      player: "b1t",
      at: 37,
      note: "两局 iM 都在 1:38 左右进入下水道。到 1:18，观察 b1t 与 makazze 分别到了哪里。",
      chapters: [
        [17, "下水道"],
        [25, "初始分布"],
        [37, "A 区节奏"],
        [48, "人数变化"],
        [60, "后续"],
      ],
      rounds: [
        [
          5,
          "A 二楼停留，队友晚到",
          "b1t 在 A 二楼停留。makazze 先到 A1，Aleksib 和 w0nderful 随后从侧道回收。",
        ],
        [
          8,
          "A1 与阳台先后进点",
          "iM 在 1:28 前出局。b1t 和 makazze 分别从 A1 和阳台到 A 点，1:15 前已减员三人。",
        ],
      ],
    },
    {
      id: 2394991,
      side: "T",
      title: "Falcons · B 侧与拱门",
      player: "NiKo",
      at: 40,
      note: "1:15 两局都还没有选手出局。对照 NiKo 身边的队友数量，再看 1:00 的人数。",
      chapters: [
        [20, "开局"],
        [30, "中路"],
        [40, "去向"],
        [55, "人数差"],
        [75, "后续"],
      ],
      rounds: [
        [15, "后巷停留，等到两人会合", "NiKo 长时间在 B 后巷。1:00 kyousuke、m0NESY 与他同在后巷。"],
        [20, "三人先到拱门", "1:15 karrigan、m0NESY 和 NiKo 都在拱门。之后有三名队员在短时间内出局。"],
      ],
    },
    {
      id: 2394991,
      side: "CT",
      title: "Falcons · 中路回撤",
      player: "m0NESY",
      at: 45,
      note: "同为 Falcons 防守，m0NESY 在 1:10 分别位于超市和 A 点。回到 1:30，比较他从哪里开始移动。",
      chapters: [
        [20, "开局"],
        [25, "初始分布"],
        [35, "交火前后"],
        [45, "去向"],
        [62, "后续"],
      ],
      rounds: [
        [
          5,
          "超市停留，随后回 VIP",
          "m0NESY 经 B 小到超市，接近 0:55 才回警家。karrigan 同期从 B 点走向双拱。",
        ],
        [
          8,
          "下水道回中路，转入 A 点",
          "m0NESY 从下水道经中路到拱门，再进 A 点。karrigan 从超市经警家到 VIP。",
        ],
      ],
    },
    {
      id: 2393240,
      side: "CT",
      title: "Spirit · B 区换位",
      player: "zont1x",
      at: 65,
      note: "两局 zont1x 都从 B 点转 B 小。0:50，对比他和 magixx 之间的距离。",
      chapters: [
        [20, "开局"],
        [35, "B 小"],
        [48, "分路"],
        [65, "两人间距"],
        [76, "后续"],
      ],
      rounds: [
        [3, "B 小回到白车一侧", "zont1x 从双拱转 B 点，随后到白车一侧。magixx 在 0:48 附近进 B 二楼。"],
        [
          6,
          "B 小停留，队友在 B 点",
          "zont1x 往返下水道和 B 小，0:50 仍在 B 小。magixx 从 B 点转进 B 二楼。",
        ],
      ],
    },
    {
      id: 2395002,
      side: "CT",
      title: "Falcons · 决赛的 B 区",
      player: "karrigan",
      at: 55,
      note: "大区人数相同，细分站位并不完全相同。对照 1:30 的双拱和 B 点，再看 1:00 的 karrigan。",
      chapters: [
        [18, "开局"],
        [25, "B 区"],
        [40, "中期"],
        [55, "回撤"],
        [62, "后续"],
      ],
      rounds: [
        [7, "双拱转 B 小", "karrigan 与 kyousuke 在 B 小附近活动。1:00 karrigan 仍在 B 小。"],
        [11, "从 B 点回到警家", "karrigan 开局留在 B 点。1:00 已回到警家，此时只剩两名 CT 存活。"],
      ],
    },
  ];
  let mode = "guides",
    side = "T",
    limit,
    team = "",
    key = "",
    guide,
    group = [],
    options = [],
    picks = [],
    indices = [],
    solo = -1,
    sec = 55,
    raf = 0,
    last = 0,
    speed = 1,
    utility = true,
    context = false,
    loop = false,
    tag = "",
    manual = null;
  const countTime = (x) => (x.end - x.r.a) / x.m.hz;
  const tick = (x) => Math.min(x.end, x.r.a + Math.round(sec * x.m.hz));
  const endTime = () => (solo >= 0 ? countTime(picks[solo]) : Math.min(...picks.map(countTime)));
  const shown = () => (solo >= 0 ? [picks[solo]] : picks);
  const sideName = (x) => (x.side === "T" ? "进攻" : "防守");
  const name = (x) => `${esc(x.team)} · R${pad(x.r.n)}`;
  const branchLabel = (x) => (x.shift ? A.lanes[x.shift.lane] + "增员" : "未达阈值");
  const tip = (x) => guide?.rounds.find((v) => v[0] === x.r.n);
  const choices = (items, match) =>
    items
      .map(([k, v]) => `<option value="${esc(k)}" ${match === k ? "selected" : ""}>${esc(v)}</option>`)
      .join("");
  const teamName = (x) => x.r.players[5 - x.offset].team;
  const secTo = (x) => MatchClock.round(x);
  function available() {
    return guides.flatMap((g, idx) => {
      const rows = g.rounds.map(([n]) =>
        A.rows().find((x) => x.m.sha === Field.hashes[g.id] && x.r.n === n && x.side === g.side),
      );
      if (
        !rows.every(
          (x) =>
            x?.valid &&
            x.key === rows[0].key &&
            Field.accepts(x.m, limit) &&
            x.players.some((p) => p.name === g.player),
        )
      )
        return [];
      return [{ ...g, idx, rows }];
    });
  }
  // Prefer a common opening lane with identifiable positions at both comparison times.
  function initialPlayers(list, at) {
    const groups = list.map((x) => [A.snapshot(x, x.r.a + 25 * hz), A.snapshot(x, x.r.a + at * hz)]);
    const candidates = [0, 1, 2]
      .filter((l) => list.every((x) => x.from.includes(l)))
      .map((l) => {
        const byTeam = new Map();
        list.forEach((x, k) => {
          if (!byTeam.has(x.team)) byTeam.set(x.team, []);
          byTeam.get(x.team).push(k);
        });
        const ids = [];
        let score = 0;
        for (const indexes of byTeam.values()) {
          let best = -1,
            chosen;
          const first = list[indexes[0]];
          for (const [i, p] of first.players.entries()) {
            if (first.from[i] !== l) continue;
            const indices = indexes.map((k) =>
              list[k].players.findIndex((u, j) => u.name === p.name && list[k].from[j] === l),
            );
            if (indices.includes(-1)) continue;
            const value = indexes.reduce((n, k, j) => {
              const [a, b] = groups[k].map((s) => s.at[indices[j]]);
              return n + Number(a !== "未标区") + 2 * Number(b !== "出局" && b !== "未标区");
            }, 0);
            if (value > best) {
              best = value;
              chosen = indices;
            }
          }
          if (!chosen) return null;
          indexes.forEach((k, i) => (ids[k] = chosen[i]));
          score += best;
        }
        const places = groups.map((g, k) => g[1].at[ids[k]]);
        return { ids, score: score * 10 + new Set(places).size };
      })
      .filter(Boolean);
    return candidates.sort((a, b) => b.score - a.score)[0]?.ids;
  }

  function init(list, subject, at) {
    stop();
    solo = -1;
    picks = list;
    const player = subject || picks[0]?.players[0]?.name;
    const lane = picks[0]?.from[picks[0].players.findIndex((p) => p.name === player)];
    indices = picks.map((x) => {
      const i = x.players.findIndex((p) => x.team === picks[0].team && p.name === player);
      return i < 0 ? Math.max(0, x.from.indexOf(lane)) : i;
    });
    sec = list.length ? Math.min(at, endTime()) : 0;
    if (list.length && !subject) indices = initialPlayers(list, sec) ?? indices;
  }
  function preset(g) {
    guide = g;
    group = g.rows;
    side = g.side;
    tag = "";
    team = "";
    manual = null;
    init(g.rows, g.player, g.at);
  }
  function populate(seed, player) {
    mode = "auto";
    guide = null;
    manual = null;
    tag = "";
    options = A.groups(limit, side, team);
    group = options.find((xs) => xs[0].key === (seed?.key ?? key)) ?? options[0] ?? [];
    if (seed && !group.includes(seed)) {
      group = [seed];
      manual = seed;
    }
    key = group[0]?.key || "";
    init(
      group.length ? A.representatives(group, seed) : [],
      player,
      seed ? Math.min(42, countTime(seed)) : 50,
    );
    if (manual) solo = 0;
  }
  function open(link) {
    limit ??= Field.limitDefault();
    if (link) {
      const { r, i } = link;
      limit = link.limit ?? limit;
      side = r.players[i].side;
      const seed = A.rows().find((x) => x.r === r && x.side === side);
      if (seed) {
        team = "";
        if (!Field.accepts(seed.m, limit)) limit = 0;
        populate(seed, r.players[i].name);
      }
    } else if (!picks.length && mode === "guides") {
      const g = available()[0];
      if (g) preset(g);
      else populate();
    }
    render();
  }
  function render() {
    stop();
    const root = $("#midgame");
    const guided = mode === "guides";
    const names = [
      ...new Set(
        A.rows()
          .filter((x) => x.valid && x.side === side && Field.accepts(x.m, limit))
          .map((x) => x.team),
      ),
    ].sort();
    root.innerHTML = `<div class="courseTop">
     <h1>中期战术</h1><div class="segments">${[
       ["guides", "精选对照"],
       ["auto", "自动分组"],
     ]
       .map(([k, v]) => `<button data-mmode="${k}" class="${mode === k ? "on" : ""}">${v}</button>`)
       .join("")}</div>
     ${Field.choose(limit)}<button class="chip" data-mrank>选样与排名</button><button class="chip" data-mhelp>如何归类？</button></div>
     ${
       guided
         ? `<div class="families">${available()
             .map(
               (g) =>
                 `<button data-mguide="${g.idx}" class="${guide.idx === g.idx ? "on" : ""}"><small class="${g.side}">${g.side}</small> ${g.title}</button>`,
             )
             .join("")}</div>`
         : `<div class="courseFilters">
      <div class="segments">${["T", "CT"].map((k) => `<button data-mside="${k}" class="${side === k ? "on" : ""}">${k === "T" ? "T 进攻" : "CT 防守"}</button>`).join("")}</div>
      <select id="mTeam" aria-label="筛选同一支队伍">${choices([["", "跨队伍"], ...names.map((k) => [k, k])], team)}</select>
      <select id="mGroup" aria-label="开局分布及双方经济">${manual ? '<option value="">当前回合 · 单独查看</option>' : ""}${choices(
        options.map((xs) => {
          const x = xs[0];
          return [
            x.key,
            `${A.label(x.base)}　T ${economy[x.r.buy.T]} / CT ${economy[x.r.buy.CT]} · ${xs.length} 回合`,
          ];
        }),
        manual ? "" : key,
      )}</select>
      <span>${options.length} 组 · ${options.flat().length} 回合</span>
      </div>`
     }
     <div id="mBody"></div>`;
    root.onclick = handle;
    root.onchange = change;
    const activeGuide = root.querySelector(".families .on");
    if (activeGuide) {
      const parent = activeGuide.parentElement;
      if (activeGuide.getBoundingClientRect().right > parent.getBoundingClientRect().right)
        parent.scrollLeft =
          activeGuide.getBoundingClientRect().left - parent.getBoundingClientRect().left - 6;
    }
    body();
  }
  function tabs() {
    if (guide || manual) return "";
    const values = ["A 侧增员", "中路增员", "B 侧增员", "未达阈值"];
    const available = group.filter((x) => tag === "" || A.branch(x) === +tag);
    return `<div class="mCatalog">
      <div class="mFilters">${[["", "全部"], ...values.map((v, i) => [String(i), v])]
        .map(([k, v]) => {
          const size = group.filter((x) => k === "" || A.branch(x) === +k).length;
          return `<button class="chip ${k === tag ? "on" : ""}" data-mbranch="${k}" ${size ? "" : "disabled"}>${v} · ${size}</button>`;
        })
        .join("")}</div>
      <div class="mRail">${available
        .map(
          (
            x,
          ) => `<button class="mChoice ${picks.includes(x) ? "on" : ""}" data-mpick="${group.indexOf(x)}">
        <strong>${name(x)}</strong><span>vs ${esc(teamName(x))} · ${branchLabel(x)}</span></button>`,
        )
        .join("")}</div>
     </div>`;
  }
  function body() {
    stop();
    const el = $("#mBody");
    const savedScroll = $(".mRail")?.scrollLeft || 0;
    if (!picks.length) {
      el.innerHTML =
        '<article class="panel noPair"><h2>当前条件下没有可对照的两局</h2><p>需要双方经济档位、己方开局大区人数相同。可切换队伍或排名范围。</p><button class="primary" data-mreset>看全部队伍</button></article>';
      return;
    }
    const x = picks[solo < 0 ? 0 : solo],
      end = endTime();
    sec = Math.min(sec, end);
    const info = guide
      ? guide.note
      : manual
        ? "该回合没有满足当前条件的同组对照，保留单局与五人轨迹。"
        : "增员指 1:30 起，某大区连续两秒至少 3 人且多于开局基准。点选上方回合，最多叠加三局。";
    const chapters = guide?.chapters ?? [
      [20, "开局"],
      [25, "中期起点"],
      [40, ""],
      [55, ""],
      [70, ""],
      [85, ""],
    ];
    el.innerHTML =
      tabs() +
      `<div class="courseGrid"><article class="panel courseMap">
    <div class="courseBar"><strong id="mHeading"></strong><span>${x.side} · ${esc(economy[x.r.buy[x.side]])} 对 ${esc(economy[x.r.buy[x.side === "T" ? "CT" : "T"]])}</span></div>
    <div class="scene"><canvas id="mMap" aria-label="中期走位对照雷达"></canvas></div>
    <div class="courseBar mChapters">${chapters
      .filter(([s]) => s <= end)
      .map(([s, name]) => `<button class="chip" data-mseek="${s}">${secTo(s)} ${name}</button>`)
      .join("")}</div>
    <div class="courseBar switches">
      <label><input type="checkbox" id="mContext" ${context || solo >= 0 ? "checked" : ""} ${solo >= 0 ? "disabled" : ""}>显示双方</label>
      <label><input type="checkbox" id="mUtility" ${utility ? "checked" : ""}>双方道具</label>
      <label><input type="checkbox" id="mLoop" ${loop ? "checked" : ""}>循环中期</label>
      <span>${solo < 0 ? "叠加至最早下包或结束" : x.r.plant ? "单局 · 截至下包" : "单局 · 未下包"}</span>
    </div>
    <div class="coursePlayer">
       <button class="primary" id="mPlay" aria-label="播放或暂停">${icon("play")}</button><b id="mClock"></b>
       <input id="mSeek" aria-label="中期时间" type="range" min="0" step="0.015625" max="${end}" value="${sec}">
       <span>${secTo(end)}</span><select id="mSpeed" aria-label="中期倍速">${choices(
         [0.5, 1, 2, 4].map((v) => [v, v + "×"]),
         speed,
       )}</select>
    </div></article>
    <aside class="courseSide">
     <div class="summaryBox"><div class="split"><h2>${manual ? "单局中期" : A.label(x.base)}</h2>
        ${solo >= 0 && !manual ? '<button class="chip" data-mback>返回叠加</button>' : `<span>${guide ? esc(x.team) + " vs " + esc(teamName(x)) : group.length + " 回合"}</span>`}
     </div><p>${info}</p></div>
     ${solo >= 0 ? single(x) : picks.map((y, k) => card(y, k)).join("")}
    </aside></div>`;
    if ($(".mRail")) $(".mRail").scrollLeft = savedScroll;
    $("#mSeek").oninput = (e) => {
      stop();
      sec = +e.target.value;
      draw();
    };
    $("#mMap").onpointermove = Radar.inspectUtility;
    for (const track of $$("#midgame .mTrack")) {
      track.oninput = () => {
        stop();
        syncPlayer(solo, +track.dataset.track);
        sec = +track.value;
        draw();
      };
      track.onpointermove = (e) => {
        const rect = track.getBoundingClientRect();
        const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * countTime(x);
        const snap = A.snapshot(x, x.r.a + Math.round(s * hz));
        track.title = secTo(s) + " · " + snap.at[+track.dataset.track];
      };
    }
    draw();
  }
  function card(x, k) {
    const title = tip(x)?.[1] ?? branchLabel(x);
    return `<section class="panel mCard" style="--mark:${colors[k]}">
      <div class="split"><strong><i></i>${guide ? "R" + pad(x.r.n) : name(x)} · ${title}</strong>
         <div><button class="chip" data-msolo="${k}">看五人</button> <button class="chip" data-mview="${k}">复盘 ↗</button></div>
      </div>
      <div class="mFlow" id="mFlow${k}"></div>
      <div class="mPeople">${x.players.map((p, j) => `<button data-mcard="${k}" data-mperson="${j}"><b>${esc(p.name)}</b><span></span></button>`).join("")}</div>
      ${guide ? "" : `<small>${Field.stage(x.m)} · vs ${esc(teamName(x))} · ${x.shift ? secTo((x.shift.t - x.r.a) / x.m.hz) + " " + title : "没有新增集中区"}</small>`}
    </section>`;
  }
  // Color the exact interval for each sampled area. Never stretch a gap over the next visit.
  function bands(x, j) {
    const { m, r, offset, end } = x;
    const stops = [];
    let last;
    for (const f of r.frames) {
      if (f[0] >= end) break;
      const p = f[1 + offset + j],
        lane = A.lane(m.zones[p[10]]);
      const color = p[4] ? (["#ffb56a", "#b6e777", "#64c8fb"][lane] ?? "#6a7786") : "#262c36";
      if (last !== color) {
        const at = (((f[0] - r.a) / (end - r.a)) * 100).toFixed(3) + "%";
        if (last) stops.push(last + " " + at);
        stops.push(color + " " + at);
        last = color;
      }
    }
    if (stops.length === 1) stops.push(last + " 100%");
    return `<input class="mTrack" data-track="${j}" type="range" min="0" step="0.015625" max="${countTime(x)}" aria-label="${esc(x.players[j].name)} 区域时间线" style="background:linear-gradient(to right,${stops.join(",")})">`;
  }
  function syncPlayer(k, i) {
    const player = picks[k].players[i].name;
    picks.forEach((x, j) => {
      const idx = x.players.findIndex((p) => p.name === player);
      if (x.team === picks[k].team && idx >= 0) indices[j] = idx;
    });
  }

  function single(x) {
    return `<section class="panel mSingle">
    <div class="split"><strong>${name(x)} vs ${esc(teamName(x))}</strong>
      <button class="chip" data-mview="${solo}">原局复盘 ↗</button></div>
    <p>${tip(x)?.[2] ?? Field.stage(x.m) + " · " + esc(x.m.source.date)}</p>
    <div class="mKey"><b>区域时间线</b><span>A 侧</span><span>中路</span><span>B 侧</span><span>其他</span><span>出局</span></div>
    <div class="mRoster">${x.players
      .map(
        (p, j) => `<div class="mRow"><button class="${x.side}" data-mcard="${solo}" data-mperson="${j}">
      <span class="num">${j + 1}</span><strong>${esc(p.name)}</strong><span class="mNow"></span><span class="mHeld"></span>
    </button>${bands(x, j)}</div>`,
      )
      .join("")}</div>
    <h3>中期节点</h3><div class="mEvents">${A.events(x)
      .map(
        (e) =>
          `<button class="chip" data-mseek="${(e.t - x.r.a) / x.m.hz}"><b>${secTo((e.t - x.r.a) / x.m.hz)}</b> ${e.label}</button>`,
      )
      .join("")}</div>
    <div class="proof">${Field.stage(x.m)} · ${Field.line(x.m)}　${Field.proof(x.m)}</div>
    </section>`;
  }
  function draw() {
    if (page !== "midgame" || !$("#mMap")) return;
    const layers = shown().map((x) => {
      const k = picks.indexOf(x),
        i = x.offset + indices[k],
        t = tick(x);
      return { r: x.r, slot: k, i, color: colors[k], t, from: Math.min(t, x.r.a + 20 * x.m.hz) };
    });
    const first = layers[0];
    const same = shown().every(
      (x) =>
        x.team === picks[0].team &&
        x.players[indices[picks.indexOf(x)]].name === picks[0].players[indices[0]].name,
    );
    const name =
      solo >= 0
        ? picks[solo].players[indices[solo]].name
        : same
          ? picks[0].players[indices[0]].name
          : "各队选手";
    $("#mHeading").textContent =
      solo >= 0 ? name + " · 单局五人" : name + " · " + picks.length + " 条轨迹";
    $("#mClock").textContent = secTo(sec);
    $("#mSeek").value = sec;
    for (const b of $$("#mBody [data-mseek]"))
      b.classList.toggle("on", Math.abs(+b.dataset.mseek - sec) < 0.1);
    for (const x of shown()) {
      const k = picks.indexOf(x),
        t = tick(x),
        now = A.snapshot(x, t),
        j = indices[k];
      if (solo < 0) {
        const start = A.snapshot(x, x.r.a + Math.min(25, sec) * hz);
        const s = sec >= 25 ? `1:30 ${esc(start.at[j])} → ` : "";
        $("#mFlow" + k).innerHTML =
          `<strong>${esc(x.players[j].name)}</strong> ${s}<b>${esc(now.at[j])}</b><span>${now.f.filter((f) => f[4] > 0).length} 人存活</span>`;
      }
      const buttons = $$('#midgame [data-mcard="' + k + '"]');
      buttons.forEach((b, index) => {
        b.classList.toggle("on", index === j);
        const f = now.f[index];
        b.classList.toggle("mOut", !f[4]);
        const z = now.at[index];
        const zone = b.querySelector(solo < 0 ? "span" : ".mNow");
        if (zone.textContent !== z) zone.textContent = z;
        if (solo >= 0) {
          const track = b.nextElementSibling;
          track.value = sec;
          track.setAttribute("aria-valuetext", secTo(sec) + " " + z);
          const kit = b.querySelector(".mHeld");
          const stamp = String(f[4] > 0) + f[6] + f[11] + f[9];
          if (kit.dataset.stamp !== stamp) {
            kit.dataset.stamp = stamp;
            kit.innerHTML = !f[4]
              ? ""
              : `<span title="手持 ${esc(heldName(f[6]))}">${HUD.glyph(f[6])}</span>${f[9] ? " C4 " : ""}${itemBadge(f[11])}`;
          }
        }
      });
    }
    Radar.draw($("#mMap"), first.r, first.t, {
      side: "all",
      focus: first.i,
      overlay: solo < 0 ? layers : undefined,
      context,
      utility,
      route: true,
      kill: solo >= 0,
      held: solo >= 0,
      declutter: true,
      ray: "off",
      traceStart: first.r.a + 20 * hz,
    });
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    if ($("#mPlay")) $("#mPlay").innerHTML = icon("play");
  }
  function play(now) {
    sec += (speed * Math.max(0, now - last)) / 1000;
    last = now;
    if (sec >= endTime()) {
      if (!loop) {
        sec = endTime();
        draw();
        stop();
        return;
      }
      sec = 25;
    }
    draw();
    raf = requestAnimationFrame(play);
  }
  function change(e) {
    const b = e.target;
    if (b.id === "mSeek" || b.classList.contains("mTrack")) return;
    if (b.id === "mSpeed") {
      speed = +b.value;
      return;
    }
    if (b.id === "mLoop") {
      loop = b.checked;
      return;
    }
    if (b.id === "mUtility") {
      utility = b.checked;
      draw();
      return;
    }
    if (b.id === "mContext") {
      context = b.checked;
      draw();
      return;
    }
    if (b.id === "mTeam") team = b.value;
    else if (b.id === "mGroup") key = b.value;
    else if (b.classList.contains("quality")) {
      limit = +b.value;
      team = "";
      const list = available();
      if (mode === "guides" && list.length) {
        preset(list.find((x) => x.idx === guide.idx) ?? list[0]);
        render();
        return;
      }
    } else return;
    populate();
    render();
  }
  function handle(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset;
    if (b.id === "mPlay") {
      if (raf) return stop();
      if (sec >= endTime()) sec = Math.min(25, endTime());
      b.innerHTML = icon("pause");
      last = performance.now();
      raf = requestAnimationFrame(play);
      return;
    }
    stop();
    if (a.mrank != null) return Field.sheet(limit);
    if (a.mhelp != null)
      return modal(`<h2>如何对照中期</h2>
     <p>精选对照由人工挑选同队、同图、同阵容的片段。点任意选手，同队同名的其他回合同步切换。线路从 1:35 开始，叉号表示出局。单局可查看双方、五人当帧装备和原始回合。拖动名字下的色带可同时选人和跳转。灰色包括双方出生区和无报点的时刻。</p>
     <p>自动分组以每方每回合为一个样本。按 1:45–1:31 每人累计停留最久的大区决定开局分布。至少三秒、无并列，1:30 己方仍有五人，下包前或回合结束前有至少四十五秒。对手可提前减员。双方经济档位、阵营和开局分布都相同且至少两局才列入。</p>
     <p>${A.zones.map((list, i) => "<b>" + A.lanes[i] + "</b>　" + list.join("、")).join("<br>")}。出生点及未标区不计。大区人数相同只表示分布相近。</p>
     <p> 1:30 后每半秒取样。一个区域连续五次人数都高于开局基准，且至少三人，标记首段的起点。只记最早符合条件的区域。「未达阈值」也可能有换位或转点。自动选样优先覆盖不同变化和队伍，未按胜负排序。自动聚焦尽量选开局同一区且在对照时刻有明确位置的选手，允许手动调整。</p>
     <p>单局节点显示 1:30 后首次出局、首次拾包、增员片段及同队至少两人、五秒内至少三次投掷的最密集窗口。样本截至下包或判胜。时间来自赛后实录，无法据此确认语音和主观意图。</p>`);
    if (a.mmode === "guides" || a.mguide != null) {
      const choices = available();
      if (choices.length) {
        mode = "guides";
        preset(choices.find((x) => x.idx === +a.mguide) ?? choices[0]);
        render();
      } else modal("<p>当前数据缺少已校验的精选片段。可以在自动分组中查看可用回合。</p>");
      return;
    }
    if (a.mmode === "auto" || a.mside || a.mreset != null) {
      side = a.mside || side;
      team = "";
      key = guide?.rows[0].key || "";
      if (a.mreset != null) limit = 0;
      populate();
      render();
      return;
    }
    if (a.mseek != null) {
      sec = Math.min(endTime(), +a.mseek);
      draw();
      return;
    }
    if (a.mview != null) {
      const k = +a.mview,
        x = picks[k];
      return seeRecord(x.m, x.r, tick(x), x.offset + indices[k]);
    }
    if (a.mperson != null) {
      syncPlayer(+a.mcard, +a.mperson);
      draw();
      return;
    }
    if (a.msolo != null) {
      solo = +a.msolo;
      body();
      return;
    }
    if (a.mback != null) {
      solo = -1;
      body();
      return;
    }
    if (a.mbranch != null) {
      tag = a.mbranch;
      const xs = group.filter((x) => tag === "" || A.branch(x) === +tag);
      init(A.representatives(xs), null, sec);
      body();
      return;
    }
    if (a.mpick != null) {
      const x = group[+a.mpick],
        k = picks.indexOf(x);
      if (k >= 0 && picks.length > 1) {
        picks.splice(k, 1);
        indices.splice(k, 1);
      }
      if (k < 0) {
        if (picks.length === 3) {
          picks.pop();
          indices.pop();
        }
        const same = picks.findIndex((y) => y.team === x.team);
        const i =
          same >= 0
            ? x.players.findIndex((p) => p.name === picks[same].players[indices[same]].name)
            : x.from.indexOf(picks[0].from[indices[0]]);
        picks.push(x);
        indices.push(Math.max(0, i));
      }
      solo = -1;
      body();
      return;
    }
  }
  window.addEventListener("resize", draw);
  return { stop, open, draw };
})();
