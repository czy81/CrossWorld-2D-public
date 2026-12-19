// 万境 2D · 形象工坊 → 天穹港出发大厅 → 再入过场 → 落地广场 → 主中庭 → 展位
import { L, LANGS, tx, tp, city, country, orig, setLang, esc } from './i18n.js';      // 多语言：界面文字写中文，显示时 tx() 换成访客的语言
import { CAPITALS } from './capitals.js';
import { pic, RES } from './img.js';
if (RES === '4k') document.querySelector('.wsbg').src = pic('assets/bg/workshop.jpg');
import { Scene, Actor, PIXI } from './scene.js';
import { scenes, DOOR_PINS, DOOR_SCALE, DEPART_VIDEO, ARRIVE } from './data.js';
import { AD_REEL, AD_REEL_SCENE } from './adreel.js';
import { Booth } from './booth.js';
import * as Flight from './flight.js';
import * as Bgm from './bgm.js';      // 天穹港背景轻音乐
import * as Stage from './stage.js';
import { HoloGlobe } from './hologlobe.js';

const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const mem = {}, LS = { get(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch { } return mem[k] ?? null; }, set(k, v) { mem[k] = String(v); try { localStorage.setItem(k, v); } catch { } }, del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { } } };      // 浏览器不让用 localStorage（隐私模式等）时退回内存，不能因此整个起不来
const im0 = p => (p && p.images && p.images[0] && p.images[0].src) || '';      // 产品可能一张图都没有，别直接 images[0].src
const qs = new URLSearchParams(location.search);
const FACES = ['A01', 'A02', 'A03', 'A04', 'A05', 'A08', 'A12', 'A13'];
const charOf = f => 'c' + f.slice(1);
const S = { face: 'A01', coin: 0, sound: true, auto: true, cards: [], tasks: { booth: false, product: false, ad: false }, view: 'scene', scene: null, inBoothAt: 0, started: false };
const TASKS = [['booth', '走进一个展位', 100], ['product', '点开一件产品', 100], ['ad', '走到广告大屏前', 50]];

// ---------- 小工具 ----------
function toast(html, ms = 3200) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html; $('#toasts').append(t); setTimeout(() => t.remove(), ms); return t; }
function log(html) { const d = document.createElement('div'); d.innerHTML = html; $('#log').append(d); while ($('#log').children.length > 4) $('#log').firstChild.remove(); return d; }
function task(id) { if (S.tasks[id]) return; S.tasks[id] = true; const t = TASKS.find(x => x[0] === id); S.coin += t[2]; $('#coin').textContent = S.coin; $('#taskN').textContent = Object.values(S.tasks).filter(Boolean).length + '/3'; toast(tx('任务完成：{0}　◈ +{1}', tx(t[1]), t[2])); }
function panel(html) { const p = $('#panel'); if (!html) { p.hidden = true; return; } p.innerHTML = html; p.hidden = false; }
document.addEventListener('pointerdown', e => { if (!e.target.closest('#panel,.pill,.sign,#strip,.lab,[data-act]')) panel(null); if (!e.target.closest('.search')) $('#results').hidden = true; });
const fade = on => $('#fade').classList.toggle('on', on);

// ---------- 人物：行走图 ----------
const sheets = {}, metas = {};
async function loadMetas() { await Promise.all(FACES.map(async f => { try { const r = await fetch(`assets/chars/${charOf(f)}.json`); if (r.ok) { const m = await r.json(); if (m.sheets.side && m.sheets.front && m.sheets.back && m.sheets.idle) metas[f] = m; } } catch { } })); }
async function loadSheet(f) {
  if (sheets[f]) return sheets[f]; const meta = metas[f]; if (!meta) return null;
  const out = { height: meta.height, fps: meta.fps, frames: {}, idle: {}, meta };
  for (const [name, sh] of Object.entries(meta.sheets)) {
    const tex = await PIXI.Assets.load(sh.file); const fr = [];
    for (let i = 0; i < sh.n; i++) fr.push(new PIXI.Texture({ source: tex.source, frame: new PIXI.Rectangle(i * sh.cw, 0, sh.cw, sh.ch) }));
    if (name === 'idle') { out.idle.front = fr[0]; out.idle.side = fr[1]; out.idle.back = fr[2]; } else out.frames[name] = fr;
  }
  return sheets[f] = out;
}
const frameCache = {};
async function idleUrl(f, i) {      // 站姿图里裁一帧当普通图片用：0 正面（形象工坊），2 背影（展位里）
  const m = metas[f]?.sheets.idle; if (!m) return null; const key = f + i; if (frameCache[key]) return frameCache[key];
  const im = new Image(); im.src = m.file; await im.decode(); const cv = document.createElement('canvas'); cv.width = m.cw; cv.height = m.ch; cv.getContext('2d').drawImage(im, i * m.cw, 0, m.cw, m.ch, 0, 0, m.cw, m.ch);
  return frameCache[key] = cv.toDataURL('image/png');
}

// ---------- 场景 ----------
const scene = new Scene($('#scene'), { hi: !qs.has('lo'), debug: qs.has('debug') });
let list = [], previews = {}, panes = {}, booth = null, boothData = null, me = null, meBack = null, audio = null, labs = [];
const D = () => scene.d;

async function spawnMe(at) {
  let pos = at || (me ? [me.x, me.y] : D().spawn); if (me) scene.removeActor(me);
  if (pos[1] > scene.bottomY()) pos = scene.nav.nearest([pos[0], scene.bottomY()]) || pos;       // 出场的位置在屏幕底下看不到时，往上挪到看得到的地方，这样一进来就能看到画面顶部
  const sheet = await loadSheet(S.face);
  me = scene.addActor(new Actor({ x: pos[0], y: pos[1], face: `assets/faces/${S.face}.jpg`, sheet, isMe: true }));
  meBack = await idleUrl(S.face, 2); for (const b of Object.values(panes)) if (b.built) b.setMe(meBack);
}
// ---------- 展馆的编排：城市 → 行业 → 馆。一个馆 = 10 个展位（左右各 5 个）。
// 每个行业用一种馆的画面（scene）；一个馆满了，就照同一张画面复制出下一个馆，馆数不封顶。main 是这座城市的主馆。
const emptyHall = () => ({ left: [null, null, null, null, null], right: [null, null, null, null, null] });
const WORLD = {}; let SOON = {};       // 从服务器的 /api/world 拿：没上线的展位只知道「有人订了」（'#busy'）
async function loadWorld() { const w = await (await fetch('/api/world', { cache: 'no-store' })).json(), conv = x => !x ? null : x.live ? x.id : '#busy'; SOON = w.soon || {};
  for (const [c, T] of Object.entries(w.cities)) WORLD[c] = T.map(t => { const subs = t.subs || [''], hs = t.hallSub || t.halls.map(() => 0), seen = subs.map(() => 0), hsc = t.hallScene || [];
    return { trade: t.trade, scene: t.scene, main: t.main, subs, halls: t.halls.map((H, i) => ({ left: H.slice(0, 5).map(conv), right: H.slice(5).map(conv), sub: subs[hs[i]], si: hs[i], no: seen[hs[i]]++, scene: scenes[hsc[i]] ? hsc[i] : t.scene })) }; }); }      // 馆排成一列（S.hall 是这一列里的第几个），每个馆记着属于哪个小项（sub）、是这个小项的第几馆（no）
