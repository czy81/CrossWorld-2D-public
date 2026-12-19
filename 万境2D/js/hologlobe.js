// 世界地图用 world-atlas 的 countries-110m.json（开源 ISC，放在 assets/geo），开场时自己画成全息风格的贴图，再一帧帧贴到球面上。
import { PIXI } from './scene.js';

const TW = 2048, TH = 1024, RAD = Math.PI / 180;
let texP = null;      // 贴图只画一次，换景回来直接用

// ---------- TopoJSON → 每个国家的多边形（经纬度） ----------
function decode(topo) {
  const { scale: [sx, sy], translate: [tx, ty] } = topo.transform;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const ring = ids => { const out = []; for (const i of ids) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; out.push(...(out.length ? a.slice(1) : a)); } return out; };
  return topo.objects.countries.geometries.map(g => ({ id: g.id, polys: g.type === 'Polygon' ? [g.arcs.map(ring)] : g.type === 'MultiPolygon' ? g.arcs.map(p => p.map(ring)) : [] }));
}

// ---------- 画贴图：海是蓝的、带白色光纹；陆地按纬度从冰白、草绿到沙黄；国界是细细的亮线 ----------
async function buildTexture() {
  const topo = await (await fetch('assets/geo/countries-110m.json')).json(), countries = decode(topo);
  const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d');
  const X = lon => (lon + 180) / 360 * TW, Y = lat => (90 - lat) / 180 * TH;
  // 跨过 180° 经线的国家（俄罗斯、斐济）：把经度接成连续的，再左右各画一份
  const path = (ctx, polys) => { ctx.beginPath(); for (const off of [-360, 0, 360]) for (const p of polys) for (const r of p) { let prev = r[0][0], add = 0;
    r.forEach(([lon, lat], k) => { if (k) { if (lon - prev > 180) add -= 360; else if (prev - lon > 180) add += 360; } prev = lon; const x = X(lon + add + off), y = Y(lat); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); } };
  const land = countries.filter(c => c.id !== '010');      // 南极洲另外画成一圈冰

  const oc = g.createLinearGradient(0, 0, 0, TH);
  [[0, '#5d8fd6'], [0.25, '#2f69c9'], [0.5, '#3b82df'], [0.75, '#2c63c2'], [1, '#5a8bd2']].forEach(([o, c]) => oc.addColorStop(o, c));
  g.fillStyle = oc; g.fillRect(0, 0, TW, TH);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const x = rnd() * TW, y = TH * (0.08 + rnd() * 0.84), L = 40 + rnd() * 160, a = (rnd() - 0.5) * 1.2;
    g.strokeStyle = `rgba(235,248,255,${0.10 + rnd() * 0.22})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + L * 0.3, y + Math.sin(a) * L * 0.4, x + L * 0.7, y - Math.sin(a) * L * 0.3, x + L, y + Math.sin(a) * L * 0.2); g.stroke(); }

  const lm = document.createElement('canvas'); lm.width = TW; lm.height = TH; const lg = lm.getContext('2d');
  const lc = lg.createLinearGradient(0, 0, 0, TH);
  [[0, '#f2f8fb'], [0.14, '#dfeee8'], [0.2, '#9cc47c'], [0.3, '#cdbf86'], [0.38, '#b9b878'], [0.45, '#7fb15f'], [0.5, '#5f9e4f'], [0.58, '#8db766'], [0.66, '#cdb983'], [0.74, '#a9c58a'], [0.82, '#e6f0f2'], [1, '#f4f9fb']].forEach(([o, c]) => lc.addColorStop(o, c));
  lg.fillStyle = lc; lg.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 9000; i++) { lg.fillStyle = rnd() < 0.5 ? 'rgba(40,80,30,.10)' : 'rgba(255,250,220,.12)'; const r = 2 + rnd() * 9; lg.beginPath(); lg.arc(rnd() * TW, rnd() * TH, r, 0, 7); lg.fill(); }
  lg.globalCompositeOperation = 'destination-in'; lg.fillStyle = '#000';
  path(lg, land.flatMap(c => c.polys)); lg.rect(0, Y(-70), TW, TH - Y(-70)); lg.fill('evenodd');      // 所有国家 + 南极那圈冰拼成一条路径一次裁：分开裁会把前面的抹掉
  g.save(); g.shadowColor = 'rgba(190,240,255,.9)'; g.shadowBlur = 14; g.drawImage(lm, 0, 0); g.restore();
  g.strokeStyle = 'rgba(235,255,255,.55)'; g.lineWidth = 1.3; for (const c of land) { path(g, c.polys); g.stroke(); }
  g.strokeStyle = 'rgba(160,235,255,.16)'; g.lineWidth = 1;      // 经纬网
  for (let lon = -180; lon < 180; lon += 20) { g.beginPath(); g.moveTo(X(lon), 0); g.lineTo(X(lon), TH); g.stroke(); }
  for (let lat = -60; lat <= 60; lat += 20) { g.beginPath(); g.moveTo(0, Y(lat)); g.lineTo(TW, Y(lat)); g.stroke(); }
  return g.getImageData(0, 0, TW, TH).data;
}

// ---------- 球：每个像素对应的经纬度先算好，转动时只加经度 ----------
export class HoloGlobe {
  constructor(scene, cfg) {
    this.cfg = cfg; this.lon = cfg.faces[0].lon; this.t0 = performance.now(); this.face = 0; this.hold = true; this.paused = false; this.last = 0;
    const N = this.N = Math.round(cfg.r * 2 * (Math.min(innerWidth, innerHeight) < 700 ? 1.2 : 2));      // 4K 背景是 2 倍，电脑上按 2 倍画；手机小一点省电
    const cv = this.cv = document.createElement('canvas'); cv.width = cv.height = N; this.g = cv.getContext('2d'); this.img = this.g.createImageData(N, N);
    const tilt = (cfg.tilt || 0) * RAD, ct = Math.cos(tilt), st = Math.sin(tilt), idx = [], vv = [], uu = [], sh = [], rim = [], al = [];
    const L = [-0.45, 0.55, 0.7], ln = Math.hypot(...L);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const nx = (i + 0.5) / N * 2 - 1, ny = 1 - (j + 0.5) / N * 2, r2 = nx * nx + ny * ny, r = Math.sqrt(r2); if (r > 1 + 1.5 / N) continue;
      const nz = Math.sqrt(Math.max(0, 1 - r2)), lat = Math.asin(Math.max(-1, Math.min(1, ny * ct + nz * st))), lon = Math.atan2(nx, nz * ct - ny * st);
      idx.push((j * N + i) * 4); vv.push(Math.min(TH - 1, Math.floor((0.5 - lat / Math.PI) * TH)) * TW); uu.push(lon / (2 * Math.PI) * TW);
      const lam = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / ln); sh.push(0.62 + 0.5 * lam); rim.push(Math.pow(1 - nz, 2.2) * 210); al.push(Math.max(0, Math.min(1, (1 - r) * N / 2 + 0.5)) * 255);
    }
    this.px = { idx: Int32Array.from(idx), v: Int32Array.from(vv), u: Float32Array.from(uu), sh: Float32Array.from(sh), rim: Float32Array.from(rim), al: Uint8Array.from(al) };
    this.tex = PIXI.Texture.from(cv); const sp = this.sprite = new PIXI.Sprite(this.tex);
    sp.position.set(cfg.x - cfg.r, cfg.y - cfg.r); sp.width = sp.height = cfg.r * 2; sp.alpha = 0;
    const lamps = scene.lamps || [], top = lamps.length ? scene.over.getChildIndex(lamps[lamps.length - 1]) + 1 : 0; scene.over.addChildAt(sp, top);      // 放在灯光上面：叠在加亮的光晕下面会整颗发白；绕着转的光点还在它前面
    (texP ||= buildTexture()).then(t => { this.T = t; this.draw(); }).catch(e => { texP = null; console.warn('全息地球贴图没画出来', e); });      // 失败了不留着坏掉的 Promise，下次进来再试
  }
  dispose() { this.dead = true; try { this.tex.destroy(true); } catch { } }      // 换景时释放这颗球的贴图
  draw() {
    const T = this.T; if (!T || this.dead) return; this.drawn = this.lon; const d = this.img.data, p = this.px, off = (this.lon + 180) / 360 * TW;
    for (let k = 0, n = p.idx.length; k < n; k++) {
      let u = (p.u[k] + off) % TW; if (u < 0) u += TW; const s = (p.v[k] + (u | 0)) * 4, o = p.idx[k], m = p.sh[k], q = p.rim[k];
      d[o] = T[s] * m + q * 0.35; d[o + 1] = T[s + 1] * m + q * 0.85; d[o + 2] = T[s + 2] * m + q; d[o + 3] = p.al[k];
    }
    this.g.putImageData(this.img, 0, 0);
    const g = this.g, N = this.N, hl = g.createRadialGradient(N * 0.34, N * 0.28, 0, N * 0.34, N * 0.28, N * 0.5);      // 左上的高光
    hl.addColorStop(0, 'rgba(255,255,255,.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = hl; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over';
    this.tex.source.update(); if (this.sprite.alpha < 1) this.sprite.alpha = 1;
  }
  // 每帧调一次：停 hold 秒 → 用 move 秒转到下一面。返回这一刻该显示哪一面（转动中返回 -1）
  tick(now) {
    const { faces, hold = 7, move = 4.5 } = this.cfg; if (this.paused) { this.t0 += now - (this.lastNow || now); this.lastNow = now; return this.face; } this.lastNow = now;
    const t = (now - this.t0) / 1000;
    if (t < hold) { this.lon = faces[this.face].lon; }
    else if (t < hold + move) { const a = faces[this.face].lon, b0 = faces[(this.face + 1) % faces.length].lon, b = b0 <= a ? b0 + 360 : b0, u = (t - hold) / move, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; this.lon = a + (b - a) * e; }
    else { this.face = (this.face + 1) % faces.length; this.t0 = now; this.lon = faces[this.face].lon; }
    if (this.lon !== this.drawn && now - this.last > 33) { this.last = now; this.draw(); }      // 停着的时候不重画
    return (now - this.t0) / 1000 < hold ? this.face : -1;
  }
}
