// 从天穹港飞到落地广场：一段约 17 秒的过场，在画布上实时画。五个镜头：
// 1 停机区（5 个停机坪，我们在中间那个慢慢升起，别的停机坪有飞行器在起降）
// 2 加速离港（主画面 + 星线）  3 再入大气层（主画面 + 火星、抖动）  4 穿云  5 北京上空减速降落
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
import { pic } from './img.js';
import { tx, tp } from './i18n.js';
const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = pic(src); });

export const T_TOTAL = 14;
let assets = null;
export function preload() {
  return assets ||= (async () => {
    const [pads, up, city, b3, ship] = await Promise.all(['assets/cut/pads.jpg', 'assets/cut/up.jpg', 'assets/cut/city.jpg', 'assets/cut/b3.jpg', 'assets/chars/ship_ship.png'].map(load));
    const fleet = [];
    for (const name of ['fleet', 'fleet2']) { try { const m = await (await fetch(`assets/chars/${name}.json`)).json(), sh = m.sheets[name], im = await load(sh.file); for (let i = 0; i < sh.n; i++) fleet.push({ im, sx: i * sh.cw, cw: sh.cw, ch: sh.ch }); } catch { } }
    return { pads, up, city, b3, ship, fleet };
  })();
}

// 停机区那张画里 5 个停机坪的中心（按 2000 × 1141 量的）。我们用中间那个。
const PADS = [[195, 768], [570, 768], [1000, 768], [1395, 768], [1795, 768]];
// 别的停机坪上的飞行器：[停机坪, 机型, 宽, 朝向, 动作, 开始秒]。up 起飞，down 降落，park 停着
const OTHERS = [[0, 4, 230, 1, 'down', 0.2], [1, 1, 200, -1, 'up', 2.2], [3, 7, 230, 1, 'up', 0.0], [4, 3, 220, -1, 'down', 1.4]];
// 远处航线上的小飞行器：[高度 y, 朝向, 机型, 宽, 速度, 起始 x]
const LANES = [[250, 1, 0, 70, 60, 150], [250, 1, 7, 64, 60, 700], [250, 1, 2, 56, 60, 1250], [395, -1, 5, 50, 44, 500], [395, -1, 3, 54, 44, 1100], [395, -1, 0, 50, 44, 1700]];

