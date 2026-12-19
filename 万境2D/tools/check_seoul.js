// 自查：首尔三个馆 + 展馆导览。落地广场点楼进馆、导览里换行业换馆、名牌和广告屏位置。要先开着万境2D（4400）。node tools/check_seoul.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', '首尔馆', n + '.jpg'), type: 'jpeg', quality: 82 });
  for (const [tag, w, h] of [['', 1440, 810], ['_手机横屏', 812, 375]]) {
    const g = await br.newPage(); g.on('pageerror', e => errs.push(tag + e.message)); await g.setViewport({ width: w, height: h });
    await g.goto(H + '/?skip&noshell', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    const r = out['尺寸' + w] = {};
    const where = () => g.$eval('#whereName', e => e.textContent), inHall = () => g.evaluate(() => { const G = window.__game, lab = n => [...document.querySelectorAll('#labels .lab.door')].length; const top = G.scene.toScreen(G.me.x, G.me.y - G.scene.heightAt(G.me.y)), feet = G.scene.toScreen(G.me.x, G.me.y);
      return { where: document.querySelector('#whereName').textContent, doors: lab(), empty: document.querySelectorAll('#labels .lab.door.empty').length, bg: G.scene.d.bg.hi, meVisible: top[1] >= 0 && feet[1] <= innerHeight, mePx: Math.round(feet[1] - top[1]), labelsOnScreen: [...document.querySelectorAll('#labels .lab')].filter(e => { const q = e.getBoundingClientRect(); return q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight; }).length, ad: !!G.scene.d.adScreen }; });
    await g.evaluate(async () => { const G = window.__game; G.setCity('首尔'); await G.goScene('plaza'); }); await wait(1200); r.plaza = { where: await where(), labels: await g.$$eval('#labels .lab', ls => ls.map(l => l.textContent)) }; await shot(g, '游戏里_1_落地广场' + tag);
    // 点正中的主展馆（1 下）
    await g.evaluate(() => { const G = window.__game; G.scene.goHotspot(G.scene.d.hotspots.find(h => h.id === 'hall')); }); await g.waitForFunction('window.__game.S.scene === "atrium" && window.__game.me', { timeout: 20000 }); await wait(1500); r.B = await inHall(); await shot(g, '游戏里_2_主展馆_民俗特色' + tag);
    // 开导览（1 下）→ 点护肤品馆（先点行业 1 下，再点馆 1 下）
    await g.evaluate(() => window.__game.openHalls()); await wait(400); r.guide = await g.evaluate(() => { const b = document.querySelector('.gbox').getBoundingClientRect(); return { fits: b.top >= 0 && b.bottom <= innerHeight && b.right <= innerWidth, trades: [...document.querySelectorAll('.gdl button')].map(x => x.textContent), halls: [...document.querySelectorAll('.gdc button')].map(x => x.textContent) }; }); await shot(g, '游戏里_3_展馆导览' + tag);
    await g.click('.gdl [data-t="3"]'); await wait(200); await g.click('.gdc button'); await g.waitForFunction('window.__game.S.trade === 3 && window.__game.me && !window.__game.S.busy', { timeout: 20000 }); await wait(1500); r.C = await inHall(); await shot(g, '游戏里_4_美妆个护馆' + tag);
    await g.evaluate(() => window.__game.toHall(9, 0)); await g.waitForFunction('window.__game.S.trade === 9 && window.__game.me && !window.__game.S.busy', { timeout: 20000 }); await wait(1500); r.A = await inHall(); await shot(g, '游戏里_5_生物医药与健康馆' + tag);
    // 回北京：主中庭还是原来的样子，有上一馆/下一馆
    await g.evaluate(async () => { const G = window.__game; G.setCity('北京'); await G.goScene('atrium'); }); await wait(1200); r.beijing = await inHall(); r.beijingNext = await g.$$eval('#hallNav button', ls => ls.map(l => l.textContent));
    await g.evaluate(() => window.__game.openHalls()); await wait(300); r.beijingGuide = await g.$$eval('.gdc button', bs => bs.map(x => x.textContent)); if (!tag) await shot(g, '游戏里_6_北京馆导览');
    // 演示商家很多以后的样子：临时把工艺美术加到 40 个馆（只在这个页面里，不存盘）
    await g.evaluate(() => { const G = window.__game, t = G.WORLD['北京'][0], full = t.halls[0]; while (t.halls.length < 40) t.halls.push(t.halls.length < 38 ? full : { left: [full.left[0], null, null, null, null], right: [null, null, null, null, null] }); document.querySelector('#globe').hidden = true; G.openHalls(); }); await wait(300); r.manyHalls = await g.$$eval('.gdp button', bs => bs.map(x => x.textContent)); await shot(g, '游戏里_7_导览_商家多了以后' + tag);
    await g.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
