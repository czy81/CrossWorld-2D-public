// 展位骨架：一张空展位的画 + 门头的位置 + 屏幕的位置 + 陈列位。所有坐标按骨架画 1792 × 1024 算，是对着带网格的图量的（tools/skgrid.js）。
// 陈列位的编号所有骨架用同一套，这样产品自动摆放的规则不用跟着骨架改，换骨架产品也不用重摆：
//   SL / SR + 行 + 列  左、右后墙的陈列架（行 1 在最下面）；I1–I5 中岛台；CL / CR 1–5 左、右前面的展台；F1 放最高那件。
//   某个骨架没有的位子（比如只有 3 层的架子没有第 4 行）就不定义，摆在那里的产品不显示。
// pxcm：这个位置上 1 厘米画多少像素；max：产品最高画多少像素。
// 规格（照《开发总策划方案 V4》）：S 3×3 米、M 6×6 米、L 9×12 米、XL 18×18 米。每个规格 5 种（按展馆类别：1 科技数码 2 智造能源 3 健康美妆 4 时尚生活 5 文化风物）。
// 一个规格能放几件，按这张图上实际量出来的陈列位算，不是按名义上的数。
const W = 1792;
const grid = (S, side, xs, ys, o) => ys.forEach((y, r) => xs.forEach((x, c) => { S[`S${side}${r + 1}${c + 1}`] = { x: side === 'L' ? x : W - x, y, zone: 'shelf', ...o }; }));
const row = (S, pre, pts, o) => pts.forEach(([x, y], i) => { if (x != null) S[pre + (i + 1)] = { x, y, ...o }; });
const mirror = pts => pts.map(([x, y]) => [x == null ? null : W - x, y]);

function tea() { const S = {}, sy = [612, 549, 477, 402], cx = (x0, x1) => [1, 2, 3, 4].map(c => x0 + (x1 - x0) * (c - 0.5) / 4);
  sy.forEach((y, r) => { cx(350, 606).forEach((x, c) => S[`SL${r + 1}${c + 1}`] = { x, y, pxcm: 2.9, max: 64, zone: 'shelf' }); cx(1186, 1442).forEach((x, c) => S[`SR${r + 1}${c + 1}`] = { x, y, pxcm: 2.9, max: 64, zone: 'shelf' }); });
  [896, 762, 1030, 640, 1152].forEach((x, i) => S['I' + (i + 1)] = { x, y: 631, pxcm: 5.2, max: 130, zone: 'island' });
  [110, 180, 250, 320, 390].forEach((x, i) => S['CL' + (i + 1)] = { x, y: 640, pxcm: 4.6, max: 150, zone: 'counter' });
  [1382, 1442, 1502, 1562, 1622].forEach((x, i) => S['CR' + (i + 1)] = { x, y: 640, pxcm: 4.6, max: 150, zone: 'counter' });
  S.F1 = { x: 1668, y: 640, pxcm: 4.2, max: 200, zone: 'counter' }; return S; }

function L1() { const S = {};       // 科技数码：左右各 4 层悬浮层板，中间悬浮中岛台，两边各 2 个圆柱体验台
  grid(S, 'L', [505, 547, 588, 630], [574, 529, 476, 430], { pxcm: 2.2, max: 40 }); grid(S, 'R', [505, 547, 588, 630], [574, 529, 476, 430], { pxcm: 2.2, max: 40 });
  row(S, 'I', [[896, 645], [810, 645], [982, 645], [738, 644], [1054, 644]], { pxcm: 5, max: 120, zone: 'island' });
  const c = [[null], [null], [566, 607], [422, 632], [null]]; row(S, 'CL', c, { pxcm: 4.6, max: 130, zone: 'counter' }); row(S, 'CR', [[null], [null], [1226, 607], [null], [null]], { pxcm: 4.6, max: 130, zone: 'counter' });
  S.F1 = { x: 1370, y: 632, pxcm: 4.4, max: 190, zone: 'counter' }; return S; }

