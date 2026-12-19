import { HALLMETA } from './hallmeta.js';
import { ARRIVE30, GATES30, HALLS_READY } from './arrive30.js';
import { HALLMETA30 } from './hallmeta30.js';      // 其余 30 国行业馆的大屏位置（tools/hallmeta30.js 量的）      // 其余 30 国的到达画面和落地页（2026-12-01）
// 每边 5 个，由近到远：往里、往下一级一级排，一个比一个小。小屏幕上 main.js 还会保证每个排在上一个下面，不会叠。
export const DOOR_PINS = { left: [[215, 400], [405, 462], [555, 518], [675, 568], [772, 612]], right: [[1785, 400], [1595, 462], [1445, 518], [1325, 568], [1228, 612]] }, DOOR_SCALE = [1.1, 1, 0.9, 0.8, 0.72];
// 主中庭这一景的标注数据。坐标系：主画面按 2000 × 1141 算（原图 4096 × 2336）。
// 这些数是对着带网格的底图（tools/grid*.jpg）量的；加 ?debug=1 能把它们画在画面上核对。
export const atrium = {
  id: 'atrium', name: '北京馆 · 主中庭', w: 2000, h: 1141,
  bg: { hi: 'assets/bg/atrium_scr.jpg', night: 'assets/bg/atrium_scr_night.jpg' },

  // 远近：脚站在 y 处的人，身高（场景坐标）= k × (y − y0)。按画里人的大小量的：脚在 885 的人高 170，脚在 790 的人高 90。
  depth: { k: 0.842, y0: 683 },

  // 可走范围（中间的大理石地面，绕开两边的水池、花坛和中间的假山）
  walk: [[60, 1138], [1960, 1138], [1960, 1088], [1800, 1032], [1600, 962], [1400, 892], [1300, 850], [1292, 836], [1335, 826],
    [1335, 800], [1280, 782], [1180, 772], [1100, 760], [1000, 748], [900, 751], [832, 776], [802, 800], [792, 824], [492, 824], [470, 792], [300, 792],
    [300, 815], [452, 836], [562, 868], [602, 884], [542, 926], [432, 996], [252, 1068], [60, 1126]],
  blocks: [],

  spawn: [1010, 1010],
  // 每边 5 个展位的名牌挂在哪（由近到远）
  pins: { left: [[200, 430], [385, 496], [535, 554], [655, 604], [752, 648]], right: [[1800, 430], [1615, 496], [1465, 554], [1345, 604], [1248, 648]] }, pinScale: [1.16, 1.04, 0.94, 0.86, 0.8],

  // 能点的东西。rect 是点击范围 [x0,y0,x1,y1]；at 是人物走到哪；pin 是提示挂在哪
  hotspots: [
    { id: 'porcelain', kind: 'booth', booth: 'porcelain', rect: [20, 560, 340, 780], at: [318, 804], pin: [190, 578] },
    { id: 'tea', kind: 'booth', booth: 'tea', rect: [372, 600, 528, 770], at: [432, 806], pin: [455, 614] },
    { id: 'silk', kind: 'booth', booth: 'silk', rect: [690, 640, 830, 745], at: [842, 802], pin: [770, 652] },
    { id: 'enamel', kind: 'booth', booth: 'enamel', rect: [1540, 630, 1638, 765], at: [1316, 802], pin: [1590, 598] },
    { id: 'study', kind: 'booth', booth: 'study', rect: [1640, 640, 1765, 770], at: [1322, 808], pin: [1702, 652] },
    { id: 'stone', kind: 'booth', booth: 'stone', rect: [1770, 620, 2000, 790], at: [1328, 814], pin: [1885, 600] },
    { id: 'wood', kind: 'booth', booth: 'wood', rect: [-9, -9, -8, -8], at: [520, 880], pin: [0, 0] },
    { id: 'glass', kind: 'booth', booth: 'glass', rect: [-9, -9, -8, -8], at: [620, 960], pin: [0, 0] },
    { id: 'silver', kind: 'booth', booth: 'silver', rect: [-9, -9, -8, -8], at: [1380, 890], pin: [0, 0] },
    { id: 'bamboo', kind: 'booth', booth: 'bamboo', rect: [-9, -9, -8, -8], at: [1480, 960], pin: [0, 0] },
    { id: 'lane', kind: 'lane', nolabel: true, rect: [0, 0, 0, 0], at: [1000, 800], pin: [1000, 720] },
    { id: 'ad', kind: 'ad', instant: true, nolabel: true, rect: [840, 424, 1158, 602], at: [1000, 760], pin: [951, 500] },
  ],

  // 广告大屏：门楼里那幅画的位置
  adScreen: { x: 840, y: 424, w: 318, h: 178, r: 14 },

  // 会动的东西
  fx: {
    petals: [{ x: 470, y: 560, w: 260, h: 120, ground: 800 }, { x: 1330, y: 640, w: 150, h: 60, ground: 790 }, { x: 1060, y: 660, w: 90, h: 40, ground: 760 }],
    leaves: [{ x: 0, y: 120, w: 330, h: 300, ground: 1000 }, { x: 1760, y: 120, w: 240, h: 380, ground: 980 }],
    water: [[[0, 912], [500, 905], [538, 918], [430, 985], [250, 1055], [0, 1082]], [[1310, 852], [1640, 870], [2000, 905], [2000, 1068], [1800, 1018], [1600, 950], [1400, 880]]],
    falls: [{ x: 84, y: 852, w: 112, h: 62 }, { x: 558, y: 778, w: 94, h: 26 }, { x: 1640, y: 808, w: 54, h: 60 }],
    lamps: [[240, 640, 60, 0x8fd8ff], [420, 655, 50, 0x8fd8ff], [1250, 660, 50, 0x8fd8ff], [1215, 320, 90, 0x8fd8ff], [790, 425, 60, 0x8fd8ff]],
    shafts: [{ top: [900, 0, 1010, 0], bottom: [560, 1000, 900, 1000], a: 0.10 }, { top: [1000, 0, 1110, 0], bottom: [980, 1040, 1320, 1040], a: 0.08 }, { top: [840, 0, 930, 0], bottom: [240, 900, 520, 900], a: 0.06 }],
    sky: [[760, 0], [1240, 0], [1120, 330], [880, 330]],
    motes: [420, 100, 1580, 920],
    nightGlows: [[130, 610, 150], [196, 623, 130], [1000, 570, 220], [820, 900, 300], [1250, 960, 320]],            // 玻璃天窗：飞行器的灯光从这里划过
  },
};

