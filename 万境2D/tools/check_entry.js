// 自查：商家注册入口。形象工坊左下角、展馆导览里、馆里点空位三处都能到商家页；点空位过去的，注册时城市行业已选好，建好展位就在那个位子上。
// 要先开着万境2D（4400）。node tools/check_entry.js   固定测试账号「入口自查」。
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 82 });
  for (const [tag, w, h] of [['', 1440, 810], ['_手机横屏', 812, 375]]) {
    const g = await br.newPage(); g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: w, height: h }); await g.goto(H + '/?noshell', { waitUntil: 'load' }); await g.waitForFunction('window.__game', { timeout: 30000 }); await wait(1200);
    const r = out['入口' + (tag || '_电脑')] = { intro: await g.evaluate(() => { const a = document.querySelector('.toM'), q = a.getBoundingClientRect(), hit = s => { const e = document.querySelector(s).getBoundingClientRect(); return !(q.right <= e.left || e.right <= q.left || q.bottom <= e.top || e.bottom <= q.top); }; return { text: a.textContent, href: a.getAttribute('href'), onScreen: q.bottom <= innerHeight && q.left >= 0, coversEnter: hit('#enter'), coversFaces: hit('.wsL') }; }) };
    await shot(g, '商家入口_1_形象工坊' + tag);
    await g.click('#enter'); await g.waitForFunction('window.__game.me', { timeout: 30000 }); await g.evaluate(async () => { const G = window.__game; G.setCity('首尔'); G.S.trade = 0; await G.goScene('atrium'); }); await wait(1000);
    await g.evaluate(() => [...document.querySelectorAll('#labels .lab.door.empty')].find(l => l.textContent.includes('可预订')).click()); await wait(400);
    r.emptySlot = await g.evaluate(() => { const p = document.querySelector('#panel'), a = p.querySelector('a'); return { shown: !p.hidden, text: a && a.textContent, href: a && decodeURIComponent(a.getAttribute('href')) }; }); await shot(g, '商家入口_2_点空位' + tag);
    await g.evaluate(() => window.__game.openHalls()); await wait(300); r.guide = await g.$eval('.gdm', a => a.textContent + ' → ' + decodeURIComponent(a.getAttribute('href'))); if (!tag) await shot(g, '商家入口_3_展馆导览里');
    if (!tag) { // 顺着空位的链接过去注册
      const href = await g.$eval('#panel a, .gdm', a => a.href); const link = H + '/merchant.html?' + new URLSearchParams({ city: '首尔', trade: '民俗特色产品', hall: 0, slot: 2 });
      const pg = await br.newPage(); pg.on('pageerror', e => errs.push('merchant: ' + e.message)); await pg.setViewport({ width: 1440, height: 810 }); await pg.goto(link, { waitUntil: 'load' }); await pg.waitForFunction('document.querySelector("#rt").options.length > 0'); await wait(300);
      out.regPrefilled = [await pg.$eval('#rcity', e => e.value), await pg.$eval('#rt', e => e.value)];
      await pg.type('#rc', '入口自查民俗有限公司'); await pg.type('#rd', '入口自查'); await pg.type('#rk', 'entry-check@example.com'); await pg.waitForFunction('/验证码是 [0-9]{6}/.test(document.querySelector("#rmsg").textContent)', { timeout: 8000 }); await shot(pg, '商家入口_4_注册页已选好城市行业');
      await pg.type('#rv', await pg.$eval('#rmsg', e => e.textContent.match(/(\d{6})/)[1])); await pg.waitForFunction('document.querySelector("#reg").hidden && document.querySelector("#whoami").textContent.length > 0', { timeout: 15000 }); await wait(1500);
      if (await pg.evaluate(() => !window.__m.B)) { await pg.click('#blank'); await pg.waitForFunction('window.__m.B', { timeout: 8000 }); await wait(1000); out.newBoothPlace = await pg.$eval('#placeTxt', e => e.textContent); }
      else out.existingBooth = { place: await pg.$eval('#placeTxt', e => e.textContent), pickerOpened: await pg.$eval('#place', e => !e.hidden) };
      await pg.close(); }
    await g.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