function L2() { const S = {};       // 智造能源：左右各 3 层宽大的金属架，正中大圆台，两边各一个低矮的方台
  grid(S, 'L', [334, 401, 469, 536], [598, 514, 413], { pxcm: 3.6, max: 86 }); grid(S, 'R', [334, 401, 469, 536], [598, 514, 413], { pxcm: 3.6, max: 86 });
  row(S, 'I', [[896, 652], [776, 648], [1016, 648], [690, 644], [1102, 644]], { pxcm: 5.4, max: 150, zone: 'island' });
  const c = [[220, 682], [285, 682], [350, 682], [415, 682], [480, 682]]; row(S, 'CL', c, { pxcm: 4.8, max: 150, zone: 'counter' }); row(S, 'CR', mirror(c).reverse().slice(0, 4), { pxcm: 4.8, max: 150, zone: 'counter' });
  S.F1 = { x: 1572, y: 682, pxcm: 4.6, max: 210, zone: 'counter' }; return S; }

function L3() { const S = {};       // 健康美妆：左右各 3 行 3 列胶囊形壁龛，中间水滴形中岛台，两边各一张弧形试用台
  grid(S, 'L', [482, 571, 652], [626, 561, 495], { pxcm: 2.2, max: 36 }); grid(S, 'R', [482, 571, 652], [626, 561, 495], { pxcm: 2.2, max: 36 });
  row(S, 'I', [[896, 668], [815, 668], [977, 668], [748, 667], [1044, 667]], { pxcm: 5, max: 120, zone: 'island' });
  const c = [[330, 676], [388, 676], [445, 676], [502, 676], [558, 676]]; row(S, 'CL', c, { pxcm: 4.6, max: 130, zone: 'counter' }); row(S, 'CR', mirror(c).reverse().slice(0, 4), { pxcm: 4.6, max: 130, zone: 'counter' });
  S.F1 = { x: 1462, y: 676, pxcm: 4.4, max: 190, zone: 'counter' }; return S; }

function L4() { const S = {};       // 时尚生活：左右各 2 个拱形壁龛、每个 4 层，中间大理石中岛台，两边各一组三级台阶展台
  grid(S, 'L', [470, 530, 645, 705], [570, 532, 495, 457], { pxcm: 2, max: 32 }); grid(S, 'R', [470, 530, 645, 705], [570, 532, 495, 457], { pxcm: 2, max: 32 });
  row(S, 'I', [[896, 614], [800, 614], [992, 614], [708, 613], [1084, 613]], { pxcm: 5.2, max: 130, zone: 'island' });
  const c = [[300, 676], [380, 600], [440, 600], [500, 600], [575, 676]]; row(S, 'CL', c, { pxcm: 4.6, max: 130, zone: 'counter' }); row(S, 'CR', [[1217, 676], [1292, 600], [1352, 600], [1412, 600], [null]], { pxcm: 4.6, max: 130, zone: 'counter' });
  S.F1 = { x: 1492, y: 676, pxcm: 4.4, max: 200, zone: 'counter' }; return S; }

function L5() { const S = {};       // 文化风物：左右各一座多宝格博古架，中间长条案，两边各一张方展台
  grid(S, 'L', [505, 572, 630], [575, 527, 485, 442], { pxcm: 2.2, max: 36 }); grid(S, 'R', [505, 572, 630], [575, 527, 485, 442], { pxcm: 2.2, max: 36 });
  row(S, 'I', [[896, 622], [812, 622], [980, 622], [732, 622], [1060, 622]], { pxcm: 5.2, max: 130, zone: 'island' });
  row(S, 'CL', [[null], [425, 622], [480, 622], [535, 622], [null]], { pxcm: 4.6, max: 130, zone: 'counter' }); row(S, 'CR', [[null], [1257, 622], [1312, 622], [null], [null]], { pxcm: 4.6, max: 130, zone: 'counter' });
  S.F1 = { x: 1367, y: 622, pxcm: 4.4, max: 200, zone: 'counter' }; return S; }

// ---- S、M、XL 规格（2026-11-30 量的，图是 1792 初稿）
// 小、中规格：屏幕左右各一组架子（xs 是左边那组每一列的 x，右边对称；ys 从最下面一层往上数），前面是展台 I，中规格两边还各有一个小展台 CL / CR
function flat({ xs, ys, sh, I, C }) { const S = {}; grid(S, 'L', xs, ys, sh); grid(S, 'R', xs, ys, sh);
  row(S, 'I', I.xs.map(x => [x, I.y]), { pxcm: 5, max: 120, zone: 'island' });
  if (C) { row(S, 'CL', C.xs.map(x => [x, C.y]), { pxcm: 4.6, max: 120, zone: 'counter' }); row(S, 'CR', C.xs.map(x => [W - x, C.y]), { pxcm: 4.6, max: 120, zone: 'counter' }); }
  return S; }
