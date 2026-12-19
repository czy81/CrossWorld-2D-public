// 核对门牌位置：把量好的门牌点画回每张馆内图上，4 张拼一幅，输出 shots/行业馆_门牌核对/。node tools/pincheck.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '行业馆_门牌核对'); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.setViewport({ width: 1700, height: 1000 }); await p.goto('http://localhost:4400/pick.html');
  const keys = []; for (const c of ['K', 'C']) for (let i = 1; i <= 20; i++) keys.push(c + String(i).padStart(2, '0'));
  for (let n = 0; n < keys.length; n += 4) { const ks = keys.slice(n, n + 4);
    await p.evaluate(async (ks) => { const { scenes } = await import('/js/data.js?' + Date.now()); document.body.innerHTML = '<div id="g" style="display:grid;grid-template-columns:repeat(2,800px);background:#000"></div>'; document.body.style.margin = 0;
      for (const k of ks) { const d = scenes['h_' + k], im = new Image(); im.src = '/assets/bg/h_' + k + '_2k.jpg'; await im.decode(); const cv = document.createElement('canvas'); cv.width = 800; cv.height = 456; const g = cv.getContext('2d'), s = 0.4; g.drawImage(im, 0, 0, 800, 456);
        [...d.pins.left, ...d.pins.right].forEach(([x, y], i) => { g.fillStyle = '#ff0'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x * s, y * s, 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#000'; g.font = 'bold 9px sans-serif'; g.fillText(i % 5 + 1, x * s - 3, y * s + 3); });
        g.fillStyle = '#000'; g.fillRect(0, 0, 44, 18); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText(k, 5, 14); document.querySelector('#g').appendChild(cv); } }, ks);
    await (await p.$('#g')).screenshot({ path: path.join(dir, ks[0] + '-' + ks[ks.length - 1] + '.jpg'), type: 'jpeg', quality: 85 }); }
  await br.close(); console.log('ok');
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