const subHalls = (t, si) => t.halls.map((h, i) => [h, i]).filter(([h]) => h.si === si);       // 一个小项的所有馆：[馆, 在整列里的位置]
const flatHall = (t, sub, no) => { const si = Math.max(0, t.subs.indexOf(sub || '')), L = subHalls(t, si); return (L[Math.min(Math.max(0, no | 0), L.length - 1)] || [0, 0])[1]; };
S.city = '北京'; S.trade = 0; S.hall = 0;
const trades = () => WORLD[S.city] || WORLD['北京'], curTrade = () => trades()[S.trade] || trades()[0], curHall = () => curTrade().halls[S.hall] || curTrade().halls[0];
const hallCount = h => h.left.concat(h.right).filter(x => x && x !== '#busy').length, hallTitle = () => tx('{0}馆 · {1}{2} · {3} 馆', tp(S.city), tp(curTrade().trade) + (curHall().sub ? ' · ' + tp(curHall().sub) : ''), curTrade().main ? tx('（主馆）') : '', curHall().no + 1);
const sceneName = () => S.scene === 'atrium' ? hallTitle() : tx(D().name, ...(D().nameArgs || []).map(tp));       // 左上角和「到达」记录里的地名
const fetchBooths = async () => (await fetch('/api/booths?lang=' + L, { cache: 'no-store' })).json();       // 商家内容按访客的语言要
const SC = id => id === 'atrium' ? scenes[curHall().scene] : scenes[id + '@' + S.city] || scenes[id];       // 这一景现在该用哪份数据（各城市、各行业的画面不一样）
function setCity(c) { S.city = WORLD[c] || ARRIVE[c] ? c : '北京';      // ARRIVE 里有、WORLD 里没有的（其余 30 国）：只开放到落地页，展馆数据先借北京的，进不了馆
  S.trade = Math.max(0, trades().findIndex(t => t.main)); S.hall = 0; }
async function toHall(ti, hi) { if (S.busy) return; const same = S.scene === 'atrium' && ti === S.trade && hi === S.hall; if (same) return;
  const go = async () => { S.trade = ti; S.hall = hi; await goScene('atrium'); if (!hallCount(curHall())) toast(tx('这个馆正在招展，展位还空着。商家贴一个官网链接就能生成自己的展位。'), 4500); };
  if (!me) return go(); const pre = scenes[(trades()[ti].halls[hi] || {}).scene || trades()[ti].scene]; await travel([me.x, me.y - 90], () => PIXI.Assets.load(scene.bgUrl(pre)), go); }