// 特大规格：两边的陈列墙是斜着往里收的（近大远小）。xs 是左墙每一列的 x（从外到里），yOut / yIn 是最外一列和最里一列每层隔板的上沿（产品站的地方，从最下面一层往上），mOut / mIn 是外、里两头产品最高画多少像素（可以是每层一个数）；
// 隔板上沿要对着 4k 图量（tools 里没有现成的，2026-11-30 是放大格子图逐层量的）：量成格子中间，产品就飘在半空。
// 中间一张长中岛台（7 个位），左右前方各一张长展台（各 5 个位，pts 是左边那张从外到里的点）
function wide({ xs, yOut, yIn, yOutR = yOut, yInR = yIn, mOut, mIn, iy, ixs = [896, 811, 981, 726, 1066, 655, 1137], pts }) { const S = {}, x0 = xs[0], x1 = xs[xs.length - 1];      // yOutR / yInR：右墙和左墙不对称时单独给
  const at = (m, r) => Array.isArray(m) ? m[r] : m;      // 限高可以每层不一样（层距不一样的架子）
  yOut.forEach((y0, r) => xs.forEach((x, c) => { const t = (x - x0) / (x1 - x0 || 1), o = { y: Math.round(y0 + (yIn[r] - y0) * t), pxcm: 2, max: Math.round(at(mOut, r) + (at(mIn, r) - at(mOut, r)) * t), zone: 'shelf' }; S[`SL${r + 1}${c + 1}`] = { x, ...o }; S[`SR${r + 1}${c + 1}`] = { x: W - x, ...o, y: Math.round(yOutR[r] + (yInR[r] - yOutR[r]) * t) }; }));
  row(S, 'I', ixs.map(x => [x, iy]), { pxcm: 4.4, max: 110, zone: 'island' });
  row(S, 'CL', pts, { pxcm: 4, max: 100, zone: 'counter' }); row(S, 'CR', mirror(pts), { pxcm: 4, max: 100, zone: 'counter' });
  return S; }
const M5P = { xs: [527, 590, 652], ys: [622, 560, 495], sh: { pxcm: 2.6, max: 46 }, I: { xs: [896, 795, 997], y: 650 }, C: { xs: [420, 490], y: 657 } };
const XL5P = { xs: [350, 405, 460, 514, 566, 615], yOut: [622, 584, 547, 495, 441], yIn: [622, 584, 547, 495, 441], mOut: [32, 30, 44, 44, 42], mIn: [32, 30, 44, 44, 42], iy: 632, ixs: [896, 825, 967, 754, 1038, 692, 1100], pts: [[300, 648], [355, 643], [410, 638], [465, 634], [515, 630]] };
// 架子每一列高低不一样时（品牌展位有几张是这样）：cols 是左墙每一列 [x, 这一列每层隔板上沿的 y（从下往上）]，右墙对称。中岛台、展台沿用 base 里的
function cols(base, list, o) { const S = Object.fromEntries(Object.entries(base).filter(([k]) => !/^S[LR]\d\d$/.test(k)));
  list.forEach(([x, ys], c) => ys.forEach((y, r) => { S[`SL${r + 1}${c + 1}`] = { x, y, zone: 'shelf', ...o }; S[`SR${r + 1}${c + 1}`] = { x: W - x, y, zone: 'shelf', ...o }; }));
  return S; }
