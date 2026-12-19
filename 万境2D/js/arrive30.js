// 图是 tools/mkcountryprompts.js 的提示词在 Tripo 出的，落地页和首尔、北京的展馆入口同一个构图：正对馆的中轴、下半部空地能走、穿梭机停在右下。
// 这 30 座首都只开放「飞过去、落地、在落地页走动」：馆内（20 个行业馆）还没画，点正门提示馆内布展中，不借用北京、首尔的馆内画面。
// 下面每行的数是对着带网格的落地页（2000 × 1141）量的：
//   top 台阶最底下一级的 y；sl、sr 台阶底的左右两端 x；left 左边从画面边到台阶的地面边线（绕开花坛、水池）
//   ship [左, 上, 右, 停机坪前沿 y, 舱门 x]；door 馆正门中心；bld 馆的左右范围和顶
const C = [
  ['CA', '加拿大', '渥太华', { top: 800, sl: 760, sr: 1180, left: [[0, 850], [450, 820]], ship: [1210, 690, 1960, 905, 1570], door: [1000, 680], bld: [360, 1600, 20] }, ['Ottawa', ''], 'Canada'],
  ['US', '美国', '华盛顿', { top: 830, sl: 340, sr: 1220, left: [[0, 820], [260, 840]], ship: [1100, 690, 1950, 925, 1640], door: [790, 620], bld: [300, 1300, 60] }, ['Washington, D.C.', ''], 'the United States'],
  ['MX', '墨西哥', '墨西哥城', { top: 730, sl: 770, sr: 1200, left: [[0, 790], [600, 760]], ship: [1100, 700, 1960, 905, 1520], door: [980, 380], bld: [400, 1560, 0] }, ['Ciudad de México', 'Mexico City'], 'Mexico'],
  ['BR', '巴西', '巴西利亚', { top: 690, sl: 820, sr: 1180, left: [[0, 830], [560, 825]], ship: [1100, 720, 1970, 945, 1380], door: [1000, 550], bld: [330, 1660, 230] }, ['Brasília', ''], 'Brazil'],
  ['AR', '阿根廷', '布宜诺斯艾利斯', { top: 780, sl: 480, sr: 1240, left: [[0, 870], [440, 800]], ship: [1300, 720, 1970, 900, 1600], door: [800, 620], bld: [120, 1460, 60] }, ['Buenos Aires', ''], 'Argentina'],
  ['GB', '英国', '伦敦', { top: 780, sl: 790, sr: 1200, left: [[0, 820], [700, 790]], ship: [1280, 720, 1980, 905, 1620], door: [980, 600], bld: [400, 1580, 0] }, ['London', ''], 'the United Kingdom'],
  ['FR', '法国', '巴黎', { top: 760, sl: 540, sr: 1300, left: [[0, 970], [240, 870], [480, 790]], ship: [1150, 710, 2000, 935, 1570], door: [980, 630], bld: [300, 1640, 0] }, ['Paris', ''], 'France'],
  ['ES', '西班牙', '马德里', { top: 710, sl: 610, sr: 1300, left: [[0, 860], [420, 780], [560, 730]], ship: [1200, 700, 2000, 905, 1600], door: [980, 560], bld: [440, 1560, 40] }, ['Madrid', ''], 'Spain'],
  ['DE', '德国', '柏林', { top: 760, sl: 660, sr: 1300, left: [[0, 790], [600, 770]], ship: [1220, 670, 2000, 890, 1590], door: [1000, 520], bld: [460, 1500, 0] }, ['Berlin', ''], 'Germany'],
  ['IT', '意大利', '罗马', { top: 780, sl: 400, sr: 1280, left: [[0, 830], [380, 790]], ship: [1140, 710, 2000, 925, 1630], door: [990, 560], bld: [200, 1400, 100] }, ['Roma', 'Rome'], 'Italy'],
  ['RU', '俄罗斯', '莫斯科', { top: 780, sl: 660, sr: 1340, left: [[0, 840], [520, 800]], ship: [1280, 670, 2000, 880, 1660], door: [1000, 560], bld: [520, 1440, 0] }, ['Москва', 'Moscow'], 'Russia'],
  ['SA', '沙特阿拉伯', '利雅得', { top: 770, sl: 700, sr: 1360, left: [[0, 790], [640, 780]], ship: [1220, 670, 2000, 880, 1680], door: [1000, 560], bld: [300, 1680, 120] }, ['الرياض', 'Riyadh'], 'Saudi Arabia'],
  ['IN', '印度', '新德里', { top: 690, sl: 560, sr: 1020, left: [[0, 840], [500, 740]], ship: [1170, 680, 2000, 895, 1640], door: [790, 500], bld: [300, 1260, 140] }, ['नई दिल्ली', 'New Delhi'], 'India'],
  ['ID', '印度尼西亚', '雅加达', { top: 780, sl: 480, sr: 1300, left: [[0, 860], [460, 790]], ship: [1280, 700, 2000, 915, 1660], door: [1000, 580], bld: [400, 1600, 80] }, ['Jakarta', ''], 'Indonesia'],
  ['JP', '日本', '东京', { top: 790, sl: 580, sr: 1140, left: [[0, 860], [500, 800]], ship: [1120, 670, 2000, 915, 1620], door: [860, 580], bld: [260, 1440, 110] }, ['Tokyo', ''], 'Japan'],
  ['TH', '泰国', '曼谷', { top: 780, sl: 660, sr: 1300, left: [[0, 830], [560, 790]], ship: [1160, 690, 2000, 935, 1660], door: [1000, 560], bld: [540, 1480, 50] }, ['กรุงเทพฯ', 'Bangkok'], 'Thailand'],
  ['AU', '澳大利亚', '堪培拉', { top: 740, sl: 300, sr: 1300, left: [[0, 770], [280, 745]], ship: [1230, 660, 2000, 885, 1650], door: [930, 520], bld: [340, 1540, 60] }, ['Canberra', ''], 'Australia'],
];

