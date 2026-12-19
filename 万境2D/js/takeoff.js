// 起飞（新版，视频 B）：两张 4K 主画面，约 13 秒。
// 1 天穹港起降平台：我们的穿梭机在最近的停机坪上，先稍微升起悬停，再平着向前（往右、往远处）飞，贴着平台飞出港口
// 2 天穹港全貌：整座空间站在画面里，穿梭机从右侧港口沿发光航道飞出来，越飞越近，冲出画面
// 坐标都按画宽 2000 量（两张图都是 4096 × 2336，换算成 2000 × 1141）。
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const T_TAKEOFF = 13;
const PAD = [1395, 815];                    // 平台画里最近那个空停机坪的中心
const REST = [1390, 728];                   // 穿梭机停在坪上时的中心
const PORT = [1580, 605], LANE = [0.939, 0.344]; // 全貌画里右侧港口，以及往右下那条航道的方向

export function takeoff(g, A) {
  let W = 0, H = 0;
  const mist = Array.from({ length: 16 }, (_, i) => ({ d: i % 2 ? 1 : -1, ph: Math.random(), y: rnd(-12, 12), s: rnd(0.7, 1.3) }));
  const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: rnd(0.3, 1) }));
  const glow = (x, y, rx, ry, stops, rot = 0) => { if (rx <= 0 || ry <= 0) return; g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.globalCompositeOperation = 'lighter'; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); };
  // 一张画铺满画面，返回「画里坐标（按 2000 宽）→ 屏幕」的换算
  const cover = (img, zoom = 1, fx = 0.5, fy = 0.5, alpha = 1) => { const iw = img.width, ih = img.height, s = Math.max(W / iw, H / ih) * zoom, w = iw * s, h = ih * s, ox = clamp(W / 2 - fx * w, W - w, 0), oy = clamp(H / 2 - fy * h, H - h, 0);
    if (alpha > 0) { g.globalAlpha = alpha; g.drawImage(img, ox, oy, w, h); g.globalAlpha = 1; } const k = w / 2000; return (x, y) => [ox + x * k, oy + y * k, k]; };
  // 穿梭机：侧面图，机头朝右。lift 向下的升力喷流，rear 尾部向后的推进火焰（0–1）
  const ship = (x, y, w, rot, { lift = 0, rear = 0, alpha = 1, padY = null } = {}) => { if (alpha <= 0 || !A.ship) return; const h = w * A.ship.height / A.ship.width;
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha;
    if (lift > 0) for (const px of [-0.36, 0.33]) { const len = padY !== null ? Math.max(h * 0.3, padY - y) : h * 1.2, fl = 0.85 + 0.15 * Math.sin(performance.now() / 23 + px * 9);
      const gr = g.createLinearGradient(0, h * 0.1, 0, len); gr.addColorStop(0, `rgba(225,252,255,${0.85 * lift * fl})`); gr.addColorStop(0.5, `rgba(120,225,255,${0.45 * lift * fl})`); gr.addColorStop(1, 'rgba(90,200,255,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.moveTo(px * w - w * 0.03, h * 0.1); g.lineTo(px * w + w * 0.03, h * 0.1); g.lineTo(px * w + w * 0.055, len); g.lineTo(px * w - w * 0.055, len); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
      glow(px * w, h * 0.12, w * 0.06, h * 0.12, [[0, `rgba(230,252,255,${0.9 * lift})`], [1, 'rgba(120,220,255,0)']]); }
    if (rear > 0) { glow(-w * 0.5 - w * 0.45 * rear, h * 0.02, w * (0.06 + 0.55 * rear), h * (0.16 + 0.06 * rear), [[0, `rgba(235,252,255,${0.95 * Math.min(1, rear * 1.6)})`], [0.35, `rgba(110,215,255,${0.6 * rear})`], [1, 'rgba(60,150,255,0)']]);
      glow(-w * 0.47, h * 0.02, w * 0.07, h * 0.2, [[0, `rgba(240,253,255,${Math.min(1, rear * 2)})`], [1, 'rgba(140,230,255,0)']]); }
    g.drawImage(A.ship, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1; };
  const small = (f, x, y, w, dir, alpha = 1) => { if (!f) return; const h = w * f.ch / f.cw; g.save(); g.translate(x, y); g.scale(dir, 1); g.globalAlpha = alpha;
    glow(-w * 0.55, 0, w * 0.35, h * 0.14, [[0, 'rgba(200,245,255,.8)'], [1, 'rgba(80,180,255,0)']]); g.drawImage(f.im, f.sx, 0, f.cw, f.ch, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1; };

  // 画第 t 秒；返回推力大小（0–1），给声音用
  return function draw(t, w, h) {
    W = w; H = h; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#02040a'; g.fillRect(0, 0, W, H);
    let thrust = 0.15;
    const a2 = ss(6.0, 6.7, t);

    // ---- 镜头 1：起降平台
    if (a2 < 1) {
      const lift = ss(0.9, 3.0, t), fwd = Math.pow(clamp((t - 3.2) / 3.3), 2.1), hov = Math.sin(t * 1.7) * 3 * lift * (1 - fwd);
      const shake = (ss(0.9, 1.6, t) * (1 - ss(2.6, 3.4, t)) * 1.2 + ss(3.2, 4.0, t) * (1 - ss(5, 6, t)) * 1.6) * (W / 1400);
      g.setTransform(1, 0, 0, 1, rnd(-shake, shake), rnd(-shake, shake));
      const P = cover(A.pad, 1.0 + 0.12 * ss(0, 6.5, t), 0.5 + 0.4 * ss(3.3, 6.6, t), 0.6, 1);
      // 远处两架小飞行器横穿天空
      [[2100, 268, -1, 0, 62, 70], [-200, 430, 1, 2, 48, 55]].forEach(([x0, y, dir, fi, sw, v]) => { const [sx, sy, k] = P(x0 + dir * v * t, y + Math.sin(t + x0) * 2); small(A.fleet[fi % A.fleet.length], sx, sy, sw * k, dir, 0.9); });
      // 停机坪的引导光环，一圈圈往外亮；起飞后慢慢灭
      const ring = ss(0, 0.8, t) * (1 - ss(4.0, 5.5, t)), [cx, cy, k] = P(...PAD);
      for (let i = 0; i < 3; i++) { const ph = (t * 0.75 + i / 3) % 1; g.strokeStyle = `rgba(130,235,255,${0.55 * (1 - ph) * ring})`; g.lineWidth = 3 * k; g.beginPath(); g.ellipse(cx, cy, (400 + 170 * ph) * k, (50 + 22 * ph) * k, 0, 0, TAU); g.stroke(); }
      // 喷流打在坪上的光和往两边吹开的雾
      const jet = ss(0.4, 1.2, t) * (1 - ss(3.4, 4.6, t));
      glow(cx, cy, 330 * k, 46 * k, [[0, `rgba(190,245,255,${0.55 * jet})`], [1, 'rgba(120,220,255,0)']]);
      for (const m of mist) { const ph = (m.ph + t * 0.35 * m.s) % 1, a = 0.22 * (1 - ph) * jet * ss(0.8, 1.6, t); glow(cx + m.d * (60 + 420 * ph) * k, cy + m.y * k - 10 * ph * k, (70 + 160 * ph) * k, (22 + 40 * ph) * k, [[0, `rgba(235,248,255,${a})`], [1, 'rgba(235,248,255,0)']]); }
      // 穿梭机：先升起悬停，再平着向前飞（往右、往远处，越来越小），飞出平台
      const x = REST[0] + fwd * 880, y = REST[1] - lift * 62 + hov - fwd * 70, scale = 1 - 0.55 * fwd, sw = 600 * scale;
      const [sx, sy, sk] = P(x, y), [, py] = P(PAD[0], PAD[1]);
      ship(sx, sy, sw * sk, -0.02 * ss(3.2, 4.2, t), { lift: ss(0.5, 1.2, t) * (1 - ss(3.6, 4.8, t)), rear: ss(3.0, 4.2, t) * (0.55 + 0.45 * fwd), padY: py + rnd(-1, 1), alpha: 1 - ss(6.0, 6.5, t) });
      thrust = 0.15 + lift * 0.25 + fwd * 0.6;
      g.setTransform(1, 0, 0, 1, 0, 0);
    }

    // ---- 镜头 2：全貌，穿梭机从右侧港口沿航道飞出来
    if (a2 > 0) {
      // 镜头先对着右侧港口，飞船出来后一路拉远到整座空间站
      const t2 = t - 6.0, e = ss(0.3, 6.5, t2);
      const P = cover(A.station, 1.75 - 0.75 * e, 0.80 - 0.30 * e, 0.56 - 0.06 * e, a2);
      // 离开时身边掠过的星尘：从画面中心往外散，表示镜头在往外走
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (const d of dust) { d.x += (d.x - 0.5) * 0.012 * d.z; d.y += (d.y - 0.5) * 0.012 * d.z; if (Math.abs(d.x - 0.5) > 0.6 || Math.abs(d.y - 0.5) > 0.6) { d.x = rnd(0.35, 0.65); d.y = rnd(0.35, 0.65); }
        const r = Math.hypot(d.x - 0.5, d.y - 0.5), len = W * 0.012 * d.z * (1 + r * 3); g.strokeStyle = `rgba(210,235,255,${0.28 * a2 * d.z * clamp(r * 4)})`; g.lineWidth = (0.6 + d.z) * (W / 1400);
        const ux = (d.x - 0.5) / (r || 1), uy = (d.y - 0.5) / (r || 1); g.beginPath(); g.moveTo(d.x * W, d.y * H); g.lineTo(d.x * W + ux * len, d.y * H + uy * len); g.stroke(); }
      g.restore();
      // 穿梭机：在港口亮起，沿航道往右下飞出来，越飞越近（越来越大），最后飞出画面
      const u = Math.pow(clamp((t2 - 0.8) / 5.6), 1.5), d = 560 * u, [px, py, k] = P(PORT[0] + LANE[0] * d, PORT[1] + LANE[1] * d), sw = (90 + 430 * Math.pow(u, 1.5)) * k;
      const [qx, qy] = P(...PORT); glow(qx, qy, 90 * k, 34 * k, [[0, `rgba(190,245,255,${0.7 * ss(0.3, 0.9, t2) * (1 - ss(1.8, 2.8, t2)) * a2})`], [1, 'rgba(120,220,255,0)']]);
      // 身后拖着的光迹：从港口一路到飞船尾部
      if (u > 0.01) { const tx = px - Math.cos(Math.atan2(LANE[1], LANE[0])) * sw * 0.5, ty = py - Math.sin(Math.atan2(LANE[1], LANE[0])) * sw * 0.5, gr = g.createLinearGradient(qx, qy, tx, ty);
        gr.addColorStop(0, 'rgba(90,200,255,0)'); gr.addColorStop(1, `rgba(170,240,255,${0.55 * a2})`); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = gr; g.lineCap = 'round';
        g.lineWidth = sw * 0.10; g.beginPath(); g.moveTo(qx, qy); g.lineTo(tx, ty); g.stroke(); g.lineWidth = sw * 0.035; g.strokeStyle = `rgba(235,252,255,${0.6 * a2})`; g.beginPath(); g.moveTo((qx + tx) / 2, (qy + ty) / 2); g.lineTo(tx, ty); g.stroke(); g.restore(); }
      ship(px, py, sw, Math.atan2(LANE[1], LANE[0]), { rear: 0.5 + 0.5 * u, alpha: a2 * ss(0.5, 1.0, t2) });
      thrust = Math.max(thrust * (1 - a2), 0.35 + 0.6 * u);
    }

    // 开头淡入、结尾淡出
    const fade = Math.max(1 - ss(0, 0.6, t), ss(T_TAKEOFF - 0.7, T_TAKEOFF, t)); if (fade > 0) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(2,4,10,${fade})`; g.fillRect(0, 0, W, H); }
    return thrust;
  };
}

// 发动机声：锯齿波低频 + 带通噪声，跟着推力变
export function engineSound(ctx, out) {
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 46; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; const og = ctx.createGain(); og.gain.value = 0; o.connect(lp); lp.connect(og); og.connect(out); o.start();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 0.6; const ng = ctx.createGain(); ng.gain.value = 0; n.connect(bp); bp.connect(ng); ng.connect(out); n.start();
  return { set(sp, fade = 1) { const now = ctx.currentTime; sp = clamp(sp); og.gain.setTargetAtTime((0.04 + sp * 0.12) * fade, now, 0.1); o.frequency.setTargetAtTime(44 + sp * 64, now, 0.2); lp.frequency.setTargetAtTime(160 + sp * 560, now, 0.2); ng.gain.setTargetAtTime(sp * 0.07 * fade, now, 0.1); bp.frequency.setTargetAtTime(400 + sp * 700, now, 0.2); },
    stop() { og.gain.setTargetAtTime(0, ctx.currentTime, 0.15); ng.gain.setTargetAtTime(0, ctx.currentTime, 0.15); } };
}