const sk = (id, name, sign, screen, slots) => ({ id, size: id.replace(/\d/, ''), name, img: `assets/skeletons/${id}.jpg`, sign, screen, slots });
const MORE = [
  sk('S1', '科技数码', [318, 48, 1160, 110], [762, 388, 272, 165, '8px'], flat({ xs: [505, 615], ys: [570, 458], sh: { pxcm: 4, max: 80 }, I: { xs: [850, 945], y: 642 } })),
  sk('S2', '智造能源', [300, 45, 1192, 125], [768, 396, 256, 134, '2px'], flat({ xs: [480, 620], ys: [682, 535], sh: { pxcm: 4.5, max: 110 }, I: { xs: [845, 950], y: 594 } })),
  sk('S3', '健康美妆', [270, 35, 1255, 112], [757, 383, 280, 178, '4px'], flat({ xs: [540, 645], ys: [643, 495], sh: { pxcm: 4, max: 46 }, I: { xs: [840, 952], y: 662 } })),
  sk('S4', '时尚生活', [270, 40, 1252, 108], [768, 342, 256, 184, '2px'], flat({ xs: [468, 625], ys: [657, 462], sh: { pxcm: 4, max: 95 }, I: { xs: [850, 942], y: 632 } })),
  sk('S5', '文化风物', [250, 42, 1290, 95], [785, 400, 222, 135, '2px'], flat({ xs: [537, 640], ys: [595, 490], sh: { pxcm: 4, max: 80 }, I: { xs: [840, 952], y: 634 } })),
  sk('M1', '科技数码', [190, 42, 1412, 128], [723, 398, 346, 195, '4px'], flat({ xs: [445, 537, 630], ys: [570, 495, 420], sh: { pxcm: 3, max: 55 }, I: { xs: [896, 800, 992], y: 642 }, C: { xs: [430, 505], y: 642 } })),
  sk('M2', '智造能源', [145, 45, 1502, 125], [702, 393, 382, 202, '2px'], flat({ xs: [412, 493, 575], ys: [630, 557, 484], sh: { pxcm: 3, max: 55 }, I: { xs: [896, 790, 1002], y: 650 }, C: { xs: [355, 430], y: 638 } })),
  sk('M3', '健康美妆', [125, 45, 1545, 120], [718, 385, 358, 210, '16px'], flat({ xs: [432, 532, 628], ys: [624, 544, 464], sh: { pxcm: 2.5, max: 42 }, I: { xs: [896, 780, 1012], y: 650 }, C: { xs: [310, 400], y: 664 } })),
  sk('M4', '时尚生活', [125, 38, 1545, 110], [726, 357, 340, 228, '2px'], flat({ xs: [425, 522, 618], ys: [606, 507, 406], sh: { pxcm: 3, max: 55 }, I: { xs: [896, 790, 1002], y: 630 }, C: { xs: [375, 465], y: 642 } })),
  sk('M5', '文化风物', [228, 50, 1340, 135], [723, 397, 350, 212, '2px'], flat(M5P)),
  sk('XL1', '科技数码', [80, 65, 1640, 142], [703, 425, 388, 160, '6px'], wide({ xs: [252, 325, 380, 430, 476, 520], yOut: [618, 570, 512, 448], yIn: [578, 540, 502, 460], mOut: 44, mIn: 28, iy: 622, pts: [[250, 646], [310, 640], [370, 633], [430, 627], [490, 620]] })),
  sk('XL2', '智造能源', [118, 82, 1557, 98], [640, 415, 508, 218, '2px'], wide({ xs: [223, 302, 362, 410, 450, 483, 512], yOut: [646, 568, 490, 405], yIn: [627, 584, 545, 500], yOutR: [645, 572, 495, 418], mOut: 52, mIn: 30, iy: 676, pts: [[220, 693], [290, 687], [360, 681], [430, 675], [500, 669]] })),
  sk('XL3', '健康美妆', [75, 75, 1640, 105], [675, 380, 450, 193, '26px'], wide({ xs: [308, 378, 443, 500, 560], yOut: [580, 535, 486, 436, 388], yIn: [566, 531, 493, 456, 415], mOut: 30, mIn: 24, iy: 618, pts: [[230, 652], [290, 645], [350, 638], [410, 632], [470, 625]] })),
  sk('XL4', '时尚生活', [75, 68, 1642, 120], [685, 410, 422, 185, '14px'], wide({ xs: [248, 320, 378, 435, 490, 545, 592], yOut: [666, 600, 505, 442, 381], yIn: [618, 581, 522, 483, 444], mOut: 46, mIn: 26, iy: 630, pts: [[350, 648], [410, 641], [470, 634], [525, 628], [575, 621]] })),
  sk('XL5', '文化风物', [55, 62, 1682, 115], [752, 415, 288, 192, '2px'], wide(XL5P)),
];

