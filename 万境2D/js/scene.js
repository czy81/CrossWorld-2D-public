// 场景画：一张主画面 + 会动的东西 + 人物，用 PixiJS 画。
import { pic } from './img.js';
import * as PIXI from '../node_modules/pixi.js/dist/pixi.min.mjs';
import { Nav, inPoly } from './nav.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);

const texCache = new Map();      // 光晕、花瓣这类生成的贴图只做一次，换景不重复生成
function radialTexture(size, stops) {
  const key = 'r' + size + JSON.stringify(stops); if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); const t = PIXI.Texture.from(cv); texCache.set(key, t); return t;
}
function petalTexture(color) {
  if (texCache.has('p' + color)) return texCache.get('p' + color);
  const cv = document.createElement('canvas'); cv.width = 24; cv.height = 16; const g = cv.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.ellipse(12, 8, 10, 5, 0.3, 0, TAU); g.fill(); const t = PIXI.Texture.from(cv); texCache.set('p' + color, t); return t;
}
function distTex(key, draw) { if (!texCache.has(key)) texCache.set(key, PIXI.Texture.from(draw())); return texCache.get(key); }
// 光从夕阳来：上沿暖色高光、下半身偏冷的阴影
//   a 涵道空中出租：短胖的舱、前后两个涵道风扇（侧面看是两个发青光的环）、大块深色座舱玻璃
//   b 空中巴士：很长的胶囊机身、两排暖色舷窗，前后各一圈发光的推进环，底下一串青色航灯
//   c 流线舱：水滴形的整体机身，尾部一圈推进环，侧面一条青色灯带
function craftTex(type) {
  return distTex('craft2_' + type, () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 120; const g = c.getContext('2d');
    const body = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#fff1df'); gr.addColorStop(0.18, '#ffd9b0'); gr.addColorStop(0.45, '#e4e2ea'); gr.addColorStop(0.8, '#9a9fb6'); gr.addColorStop(1, '#6c7088'); return gr; };
    const windows = (x0, x1, y, h, gap) => { for (let x = x0; x < x1; x += gap) { g.fillStyle = 'rgba(255,214,150,.95)'; g.fillRect(x, y, gap * 0.55, h); } };
    const rim = () => { g.strokeStyle = 'rgba(60,64,88,.5)'; g.lineWidth = 2; g.stroke(); };
    const ring = (cx, cy, rx, ry) => { g.fillStyle = '#5e6480'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(130,235,255,.95)'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, cy, rx - 2, ry - 2, 0, 0, TAU); g.stroke(); };
    if (type === 'a') {
      const fan = (cx) => { g.fillStyle = body(30, 60); g.beginPath(); g.ellipse(cx, 40, 46, 12, 0, 0, TAU); g.fill(); rim(); g.strokeStyle = 'rgba(120,230,255,.9)'; g.lineWidth = 3; g.beginPath(); g.ellipse(cx, 44, 40, 7, 0, 0, Math.PI); g.stroke(); };
      g.fillStyle = '#80869e'; g.fillRect(96, 38, 10, 24); g.fillRect(214, 38, 10, 24);
      fan(100); fan(220);
      g.fillStyle = body(48, 100); g.beginPath(); g.moveTo(70, 74); g.bezierCurveTo(80, 52, 200, 46, 250, 56); g.bezierCurveTo(290, 64, 292, 92, 250, 98); g.bezierCurveTo(180, 104, 84, 100, 70, 86); g.closePath(); g.fill(); rim();
      g.fillStyle = '#22304a'; g.beginPath(); g.moveTo(196, 58); g.bezierCurveTo(240, 56, 274, 64, 280, 78); g.lineTo(200, 78); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,220,180,.5)'; g.fillRect(206, 61, 40, 3);
      windows(110, 186, 68, 7, 14);
    } else if (type === 'b') {
      ring(30, 62, 14, 26);
      g.fillStyle = body(34, 92); g.beginPath(); g.moveTo(32, 62); g.bezierCurveTo(32, 38, 120, 34, 270, 38); g.bezierCurveTo(316, 42, 316, 84, 270, 88); g.bezierCurveTo(120, 92, 32, 88, 32, 62); g.closePath(); g.fill(); rim();
      g.fillStyle = '#2a3450'; g.beginPath(); g.moveTo(56, 50); g.lineTo(278, 48); g.bezierCurveTo(300, 50, 304, 62, 296, 68); g.lineTo(56, 68); g.closePath(); g.fill();
      windows(62, 270, 52, 5, 10); windows(66, 266, 60, 4, 10);
      ring(150, 90, 30, 7);
      for (let x = 60; x < 280; x += 34) { g.fillStyle = 'rgba(140,230,255,.9)'; g.fillRect(x, 86, 8, 3); }
    } else {
      ring(46, 60, 12, 24);
      g.fillStyle = body(30, 92); g.beginPath(); g.moveTo(48, 60); g.bezierCurveTo(48, 30, 200, 26, 290, 52); g.bezierCurveTo(312, 60, 310, 68, 290, 72); g.bezierCurveTo(200, 94, 48, 90, 48, 60); g.closePath(); g.fill(); rim();
      g.fillStyle = '#22304a'; g.beginPath(); g.moveTo(206, 42); g.bezierCurveTo(250, 42, 284, 52, 296, 60); g.lineTo(210, 60); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,220,180,.55)'; g.fillRect(218, 45, 40, 3);
      g.strokeStyle = 'rgba(130,235,255,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(70, 70); g.bezierCurveTo(140, 76, 220, 74, 286, 66); g.stroke();
      windows(120, 196, 54, 5, 12);
    }
    return c;
  });
}
function polyBounds(p) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
function randIn(poly) { const [x0, y0, x1, y1] = polyBounds(poly); for (let i = 0; i < 40; i++) { const p = [rnd(x0, x1), rnd(y0, y1)]; if (inPoly(p, poly)) return p; } return poly[0]; }

