// 给展位骨架图加网格，用来量门头、屏幕和陈列位。骨架左右对称，只出左半（x 0~900，y 150~750），放大 2 倍；坐标按 1792 × 1024。
// 输出到 shots/骨架_网格/。node tools/skgrid.js L1 L2 ...
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '骨架_网格'); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.setViewport({ width: 1900, height: 1300 }); await p.goto('http://localhost:4400/pick.html');
  for (const k of process.argv.slice(2)) {
    await p.evaluate(async k => { const im = new Image(); im.src = '/assets/skeletons/' + k + '.jpg'; await im.decode(); const S = 2, x0 = 0, y0 = 150, W = 900, H = 600, f = im.width / 1792; document.body.innerHTML = '<canvas id="cv" style="display:block"></canvas>'; document.body.style.margin = 0; const cv = document.querySelector('#cv'); cv.width = W * S; cv.height = H * S; const g = cv.getContext('2d'); g.drawImage(im, x0 * f, y0 * f, W * f, H * f, 0, 0, W * S, H * S); g.font = 'bold 15px sans-serif';
      for (let x = x0; x <= x0 + W; x += 25) { const big = x % 100 === 0, mid = x % 50 === 0; g.strokeStyle = big ? 'rgba(255,0,200,.8)' : mid ? 'rgba(255,0,200,.4)' : 'rgba(255,0,200,.15)'; g.beginPath(); g.moveTo((x - x0) * S, 0); g.lineTo((x - x0) * S, H * S); g.stroke(); if (big) for (const yy of [2, H * S / 2, H * S - 20]) { g.fillStyle = '#000'; g.fillRect((x - x0) * S + 2, yy, 40, 18); g.fillStyle = '#f0f'; g.fillText(x, (x - x0) * S + 4, yy + 14); } }
      for (let y = y0; y <= y0 + H; y += 25) { const big = y % 100 === 0, mid = y % 50 === 0; g.strokeStyle = big ? 'rgba(0,255,0,.8)' : mid ? 'rgba(0,255,0,.4)' : 'rgba(0,255,0,.15)'; g.beginPath(); g.moveTo(0, (y - y0) * S); g.lineTo(W * S, (y - y0) * S); g.stroke(); if (mid) for (const xx of [2, W * S / 2, W * S - 40]) { g.fillStyle = '#000'; g.fillRect(xx, (y - y0) * S + 2, 36, 18); g.fillStyle = '#0f0'; g.fillText(y, xx + 2, (y - y0) * S + 16); } } }, k);
    await (await p.$('#cv')).screenshot({ path: path.join(dir, k + '.jpg'), type: 'jpeg', quality: 82 }); }
  await br.close(); console.log('ok');
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