function buildLabels() {
  $('#labels').innerHTML = '';
  const hall = curHall(), inHall = S.scene === 'atrium';
  labs = D().hotspots.filter(h => !(inHall && h.booth) && !h.nolabel).map(h => { const d = document.createElement('div'); d.className = 'lab ' + h.kind;
    d.innerHTML = tx(h.label, ...(h.labelArgs || []).map(tp)); d.onclick = () => scene.goHotspot(h); $('#labels').append(d); return [h, d]; });
  buildGlobeLabels();
  $('#hallNav').innerHTML = '';
  if (!inHall) return;
  // 展位名牌挂在各自展位门口上方：每边 5 个，近大远小，顺着展馆的纵深一层层排进去
  const PINS = DOOR_PINS, SCALE = DOOR_SCALE;
  for (const side of ['left', 'right']) hall[side].forEach((id, i) => { const b = id && list.find(x => x.id === id), n = (side === 'left' ? 1 : 6) + i, pin = [...PINS[side][i]];
    const d = document.createElement('div'); d.className = 'lab booth door' + (b ? '' : ' empty'); d.style.setProperty('--s', SCALE[i]); d.style.zIndex = 10 - i;       // 最远的第 5 个门牌挂在门头下面，不和第 4 个叠在一起
    d.innerHTML = `<i>${String(n).padStart(2, '0')}</i><span class="nm"><b>${b ? esc(b.company.name) : id ? tx('布展中') : tx('可预订')}</b>${b ? orig(b.company._o?.name, b.company.name, b.i18n?.src) : ''}</span>`; if (b) d.title = b.company.name;
    const h = { kind: 'booth', booth: id, at: [pin[0] + (side === 'left' ? 60 : -60), pin[1] + 230 * SCALE[i]], pin };
    d.onclick = () => { if (b) return scene.goHotspot(h); if (id) return toast(tx('这个位子已经有商家订了，正在布展，上线后就能看。'));
      const slot = (side === 'left' ? 0 : 5) + i, q = new URLSearchParams({ city: S.city, trade: curTrade().trade, sub: curHall().sub || '', hall: curHall().no, slot });       // 空位：商家点这里直接订这个位子
      panel(`<h3>${tx('{0} 号位 · 空位', String(n).padStart(2, '0'))}</h3><p>${hallTitle()}</p><p><small>${tx('这个位子还没有商家。贴一个官网链接，展位就自动搭出来。')}</small></p><a class="csend toMa" href="merchant.html?${q}" target="_top">${tx('我是商家，订这个位子')}</a>`); };
    $('#labels').append(d); labs.push([h, d]); });
  // 屏幕小的时候（手机）门牌相对画面更大：每个门牌至少排在上一个的下面，留 5 像素，所以什么屏幕都不会叠
  const doors = [...document.querySelectorAll('#labels .lab.door')], restack = () => { if (!doors[0] || !doors[0].isConnected) return; if (!scene.cam) return void setTimeout(restack, 300); const k = (scene.toScreen(1100, 0)[0] - scene.toScreen(100, 0)[0]) / 1000; if (!(k > 0)) return;
    doors.forEach((d, j) => { const h = labs.find(x => x[1] === d)[0]; h.side = j < 5 ? 'left' : 'right'; h.hw = d.offsetWidth * SCALE[j % 5] / 2; });
    for (const off of [0, 5]) for (let i = 1; i < 5; i++) { const h = labs.find(x => x[1] === doors[off + i])[0], up = labs.find(x => x[1] === doors[off + i - 1])[0], side = off ? 'right' : 'left';
      h.pin[1] = Math.max(PINS[side][i][1], up.pin[1] + (doors[off + i].offsetHeight * SCALE[i] + 5) / k); } };
  restack(); setTimeout(restack, 400); if (!window.__restackOn) { window.__restackOn = true; addEventListener('resize', () => window.__restack && window.__restack()); } window.__restack = restack;
  const L = subHalls(curTrade(), curHall().si), k = L.findIndex(x => x[1] === S.hall), nav = $('#hallNav'); nav.innerHTML = L.length > 1 ? [[-1, '‹ 上一馆'], [1, '下一馆 ›']].map(([dir, txt]) => { const to = L[k + dir]; return !to ? '' : `<button data-to="${to[1]}">${tx(txt)}<small>${tx('{0} 馆', to[0].no + 1)}</small></button>`; }).join('') : '';
  nav.querySelectorAll('button').forEach(x => x.onclick = () => toHall(S.trade, +x.dataset.to));
}
// 到任何一个馆最多点 2 下（开导览 1 下、点馆 1 下）
function openHalls(pickTrade) {
  const g = $('#globe'); let ti = pickTrade ?? S.trade; const here = S.scene === 'atrium';
  g.innerHTML = `<div class="gbox big"><button class="x">×</button><h3>${tx('展馆导览')} · ${tp(S.city)}</h3><p>${tx('左边选行业，右边点一个馆就过去。横着是行业里的小项，竖着是馆：每个馆 10 个展位，满了往下自动开下一个馆。')}</p><div class="gd"><div class="gdl"></div><div class="gdr"></div></div></div>`;
  const card = (t, h, i) => { const n = hallCount(h), cur = here && ti === S.trade && i === S.hall, names = h.left.concat(h.right).filter(x => x && x !== '#busy').map(id => (list.find(x => x.id === id) || { company: {} }).company.name).filter(Boolean).map(esc);
    return `<button class="${cur ? 'cur' : ''}" data-h="${i}" style="background-image:linear-gradient(rgba(4,24,34,.55),rgba(4,24,34,.86)),url(${pic(scenes[h.scene].bg.hi, '2k')})"><b>${tx('{0} 馆', h.no + 1)}</b><i>${cur ? tx('你在这里') : n >= 10 ? tx('满 10/10') : n ? tx('{0}/10 家', n) : tx('招展中')}</i><small>${names.length ? names.slice(0, 3).join(tx('、')) + (names.length > 3 ? tx(' 等') : '') : tx('还没有商家，10 个展位都可以订')}</small></button>`; };
  const draw = () => { const T = trades();
    g.querySelector('.gdl').innerHTML = T.map((t, i) => `<button class="${i === ti ? 'on' : ''}" data-t="${i}"><b>${tp(t.trade)}${t.main ? `<em>${tx('主馆')}</em>` : ''}</b><small>${t.subs.length > 1 ? tx('{0} 个小项 · ', t.subs.length) : ''}${tx('{0} 个馆 · {1} 家商家', t.halls.length, t.halls.reduce((n, h) => n + hallCount(h), 0))}</small></button>`).join('') +
      (SOON[S.city] || []).map(n => `<button disabled><b>${tp(n)}</b><small>${tx('待开放')}</small></button>`).join('') + `<button data-out="1"><b>${tx(ARRIVE[S.city] ? '↑ 回展馆入口' : '↑ 回落地广场')}</b><small>${tx('出展馆')}</small></button><a class="gdm" href="merchant.html?city=${encodeURIComponent(S.city)}${S.scene === 'atrium' ? '&trade=' + encodeURIComponent(curTrade().trade) + '&sub=' + encodeURIComponent(curHall().sub || '') : ''}" target="_top"><b>${tx('我是商家 · 入驻布展 ›')}</b><small>${tx('注册、搭展位、选位置')}</small></a>`;
    const t = T[ti];
    g.querySelector('.gdr').innerHTML = `<div class="gdc">${t.subs.map((sub, si) => { const L = subHalls(t, si);
      return `<div class="gdcol">${sub ? `<h4>${tp(sub)}<small>${tx('{0} 个馆 · {1} 家商家', L.length, L.reduce((n, [h]) => n + hallCount(h), 0))}</small></h4>` : ''}${L.map(([h, i]) => card(t, h, i)).join('')}</div>`; }).join('')}</div>`;
    g.querySelectorAll('.gdl [data-t]').forEach(b => b.onclick = () => { ti = +b.dataset.t; draw(); });
    g.querySelector('.gdl [data-out]').onclick = () => { g.hidden = true; if (S.scene !== 'plaza') travel(me ? [me.x, me.y + 90] : [1000, 760], () => PIXI.Assets.load(scene.bgUrl(SC('plaza'))), () => goScene('plaza')); };
    g.querySelectorAll('.gdc button').forEach(b => b.onclick = () => { g.hidden = true; toHall(ti, +b.dataset.h); });
  };
  draw(); g.hidden = false; const c = g.querySelector('.gdc .cur'); if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' }); /* 打开时滚到你所在的那一列、那个馆 */ g.querySelector('.x').onclick = () => g.hidden = true;
}
async function goScene(id, at, quiet) {
  if (S.view === 'booth') leaveBooth();
  if (!quiet) { fade(true); await wait(260); }
  try {      // 中途出错（图片 404、没有这一景的数据）也要把黑幕撤掉，不然访客黑屏卡死
    adTex = null; me = null;
    await scene.load(SC(id)); S.scene = id; S.view = 'scene'; holo?.dispose?.(); holo = D().holo ? new HoloGlobe(scene, D().holo) : null; gFace = -2;
    await spawnMe(at || SC(id).spawn); buildLabels(); if (D().adScreen) await buildAd(); else if (adEl) { adEl.pause?.(); adEl = null; adUrl = null; }      // 没有大屏的画面：停掉上一个馆的视频，不在后台接着下
    $('#whereName').textContent = sceneName(); requestAnimationFrame(fitWhere); $('#btnHalls').hidden = id !== 'atrium'; $('#timeSeg').hidden = !D().bg.night; $('#timeSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.t === 'day'));
    if (!quiet) log(`<i>${tx('[到达]')}</i> ${sceneName()}`);
  } catch (e) { console.error('goScene', id, e); throw e; }
  finally { if (!quiet) fade(false); }
}
scene.on('hover', h => labs.forEach(([x, d]) => d.classList.toggle('hot', x === h)));
addEventListener('resize', () => labs.forEach(([, d]) => { d._hw = 0; }));       // 屏幕变了重新量提示牌的宽
scene.on('frame', () => {
  const ad = scene.d.adScreen, adL = ad && scene.toScreen(ad.x, 0)[0], adR = ad && scene.toScreen(ad.x + ad.w, 0)[0];
  const topLim = ($('#top').getBoundingClientRect().bottom || 0) + 2;
  const low = ['#log', '#mini'].map(q => $(q)).filter(e => e && e.offsetParent && e.offsetHeight && getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect());      // 左下记录条、右下小地图
  for (const [h, d] of labs) { let [x, y] = scene.toScreen(h.pin[0], h.pin[1]);
    if (h.hw) { if (ad) x = h.side === 'left' ? Math.min(x, adL - 8 - h.hw) : Math.max(x, adR + 8 + h.hw); x = Math.max(6 + h.hw, Math.min(innerWidth - 6 - h.hw, x)); }       // 门牌：不盖尽头的广告屏，不出屏幕左右两边
    else { if (!d._hw && d.offsetWidth) { d._hw = d.offsetWidth / 2; d._h = d.offsetHeight; }       // 其余提示牌（入口、穿梭机、形象工坊…）：也不出屏幕左右两边，也不钻到顶栏底下（2026-11-30 排版审查）
      if (d._hw) { x = Math.max(6 + d._hw, Math.min(innerWidth - 6 - d._hw, x)); y = Math.max(y, topLim + d._h + 6); for (const r of low) if (x + d._hw > r.left && x - d._hw < r.right && y - 6 > r.top - 4) y = r.top + 2; } }      // 会压在记录条、小地图上就抬到它们上面
    d.style.left = x + 'px'; d.style.top = (y - 6) + 'px'; }
  drawMini(); tickAd(); tickAudio(); tickGlobe();
  if (S.scene === 'atrium' && me && !S.tasks.ad && Math.hypot(me.x - 1000, (me.y - 752) * 2) < 90) task('ad');
});
scene.on('hotspot', h => {
  if (h.kind === 'booth') { const hall = curHall(); if (hall.left.concat(hall.right).includes(h.booth)) travel(h.at, () => prepareBooth(h.booth), () => enterBooth(h.booth)); }
  else if (h.kind === 'lane') openHalls();
  else if (h.kind === 'go') { if (h.to === 'atrium') { S.trade = h.trade ?? Math.max(0, trades().findIndex(t => t.main)); S.hall = 0; }       // 从广场进馆：点哪座楼进哪个行业的 1 馆
    travel(h.at, () => PIXI.Assets.load(scene.bgUrl(SC(h.to))), () => goScene(h.to, h.spawn)); }
  else if (h.kind === 'soon') toast(tx('{0}馆的馆内正在布展，开放后点正门就能进。现在可以在广场上走走，点穿梭机回天穹港。', tp(h.city)), 4500);      // 其余 30 国：馆内还没画
  else if (h.kind === 'exit') toast(tx(h.todo));
  else if (h.kind === 'ad') toast(tx('广告大屏：走近声音变大，走远变小；右上角的喇叭一键静音。'));
  else if (h.kind === 'globe') openGlobe();      // 点地球：人物不动，直接开选首都（选好了再走）
  else if (h.kind === 'workshop') openWorkshop();
  else if (h.kind === 'guide') openGuide();
});

// ---------- 全息地球旁边的国家：转到哪一面，两边各 4 个；横线一样长，起点在地球边上，所以顺着弧排。点亮着的国家 1 下就出发 ----------
let holo = null, gFace = -2, gLabs = [];
const capOf = n => CAPITALS.flatMap(z => z.list).find(c => c.country === n);
function buildGlobeLabels() {
  gLabs = []; gFace = -2; const H = D().holo; if (!H) return;
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const d = document.createElement('div'); d.className = 'glab ' + (side < 0 ? 'L' : 'R'); d.innerHTML = '<i class="dot"></i><i class="ln"></i><b class="lab c"></b>';
    const b = d.querySelector('.c'); b.onpointerenter = () => holo && (holo.paused = true); b.onpointerleave = () => holo && (holo.paused = false);      // 鼠标放在国家名上，地球先不转，免得名字跑掉
    b.onclick = () => { const c = capOf(d.dataset.n); if (!c) return; if (c.open) departTo(c.city); else toast(tx('{0}还没开放，敬请期待', country(c.country))); };
    $('#labels').append(d); gLabs.push({ d, side, i });
  }
}
function tickGlobe() {
  if (!holo || S.view !== 'scene') return; const H = D().holo, f = holo.tick(performance.now());
  if (f !== gFace) { gFace = f; gLabs.forEach(({ d, side, i }) => { d.classList.remove('on');
    if (f < 0) return; const n = H.faces[f][side < 0 ? 'left' : 'right'].slice().sort((a, b) => country(a).length - country(b).length)[i], c = capOf(n); d.dataset.n = n;
    d.querySelector(".c").textContent = country(n);
    d.classList.toggle('open', !!(c && c.open));
    setTimeout(() => gFace === f && d.classList.add('on'), 60 + i * 90); }); }      // 一个个弹出来
  // 位置：按角度在地球边上取起点。屏幕小（手机）名字放不下时，上下拉成椭圆，正好不叠，横线照旧一样长
  const [cx, cy] = scene.toScreen(H.x, H.y), R = H.r * scene.cam.s, len = Math.max(14, H.len * scene.cam.s), sn = H.ang.map(a => Math.sin(a * Math.PI / 180));
  const h = (gLabs[0]?.d.offsetHeight || 24) + 4, Ry = Math.max(R, ...sn.slice(1).map((s, i) => h / (s - sn[i])));
  for (const { d, side, i } of gLabs) { const a = H.ang[i] * Math.PI / 180;
    d.style.left = cx + side * Math.cos(a) * R + 'px'; d.style.top = cy + Math.sin(a) * Ry + 'px'; d.style.setProperty('--ln', len + 'px'); }
}
function departTo(c) {      // 选好首都：人物朝原来点地球时走的方向（左边走廊）走两步，再起飞
  $('#globe').hidden = true; S.city = c; setCity(S.city);
  const ga = (D().hotspots || []).find(x => x.kind === 'globe')?.at;
  travel(ga || (me ? [me.x + 190, me.y + (me.y > 740 ? 70 : 0)] : [1500, 724]), () => ARRIVE[S.city] ? Flight.preloadArrive({ video: DEPART_VIDEO, ...ARRIVE[S.city] }) : Flight.preload(), () => fly());
}