export class Scene {
  constructor(el, opts = {}) { this.traffic = []; this.distant = []; this.el = el; this.opts = opts; this.actors = []; this.zoom = 1; this.pan = { x: 0, y: 0, user: false }; this.time = 'day'; this.listeners = {}; this.ready = false; }
  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { (this.listeners[ev] || []).forEach(f => f(...a)); }
  heightAt(y) { return Math.max(18, this.d.depth.k * (y - this.d.depth.y0)); }

  async init() {
    const app = this.app = new PIXI.Application();
    await app.init({ resizeTo: this.el, antialias: true, backgroundColor: 0x120d0a, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true });
    this.el.appendChild(app.canvas);
    this.world = new PIXI.Container(); app.stage.addChild(this.world);
    this.buildInput();
    app.ticker.add(t => { try { this.tick(t.deltaMS / 1000); } catch (e) { if (this._te !== e.message) { this._te = e.message; console.error(e); } } });      // 某一帧出错不能让整个画面停住，否则 PIXI 不会再排下一帧
    new ResizeObserver(() => this.layout()).observe(this.el);
  }
  // 换一景：把上一景的东西清掉，照新的标注数据重建
  async load(data) {
    this.ready = false; this.d = data; this.nav = new Nav(data);
    this.actors = []; this.me = null; this.rings = []; this.hot = null;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700 || !this.opts.hi;
    const tex = await PIXI.Assets.load(this.bgUrl(data));
    const world = this.world; world.removeChildren().forEach(c => c.destroy({ children: true })); if (this.maskTex) { this.maskTex.destroy(true); this.maskTex = null; } if (this.maskTex2) { this.maskTex2.destroy(true); this.maskTex2 = null; } if (this.maskTex3) { this.maskTex3.destroy(true); this.maskTex3 = null; }
    const bg = this.bg = new PIXI.Sprite(tex); bg.width = data.w; bg.height = data.h; world.addChild(bg);
    this.bgN = new PIXI.Sprite(); this.bgN.alpha = 0; world.addChild(this.bgN); this.nk = 0; this.nightAsked = false; this.nightReady = false;
    this.under = new PIXI.Container(); this.actorsLayer = new PIXI.Container(); this.over = new PIXI.Container(); this.night = new PIXI.Container(); this.glow = new PIXI.Container(); this.debug = new PIXI.Container();
    world.addChild(this.under, this.actorsLayer, this.night, this.glow, this.over, this.debug);
    this.buildFx(); this.buildNight();
    if (this.opts.debug) this.drawDebug();
    this.time = 'day'; this.tc = null; this.zoom = 1; this.pan.user = false; this.cam = null; this.ready = true; this.layout();
  }

  // ---------- 镜头 ----------
  layout() {
    const vw = this.el.clientWidth, vh = this.el.clientHeight; if (!vw || !vh || !this.app) return;
    this.app.renderer.resize(vw, vh); if (!this.ready) return;
    this.base =Math.max(vw / this.d.w, vh / this.d.h);          // 画面铺满，不留黑边；竖屏时画比屏幕宽，跟着人物左右移
    this.applyCamera(true);
  }
  applyCamera(snap) {
    const vw = this.el.clientWidth, vh = this.el.clientHeight, s = this.base * this.zoom, W = this.d.w * s, H = this.d.h * s;
    let cx, cy;
    if (this.pan.user) { cx = this.pan.x; cy = this.pan.y; }
    else if (this.me) { cx = this.me.x; cy = this.me.y - this.heightAt(this.me.y) * (vh < 520 ? 1.3 : 0.5); cy = Math.max(cy, this.me.y + 26 - vh / (2 * s)); }      // 屏幕矮（手机横屏）时镜头往上抬，把人物放在画面下部，上面留给展位和名牌
    else { cx = this.d.w / 2; cy = this.d.h / 2; }
    let tx = vw / 2 - cx * s, ty = vh / 2 - cy * s;
    // 画面比屏幕高时（宽屏、手机横屏）：镜头贴着画面最顶上，屋顶和上面的名字不被切掉；只有人物走到屏幕底下看不见了，才往下挪到刚好露出脚。自己拖动或放大后按手动的来。
    if (!this.pan.user && this.zoom === 1) { ty = 0; if (this.me) ty = Math.min(0, vh - (this.me.y + 34) * s); }
    tx = Math.min(0, Math.max(vw - W, tx)); ty = Math.min(0, Math.max(vh - H, ty));
    if (snap || !this.cam) this.cam = { x: tx, y: ty, s };
    else { const k = 0.12; this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; this.cam.s += (s - this.cam.s) * 0.25; }
    this.world.scale.set(this.cam.s); this.world.position.set(this.cam.x, this.cam.y);
  }
  // 镜头贴顶时，画面最下面能看到的那条线（场景坐标）。人物出场不站到这条线下面
  bottomY() { return this.el.clientHeight / this.base - 40; }
  toWorld(px, py) { const r = this.el.getBoundingClientRect(); return [(px - r.left - this.cam.x) / this.cam.s, (py - r.top - this.cam.y) / this.cam.s]; }
  toScreen(x, y) { return [x * this.cam.s + this.cam.x, y * this.cam.s + this.cam.y]; }

