// 自查：进展位 → 点产品 → 全息展台 → 四块屏逐个点开全屏，各截一张图。node tools/check_stage.js [宽 高] [展位] [产品]
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), W = +process.argv[2] || 1440, H = +process.argv[3] || 810, B = process.argv[4] || 'porcelain', P = process.argv[5] || '';
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const g = await b.newPage(); const errs = []; g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: W, height: H });
  await g.goto('http://localhost:4400/?skip&scene=atrium', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 20000 });
  await g.evaluate(async (B, P) => { await window.__game.enterBooth(B, P || window.__game.list.find(x => x.id === B).products[1].id); }, B, P); await new Promise(r => setTimeout(r, 2500));
  const tag = `${W}x${H}`; const shot = n => g.screenshot({ path: path.join(root, 'shots', `_st_${tag}_${n}.jpg`), type: 'jpeg', quality: 78 });
  await shot('stage'); const out = {};
  for (const f of ['img', 'video', 'info', 'contact']) { await g.click(`.s3p[data-f="${f}"] h4`); await new Promise(r => setTimeout(r, 500));
    out[f] = await g.evaluate(() => { const e = document.querySelector('#full'); return !e.hidden && e.querySelector('.fh .on').textContent; }); await shot('full_' + f); await g.click('#full .fx'); await new Promise(r => setTimeout(r, 200)); }
  out.hasVideoEl = await g.evaluate(() => !!document.querySelector('.s3v video, .s3v iframe'));
  await g.click('.s3a.r'); await new Promise(r => setTimeout(r, 400)); out.next = await g.$eval('.s3n', e => e.firstChild.textContent);
  await g.click('.s3x'); out.closed = await g.$eval('#stage3', e => e.hidden);
  console.log(JSON.stringify({ out, errs })); await b.close(); process.exit(0);
})();