// sign：门头灯箱的位置（名字叠在这里）；screen：后墙屏幕的位置和形状（官网主图叠在这里）
export const SKELETONS = {
  tea: { id: 'tea', size: 'L', name: '茶具（原版）', img: 'assets/booth/tea_f.jpg', sign: [60, 55, 1675, 95], screen: [747, 312, 296, 296, '50%'], slots: tea() },
  L1: { id: 'L1', size: 'L', name: '科技数码', img: 'assets/skeletons/L1.jpg', sign: [84, 62, 1624, 80], screen: [727, 398, 338, 179, '4px'], slots: L1() },
  L2: { id: 'L2', size: 'L', name: '智造能源', img: 'assets/skeletons/L2.jpg', sign: [136, 44, 1522, 102], screen: [698, 393, 396, 199, '3px'], slots: L2() },
  L3: { id: 'L3', size: 'L', name: '健康美妆', img: 'assets/skeletons/L3.jpg', sign: [110, 58, 1572, 118], screen: [757, 377, 278, 278, '50%'], slots: L3() },
  L4: { id: 'L4', size: 'L', name: '时尚生活', img: 'assets/skeletons/L4.jpg', sign: [88, 56, 1616, 104], screen: [803, 356, 186, 252, '93px 93px 0 0'], slots: L4() },
  L5: { id: 'L5', size: 'L', name: '文化风物', img: 'assets/skeletons/L5.jpg', sign: [172, 42, 1448, 104], screen: [735, 332, 322, 322, '50%'], slots: L5() },
  ...Object.fromEntries(MORE.map(x => [x.id, x])),
};
// 展馆类别 → 骨架。科技相关的三类（科技数码、智造能源、健康美妆）都是未来科技感。server.js 里有同一张表（SK_OF_TRADE），改一处要改两处。
export const TRADE_SKELETON = { '消费电子': 'L1', '企业软件与 AI': 'L1', '金融科技': 'L1', '游戏动漫': 'L1', '汽车出行': 'L2', '新能源': 'L2', '工业装备': 'L2', '生物医药与健康': 'L3', '美妆个护': 'L3', '母婴': 'L3',
  '服装时尚': 'L4', '珠宝奢侈品': 'L4', '家居家具': 'L4', '建材家装': 'L4', '运动户外': 'L4', '文化艺术与工艺美术': 'L5', '食品饮料': 'L5', '农业科技': 'L5', '文旅': 'L5', '教育': 'L5', '民俗特色产品': 'L5' };
// 编号 = 原骨架 + 品牌，比如 L5_BA。商家页里只有「食品饮料 · 酒水」的展位才看得到这几张，排在最前面。
export const BRANDS = { BA: '测试品牌A', BB: '测试品牌B', BC: '测试品牌C', BD: '测试品牌D' };
// 但有几张品牌图的陈列墙和文化风物那张不一样（测试品牌A墙上有窑洞、麦穗浮雕，测试品牌B、测试品牌D的架子高低不齐），这几张单独量（2026-11-30，对着 4k 图量的隔板上沿）
const BRAND_SLOTS = {
  M5_BA: () => flat({ ...M5P, xs: [521, 590, 659], ys: [584, 506, 430] }),      // 三层壁龛比文化风物那张整体高一格，再下面是砖砌的窑口
  L5_BB: () => cols(L5(), [[497, [608, 545, 480, 412]], [569, [572, 502, 434]], [634, [657, 572, 502]]], { pxcm: 2.2, max: 36 }),      // 中间一列最下面一格被前面的条案挡住，不放
  L5_BA: () => cols(L5(), [[496, [583, 516, 448]], [566, [583, 516, 448]]], { pxcm: 2.2, max: 36 }),    // 只有两列壁龛，第三列是麦穗浮雕
  L5_BD: () => cols(L5(), [[505, [575, 527, 485, 442]], [572, [575, 527, 485, 442]], [634, [616, 526, 439]]], { pxcm: 2.2, max: 36 }),      // 最里一列是三层高格
  XL5_BA: () => wide({ ...XL5P, xs: [350, 405, 460, 514, 566], yOut: [566, 506, 446], yIn: [566, 506, 446], mOut: 46, mIn: 46 }),      // 三层五列壁龛，下面是窑洞、最里一列是麦穗浮雕
  XL5_BC: () => wide({ ...XL5P, yOut: [621, 551, 498, 443], yIn: [621, 551, 498, 443], mOut: [52, 44, 44, 42], mIn: [52, 44, 44, 42] }),      // 最下面两层是一整格（里面画着窑口）
};
for (const z of ['S', 'M', 'L', 'XL']) for (const [b, name] of Object.entries(BRANDS)) { const base = SKELETONS[z + '5'], id = z + '5_' + b; SKELETONS[id] = { ...base, id, name: name + '品牌展位', brand: b, img: 'assets/skeletons/' + id + '.jpg', ...(BRAND_SLOTS[id] ? { slots: BRAND_SLOTS[id]() } : {}) }; }
export const BRAND_BY_SIZE = Object.fromEntries(['S', 'M', 'L', 'XL'].map(z => [z, Object.keys(BRANDS).map(b => z + '5_' + b)]));
const BY_IMG = Object.fromEntries(Object.values(SKELETONS).map(s => [s.img, s]));
// 示例商家各自的骨架图（assets/merchants/xxx/skeleton_f.jpg）是茶具原版换色，位置和茶具一样
export const skeletonOf = src => BY_IMG[src] || SKELETONS.tea;
export const PICKABLE = ['L1', 'L2', 'L3', 'L4', 'L5'];
export const SIZES = ['S', 'M', 'L', 'XL'], SIZE_NAME = { S: 'S 小型', M: 'M 中型', L: 'L 大型', XL: 'XL 品牌馆' };
export const BY_SIZE = Object.fromEntries(SIZES.map(z => [z, [1, 2, 3, 4, 5].map(k => z + k).filter(id => SKELETONS[id])]));
export const slotCount = sk => Object.keys(sk.slots).length;
export const kindOf = sk => +String(sk.id).slice(-1) || 5;                                   // 这张骨架是哪一类（1–5）；茶具原版算文化风物
export const kindOfTrade = trade => +String(TRADE_SKELETON[trade] || 'L5').slice(-1);
// 按产品件数挑规格：同一类里，从小到大第一个摆得下的；都摆不下就用最大的
export function sizeFor(n, kind) { const has = SIZES.filter(z => SKELETONS[z + kind]); return has.find(z => slotCount(SKELETONS[z + kind]) >= n) || has[has.length - 1] || 'L'; }
export const skeletonFor = (trade, n) => { const k = kindOfTrade(trade); return SKELETONS[sizeFor(n, k) + k] || SKELETONS['L' + k]; };

