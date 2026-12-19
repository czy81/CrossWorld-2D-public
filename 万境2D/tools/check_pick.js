// 自查选图页 pick.html：120 张图都能显示；点一张就选中并存下，再点取消；出两张总览图。要先开着万境2D（4400）。node tools/check_pick.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
(async () => {
  const out = {}, br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  for (const [c, name] of [['K', '首尔'], ['C', '北京']]) {
    const p = await br.newPage(); await p.setViewport({ width: 1500, height: 900 }); await p.goto(H + '/pick.html#' + c, { waitUntil: 'load' }); await wait(800);
    await p.evaluate(() => document.querySelectorAll('img[loading]').forEach(i => { i.loading = 'eager'; })); await wait(6000);
    out[name] = await p.evaluate(() => ({ cards: document.querySelectorAll('.c').length, shown: [...document.querySelectorAll('.c img')].filter(i => i.naturalWidth > 1000).length, missing: document.querySelectorAll('.miss').length }));
    await p.screenshot({ path: path.join(root, 'shots', '行业馆选图_' + name + '_总览.jpg'), type: 'jpeg', quality: 80, fullPage: true });
    if (c === 'K') { const k01 = (await (await fetch(H + '/api/hallpick')).json()).picks.K01;      // 记下 K01 原来选的，测完还原
      await p.click('.c[data-k="K01"][data-v="B"]'); await wait(700); out.picked = (await (await fetch(H + '/api/hallpick')).json()).picks.K01; out.shownPicked = await p.$eval('#cnt', e => e.textContent);
      await p.click('.c[data-k="K01"][data-v="B"]'); await wait(700); out.unpicked = (await (await fetch(H + '/api/hallpick')).json()).picks.K01 === undefined;
      if (k01) await fetch(H + '/api/hallpick', { method: 'POST', body: JSON.stringify({ k: 'K01', v: k01 }) }); }
    await p.close();
  }
  const m = await br.newPage(); await m.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await m.goto(H + '/pick.html', { waitUntil: 'load' }); await wait(2500);
  out.phoneOneColumn = await m.evaluate(() => { const a = document.querySelectorAll('.c'); return a[0].getBoundingClientRect().left === a[1].getBoundingClientRect().left; });
  console.log(JSON.stringify(out, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