// ---------- 落地广场 ----------
// 远近：按原定稿图里的人量的（脚在 590 的人高 95，脚在 500 的人高 35）。
export const plaza = {
  id: 'plaza', name: '北京馆 · 落地广场', w: 2000, h: 1141,
  bg: { hi: 'assets/bg/plaza.jpg' },
  depth: { k: 0.667, y0: 448 },
  walk: [[150, 1138], [1980, 1138], [1980, 880], [1700, 862], [900, 862], [822, 802], [800, 702], [760, 662], [470, 652], [450, 602], [520, 562], [640, 522], [760, 494],
    [700, 488], [560, 520], [430, 560], [340, 640], [60, 730], [60, 860], [150, 900]],
  spawn: [700, 960],
  hotspots: [
    { id: 'hall', kind: 'go', instant: true, to: 'atrium', spawn: [1000, 1060], label: '北京展馆<small>点一下进入</small>', rect: [640, 60, 1370, 440], at: [730, 494], pin: [1000, 210] },
    { id: 'walk', kind: 'go', instant: true, to: 'avenue', spawn: [1000, 1060], label: '中轴大道<small>逛逛外景</small>', rect: [380, 440, 640, 520], at: [730, 494], pin: [520, 452] },
        { id: 'ship', kind: 'go', instant: true, to: 'hall', spawn: [820, 716], label: '穿梭机<small>回天穹港</small>', rect: [830, 500, 1900, 840], at: [960, 880], pin: [1360, 500] },
  ],
  fx: {
    falls: [{ x: 962, y: 396, w: 76, h: 74 }, { x: 868, y: 398, w: 30, h: 34 }, { x: 1100, y: 398, w: 30, h: 34 }, { x: 228, y: 492, w: 46, h: 40 }, { x: 1652, y: 492, w: 40, h: 40 }, { x: 1792, y: 496, w: 40, h: 40 }],
    water: [[[452, 602], [850, 602], [850, 640], [452, 640]], [[900, 470], [1100, 470], [1120, 500], [880, 500]]],
    lamps: [[45, 270, 60, 0x8fd8ff], [365, 300, 40, 0x8fd8ff], [1950, 290, 60, 0x8fd8ff], [85, 545, 40, 0x8fd8ff], [530, 590, 34, 0x8fd8ff], [672, 555, 28, 0x8fd8ff], [760, 515, 22, 0x8fd8ff], [1000, 348, 46]],
    traffic: { mask: [[[330, 0], [790, 0], [790, 150], [330, 150]], [[1230, 0], [2000, 0], [2000, 150], [1230, 150]]], box: [330, 0, 2000, 150], lanes: [{ y: 45, dir: 1, n: 3, w: 60, v: 30 }, { y: 105, dir: -1, n: 2, w: 46, v: 22 }] },
    leaves: [{ x: 0, y: 0, w: 340, h: 200, ground: 900 }, { x: 150, y: 250, w: 250, h: 150, ground: 640 }],
    motes: [300, 300, 1800, 1000],
  },
};

