# CS2 Tactical Lab 开发交接说明

更新于 2026-12-18。原工作区为 Windows 下的 `E:\csdemo战术集`。本文件面向没有历史对话的开发者和 AI agent。路径均相对项目根目录。下文的数量是当前样本快照，扩库后应重新计算。

## 1. 先读这一页

用户希望五个朋友看完一套真实职业回合，就知道各自怎么买、怎么走、何时投什么道具、等谁到位，以及局面变化时有哪些选择。核心交付是**可操作的地图、比赛倒计时和能回到原局的证据**。长期目标还包括残局决策研究，目前优先把教学、回放和位置对比做好。

**当前已经能用。** 本地双击 [web/index.html](web/index.html) 即可，保留整个 `web/`。纯静态 HTML、CSS、原生 JS 和 Canvas，页面直接加载本地数据。无需服务器、npm 构建、API Key 或联网。当前机器已备好 Python 环境、Chrome、原始录像和生成包。只改界面或选课时无需重建 Demo。

**最近的用户反馈与进展**是围绕“中路推进不止一种，同样进中之后何时留人、回撤或再进”，在已有 12 个精选讲解案例和 28 局实录的基础上，完成了确定性的**全回合战术阶段识别、变化前序核查、条件分支卡与经济局分层**：
- [tactics.js](web/tactics.js) 提供三项核心能力：
  1. **全回合通用阶段识别 `Tactics.roundPhases(m, r, side)`**：覆盖全部 12 场、259 回合，支持 **T 攻 / CT 防** 双视角，已接入「回合复盘 → 阶段拆解」（保留主样本 5 个手写模板阶段，其余 254 局自动识别开局展开、中路变化、边路推进/集结、集中投掷、CT 反制/跨区换防、首次减员与下包残局，并随当前阶段实时更新「前序核查」）；
  2. **严格因果的变化前序核查 `Tactics.context`**（接入整队回放底部「看变化 ?」、分段讲解「为什么这样走」及回合复盘「阶段拆解」）：默认只给一条客观事实与一个观察问题，展开才看 10 秒前序时间证据（减员、反制/铺垫道具生效与仍在持续的反制烟火、烟雾散去、受致盲、显著交火掉血、C4 变动）及独立隔离标注的「全局视角对手位置」；无显著前序事件时明确提示“未观察到明确触发事件”。点击证据直接跳回精确选手与原始 tick；
  3. **条件分支卡与实录阶段分析**（接入「中路怎么走」弹窗）：新增「条件分支 3 组」（3 人匪口 T、2 人匪口 T、CT 中路反制与换防，共 10 条本地录像实证分支，可一步跳入教学变化点或原局复盘）；「实录 28 局」每行展示自动阶段链和「阶段分析」入口（含同开局对照），并支持按经济切换「双方全枪 / 全部经济 / 手枪局 / 非双全枪」（默认保持 28 局双方全枪）；
  4. **CT 默认与非常规体系与界面重构**（[ct-routes.js](web/ct-routes.js)、[ct-lessons.js](web/ct-lessons.js)、[ct-picker.js](web/ct-picker.js)、[learn.js](web/learn.js)、[learn.css](web/learn.css)）：
     - 战术课顶部改为清晰的两层工具栏：第一行左上角直接提供 **`T 进攻 / CT 防守`** 阵营直达切换 + 按 T/CT 分区的「选课 ▾」+ 视图操作，第二行专门放当前主题的变体快捷条与场次信息，彻底消除中等窗口（如 960px）下的挤压和按钮截断；顶栏「更多 ▾」下拉菜单增加每项一句话用途说明。
     - 「CT 防守」提供 **15 种 CT 精选防法**（51 颗精确核验实投，覆盖 8 大分类：默认反制、中期换防、中路反清、双抢下水道、A1/A 二楼前压、B 二楼双清拿信息、手枪局 0-3-2 抢中 / 双下水道夹 B、半起 4A/5A 赌点，并在「选课 ▾」提供 8 类一键直达网格）、**4 组 14 条 CT 应对分支**，以及 **CT 实录扫描**（83 局双全枪 / 189 局全经济 / 18 局手枪局 / 106 局非双全枪，按 1:40 A-中-B 阵型和 6 类 CT 动作筛选并支持 CT 阶段分析）。

