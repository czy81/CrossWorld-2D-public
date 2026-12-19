// 自查：手机上的天穹港。①横着拿：先看到画面顶部（地球和名字都在）、人物在左边近处、点地球走两三步后开选区、选区是全球首都。
// ②竖着拿：画面自己转成横的（m.html 的 fit() 把 body.dataset.rot 设成 1，没有「请横屏」文字），点得中。要先开着万境2D（4400）。node tools/check_phone.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 80 });
  for (const [name, w, h] of [['手机横拿', 812, 375], ['手机竖拿', 375, 812]]) {
    const cx = await br.createBrowserContext(), pg = await cx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
    await pg.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await pg.goto(H + '/', { waitUntil: 'load' }); await wait(1500);
    const r = out[name] = { shell: pg.url().includes('/m.html'), rotated: await pg.evaluate(() => document.body.dataset.rot === '1') };
    const g = pg.frames().find(f => f.url().includes('index.html')); if (!g) { r.noFrame = true; continue; }
    await g.waitForFunction('window.__game', { timeout: 30000 }); await wait(800);
    r.inner = await g.evaluate(() => [innerWidth, innerHeight, matchMedia('(orientation:landscape)').matches]);
    // 里面的坐标 → 手机屏幕上的坐标（竖拿时整块转了 90 度）
    const tap = async sel => { const b = await g.$eval(sel, e => { const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }); await pg.touchscreen.tap(...(r.rotated ? [w - b[1], b[0]] : b)); };
    await shot(pg, name + '_1_形象工坊'); await tap('#enter'); await g.waitForFunction('window.__game.me && window.__game.S.scene === "hall"', { timeout: 30000 }); await wait(1500);
    Object.assign(r, await g.evaluate(() => { const G = window.__game, lab = [...document.querySelectorAll('#labels .lab')].find(e => e.textContent.includes('全息地球')), q = lab && lab.getBoundingClientRect(), me = G.scene.toScreen(G.me.x, G.me.y), top = G.scene.toScreen(G.me.x, G.me.y - G.scene.heightAt(G.me.y));
      return { introGone: document.querySelector('#intro').hidden, camTop: Math.round(G.scene.cam.y), globeLabelVisible: !!q && q.top >= 0 && q.bottom <= innerHeight, globeLabelTop: q && Math.round(q.top), me: [Math.round(G.me.x), Math.round(G.me.y)], meFeetOnScreen: me.map(Math.round), meHeightPx: Math.round(me[1] - top[1]), meVisible: top[1] >= 0 && me[1] <= innerHeight }; }));
    await shot(pg, name + '_2_天穹港');
    const t0 = Date.now(); await tap('#labels .lab:first-child'); r.pickerInstant = await g.$eval('#globe', e => !e.hidden); await g.waitForSelector('#globe:not([hidden]) .cities button', { timeout: 8000 }); r.walkMs = Date.now() - t0;
    r.walked = await g.evaluate(a => Math.round(Math.hypot(window.__game.me.x - a[0], window.__game.me.y - a[1])), r.me);
    Object.assign(r, await g.evaluate(() => { const b = document.querySelector('.gbox').getBoundingClientRect(); return { pickerFits: b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth, tabs: [...document.querySelectorAll('.gtabs button')].map(x => x.textContent), open: [...document.querySelectorAll('.cities .open b')].map(x => x.textContent), shown: document.querySelectorAll('.cities button').length }; }));
    await shot(pg, name + '_3_选首都');
    await g.type('#gq', '巴黎'); await wait(300); r.search = await g.$$eval('.cities button', bs => bs.map(b => b.textContent + (b.disabled ? '[不能点]' : '')));
    await g.$eval('#gq', e => { e.value = ''; e.dispatchEvent(new Event('input')); }); await wait(200); await tap('.cities .open'); await wait(1600); r.flightStarted = await g.$eval('#cut', e => !e.hidden);
    await cx.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
