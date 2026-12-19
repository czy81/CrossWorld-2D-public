// 产品图去背景：白底（或很浅的纯色底）的产品图，把底色去掉，得到干净的产品主体，立在展位里像实物。
// 做法：从图片四条边往里“灌水”，颜色和相邻像素几乎一样、又和底色接近的才算背景 —— 这样白瓷器、白棉纸只要有轮廓线就不会被吃掉。
// 底不是浅色纯色（实拍场景图、深色底）就不去，改成带框的图牌摆。
const cache = new Map();

export function cutout(url, { max = 1024 } = {}) {
  if (!cache.has(url)) cache.set(url, run(url, max));
  return cache.get(url);
}

function load(url) {
  return new Promise((ok, bad) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => bad(new Error('图片打不开')); im.src = url; });
}

async function run(url, max) {
  const img = await load(url);
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  const data = g.getImageData(0, 0, w, h); const px = data.data;

  // 四条边的颜色：平均、离散程度
  const border = [];
  for (let x = 0; x < w; x += 2) { border.push((x) * 4, ((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y += 2) { border.push((y * w) * 4, (y * w + w - 1) * 4); }
  let r = 0, gg = 0, b = 0;
  for (const i of border) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; }
  r /= border.length; gg /= border.length; b /= border.length;
  const dBg = i => Math.max(Math.abs(px[i] - r), Math.abs(px[i + 1] - gg), Math.abs(px[i + 2] - b));
  const bd = border.map(dBg).sort((a, c) => a - c);
  const p95 = bd[Math.floor(bd.length * 0.95)];
  const lum = 0.299 * r + 0.587 * gg + 0.114 * b;
  if (lum < 200 || p95 > 22) return { mode: 'plaque', canvas: cv, aspect: w / h, w, h };

  // 灌水
  const tolBg = Math.min(40, Math.max(14, p95 * 2 + 10));
  const bg = new Uint8Array(w * h);
  const q = new Int32Array(w * h); let qh = 0, qt = 0;
  const seed = p => { if (!bg[p] && dBg(p * 4) <= tolBg) { bg[p] = 1; q[qt++] = p; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  const near = (a, c) => Math.max(Math.abs(px[a] - px[c]), Math.abs(px[a + 1] - px[c + 1]), Math.abs(px[a + 2] - px[c + 2])) <= 7;
  while (qh < qt) {
    const p = q[qh++], x = p % w, y = (p - x) / w;
    const tryN = n => { if (!bg[n] && near(p * 4, n * 4) && dBg(n * 4) <= tolBg) { bg[n] = 1; q[qt++] = n; } };
    if (x > 0) tryN(p - 1); if (x < w - 1) tryN(p + 1); if (y > 0) tryN(p - w); if (y < h - 1) tryN(p + w);
  }
  // 被产品围住的底（壶把、提梁圈里那块）：和底色几乎一模一样、面积又够大的封闭区域，也算背景。
  // 门槛定得很严（差 3 以内），白瓷器的釉面有明暗，不会被当成底吃掉。
  const tolHole = Math.max(3, Math.min(8, p95 + 2)), minHole = Math.max(150, w * h * 0.0015);
  const seen = new Uint8Array(w * h); const comp = new Int32Array(w * h);
  for (let s0 = 0; s0 < w * h; s0++) {
    if (bg[s0] || seen[s0] || dBg(s0 * 4) > tolHole) continue;
    let n = 0; comp[n++] = s0; seen[s0] = 1;
    for (let k = 0; k < n; k++) {
      const p = comp[k], x = p % w, y = (p - x) / w;
      const add = c => { if (!seen[c] && !bg[c] && dBg(c * 4) <= tolHole) { seen[c] = 1; comp[n++] = c; } };
      if (x > 0) add(p - 1); if (x < w - 1) add(p + 1); if (y > 0) add(p - w); if (y < h - 1) add(p + w);
    }
    if (n >= minHole) for (let k = 0; k < n; k++) bg[comp[k]] = 1;
  }
  // 透明度：背景 0；挨着背景的一圈按和底色的差别给半透明，边缘不起锯齿
  let x0 = w, y0 = h, x1 = -1, y1 = -1, fg = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, i = p * 4;
    if (bg[p]) { px[i + 3] = 0; continue; }
    fg++;
    const edge = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
    if (edge) px[i + 3] = Math.round(255 * Math.min(1, Math.max(0.35, dBg(i) / 36)));
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (fg < w * h * 0.04 || x1 < 0) return { mode: 'plaque', canvas: cv, aspect: w / h, w, h };   // 几乎全被当成背景：去底失败，改图牌
  g.putImageData(data, 0, 0);
  const m = 2; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d', { willReadFrequently: true }).drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { mode: 'cutout', canvas: out, aspect: out.width / out.height, w: out.width, h: out.height, bg: [r, gg, b].map(Math.round) };
}