**本次交接没有待完成的代码任务。** 后续可按需继续扩充不同战队与经济局样本、扩展非中路主题的自动阶段识别、或在多局对照中沉淀复盘模板。不要自动启动大批下载、模型训练或整站重构。

### 五分钟上手

1. 在「战术课 → 中路推进 → 12 种走法」选择 2 人。看 FURIA R10 的 1:29.88 与 Spirit R11 的 1:07.25。前一局有人留中，后一局两人走不同退路。点图从开局看，点「看变化」跳到讲解阶段，时间对应阶段开始。
2. 点一颗道具，切换「出手 / 生效 / 到位」，再点「返回全程」。检查选手、时间、地图范围和播放状态。切到「分段讲解 → 为什么这样走」查看事实和解读，再看「五人分工」。
3. 打开「实录 28 局 → 回撤再进」，点一条记录，核对比赛、回合、选手与倒计时。「位置默认」看同一位置的多个开局在一张地图上叠加。「更多 → 中期对照」看同队不同回合。
4. 先跑下面的快速测试。看 [README](README.md) 了解使用方式，看 [战术课](docs/战术课.md) 查具体回合、节点和统计口径。旧研究文档有历史页面名，当前以 `web/index.html` 及实际测试为准。

```powershell
Set-Location -LiteralPath 'E:\csdemo战术集'
$env:PYTHONUTF8 = '1'
.\.venv\Scripts\python.exe tests\mid_picker_browser.py
```

## 2. 已确认的产品偏好

- 默认中文，展示使用国内常用 Mirage 报点。直接做合理的小决策，说明改动和验证结果。用户喜欢截图和可以马上试的入口，避免长篇空泛方案。
- 保持入口简单。经典战术先讲清一个代表性案例。位置默认或同一问题下确有不同处理时才展开对比。一个阶段突出一个观察重点，避免右侧堆满小字、地图在爆弹时堆叠文字。
- 全程播放应从冻结结束连续到判胜。点击阶段只跳时间，点道具才进入局部片段。主动切换分段讲解后才按段停。时间用比赛倒计时，例如 1:40。耗时与间隔才写成秒。
- 选手标记中心对应真实位置，体积小，保留细方向线。聚焦某人时弱化其他人，保留敌人与双方道具。相似开局在同图以不同颜色叠加，别为了防重合挪动真实坐标。装备、余量、致盲状态优先用现有图标和图形表达。
- 教学要具体到选手、站位、顺序、时间差、落点和同伴。区分手枪、半起、全枪、经济局及对手配置。某局实投和开局携带不等于复现时的最低购买要求，可能有拾取或交接。
- 优先高水平、多队伍、真实 CS2 录像。每个结论能定位到原比赛和时间。不编造语音、视野、预设意图或因果关系。案例不足时明确说不足。只做离线赛后学习，不做实时读取或对局辅助。未经授权不用付费 API、付费数据或大规模付费训练。

## 3. 下一步建议与验收

**建议先研究一个具体问题——同样有人进中，什么时候留人、回撤或再次推进？** 这是衔接上次反馈的建议，尚未实现自动原因判定。现有阶段和教学解读由人工选段撰写，程序验证事件、区域、时间和配合关系。

1. 从 28 局中找经济、人数、入口和到达节奏接近的局，比较后续动作。可先看 MOUZ 对 Vitality 的 2394983 R7（回撤再进），再找同样开局、后续不同的例子。已有中期对照的 R6、R7、R11 可作观察起点，三局未必都符合多人走中条件。
2. 对一个变化节点提取此前数秒**可核实**的情况，例如己方减员、可定位的道具生效、同伴到位、C4 所在区域、剩余时间。将全局看到的 CT 位置单独标注。没有证据表明 T 已获知时，不能说 T 因此撤退。保留“未观察到明确触发事件”的情况。
3. 沿用现有「为什么这样走」或「看变化」。默认一条事实加一个观察问题，展开才看时间证据。不要先加新的复杂页面。先手核两三局，再考虑提炼成通用规则。
4. 验收时能从提示跳回正确选手和原始 tick，能连续看前后动作，证据缺失时不生成强解释。相同输入应产生相同结果，筛选不得偷用最终胜负或下包点。为新增规则补边界测试和反例。