// 北京展馆入口（2026-11-30，按 2000 × 1141 对着网格量的）：正门约 (985, 450)，台阶底 y≈680，穿梭机在右下停机坪。
// 上面那个 plaza（以前的落地广场）不再当北京落地页，留着方便改回去。中轴大道外景的入口挪到这里的左边。
export const beijingGate = {
  id: 'plaza', name: '北京馆 · 展馆入口', w: 2000, h: 1141, bg: { hi: 'assets/bg/beijing_gate.jpg' }, depth: { k: 0.40, y0: 540 },
  walk: [[0, 1141], [0, 765], [230, 742], [620, 690], [1370, 690], [1250, 760], [1330, 850], [1600, 892], [1720, 898], [2000, 925], [2000, 1141]],
  spawn: [1600, 940],
  hotspots: [
    { id: 'hall', kind: 'go', instant: true, to: 'atrium', spawn: [1000, 1060], label: '北京展馆<small>点一下进入</small>', rect: [380, 30, 1600, 680], at: [985, 705], pin: [985, 175] },
    { id: 'walk', kind: 'go', instant: true, to: 'avenue', spawn: [1000, 1060], label: '中轴大道<small>逛逛外景</small>', rect: [0, 560, 240, 760], at: [110, 800], pin: [120, 640] },
    { id: 'ship', kind: 'go', instant: true, to: 'hall', spawn: [820, 716], label: '穿梭机<small>回天穹港</small>', rect: [1265, 690, 1960, 890], at: [1640, 940], pin: [1600, 690] },
  ],
  fx: { leaves: [{ x: 0, y: 0, w: 240, h: 220, ground: 1000 }, { x: 1600, y: 260, w: 400, h: 260, ground: 1050 }], motes: [300, 300, 1800, 1000] },
};