export async function play(host, { sound = true, city = '北京', land = null, onCaption = () => { } } = {}) {
  const A0 = await preload(), A = land ? { ...A0, b3: await load(land) } : A0;       // 别的城市：最后降落那一段用那座城市的落地广场
  const cv = document.createElement('canvas'); host.prepend(cv); const g = cv.getContext('2d');
  let W, H; const fit = () => { const dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = cv.width = Math.round(host.clientWidth * dpr); H = cv.height = Math.round(host.clientHeight * dpr); };
  fit(); const ro = new ResizeObserver(fit); ro.observe(host);

  let au = null;
  if (sound) try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 48; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; const og = ctx.createGain(); og.gain.value = 0; o.connect(lp); lp.connect(og); og.connect(ctx.destination); o.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6; const ng = ctx.createGain(); ng.gain.value = 0; n.connect(bp); bp.connect(ng); ng.connect(ctx.destination); n.start();
    au = { ctx, o, og, ng, lp }; } catch { au = null; }

  const stars = Array.from({ length: 140 }, () => ({ a: rnd(0, TAU), r: Math.random(), z: rnd(0.3, 1) }));
  const sparks = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), l: rnd(0.4, 1.3), w: rnd(0.4, 1) }));
  const clouds = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.25, 0.7), v: rnd(0.8, 1.8) }));
  const glow = (x, y, rx, ry, stops, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
  // 把一张画铺满画面；返回「画里的坐标 → 屏幕」的换算。fx、fy 是放大时盯住的点（0–1）
  const cover = (img, zoom = 1, fx = 0.5, fy = 0.5, alpha = 1) => { const iw = img ? img.width : 2000, ih = img ? img.height : 1141, s = Math.max(W / iw, H / ih) * zoom, w = iw * s, h = ih * s, x0 = W / 2 - fx * w + (fx - 0.5) * Math.min(w - W, w) * 0, ox = clamp(W / 2 - fx * w, W - w, 0), oy = clamp(H / 2 - fy * h, H - h, 0);
    if (img && alpha > 0) { g.globalAlpha = alpha; g.drawImage(img, ox, oy, w, h); g.globalAlpha = 1; } const k = w / 2000; return (x, y) => [ox + x * k, oy + y * k, k]; };
  const craft = (f, x, y, w, dir, rot = 0, thrust = 0.4, alpha = 1) => { if (!f || alpha <= 0) return; const h = w * f.ch / f.cw; g.save(); g.translate(x, y); g.rotate(rot); g.scale(dir, 1); g.globalAlpha = alpha;
    glow(-w * 0.47 - w * 0.25 * thrust, 0, w * (0.12 + 0.45 * thrust), h * 0.16, [[0, `rgba(200,245,255,${0.9 * alpha})`], [0.4, `rgba(90,200,255,${0.5 * thrust * alpha + 0.1})`], [1, 'rgba(60,140,255,0)']]);
    g.drawImage(f.im, f.sx, 0, f.cw, f.ch, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1; };
  // 垂直起降：起飞 = 悬停着升起，再加速飞走；降落把它倒过来
  const vtol = (kind, tt) => { const T = 5.2, u = kind === 'up' ? tt : T - tt; if (kind === 'park' || u < 0) return { dx: 0, dy: 0, rot: 0, th: 0.05, a: 1 }; if (u > T) return { a: 0 };
    if (u < 2.6) { const e = ss(0, 2.6, u); return { dx: 0, dy: -150 * e, rot: 0, th: 0.3, a: 1, down: 1 - e }; }
    const v = u - 2.6, d = 190 * v * v; return { dx: d, dy: -150 - d * 0.32, rot: -Math.min(0.2, v * 0.1), th: 0.6 + v * 0.3, a: 1 - ss(2.0, 2.6, v) }; };

  let skipped = false, cap = '';
  const setCap = c => { if (c !== cap) { cap = c; onCaption(c); } };
  const t0 = performance.now();
  await new Promise(done => {
    const frame = () => {
      let t = (performance.now() - t0) / 1000; if (skipped) t = Math.max(t, T_TOTAL);
      if (t >= T_TOTAL) { done(); return; }
      const a1 = 1 - ss(5.0, 5.9, t), a2 = ss(5.0, 5.9, t) * (1 - ss(8.4, 9.1, t)), a3 = 0, cloud = ss(8.0, 8.9, t) * (1 - ss(9.3, 10.3, t)), a5 = ss(9.0, 9.6, t);
      setCap(t < 5.2 ? tx('离开天穹港') : t < 9.5 ? '' : tx('{0} · 落地广场', tp(city)));
      const shake = (a3 * 6 + a2 * 2.5 + cloud * 4 + (t < 5 ? ss(1, 4.5, t) * 0.8 : 0)) * (W / 1400); g.setTransform(1, 0, 0, 1, rnd(-shake, shake), rnd(-shake, shake));
      g.fillStyle = '#02040a'; g.fillRect(-20, -20, W + 40, H + 40);
      let thrustSnd = 0.2;

      // ---- 镜头 1：停机区
      if (a1 > 0) { const P = cover(A.pads, 1.02 + ss(0, 5.6, t) * 0.10, 0.5, 0.62, 1);
        for (const [y, dir, fi, w, v, x0] of LANES) { let x = (x0 + dir * v * t) % 2400; if (x < 0) x += 2400; const [sx, sy, k] = P(x - 200, y + Math.sin(t * 0.8 + x0) * 2); craft(A.fleet[fi % A.fleet.length], sx, sy, w * k, dir, 0, 0.5); }
        // 每个停机坪的引导光环：有飞行器要起降时一圈圈亮
        PADS.forEach(([px, py], i) => { const [sx, sy, k] = P(px, py), ph = (t * 0.9 + i * 0.37) % 1; g.strokeStyle = `rgba(120,230,255,${0.55 * (1 - ph)})`; g.lineWidth = 3 * k; g.beginPath(); g.ellipse(sx, sy, (60 + 110 * ph) * k, (16 + 30 * ph) * k, 0, 0, TAU); g.stroke(); });
        for (const [pi, fi, w, dir, kind, start] of OTHERS) { const m = vtol(kind, t - start); if (!m.a) continue; const [sx, sy, k] = P(PADS[pi][0] + dir * m.dx, PADS[pi][1] - 34 + m.dy);
          if (m.down !== undefined) glow(...P(PADS[pi][0], PADS[pi][1]).slice(0, 2), 150 * k, 40 * k, [[0, `rgba(160,240,255,${0.5 * (m.down * 0.6 + 0.2)})`], [1, 'rgba(120,220,255,0)']]);
          craft(A.fleet[fi % A.fleet.length], sx, sy, w * k, dir, dir * m.rot, m.th, m.a); }
        // 我们的穿梭机：中间的停机坪。前 1 秒不动，然后很慢地升起，最后才往前加速
        const lift = ss(1.0, 4.2, t), go = Math.pow(clamp((t - 3.6) / 2.2), 2.4), [sx, sy, k] = P(1000 + go * 520, 768 - 46 - lift * 190 - go * 150 + Math.sin(t * 1.6) * 2 * lift), w = 340 * k, h = A.ship ? w * A.ship.height / A.ship.width : w * 0.25;
        const [gx, gy] = P(1000, 768); glow(gx, gy, 190 * k, 50 * k, [[0, `rgba(170,240,255,${0.75 * (1 - lift * 0.7) * ss(0.4, 1.4, t)})`], [1, 'rgba(120,220,255,0)']]);
        g.save(); g.translate(sx, sy); g.rotate(-go * 0.14); for (const px of [-0.33, 0.33]) glow(px * w, h * 0.42, w * 0.10, h * (0.35 + 0.9 * (1 - lift) * ss(0.6, 1.4, t)), [[0, `rgba(210,250,255,${0.85 * ss(0.5, 1.2, t)})`], [0.5, 'rgba(100,210,255,.4)'], [1, 'rgba(80,180,255,0)']]);
        glow(-w * 0.5 - go * w * 0.5, 0, w * (0.08 + go * 0.7), h * 0.2, [[0, `rgba(210,250,255,${go})`], [0.4, `rgba(90,200,255,${go * 0.6})`], [1, 'rgba(60,140,255,0)']]);
        if (A.ship) g.drawImage(A.ship, -w / 2, -h / 2, w, h); g.restore();
        thrustSnd = 0.15 + lift * 0.25 + go * 0.5;
        if (a1 < 1) { g.fillStyle = `rgba(2,4,10,${1 - a1})`; g.fillRect(-20, -20, W + 40, H + 40); } }

      // ---- 镜头 2：加速离港
      if (a2 > 0) { const u = clamp((t - 5.0) / 3.8); cover(A.up, 1.03 + u * u * 0.55, 0.42 + u * 0.1, 0.48, a2);
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; const cx = W * 0.62, cy = H * 0.42, sp = 0.3 + u * 1.6;
        for (const s of stars) { s.r += 0.012 * sp * s.z; if (s.r > 1.1) { s.r = rnd(0.05, 0.3); s.a = rnd(0, TAU); } const R = Math.max(W, H) * 0.75, r0 = s.r * R, r1 = r0 + R * 0.10 * sp * s.z; g.strokeStyle = `rgba(200,230,255,${0.5 * a2 * s.z * clamp(s.r * 2)})`; g.lineWidth = (0.6 + s.z * 1.4) * (W / 1400); g.beginPath(); g.moveTo(cx + Math.cos(s.a) * r0, cy + Math.sin(s.a) * r0); g.lineTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1); g.stroke(); }
        g.globalCompositeOperation = 'source-over'; thrustSnd = 0.8 + u * 0.2; }

      // ---- 镜头 3：再入大气层
      if (a3 > 0) { const u = clamp((t - 8.0) / 5), fl = 0.85 + 0.15 * Math.sin(t * 41); cover(A.re, 1.06 + u * 0.16, 0.55 + u * 0.05, 0.45, a3);
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';      // 火星顺着火尾的方向往左上甩
        for (const s of sparks) { s.x -= 0.030 * s.l; s.y -= 0.017 * s.l; if (s.x < -0.1 || s.y < -0.1) { s.x = rnd(0.2, 1.1); s.y = rnd(0.15, 0.95); } if (s.x + s.y * 0.9 > 1.25) continue; const len = W * 0.06 * s.l; g.strokeStyle = `rgba(255,${Math.round(170 + 60 * s.w)},${Math.round(60 + 80 * s.w)},${0.6 * a3 * s.w})`; g.lineWidth = 2.2 * s.w * (W / 1400); g.beginPath(); g.moveTo(s.x * W, s.y * H); g.lineTo(s.x * W - len, s.y * H - len * 0.56); g.stroke(); }
        g.globalCompositeOperation = 'source-over';
        const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(255,90,20,0)'); vg.addColorStop(1, `rgba(255,80,10,${0.30 * a3 * fl})`); g.fillStyle = vg; g.fillRect(-20, -20, W + 40, H + 40);
        if (Math.sin(t * 13) > 0.93) { g.fillStyle = `rgba(255,220,170,${0.10 * a3})`; g.fillRect(-20, -20, W + 40, H + 40); } thrustSnd = 0.7; }

      // ---- 镜头 5：北京上空减速降落（先画，云盖在上面）
      if (a5 > 0) { const T5 = T_TOTAL - 9.0, u = clamp((t - 9.0) / T5), U = Math.min(W, H * 1.7);
        // 先是全城：从很高的地方俯瞰整座城，镜头朝正中的展馆一路推下去；后半段换成展馆上空的近景
        const near = ss(0.50, 0.68, u), uc = clamp(u / 0.68), un = clamp((u - 0.5) / 0.5);
        const Pc = cover(A.city || A.b3, 1.03 + Math.pow(uc, 1.6) * 0.95, 0.5, 0.50 + uc * 0.04, a5);
        // 斜着扫过全城的几道夕阳光束
        g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const bx = ((i * 0.31 + t * 0.035) % 1.3 - 0.15) * W, gr = g.createLinearGradient(bx - W * 0.08, 0, bx + W * 0.08, 0); gr.addColorStop(0, 'rgba(255,210,140,0)'); gr.addColorStop(0.5, `rgba(255,214,150,${0.10 * a5 * (1 - near)})`); gr.addColorStop(1, 'rgba(255,210,140,0)'); g.fillStyle = gr; g.transform(1, 0, -0.45, 1, H * 0.22, 0); g.fillRect(bx - W * 0.08, 0, W * 0.16, H); g.setTransform(1, 0, 0, 1, 0, 0); } g.restore();
        // 城市上空一层层的航道：一串串飞行器
        if (near < 1) for (const [ly, dir, n, w, v, fi] of [[330, 1, 5, 54, 70, 0], [470, -1, 5, 66, 90, 5], [640, 1, 4, 84, 120, 2], [820, -1, 3, 110, 150, 7]]) for (let i = 0; i < n; i++) { let x = (i * 2400 / n + dir * v * (t - 9.0)) % 2400; if (x < 0) x += 2400; const [sx, sy, k] = Pc(x - 200, ly + Math.sin(t + i) * 3); craft(A.fleet[(fi + i) % A.fleet.length], sx, sy, w * k, dir, 0, 0.5, a5 * (1 - near)); }
        if (near > 0) { const P = cover(A.b3, 1.04 + un * 0.24, 0.5, 0.55, a5 * near);
          [[300, 180, 1, 2, 60], [1500, 260, -1, 5, 48], [900, 120, 1, 7, 40]].forEach(([x0, y, dir, fi, w]) => { const [sx, sy, k] = P(x0 + dir * (t - 9.0) * 46, y); craft(A.fleet[fi % A.fleet.length], sx, sy, w * k, dir, 0, 0.5, a5 * near); });
          // 停机坪的引导光环，一圈圈往外亮
          const [px, py, pk] = P(1000, 905); for (let i = 0; i < 3; i++) { const ph = (t * 0.7 + i / 3) % 1; g.strokeStyle = `rgba(140,235,255,${0.6 * (1 - ph) * near})`; g.lineWidth = 3 * pk; g.beginPath(); g.ellipse(px, py, (120 + 260 * ph) * pk, (36 + 78 * ph) * pk, 0, 0, TAU); g.stroke(); } }
        // 我们的穿梭机：先从画面左上的近处冲进来，朝城市中央俯冲，越来越小；最后减速落向停机坪
        const e = 1 - Math.pow(1 - u, 2.4), x = (0.10 + e * 0.40) * W, y = (0.16 + e * 0.64) * H, w = (0.46 * Math.pow(1 - e, 1.3) + 0.06) * U, h = A.ship ? w * A.ship.height / A.ship.width : w * 0.25, rot = 0.34 * (1 - e) + 0.02;
        g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a5; glow(-w * 0.5 - w * 0.35 * (1 - e), 0, w * (0.1 + 0.6 * (1 - e)), h * 0.2, [[0, 'rgba(210,250,255,.9)'], [0.4, 'rgba(90,200,255,.45)'], [1, 'rgba(60,140,255,0)']]);
        for (const px of [-0.33, 0.33]) glow(px * w, h * 0.42, w * 0.10, h * (0.3 + 0.8 * e), [[0, `rgba(210,250,255,${0.8 * e})`], [1, 'rgba(80,180,255,0)']]);
        if (A.ship) g.drawImage(A.ship, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1; thrustSnd = 0.5 * (1 - e) + 0.15; }

      // ---- 镜头 4：穿云
      if (cloud > 0.01) { for (const c of clouds) { c.x -= 0.035 * c.v; c.y -= 0.02 * c.v; if (c.x < -0.4 || c.y < -0.4) { c.x = rnd(0.7, 1.4); c.y = rnd(0.5, 1.4); } glow(c.x * W, c.y * H, c.s * W, c.s * H * 0.4, [[0, `rgba(255,250,240,${0.5 * cloud})`], [1, 'rgba(255,250,240,0)']], -0.5); }
        g.fillStyle = `rgba(255,248,236,${ss(0.35, 1, cloud) * 0.96})`; g.fillRect(-20, -20, W + 40, H + 40); }

      const fade = Math.max(1 - ss(0, 0.6, t), ss(T_TOTAL - 0.7, T_TOTAL, t)); if (fade > 0) { g.fillStyle = `rgba(13,9,6,${fade})`; g.fillRect(-20, -20, W + 40, H + 40); }
      if (au) { const now = au.ctx.currentTime, sp = clamp(thrustSnd); au.og.gain.setTargetAtTime(0.04 + sp * 0.11, now, 0.1); au.o.frequency.setTargetAtTime(44 + sp * 60, now, 0.2); au.lp.frequency.setTargetAtTime(160 + sp * 500, now, 0.2); au.ng.gain.setTargetAtTime(a3 * 0.16 + cloud * 0.10 + a2 * 0.05, now, 0.1); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    play.skip = () => { skipped = true; };
  });
  if (au) { au.og.gain.setTargetAtTime(0, au.ctx.currentTime, 0.15); au.ng.gain.setTargetAtTime(0, au.ctx.currentTime, 0.15); setTimeout(() => au.ctx.close(), 600); }
  ro.disconnect(); cv.remove();
}

// 起飞视频所有首都共用一条，固定不变（data.js 的 DEPART_VIDEO）。到地球后每个首都给两个画面，都按那个首都自己的展馆设计画：
//   ① 外观全貌：一张图，镜头慢慢朝停机坪推近（在这里播）
//   ② 展馆入口：这个首都的落地页（scenes['plaza@城市']），能走动，点正门 1 下进馆
// 哪个首都已经有这两张图，写在 data.js 的 ARRIVE 里；没写的首都照旧播上面那段画布动画。
const vids = {};
export function preloadVideo(src) {         // 打开全息地球时就开始下视频；能一口气播完（canplaythrough）就算下好。最多等 15 秒，之后边下边播
  return vids[src] ||= new Promise(ok => {
    const v = document.createElement('video'); v.src = src; v.preload = 'auto'; v.playsInline = true; v.muted = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    const done = () => ok(v); v.addEventListener('canplaythrough', done, { once: true }); v.addEventListener('error', done, { once: true }); setTimeout(done, 15000); v.load();
  });
}
export const preloadArrive = cfg => { tailOf(cfg.video); voices(); if (cfg.voice) voiceOf(cfg.voice); return Promise.all([preloadVideo(cfg.video), load(cfg.over)]); };

// 解不出来（老手机）就算了，只是少这一段声音。
const tails = {};
function tailOf(src) { return tails[src] ||= (async () => { try { const ab = await (await fetch(src)).arrayBuffer(); const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; return await new C(2, 44100, 44100).decodeAudioData(ab); } catch { return null; } })(); }

const EN_NAME = { '韩国': 'Korea' };
async function enName(country) {
  if (EN_NAME[country]) return EN_NAME[country];
  try { const { ISO } = await import('./lang/geo.js'); const c = ISO[country]; if (c) return new Intl.DisplayNames(['en'], { type: 'region' }).of(c); } catch { }
  return null;
}
let vlist = [];
function voices() { const ss = window.speechSynthesis; if (!ss) return; const get = () => { vlist = ss.getVoices(); }; get(); ss.addEventListener?.('voiceschanged', get); }
// 人声文件（tools/mkvoice.ps1 念的）→ 滤成喇叭那样的中频 → 轻微失真 → 一路干声 + 一路短回声（0.17 秒，反复几次越来越轻）+ 一路舱内混响
const voiceBufs = {};
const voiceOf = src => voiceBufs[src] ||= (async () => { try { const ab = await (await fetch(src)).arrayBuffer(); const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; return await new C(1, 44100, 44100).decodeAudioData(ab); } catch { return null; } })();
// 青蓝发光、带扫描纹和轻微闪烁，底下一道投影光线。样式在 css/app.css 的 .holoT。
function holoTitle(host, local, en, delay = 0) {
  const el = document.createElement('div'); el.className = 'holoT';
  el.innerHTML = `<div class="hl1"></div>${en ? '<div class="hl2"></div>' : ''}<i class="hbeam"></i>`; host.append(el);
  const laser = document.createElement('b'); laser.className = 'hlaser';
  // 阿拉伯文、天城文、泰文的字母要连着写才对：这几种整串一起长出来（每次多一个字形单位），不拆成一个个字，也不加字距（2026-12-01 开罗、利雅得、新德里、曼谷）
  const joined = t => /[֐-ࣿऀ-෿฀-๿]/.test(t), seg = t => typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)].map(x => x.segment) : [...t];
  const n = seg(local || '').length; if (n > 8) el.querySelector('.hl1').style.fontSize = `min(104px, 6.6vw, ${(86 / (n * 0.78)).toFixed(2)}vw)`;      // 名字长（Te Whanganui-a-Tara、Ciudad de México）：字缩小到一行放得下
  const type = (line, text, gap) => new Promise(ok => { const box = el.querySelector(line); if (!box || !text) return ok(); const cs = seg(text); let i = 0; box.append(laser);
    if (joined(text)) { box.classList.add('cx'); box.dir = 'auto'; const c = document.createElement('span'); c.className = 'hc'; box.insertBefore(c, laser);
      const grow = () => { if (!el.isConnected || i >= cs.length) return ok(); c.textContent = cs.slice(0, ++i).join(''); setTimeout(grow, gap); }; return grow(); }
    const step = () => { if (!el.isConnected) return ok(); if (i >= cs.length) return ok(); const c = document.createElement('span'); c.className = 'hc'; c.textContent = cs[i] === ' ' ? ' ' : cs[i]; box.insertBefore(c, laser); i++; setTimeout(step, gap); }; step(); });
  setTimeout(async () => { el.classList.add('on'); await type('.hl1', local, 150); await type('.hl2', en, 70); setTimeout(() => laser.remove(), 600); }, delay);
  return el;
}