后续再按需要扩充不同战队和经济局、跨版本解析回归、五人模板编辑和条件分支、重复模式归类。残局练习目前暂停扩展。将来只研究有思考空间的低信息残局，区分全局真值、合理已知和推测，避免把最后一杀都算作决策案例。现有检索和练习没有经过验证的胜率模型。

## 4. 样本与统计口径

| 范围 | 当前结果 | 重要区别 |
| --- | --- | --- |
| 所有已载入 Mirage 录像 | 12 场、259 回合 | IEM Rio、Atlanta、Cologne Major 2026。仅此一张地图 |
| 比赛周双方 HLTV 前十 | 9 场、8 队、189 回合 | 排名按比赛周快照，见 [field.js](web/field.js)。主样本 B8 对 Vitality 不在这个子集内 |
| 上述双方全枪 | 83 局 | 同时要求 `r.buy.T` 和 `r.buy.CT` 为 `full` |
| 中路实录 | 28 局，含 12 局精选 | 按位置和时间筛选，不依赖最终目的地。前 40 秒只有 21 局 |
| 战术课 | 6 个主题、17 个示例、16 个不同回合、131 次选定实投 | 12 个中路示例加中期转点、B 小夹 B、A1 配二楼、B 二楼集结、CT 中期换位。2395001 R20 同时教 T 和 CT |
| 战术样本库的五人拆解 | 5 类、28 个精选回合，默认前十显示 20 个 | 独立于中路实录。原始 Atlanta 样本另有 5 个训练模板 |
| NAVI R18「哪些常见？」 | 4 场、5 局 | 仅比较前 25 秒从匪口或沙袋到中路的多人样本，不能与 55 秒中路选课合用分母 |

[MidRoutes.inspect / scan](web/mid-routes.js) 对 T 方逐人判断。冻结结束后先经过匪口或下水道，再到中路或 B 小，两个报点分别持续至少 0.5 秒。第二个报点的进入时间不晚于开局 55 秒（倒计时 1:00），至少两名 T 符合即可。按先后经过的人计数，无需同时存活或同时到达。后续轨迹跟踪到下包或判胜，取较早者。

实录规则当前分别命中留中至少 15 秒 6 局、退匪口至少 3 秒 8 局、回撤再进 5 局、反走下水道 4 局、两人分别到 B 小和拱门且相差至多 10 秒 8 局、1:30 前两人到过 B 小且其中一人到过双拱 1 局。同局可以命中多个规则，也可一个都不命中。精选卡片的五个主题由选段者指定。上述数字不能相加算总数，也无法证明某打法最优。

## 5. 代码导航

数据流为 `.dem → lab.extract.decode → lab.analyze.analyze → lab.build / lab.series → web/match*.js → 页面运行时选课与绘制`。无数据库和常驻后端。浏览器按 [index.html](web/index.html) 的顺序加载普通脚本，跨文件使用全局名称。新增依赖要检查顺序。

