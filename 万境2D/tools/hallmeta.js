// 量出 40 张选定的行业馆主页里那块空白大屏的位置（2000 × 1141 坐标），写到 js/hallmeta.js。要先开着万境2D（4400）。node tools/hallmeta.js
// 做法：从画面正中附近找最大的一块近白色矩形。量不出来的会打印出来，要手工补。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), picks = JSON.parse(fs.readFileSync(path.join(root, 'data', 'hallpick.json'), 'utf8'));
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.goto('http://localhost:4400/pick.html');
  const out = {}, bad = [], FIX = { C08: [921, 536, 178, 150], C15: [872, 444, 276, 116], K14: [904, 476, 132, 72] };       // C08、C15 尽头画成了敞开的门洞，没有白屏，手工框的；K14 的屏很小、自动量不稳
  for (const k of Object.keys(picks).sort()) {
    const r = await p.evaluate(async (src) => { const im = new Image(); im.src = src; await im.decode(); const W = 500, H = 285, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data;
      const white = (x, y) => { const i = (y * W + x) * 4; return d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232; };
      // 在中间一带找白点最多的种子，再向四边扩
      let best = null; for (let y = 60; y < 200; y += 2) for (let x = 180; x < 320; x += 2) { if (!white(x, y)) continue; let x0 = x, x1 = x, y0 = y, y1 = y; while (x0 > 0 && white(x0 - 1, y)) x0--; while (x1 < W - 1 && white(x1 + 1, y)) x1++; const mx = (x0 + x1) >> 1; while (y0 > 0 && white(mx, y0 - 1)) y0--; while (y1 < H - 1 && white(mx, y1 + 1)) y1++; const a = (x1 - x0) * (y1 - y0); if (!best || a > best.a) best = { a, x0, x1, y0, y1 }; }
      if (!best) return null;
      // 用矩形中线再量一遍宽度
      const my = (best.y0 + best.y1) >> 1; let x0 = (best.x0 + best.x1) >> 1, x1 = x0; while (x0 > 0 && white(x0 - 1, my)) x0--; while (x1 < W - 1 && white(x1 + 1, my)) x1++;
      return [x0 * 4, best.y0 * 4.0035, (x1 - x0 + 1) * 4, (best.y1 - best.y0 + 1) * 4.0035].map(Math.round); }, '/assets/halls/' + k + picks[k] + '.jpg');
    if (!r || r[2] < 120 || r[3] < 80 || Math.abs(r[0] + r[2] / 2 - 1000) > 120) bad.push(k + ' ' + JSON.stringify(r));
    out[k] = { scr: FIX[k] || r };
  }
  fs.writeFileSync(path.join(root, 'js', 'hallmeta.js'), '// tools/hallmeta.js 量出来的：每张行业馆主页里空白大屏的位置 [x, y, 宽, 高]（2000 × 1141 坐标）。\nexport const HALLMETA = ' + JSON.stringify(out).replace(/},/g, '},\n  ') + ';\n');
  console.log(Object.keys(out).length, 'bad:', bad); await br.close();
})();