  // ---------- 输入：点一下走过去；拖动看别处；滚轮或双指放大 ----------
  buildInput() {
    const el = this.app.canvas, ptrs = new Map(); let moved = 0, start = null, pinch0 = 0, zoom0 = 1;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; start = [e.clientX, e.clientY];
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = this.zoom; } });
    el.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) { this.hover(e.clientX, e.clientY); return; }
      const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) this.zoom = Math.min(2, Math.max(1, zoom0 * d / pinch0)); moved = 99; return; }
      moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]);
      if (moved > 10) { if (!this.pan.user) { const vw = this.el.clientWidth, vh = this.el.clientHeight; this.pan.x = (vw / 2 - this.cam.x) / this.cam.s; this.pan.y = (vh / 2 - this.cam.y) / this.cam.s; this.pan.user = true; }
        this.pan.x -= (e.clientX - prev[0]) / this.cam.s; this.pan.y -= (e.clientY - prev[1]) / this.cam.s; }
    });
    const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (ptrs.size) return; if (moved <= 10 && start) this.click(start[0], start[1]); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom = Math.min(2, Math.max(1, this.zoom * (e.deltaY < 0 ? 1.12 : 0.89))); }, { passive: false });
    this.keys = new Set();
    window.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    const clearKeys = () => this.keys.clear(); window.addEventListener('blur', clearKeys); document.addEventListener('visibilitychange', clearKeys);      // 切走窗口时 keyup 收不到，不清的话人物会自己一直走
  }
  hotspotAt(p) { return this.d.hotspots.find(h => p[0] >= h.rect[0] && p[0] <= h.rect[2] && p[1] >= h.rect[1] && p[1] <= h.rect[3]); }
  hover(px, py) { if (!this.ready) return; const h = this.hotspotAt(this.toWorld(px, py)); this.app.canvas.style.cursor = h ? 'pointer' : 'default'; if (h !== this.hot) { this.hot = h; this.emit('hover', h); } }
  click(px, py) {
    if (!this.ready) return;
    const p = this.toWorld(px, py), h = this.hotspotAt(p);
    this.pan.user = false;
    if (h) { this.goHotspot(h); return; }
    const t = this.nav.nearest(p); if (!t) return;
    this.walkTo(t); this.ring(t, 0xffffff);
  }
  // 点了会换画面的东西（换景、进展位）：交给外面处理——人物先朝那边走，下一个画面下载好了再切
  goHotspot(h) { this.pan.user = false; if (h.instant || h.kind === 'go' || h.kind === 'booth') { this.emit('hotspot', h); return true; }
    const ok = this.walkTo(h.at, () => this.emit('hotspot', h)); if (ok) this.ring(h.at, 0xffd76a); return ok; }
  bgUrl(d) { return pic(d.bg.hi); }       // 电脑 4K、手机 2K，见 img.js
  ring(p, color) {
    const g = new PIXI.Graphics(); const h = this.heightAt(p[1]); g.ellipse(0, 0, h * 0.26, h * 0.085).stroke({ width: 2.5, color, alpha: 0.95 });
    g.position.set(p[0], p[1]); g.life = 0; this.under.addChild(g); (this.rings ||= []).push(g);
  }
  walkTo(p, done) { if (!this.me) return false; const path = this.nav.path([this.me.x, this.me.y], p); if (!path) return false; this.me.path = path.slice(1); this.me.done = done || null; return true; }

  // ---------- 人物 ----------
  addActor(a) { a.view = a.build(this); this.actorsLayer.addChild(a.view); this.actors.push(a); if (a.isMe) this.me = a; a.place(this); return a; }
  removeActor(a) { this.actorsLayer.removeChild(a.view); this.actors = this.actors.filter(x => x !== a); }

  // ---------- 会动的东西 ----------
  buildFx() {
    const fx = this.d.fx || {}, add = 'add';
    // 水面波光
    const spark = radialTexture(32, [[0, 'rgba(255,244,210,1)'], [0.3, 'rgba(255,230,170,.55)'], [1, 'rgba(255,220,150,0)']]);
    this.sparks = [];
    (fx.water || []).forEach(poly => { for (let i = 0; i < 46; i++) { const s = new PIXI.Sprite(spark); s.anchor.set(0.5); s.blendMode = add; const p = randIn(poly); s.position.set(p[0], p[1]); const k = this.heightAt(p[1]) / 220; s.base = rnd(0.25, 0.7) * k; s.ph = rnd(0, TAU); s.sp = rnd(1.5, 4); s.poly = poly; this.under.addChild(s); this.sparks.push(s); } });
    // 瀑布：一道道往下落的亮线
    this.falls = [];
    const streak = texCache.get('streak') || (() => { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 32; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 32); const t = PIXI.Texture.from(cv); texCache.set('streak', t); return t; })();
    (fx.falls || []).forEach(f => { for (let i = 0; i < Math.round(f.w / 5); i++) { const s = new PIXI.Sprite(streak); s.anchor.set(0.5, 0); s.blendMode = add; s.f = f; s.x = f.x + rnd(0, f.w); s.y = f.y + rnd(0, f.h); s.v = rnd(40, 80) * (f.h / 50); s.scale.set(rnd(0.3, 0.6), f.h / 90); s.alpha = rnd(0.25, 0.6); this.under.addChild(s); this.falls.push(s); } });
    // 灯笼的光晕
    const halo = radialTexture(128, [[0, 'rgba(255,255,255,.55)'], [0.4, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]);
    this.lamps = (fx.lamps || []).map(([x, y, r, color]) => { const s = new PIXI.Sprite(halo); s.anchor.set(0.5); s.blendMode = add; s.position.set(x, y); s.r = r; s.tint = color || 0xffcf80; s.ph = rnd(0, TAU); this.over.addChild(s); return s; });
    // 天窗光柱
    this.shafts = (fx.shafts || []).map(sh => { const g = new PIXI.Graphics(); g.poly([sh.top[0], sh.top[1], sh.top[2], sh.top[3], sh.bottom[2], sh.bottom[3], sh.bottom[0], sh.bottom[1]]).fill({ color: 0xfff0c8, alpha: 1 }); g.blendMode = add; g.a = sh.a; g.ph = rnd(0, TAU); g.filters = [new PIXI.BlurFilter({ strength: 18, quality: 3 })]; this.over.addChild(g); return g; });
    // 光柱里的浮尘
    const mote = radialTexture(16, [[0, 'rgba(255,246,220,.9)'], [1, 'rgba(255,240,200,0)']]);
    const mb = this.moteBox = fx.motes || null;
    this.motes = []; for (let i = 0; mb && i < 46; i++) { const s = new PIXI.Sprite(mote); s.anchor.set(0.5); s.blendMode = add; s.position.set(rnd(mb[0], mb[2]), rnd(mb[1], mb[3])); s.vx = rnd(-6, 6); s.vy = rnd(-5, 3); s.ph = rnd(0, TAU); s.scale.set(rnd(0.2, 0.55)); this.over.addChild(s); this.motes.push(s); }
    // 花瓣和落叶
    const pink = petalTexture('#f7bcd0'), gold = petalTexture('#f2c24a');
    this.petals = [];
    const mk = (z, tex, n) => { for (let i = 0; i < n; i++) { const s = new PIXI.Sprite(tex); s.anchor.set(0.5); s.z = z; this.resetPetal(s, true); this.over.addChild(s); this.petals.push(s); } };
    (fx.petals || []).forEach(z => mk(z, pink, Math.round(z.w / 14))); (fx.leaves || []).forEach(z => mk(z, gold, 9));
    // 天窗外飞过的飞行器（只看得到灯光）
    this.flyers = []; const fl = radialTexture(24, [[0, 'rgba(200,245,255,1)'], [0.35, 'rgba(120,220,255,.5)'], [1, 'rgba(120,220,255,0)']]);
    if (fx.sky) { const mask = new PIXI.Graphics().poly(fx.sky.flat()).fill(0xffffff); this.over.addChild(mask);
    const sky = new PIXI.Container(); sky.mask = mask; this.over.addChild(sky); this.skyBox = polyBounds(fx.sky);
    for (let i = 0; i < 3; i++) { const s = new PIXI.Sprite(fl); s.anchor.set(0.5); s.blendMode = add; s.t = rnd(0, 14) + i * 6; sky.addChild(s); this.flyers.push(s); } }
    this.traffic = []; if (fx.traffic) this.buildTraffic(fx.traffic, fl);
    this.distant = []; if (fx.distant) this.buildDistant(fx.distant, fl);
    if (fx.craft) this.buildCraft(fx.craft, fl);
    this.orbits = []; for (const o of fx.orbits || []) for (let i = 0; i < o.n; i++) { const s = new PIXI.Sprite(fl); s.anchor.set(0.5); s.blendMode = add; s.o = o; s.ph = i / o.n * TAU; this.over.addChild(s); this.orbits.push(s); }
  }
  // 窗外、天上的飞行器：有序。几条固定航线（同一条线上同向、等间距、同速），加上几个停机坪按固定节奏轮流起降。
  async buildTraffic(tr, glowTex) {
    const d = this.d; let frames = [];
    try { for (const name of ['fleet', 'fleet2']) { const r = await fetch(`assets/chars/${name}.json`); if (!r.ok) continue; const meta = await r.json(), sh = meta.sheets[name], tex = await PIXI.Assets.load(sh.file);
      for (let i = 0; i < sh.n; i++) { const t = new PIXI.Texture({ source: tex.source, frame: new PIXI.Rectangle(i * sh.cw, 0, sh.cw, sh.ch) }); t.cw = sh.cw; frames.push(t); } } } catch { }
    if (this.d !== d || !frames.length) return;                         // 等图的时候已经换景了
    const mc = document.createElement('canvas'); mc.width = d.w / 2; mc.height = d.h / 2; const mg = mc.getContext('2d'); mg.fillStyle = '#fff'; for (const p of tr.mask) { mg.beginPath(); p.forEach(([x, y], i) => i ? mg.lineTo(x / 2, y / 2) : mg.moveTo(x / 2, y / 2)); mg.closePath(); mg.fill(); }
    const mask = new PIXI.Sprite(this.maskTex = PIXI.Texture.from(mc)); mask.width = d.w; mask.height = d.h; this.under.addChild(mask);
    const layer = new PIXI.Container(); layer.mask = mask; this.under.addChild(layer);
    let k = 0;
    const mk = (w, dir) => { const c = new PIXI.Container(), tex = frames[k++ % frames.length]; const eg = new PIXI.Sprite(glowTex); eg.anchor.set(0.5); eg.blendMode = 'add'; eg.tint = 0x9fe4ff; const sp = new PIXI.Sprite(tex); sp.anchor.set(0.5);
      const lt = new PIXI.Sprite(glowTex); lt.anchor.set(0.5); lt.blendMode = 'add'; lt.tint = 0xff5040; c.addChild(eg, sp, lt); c.eg = eg; c.lt = lt; c.w = w; c.dir = dir; c.ph = k * 1.7;
      const s = w / tex.cw; sp.scale.set(s * dir, s); eg.scale.set(w / 40, w / 110); eg.x = -dir * w * 0.47; lt.scale.set(w / 260); lt.y = -w * 0.07; layer.addChild(c); this.traffic.push(c); return c; };
    const span = tr.box[2] - tr.box[0] + 400;
    for (const ln of tr.lanes || []) for (let i = 0; i < ln.n; i++) { const c = mk(ln.w, ln.dir); c.lane = ln; c.off = i / ln.n * span; c.span = span; c.x0 = tr.box[0] - 200; c.y = ln.y; }
    (tr.pads || []).forEach((pd, i) => { const c = mk(pd.w, pd.dir || 1); c.pad = pd; c.off = i / tr.pads.length * (pd.cycle || 22); });
  }
  // 城市上空的飞行器（不用飞碟）：几种画出来的机型，按夕阳打光；只在天空里看得到——范围是 mask 多边形和「画里是天空颜色的地方」的交集，所以会从楼后面穿过去。
  // 小样阶段：网址加 ?craft=a / b / c 只看一种，?craft=mix 混着飞；定了以后写进 lanes 的 type
  async buildCraft(cfg, glowTex) {
    const d = this.d, img = new Image(); img.src = this.bgUrl(d);
    try { await img.decode(); } catch { return; }
    if (this.d !== d) return;                                           // 等图的时候已经换景了
    const W = d.w / 2, H = d.h / 2, mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mg = mc.getContext('2d');
    mg.fillStyle = '#fff'; for (const p of cfg.mask) { mg.beginPath(); p.forEach(([x, y], i) => i ? mg.lineTo(x / 2, y / 2) : mg.moveTo(x / 2, y / 2)); mg.closePath(); mg.fill(); }
    const kc = document.createElement('canvas'); kc.width = W; kc.height = H; const kg = kc.getContext('2d'); kg.drawImage(img, 0, 0, W, H);
    const m = mg.getImageData(0, 0, W, H), px = kg.getImageData(0, 0, W, H).data, md = m.data;
    // 天空是橙红、粉色的云：红明显比蓝多；楼是蓝灰的玻璃。差得越多越算天空，边上留一点过渡
    for (let i = 0; i < md.length; i += 4) { const a = (md[i + 3] / 255) * Math.min(1, Math.max(0, (px[i] - px[i + 2] - 18) / 30)); md[i] = md[i + 1] = md[i + 2] = 255 * a; md[i + 3] = 255 * a; }
    mg.putImageData(m, 0, 0);
    const mask = new PIXI.Sprite(this.maskTex3 = PIXI.Texture.from(mc)); mask.width = d.w; mask.height = d.h; this.under.addChild(mask);
    const layer = new PIXI.Container(); layer.mask = mask; this.under.addChild(layer);
    const pick = new URLSearchParams(location.search).get('craft') || cfg.pick || 'mix', types = 'abc'.includes(pick) && pick.length === 1 ? [pick] : ['a', 'b', 'c'];
    let k = 0; const span = cfg.box[2] - cfg.box[0] + 400;
    for (const ln of cfg.lanes) for (let i = 0; i < ln.n; i++) {
      const type = ln.type && types.length > 1 ? ln.type : types[k++ % types.length], tex = craftTex(type), w = ln.w * (type === 'b' ? 1.5 : type === 'a' ? 0.75 : 1) * rnd(0.9, 1.1);
      const c = new PIXI.Container(); layer.addChild(c); this.distant.push(c);
      const eg = new PIXI.Sprite(glowTex); eg.anchor.set(0.5); eg.blendMode = 'add'; eg.tint = 0xffc890; eg.scale.set(w / 70, w / 160); eg.x = -w * 0.5; eg.alpha = 0.7;
      const sp = new PIXI.Sprite(tex); sp.anchor.set(0.5); sp.scale.set(w / tex.width); sp.tint = ln.haze || 0xffffff; sp.alpha = ln.a || 1;
      sp.filters = [new PIXI.BlurFilter({ strength: 0.7, quality: 2 })];        // 远处的东西边缘不该比画里的还锐
      const nav = new PIXI.Sprite(glowTex); nav.anchor.set(0.5); nav.blendMode = 'add'; nav.tint = 0xff5a48; nav.scale.set(Math.max(0.15, w / 200)); nav.y = -w * 0.1; nav.x = -w * 0.3;
      c.addChild(eg, sp, nav); c.nav = nav; c.scale.x = ln.dir; c.lane = ln; c.x0 = cfg.box[0] - 200; c.span = span; c.off = (i + rnd(-0.2, 0.2)) / ln.n * span; c.ph = rnd(0, TAU);
    }
  }
  buildDistant(cfg, glowTex) {
    const d = this.d;
    const mc = document.createElement('canvas'); mc.width = d.w / 2; mc.height = d.h / 2; const mg = mc.getContext('2d'); mg.fillStyle = '#fff'; for (const p of cfg.mask) { mg.beginPath(); p.forEach(([x, y], i) => i ? mg.lineTo(x / 2, y / 2) : mg.moveTo(x / 2, y / 2)); mg.closePath(); mg.fill(); }
    const mask = new PIXI.Sprite(this.maskTex2 = PIXI.Texture.from(mc)); mask.width = d.w; mask.height = d.h; this.under.addChild(mask);
    const layer = new PIXI.Container(); layer.mask = mask; this.under.addChild(layer);
    const trail = distTex('trail2', () => { const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = gr; g.beginPath(); g.moveTo(256, 7); g.lineTo(0, 1); g.lineTo(0, 15); g.lineTo(256, 9); g.fill(); return c; });
    const add = 'add';
    for (const ln of cfg.lanes) for (let i = 0; i < ln.n; i++) {
      const c = new PIXI.Container(), w = ln.w * rnd(0.85, 1.15); layer.addChild(c); this.distant.push(c);
      const tl = new PIXI.Sprite(trail); tl.anchor.set(1, 0.5); tl.width = w * 4.5; tl.height = Math.max(2, w / 5); tl.alpha = 0.6; tl.x = -w * 0.1; c.addChild(tl);
      const core = new PIXI.Sprite(glowTex); core.anchor.set(0.5); core.blendMode = add; core.tint = 0xffffff; core.scale.set(w / 40); c.addChild(core);
      const nav = new PIXI.Sprite(glowTex); nav.anchor.set(0.5); nav.blendMode = add; nav.tint = 0xff5a48; nav.scale.set(Math.max(0.12, w / 120)); c.addChild(nav); c.nav = nav;
      c.scale.x = ln.dir; c.lane = ln; c.x0 = cfg.box[0] - 150; c.span = cfg.box[2] - cfg.box[0] + 300; c.off = (i + rnd(-0.15, 0.15)) / ln.n * c.span; c.ph = rnd(0, TAU);
    }
  }
  resetPetal(s, first) { const z = s.z; s.x = z.x + rnd(0, z.w); s.y = z.y + rnd(0, z.h) + (first ? rnd(0, z.ground - z.y) : 0); s.vy = rnd(14, 30); s.sw = rnd(8, 22); s.ph = rnd(0, TAU); s.rs = rnd(-2, 2); s.g = z.ground + rnd(-20, 40); }

  // ---------- 昼夜 ----------
  buildNight() {
    const tint = this.tint = new PIXI.Graphics().rect(0, 0, this.d.w, this.d.h).fill(0xffffff); tint.blendMode = 'multiply'; tint.visible = false; this.night.addChild(tint);
    const warm = radialTexture(256, [[0, 'rgba(255,205,120,.8)'], [0.35, 'rgba(255,170,70,.28)'], [1, 'rgba(255,150,60,0)']]);
    const pts = (this.d.fx && this.d.fx.nightGlows) || [];
    this.nightGlows = pts.map(([x, y, r]) => { const s = new PIXI.Sprite(warm); s.anchor.set(0.5); s.blendMode = 'add'; s.position.set(x, y); s.width = s.height = r * 2; s.alpha = 0; this.glow.addChild(s); return s; });
  }
  setTime(t) {
    this.time = t; this.emit('time', t);
    if (t === 'night' && this.d.bg.night && !this.nightAsked) { this.nightAsked = true; PIXI.Assets.load(pic(this.d.bg.night)).then(tex => { this.bgN.texture = tex; this.bgN.width = this.d.w; this.bgN.height = this.d.h; this.nightReady = true; }).catch(() => {}); }
  }
  // 人物的色调跟着场景走：夜里偏蓝偏暗
  tintFor() { const k = this.nk || 0, mix = (a, b) => Math.round(a + (b - a) * k); return (mix(255, 236) << 16) | (mix(244, 222) << 8) | mix(226, 224); }

  // ---------- 每一帧 ----------
  tick(dt) {
    if (!this.ready) return;
    dt = Math.min(dt, 0.05); this.t = (this.t || 0) + dt; const t = this.t;
    // 键盘走
    if (this.me && this.keys.size) { let dx = 0, dy = 0; const k = this.keys; if (k.has('a') || k.has('arrowleft')) dx--; if (k.has('d') || k.has('arrowright')) dx++; if (k.has('w') || k.has('arrowup')) dy--; if (k.has('s') || k.has('arrowdown')) dy++;
      if (dx || dy) { const h = this.heightAt(this.me.y), st = h * 0.5; const p = [this.me.x + dx * st, this.me.y + dy * st * 0.45]; if (this.nav.walkable(p)) { this.me.path = [p]; this.me.done = null; this.pan.user = false; } } }
    for (const a of this.actors) a.update(this, dt);
    this.actorsLayer.children.sort((a, b) => a.y - b.y);
    if (this.rings) this.rings = this.rings.filter(g => { g.life += dt; g.alpha = 1 - g.life / 0.7; g.scale.set(1 + g.life * 0.8); if (g.life > 0.7) { g.destroy(); return false; } return true; });
    for (const s of this.sparks) { const a = Math.max(0, Math.sin(t * s.sp + s.ph)); s.alpha = a * a * 0.9; s.scale.set(s.base * (0.6 + a * 0.6)); if (a < 0.02 && Math.random() < 0.02) { const p = randIn(s.poly); s.position.set(p[0], p[1]); } }
    for (const s of this.falls) { s.y += s.v * dt; if (s.y > s.f.y + s.f.h) { s.y = s.f.y; s.x = s.f.x + rnd(0, s.f.w); } }
    for (const s of this.lamps) { const k = 1 + Math.sin(t * 1.3 + s.ph) * 0.08; s.width = s.height = s.r * 4.2 * k; s.alpha = this.time === 'day' ? 0.55 : 0.95; }
    const dayK = this.time === 'day' ? 1 : this.time === 'dusk' ? 0.75 : 0.12;
    for (const g of this.shafts) g.alpha = g.a * (0.75 + Math.sin(t * 0.35 + g.ph) * 0.25) * dayK;
    for (const s of this.motes) { s.x += (s.vx + Math.sin(t * 0.7 + s.ph) * 5) * dt; s.y += s.vy * dt; s.alpha = (0.25 + 0.35 * Math.sin(t * 1.1 + s.ph) ** 2) * (0.3 + dayK * 0.7); const mb = this.moteBox; if (s.y < mb[1] || s.y > mb[3] || s.x < mb[0] || s.x > mb[2]) { s.position.set(rnd(mb[0], mb[2]), rnd(mb[1], mb[3])); } }
    for (const s of this.petals) { s.y += s.vy * dt; s.x += Math.sin(t * 1.4 + s.ph) * s.sw * dt; s.rotation += s.rs * dt; const k = this.heightAt(Math.max(s.y, 720)) / 300; s.scale.set(k, k * (0.55 + 0.45 * Math.sin(t * 3 + s.ph))); s.alpha = Math.min(1, (s.g - s.y) / 40) * 0.9; if (s.y > s.g) this.resetPetal(s); }
    for (const s of this.flyers) { s.t += dt; const u = (s.t % 16) / 5; const sb = this.skyBox; s.visible = u < 1; s.x = sb[0] + u * (sb[2] - sb[0]); s.y = sb[1] + (sb[3] - sb[1]) * (0.15 + 0.25 * this.flyers.indexOf(s)) + u * 40; s.scale.set(0.55); }
    for (const c of this.traffic) {
      let thrust = 0.5;
      if (c.lane) { const u = (c.off + t * c.lane.v) % c.span; c.x = c.dir > 0 ? c.x0 + u : c.x0 + c.span - u; c.y = c.lane.y + Math.sin(t * 0.7 + c.ph) * 2; }
      else { const pd = c.pad, T = pd.cycle || 22, tt = (t + c.off) % T, rise = pd.rise, ease = e => e * e * (3 - 2 * e); c.visible = true; c.rotation = 0;
        // 一个周期：0–5 秒从航线上斜着降下来，5–7 悬停下落，7–13 停着，13–16 垂直升起，16–20 加速并入航线飞走，其余时间不在
        if (tt < 5) { const e = ease(tt / 5); c.x = pd.x - c.dir * 420 * (1 - e); c.y = pd.y - rise - 60 * (1 - e); c.rotation = c.dir * 0.08 * (1 - e); thrust = 0.6; }
        else if (tt < 7) { const e = ease((tt - 5) / 2); c.x = pd.x; c.y = pd.y - rise * (1 - e); thrust = 0.3; }
        else if (tt < 13) { c.x = pd.x; c.y = pd.y; thrust = 0.08; }
        else if (tt < 16) { const e = ease((tt - 13) / 3); c.x = pd.x; c.y = pd.y - rise * e; thrust = 0.35; }
        else if (tt < 20) { const u = (tt - 16) / 4; c.x = pd.x + c.dir * 480 * u * u; c.y = pd.y - rise - 70 * u * u; c.rotation = -c.dir * 0.1 * u; thrust = 0.6 + u * 0.4; }
        else c.visible = false; }
      c.eg.alpha = Math.min(1, thrust) * (0.8 + 0.2 * Math.sin(t * 30 + c.ph)); c.lt.alpha = Math.sin(t * 4 + c.ph) > 0.7 ? 0.9 : 0;
    }
    for (const c of this.distant) {
      const ln = c.lane, u = (c.off + t * ln.v) % c.span, x0 = c.x0;
      c.x = ln.dir > 0 ? x0 + u : x0 + c.span - u; c.y = ln.y + Math.sin(t * 0.25 + c.ph) * 3 + (ln.climb || 0) * (u / c.span - 0.5);
      c.nav.alpha = Math.sin(t * 3 + c.ph) > 0.85 ? 0.9 : 0;
    }
    for (const s of this.orbits) { const a = t * 0.5 + s.ph, o = s.o; s.x = o.x + Math.cos(a) * o.rx; s.y = o.y + Math.sin(a) * o.ry; s.alpha = Math.sin(a) > 0 ? 1 : 0.3; s.scale.set(0.5 + 0.25 * Math.sin(a)); }
    // 昼夜过渡
    const nightImg = this.time === 'night' && this.nightReady;
    this.nk += ((nightImg ? 1 : 0) - this.nk) * Math.min(1, dt * 2.2); this.bgN.alpha = this.nk;
    const target = nightImg ? [1, 1, 1, 0.12] : { day: [1, 1, 1, 0], dusk: [1, 0.80, 0.66, 0.22], night: [0.36, 0.42, 0.66, 0.85] }[this.time];
    this.tc ||= [1, 1, 1, 0]; for (let i = 0; i < 4; i++) this.tc[i] += (target[i] - this.tc[i]) * Math.min(1, dt * 2.5);
    const [r, g, b, gl] = this.tc; this.tint.visible = r < 0.995 || g < 0.995 || b < 0.995; this.tint.tint = (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
    for (const s of this.nightGlows) s.alpha = gl * 0.55;
    this.applyCamera(false);
    this.emit('frame', dt);
  }

  drawDebug() {
    const g = new PIXI.Graphics(); g.poly(this.d.walk.flat()).fill({ color: 0x00ff88, alpha: 0.18 }).stroke({ width: 2, color: 0x00ff88 });
    for (const h of this.d.hotspots) { g.rect(h.rect[0], h.rect[1], h.rect[2] - h.rect[0], h.rect[3] - h.rect[1]).stroke({ width: 2, color: 0xff3366 }); g.circle(h.at[0], h.at[1], 5).fill(0xff3366); }
    for (const p of this.d.fx.water || []) g.poly(p.flat()).stroke({ width: 1.5, color: 0x33aaff });
    for (const f of this.d.fx.falls || []) g.rect(f.x, f.y, f.w, f.h).stroke({ width: 1.5, color: 0xffffff });
    const a = this.d.adScreen; if (a) g.rect(a.x, a.y, a.w, a.h).stroke({ width: 2, color: 0xffff00 });
    if (this.d.fx.sky) g.poly(this.d.fx.sky.flat()).stroke({ width: 1.5, color: 0x66ffff });
    this.debug.addChild(g);
  }
}