| 要改什么 | 入口与注意事项 |
| --- | --- |
| 解析、坐标、射线 | [extract.py](lab/extract.py)、[mirage.py](lab/mirage.py)、[assets.py](lab/assets.py)、[sight.py](lab/sight.py)。修改解析结果后需重建相关比赛 |
| 自动分析、开局、位置提示 | [analyze.py](lab/analyze.py)、[openings.py](lab/openings.py)、[review.py](lab/review.py)。[lab/lessons.py](lab/lessons.py) 只负责原样本的训练改编 |
| 页面切换、原局和时间 | [app.js](web/app.js) 的 `series`、`seeRecord(m,r,t,i)`，以及 [clock.js](web/clock.js) 的 `MatchClock.at(t,r,true)`。原局当前比赛 `D` 可能和课程的 `c.m` 不同 |
| 雷达、装备、回合复盘 | [radar.js](web/radar.js)、[review.js](web/review.js)、[kit.js](web/kit.js)、[hud.js](web/hud.js)、[equipment.js](web/equipment.js)，相关样式在 `broadcast.css`、`style.css` |
| 课程与阶段 | [web/lessons.js](web/lessons.js) 编译基础 6 课与变体，另见 [mid-lessons.js](web/mid-lessons.js) 新增的 8 课。[learn.js](web/learn.js) 控制选课、角色、分段和证据。查 `learn.css`、`course.css` |
| 中路走法与阶段分析 | [mid-routes.js](web/mid-routes.js) 负责实录条件，[tactics.js](web/tactics.js) 负责自动阶段识别、严格因果前序核查与同开局对照，[mid-picker.js](web/mid-picker.js) 与 `mid-picker.css` 负责缩略图、筛选、阶段分析及跳转。分类、筛选和教学主题各自独立 |
| 连续播放与道具 | [coordination.js](web/coordination.js) 解析实投和到位，[sync.js](web/sync.js) 与 `sync.css` 负责地图、全程、单颗、拖动与恢复。检查 `#syncSeek`、`#syncCurrent`、`#syncClock` 是否一致 |
| CT 防守与非常规 | [ct-routes.js](web/ct-routes.js) 负责 CT 1:40 阵型与 6 类动作扫描及 4 组应对分支，[ct-lessons.js](web/ct-lessons.js) 保存 14 个新增 CT 案例（连同基础换防共 15 套、51 颗实投），[ct-picker.js](web/ct-picker.js) 负责「CT 怎么防」缩略图、筛选与阶段分析 |
| 同位置或中期比较 | [openings.js](web/openings.js)、[mid-analysis.js](web/mid-analysis.js)、[midgame.js](web/midgame.js)。跨场五人拆解在 [examples.js](web/examples.js)，决策练习在 [practice.js](web/practice.js) |

### 数据约定与易错点

- `m` 是一场单图，`r` 是回合。用 `m.sha + r.n + 阵营` 定位讲解。前端按 SHA 去重，`Field.info(m)?.id` 查比赛 ID。主样本不应依赖 `m.source.id`。不要在不同回合直接复用选手下标。
- 只验证了完整单文件、十人固定阵容、64 tick/s 的 CS2 SourceTV。当前 schema 3。`r.a` 是冻结结束，`r.b` 是判胜，单位为绝对 tick。常规每秒采样 8 帧，另加事件、投掷和生效等帧，帧间隔不固定。按 tick 差除以 `m.hz` 计算时长。显示从 1:55 倒数，包后 0:40 为估算。
- `r.players[0..4]` 为 T，`[5..9]` 为 CT，阵营内部按当局姓名排序。双方界面编号都从 1 开始。`r.frames` 每行是 `[tick, ...十人快照]`，选手 `i` 对应 `frame[i+1]`。快照索引 0–2 为 xyz，3 为 yaw，4 为 HP，6 为手持，7 为 pitch，10 为修订区域，11 为烟闪火雷诱数量字符串，14/15 为主副槽，完整定义见 [README](README.md)。
- `m.zones[v.zone]` 解码 `r.players[i].visits` 报点，比较时用代码中的精确名称，如 `B小`。雷达投影按 `m.calibration` 计算，横轴 `(x-pos_x)/scale`，纵轴 `(pos_y-y)/scale`，再适配缩放和平移。方向线、静态几何射线、致盲持续时间无法证明实际看到或听到了什么。
- `r.buy` 的 `partial` 合并 force 和 half，另有 pistol、eco、full、unknown。`r.eco` 保留原分类和装备价值。道具的 `g.t` 为投掷 tick，`g.hit` 为生效节点，`g.path` 的点为 `[tick,x,y,z]`。位置采样、报点边界与燃烧区域匹配都可能有误差。