export function broadcast(ctx, buf, at = 0) {
  const src = ctx.createBufferSource(); src.buffer = buf;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1800; pk.Q.value = 1.2; pk.gain.value = 5;
  const sh = ctx.createWaveShaper(); const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } sh.curve = curve;
  const out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination);
  const dry = ctx.createGain(); dry.gain.value = 0.8;
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.17; const fb = ctx.createGain(); fb.gain.value = 0.38; const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400; const wet = ctx.createGain(); wet.gain.value = 0.42;
  const cv = ctx.createConvolver(); const len = Math.round(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } cv.buffer = ir; const rv = ctx.createGain(); rv.gain.value = 0.35;
  src.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(sh);
  sh.connect(dry); dry.connect(out);
  sh.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(out);
  sh.connect(cv); cv.connect(rv); rv.connect(out);
  src.start(ctx.currentTime + at); return src;
}
function say(text, onStart, onEnd) {
  const ss = window.speechSynthesis; if (!ss || !text) return;
  const en = vlist.filter(v => /^en[-_]/i.test(v.lang)), pref = ['Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Samantha', 'Google UK English Female'];
  const v = pref.map(p => en.find(x => x.name.startsWith(p))).find(Boolean) || en.find(x => /en[-_]US/i.test(x.lang)) || en[0];
  const u = new SpeechSynthesisUtterance(text); u.lang = v ? v.lang : 'en-US'; if (v) u.voice = v; u.rate = 0.92; u.pitch = 1; u.volume = 1;
  u.onstart = onStart; u.onend = u.onerror = onEnd; ss.cancel(); ss.speak(u);
}

