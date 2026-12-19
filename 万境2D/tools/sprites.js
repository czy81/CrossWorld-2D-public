// 把图像模型出的行走图（绿底，一行排开几个姿势）整理成游戏用的帧图：
// 去绿底 → 一个个姿势切开 → 统一身高 → 头对齐在格子中线、脚踩在格子底边 → 拼成一行。
// 用法：node tools/sprites.js c01
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..');
const id = process.argv[2] || 'c01';
const K = id.slice(1);
const JOBS = {
  c01: { H: 640, sheets: { side: ['wj2d_W2-S.png', 4], front: ['wj2d_W2-F.png', 4], back: ['wj2d_W2-B.png', 4], idle: ['wj2d_W1-T.png', 3] } },
  [id]: { H: 640, sheets: { side: [`wjk_K${K}-S.png`, 4], front: [`wjk_K${K}-F.png`, 4], back: [`wjk_K${K}-B.png`, 4], idle: [`wjk_K${K}-T.png`, 3] } },
};
if (id === 'ship') JOBS.ship = { H: 420, sheets: { ship: ['wjv_SHIP.png', 1] } };
if (id === 'fleet2') JOBS.fleet2 = { H: 300, sheets: { fleet2: ['wjy_FLEET.png', 4] } };
if (id === 'fleet') JOBS.fleet = { H: 300, sheets: { fleet: ['wjv_FLEET.png', 4] } };
if (id === 'c01') JOBS.c01 = { H: 640, sheets: { side: ['wj2d_W2-S.png', 4], front: ['wj2d_W2-F.png', 4], back: ['wj2d_W2-B.png', 4], idle: ['wj2d_W1-T.png', 3] } };
(async () => {
  const job = JOBS[id];
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage();
  await pg.goto('file:///' + path.join(root, 'tools', '_t.html').split(path.sep).join('/'));
  const meta = { id, height: job.H, fps: 6, sheets: {} };
  for (const [name, [file, n]] of Object.entries(job.sheets)) {
    const data = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets', 'raw', file)).toString('base64');
    const res = await pg.evaluate(async (src, n, H, CENTER) => {
      const img = new Image(); img.src = src; await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
      const im = g.getImageData(0, 0, w, h), px = im.data;
      let transparent = 0; for (let i = 3; i < px.length; i += 4000) if (px[i] < 10) transparent++;
      const hasAlpha = transparent > px.length / 4000 * 0.2;
      for (let i = 0; i < px.length; i += 4) {
        const r = px[i], gg = px[i + 1], bl = px[i + 2];
        if (hasAlpha) { px[i + 3] = px[i + 3] > 215 ? 255 : 0; continue; }       // 模型自己抠过的图：半透明的毛边一律不要
        const m = Math.max(r, bl), green = gg - m;                                // 比红和蓝都绿多少
        if (green > 60) px[i + 3] = 0;
        else if (green > 18) { px[i + 3] = Math.round(255 * (1 - (green - 18) / 42)); px[i + 1] = m; }   // 边缘：半透明，并把绿光压掉
        else if (green > 0 && gg > 90) px[i + 1] = Math.round(m + green * 0.3);
      }
      // 小碎点清掉：周围 8 个点里不透明的不到 3 个就去掉
      const a = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) a[i] = px[i * 4 + 3] > 40 ? 1 : 0;
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; if (!a[p]) continue; let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += a[p + dy * w + dx]; if (c < 4) px[p * 4 + 3] = 0; }
      g.putImageData(im, 0, 0);
      // 找连通块：每个姿势是一大块；零碎的小块（流苏、发丝）并到最近的大块里
      const lab = new Int32Array(w * h), st = new Int32Array(w * h), comps = [];
      for (let p0 = 0; p0 < w * h; p0++) {
        if (lab[p0] || px[p0 * 4 + 3] <= 20) continue;
        const id = comps.length + 1, c = { id, area: 0, x0: w, x1: 0, y0: h, y1: 0 }; let sp = 0; st[sp++] = p0; lab[p0] = id;
        while (sp) { const p = st[--sp], x = p % w, y = (p - x) / w; c.area++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
          if (x > 0 && !lab[p - 1] && px[(p - 1) * 4 + 3] > 20) { lab[p - 1] = id; st[sp++] = p - 1; }
          if (x < w - 1 && !lab[p + 1] && px[(p + 1) * 4 + 3] > 20) { lab[p + 1] = id; st[sp++] = p + 1; }
          if (y > 0 && !lab[p - w] && px[(p - w) * 4 + 3] > 20) { lab[p - w] = id; st[sp++] = p - w; }
          if (y < h - 1 && !lab[p + w] && px[(p + w) * 4 + 3] > 20) { lab[p + w] = id; st[sp++] = p + w; } }
        comps.push(c);
      }
      const bigs = comps.slice().sort((a, b) => b.area - a.area).slice(0, n).sort((a, b) => (a.x0 + a.x1) - (b.x0 + b.x1));
      if (bigs.length !== n || bigs[n - 1].area < bigs[0].area * 0.35) return { err: 'found ' + comps.filter(c => c.area > bigs[0].area * 0.35).length + ' poses, want ' + n };
      const owner = new Int32Array(comps.length + 1); bigs.forEach((b, i) => owner[b.id] = i + 1);
      for (const c of comps) { if (owner[c.id]) continue; if (c.area < 6) continue; let bi = 0, bd = 1e9; bigs.forEach((b, i) => { const cx = (c.x0 + c.x1) / 2, d = cx < b.x0 ? b.x0 - cx : cx > b.x1 ? cx - b.x1 : 0; if (d < bd) { bd = d; bi = i; } }); if (bd < 40) { owner[c.id] = bi + 1; const b = bigs[bi]; b.x0 = Math.min(b.x0, c.x0); b.x1 = Math.max(b.x1, c.x1); b.y0 = Math.min(b.y0, c.y0); b.y1 = Math.max(b.y1, c.y1); } }
      const boxes = bigs.map((b, i) => {
        const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, c2 = document.createElement('canvas'); c2.width = bw; c2.height = bh; const g2 = c2.getContext('2d'), d2 = g2.createImageData(bw, bh);
        let sx = 0, sn = 0; const yh = b.y0 + bh * 0.14;
        for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const p = y * w + x; if (owner[lab[p]] !== i + 1) continue; const o = ((y - b.y0) * bw + (x - b.x0)) * 4; d2.data[o] = px[p * 4]; d2.data[o + 1] = px[p * 4 + 1]; d2.data[o + 2] = px[p * 4 + 2]; d2.data[o + 3] = px[p * 4 + 3]; if (y < yh && px[p * 4 + 3] > 128) { sx += x; sn++; } }
        g2.putImageData(d2, 0, 0);
        return { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, hx: CENTER ? (b.x0 + b.x1) / 2 : sx / sn, cv: c2 }; });
      const maxH = Math.max(...boxes.map(b => b.y1 - b.y0 + 1)), k = H / maxH;
      const half = Math.max(...boxes.map(b => Math.max(b.hx - b.x0, b.x1 - b.hx))) * k;
      const cw = Math.ceil(half * 2 + 8), ch = H + 4;
      const out = document.createElement('canvas'); out.width = cw * n; out.height = ch; const og = out.getContext('2d'); og.imageSmoothingQuality = 'high';
      boxes.forEach((b, i) => { const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1; og.drawImage(b.cv, 0, 0, bw, bh, i * cw + cw / 2 - (b.hx - b.x0) * k, ch - 2 - bh * k, bw * k, bh * k); });
      return { png: out.toDataURL('image/png'), cw, ch, n, hasAlpha, heights: boxes.map(b => b.y1 - b.y0 + 1) };
    }, data, n, job.H, id === 'ship' || id.startsWith('fleet'));
    if (res.err) { console.log(name, 'FAILED', res.err); continue; }
    fs.mkdirSync(path.join(root, 'assets', 'chars'), { recursive: true });
    fs.writeFileSync(path.join(root, 'assets', 'chars', `${id}_${name}.png`), Buffer.from(res.png.split(',')[1], 'base64'));
    meta.sheets[name] = { file: `assets/chars/${id}_${name}.png`, cw: res.cw, ch: res.ch, n: res.n };
    console.log(name, res.cw + 'x' + res.ch, 'x' + res.n, 'alpha:' + res.hasAlpha, 'heights', res.heights.join(','));
  }
  fs.writeFileSync(path.join(root, 'assets', 'chars', id + '.json'), JSON.stringify(meta, null, 1));
  await b.close();
})();