// ---------- 天穹港 · 出发大厅 ----------
// 远近：近处按栏杆的高度量（脚在 1010 的人高约 245），远处按登船口量（脚在 690 的人高约 65）。
export const hall = {
  id: 'hall', name: '天穹港 · 出发大厅', w: 2000, h: 1141,
  bg: { hi: 'assets/bg/hall.jpg' },
  depth: { k: 1.0, y0: 575 }, camTop: true,
  // 近处是栏杆这一侧的地面；远处是全息地球和登船口前面的地面；两块在最左边连着
  walk: [[0, 700], [150, 652], [262, 662], [470, 694], [1040, 694], [1110, 662], [1960, 702], [1960, 762], [1560, 772], [1160, 762], [1090, 782], [700, 774], [520, 730], [330, 678], [236, 668],
    [300, 722], [600, 832], [800, 902], [1000, 987], [1150, 1062], [1250, 1138], [0, 1138]],
  spawn: [340, 835],
  // 能转的全息地球（盖住画里那颗）：x、y、r 是按画量的球心和半径；转到哪一面停 hold 秒，两边各 4 个国家，从上往下排（名字和 capitals.js 里的国家一致）
  holo: { x: 713, y: 391, r: 133, tilt: 18, hold: 7, move: 4.5, ang: [-51, -17, 17, 51], len: 34,
    faces: [
      { lon: -80, left: ['加拿大', '美国', '墨西哥', '古巴'], right: ['哥伦比亚', '秘鲁', '巴西', '阿根廷'] },
      { lon: 15, left: ['英国', '法国', '西班牙', '尼日利亚'], right: ['德国', '意大利', '埃及', '南非'] },
      { lon: 95, left: ['俄罗斯', '沙特阿拉伯', '印度', '印度尼西亚'], right: ['中国', '韩国', '日本', '越南'] },
      { lon: 145, left: ['泰国', '菲律宾', '马来西亚', '新加坡'], right: ['巴布亚新几内亚', '澳大利亚', '斐济', '新西兰'] },
    ] },
  hotspots: [
    { id: 'globe', kind: 'globe', instant: true, label: '选地区', rect: [575, 265, 855, 565], at: [150, 712], pin: [713, 254] },
    { id: 'gates', kind: 'exit', label: '登船口', rect: [1090, 470, 1970, 660], at: [1500, 724], pin: [1540, 470], todo: '先在全息地球上选一座首都，再从这里登船' },
    { id: 'workshop', kind: 'workshop', instant: true, label: '← 形象工坊<small>换人物</small>', rect: [0, 540, 150, 700], at: [70, 760], pin: [90, 560] },
  ],
  fx: {
    falls: [{ x: 388, y: 190, w: 72, h: 370 }, { x: 748, y: 790, w: 130, h: 26 }, { x: 898, y: 792, w: 160, h: 66 }, { x: 1432, y: 906, w: 66, h: 92 }],
    water: [[[1400, 852], [1720, 880], [1610, 932], [1440, 902]], [[720, 818], [900, 818], [880, 852], [740, 850]]],
    lamps: [[715, 410, 170, 0x8fd8ff], [715, 600, 90, 0x8fd8ff]],
    orbits: [{ x: 715, y: 410, rx: 165, ry: 44, n: 4 }, { x: 715, y: 410, rx: 150, ry: 120, n: 3 }],
    distant: { mask: [[[945, 205], [1238, 95], [1238, 325], [945, 325]], [[1335, 0], [2000, 0], [2000, 325], [1335, 325]]], box: [945, 0, 2000, 325],
      // 越往下越远：越小、越慢
      lanes: [{ y: 70, dir: 1, n: 2, w: 56, v: 16, climb: -24 }, { y: 150, dir: -1, n: 2, w: 40, v: 12 }, { y: 228, dir: 1, n: 3, w: 28, v: 8 }, { y: 286, dir: -1, n: 2, w: 18, v: 5 }] },
    sky: [[960, 0], [2000, 0], [2000, 300], [960, 300]],
    motes: [100, 200, 1900, 1000],
  },
};