// 英文是 assets/voice/hello_en.wav（tools/mkvoice.ps1 用 Zira 念，和欢迎首都同一个声音，播放时加舱内广播效果）；
// 这台电脑没装中文语音，没有 hello_zh.wav 时中文退回浏览器自己念（没回音）。装了中文语音、生成 hello_zh.wav 后自动改放文件。
const HELLO = { zh: '欢迎来到万境全球展', en: 'Welcome to the CrossWorld Exhibition' }, BCP = { zh: 'zh-CN', en: 'en-US' };
export function welcome(lang, at = 0.8) {      // 要在点击里调用：手机浏览器只在点击时放行声音
  lang = lang === 'zh' ? 'zh' : 'en';
  let ctx = null; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); } catch { }
  voiceOf(`assets/voice/hello_${lang}.wav`).then(buf => {
    if (buf && ctx) return broadcast(ctx, buf, at);
    const ss = window.speechSynthesis; if (!ss) return;
    setTimeout(() => { const all = ss.getVoices(), v = all.find(x => x.lang.replace('_', '-').startsWith(BCP[lang])) || all.find(x => x.lang.toLowerCase().startsWith(lang));
      const u = new SpeechSynthesisUtterance(HELLO[lang]); u.lang = v ? v.lang : BCP[lang]; if (v) u.voice = v; u.rate = 0.92; ss.cancel(); ss.speak(u); }, at * 1000); });
}