// ---------- 小地图 ----------
const mini = $('#mini'), mg = mini.getContext('2d');
function drawMini() {
  if (mini.offsetParent === null || !scene.ready) return; const d = D(), k = mini.width / d.w; mg.clearRect(0, 0, mini.width, mini.height);
  mg.beginPath(); d.walk.forEach(([x, y], i) => i ? mg.lineTo(x * k, y * k) : mg.moveTo(x * k, y * k)); mg.closePath(); mg.fillStyle = 'rgba(255,255,255,.22)'; mg.fill();
  for (const h of d.hotspots) { mg.fillStyle = h.kind === 'booth' ? '#1fb6b0' : h.kind === 'ad' ? '#c79a3b' : '#fff'; mg.fillRect(h.at[0] * k - 2.5, h.at[1] * k - 2.5, 5, 5); }
  if (me) { mg.fillStyle = '#ffd76a'; mg.beginPath(); mg.arc(me.x * k, me.y * k, 4, 0, 7); mg.fill(); }
}

// ---------- 广告大屏：画里那块屏，轮流放各家商家的广告 ----------
let adCv, adG, adTex = null, adImgs = null, adT = 0, adTexBase = null;
async function buildAd() {
  if (!adCv) { adCv = document.createElement('canvas'); adCv.width = 580; adCv.height = 326; adG = adCv.getContext('2d'); }      // 画布和贴图只做一份，每次进馆重复做会越攒越多
  if (!adImgs) { const slides = list.filter(b => b.company.hero || (b.products[0] && b.products[0].images && b.products[0].images[0])).map(b => ({ id: b.id, src: b.company.hero || b.products[0].images[0].src, cover: !!b.company.hero, text: b.company.name + '　' + b.company.slogan, color: b.company.color }));
    adImgs = await Promise.all(slides.map(s => new Promise(ok => { const i = new Image(); i.onload = () => ok({ ...s, im: i }); i.onerror = () => ok({ ...s, im: null }); i.src = s.src; }))); }
  const tex = adTexBase ||= PIXI.Texture.from(adCv); const sp = new PIXI.Sprite(tex); const a = D().adScreen; sp.position.set(a.x, a.y); sp.width = a.w; sp.height = a.h; scene.under.addChild(sp);
  const mk = new PIXI.Graphics().roundRect(a.x, a.y, a.w, a.h, a.r || 0).fill(0xffffff); scene.under.addChild(mk); sp.mask = mk; adTex = tex; adUrl = null; syncAdVideo();      // 屏幕的边框是画里自带的，这里只按圆角裁一下
}
// 后台（admin.html）设了视频链接，所有馆的大屏都放这段；没设就放这个馆所在行业的视频（js/adreel.js，几段轮流放）；
// 行业没配视频或视频打不开，才轮播品牌图。每 8 秒看一次后台有没有换。
let adUrl = null, adEl = null, adFailed = null;
async function syncAdVideo() {
  if (S.scene !== 'atrium') return; let v = ''; try { v = (await (await fetch('/api/ad', { cache: 'no-store' })).json()).video || ''; } catch { }
  const reel = v ? [v] : (AD_REEL_SCENE[curHall().scene] || AD_REEL[curTrade().trade + '·' + curHall().sub] || AD_REEL[curTrade().trade] || []), key = reel.join('|');
  if (key && key === adFailed) return;      // 这组视频刚才全打不开：等换了别的再试，不每 8 秒重来一遍
  adFailed = null;
  if (key === adUrl && (adEl ? adEl.isConnected : !key)) return; adUrl = key; adEl?.remove(); adEl = null; if (!key) return;
  const yt = reel.map(u => (u.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/) || [])[1]).filter(Boolean);
  if (yt.length && yt.length === reel.length) { adEl = document.createElement('iframe'); adEl.src = `https://www.youtube.com/embed/${yt[0]}?autoplay=1&mute=1&loop=1&playlist=${yt.join(',')}&controls=0&playsinline=1`; adEl.allow = 'autoplay'; }      // 全是 YouTube：内嵌一个播放器，几段连播
  else { const el = adEl = document.createElement('video'); let i = 0, bad = 0; el.muted = true; el.autoplay = true; el.playsInline = true; el.loop = reel.length === 1;
    const play = () => { el.src = reel[i % reel.length]; el.play().catch(() => { }); };
    el.onended = () => { i++; play(); };      // 一段放完接下一段，最后一段放完回到第一段
    el.onerror = () => { if (++bad >= reel.length) { el.remove(); if (adEl === el) adEl = null; adFailed = key; } else { i++; play(); } };      // 一段打不开跳下一段；全打不开就退回品牌图
    play(); }
  adEl.className = 'adv'; $('#labels').prepend(adEl);
}
setInterval(syncAdVideo, 8000);
function tickAd() {
  if (adEl && scene.ready && D().adScreen) { const a = D().adScreen, [x, y] = scene.toScreen(a.x, a.y), k = scene.cam.s; adEl.style.cssText = `left:${x}px;top:${y}px;width:${a.w * k}px;height:${a.h * k}px;border-radius:${(a.r || 0) * k}px`; }
  if (!adTex || !adImgs || !adImgs.length) return; const now = performance.now() / 1000; if (now - adT < 0.066) return; adT = now;
  const W = adCv.width, H = adCv.height, n = adImgs.length, t = now / 3.6, i = Math.floor(t) % n, u = t % 1, g = adG, sl = adImgs[i];
  g.fillStyle = '#f6efe2'; g.fillRect(0, 0, W, H);
  const im = sl.im; if (im) { const s = (sl.cover ? Math.max(W / im.width, H / im.height) : Math.min(W * .62 / im.width, H * .62 / im.height)) * (1 + u * 0.06); const w = im.width * s, h = im.height * s; g.globalAlpha = Math.min(1, u * 5, (1 - u) * 5); g.drawImage(im, (W - w) / 2, (sl.cover ? (H - h) / 2 : H * .40 - h / 2), w, h); g.globalAlpha = 1; }
  g.fillStyle = sl.color; g.globalAlpha = .92; g.fillRect(0, H - 62, W, 62); g.globalAlpha = 1; g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '32px "STKaiti","KaiTi",serif'; g.fillText(sl.text, W / 2, H - 21);
  adTex.source.update();
}