## 6. 给现有比赛增加一个中路案例

先在页面开发者控制台运行下段，或复用 [测试脚本](tests/mid_picker_browser.py) 中的 Playwright `page.evaluate`。仅输出候选摘要，避免把数百 MB 的 `match*.js` 整行读入模型上下文。

```js
const scanMid = MidRoutes.scan(series)
console.table(scanMid.rows.map(({m, r, members, hits}) => ({
  id: Field.info(m).id, round: r.n, team: r.players[0].team,
  players: members.map(x => r.players[x.i].name).join(" / "),
  actions: Object.keys(hits).join(", ")
})))
const exampleMid = scanMid.rows.find(x => Field.info(x.m).id === 2394983 && x.r.n === 7)
console.table(exampleMid.members.flatMap(x => x.path.map(v => ({
  player: exampleMid.r.players[x.i].name, slot: x.i, zone: v.zone,
  at: MatchClock.at(v.t, exampleMid.r, true), tick: v.t
}))))
```

1. 先看原局，确定唯一教学问题。查 `r.players`、`visits`、`events`、`grenades`，确认站位、时间和阵营。检查是否已有相同案例。
2. 参照 [mid-lessons.js](web/mid-lessons.js) 的 FURIA R10。填写 `id/n/title/theme`、五个 `roles`、`lanes.top/under`。参与者下标必须与 `MidRoutes.inspect` 一致。该文件默认 T 方、中路推进、开局开始。新增人数结构或主题时检查 `MidPicker.bucket`、`order`、`palette`、`learn.js` 的快捷入口及样式。
3. `steps` 每段依次为短标签、标题、提示、解读、证据条件、可选关注人。条件 `[i,报点,after]` 中可选的 `after` 是从冻结结束起算的秒数。程序从上一段末尾和该时间中取较晚者，找稳定入区或出局。数组内条件可并行满足，书写顺序不保证实际先后。`focus` 为 `[首段下标,末段下标,缩略图选手下标数组]`，段下标从 0 开始且包含末段。
4. `throws[].entries` 每条为 `[投掷者下标,类型,生效区,观察队员下标,到位区]`。同条件按时间逐颗消耗。到位应在生效后 10 秒内且不超过课程结束。优先使用课程自己的 `throws`，避免同局 T/CT 误共用老的 `plans[id/回合]`。
5. `Lessons.available(series)` 只返回基础课，`Lessons.variants(series)` 返回增加的变体。课程消失先查控制台、SHA、双方经济、路线和阶段证据。道具面板消失查 `Coordination.compile(c)`，一颗无法核对可能导致整组返回空。修正选段或匹配问题，不要删除校验来让样例出现。
6. 更新实际应变化的计数、专题文档和测试。精选增加一课不代表实录也多一局。验证从头播放、关键节点、道具、五人、原局跳转和小屏布局。

## 7. 重建与扩库

当前目录没有 `.git`，请先确认是否有外部版本管理或备份。不要误删 `data/`、本地生成文件或用户修改。若转给另一环境，只传源码会缺素材，详见 [.gitignore](.gitignore)。接收方需获得有权使用的录像和地图，或在同一工作区继续。

| 输入 | 生成位置 | 操作 |
| --- | --- | --- |
| `data/mirage.dem`，2394170 B8 对 Vitality | `web/match.js`，设置 `window.MATCH` | `python -m lab.build data\mirage.dem`。任何传入录像都会覆盖主包 |
| `data/<比赛ID>.dem`，另 11 场 | `web/match-<比赛ID>.js`，追加到 `window.SERIES` | `python -m lab.series 2395002` 只建指定比赛。省略 ID 重建清单全部 |