// 出发视频（原片 2560×1440，现在用的是 4K 版 3840×2160，见 data.js）左上角 0.7–1.9 秒有生成工具打的「AI生成」水印，大约在 x 40–400、y 80–180。
// 这台电脑没有 ffmpeg 改不了视频文件，就在播放时在那块地方盖一块毛玻璃牌子，写「万境 · CrossWorld」，整段视频都在。
// 视频是铺满裁边的（object-fit: cover），牌子按同样的缩放和裁切算位置；返回的函数把牌子拿掉。
const WM = [30, 66, 412, 192];      // 水印范围（视频像素，留了点边）
function videoBrand(host, v) {
  const b = document.createElement('div'); b.className = 'vbrand'; b.innerHTML = '<b>万境</b><i>·</i><span>CrossWorld</span>'; host.append(b);
  const place = () => { const vw = v.videoWidth || 2560, vh = v.videoHeight || 1440, W = host.clientWidth, H = host.clientHeight, s0 = Math.max(W / vw, H / vh), s = s0 * vw / 2560, ox = (W - vw * s0) / 2, oy = (H - vh * s0) / 2;      // WM 按 2560 宽量的；4K 版视频按比例换算
    const pr = document.createElement('i'); pr.style.cssText = 'position:absolute;padding-left:env(safe-area-inset-left,0px);visibility:hidden'; host.append(pr); const safe = parseFloat(getComputedStyle(pr).paddingLeft) || 0; pr.remove(); const L = Math.max(ox + WM[0] * s, safe + 12), T = Math.max(oy + WM[1] * s, 8), R = Math.max(ox + WM[2] * s, L) + (WM[2] - WM[0]) * s * 0.5, B = Math.max(oy + WM[3] * s, T + 26);      // 手机上视频上下被裁，牌子会伸出屏幕顶：顶边最少留 8 像素
    Object.assign(b.style, { left: L + 'px', top: T + 'px', width: (R - L) + 'px', height: (B - T) + 'px', fontSize: Math.max(8, Math.min((B - T) * 0.36, (R - L) / 11)) + 'px', display: R > 0 && B > 0 ? '' : 'none' }); };
  place(); addEventListener('resize', place); v.addEventListener('loadedmetadata', place, { once: true });
  return () => { removeEventListener('resize', place); b.remove(); };
}