// ---------- 声音：广告的声音有远近；一个总开关 ----------
function initAudio() { if (audio) return; try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); audio = { ctx, gain, next: 0, step: 0 }; } catch { audio = null; } }
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440];
function tickAudio() {
  Bgm.set(S.sound && S.view === 'scene' && S.scene === 'hall' && $('#intro').hidden && $('#cut').hidden);      // 背景轻音乐只在天穹港大厅响
  if (!audio) return; const { ctx, gain } = audio;
  let v = 0; if (S.sound && S.view === 'scene' && S.scene === 'atrium' && me) { const d = Math.hypot(me.x - 1000, (me.y - 750) * 2.2); v = Math.max(0, 1 - d / 700) ** 1.6 * 0.16; }
  if (adEl && adEl.tagName === 'VIDEO') { const vol = Math.min(1, v / 0.16); adEl.muted = !(S.sound && vol > 0.02); adEl.volume = vol; v = 0; } else if (adEl) v = 0;      // 放视频时不弹合成的拨弦声，视频自己的声音随远近变
  gain.gain.setTargetAtTime(v, ctx.currentTime, 0.25);
  if (ctx.currentTime >= audio.next) { audio.next = ctx.currentTime + (audio.step % 5 === 4 ? 0.9 : 0.42);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = NOTES[audio.step++ % NOTES.length]; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1); o.connect(g); g.connect(gain); o.start(); o.stop(ctx.currentTime + 1.2); }
}
$('#back').onclick = () => leaveBooth();
$('#btnSound').onclick = () => { S.sound = !S.sound; $('#btnSound').textContent = S.sound ? '🔊' : '🔇'; $('#btnSound').classList.toggle('off', !S.sound); };

