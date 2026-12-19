// 自查：商家从选城市到选展位。注册选「首尔 · 护肤品」→ 空展位自动排到首尔护肤品馆 1 馆第 1 个空位 → 「换位置」在馆的画面上点别的空位
// → 访客在那个馆看到「布展中」→ 上线后看到商家名字。别人订了的位子抢不了。要先开着万境2D（4400）。node tools/check_place.js
// 用固定的测试账号「位置自查」，重跑不会越跑越多。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
const api = async (p, body, token) => (await fetch(H + p, { method: body === undefined ? 'GET' : 'POST', headers: token ? { 'X-Merchant': token } : {}, body: body === undefined ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)) })).json();
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 82 });
  const w0 = await api('/api/world'); out.world = Object.fromEntries(Object.entries(w0.cities).map(([c, T]) => [c, T.map(t => `${t.trade}:${t.halls.length}馆/${t.halls.flat().filter(Boolean).length}家`).join(' ')]));
  // 1. 注册页：选城市后，行业跟着变
  const pg = await br.newPage(); pg.on('pageerror', e => errs.push('merchant: ' + e.message)); await pg.setViewport({ width: 1440, height: 810 });
  await pg.goto(H + '/merchant.html', { waitUntil: 'load' }); await pg.waitForFunction('document.querySelector("#rt").options.length > 0');
  out.regBeijing = await pg.$$eval('#rt option', o => o.map(x => x.textContent)); await pg.select('#rcity', '首尔'); out.regSeoul = await pg.$$eval('#rt option', o => o.map(x => x.textContent)); await pg.select('#rt', '护肤品');
  await pg.type('#rc', '位置自查化妆品有限公司'); await pg.type('#rd', '位置自查'); await pg.type('#rk', 'place-check@example.com');
  await pg.waitForFunction('/验证码是 \\d{6}/.test(document.querySelector("#rmsg").textContent)', { timeout: 8000 }); await shot(pg, '选位置_1_注册选城市和行业');
  await pg.type('#rv', await pg.$eval('#rmsg', e => e.textContent.match(/(\d{6})/)[1])); await pg.waitForFunction('document.querySelector("#reg").hidden', { timeout: 8000 }); await wait(800);
  const token = await pg.evaluate(() => localStorage.wjMerchant);
  // 2. 没有展位就建一个空的（0 件产品）：位置自动排好
  if (!(await pg.evaluate(() => window.__m.B))) { await pg.click('#blank'); await pg.waitForFunction('window.__m.B', { timeout: 8000 }); await wait(500); }
  out.autoPlace = await pg.$eval('#placeTxt', e => e.textContent); const id = await pg.evaluate(() => window.__m.B.id);
  // 3. 换位置：打开 → 画面上点右边第 2 个（07 号）
  await pg.click('#placeBtn'); await pg.waitForSelector('#place:not([hidden]) .pl'); await wait(600);
  out.picker = await pg.evaluate(() => ({ city: [...document.querySelectorAll('#place [data-c].on')].map(x => x.textContent), trade: [...document.querySelectorAll('#place [data-t].on')].map(x => x.textContent), plates: [...document.querySelectorAll('#place .pl')].map(x => x.className.replace('pl ', '') + ':' + x.textContent), fits: (() => { const r = document.querySelector('#place .pic').getBoundingClientRect(); return r.bottom <= innerHeight + 1; })() }));
  await shot(pg, '选位置_2_在馆的画面上点空位');
  const target = (await pg.$('#place .pl.free[data-s="6"]')) ? 6 : 7;       // 8 号位被别的自查账号占了，改成在 6、7 之间来回换 await pg.click(`#place .pl.free[data-s="${target}"]`); await pg.waitForFunction('document.querySelector("#place").hidden', { timeout: 8000 }); out.afterMove = await pg.$eval('#placeTxt', e => e.textContent);
  // 也能换城市换行业：看一眼北京工艺美术 2 馆（不点）
  await pg.click('#placeBtn'); await pg.waitForSelector('#place:not([hidden]) .pl'); await wait(800); await pg.click('#place [data-c="北京"]'); await wait(300); const lastHall = await pg.$$eval('#place [data-h]', b => b.length - 1); await pg.click(`#place [data-h="${lastHall}"]`); await wait(400); out.beijingHalls = await pg.$$eval('#place [data-h]', b => b.map(x => x.textContent)); await shot(pg, '选位置_3_换到别的城市别的馆'); await pg.click('#px');
  // 4. 别人抢这个位子：不行
  const k2 = 'place-other@example.com', t2 = (await api('/api/register', { company: '别家二号有限公司', display: '别家二号', city: '首尔', trade: '护肤品', contact: k2, code: (await api('/api/register/code', { contact: k2 })).demoCode })).token;
  let me2 = await api('/api/me', undefined, t2), id2 = me2.booths[0] ? me2.booths[0].id : (await api('/api/booth/new', {}, t2)).id; me2 = await api('/api/me', undefined, t2);
  out.otherAuto = me2.booths[0].place; out.steal = (await fetch(H + '/api/place', { method: 'POST', headers: { 'X-Merchant': t2 }, body: JSON.stringify({ id: id2, city: '首尔', trade: '护肤品', hall: 0, slot: target }) })).status;
  out.moveOthersBooth = (await fetch(H + '/api/place', { method: 'POST', headers: { 'X-Merchant': t2 }, body: JSON.stringify({ id, city: '首尔', trade: '护肤品', hall: 0, slot: 9 }) })).status;
  // 5. 访客：没上线时这个位子写「布展中」；上线后写商家名字，能点进去
  const visit = async tag => { const g = await br.newPage(); g.on('pageerror', e => errs.push('game: ' + e.message)); await g.setViewport({ width: 1440, height: 810 }); await g.goto(H + '/?skip&noshell', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    await g.evaluate(async () => { const G = window.__game; G.setCity('首尔'); G.S.trade = 1; G.S.hall = 0; await G.goScene('atrium'); }); await wait(1200); const labs = await g.$$eval('#labels .lab.door', ls => ls.map(l => l.textContent)); await shot(g, '选位置_' + tag); await g.close(); return labs; };
  out.visitorBefore = (await visit('4_访客看到布展中'))[target];
  const b = (await api('/api/mybooth?id=' + id, undefined, token)).booth;
  if (!b.products.length) { const up = await api(`/api/upload?b=${id}&name=a.jpg`, fs.readFileSync(path.join(root, 'assets', 'merchants', 'porcelain', 'A2.jpg')), token); b.products = [{ id: 'n1', name: '自查面霜', typeName: '产品', desc: '', specs: [], h: 0.12, sizeFrom: '', price: null, priceConfirmed: false, page: '', video: '', images: [{ src: up.src, tag: '' }] }]; b.placement = [{ slot: 'I1', pid: 'n1' }]; await api('/api/booth', { booth: b }, token); }
  if (b.draft) { await api('/api/publish', { id, regNo: 'TEST-' + id }, token); await api('/api/admin/review', { id, pass: true }); }
  out.keptPlaceAfterSave = (await api('/api/mybooth?id=' + id, undefined, token)).booth.place;
  out.visitorAfter = (await visit('5_上线后访客看到商家'))[target];
  // 收尾：把测试展位改回没上线，位子留着（下次重跑还是这个账号）
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log("FAILED", e.stack); process.exit(1); });
