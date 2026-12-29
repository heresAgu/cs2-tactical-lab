"use strict";
const Examples = (() => {
  // Per-player highlights are indexed by the verified lineup in this exact recording.
  // Seconds are scrub points, not inferred orders. Never transfer the notes by round number alone.
  const hashes = Field.hashes;
  const teams = {
    Spirit: "donk magixx sh1ro tN1R zont1x",
    Falcons: "karrigan kyousuke m0NESY NiKo TeSeS",
    FURIA: "FalleN KSCERATO molodoy YEKINDAR yuurih",
    Aurora: "MAJ3R soulfly Wicadia woxic XANTARES",
    Vitality: "apEX flameZ mezii ropz ZywOo",
    B8: "alex666 esenthial kensizor npl s1zzi",
    NAVI: "Aleksib b1t iM makazze w0nderful",
    MOUZ: "Brollan Spinx torzsi xelex xertioN",
    "9z": "dgt HUASOPEEK luchov max meyern",
  };
  // Freeze lineups by recording. Rio and Cologne have different rosters and aliases.
  const lineups = {
    2393238: { MOUZ: "Brollan Jimpphat Spinx torzsi xertioN" },
    2393240: { MOUZ: "Brollan Jimpphat Spinx torzsi xertioN", Spirit: "donk magixx SH1R0 tN1R zont1x" },
  };
  function cues(r, actions, offset, id) {
    const players = r.players.slice(offset, offset + 5);
    const order = (lineups[id]?.[players[0].team] ?? teams[players[0].team])?.split(" ");
    if (
      !order ||
      actions.length !== 5 ||
      new Set(players.map((p) => p.name)).size !== 5 ||
      players.some((p) => !order.includes(p.name))
    )
      return null;
    return players.map((p, k) => {
      const i = k + offset;
      const [approx, label] = actions[order.indexOf(p.name)];
      const target = r.a + approx * hz;
      const points = [
        ...p.route.map(([t]) => t),
        ...r.grenades.filter((g) => g.i === i).map((g) => g.t),
        ...r.events.filter((e) => e.i === i && e.k === "pickup").map((e) => e.t),
      ];
      const closest = points.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
      return [
        Math.abs(closest - target) <= 0.08 * hz ? (closest - r.a) / hz : Math.round(approx * hz) / hz,
        label,
      ];
    });
  }
  const plays = [
    [
      2395002,
      7,
      "CT · B 区开局",
      "两人经 B 点转双拱",
      4,
      23,
      13.5,
      "看 1:45 时两名 B 区队员的位置。karrigan 留在双拱，kyousuke 继续到 B 小。对比 Spirit 的白车分站。",
      [
        [10, "经超市和 B 点到双拱，停留至 1:23 附近"],
        [12.5, "先到双拱，继续走到 B 小"],
        [13.91, "从 VIP 投向沙袋，随后仍在窗口一带"],
        [8.62, "经 A 点到拱门，前后两次投向中路"],
        [9.84, "留 A 点，开局道具先后落在 A1 和 A 二楼"],
      ],
      "CT",
    ],
    [
      2395001,
      20,
      "CT · B 区开局",
      "一人白车，一人 B 小",
      4,
      23,
      14,
      "两名 B 区队员同经超市，约 1:45 分开。对比 Falcons 的双拱开局，观察白车一侧何时开始投掷。",
      [
        [15.38, "从警亭进 A 点，短暂到匪跳后返回"],
        [12.66, "从 B 点到白车，先后两次投向 B 二楼"],
        [14.75, "开局在 VIP，随后经丛林到拱门口"],
        [9.72, "在 A 区连续投掷，随后靠近匪跳"],
        [12.5, "从 B 点走双拱进 B 小，约 1:34 回双拱"],
      ],
      "CT",
    ],
    [
      2394979,
      8,
      "CT · B 区开局",
      "经小黑屋回到 B 区",
      4,
      24,
      15.5,
      "Aleksib 先到 B 点，w0nderful 从 VIP 经小黑屋进入 B 小。观察两人相隔多久到达 B 点。",
      [
        [15.25, "经超市进 B，往返白车，投掷落在 B 二楼"],
        [18, "在 A 点停留，第二次投掷落在匪跳"],
        [8.34, "先在 VIP 投向沙袋， 1:36 后转丛林"],
        [13.88, "A 点与 A2 楼下之间移动，短暂到阳台"],
        [14.62, "经 VIP、小黑屋到 B 小，约 1:32 进入 B 点"],
      ],
      "CT",
    ],
    [
      2393239,
      6,
      "CT · B 区开局",
      "一人从 B 回超市，一人从 VIP 转 B 小",
      4,
      23,
      16,
      "对照 NAVI 的走法。Wicadia 更早进 B 小，MAJ3R 在 B 点完成一次投掷后返回超市。",
      [
        [12.69, "经超市进 B 点，投向 B 二楼后回到超市"],
        [8.75, "从 A 点转 A2 楼下，随后在两处往返"],
        [8.88, "从 VIP 转 B 小，约 1:33 进入匪口"],
        [12.75, "从 A 点退到警亭，短暂回警家"],
        [15.75, "离开 VIP 进丛林，随后投向 A 二楼"],
      ],
      "CT",
    ],
    [
      2395002,
      13,
      "B 小夹 B",
      "手枪局，三人 B 小与二楼会合",
      41,
      65,
      59.25,
      "两路进入 B 点的记录只差约 0.1 秒。对照 TeSeS 提前到二楼与 karrigan 后到的时间差。",
      [
        [59, "后巷两次投闪，经二楼进 B 并下包"],
        [59.12, "匪口转 B 小，从双拱进入 B 点"],
        [49.5, "电视房回侧道，经匪口转 B 小"],
        [48.62, "从匪口经中路进 B 小，约 1:02 出局"],
        [52.67, "较早进入 B 二楼，等待至 1:03 后投掷"],
      ],
    ],
    [
      2393239,
      23,
      "B 小夹 B",
      "三人二楼，两人中路转 B 小",
      36,
      59,
      51.75,
      "woxic 在 B 小先出局，XANTARES 随后到位。看 B 二楼三人进入 B 点时，B 小还剩几个人。",
      [
        [49.7, "第三个到 B 二楼，投向 B 点后跟入下包"],
        [51.25, "最早到二楼，先进入 B 点再走双拱"],
        [52.38, "后巷停留后进二楼，第二个进 B 点"],
        [38, "从侧道经匪口到 B 小，约 1:09 出局"],
        [47.5, "经沙袋、中路转 B 小，留在 B 小一侧"],
      ],
    ],
    [
      2393238,
      18,
      "B 二楼集结",
      "全枪，五人经后巷到二楼",
      18,
      36,
      26.25,
      "对比 Vitality 的手枪局。两队最早到 B 点的时间接近，FURIA 从第一人到第二人却隔了六秒多。",
      [
        [32.12, "后巷两次投掷，第二个进 B 点并下包"],
        [25.75, "最早从后巷进二楼，率先到 B 点"],
        [22.5, "最后到后巷，投向超市，再跟到二楼"],
        [24.03, "从后巷上二楼，投掷落在白车"],
        [22.98, "第二个到二楼，投掷落在 B 点"],
      ],
    ],
    [
      2393236,
      13,
      "B 二楼集结",
      "手枪，四人先后到 B 点",
      15,
      36,
      27.25,
      "ZywOo 最早进 B 点。对比 FURIA 的全枪局，留意前排到了 B 点时，已在身边的队友有几人。",
      [
        [26.75, "第二个上二楼，第三个到 B 点并下包"],
        [25.5, "从二楼出闪，紧接 ZywOo 到 B 点"],
        [18.23, "最先到后巷，连续三次投掷后再上二楼"],
        [23.48, "在二楼投向 B 点，第四个进点"],
        [25.38, "最先进入二楼，随后率先到 B 点"],
      ],
    ],
    [
      2393238,
      8,
      "B 二楼集结",
      "四人二楼，一人后转下水道",
      18,
      43,
      30.5,
      "Spinx 约 1:43.5 已经到 B 二楼，却比 Brollan 晚进入 B 点。早到二楼和先到包点是两个时间。",
      [
        [28.88, "第二个到二楼，先进入 B 点"],
        [22.25, "从后巷跟入二楼，约 1:24 出局"],
        [11.5, "最早到二楼，经白车到 B 点和沙发"],
        [29.5, "从后巷两次投闪，经二楼到白车，后续下包"],
        [41.25, "匪口回收经后巷转下水道，没有上二楼"],
      ],
    ],
    [
      2393238,
      17,
      "A1 配二楼",
      "三人二楼，一人从 A1 先到",
      17,
      38,
      27.5,
      "A1 的 FalleN 先进入 A 点，A 二楼三人在约两秒内先后到阳台。对比同队科隆第 11 回合的单人二楼。",
      [
        [24.88, "从 A1 外进坡口，最早到 A 点"],
        [27.22, "第三个到阳台，约 1:25 出局"],
        [25.88, "第二个到阳台，进点后走警亭"],
        [20.94, "从匪口回侧道投掷，经匪家晚到 A1"],
        [25.38, "首个到阳台，随后进入包点下包"],
      ],
    ],
    [
      2393236,
      16,
      "A1 配二楼",
      "四人 A1，二楼从阳台进点",
      15,
      34,
      23.5,
      "这局完成了下包，最终由 Falcons 获胜。对照 ropz 到阳台时，A1 一侧还剩几人。",
      [
        [25.38, "A1 外连续投掷后从坡口进点下包"],
        [19.62, "先到 A1，经过匪跳到跳台"],
        [20.62, "从 A1 最早进入 A 点，短暂到匪跳"],
        [22.38, "独自留在 A 二楼，走阳台进点"],
        [17.62, "从 A 二楼回 A1 外，进入 A1 后先出局"],
      ],
    ],
    [
      2393236,
      8,
      "CT · B 区开局",
      "双人 B 小，VIP 回补 B 点",
      5,
      25,
      14,
      "与 Falcons 的双拱对比。两人都继续进了 B 小，mezii 经 VIP、警家和超市，在 1:38 到 B 点。",
      [
        [8.44, "从 VIP 先后投向下水道与匪口"],
        [9.77, "留在 A 点，投掷主要落在 A1"],
        [17, "开局与 apEX 同在 VIP，绕回警家后转 B 点"],
        [12.12, "经超市到双拱，先进入 B 小"],
        [12.88, "跟随 ropz 转 B 小，约 1:35 回双拱"],
      ],
      "CT",
    ],
    [
      2393240,
      9,
      "中路夹 A",
      "A1 先到，拱门后到",
      21,
      45,
      33.25,
      "Jimpphat 到达 A 点约六秒后，Brollan 从拱门口进入。对比 NAVI 同一类走法的两路时间差。",
      [
        [33.25, "从中路走拱门，第二个到 A 点"],
        [27.12, "从 A1 率先到 A 点，短暂退回 A1"],
        [31, "从后巷转下水道，进入 VIP 下"],
        [42.88, "匪口经沙袋走拱门，跟入包点下包"],
        [10.25, "最早从匪口进中路，约 1:34 出局"],
      ],
    ],
    [
      2393240,
      15,
      "A1 配二楼",
      "先掉一人，随后下包",
      14,
      43,
      26,
      "对照第 21 回合的 1:29。两局的 zont1x 都还在二楼，这次 donk 已出局，tN1R 先到 A 点。",
      [
        [17.38, "率先进入 A1，约 1:32 出局"],
        [27.5, "在 A1 外投向跳台，第三个进入包点并下包"],
        [26, "从二楼折返 A1，紧随 tN1R 进入 A 点"],
        [25.62, "第二个进 A1，率先进入 A 点"],
        [27, "A 二楼连续投掷后到阳台，短暂退回再进"],
      ],
    ],
    [
      2393240,
      21,
      "A1 配二楼",
      "同队再走，五人均到包点",
      14,
      43,
      26,
      "与第 15 回合对照。donk 更早到 A1 并率先进点。两局投掷节奏相似，这一次由 SH1R0 下包。",
      [
        [25.5, "较早进入 A1，最早到达 A 点"],
        [27.12, "A1 外投向跳台，最后入 A1，经匪跳到包点"],
        [30.75, "经二楼折返 A1，第三个到 A 点并下包"],
        [26.38, "从 A1 跟在 donk 后面进入 A 点"],
        [29.25, "在二楼连续投掷，最后经阳台到包点"],
      ],
    ],
    [
      2395001,
      9,
      "B 二楼集结",
      "A1 回收，二楼三人进点",
      48,
      81,
      73.5,
      "两名从 A 区回收的选手先后到 B 二楼。对照他们的位置与 sh1ro 的到位时间，中路两人没有一起走二楼。",
      [
        [50.38, "侧道回匪口，转 B 小后出局"],
        [62.88, "匪口转 B 小，后续进入小黑屋"],
        [65.12, "中路折返经电视房到二楼，最后入点下包"],
        [71.25, "A1 外回收，经下水道返回后巷，最早进 B"],
        [73.38, "从 A1 经匪家回收，最后到二楼，第二个进 B"],
      ],
    ],
    [
      2395002,
      11,
      "A1 配二楼",
      "A1 先入，二楼晚到阳台",
      42,
      65,
      58.75,
      "KSCERATO 到 A 点约 13 秒后，yuurih 才到阳台。YEKINDAR 仍在另一侧，不能把这一局归成五人一起进 A。",
      [
        [57.75, "从中路经侧道回收，第三个从 A1 到 A 点并下包"],
        [46, "较早到 A1，率先进入 A 点再转跳台"],
        [48.88, "从 A1 外跟到包点，随后连续投掷"],
        [48.38, "下水道回后巷，A 点推进时仍在电视房一带"],
        [58.62, "留在 A 二楼，最后从阳台进入 A 点"],
      ],
    ],
    [
      2394979,
      18,
      "中路夹 A",
      "拱门和 A1 相隔约 0.25 秒",
      42,
      74,
      60.25,
      "对照 makazze 从 A1 到位和 Aleksib 走出拱门口的时刻。两人的区域记录接近，不能据此推断语音指令。",
      [
        [60.12, "匪口走中路，经拱门口进入 A 点"],
        [57.38, "提前到 A 二楼，约 0:58 到阳台"],
        [32.62, "从中路经 VIP 下进入 VIP，后续回警家"],
        [59.88, "A1 外折返回来后，最早进入 A 点"],
        [62.88, "跟在 makazze 身后进入 A 点并下包"],
      ],
    ],

    [
      2394170,
      18,
      "B 二楼集结",
      "中路回收，二楼提速",
      29,
      42,
      35.75,
      "三人先走匪口再去 B 二楼。对照 flameZ 进入 B 点与 ropz 的闪光生效的先后。",
      [
        [29.95, "后巷投烟，前排进点后跟上二楼"],
        [35.63, "从匪口回二楼，最早进入 B 点"],
        [17.61, "侧道回收拾包，经电视房跟进二楼"],
        [34.1, "后巷提前进二楼，末段投闪后跟进"],
        [32.22, "较晚离开匪口，二楼转白车"],
      ],
    ],
    [
      2394978,
      10,
      "B 二楼集结",
      "四人走后巷，一人留中路",
      14,
      32,
      22.85,
      "与 R18 对照。这局只有 apEX 经过匪口，另外四人更早走后巷。虽然下了包，回合最终由 9z 拿下。",
      [
        [16.3, "匪口投完中路道具，随后经电视房回后巷"],
        [22.8, "B 二楼投火和闪，第一人进入 B 点"],
        [15.9, "先到二楼，接连投烟、闪"],
        [20.9, "开局投 VIP 烟，二楼接两颗闪"],
        [15, "烟落超市，连续投闪后再进点"],
      ],
    ],
    [
      2394991,
      12,
      "B 小夹 B",
      "中路三人，二楼两人",
      9,
      32,
      22,
      "b1t 到 B 点时，iM 已到双拱。看两路什么时候同时接近包点。",
      [
        [13.5, "匪口出两颗中路闪，进 B 小后回匪口"],
        [22, "经后巷、二楼先入 B 点，随后到白车"],
        [21.4, "走中路，经 B 小双拱入点"],
        [11, "从匪口投 VIP 雷，随后进 B 小"],
        [19.1, "后巷起烟、两闪，二楼跟在 b1t 身后"],
      ],
    ],
    [
      2394170,
      6,
      "B 小夹 B",
      "四人上 B 小，二楼晚到",
      55,
      85,
      70,
      "与 NAVI 的三二分路对照。这里 B 小先到，npl 到白车时已接近 0:35。",
      [
        [56.5, "从沙袋回匪口，第一人走 B 小"],
        [58.25, "从 A 二楼回收，经侧道改走 B 小"],
        [62.2, "拾包后从匪口跟进 B 小"],
        [79.5, "下水道返回二楼，晚于 B 小组到白车"],
        [60.12, "经沙袋进 B 小，中途下到下水道再返回"],
      ],
    ],
    [
      2394983,
      8,
      "A1 配二楼",
      "四人 A1，二楼单人留守",
      14,
      32,
      19.2,
      "重点对照 A1 前两人的入点时间与 Brollan 的连续投掷。Spinx 在二楼单独活动。",
      [
        [18.9, "A1 外投跳台烟，连投闪后跟进"],
        [15.6, "留在 A 二楼，向阳台投火"],
        [21.9, "开局投 B 小烟，回 A1 后第三个到 A 点"],
        [19, "A1 外短暂走二楼，返回 A1 跟上前排"],
        [18.5, "从 A1 最早进点，随后经过警亭"],
      ],
    ],
    [
      2394978,
      13,
      "A1 配二楼",
      "手枪局，二楼延后",
      16,
      32,
      22,
      "四人先走 A1。dgt 到阳台时，max 已经进入丛林。注意手枪局与全枪局道具数量的差别。",
      [
        [28.1, "开局独走 A 二楼，最后到阳台"],
        [19, "先到 A1，投警家火，再经丛林前移"],
        [16.9, "投拱门烟、丛林闪，随后走跳台"],
        [19, "A1 前排入点，随后穿过丛林"],
        [20.6, "外侧投闪后走 A1，跟到包点"],
      ],
    ],
    [
      2394972,
      8,
      "A1 配二楼",
      "半起，A 外三烟衔接",
      10,
      31,
      22.6,
      "npl 和 s1zzi 先后投出三烟。前排和二楼分开行动，观察人数交换后谁进入 A 点。",
      [
        [5.2, "开局投 VIP 烟，走 A 二楼"],
        [22, "在 A1 外停留，随后从 A1 进点"],
        [10.2, "较早从 A1 外进入坡口"],
        [14.3, "转回 A1 外前后投出两烟一闪"],
        [11.9, "A1 外投警亭烟，跟随 esenthial 入点"],
      ],
    ],
    [
      2394170,
      17,
      "A1 配二楼",
      "后巷回收再转 A",
      71,
      87,
      78.5,
      "两人从下水道回收，A1 组先入点，ropz 在二楼延后。",
      [
        [60.5, "回收拾包，从匪家转到 A1 外"],
        [77, "电视房回收，从 A1 最早进点"],
        [78.5, "下水道回收，经 A1 跟入包点"],
        [83.38, "从开局留在 A 二楼，晚到阳台"],
        [74.1, "中路返回，在 A1 外与二楼间衔接"],
      ],
    ],
    [
      2394170,
      15,
      "中路夹 A",
      "拱门与 A 二楼",
      36,
      48,
      42.5,
      "中路先掉一人，随后拱门与二楼几乎同时出现。看两侧人员怎样在 A 点会合。",
      [
        [31.5, "早过拱门进丛林，再进入 A 点"],
        [40, "匪口停留后走中路，投闪进拱门"],
        [42.63, "拾包后走中路，从拱门跟进"],
        [42.35, "守在二楼，到阳台后进入 A 点"],
        [8.25, "先到匪口、沙袋，开局阶段出局"],
      ],
    ],
    [
      2394170,
      11,
      "中路夹 A",
      "中路三人拆分，A1 两人",
      40,
      65,
      54,
      "三人经过匪口，其中两人先后进入拱门，一人留在 B 小一侧。",
      [
        [53.88, "沙袋回匪口，从中路先到拱门"],
        [58.13, "从 A1 外进入坡口，再到 A 点"],
        [40.3, "A1 外连投道具后再由坡口跟入"],
        [59.38, "经中路带包到拱门，再走丛林"],
        [43.75, "匪口分去 B 小，后续走小黑屋"],
      ],
    ],
  ];
  let limit,
    list = [],
    selected = 0,
    focus = -1,
    pos = 0,
    raf = 0,
    last,
    keep = false,
    loop = true;
  const current = () => list[selected];
  function show() {
    stop();
    limit ??= Field.limitDefault();
    const previous = current();
    const all = plays.flatMap(([id, n, kind, title, start, end, preview, note, actions, side = "T"]) => {
      const m = series.find((m) => m.sha === hashes[id]),
        r = m?.rounds.find((x) => x.n === n);
      const offset = side === "CT" ? 5 : 0;
      const verified = r && cues(r, actions, offset, id);
      return verified
        ? [{ m, r, kind, title, start, end, preview, note, side, offset, actions: verified }]
        : [];
    });
    list = all.filter((x) => Field.accepts(x.m, limit));
    if (!list.length && all.length) {
      list = all;
      limit = 0;
    }
    if (!list.length) return;
    selected = Math.max(
      0,
      list.findIndex((x) => x.r === previous?.r && x.side === previous?.side),
    );
    const root = $("#library");
    const archive = document.createElement("section");
    archive.id = "archive";
    archive.hidden = true;
    while (root.firstChild) archive.appendChild(root.firstChild);
    archive.querySelector(".split").remove();
    root.innerHTML = `<div class="courseTop"><h1>战术库</h1><span>Mirage · ${uniqueKinds().length} 类走法 / ${list.length} 个实录</span><div class="courseTools">${Field.choose(limit)}<button class="chip" data-field="${limit}">选样与排名</button></div><div class="segments"><button class="on" data-list="course">五人拆解</button><button data-list="archive">回合索引</button></div></div>
    <section id="course"><div class="families"></div><div class="editions"></div><div id="study"></div></section>`;
    root.append(archive);
    archive.insertAdjacentHTML(
      "afterbegin",
      `<select id="archiveMatch" aria-label="回合索引比赛">${series.map((m, k) => `<option value="${k}" ${m === D ? "selected" : ""}>${esc(tName(m.rounds[0]))} vs ${esc(ctName(m.rounds[0]))} · ${m.rounds.length} 回合</option>`).join("")}</select>`,
    );
    $("#archiveMatch").onchange = (e) => {
      switchGame(series[+e.target.value]);
      choose(rounds[0].n);
      library();
      $('[data-list="archive"]').click();
    };
    root.onclick = handle;
    $("#library .quality").onchange = (e) => {
      limit = +e.target.value;
      library();
    };
    select(Math.min(selected, list.length - 1));
  }
  const uniqueKinds = () => [...new Set(list.map((x) => x.kind))];
  function landmark(x) {
    const { r, m, side, kind } = x;
    if (side === "CT") {
      const f = stateAt(r.a + 14 * hz, r);
      const b = new Set(["B点", "白车", "B小", "小黑屋", "B小双拱", "超市", "B沙发", "B二楼"]);
      const spots = f
        .slice(6)
        .filter((p) => p[4] && b.has(m.zones[p[10]]))
        .map((p) => m.zones[p[10]]);
      return { sec: 14, button: "1:41 站位", label: "1:41 · " + (spots.join(" / ") || "B 区暂无记录") };
    }
    const zone = kind.includes("B") ? "B点" : "A点";
    const times = r.players
      .slice(0, 5)
      .map((p) => p.route.find(([, z]) => m.zones[z] === zone)?.[0])
      .filter((t) => t != null);
    if (!times.length) return null;
    const first = Math.min(...times),
      sec = (first - r.a) / hz;
    const count = times.filter((t) => t <= first + 3 * hz).length;
    return { sec, button: "首到包点", label: `首到 ${MatchClock.round(sec)} · 3 秒内 ${count} 人到点` };
  }
  function select(k, preserve = false) {
    stop();
    const old = current();
    const followed = preserve && focus >= 0 ? old.r.players[old.offset + focus] : null;
    selected = k;
    focus = -1;
    loop = !preserve;
    const x = current(),
      { m, r, title, actions, kind, note, offset, side } = x;
    if (followed)
      focus = r.players
        .slice(offset, offset + 5)
        .findIndex(
          (p) => p.team === followed.team && p.name.toLowerCase() === followed.name.toLowerCase(),
        );
    const mark = landmark(x);
    pos = preserve ? Math.min(pos, (r.b - r.a) / hz) : x.preview;
    $(".families").innerHTML = uniqueKinds()
      .map(
        (name) =>
          `<button class="${kind === name ? "on" : ""}" data-lesson="${list.findIndex((y) => y.kind === name)}">${name} <span>${list.filter((y) => y.kind === name).length}</span></button>`,
      )
      .join("");
    $(".editions").innerHTML = list
      .map((y, j) =>
        y.kind !== kind
          ? ""
          : `<button data-lesson="${j}" data-fixture="${Field.info(y.m).id}" data-rn="${y.r.n}" class="${j === k ? "on" : ""}"><small>${esc(y.r.players[y.offset].team)} vs ${esc(y.r.players[5 - y.offset].team)} · R${pad(y.r.n)} · ${economy[y.r.buy[y.side]]}</small>${y.title}<span class="landmark">${landmark(y)?.label || ""}</span></button>`,
      )
      .join("");
    const activeEdition = $(".editions .on");
    const row = $(".editions");
    if (
      activeEdition &&
      (activeEdition.getBoundingClientRect().right > row.getBoundingClientRect().right ||
        activeEdition.getBoundingClientRect().left < row.getBoundingClientRect().left)
    ) {
      row.scrollLeft +=
        activeEdition.getBoundingClientRect().left - row.getBoundingClientRect().left - 8;
    }
    const plan = r.plant ? (r.plant.t - r.a) / hz : x.end;
    $("#study").innerHTML = `<div class="courseGrid"><article class="panel courseMap">
    <div class="courseBar"><strong>${title}</strong><label class="holdClock" title="同类实录按冻结结束对齐。同队同名选手保持选中，超出时长停在回合末尾。"><input id="holdClock" type="checkbox" ${keep ? "checked" : ""}>同步进度</label>${(r.plant?.t ?? r.b) > r.a + 25 * hz ? '<button class="chip" data-continuation>看中期</button>' : ""}<button class="chip" data-original>原局复盘 ↗</button></div>
    <div class="scene"><canvas id="playMap" aria-label="五人战术实录"></canvas></div>
    <div class="courseBar stops"><button data-point="0">开局</button><button data-point="${x.start}">配合前</button><button data-point="${x.preview}">关键帧</button>${mark ? `<button class="markJump" data-point="${mark.sec}">${mark.button}</button>` : ""}${r.plant ? `<button data-point="${plan}">下包</button>` : ""}
    <button class="chip" data-teamview>看全队</button></div>
    <div class="coursePlayer"><button id="playLesson" class="primary" aria-label="播放或暂停">${icon("play")}</button><b id="lessonClock"></b>
    <input type="range" id="lessonTime" aria-label="本局时间" min="0" step="0.015625" max="${(r.b - r.a) / hz}"><button class="chip" data-excerpt>循环 ${x.start}–${x.end}s</button></div>
   </article><aside class="courseSide">
   <div class="summaryBox"><div class="split"><strong>${Field.team(m, r.players[offset].team)} · ${side} 方</strong><span>${economy[r.buy[side]]} 对 ${economy[r.buy[side === "T" ? "CT" : "T"]]}　${r.win === side ? "胜" : "负"}</span></div><p>${note}</p></div>
   <div class="split roleHead"><h3>五人分工</h3><span>点选手跳到关键动作</span></div>
   <div class="actors">${actions
     .map(([sec, text], i) => {
       const p = r.players[i + offset],
         f = r.frames[0][offset + i + 1];
       return `<button class="actor ${side}" data-actor="${i}"><span class="num">${i + 1}</span><div><div class="actorLine"><strong>${esc(p.name)}</strong><span class="starting" title="开局携带">${HUD.glyph(f[14] || f[15])}${esc(shortGun(f))}</span><div class="kitList">${itemBadge(f[11])}</div><time>${MatchClock.at(r.a + sec * hz, r)}</time></div><p>${text}</p></div></button>`;
     })
     .join("")}</div>
   <div class="proof">${Field.stage(m)} · R${r.n}　${Field.line(m)}　${Field.proof(m)}<br>${side === "CT" ? "1:41 站位仅列 B 区附近的存活队员。" : "到点人数从首人进入包点区域起算，含首人。"}装备取冻结结束帧，分工按实录归纳。</div>
   </aside></div>`;
    $("#holdClock").onchange = (e) => {
      keep = e.target.checked;
    };
    $("#playMap").onpointermove = Radar.inspectUtility;
    $("#lessonTime").oninput = (e) => {
      stop();
      loop = false;
      pos = +e.target.value;
      draw();
    };
    draw();
  }
  function draw() {
    if (page !== "library" || !$("#playMap") || $("#course").hidden) return;
    const { r, offset } = current();
    $("#lessonTime").value = pos;
    $("#lessonClock").textContent = MatchClock.at(r.a + pos * hz, r);
    active(".actor", (b) => +b.dataset.actor === focus);
    active("[data-excerpt]", () => loop);
    Radar.draw($("#playMap"), r, r.a + Math.round(pos * hz), {
      side: "all",
      focus: focus < 0 ? -1 : focus + offset,
      route: true,
      utility: true,
      kill: true,
      held: true,
      declutter: true,
      ray: "off",
    });
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    if ($("#playLesson")) $("#playLesson").innerHTML = icon("play");
  }
  function update(stamp) {
    const x = current();
    pos += Math.max(0, stamp - last) / 1000;
    last = stamp;
    if (loop && pos >= x.end) pos = x.start;
    pos = Math.min(pos, (x.r.b - x.r.a) / hz);
    draw();
    if (!loop && pos >= (x.r.b - x.r.a) / hz) stop();
    else raf = requestAnimationFrame(update);
  }
  function start() {
    const x = current();
    if (loop && (pos < x.start || pos >= x.end)) pos = x.start;
    if (pos >= (x.r.b - x.r.a) / hz) pos = 0;
    $("#playLesson").innerHTML = icon("pause");
    last = performance.now();
    raf = requestAnimationFrame(update);
    draw();
  }
  function handle(e) {
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset,
      x = current();
    if (a.field != null) return Field.sheet(limit);
    if (a.list) {
      $("#library .courseTools").hidden = a.list === "archive";
      stop();
      $("#archive").hidden = a.list !== "archive";
      $("#course").hidden = !$("#archive").hidden;
      active("[data-list]", (el) => el === b);
      draw();
      return;
    }
    if (a.lesson != null) return select(+a.lesson, keep && list[+a.lesson].kind === x.kind);
    if (a.continuation != null)
      return navigate("midgame", { limit, r: x.r, i: x.offset + Math.max(0, focus) });
    if (a.original != null)
      return seeRecord(x.m, x.r, x.r.a + Math.round(pos * hz), focus < 0 ? null : focus + x.offset);
    if (b.id === "playLesson") return raf ? stop() : start();
    if (a.excerpt != null) {
      stop();
      loop = true;
      pos = x.start;
      return start();
    }
    if (a.point != null) {
      stop();
      loop = false;
      pos = +a.point;
      focus = -1;
      draw();
    }
    if (a.actor != null) {
      stop();
      loop = false;
      focus = +a.actor;
      pos = x.actions[focus][0];
      draw();
    }
    if (a.teamview != null) {
      focus = -1;
      draw();
    }
  }
  window.addEventListener("resize", draw);
  return { show, draw, stop };
})();