// ---------- 人物：有行走图就用行走图；没有就用头像标记 ----------
export class Actor {
  constructor({ x, y, face, sheet, isMe = false, name = '' }) { Object.assign(this, { x, y, face, sheet, isMe, name }); this.path = []; this.dir = 'front'; this.flip = 1; this.walkT = 0; this.moving = false; }
  build(scene) {
    const c = new PIXI.Container();
    const sh = this.shadow = new PIXI.Graphics().ellipse(0, 0, 100, 26).fill({ color: 0x1a0f05, alpha: 0.38 }); sh.filters = [new PIXI.BlurFilter({ strength: 6, quality: 2 })]; c.addChild(sh);
    if (this.sheet) { this.sprite = new PIXI.Sprite(this.sheet.frames.front[0]); this.sprite.anchor.set(0.5, 1); c.addChild(this.sprite);
      // 脚下的倒影：抛光地面上淡淡的一层
      this.refl = new PIXI.Sprite(this.sheet.frames.front[0]); this.refl.anchor.set(0.5, 1); this.refl.scale.y = -1; this.refl.alpha = 0.16; c.addChildAt(this.refl, 0);
    } else { this.buildPin(c); }
    return c;
  }
  buildPin(c) {
    const pin = this.pin = new PIXI.Container(); c.addChild(pin);
    const stem = new PIXI.Graphics().moveTo(0, 0).lineTo(-9, -52).lineTo(9, -52).closePath().fill(this.isMe ? 0xffd76a : 0xffffff); pin.addChild(stem);
    const ring = new PIXI.Graphics().circle(0, -88, 46).fill(this.isMe ? 0xffd76a : 0xffffff); pin.addChild(ring);
    const sp = new PIXI.Sprite(PIXI.Texture.EMPTY); sp.anchor.set(0.5); sp.position.set(0, -88); pin.addChild(sp);
    PIXI.Assets.load(this.face).then(t => { if (!sp.destroyed) { sp.texture = t; sp.width = sp.height = 84; } }).catch(() => { });      // 头像要先 load，直接 Texture.from(路径) 拿不到图
    const m = new PIXI.Graphics().circle(0, -88, 42).fill(0xffffff); pin.addChild(m); sp.mask = m;
  }
  place(scene) {
    const h = scene.heightAt(this.y), v = this.view; v.position.set(this.x, this.y);
    this.shadow.scale.set(h / 330); this.shadow.position.set(h * 0.02, 0);
    if (this.sprite) { const k = h / this.sheet.height; this.sprite.scale.set(k * this.flip, k); this.refl.scale.set(k * this.flip, -k * 0.9); this.sprite.tint = scene.tintFor(); }
    else { const k = h / 150; this.pin.scale.set(k); this.pin.y = this.moving ? -Math.abs(Math.sin(this.walkT * 9)) * h * 0.04 : 0; }
  }
  update(scene, dt) {
    this.moving = false;
    if (this.path.length) {
      const [tx, ty] = this.path[0], dx = tx - this.x, dy = ty - this.y, dist = Math.hypot(dx, dy * 2.2);
      const speed = Math.max(scene.heightAt(this.y) * 1.0, 110);                  // 远处的人走得慢（画面上），看起来才是同一个步速
      const step = speed * dt;
      if (dist <= step) { this.x = tx; this.y = ty; this.path.shift(); if (!this.path.length && this.done) { const f = this.done; this.done = null; f(); } }
      else { const ux = dx / dist, uy = dy / dist; this.x += ux * step; this.y += uy * step; }
      this.moving = true; this.walkT += dt;
      const ax = Math.abs(dx), ay = Math.abs(dy) * 2.2;
      if (ax > ay * 0.8) { this.dir = 'side'; this.flip = dx >= 0 ? 1 : -1; } else { this.dir = dy > 0 ? 'front' : 'back'; this.flip = 1; }
    } else if (this.march) { this.moving = true; this.walkT += dt; }      // 走到头了但下一个画面还没下载完：原地接着走
    else if (this.wander) this.wander(scene, dt);
    if (this.sprite) {
      const fr = this.sheet.frames[this.dir]; let tex;
      if (this.moving) tex = fr[Math.floor(this.walkT * this.sheet.fps) % fr.length]; else tex = (this.sheet.idle[this.dir] || fr[0]);
      this.sprite.texture = tex; this.refl.texture = tex;
    }
    this.place(scene);
  }
}
export { PIXI };