// ---------- 中轴大道（展馆外的整体环境）----------
// 远近：按路边的灯箱量（约 1 米高）：脚在 720 的人高约 120，脚在 600 的人高约 15。
export const avenue = {
  id: 'avenue', name: '北京馆 · 中轴大道', w: 2000, h: 1141,
  bg: { hi: 'assets/bg/avenue_v2.jpg' },      // v2：画里的飞碟已修掉（2026-11-30，总规则：不要飞碟、不要民航机形态）；原图 avenue.jpg 留着
  depth: { k: 0.875, y0: 583 },
  walk: [[900, 602], [1060, 602], [1960, 802], [1960, 1138], [40, 1138], [40, 802]],
  spawn: [1000, 1040],
  hotspots: [
    { id: 'gate', kind: 'go', instant: true, to: 'atrium', spawn: [1000, 1060], label: '北京展馆<small>点一下进入</small>', rect: [700, 320, 1230, 595], at: [980, 612], pin: [965, 330] },
    { id: 'gate2', kind: 'go', instant: true, to: 'gate', spawn: [1000, 1060], label: '展馆正门<small>外景</small>', rect: [1300, 440, 1560, 520], at: [1000, 700], pin: [1420, 452] },
    { id: 'pad', kind: 'go', instant: true, to: 'plaza', spawn: [170, 830], label: '← 展馆入口', rect: [0, 1040, 320, 1141], at: [220, 1100], pin: [150, 1045] },
  ],
  fx: {
    falls: [{ x: 150, y: 640, w: 80, h: 50 }, { x: 1770, y: 635, w: 70, h: 50 }, { x: 905, y: 560, w: 190, h: 30 }],
    lamps: [[80, 400, 70, 0x8fd8ff], [1920, 400, 70, 0x8fd8ff], [475, 480, 40, 0x8fd8ff], [1520, 480, 40, 0x8fd8ff], [300, 690, 44], [1700, 690, 44], [1000, 520, 60]],
    leaves: [{ x: 150, y: 300, w: 420, h: 150, ground: 640 }, { x: 1430, y: 300, w: 420, h: 150, ground: 640 }],
    craft: { mask: [[[0, 0], [2000, 0], [2000, 300], [1240, 300], [1180, 330], [840, 330], [760, 300], [0, 300]]], box: [0, 0, 2000, 300],
      lanes: [{ y: 80, dir: 1, n: 3, w: 54, v: 24, haze: 0xfff0e6, a: 0.95 }, { y: 160, dir: -1, n: 3, w: 38, v: 16, haze: 0xffe2d6, a: 0.85 }, { y: 235, dir: 1, n: 3, w: 26, v: 11, haze: 0xf6d6cf, a: 0.75 }] },
    motes: [300, 300, 1700, 1000],
  },
};