// 馆内 20 个行业馆已经画好的首都 → 国家代码（画面 assets/bg/h_XXnn.jpg）。在这里加一座，落地页点正门就进馆，server.js 也按这张表开馆（它直接读这一行）。
// 2026-12-01 先画巴黎、东京两座试点，同一天其余 28 座也画完，30 座全开。
export const HALLS_READY = { '渥太华': 'CA', '华盛顿': 'US', '墨西哥城': 'MX', '巴西利亚': 'BR', '布宜诺斯艾利斯': 'AR', '伦敦': 'GB', '巴黎': 'FR', '马德里': 'ES', '柏林': 'DE', '罗马': 'IT', '莫斯科': 'RU', '利雅得': 'SA', '新德里': 'IN', '雅加达': 'ID', '东京': 'JP', '曼谷': 'TH', '堪培拉': 'AU' };

// 一张落地页的场景数据（格式同 data.js 的 seoulGate）
function gate(code, cn, cap, m) {
  const [sx0, sy0, sx1, py, sdx] = m.ship, h = 2000, H = 1141;
  const startsLeft = m.left[0][0] === 0 ? [[0, H], ...m.left] : m.left;      // 左下角是花丛的（菲律宾、斐济）从画面底边中间开始
  const right = m.shipR || [[h, py + 5], [h, H]];
  const walk = [...startsLeft, [m.sl, m.top], [m.sr, m.top], ...(m.right || []), [sx0, py], ...right];
  const atY = py + 45, hallAt = [m.door[0], m.top + 15];
  return {
    id: 'plaza', name: '{0}馆 · 展馆入口', nameArgs: [cap], w: h, h: H, bg: { hi: `assets/bg/${code.toLowerCase()}_gate.jpg` },      // name 里的地名按访客语言换（main.js sceneName）
    depth: { k: 0.42, y0: m.top - 180 },      // 人物大小：照首尔、北京入口（台阶底往上 180 是远处的消失线）
    walk, spawn: [sdx - 60, atY],
    hotspots: [
      // 馆内画好了：点正门 1 下进主馆；还没画：不进馆，提示布展中（main.js 的 kind 'soon'）
      HALLS_READY[cap] ? { id: 'hall', kind: 'go', instant: true, to: 'atrium', spawn: null, label: '{0}展馆<small>点一下进入</small>', labelArgs: [cap], rect: [m.bld[0], m.bld[2], m.bld[1], m.top], at: hallAt, pin: [m.door[0], Math.max(m.bld[2] + 60, m.door[1] - 200)] }
        : { id: 'hall', kind: 'soon', instant: true, label: '{0}展馆<small>馆内布展中</small>', labelArgs: [cap], city: cap, rect: [m.bld[0], m.bld[2], m.bld[1], m.top], at: hallAt, pin: [m.door[0], Math.max(m.bld[2] + 60, m.door[1] - 200)] },
      { id: 'ship', kind: 'go', instant: true, to: 'hall', spawn: [340, 835], label: '穿梭机<small>回天穹港</small>', rect: [sx0 + 60, sy0, sx1, py], at: [sdx, atY], pin: [sdx, sy0] },
    ],
    fx: {},
  };
}

export const ARRIVE30 = {}, GATES30 = {}, VISIT_ONLY = [];
for (const [code, cn, cap, m, name, en] of C) {
  ARRIVE30[cap] = { over: `assets/cut/${code.toLowerCase()}_over.jpg`, focus: [0.5, 0.55], voice: `assets/voice/welcome_${code}.wav`, name: name[1] ? name : [name[0], ''], en };
  GATES30['plaza@' + cap] = gate(code, cn, cap, m);
  if (!HALLS_READY[cap]) VISIT_ONLY.push(cap);
}