上表的 `python` 在本机请使用 `.\.venv\Scripts\python.exe`。不要直接编辑生成包或加载他人提供的不可信 JS。新环境按 [README 的重建段落](README.md#从原始录像重建) 准备依赖。本机为 Python 3.13.13、awpy 3.7.0、polars 2.2.0、Playwright 1.66.0 和系统 Chrome。Playwright 需单独安装。地图用 `lab.assets` 准备，静态射线另需 `data/de_mirage.mesh`。缺 mesh 时重建会降级为方向线。

- 原始主样本来自 [Awpy fixture 2394170](https://github.com/pnxenopoulos/awpy-fixtures/releases/tag/hltv-de_mirage-2394170)，校验值见 [assets.py](lab/assets.py)。`lab.series --download` 仅获取清单缺失的其他录像，全部约 5.19 GB。当前机器已有，无需下载。
- **增加新比赛**时先确认来源和使用条件，再核实地图、ID、日期、图序、队名、比分、SHA-256。同步 [major.json](lab/major.json)、[series.py](lab/series.py) 的来源和队名、[field.js](web/field.js) 的哈希、赛事和周排名，以及 [index.html](web/index.html) 的脚本标签。新赛事须处理现有 Rio / Cologne 分支和写死的年份、月份，不能直接套旧名称和旧排名。
- 构建后检查实际比分、换边、连续回合号、报点和新旧统计。当前首页一次加载全部 JS，继续大量扩库前先评估加载耗时和内存。保留本地离线打开能力。
- 公开可下载不代表获得再分发或训练授权。未经核实不要上传录像、地图、生成包、截图或图标。参考 [图标来源](docs/icons.md)、[早期调研](docs/可行性研究.md)。

## 8. 回归和交付

所有命令在项目根目录执行。只改文档可做链接与示例核对。改中路优先跑 `mid_picker_browser` 与 `flow_browser`，改道具再跑 `sync_browser`。涉及公共地图、切页、时钟或数据结构时建议全跑。

```powershell
$env:PYTHONUTF8 = '1'
$py = '.\.venv\Scripts\python.exe'
& $py -m unittest discover -s tests -p 'test_*.py'
if ($LASTEXITCODE -ne 0) { throw 'Python tests failed' }
foreach ($suite in @('ct_browser','tactics_browser','mid_picker_browser','flow_browser','sync_browser','learn_browser','browser','midgame_browser')) {
    & $py "tests/$suite.py"
    if ($LASTEXITCODE -ne 0) { throw "$suite failed" }
}
```

| 检查 | 当前基线 |
| --- | --- |
| Python 单元测试 | 16 项，解析与多场数据校验 |
| ct_browser | 9 种 CT 防法（34 颗实投）、3 组应对分支、83 全枪/189 全经济/18 手枪 CT 实录、CT 阶段分析与响应式布局 |
| mid_picker_browser | 12 个中路案例、28 局实录、6 项动作过滤、原局 tick、响应式布局 |
| tactics_browser | 全 259 局 T/CT 自动阶段、因果隔离、全局对手隔离、边界反例、28 局阶段分析、3 组条件分支、经济筛选与多处 UI 精确跳转 |
| flow_browser | 17 个完整示例，含 11 个扩展示例的 87 次实投和 261 个时刻，拖动、缩放、返回 |
| sync_browser | 6 个基础课的 44 次实投、132 个时刻、660 个选手位置 |
| learn_browser | 基础 6 课、26 段、30 个角色及倒计时、导航 |
| browser、midgame_browser | 复盘、开局、样本库、打印及中期对照 |

上一轮功能开发通过上述全套测试。本次写交接文档时另跑了 `mid_picker_browser.py`。测试使用真实的本地生成数据，部分断言绑定特定回合和样本数。失败先确认加载了正确的 12 场，再排查代码。测试截图在 `test-output/`，例如 `mid-gallery.png`。`tests/export.py` 用于生成 PDF，独立于回归。

更多资料见 [开局对比与报点](docs/开局对比与报点.md)、[中期战术](docs/中期战术.md)、[位置复盘与决策练习](docs/位置复盘与决策练习.md)。交付时用中文简述实际改动、可点击入口、已验证内容与剩余限制。数据和测试基线变更时同步这份文件。
