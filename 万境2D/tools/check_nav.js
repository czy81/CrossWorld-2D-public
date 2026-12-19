// 自查：上一馆 / 下一馆在左上角馆名旁边，点 1 下换馆；馆里尽头不再有；电脑和手机横屏都不挡别的按钮。node tools/check_nav.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [tag, w, h] of [['电脑', 1440, 810], ['手机横屏', 812, 375]]) { const g = await br.newPage(); g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: w, height: h }); await g.goto('http://localhost:' + (process.env.WJ_PORT || 4400) + '/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    await g.evaluate(async () => { const G = window.__game; G.setCity('北京'); await G.goScene('atrium'); }); await wait(1500);
    const state = () => g.evaluate(() => { const nav = [...document.querySelectorAll('#hallNav button')], wr = document.querySelector('#where').getBoundingClientRect(), hit = [...document.querySelectorAll('header *, #btnHalls, .search')].filter(e => e.offsetParent && !e.closest('#where') && e.children.length === 0).some(e => { const q = e.getBoundingClientRect(); return Math.min(q.right, wr.right) - Math.max(q.left, wr.left) > 2 && Math.min(q.bottom, wr.bottom) - Math.max(q.top, wr.top) > 2; });
      return { where: document.querySelector('#whereName').textContent, nav: nav.map(b => b.textContent), inScreen: wr.left >= 0 && wr.right <= innerWidth, coversOther: hit, oldInHall: document.querySelectorAll('#labels .lab.next').length }; });
    const r = out[tag] = { hall1: await state() }; await g.click('#hallNav button'); await g.waitForFunction('window.__game.S.hall === 1 && window.__game.me && !window.__game.S.busy', { timeout: 20000 }); await wait(1500); r.hall2 = await state();
    await g.screenshot({ path: path.join(root, 'shots', '上下馆_左上角_' + tag + '.jpg'), type: 'jpeg', quality: 85 });
    await g.evaluate(async () => { await window.__game.goScene('plaza'); }); await wait(1200); r.plazaNav = await g.$$eval('#hallNav button', b => b.length); await g.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