// ---------- 展馆正门 ----------
// 远近：台阶边的灯箱约 1 米高：脚在 730 的人高约 85，画面最下面约 430。
export const gate = {
  id: 'gate', name: '北京馆 · 展馆正门', w: 2000, h: 1141,
  bg: { hi: 'assets/bg/gate_v2.jpg' },      // v2：画里的飞碟已修掉，原图 gate.jpg 留着
  depth: { k: 0.93, y0: 639 },
  walk: [[40, 790], [540, 735], [700, 702], [1300, 702], [1440, 735], [1960, 790], [1960, 1138], [40, 1138]],
  spawn: [1000, 1060],
  hotspots: [
    { id: 'door', kind: 'go', instant: true, to: 'atrium', spawn: [1000, 1060], label: '进入主中庭', rect: [860, 430, 1140, 700], at: [1000, 708], pin: [1000, 440] },
    { id: 'guideL', kind: 'guide', label: '全息导视屏<small>展位一览</small>', rect: [350, 480, 560, 690], at: [520, 770], pin: [450, 480] },
    { id: 'guideR', kind: 'guide', label: '全息导视屏<small>展位一览</small>', rect: [1445, 480, 1655, 690], at: [1480, 770], pin: [1550, 480] },
    { id: 'back', kind: 'go', instant: true, to: 'avenue', spawn: [1000, 640], label: '← 中轴大道', rect: [0, 1040, 320, 1141], at: [220, 1100], pin: [150, 1045] },
  ],
  fx: {
    falls: [{ x: 170, y: 680, w: 70, h: 30 }, { x: 330, y: 680, w: 80, h: 30 }, { x: 1570, y: 680, w: 70, h: 30 }, { x: 1690, y: 680, w: 70, h: 30 }],
    lamps: [[450, 590, 150, 0x8fd8ff], [1550, 590, 150, 0x8fd8ff], [1000, 600, 100]],
    // 同上：换成画出来的机型，不要飞碟
    craft: { mask: [[[0, 0], [560, 0], [560, 60], [380, 140], [220, 240], [0, 300]], [[1340, 0], [2000, 0], [2000, 300], [1700, 240], [1500, 130], [1340, 60]]], box: [0, 0, 2000, 300],
      lanes: [{ y: 75, dir: 1, n: 3, w: 48, v: 22, haze: 0xfff0e6, a: 0.95 }, { y: 165, dir: -1, n: 2, w: 34, v: 15, haze: 0xffe2d6, a: 0.85 }, { y: 240, dir: 1, n: 2, w: 24, v: 10, haze: 0xf6d6cf, a: 0.75 }] },
    motes: [300, 300, 1700, 1000],
  },
};

