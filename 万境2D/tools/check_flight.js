// 自查用：无界面浏览器打开游戏，播放飞行过场，在几个时间点截图。node tools/check_flight.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setViewport({ width: 1440, height: 810 });
  await pg.goto('http://localhost:4400/?skip', { waitUntil: 'networkidle0' });
  await pg.waitForFunction('window.__game && window.__game.me', { timeout: 20000 });
  const t0 = Date.now(); await pg.evaluate(() => { window.__game.fly(); });
  for (const at of [9.6, 10.4, 11.2, 12.0, 12.9, 13.5]) { const w = at * 1000 - (Date.now() - t0); if (w > 0) await new Promise(r => setTimeout(r, w)); await pg.screenshot({ path: path.join(__dirname, `_fl_${String(at).replace('.', '_')}.jpg`), type: 'jpeg', quality: 70 }); }
  await pg.waitForFunction('document.querySelector("#cut").hidden', { timeout: 15000 });
  console.log('total ms', Date.now() - t0, 'scene', await pg.evaluate(() => window.__game.S.scene), 'errors', JSON.stringify(errs));
  await b.close();
})();
