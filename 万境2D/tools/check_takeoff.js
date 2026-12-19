// 自查用：无界面浏览器按时间点截视频 B 的画面。node tools/check_takeoff.js 0.8 2.5 4.5 ...
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const times = process.argv.slice(2).map(Number);
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await pg.setViewport({ width: 1280, height: 720 });
  for (const t of times) {
    await pg.goto(`http://localhost:4400/tools/takeoff_b.html?t=${t}`, { waitUntil: 'load' });
    await pg.waitForFunction('window.__ready', { timeout: 30000 });
    const out = path.join(__dirname, `_tk_${String(t).replace('.', '_')}.jpg`);
    await (await pg.$('#cv')).screenshot({ path: out, type: 'jpeg', quality: 80 });
    console.log('shot', t, out);
  }
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