// ---------- 首尔 ----------
// 这四张都是初稿图（1792 × 1024），坐标按 2000 × 1141 估着量的，没有对着网格细量。
// 馆内每边 5 个展位的名牌位置写在 pins 里（由近到远），pinScale 是名牌的大小。
const mirror = pts => pts.map(([x, y]) => [2000 - x, y]);
const hallSpots = (laneRect, lanePin, laneAt, scr) => [
  { id: 'lane', kind: 'lane', nolabel: true, rect: [0, 0, 0, 0], at: laneAt, pin: lanePin },
  { id: 'ad', kind: 'ad', instant: true, nolabel: true, rect: [scr.x, scr.y, scr.x + scr.w, scr.y + scr.h], at: laneAt, pin: [scr.x + scr.w / 2, scr.y + scr.h / 2] },
];
// 起飞视频所有首都共用一条、固定不变；到地球后每个首都两个画面，按这个首都自己的展馆设计画：
//   over：外观全貌（过场里播，镜头朝 focus 慢慢推近，focus 是图上 0–1 的位置）
//   name：[当地语言, 英文] 首都名，外观全貌上用全息激光打字打出来，当地语言在上、字大
//   voice：英语旁白「Welcome to 国家名」的声音文件（tools/mkvoice.ps1 念）；写 false 就整段不念
//   展馆入口：就是 scenes['plaza@城市']（落地页，能走动，点正门 1 下进馆）
// 新开一个首都：画好这两张，在 ARRIVE 里加一行、把它的落地页换成入口图。没加的首都照旧播画布动画。
export const DEPART_VIDEO = 'assets/video/depart_hd.mp4';
export const ARRIVE = {
  '首尔': { over: 'assets/cut/seoul_over.jpg', focus: [0.47, 0.5], voice: false, name: ['Seoul', ''] },
  '北京': { over: 'assets/cut/beijing_over.jpg', focus: [0.53, 0.46], voice: 'assets/voice/welcome_CN.wav', name: ['北京', 'Beijing'] },      // 「Welcome to China」      // voice：英语旁白「Welcome to Korea」，tools/mkvoice.ps1 念的
  ...ARRIVE30,      // 其余 30 国，见 js/arrive30.js
};
const seoulGate = {
  id: 'plaza', name: '首尔馆 · 展馆入口', w: 2000, h: 1141, bg: { hi: 'assets/bg/seoul_gate.jpg' }, depth: { k: 0.42, y0: 560 },
  walk: [[0, 1141], [0, 880], [330, 790], [700, 738], [1200, 738], [1390, 800], [1480, 885], [1660, 892], [2000, 902], [2000, 1141]],
  spawn: [1590, 940],
  hotspots: [
    { id: 'hall', kind: 'go', instant: true, to: 'atrium', spawn: null, label: '首尔展馆<small>点一下进入</small>', rect: [200, 140, 1390, 740], at: [950, 770], pin: [950, 330] },
    { id: 'ship', kind: 'go', instant: true, to: 'hall', spawn: [340, 835], label: '穿梭机<small>回天穹港</small>', rect: [1395, 655, 2000, 880], at: [1640, 915], pin: [1700, 650] },
  ],
  fx: {},
};
const seoulPlazaOld = {
  id: 'plaza', name: '首尔馆 · 落地广场', w: 2000, h: 1141, bg: { hi: 'assets/bg/seoul_plaza.jpg' }, depth: { k: 0.417, y0: 512 },
  walk: [[167, 1133], [167, 1038], [608, 781], [670, 692], [1451, 692], [1484, 725], [1317, 804], [1295, 893], [1451, 1004], [1674, 1133]],
  spawn: [1150, 960],
  hotspots: [
    { id: 'hall', kind: 'go', instant: true, to: 'atrium', spawn: null, label: '首尔展馆<small>点一下进入</small>', rect: [78, 200, 1964, 625], at: [1005, 700], pin: [1005, 290] },
    { id: 'ship', kind: 'go', instant: true, to: 'hall', spawn: [340, 835], label: '穿梭机<small>回天穹港</small>', rect: [1495, 625, 2000, 915], at: [1400, 940], pin: [1741, 630] },
  ],
  fx: {},
};
const scrA = { x: 857, y: 491, w: 290, h: 188, r: 4 }, scrB = { x: 859, y: 400, w: 279, h: 147, r: 4 }, scrC = { x: 818, y: 488, w: 365, h: 195, r: 4 };
const pinsA = [[150, 415], [290, 490], [410, 548], [500, 598], [585, 640]], pinsB = [[279, 368], [470, 440], [575, 478], [660, 512], [735, 548]], pinsC = [[160, 335], [379, 446], [564, 547], [650, 596], [722, 640]];
const seoulA = {       // 医疗器械馆：宫阙水上楼阁
  id: 'atrium', name: '首尔馆 · 医疗器械馆', w: 2000, h: 1141, bg: { hi: 'assets/bg/seoul_a.jpg' }, depth: { k: 0.81, y0: 737 },
  walk: [[167, 1127], [368, 1004], [625, 882], [781, 806], [937, 776], [1066, 776], [1216, 806], [1378, 882], [1640, 1004], [1841, 1127]],
  spawn: [1000, 1040], pins: { left: pinsA, right: mirror(pinsA) }, pinScale: [1.1, 1.0, 0.92, 0.84, 0.78],
  hotspots: hallSpots([900, 700, 1100, 770], [1000, 742], [1000, 800], scrA), adScreen: scrA, fx: {},
};
const seoulB = {       // 主展馆 · 民俗特色产品：韩屋街巷
  id: 'atrium', name: '首尔馆 · 主展馆', w: 2000, h: 1141, bg: { hi: 'assets/bg/seoul_b.jpg' }, depth: { k: 0.655, y0: 682 },
  walk: [[67, 1133], [67, 1032], [558, 831], [859, 709], [1138, 709], [1440, 831], [1931, 1032], [1931, 1133]],
  spawn: [1000, 1040], pins: { left: pinsB, right: mirror(pinsB) }, pinScale: [1.16, 1.0, 0.86, 0.76, 0.68],
  hotspots: hallSpots([900, 600, 1100, 700], [1000, 650], [1000, 740], scrB), adScreen: scrB, fx: {},
};
const seoulC = {       // 护肤品馆：月亮罐与韩纸
  id: 'atrium', name: '首尔馆 · 护肤品馆', w: 2000, h: 1141, bg: { hi: 'assets/bg/seoul_c.jpg' }, depth: { k: 0.75, y0: 714 },
  walk: [[290, 1133], [670, 893], [725, 826], [1283, 826], [1339, 893], [1719, 1133]],
  spawn: [1000, 1050], pins: { left: pinsC, right: mirror(pinsC) }, pinScale: [1.16, 1.02, 0.9, 0.82, 0.76],
  hotspots: hallSpots([900, 700, 1100, 780], [1000, 716], [1000, 840], scrC), adScreen: scrC, fx: {},
};
// 画面在 assets/bg/h_K01.jpg … h_C20.jpg（K=首尔 C=北京，01~20 是行业）。40 张图构图一样（中间通道、两边门面、尽头大屏），
// 所以场景数据按同一套规则算：大屏位置是 tools/hallmeta.js 从图上量的，名牌、可走范围、人物大小是照着大屏位置估的，没有逐张细量。
export const TRADES20 = ['文化艺术与工艺美术', '消费电子', '美妆个护', '食品饮料', '服装时尚', '家居家具', '汽车出行', '新能源', '生物医药与健康', '农业科技', '工业装备', '建材家装', '珠宝奢侈品', '母婴', '运动户外', '文旅', '教育', '金融科技', '企业软件与 AI', '游戏动漫'];
function tradeHall(k, city, trade) {
  const [x, y, w, h] = HALLMETA[k].scr, scr = { x, y, w, h, r: 4 }, vy = Math.min(Math.max(y + h * 0.75, 560), 700), top = Math.min(Math.max(y + h + 110, 780), 860);       // vy：远处地平线的高度；top：通道最远能走到哪
  const T = [0, 0.3, 0.52, 0.68, 0.8], left = T.map(t => [Math.round(170 + (790 - 170) * t), Math.round(vy - 200 + 170 * t)]);
  return { id: 'atrium', name: city + '馆 · ' + trade + '馆', w: 2000, h: 1141, bg: { hi: 'assets/bg/h_' + k + '.jpg' }, depth: { k: 0.74, y0: vy },
    walk: [[230, 1133], [760, top], [1240, top], [1770, 1133]], spawn: [1000, 1050], pins: DOOR_PINS, pinScale: DOOR_SCALE,
    hotspots: hallSpots([900, top - 70, 1100, top], [1000, top - 40], [1000, top + 30], scr), adScreen: scr, fx: {} };
}
Object.assign(HALLMETA, HALLMETA30);
const tradeHalls = {}; for (const [c, city] of [['K', '首尔'], ['C', '北京'], ...Object.entries(HALLS_READY).map(([city, c]) => [c, city])]) TRADES20.forEach((t, i) => { const k = c + String(i + 1).padStart(2, '0'); if (HALLMETA[k]) tradeHalls['h_' + k] = tradeHall(k, city, t); });
// 小项自己的画面：北京 · 食品饮料 · 酒水 1–3 馆（用哪张由 server.js 的 SUB_SCENES 定）。大屏位置是从图上量的（2000 × 1141）
Object.assign(HALLMETA, { C04J1: { scr: [904, 448, 192, 132] }, C04J2: { scr: [904, 444, 192, 132] }, C04J3: { scr: [904, 448, 192, 132] } });
for (const k of ['C04J1', 'C04J2', 'C04J3']) tradeHalls['h_' + k] = tradeHall(k, '北京', '食品饮料 · 酒水');
export const scenes = { atrium, plaza: beijingGate, hall, avenue, gate, seoulA, seoulB, seoulC, 'plaza@首尔': seoulPlazaOld, ...GATES30, ...tradeHalls };