// 摆放规则：一件产品占一个位子，不重复摆。先摆中岛台和前面的展台（看得最清楚），再摆后墙的架子（从齐眼的那一层往上下两边摆，左右对称）；最高的那件（30 厘米以上）放 F1。
// keep 是已经摆好的：位子还在的不动，其余的接着往空位上摆（读一件摆一件、商家拖过的位置、换骨架后还在的位置都不会被打乱）。
function slotOrder(slots) {
  const ids = Object.keys(slots), num = k => +k.replace(/\D/g, ''), by = re => ids.filter(k => re.test(k)).sort((a, b) => num(a) - num(b)), cl = by(/^CL\d+$/), cr = by(/^CR\d+$/), C = [], S = [];
  for (let i = 0; i < Math.max(cl.length, cr.length); i++) { if (cl[i]) C.push(cl[i]); if (cr[i]) C.push(cr[i]); }
  const sh = ids.filter(k => /^S[LR]\d\d$/.test(k)), rows = Math.max(0, ...sh.map(k => +k[2])), cols = Math.max(0, ...sh.map(k => +k[3])), order = [];
  for (let d = 0, mid = Math.ceil(rows / 2); order.length < rows; d++) { if (d === 0) order.push(mid); else { if (mid + d <= rows) order.push(mid + d); if (mid - d >= 1) order.push(mid - d); } }
  for (const r of order) for (let c = 1; c <= cols; c++) for (const s of ['SL', 'SR']) if (slots[s + r + c]) S.push(s + r + c);
  return { open: [...by(/^I\d+$/), ...C], shelf: S };
}
export function place(products, slots, keep = []) {
  if (!slots) return keep;
  const ids = new Set(products.map(p => p.id)), out = [], usedS = new Set(), usedP = new Set(), put = (s, pid) => { out.push({ slot: s, pid }); usedS.add(s); usedP.add(pid); };
  for (const x of keep) if (slots[x.slot] && ids.has(x.pid) && !usedS.has(x.slot) && !usedP.has(x.pid)) put(x.slot, x.pid);
  const o = slotOrder(slots), free = l => l.find(s => !usedS.has(s)), left = () => products.filter(p => !usedP.has(p.id)), f1 = slots.F1 ? ['F1'] : [];
  const tall = left().filter(p => p.h >= 0.30).sort((a, b) => b.h - a.h)[0]; if (tall && slots.F1 && !usedS.has('F1')) put('F1', tall.id);
  for (const p of left().filter(p => p.h > 0.26)) { const s = free(o.open) || free(f1); if (s) put(s, p.id); }      // 架子放不下高的，高的先占台面
  for (const p of left()) { const s = free(o.open) || free(o.shelf) || free(f1); if (s) put(s, p.id); }
  return out;
}