// ---------- 形象工坊 ----------
const facesEl = $('#faces');
FACES.forEach(f => { const im = new Image(); im.src = `assets/faces/${f}.jpg`; im.dataset.f = f; im.onclick = () => pick(f); facesEl.append(im); });
async function pick(f) {
  S.face = f; facesEl.querySelectorAll('img').forEach(i => i.classList.toggle('on', i.dataset.f === f)); $('#meFace').src = `assets/faces/${f}.jpg`;
  const url = await idleUrl(f, 0), el = $('#wsMe'); if (S.face !== f) return;
  if (url) { el.src = url; el.className = ''; $('#faceNote').textContent = ''; } else { el.src = `assets/faces/${f}.jpg`; el.className = 'faceOnly'; $('#faceNote').textContent = tx('这个人物的全身图和行走图没做好，进去后先用头像标记代替'); }
}
function openWorkshop() { refreshCard(); $('#enter').textContent = S.started ? tx('回到刚才的地方') : tx('进入天穹港'); $('#intro').hidden = false; }
async function start() {
  initAudio(); Bgm.init(); $('#intro').hidden = true; LS.set('wjCardHint', '1');
  if (matchMedia('(pointer:coarse)').matches) { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); }
    catch { try { if (document.fullscreenElement && top.innerHeight > top.innerWidth) await document.exitFullscreen(); } catch { } } }      // 锁不了横屏的手机（比如 iPhone）：退出全屏，交回外壳页去转
  if (!S.started) { S.started = true; let first = qs.get('scene') || 'hall'; const qc = qs.get('city');
    if (qc && WORLD[qc]) { setCity(qc); const ti = trades().findIndex(t => t.trade === qs.get('trade')); if (ti >= 0) S.trade = ti; S.hall = flatHall(curTrade(), qs.get('sub'), +qs.get('hall') || 0); first = 'atrium'; }      // 网址里带着城市、行业、第几馆：直接落在那个馆
    // 网址里带着展位（商家页「进展位看」）：直接进这个展位，中间不先亮出展馆再跳一次。没上线的展位只有它的主人能看（用商家页留在浏览器里的登录凭证去取），算预览，不记来访
    const qb = qs.get('booth'); let jd = null, cover = null;
    if (qb && /^[\w-]{1,40}$/.test(qb)) { jd = list.find(b => b.id === qb);
      if (!jd && LS.get('wjMerchant')) { try { const r = await (await fetch('/api/mybooth?id=' + encodeURIComponent(qb), { headers: { 'X-Merchant': LS.get('wjMerchant') }, cache: 'no-store' })).json(); if (r.ok && r.booth) { jd = previews[qb] = { ...r.booth, preview: true }; } } catch { /* 取不到就留在馆里 */ } }
      if (jd) { cover = document.createElement('div'); cover.id = 'jumpCover'; cover.textContent = tx('正在进入展位…'); cover.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#06141c;color:#bff6ff;display:flex;align-items:center;justify-content:center;font-size:18px;letter-spacing:.1em'; document.body.append(cover); } }
    if (first === 'hall' && !jd && S.sound) Flight.welcome(L);      // 进天穹港：中文界面念中文，其它语言念英文
    await goScene(first);
    if (jd) { try { await enterBooth(jd.id); } finally { cover.remove(); } if (jd.preview) toast(tx('这是预览：展位还没上线，只有你自己看得到。')); } log(`<i>${tx('[系统]')}</i> ${tx('点地球旁边亮着的国家就出发；点地面走过去')}`); }
  else await spawnMe();
}
$('#enter').onclick = start; $('#enter').disabled = true;      // 文件最底下的初始化（取展位、取展馆、建画面）做完才放开，免得手快的访客点进一个还没建好的画面

// ---------- 全息导视屏：列出展位，点一下直接到 ----------
function openGuide() {
  panel(`<h3>${tx('{0}馆 · 展位一览', tp(S.city))}</h3>${list.filter(b => trades().some(t => t.halls.some(h => h.left.concat(h.right).includes(b.id)))).map(b => `<div class="row go" data-b="${esc(b.id)}"><span>${esc(b.company.name)}</span><small>${tx('{0} · {1} 件 ›', esc(tp(b.trade)), b.products.length)}</small></div>`).join('')}<p><small>${tx('点一家，直接到它的展位。')}</small></p>`);
  $('#panel').querySelectorAll('.go').forEach(r => r.onclick = () => { panel(null); goBooth(r.dataset.b); });
}

// ---------- 全息地球：点一座首都就出发 ----------
function openGlobe() {
  const g = $('#globe'); let zone = CAPITALS[0].zone, q = '';
  g.innerHTML = `<div class="gbox big"><button class="x">×</button><h3>${tx('全息地球')}</h3><p>${tx('点一座首都就出发。亮着的可以去，其它待开放。')}</p>
    <div class="gtabs">${CAPITALS.map(z => `<button data-z="${z.zone}">${tp(z.zone)}<small>${z.list.length}</small></button>`).join('')}<input id="gq" placeholder="${tx('搜国家或首都')}" autocomplete="off"></div><div class="cities all"></div></div>`;
  const hay = c => [c.country, c.city, country(c.country), city(c.country, c.city)].join(' ').toLowerCase();       // 搜索：中文名和访客语言的名字都能搜到
  const draw = () => { const all = CAPITALS.flatMap(z => z.list), items = (q ? all.filter(c => hay(c).includes(q.toLowerCase())) : CAPITALS.find(z => z.zone === zone).list).slice().sort((a, b) => b.open - a.open);
    g.querySelectorAll('.gtabs button').forEach(b => b.classList.toggle('on', !q && b.dataset.z === zone));
    g.querySelector('.cities').innerHTML = items.length ? items.map(c => `<button class="${c.open ? 'open' : ''}" data-c="${c.city}" ${c.open ? '' : 'disabled'}><b>${city(c.country, c.city)}</b><span>${country(c.country)}</span><i>${c.open ? tx('可以去') : tx('待开放')}</i></button>`).join('') : `<p>${tx('没有找到。')}</p>`;
    g.querySelectorAll('.cities .open').forEach(b => b.onclick = () => departTo(b.dataset.c)); };
  g.querySelectorAll('.gtabs button').forEach(b => b.onclick = () => { zone = b.dataset.z; q = ''; g.querySelector('#gq').value = ''; draw(); });
  g.querySelector('#gq').oninput = e => { q = e.target.value.trim(); draw(); };
  Flight.preload(); Flight.preloadVideo(DEPART_VIDEO); draw(); g.hidden = false; g.querySelector('.x').onclick = () => g.hidden = true;      // 出发视频所有首都共用，打开地球就开始下
  g.style.pointerEvents = 'none'; clearTimeout(g._t); g._t = setTimeout(() => g.style.pointerEvents = '', 400);
}

// ---------- 飞行过场：一段连续的动画，顺便把落地广场取回来 ----------
async function fly() {
  const c = $('#cut'); try { await fly0(c); } catch (e) { console.error('fly', e); } finally { c.hidden = true; c.innerHTML = ''; fade(false); }      // 过场中途出错也要把黑色全屏层关掉
}
async function fly0(c) {
  c.innerHTML = `<div id="cutCap"></div><button id="skip">${tx('跳过 ›')}</button>`; c.hidden = false;
  c.querySelector('#skip').onclick = () => Flight.play.skip && Flight.play.skip();
  const capEl = c.querySelector('#cutCap');
  const loading = goScene('plaza', null, true); loading.catch(() => { });
  const onCaption = t => { capEl.classList.remove('on'); if (t) setTimeout(() => { capEl.textContent = t; capEl.classList.add('on'); }, 250); };
  if (ARRIVE[S.city]) await Flight.playArrive(c, { sound: S.sound, city: S.city, country: (CAPITALS.flatMap(z => z.list).find(x => x.city === S.city) || {}).country, video: DEPART_VIDEO, ...ARRIVE[S.city], onCaption });      // 固定的出发视频 → 这个首都的外观全貌 → 落地页（展馆入口）
  else await Flight.play(c, { sound: S.sound, city: S.city, land: S.city === '北京' ? null : SC('plaza').bg.hi, onCaption });
  await loading; fade(true); c.hidden = true; c.innerHTML = ''; await wait(120); fade(false); log(`<i>${tx('[到达]')}</i> ${sceneName()}`);
}

// ---------- 点了要换画面的东西：人物先朝那边走；至少走两三步，下一个画面下载完了才切 ----------
// 网快：走两步（约 0.7 秒）就切。网慢：一直走到下载完为止，走到头了就原地接着走。
const SLOW = +qs.get('slow') || 0;        // 网址加 ?slow=4000 可以模拟慢网，自查用
async function travel(at, loader, then) {
  if (S.busy || !me) return; S.busy = true; scene.pan.user = false;
  scene.walkTo(at); me.done = null; me.march = true; scene.ring(scene.nav.nearest(at) || at, 0xffd76a);
  const t0 = performance.now();
  try { await Promise.all([wait(700), (async () => { await loader(); if (SLOW) await wait(SLOW); })()]); } catch { }
  S.lastTravelMs = Math.round(performance.now() - t0);
  if (me) { me.march = false; me.path = []; }
  S.busy = false; await then();
}
async function prepareBooth(id) {          // 先在后台把展位搭好（骨架图、去底的产品图），搭好了才切过去
  const data = previews[id] || list.find(b => b.id === id) || list[0];
  if (!panes[data.id]) { const el = document.createElement('div'); el.className = 'pane'; el.hidden = true; $('#booth').append(el); panes[data.id] = new Booth(el, data, { open: openCard, company: showCompany }); }
  await panes[data.id].build();
  const sk = panes[data.id].box.querySelector('img.sk'); if (sk && !sk.complete) await new Promise(r => { sk.onload = sk.onerror = r; });
}

// ---------- 展位 ----------
async function enterBooth(id, pid) {
  const data = previews[id] || list.find(b => b.id === id) || list[0];
  if (booth && booth !== panes[data.id]) booth.hide();
  await prepareBooth(data.id);
  closeCard();
  if (S.view === 'booth' && boothData !== data) track('stay', { sec: Math.round((performance.now() - S.inBoothAt) / 1000) }, boothData);
  booth = panes[data.id]; boothData = data; track('enter');
  S.view = 'booth'; S.inBoothAt = performance.now(); $('#booth').hidden = false; booth.show(); $('#labels').hidden = true; $('#where').hidden = true; $('#mini').style.visibility = 'hidden';
  buildStrip(); $('#strip').hidden = false; $('#back').hidden = false; task('booth'); $('#app').classList.remove('wide');
  await booth.build(); booth.layout(); if (!booth.box.querySelector('.meSpr')) booth.setMe(meBack);
  $('#btnHalls').hidden = true;
  if (0) pid = data.products[0].id;      // 竖屏：下面四成不空着，先打开主推的第一件
  if (pid) { booth.select(pid); openCard(booth.byId[pid]); }
}
function fitWhere() { const w = $('#where'), n = $('#whereName'), p = $('#top .pills'); if (!w || !n || !p) return; w.classList.remove('noname');
  if (w.hidden || !matchMedia('(orientation:landscape) and (max-height:520px)').matches) return;
  if (w.getBoundingClientRect().right > p.getBoundingClientRect().left - 4 || n.scrollWidth > n.clientWidth + 1) w.classList.add('noname'); }
addEventListener('resize', () => requestAnimationFrame(fitWhere));
function leaveBooth() { if (S.view !== 'booth') return; $('#btnHalls').hidden = S.scene !== 'atrium'; track('stay', { sec: Math.round((performance.now() - S.inBoothAt) / 1000) }); S.view = 'scene'; booth.hide(); $('#booth').hidden = true; $('#labels').hidden = false; $('#where').hidden = false; requestAnimationFrame(fitWhere); $('#mini').style.visibility = ''; $('#strip').hidden = true; $('#back').hidden = true; closeCard(); $('#app').classList.add('wide'); }
function buildStrip() {
  const el = $('#strip'); el.innerHTML = '';
  const info = document.createElement('button'); info.className = 'info'; info.textContent = tx('公司介绍'); info.onclick = showCompany; el.append(info);
  for (const p of boothData.products) { const b = document.createElement('button'); b.dataset.pid = p.id; b.title = p.name; b.innerHTML = `<img src="${esc(im0(p))}" alt="">`; b.onclick = () => { booth.select(p.id); openCard(p); }; el.append(b); }
}
function showCompany() { const c = boothData.company, src = boothData.i18n?.src || 'zh'; panel(`<h3>${esc(c.name)}${orig(c._o?.name, c.name, src)}</h3><div><small lang="${esc(src)}">${esc(c.legalName)}</small></div><p>${esc(c.intro).replace(/\n/g, '<br>')}</p>${(c.history || []).map(h => `<div class="row"><b>${esc(h.year)}</b><span>${esc(h.text)}</span></div>`).join('')}<p><small>${esc(c.site)}${tx('。')}</small></p>`); }       // 公司全称是法定名称，照原文写

// ---------- 名片：访客在「名片夹」里填一次，存在自己的浏览器里；参观展位时自动留给商家，能撤回
const VID = LS.get('wjVisitor') || (() => { const v = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); LS.set('wjVisitor', v); return v; })();
try { S.card = JSON.parse(LS.get('wjCard') || 'null'); } catch { }
S.card = S.card || { name: '', company: '', title: '', contact: '' };
const cardOk = () => !!(S.card.name.trim() && S.card.contact.trim());
function track(ev, extra = {}, b = boothData) { if (b && b.preview) return Promise.resolve({ ok: false, error: '预览不发送' });       // 告诉服务器：谁在哪个展位做了什么。名片只在「已留给这家」之后才带上
  if (!b) return Promise.resolve({ ok: false });
  const withCard = cardOk() && (ev === 'ask' || ev === 'meet' || S.cards.includes(b.company.name));
  return fetch('/api/visit', { method: 'POST', keepalive: true, body: JSON.stringify({ vid: VID, booth: b.id, ev, ...extra, card: withCard ? S.card : null }) }).then(r => r.json()).catch(() => ({ ok: false }));
}
function leaveCard() {
  const b = boothData, name = b.company.name; if (!S.auto || S.cards.includes(name) || b.preview) return;
  const tag = `<i>${tx('[名片]')}</i> `;
  if (!cardOk()) { if (!S.nagged) { S.nagged = true; const d = log(tag + tx('你还没填名片，现在只算匿名访客') + `<u>${tx('填名片')}</u>`); d.querySelector('u').onclick = () => openCards(); } return; }
  S.cards.push(name); $('#cardN').textContent = S.cards.length; track('card', {}, b);
  const d = log(tag + tx('名片已留给{0}', esc(name)) + `<u>${tx('撤回')}</u>`); d.querySelector('u').onclick = () => { S.cards = S.cards.filter(x => x !== name); $('#cardN').textContent = S.cards.length || ''; track('withdraw', {}, b); d.innerHTML = tag + tx('已撤回，商家的名片夹里不再有你的名片'); };
}
async function contact(type, p) {       // 询价、预约洽谈：有名片直接发；没有就当场填
  if (!cardOk()) return openCards({ type, p });
  const b = boothData, name = b.company.name; if (!S.cards.includes(name) && !b.preview) { S.cards.push(name); $('#cardN').textContent = S.cards.length; }
  const r = await track(type, { pid: p.id }, b);
  toast(r.ok ? (type === 'ask' ? tx('已向{0}询价：{1}。商家会按你名片上的联系方式回复。', esc(name), esc(p.name)) : tx('已向{0}提出预约洽谈：{1}。商家会按你名片上的联系方式联系你约时间。', esc(name), esc(p.name))) : tx(r.error || '没发出去，请再试一次'), 4200);
}
// ---------- 我的名片：收起时是右上角一个小卡片，点 1 下展开成一页（左边名片照片，右边 4 项信息）。形象工坊和游戏里用的是同一页
S.photo = LS.get('wjCardPhoto') || '';
const saveCard = () => { LS.set('wjCard', JSON.stringify(S.card)); refreshCard(); };
const escA = v => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
function refreshCard() {       // 名片变了：右上角的小卡片跟着变
  const ok = cardOk(); $('#wsChip').innerHTML = `<b>${tx('我的名片')}</b><span>${ok ? escA(S.card.name) + (S.card.company ? ' · ' + escA(S.card.company) : '') : tx('还没填 · 点这里填')}</span>`; $('#wsChip').classList.toggle('ok', ok);
}
function fileToJpeg(file, max) { return createImageBitmap(file).then(bmp => { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); return cv; }); }
function openMyCard(pending) {
  const el = $('#mycard'), kind = pending && (pending.type === 'ask' ? '询价' : '预约洽谈'); LS.set('wjCardHint', '1'); $('#wsHint').hidden = true;
  el.innerHTML = `<div class="mcbox"><div class="mch"><b>${tx('我的名片')}</b><small>${pending ? `<em>${tx('{0}前先填姓名和联系方式，商家才能回复你。', tx(kind))}</em>` : tx('填一次就存在这台设备上，参观展位时自动留给商家。姓名和联系方式必填。')}</small><button class="mcx">${tx('收起')}</button></div>
    <div class="mcb"><div class="mcp"><div class="mcimg"></div><div class="mcbtn"><button data-cap="1">${tx('拍照')}</button><button data-cap="">${tx('上传照片')}</button><button class="mcdel" hidden>${tx('删除照片')}</button></div></div>
    <div class="mcf"><small class="cmsg"></small>${[['name', '姓名（必填）'], ['company', '公司'], ['title', '职位'], ['contact', '手机号或邮箱（必填）']].map(([k, ph]) => `<label>${tx(ph)}<input class="cin" data-k="${k}" value="${escA(S.card[k])}"></label>`).join('')}${pending ? `<button class="csend" id="csend">${tx('发送{0}', tx(kind))}</button>` : ''}</div></div></div>`;
  el.hidden = false;
  const say = (t, c = '') => { const m = el.querySelector('.cmsg'); m.textContent = t; m.className = 'cmsg ' + c; }, del = el.querySelector('.mcdel');
  const showPhoto = () => { el.querySelector('.mcimg').innerHTML = S.photo ? `<img src="${S.photo}" alt="${tx('名片照片')}">` : `<p>${tx('还没有名片照片')}<br><small>${tx('拍一张或传一张，信息会自动认出来填到右边')}</small></p>`; del.hidden = !S.photo; del.textContent = tx('删除照片'); };
  showPhoto();
  el.querySelector('.mcx').onclick = () => { el.hidden = true; el.innerHTML = ''; };
  el.querySelectorAll('.cin').forEach(i => i.oninput = () => { S.card[i.dataset.k] = i.value.slice(0, 80); saveCard(); });
  del.onclick = () => { if (del.textContent === tx('删除照片')) { del.textContent = tx('再点一次就删'); return; } S.photo = ''; LS.del('wjCardPhoto'); fetch('/api/card/photo/delete', { method: 'POST', body: JSON.stringify({ vid: VID }) }); showPhoto(); say(tx('照片删掉了，右边的信息还在。')); };
  el.querySelectorAll('[data-cap]').forEach(btn => btn.onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (btn.dataset.cap) inp.capture = 'environment';       // 「拍照」直接开后置相机；「上传照片」开相册或文件
    inp.onchange = async () => { const file = inp.files[0]; if (!file) return; say(tx('正在认名片上的字…'));
      try { const cv = await fileToJpeg(file, 2000); S.photo = cv.toDataURL('image/jpeg', 0.88);
        try { localStorage.wjCardPhoto = S.photo; } catch { const small = await fileToJpeg(file, 1200); S.photo = small.toDataURL('image/jpeg', 0.8); try { localStorage.wjCardPhoto = S.photo; } catch { } }
        showPhoto(); const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9)), r = await (await fetch('/api/card/read?vid=' + VID, { method: 'POST', body: blob })).json(); if (!r.ok) return say(tx(r.error), 'bad');
        if (!r.found) return say(tx('照片留下了，但上面的字没认出来。拍正、拍清楚再试一次，或者直接在下面手填。'), 'bad');
        for (const [key, v] of Object.entries(r.card)) if (v) { S.card[key] = v; const i = el.querySelector(`.cin[data-k="${key}"]`); if (i) i.value = v; } saveCard();
        const miss = [['name', '姓名'], ['contact', '联系方式']].filter(([key]) => !S.card[key]).map(x => tx(x[1]));
        say(tx('认出 {0} 项，已填好。', r.found) + (miss.length ? tx('{0}没认出来，请手填。', miss.join(tx('、'))) : tx('看一眼对不对，不对直接改。')), miss.length ? 'bad' : 'ok');
      } catch { say(tx('这张照片读不了，换一张试试，或者直接手填。'), 'bad'); } };
    inp.click(); });
  if (pending) $('#csend').onclick = () => { if (!cardOk()) return say(tx('姓名和联系方式要填'), 'bad'); el.hidden = true; el.innerHTML = ''; contact(pending.type, pending.p); };
}
function openCards(pending) {       // 右上角「名片夹」：我的名片（点开展开）+ 留过名片的商家
  if (pending) return openMyCard(pending);
  panel(`<h3>${tx('名片夹')}</h3><div class="row go" id="myc"><span><b>${tx('我的名片')}</b>　${cardOk() ? escA(S.card.name) + (S.card.company ? ' · ' + escA(S.card.company) : '') : tx('还没填，现在只算匿名访客')}</span><small>${tx('展开 ›')}</small></div>
    <label><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> ${tx('参观展位时，把名片自动留给这家商家')}</label>${S.cards.length ? S.cards.map(n => `<div class="row"><span>${esc(n)}</span><small>${tx('已留名片 · 已收到对方名片')}</small></div>`).join('') : `<p><small>${tx('还没有给哪家留过名片。走进展位停留满 10 秒，或点开任意一件产品，才算参观。')}</small></p>`}`);
  $('#myc').onclick = () => { panel(null); openMyCard(); }; $('#auto').onchange = e => S.auto = e.target.checked;
}
$('#wsChip').onclick = () => openMyCard();
addEventListener('pagehide', () => { if (S.view === 'booth' && boothData) track('stay', { sec: Math.round((performance.now() - S.inBoothAt) / 1000) }); });
setInterval(() => { if (S.view === 'booth' && performance.now() - S.inBoothAt > 10000) leaveCard(); }, 1000);     // 停留满 10 秒算参观

