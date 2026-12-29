"use strict";
// One HLTV weekly snapshot per match date. Only the teams in the loaded fixtures are listed.
const Field = (() => {
  const hashes = {
    2394170: "321cfe8bd30501f9040a9ae0cfaca900b6db1cc6cc6ab026f56b86a5b3e20ddc",
    2394983: "b125077bb02e251fcc31a8fefa459bdbf4c5a674ef560fac6e9ea4df4be3e1f4",
    2394978: "3b820c246afc4aeacafe912aed446745786111ca19e9cee2a0eebf91c9ee2566",
    2394972: "c5462954a46273066ab565d2c05f75f86373e43dee74934386909c94aa10d859",
    2394991: "585dc788768f6100b762e4560a88ee517ded5f0939945b549934f1dfd16aa732",
    2395001: "016036e5b8c3b9229d9e09adfeeef958fd911d6e1bad54c006fa757beeda023a",
    2395002: "04f26f0f092f24fd13e7939dc56e72a3783a61872500b97b09810ed5a2363697",
    2394979: "5d30f5c0e9f01373a85417a4cb69c0ba47256167c61cbec683d1da4de47979c4",
    2393239: "c7e637b64762223570025b224f3e2e4266c2fd54f72ac7099be652700ec79dfb",
    2393238: "e6fc453acf6d65f87051422ab0cdd66b8502d9b885edf8afaa6f7806cbbb2705",
    2393236: "48b723bfccb58e469a2d5cb7940fe6d6fb1125e3d59f7bf182f15e3d47940388",
    2393240: "7e37b7b21bda9371770f6c2d14c7bbf4410122789a9aa35f7d29674aaf3d7b44",
  };
  const rankings = {
    "04-13": { Vitality: 1, NAVI: 2, FURIA: 3, Falcons: 5, Aurora: 6, MOUZ: 8, Spirit: 9 },
    "05-11": { Vitality: 1, B8: 17 },
    "06-08": { Vitality: 1, NAVI: 2, Falcons: 4, MOUZ: 7, "The MongolZ": 9, B8: 15, "9z": 21 },
    "06-15": { Spirit: 3, Falcons: 4, FURIA: 5 },
  };
  const fixtures = {
    2395002: ["06-15", "科隆", "总决赛"],
    2395001: ["06-15", "科隆", "半决赛"],
    2393240: ["04-13", "里约", "八强赛"],
    2393239: ["04-13", "里约", "B 组败者组决赛"],
    2393238: ["04-13", "里约", "B 组胜者组决赛"],
    2393236: ["04-13", "里约", "A 组胜者组决赛"],
    2394979: ["06-08", "科隆", "瑞士轮 R3 · 决胜图"],
    2394991: ["06-08", "科隆", "瑞士轮 R4"],
    2394983: ["06-08", "科隆", "瑞士轮 R3"],
    2394972: ["06-08", "科隆", "瑞士轮 R2"],
    2394978: ["06-08", "科隆", "瑞士轮 R2"],
    2394170: ["05-11", "亚特兰大", "A 组败者组决赛"],
  };
  const ids = new Map(Object.entries(hashes).map(([id, hash]) => [hash, +id]));
  function info(m) {
    const id = ids.get(m.sha);
    if (!id) return null;
    const [week, city, stage] = fixtures[id],
      rank = rankings[week];
    const [mm, dd] = week.split("-");
    const month = { "04": "april", "05": "may", "06": "june" }[mm];
    return {
      id,
      city,
      stage,
      rank,
      week: "2026-" + week,
      url: `https://www.hltv.org/ranking/teams/2026/${month}/${+dd}`,
    };
  }
  function accepts(m, limit) {
    if (!limit) return true;
    const entry = info(m);
    return (
      !!entry && [tName(m.rounds[0]), ctName(m.rounds[0])].every((team) => entry.rank[team] <= limit)
    );
  }
  const limitDefault = () => (series.some((m) => accepts(m, 10)) ? 10 : 0);
  const choose = (n) =>
    `<select class="quality" aria-label="按双方比赛周世界排名筛选">${[
      [10, "双方前 10"],
      [5, "双方前 5"],
      [0, "全部比赛"],
    ]
      .map(([v, label]) => `<option value="${v}" ${v === n ? "selected" : ""}>${label}</option>`)
      .join("")}</select>`;
  function team(m, name) {
    const n = info(m)?.rank[name];
    return esc(name) + (n ? ` <span class="rank">#${n}</span>` : "");
  }
  const stage = (m) => {
    const x = info(m);
    return x ? x.city + " · " + x.stage : esc(m.source.title);
  };
  function line(m) {
    const r = m.rounds[0];
    return `${team(m, tName(r))} vs ${team(m, ctName(r))}`;
  }
  function proof(m) {
    const x = info(m);
    return x
      ? `<a href="${x.url}" rel="noopener noreferrer" target="_blank">HLTV · ${x.week}</a>`
      : "未核实排名";
  }
  function sheet(limit) {
    Openings.stop();
    Examples.stop();
    Midgame.stop();
    const games = series
      .filter((m) => accepts(m, limit))
      .sort((a, b) => b.source.date.localeCompare(a.source.date));
    const names = new Set(games.flatMap((m) => [tName(m.rounds[0]), ctName(m.rounds[0])]));
    modal(`<h2>Mirage · ${limit ? "双方世界前 " + limit : "全部已载入比赛"}</h2>
    <p>${games.length} 场 · ${names.size} 支队伍 · ${games.reduce((s, m) => s + m.rounds.length, 0)} 回合。按比赛当周的 HLTV 世界排名筛选双方。排名仅用于选择样本，单图胜负和单局判断需单独复盘。</p>
    <div class="fixtureList">${games
      .map((m) => {
        const r = m.rounds[0],
          a = m.rounds.filter((g) => winner(g) === tName(r)).length;
        return `<section><div><b>${line(m)}</b><span>${a} – ${m.rounds.length - a}</span></div>
        <div><small>${m.source.date} · ${stage(m)} · 图 ${m.source.mapNo}</small>
        <span>${proof(m)}　<button class="chip" data-record="${series.indexOf(m)}">复盘 ↗</button></span></div></section>`;
      })
      .join("")}</div>`);
  }
  return { hashes, info, accepts, choose, limitDefault, stage, team, line, proof, sheet };
})();
