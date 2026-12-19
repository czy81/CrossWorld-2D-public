// 给 40 张行业馆主页加网格，用来逐张量门牌位置。每张出两幅：左半（x 0~1000）和右半（x 1000~2000），都只取 y 150~800 这一带（门面的门头都在这里）。
// 网格是场景坐标（2000 × 1141），每 50 一条细线、每 100 一条粗线带数字。输出到 shots/行业馆_网格/。node tools/hallgrid.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '行业馆_网格'); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.setViewport({ width: 1600, height: 1100 }); await p.goto('http://localhost:4400/pick.html');
  for (const c of ['K', 'C']) for (let i = 1; i <= 20; i++) { const k = c + String(i).padStart(2, '0');
    for (const [side, x0] of [['L', 0], ['R', 1000]]) {
      await p.evaluate(async (k, x0) => { const im = new Image(); im.src = '/assets/bg/h_' + k + '_2k.jpg'; await im.decode(); const S = 1.5, y0 = 150, W = 1000, H = 650, f = im.width / 2000; document.body.innerHTML = '<canvas id="cv" style="display:block"></canvas>'; document.body.style.margin = 0; const cv = document.querySelector('#cv'); cv.width = W * S; cv.height = H * S; const g = cv.getContext('2d'); g.drawImage(im, x0 * f, y0 * f, W * f, H * f, 0, 0, W * S, H * S);
        g.font = 'bold 15px sans-serif'; for (let x = x0; x <= x0 + W; x += 50) { const big = x % 100 === 0; g.strokeStyle = big ? 'rgba(255,255,0,.75)' : 'rgba(255,255,0,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo((x - x0) * S, 0); g.lineTo((x - x0) * S, H * S); g.stroke(); if (big) { g.fillStyle = '#000'; g.fillRect((x - x0) * S + 2, 2, 40, 18); g.fillStyle = '#ff0'; g.fillText(x, (x - x0) * S + 4, 16); } }
        for (let y = y0; y <= y0 + H; y += 50) { const big = y % 100 === 0; g.strokeStyle = big ? 'rgba(0,255,255,.75)' : 'rgba(0,255,255,.28)'; g.beginPath(); g.moveTo(0, (y - y0) * S); g.lineTo(W * S, (y - y0) * S); g.stroke(); if (big) { g.fillStyle = '#000'; g.fillRect(2, (y - y0) * S + 2, 36, 18); g.fillStyle = '#0ff'; g.fillText(y, 4, (y - y0) * S + 16); } } }, k, x0);
      await (await p.$('#cv')).screenshot({ path: path.join(dir, k + '_' + side + '.jpg'), type: 'jpeg', quality: 80 }); } }
  await br.close(); console.log('ok');
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
