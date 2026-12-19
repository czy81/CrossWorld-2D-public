// 出几张游戏里的门牌截图（北京主馆有 10 家名字，另几个是空馆）。node tools/shot_pins.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const g = await br.newPage(); await g.setViewport({ width: 1600, height: 900 }); await g.goto('http://localhost:4400/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
  const out = {};
  for (const [city, ti, name] of [['北京', 0, '北京_文化艺术与工艺美术'], ['北京', 6, '北京_汽车出行'], ['首尔', 3, '首尔_美妆个护'], ['首尔', 20, '首尔_游戏动漫']]) {
    await g.evaluate(async c => { const G = window.__game; G.setCity(c); await G.goScene('atrium'); }, city); await wait(600);
    await g.evaluate(t => window.__game.toHall(t, 0), ti); await g.waitForFunction(t => window.__game.S.trade === t && window.__game.me && !window.__game.S.busy, { timeout: 30000 }, ti); await wait(1200);
    out[name] = await g.evaluate(() => { const L = [...document.querySelectorAll('#labels .lab.door')].map(e => e.getBoundingClientRect()); let ov = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 4 && h > 4) ov++; } return { doors: L.length, overlapPairs: ov }; });
    await g.screenshot({ path: path.join(root, 'shots', '行业馆', '门牌_' + name + '.jpg'), type: 'jpeg', quality: 85 }); }
  console.log(JSON.stringify(out)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