export async function playArrive(host, { sound = true, city = '首尔', country = '', voice = '', name = null, video, over: overSrc, focus = [0.5, 0.6], overSec = 4.2, onCaption = () => { } } = {}) {
  const [v, over] = await preloadArrive({ video, over: overSrc });
  let tail = null; if (sound) tailOf(video).then(b => { tail = b; });      // 解声音要几秒，视频放着的时候在后台解完就行
  const line = sound && voice !== false ? await enName(country) : null;      // voice: false 的首都（首尔）不念旁白，也不让浏览器补念
  let actx = null, tg = null;       // 接在视频后面的那段声音
  let skipped = false; const waiters = new Set();
  play.skip = () => { skipped = true; for (const f of [...waiters]) f(); };       // main.js 的「跳过」按钮调的是 play.skip：直接跳到落地页
  const until = setup => new Promise(ok => { const f = () => { waiters.delete(f); ok(); }; waiters.add(f); setup(f); });

  // ① 出发视频：铺满画面（多出来的边裁掉，不留黑边）
  Object.assign(v.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', display: 'block' });
  host.prepend(v); v.currentTime = 0; v.muted = !sound; v.volume = 1;
  const brand = videoBrand(host, v);
  const capOff = 0;
  try { await v.play(); } catch { v.muted = true; try { await v.play(); } catch { } }      // 浏览器不让带声音自动播时，静音播
  // 视频最后 0.6 秒：视频的声音淡出，同时把视频里 3.5–8.3 秒那段（同样是音乐加引擎声、响度接近）淡入，一直放到窗外画面结束
  const XF = 0.6, FROM = 3.5;
  const poll = setInterval(() => { if (!tail || v.muted || skipped || !v.duration) return; const left = v.duration - v.currentTime;
    if (left <= XF + 0.37 && !actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); const src = actx.createBufferSource(); src.buffer = tail; tg = actx.createGain(); tg.gain.value = 0.0001; src.connect(tg); tg.connect(actx.destination); src.start(0, FROM); tg.gain.exponentialRampToValueAtTime(1, actx.currentTime + XF); } catch { actx = null; } }
    if (actx) v.volume = clamp((left - 0.37) / XF); }, 40);
  if (!skipped && !v.ended && !v.error) await until(f => { const tm = setTimeout(f, ((v.duration > 0 && isFinite(v.duration)) ? v.duration + 10 : 30) * 1000), g = () => { clearTimeout(tm); f(); }; v.onended = g; v.onerror = g; });      // 视频打不开或中途卡住：到时间就往下走，不停在黑屏
  clearInterval(poll); brand();

  // ② 外观全貌：从视频最后一帧淡进来，镜头慢慢推向停机坪，最后压暗交给落地页
  if (!skipped && over) {
    const cv = document.createElement('canvas'); Object.assign(cv.style, { opacity: '0', transition: 'opacity .8s' }); host.insertBefore(cv, v.nextSibling); const g = cv.getContext('2d');
    let W, H; const fit = () => { const dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = cv.width = Math.round(host.clientWidth * dpr); H = cv.height = Math.round(host.clientHeight * dpr); }; fit();
    let au = null;                 // 没能接上视频声音时（解不出来），垫一段越来越轻的降落低鸣
    if (sound && !actx) try { const ctx = new (window.AudioContext || window.webkitAudioContext)(), o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), gn = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; lp.type = 'lowpass'; lp.frequency.value = 260; gn.gain.value = 0.0001; o.connect(lp); lp.connect(gn); gn.connect(ctx.destination); o.start(); gn.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.6); gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + overSec); o.frequency.linearRampToValueAtTime(38, ctx.currentTime + overSec); au = ctx; } catch { }
    const holo = holoTitle(host, name ? name[0] : tp(city), name ? name[1] : '', 300);      // 首都名：当地语言在上、英文在下，全息激光打字
    if (actx && tg) { const n = actx.currentTime; tg.gain.cancelScheduledValues(n); tg.gain.setValueAtTime(1, n); tg.gain.setValueAtTime(1, n + overSec * 0.45); tg.gain.linearRampToValueAtTime(0.0001, n + overSec + 0.1); }      // 后半段慢慢淡出
    // 英语旁白：有念好的文件就用它加舱内广播效果；没有就退回浏览器自己念（没有回音）。念的时候背景声压低
    const vb = sound && voice ? await Promise.race([voiceOf(voice), new Promise(ok => setTimeout(() => ok(null), 300))]) : null;
    if (vb && !skipped) { if (!actx) try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { } if (actx) { broadcast(actx, vb, 0.45); if (tg) { const n = actx.currentTime, gn = tg.gain; gn.cancelScheduledValues(n); gn.setValueAtTime(gn.value, n); gn.linearRampToValueAtTime(0.35, n + 0.45); gn.setValueAtTime(0.35, n + 0.45 + vb.duration + 0.5); gn.linearRampToValueAtTime(0.0001, n + overSec + 0.1); } } }
    else if (line) setTimeout(() => !skipped && say(`Welcome to ${line}`, () => { if (tg) tg.gain.setTargetAtTime(0.4, actx.currentTime, 0.15); }, () => { }), 500);
    const t0 = performance.now(), draw = () => {
      // 窗外视角：像坐在飞行器里贴着窗往外看——慢慢推近，机身跟着降落轻轻晃、略微侧倾
      const sec = (performance.now() - t0) / 1000, u = clamp(sec / overSec), z = 1.06 + 0.10 * ss(0, 1, u), s = Math.max(W / over.width, H / over.height) * z, w = over.width * s, h = over.height * s;
      const ox = clamp(W / 2 - (0.5 + (focus[0] - 0.5) * u) * w, W - w, 0), oy = clamp(H / 2 - (0.5 + (focus[1] - 0.5) * u) * h, H - h, 0);
      const roll = 0.012 * Math.sin(sec * 1.3) - 0.01 * u, bob = Math.sin(sec * 2.1) * H * 0.004;
      g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2 + bob); g.rotate(roll); g.translate(-W / 2, -H / 2);
      g.globalAlpha = 1; g.drawImage(over, ox, oy, w, h); g.restore();
      const dark = ss(0.86, 1, u); if (dark > 0) { g.fillStyle = `rgba(13,9,6,${dark})`; g.fillRect(0, 0, W, H); }
      if (u < 1 && !skipped) requestAnimationFrame(draw);
    };
    draw(); requestAnimationFrame(() => cv.style.opacity = '1');
    if (!skipped) await until(f => setTimeout(f, overSec * 1000 + 80));        // 按时间走，不靠动画帧（窗口藏起来时动画帧会停）
    holo.remove(); if (au) setTimeout(() => au.close(), 300); cv.remove();
  }
  if (actx) { const a = actx; try { tg.gain.setTargetAtTime(0, a.currentTime, 0.08); } catch { } setTimeout(() => a.close(), 400); }
  if (skipped) window.speechSynthesis?.cancel();
  v.pause(); v.onended = v.onerror = null; v.remove();
}
