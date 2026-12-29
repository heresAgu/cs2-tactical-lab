"use strict";
// Curated Mirage examples. The first second is a viewing offset. Each following
// boundary is resolved from this exact Demo's visits/events, never a scripted frame.
const Lessons = (() => {
  const catalog = [
    {
      id: 2394979,
      n: 18,
      start: 15,
      side: "T",
      topic: "中路推进",
      theme: "分路",
      focus: [2, 2, [0, 2]],
      title: "双人控中，分走 VIP 和拱门",
      lanes: { top: [0, 2], under: [] },
      opening: "Aleksib 和 iM 走匪口，b1t 去 A 二楼，另外两人走 A1 外。",
      roles: [
        ["拱门", "和 iM 一起过沙袋，到 VIP 下后回中路转拱门。"],
        ["A2阳台", "留在 A 二楼，等 A1 有人前进时再上阳台。"],
        ["VIP", "和 Aleksib 同行到 VIP 下，随后单独进入 VIP。"],
        ["A点", "从 A1 先到 A 点，和拱门方向几乎同时到。"],
        ["A1", "从 A1 跟进，最后在 A 点下包。"],
      ],
      steps: [
        [
          "过沙袋",
          "两人一起过沙袋",
          "看 Aleksib 和 iM 从匪口出发，谁先到沙袋，谁先入中路？",
          "iM 先到沙袋，入中路时却是 Aleksib 在前。两次相差都只有 0.25 秒。判断这段配合，可以看他们过同一路口隔了多久，别只看谁在前面。",
          [
            [2, "沙袋"],
            [0, "沙袋"],
            [0, "中路"],
            [2, "中路"],
          ],
        ],
        [
          "到 VIP 下",
          "中路继续向前，A 侧三人留在外面",
          "iM 先到 VIP 下，Aleksib 跟上。此时 b1t 还在 A 二楼。",
          "中路已经走到下一处路口，A 侧还没进点。只看 b1t 的停留会漏掉队友正在取得的位置。",
          [
            [2, "VIP下"],
            [0, "VIP下"],
          ],
        ],
        [
          "两人分路",
          "到了 VIP 下，两人开始走不同的路",
          "iM 进 VIP，Aleksib 回到中路，再转进拱门。",
          "分路后两人能从不同方向接近 A 区。Aleksib 在 iM 进入 VIP 后才回中路，这个先后顺序值得看，无法判断是谁下了指令。",
          [
            [2, "VIP"],
            [0, "中路"],
            [0, "拱门"],
          ],
        ],
        [
          "等 A 侧",
          "拱门先到，A1 随后开始动",
          "Aleksib 在拱门附近停留。看 makazze 从 A1 外移到 A1 的时间。",
          "一种可能是拱门一侧在等 A1 跟上。也可能是前方情况限制了移动，单看轨迹无法区分。",
          [[3, "A1"]],
          [0, 3],
        ],
        [
          "两路会合",
          "拱门和 A1 只差 0.25 秒到点",
          "makazze 先到 A 点，Aleksib 紧跟。回看 b1t 什么时候走到阳台。",
          "两路开始移动的时间相差很远，到点却很接近。复盘合流时，比较抵达时刻比比较出发时刻更有用。",
          [
            [1, "A2阳台"],
            [3, "A点"],
            [0, "A点"],
          ],
          [0, 3],
        ],
      ],
    },
    {
      id: 2394983,
      n: 6,
      start: 23,
      side: "T",
      topic: "中期转点",
      title: "A 侧回收，三人转到 B 后巷",
      roles: [
        ["出局", "从 B 后巷先到二楼，随后出局。"],
        ["匪家", "从 A1 外折返，经匪家和电视房去 B 后巷。"],
        ["电视房", "从匪口回侧道，经过电视房去 B 后巷。"],
        ["B点", "从中路退回，沿后巷进 B 二楼，最后到 B 点。"],
        ["B小", "从中路转 B 小，与后巷三人分开。"],
      ],
      steps: [
        [
          "留意两端",
          "先看 B 侧减员时，A 侧的人在哪",
          "Brollan 出局时，Spinx 还在 A1 外。再看下一段谁先换区。",
          "减员改变了 B 侧的人数，可以把这里当作观察起点。此时还没有足够的移动证据说明队伍会去哪。",
          [[0, "出局"]],
          [0, 1],
        ],
        [
          "A 侧折返",
          "Spinx 离开 A1 外，回到匪家",
          "中路的 xelex 也往匪口退。两条路线都在回收。",
          "Brollan 出局发生在前，但 Spinx 回匪家也可能是原来的安排。要判断方向，还得看他下一步往哪走。",
          [
            [3, "匪口"],
            [1, "匪家"],
          ],
        ],
        [
          "过电视房",
          "三条路线在电视房汇合",
          "xelex、torzsi 先到电视房，Spinx 从侧道跟进。",
          "单人回出生区可能只是换位。三名队员从不同位置陆续经过同一个出口，才比较支持整队重心变化的解读。",
          [
            [3, "电视房"],
            [2, "电视房"],
            [1, "电视房"],
          ],
        ],
        [
          "三一分布",
          "后巷聚了三人，还有一人走 B 小",
          "看 xertioN 的方向。他留在中路更久，最后走的是另一条路。",
          "从位置上已经能区分一路三人、另一路一人。人数分布支持转 B 的解读，无法确定最初是否打算去 A。",
          [
            [3, "B后巷"],
            [1, "B后巷"],
            [2, "B后巷"],
            [4, "B小", 54],
          ],
          [1, 4],
        ],
        [
          "进 B 点",
          "二楼有人继续走，B 小仍有队友",
          "xelex 经 B 二楼进入 B 点，xertioN 留在 B 小一带。",
          "回看转点时，可以把三人抵达后巷和第一人到包点分开看。人员到齐后仍有一段等待时间。",
          [
            [3, "B二楼"],
            [3, "B点"],
          ],
          [3, 4],
        ],
      ],
    },
    {
      id: 2395002,
      n: 13,
      start: 32,
      side: "T",
      topic: "B 小夹 B",
      title: "B 二楼和 B 小同时到点",
      roles: [
        ["B二楼", "留在后巷，后进二楼，随后到 B 点。"],
        ["B点", "从匪口转 B 小，经双拱到 B 点。"],
        ["B小双拱", "从电视房回到侧道，沿 B 小走到双拱。"],
        ["B小", "经中路走 B 小，跟在 kyousuke 后面。"],
        ["B二楼", "较早进入二楼，和后到的 karrigan 形成前后两层。"],
      ],
      steps: [
        [
          "两边拉开",
          "二楼有人等，中路才开始转向",
          "TeSeS 已经在 B 二楼，kyousuke 从匪口方向先走到 B 小。",
          "早到二楼的人没有马上进点。观察另一条线还有多远，能帮助理解这段停留。",
          [
            [2, "匪口"],
            [1, "B小"],
          ],
          [4, 1],
        ],
        [
          "B 小增员",
          "B 小从一人变成三人",
          "NiKo 和 m0NESY 陆续跟到 B 小，karrigan 此时还在 B 后巷。",
          "同样是分两路，人员也会在中途重新分配。这段看的是 B 小的人数变化。",
          [
            [3, "B小"],
            [2, "B小"],
          ],
          [1, 3, 2],
        ],
        [
          "前后接替",
          "B 小减员后，后巷开始跟上",
          "NiKo 出局，karrigan 随后进二楼。注意双拱这边是谁先到。",
          "两边都有动作，时间上相继发生。局内沟通未知，不能直接把 karrigan 的移动归因为队友出局。",
          [
            [3, "出局"],
            [0, "B二楼"],
            [2, "B小双拱"],
          ],
          [0, 2],
        ],
        [
          "同时到点",
          "两路进入 B 点只差 0.125 秒",
          "karrigan 走二楼，kyousuke 走双拱。最后看两人进入 B 点的时刻。",
          "前面是一边等待、一边移动，最后却几乎同时到点。这一局是手枪局，这个时间差只描述这次配合。",
          [
            [0, "B点"],
            [1, "B点"],
          ],
        ],
      ],
    },
    {
      id: 2393240,
      n: 21,
      start: 13,
      side: "T",
      topic: "A1 配二楼",
      title: "二楼留一人，A1 先动",
      roles: [
        ["A点", "在 A1 待到队友靠近，率先进入 A 点。"],
        ["A1", "从 A1 外跟上，随后回到 A1 一带。"],
        ["A二楼", "到过 A 二楼，随后回到 A1 这一侧，最后下包。"],
        ["匪跳", "从 A1 经过匪跳，接着进入 A 点。"],
        ["A2阳台", "从 A 二楼到阳台，最后到 A 点。"],
      ],
      steps: [
        [
          "先看二楼",
          "二楼开始有两人，后来只留一人",
          "SH1R0 到过 A 二楼，又回到 A1 外。zont1x 继续留在二楼。",
          "如果只截开头一帧，会把二楼看成两人一路。等 SH1R0 返回 A1 外，才更容易看清实际分工。",
          [
            [2, "A二楼"],
            [2, "A1外"],
            [3, "A1"],
          ],
          [2, 4],
        ],
        [
          "A1 先动",
          "donk 先进 A 点，队友从 A1 跟进",
          "SH1R0 到 A1 后，donk 率先进入 A 点。此时二楼还没到阳台。",
          "两条路线并没有同时到点，先到的一路为后面的观察提供了时间基准。",
          [
            [2, "A1"],
            [0, "A点"],
          ],
        ],
        [
          "阳台跟上",
          "A1 已经有人进点，二楼才上阳台",
          "看 zont1x 出现在阳台时，tN1R 已经走到哪里。",
          "从阳台到包点仍有一段距离。把出阳台和进 A 点拆开，能看清二楼实际跟进的节奏。",
          [
            [3, "匪跳"],
            [4, "A2阳台"],
          ],
        ],
        [
          "两路收拢",
          "二楼最后到点，A1 一侧已经散开",
          "SH1R0 先到 A 点，zont1x 随后从阳台跟上。",
          "四人集中在 A1 一侧的阵形持续时间很短。回看同一批人的后续站位，能看到人员从一路变成多点分布。",
          [
            [2, "A点"],
            [4, "A点"],
          ],
        ],
      ],
    },
    {
      id: 2393238,
      n: 18,
      start: 12,
      side: "T",
      topic: "B 二楼集结",
      title: "五人同路，分批进二楼",
      roles: [
        ["B点", "较晚到二楼，之后跟到 B 点并下包。"],
        ["B二楼", "最先从后巷进入二楼，率先到 B 点。"],
        ["B二楼", "从电视房经后巷，最后一批进二楼。"],
        ["B二楼", "在 yuurih 后面到二楼。"],
        ["B二楼", "跟在 KSCERATO 后面进入二楼。"],
      ],
      steps: [
        [
          "后巷集合",
          "先看队尾什么时候赶到后巷",
          "molodoy 从电视房到 B 后巷时，前面四人还没进二楼。",
          "只有队尾赶上时才短暂形成五人同区。这里适合看整队从分散到集中的过程。",
          [[2, "B后巷"]],
          [2, 1],
        ],
        [
          "前排先走",
          "KSCERATO 先到二楼，yuurih 跟上",
          "后巷开始分批移动。注意第一人进二楼和第二人进二楼之间的间隔。",
          "同走一条路也有先后层次。对照第一人和最后一人的位置，可以看出队伍拉开了多远。",
          [
            [1, "B二楼"],
            [4, "B二楼"],
          ],
        ],
        [
          "前后分层",
          "第一人已到 B 点，队尾还在后巷",
          "YEKINDAR 跟进二楼，KSCERATO 先进入 B 点。",
          "五人同路不代表五人同时到点。先头和队尾相隔的位置能说明当时队形的长度。",
          [
            [3, "B二楼"],
            [1, "B点"],
          ],
        ],
        [
          "后排跟进",
          "FalleN 和 molodoy 最后进二楼",
          "随后 FalleN 进入 B 点。把这一刻和 KSCERATO 的到点时刻放在一起看。",
          "第二名到点的选手来自后排。中间有人出局，进入二楼的顺序不能直接当成到点顺序。",
          [
            [0, "B二楼"],
            [2, "B二楼"],
            [0, "B点"],
          ],
        ],
      ],
    },
    {
      id: 2395001,
      n: 20,
      start: 18,
      side: "CT",
      topic: "CT 防守",
      ctTheme: "换防",
      ctTag: "B ↔ VIP 换防",
      ctFocus: [1, 2, [9, 6, 7]],
      title: "B 区两人回收，VIP 队友接位",
      roles: [
        ["A1", "在 A 点和 A1 附近活动，换位期间仍留在 A 侧。"],
        ["VIP", "由白车回 B 点，经超市和警家去 VIP。"],
        ["B点", "由 VIP 回警家，经过超市去 B 点。"],
        ["匪跳", "在匪跳和 A 点一带移动，留在 A 侧。"],
        ["超市", "从 B 小回 B 点，再经超市去 VIP。"],
      ],
      steps: [
        [
          "B 小回收",
          "先看 B 小的人怎样退回 B 点",
          "zont1x 由 B 小退回双拱，magixx 还在白车附近。",
          "这段没有人员出局。先看 B 区原来的两人，再找出接下来由谁补到 B 点。",
          [
            [9, "B小双拱"],
            [9, "B点"],
          ],
          [9, 6],
        ],
        [
          "超市交接",
          "三人走进超市，方向却相反",
          "sh1ro 从警家过来，zont1x 和 magixx 从 B 点过来。",
          "如果只看这一帧，会以为三人都来守 B。把前后的路线连起来，才能区分谁在离开、谁在接位。",
          [
            [7, "超市"],
            [9, "超市"],
            [6, "超市"],
          ],
        ],
        [
          "新队员到位",
          "sh1ro 进 B 点，原来两人继续回收",
          "跟着 sh1ro 看，另外两个人经过警家向中路移动。",
          "B 点从原来两人活动变成一名新队员留守。队伍人数没有变化，区域分工已经变了。",
          [
            [9, "警家"],
            [7, "B点"],
            [6, "警家"],
          ],
          [7, 9],
        ],
        [
          "回到中区",
          "两人先后到 VIP，B 点留下 sh1ro",
          "zont1x 先到 VIP，magixx 随后赶到。再看 A 侧两人的位置。",
          "A 侧原有人员仍在附近，这次变动主要在 B 区和中区之间。看不到语音，无法确定是不是原先约定的交换。",
          [
            [9, "VIP"],
            [6, "VIP"],
          ],
        ],
      ],
    },
  ];

  // Additional examples share the same topic. Slot numbers belong to each recording.
  const variants = [
    {
      id: 2394979,
      n: 5,
      start: 0,
      side: "T",
      topic: "中路推进",
      theme: "提速",
      focus: [1, 2, [0, 1, 2]],
      title: "三人同过拱门，A1 随后进点",
      lanes: { top: [0, 1, 2], under: [] },
      roles: [
        ["拱门", "910 经匪口先入中路，三人中最早到拱门。"],
        ["A点", "bLitz 最后到拱门，经过丛林再回拱门口，随后到 A 点。"],
        ["丛林", "cobrazera 先到沙袋，过拱门后经丛林去警家。"],
        ["A二楼", "Mzinho 开局去 A 二楼，三人到拱门时仍在这一侧。"],
        ["A1", "Techno4K 先在 A1 外停留，三人到拱门后再从 A1 到点。"],
      ],
      steps: [
        [
          "开局分路",
          "三人匪口，两人留在 A 侧",
          "910、bLitz 和 cobrazera 走匪口，另外两人分去 A 二楼和 A1 外。",
          "cobrazera 先到匪口，bLitz 晚近五秒。三人走同一条路，到达有先后。",
          [
            [3, "A二楼"],
            [4, "A1外"],
            [2, "匪口"],
            [0, "匪口"],
            [1, "匪口"],
          ],
          [0, 1, 2],
        ],
        [
          "进中路",
          "三人先后抵达中路",
          "910 先入中路，cobrazera 和 bLitz 经沙袋跟上。",
          "从第一人到第三人只隔两秒。到匪口时的间距在这一段明显缩小。",
          [
            [2, "沙袋"],
            [1, "沙袋"],
            [0, "中路"],
            [2, "中路"],
            [1, "中路"],
          ],
        ],
        [
          "进拱门",
          "三人走向同一个出口",
          "910 先到拱门，cobrazera 和 bLitz 在 1.5 秒内跟上。",
          "三人到拱门的先后次序和到中路时一致。对照四人走匪口的回合，这里没有人分去 B 小。",
          [
            [0, "拱门"],
            [2, "拱门"],
            [1, "拱门"],
          ],
        ],
        [
          "分到两侧",
          "拱门和 A1 同时有移动",
          "cobrazera 过拱门口去丛林，Techno4K 从 A1 外进 A1。",
          "三人进拱门后，910 在这里出局。后续只剩两人继续从拱门一侧移动。",
          [
            [0, "出局"],
            [2, "拱门口"],
            [4, "A1"],
            [2, "丛林"],
          ],
          [2, 4],
        ],
        [
          "抵达 A 点",
          "A1 先到，拱门随后到",
          "Techno4K 从 A1 先到 A 点。bLitz 经丛林折回拱门口后到点。",
          "两人到点相隔六秒多。不能从最后的站位倒推出同时到点。",
          [
            [4, "A点"],
            [1, "丛林"],
            [1, "拱门口"],
            [1, "A点"],
          ],
        ],
      ],
    },
    {
      id: 2394991,
      n: 20,
      start: 0,
      side: "T",
      topic: "中路推进",
      theme: "分路",
      focus: [1, 3, [0, 1, 3]],
      title: "四人先后过匪口，B 小和拱门分流",
      lanes: { top: [0, 1, 2, 3], under: [] },
      roles: [
        ["拱门", "karrigan 经过沙袋入中路，先到拱门，随后到 A 点。"],
        ["B小", "kyousuke 从匪口去 B 小，之后进小黑屋。"],
        ["中路", "m0NESY 最早到匪口，经沙袋进中路，最后跟到拱门。"],
        ["匪口", "NiKo 先到 B 后巷，折返经电视房、侧道到匪口，再去拱门。"],
        ["A1", "TeSeS 单独留在 A1 一侧，最后到 A 点。"],
      ],
      steps: [
        [
          "先到匪口",
          "先看匪口三人和 B 后巷的 NiKo",
          "m0NESY、kyousuke 和 karrigan 先后到匪口，NiKo 先去了 B 后巷。",
          "开局第一段只能看见三人走匪口。区分四人走匪口和三加一，关键在于 NiKo 离开 B 后巷后的路线。",
          [
            [2, "匪口"],
            [1, "匪口"],
            [3, "B后巷"],
            [0, "匪口"],
          ],
        ],
        [
          "第四人到",
          "NiKo 折返，在匪口会合",
          "NiKo 从 B 后巷经电视房、侧道回匪口，没有走下水道。",
          "NiKo 和 m0NESY 首次到匪口相差约 15 秒。四人都经过匪口，出发时间相差很大。",
          [
            [3, "电视房"],
            [3, "侧道"],
            [3, "匪口"],
          ],
        ],
        [
          "中路分流",
          "一人去 B 小，三人走中路",
          "kyousuke 去 B 小，karrigan、m0NESY 和 NiKo 先后进中路。",
          "karrigan 进中路和 kyousuke 到 B 小只差四分之一秒。这是四人走同一路口后开始分开的节点。",
          [
            [0, "中路"],
            [1, "B小"],
            [2, "中路"],
            [3, "中路"],
          ],
        ],
        [
          "两人拱门",
          "拱门方向先动两人",
          "karrigan 和 NiKo 先到拱门，m0NESY 还在中路。",
          "同一条路来的三人也有前后层次。m0NESY 比前两人晚约十秒才经过拱门。",
          [
            [0, "拱门"],
            [3, "拱门"],
          ],
          [0, 3, 2],
        ],
        [
          "A 侧接上",
          "拱门与 A1 先后到点",
          "kyousuke 到小黑屋，m0NESY 跟到拱门，karrigan 和 TeSeS 先后到 A 点。",
          "karrigan 出局后 TeSeS 才到 A 点。两人的到点时间接近，但没有同时在点内。",
          [
            [1, "小黑屋"],
            [2, "拱门"],
            [0, "A点"],
            [0, "出局"],
            [4, "A点"],
          ],
          [0, 4, 2],
        ],
      ],
    },
    {
      id: 2394979,
      n: 19,
      start: 0,
      side: "T",
      topic: "中路推进",
      theme: "分路",
      focus: [1, 2, [2, 0, 4]],
      title: "三人经匪口，iM 从下水道进入中路",
      lanes: { top: [0, 1, 4], under: [2] },
      roles: [
        ["B小", "Aleksib 经匪口到 B 小，中路折返后再从拱门走向 A 点。"],
        ["B小", "b1t 从匪口先到 B 小，在 iM 出下水道前出局。"],
        ["下水道", "iM 从 B 后巷进下水道，短暂折返后从下水道进入中路，再到 VIP。"],
        ["A2阳台", "makazze 开局在 A 侧活动，回到 A 二楼后经阳台进入 A 点。"],
        ["沙袋", "w0nderful 先经匪口到沙袋，后到 B 小，最后从中路转拱门。"],
      ],
      steps: [
        [
          "两路起步",
          "三人匪口，iM 单走下水道",
          "w0nderful 先到沙袋，b1t 和 Aleksib 跟到匪口。iM 经 B 后巷进下水道。",
          "四人参与中路一带的移动。第五人 makazze 在 A 侧，观察他和中路四人的距离。",
          [
            [4, "沙袋"],
            [2, "B后巷"],
            [2, "下水道"],
            [1, "匪口"],
            [0, "匪口"],
          ],
          [2, 4, 1, 0],
        ],
        [
          "B 小先到",
          "两人到 B 小，iM 尚在下水道一侧",
          "b1t 先到 B 小，Aleksib 跟上。iM 短暂退回 B 后巷再进下水道。",
          "iM 两次进入下水道，中间有一次回撤。只记录第一次到达会漏掉这次停顿。",
          [
            [1, "B小"],
            [2, "B后巷"],
            [2, "下水道"],
            [0, "B小"],
          ],
        ],
        [
          "出下水道",
          "iM 到中路时，b1t 已出局",
          "Aleksib 从中路回到 B 小。留意 iM 出下水道和 b1t 出局的先后。",
          "三加一统计的是先后经过两条路径的四个人。这里没有出现四人在中路同时到齐的画面。",
          [
            [0, "中路"],
            [0, "B小"],
            [1, "出局"],
            [4, "B小"],
            [2, "中路"],
          ],
          [1, 2, 4],
        ],
        [
          "走向 VIP",
          "从中路分到 VIP 与 B 小",
          "iM 进 VIP 后转警家。w0nderful 进中路，Aleksib 则到小黑屋。",
          "iM 进入中路后不到三秒就到了 VIP。此时队友还分布在 B 小和中路。",
          [
            [2, "VIP"],
            [4, "中路"],
            [2, "警家"],
            [0, "小黑屋"],
          ],
        ],
        [
          "转向 A",
          "A 二楼先动，中路再转拱门",
          "makazze 从阳台到 A 点，Aleksib 和 w0nderful 随后进入拱门。",
          "A 二楼一侧先到点，两名从中路回来的队员晚几秒才过拱门。这里只能确认次序，无法恢复语音指令。",
          [
            [3, "A2阳台"],
            [3, "A点", 60],
            [0, "拱门"],
            [4, "拱门"],
            [0, "A点"],
          ],
        ],
      ],
    },
  ];

  // Count routes, not a snapshot of surviving players. Validate the curated
  // lanes against the first sustained entrance followed by mid or short.
  function resolveLanes(m, r, lanes) {
    const members = MidRoutes.inspect(m, r);
    const actual = { top: [], under: [] };
    for (const { i, via } of members) actual[via === "匪口" ? "top" : "under"].push(i);
    if (!members.length || !["top", "under"].every((k) => actual[k].join() === lanes[k].join()))
      return null;
    return Math.max(...members.map((x) => x.arrival.t));
  }
  function resolve(m, r, [i, zone, after = 0], since) {
    const from = Math.max(since, r.a + after * m.hz);
    if (zone === "出局") {
      const death = r.events.find((e) => e.k === "kill" && e.v === i && e.t >= from);
      return death && { i, zone, t: death.t };
    }
    const visit = r.players[i].visits.find(
      (v) => v.t >= from && m.zones[v.zone] === zone && v.end - v.t >= m.hz / 2,
    );
    return visit && { i, zone, t: visit.t };
  }
  // Surface one verifiable change, without treating event order as causality.
  function change(row, from, to, facts) {
    if (!row) return null;
    const { m, r, shift, offset } = row;
    if (shift && shift.t >= from && shift.t < to) {
      const n = MidAnalysis.snapshot(row, shift.t).counts[shift.lane];
      return {
        t: shift.t,
        text: `${MidAnalysis.lanes[shift.lane]}有 ${n} 人，接下来 2 秒都至少有三人在这一带。${shift.lane === 2 ? "B 侧包含超市和电视房。" : ""}`,
      };
    }
    const last = facts.at(-1);
    const prev = facts
      .slice(0, -1)
      .reverse()
      .find((f) => f.zone === last.zone && f.i !== last.i);
    if (prev && last.zone !== "出局") {
      return {
        text: `${r.players[prev.i].name} 和 ${r.players[last.i].name} 到${last.zone}相差 ${Number(((last.t - prev.t) / m.hz).toFixed(3))} 秒。`,
      };
    }
    const loss = r.events
      .filter(
        (e) =>
          e.k === "kill" && e.v >= offset && e.v < offset + 5 && e.t < from && from - e.t <= m.hz * 4,
      )
      .at(-1);
    if (loss && last.t - loss.t <= m.hz * 12 && last.zone !== "出局")
      return {
        text: `${r.players[loss.v].name} 出局与 ${r.players[last.i].name} 到${last.zone}相隔 ${((last.t - loss.t) / m.hz).toFixed(1)} 秒。`,
      };
    return null;
  }
  // A single held frame should answer the observation prompt, without forcing
  // the viewer to open the more detailed reasoning dialog.
  function recap(r, facts, context) {
    const who = (f) => r.players[f.i].name;
    const end = facts.at(-1);
    const zones = [...new Set(facts.map((f) => f.zone))];
    if (
      zones.length === 2 &&
      facts.length === 4 &&
      facts[0].zone === facts[1].zone &&
      facts[2].zone === facts[3].zone &&
      facts[0].i === facts[3].i &&
      facts[1].i === facts[2].i
    )
      return `${who(facts[0])} 先到${zones[0]}，${who(facts[2])} 先到${zones[1]}。看两人经过同一路口的时间差。`;
    if (context) return context.text;
    if (end.zone === "出局") return null;
    const arrive = (f) => `${MatchClock.at(f.t, r)} ${who(f)} 到${f.zone}`;
    if (facts.length > 1 && facts[0].zone !== "出局")
      return arrive(facts[0]) + "，" + arrive(end) + "。";
    return arrive(end) + "。";
  }
  function compile(c, m) {
    const r = m.rounds.find((r) => r.n === c.n);
    if (!r) return null;
    if (c.lanes && (!Field.accepts(m, 10) || r.buy.T !== "full" || r.buy.CT !== "full")) return null;
    const previewEnd = c.lanes && resolveLanes(m, r, c.lanes);
    if (c.lanes && !previewEnd) return null;
    const base = c.side === "T" ? 0 : 5;
    const start = r.a + c.start * m.hz;
    let from = start;
    const stages = [];
    const row = MidAnalysis.rowFor(m, r, c.side);
    for (const [label, title, caption, why, entries, actors] of c.steps) {
      const facts = entries.map((entry) => resolve(m, r, entry, from));
      if (facts.some((f) => !f)) return null;
      facts.sort((a, b) => a.t - b.t);
      const to = facts.at(-1).t + Math.round(m.hz / 4);
      if (to > r.b || to <= from) return null;
      const targets = [...new Set(facts.map((f) => f.zone))]
        .filter((zone) => !["出局", "A点", "B点"].includes(zone))
        .slice(0, 2);
      const context = change(row, from, to, facts);
      const summary = recap(r, facts, context);
      stages.push({
        label,
        title,
        caption,
        why,
        facts,
        context,
        summary,
        targets,
        from,
        to,
        actors: actors || [...new Set(facts.map((f) => f.i))],
      });
      from = to;
    }
    const roles = c.roles.map(([zone, action], j) => {
      const i = j + base;
      // Some courses start while a player is already holding this position.
      const present = r.players[i].visits.some(
        (v) => v.t < start && v.end >= start && m.zones[v.zone] === zone && v.end - v.t >= m.hz / 2,
      );
      const hit = present ? { i, zone, t: start, present: true } : resolve(m, r, [i, zone], start);
      if (!hit || hit.t > from) return null;
      const chapter = stages.find((s) => s.to >= hit.t) ?? stages[0];
      return { ...hit, action, watch: Math.max(start, Math.min(chapter.from, hit.t - 3 * m.hz)) };
    });
    if (roles.some((role) => !role)) return null;
    return {
      ...c,
      previewEnd,
      m,
      r,
      team: r.players[base].team,
      opponent: r.players[base ? 0 : 5].team,
      start,
      end: from,
      stages,
      roles,
    };
  }
  function available(matches, courses = catalog) {
    return courses.flatMap((c) => {
      const m = matches.find((x) => x.sha === Field.hashes[c.id]);
      if (!m) return [];
      const lesson = compile(c, m);
      if (!lesson) console.warn("课程节点与实录不符，已跳过", c.topic);
      return lesson ? [lesson] : [];
    });
  }
  return {
    available,
    variants: (matches) => available(matches, [...variants, ...MidLessons]),
    ctVariants: (matches) => available(matches, typeof CTLessons !== "undefined" ? CTLessons : []),
  };
})();
