// 其余 30 国行业馆：量每张图尽头空白大屏的位置（2000 × 1141 坐标），写到 js/hallmeta30.js。量法和 tools/hallmeta.js 一样。
// 用法：node tools/hallmeta30.js [端口，默认 4400]。量的是 assets/bg/h_XXnn_2k.jpg（XX = 国家代码），新图放进去重跑一遍就行。
// 量不出来、或屏幕偏离中线的会列在 bad 里：要么手工框（写进 FIX），要么重出这张图。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), PORT = process.argv[2] || 4400;
const FIX = { JP07: [885, 488, 234, 111], JP15: [868, 465, 266, 169], CA13: [946, 519, 110, 227], CA17: [882, 552, 234, 140] };      // 手工框的（2026-12-01 自动量被屏幕周围的灯和门框带偏）
(async () => {
  const keys = fs.readdirSync(path.join(root, 'assets', 'bg')).map(f => (f.match(/^h_([A-Z]{2}\d\d)_2k\.jpg$/) || [])[1]).filter(k => k && !/^[CK]\d/.test(k)).sort();
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.goto(`http://localhost:${PORT}/index.html?lang=zh`);
  const out = {}, bad = [];
  for (const k of keys) {
    const meas = (thr, sat) => p.evaluate(async (src, thr, sat) => { const im = new Image(); im.src = src; await im.decode(); const W = 500, H = 285, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data;
      const white = (x, y) => { const i = (y * W + x) * 4; const a = d[i], b = d[i + 1], c = d[i + 2]; return a > thr && b > thr && c > thr && Math.max(a, b, c) - Math.min(a, b, c) < sat; };
      let best = null; for (let y = 60; y < 200; y += 2) for (let x = 180; x < 320; x += 2) { if (!white(x, y)) continue; let x0 = x, x1 = x, y0 = y, y1 = y; while (x0 > 0 && white(x0 - 1, y)) x0--; while (x1 < W - 1 && white(x1 + 1, y)) x1++; const mx = (x0 + x1) >> 1; while (y0 > 0 && white(mx, y0 - 1)) y0--; while (y1 < H - 1 && white(mx, y1 + 1)) y1++; const a = (x1 - x0) * (y1 - y0); if (!best || a > best.a) best = { a, x0, x1, y0, y1 }; }
      if (!best) return null;
      const my = (best.y0 + best.y1) >> 1; let x0 = (best.x0 + best.x1) >> 1, x1 = x0; while (x0 > 0 && white(x0 - 1, my)) x0--; while (x1 < W - 1 && white(x1 + 1, my)) x1++;
      return [x0 * 4, best.y0 * 4.0035, (x1 - x0 + 1) * 4, (best.y1 - best.y0 + 1) * 4.0035].map(Math.round); }, `/assets/bg/h_${k}_2k.jpg`, thr, sat);
    const ok = r => r && r[2] >= 120 && r[3] >= 80 && r[2] <= 600 && Math.abs(r[0] + r[2] / 2 - 1000) <= 120;
    let r = await meas(232, 99); if (!ok(r)) { const r2 = await meas(200, 30); if (ok(r2)) r = r2; }      // 第二遍：偏蓝、带渐变的屏（亮、颜色淡）
    if (!FIX[k] && !ok(r)) bad.push(k + ' ' + JSON.stringify(r));
    out[k] = { scr: FIX[k] || r };
  }
  fs.writeFileSync(path.join(root, 'js', 'hallmeta30.js'), '// tools/hallmeta30.js 量出来的：其余 30 国行业馆里空白大屏的位置 [x, y, 宽, 高]（2000 × 1141 坐标）。\nexport const HALLMETA30 = ' + JSON.stringify(out).replace(/},/g, '},\n  ') + ';\n');
  console.log(Object.keys(out).length, 'bad:', bad); await br.close();
})();
