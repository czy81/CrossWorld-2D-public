// 把 40 张选定的行业馆主页拼成一张总览，画上量出来的大屏框（红）、名牌位置（黄点）和可走范围（绿线），用来肉眼核对。node tools/hallsheet.js [K|C]
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), which = process.argv[2] || 'K';
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), p = await br.newPage(); await p.setViewport({ width: 2000, height: 1200 }); await p.goto('http://localhost:4400/pick.html');
  await p.evaluate(async (which) => { const { scenes } = await import('/js/data.js'); document.body.innerHTML = '<div id="g" style="display:grid;grid-template-columns:repeat(4,500px);gap:0;background:#000"></div>';
    for (let i = 1; i <= 20; i++) { const k = which + String(i).padStart(2, '0'), d = scenes['h_' + k]; const im = new Image(); im.src = '/' + d.bg.hi; await im.decode(); const cv = document.createElement('canvas'); cv.width = 500; cv.height = 285; const g = cv.getContext('2d'), s = 0.25; g.drawImage(im, 0, 0, 500, 285);
      const a = d.adScreen; g.strokeStyle = '#f00'; g.lineWidth = 2; g.strokeRect(a.x * s, a.y * s, a.w * s, a.h * s);
      g.strokeStyle = '#0f0'; g.beginPath(); d.walk.forEach(([x, y], j) => j ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); g.stroke();
      g.fillStyle = '#ff0'; for (const [x, y] of [...d.pins.left, ...d.pins.right]) { g.beginPath(); g.arc(x * s, y * s, 4, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(k + ' ' + d.name, 6, 16); document.querySelector('#g').appendChild(cv); } }, which);
  await (await p.$('#g')).screenshot({ path: path.join(root, 'shots', '行业馆_坐标核对_' + which + '.jpg'), type: 'jpeg', quality: 85 }); await br.close();
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