function openCard(p) {       // 点产品：打开全息展台
  Stage.open(p, boothData, { toast, sound: () => S.sound, act: contact, track: (ev, q) => track(ev, { pid: q.id }), go: q => { booth.select(q.id); openCard(q); } });
  track('product', { pid: p.id });
  $('#strip').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.pid === p.id));
  task('product'); leaveCard();
}
function closeCard() { Stage.close(); $('#card').hidden = true; }

// ---------- 顶上的按钮 ----------
$('#btnTask').onclick = () => panel(`<h3>${tx('任务')}</h3>${TASKS.map(([id, n, c]) => `<div class="row ${S.tasks[id] ? 'done' : ''}"><span>${S.tasks[id] ? '✓ ' : ''}${tx(n)}</span><span>◈ ${c}</span></div>`).join('')}<p><small>${tx('任务是加分项，不做也能逛、能找商家。')}</small></p>`);
$('#btnCoin').onclick = () => panel(`<h3>${tx('万境币')} ◈ ${S.coin}</h3><p><small>${tx('只能靠任务和活动获得，不能充值、不能提现。商城排在后面做。')}</small></p>`);
// 语言：右上角（形象工坊里在右上角另有一个）点 1 下开、选 1 种，共 2 下。换了以后就地换字，不刷新、不回起点。
function openLang() {
  panel(`<h3>${tx('语言')} · Language</h3>${LANGS.map(([k, n]) => `<div class="row go${k === L ? ' done' : ''}" data-l="${k}"><span lang="${k}">${k === L ? '✓ ' : ''}${n}</span></div>`).join('')}<p><small>${tx('商家的介绍和产品是机器翻译的，产品页上能看原文。')}</small></p>`);
  $('#panel').querySelectorAll('[data-l]').forEach(r => r.onclick = () => relang(r.dataset.l)); $('#panel').classList.toggle('top', !$('#intro').hidden);       // 形象工坊盖在最上面，这时面板要浮到它上面
}
async function relang(l) {
  panel(null); if (l === L) return;
  const inBooth = S.view === 'booth' && boothData ? boothData.id : null; if (inBooth) leaveBooth(); closeCard(); $('#globe').hidden = true;
  $('#results').hidden = true; $('#q').value = ''; $('#log').innerHTML = ''; $('#toasts').innerHTML = '';       // 旧语言的搜索结果、记录、提示不留着
  await setLang(l); list = await fetchBooths(); if (window.__game) window.__game.list = list;
  for (const k of Object.keys(panes)) { panes[k].el.remove(); delete panes[k]; } booth = null;
  if (adImgs) adImgs = adImgs.map(s => { const b = list.find(x => x.id === s.id); return b ? { ...s, text: b.company.name + '　' + b.company.slogan } : s; });      // 按展位编号对应，不按下标（有的展位没图，不在大屏里）
  langChip(); refreshCard(); requestAnimationFrame(fitWhere); if (!$('#intro').hidden) $('#enter').textContent = S.started ? tx('回到刚才的地方') : tx('进入天穹港');
  if (S.scene) { buildLabels(); $('#whereName').textContent = sceneName(); requestAnimationFrame(fitWhere); }
  if (inBooth) await enterBooth(inBooth);
}
const langChip = () => { const n = (LANGS.find(x => x[0] === L) || LANGS[1]); $('#langNow').textContent = n[2]; $('#wsLang').innerHTML = `🌐 ${n[1]}`; };
$('#btnLang').onclick = openLang;
$('#wsLang').onclick = openLang;
$('#btnCards').onclick = () => openCards();
$('#btnHalls').onclick = () => openHalls();
$('#btnMe').onclick = () => openWorkshop();
$('#timeSeg').querySelectorAll('button').forEach(b => b.onclick = () => { scene.setTime(b.dataset.t); $('#timeSeg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });

// ---------- 搜索：点结果 1 下，直接到展位 ----------
$('#q').addEventListener('input', () => {
  const q = $('#q').value.trim(), r = $('#results'); if (!q) { r.hidden = true; return; }
  const hits = [];
  const has = (...a) => a.filter(Boolean).join(' ').toLowerCase().includes(q.toLowerCase());       // 访客语言的名字和原文都能搜到
  for (const b of list) { if (has(b.company.name, b.company._o?.name, b.trade, b._o?.trade, tx('展位'))) hits.push({ t: tx('{0} · {1}展位', b.company.name, tp(b.trade)), img: b.company.logo || im0(b.products[0]), k: tx('展位'), bid: b.id });
    for (const p of b.products) if (has(p.name, p.typeName, p._o?.name, p._o?.typeName)) hits.push({ t: p.name, img: im0(p), k: b.company.name, bid: b.id, pid: p.id }); }
  r.innerHTML = hits.length ? '' : `<button disabled>${tx('没有找到。演示里有 6 家示例商家')}</button>`;
  hits.slice(0, 8).forEach(h => { const b = document.createElement('button'); b.innerHTML = `<img src="${esc(h.img)}" alt=""><span>${esc(h.t)}</span><small>${esc(h.k)}</small>`; b.onclick = () => { r.hidden = true; $('#q').value = ''; $('#q').blur(); goBooth(h.bid, h.pid); }; r.append(b); });
  r.hidden = false;
});
async function goBooth(id, pid) {       // 直达：不用走，在哪一景都行，人物直接站到展位门口
  if (S.busy) return false;      // 人物还在朝别处走（切景进行中）时不能再切，两次换景交叠会多出一个人物
  let at = null; for (const [c, T] of Object.entries(WORLD)) T.forEach((t, ti) => t.halls.forEach((h, hi) => { if (h.left.concat(h.right).includes(id)) at = [c, ti, hi]; }));       // 这个展位在哪座城市、哪个行业、第几馆
  if (!at) { toast(tx('这个展位还没上线，或者已经撤掉了。')); return false; }
  if (S.scene !== 'atrium' || S.city !== at[0] || S.trade !== at[1] || S.hall !== at[2]) { S.city = at[0]; S.trade = at[1]; S.hall = at[2]; await goScene('atrium'); }
  if (me) await travel([me.x + 120, me.y - 60], () => prepareBooth(id), () => enterBooth(id, pid)); else enterBooth(id, pid);
}

// ---------- 开始 ----------
(async () => {
  const btn = $('#enter'), fail = e => { console.error(e); btn.disabled = false; btn.textContent = '连不上服务器，点这里重新载入'; btn.onclick = () => location.reload(); };
  let ok = false;
  for (let k = 0; k < 4 && !ok; k++) {      // 服务器正在重启的那几秒会取不到：重试几次，不然整页死机
    try { list = await fetchBooths(); if (!Array.isArray(list)) throw new Error('展位数据不对'); langChip(); await loadWorld(); ok = true; } catch (e) { console.error(e); if (k < 3) await wait(1500 * (k + 1)); }
  }
  if (!ok) return fail(new Error('取展位和展馆失败'));
  try { await loadMetas(); await scene.init(); $('#app').classList.add('wide');
    await pick('A01'); refreshCard(); $('#wsHint').hidden = cardOk() || !!LS.get('wjCardHint'); } catch (e) { return fail(e); }
  btn.disabled = false;
  requestAnimationFrame(fitWhere);
  window.__game = { scene, S, scenes, list, panes, metas, get booth() { return booth; }, get me() { return me; }, enterBooth, leaveBooth, RES, goBooth, goScene, pick, spawnMe, fly, openGlobe, openHalls, toHall, setCity, WORLD, start };
  if (qs.has('skip')) start();
})();
