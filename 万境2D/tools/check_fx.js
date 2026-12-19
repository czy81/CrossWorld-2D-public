// 自查：①每个首都一个入口，进馆后右上角有「展馆导览」能选行业分馆；②商家上传布展效果图，展位直接用这张图，产品能钉到图上，访客看得到、点得开。
// 要先开着万境2D（4400）。测试用的效果图是 tools/testcards/fx_booth.jpg（图像模型画的虚构展位）。固定测试账号「效果图自查」。node tools/check_fx.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400', FX = path.join(root, 'tools', 'testcards', 'fx_booth.jpg');
const api = async (p, body, token) => (await fetch(H + p, { method: body === undefined ? 'GET' : 'POST', headers: token ? { 'X-Merchant': token } : {}, body: body === undefined ? undefined : JSON.stringify(body) })).json();
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 84 });
  // ---- ① 一个入口
  const g = await br.newPage(); g.on('pageerror', e => errs.push('game: ' + e.message)); await g.setViewport({ width: 1440, height: 810 }); await g.goto(H + '/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
  for (const city of ['首尔', '北京']) { await g.evaluate(async c => { const G = window.__game; G.setCity(c); await G.goScene('plaza'); }, city); await wait(900);
    const r = out['入口_' + city] = { entrances: await g.evaluate(() => window.__game.scene.d.hotspots.filter(h => h.to === 'atrium').length), labels: await g.$$eval('#labels .lab', ls => ls.map(l => l.textContent)), guideBtnOnPlaza: await g.$eval('#btnHalls', e => !e.hidden) };
    if (city === '首尔') await shot(g, '一个入口_1_首尔落地广场');
    await g.evaluate(() => { const G = window.__game; G.scene.goHotspot(G.scene.d.hotspots.find(h => h.to === 'atrium')); }); await g.waitForFunction('window.__game.S.scene === "atrium" && window.__game.me && !window.__game.S.busy', { timeout: 20000 }); await wait(900);
    r.entered = await g.$eval('#whereName', e => e.textContent); r.guideBtnInHall = await g.$eval('#btnHalls', e => !e.hidden);
    await g.click('#btnHalls'); await wait(400); r.guide = await g.$$eval('.gdl button[data-t]', bs => bs.map(b => b.textContent)); if (city === '首尔') await shot(g, '一个入口_2_进馆后点展馆导览'); await g.evaluate(() => { document.querySelector('#globe').hidden = true; }); }
  // ---- ② 布展效果图
  const k = 'fx-check@example.com', token = (await api('/api/register', { company: '效果图自查化妆品有限公司', display: '效果图自查', city: '首尔', trade: '护肤品', contact: k, code: (await api('/api/register/code', { contact: k })).demoCode })).token;
  const pg = await br.newPage(); pg.on('pageerror', e => errs.push('merchant: ' + e.message)); await pg.setViewport({ width: 1440, height: 810 }); await pg.evaluateOnNewDocument(t => { localStorage.wjMerchant = t; }, token);
  await pg.goto(H + '/merchant.html', { waitUntil: 'load' }); await pg.waitForFunction('document.querySelector("#whoami").textContent.length > 0', { timeout: 15000 }); await wait(1200);
  if (await pg.evaluate(() => !window.__m.B)) { await pg.click('#blank'); await pg.waitForFunction('window.__m.B', { timeout: 8000 }); await wait(800); }
  const id = await pg.evaluate(() => window.__m.B.id);
  await pg.evaluate(() => { const B = window.__m.B; delete B.photo; B.pins = []; }); await shot(pg, '效果图_1_上传前');
  // 传效果图（1 下 + 选文件）
  let fc = pg.waitForFileChooser(); await pg.click('#fxBtn'); await (await fc).accept([FX]); await pg.waitForFunction('window.__m.B.photo && document.querySelector("#bw .boothBox.photo")', { timeout: 15000 }); await wait(1500);
  out.fx = await pg.evaluate(() => ({ photo: window.__m.B.photo, msg: document.querySelector('#msg').textContent, btn: document.querySelector('#fxBtn').textContent, wholeImageVisible: (() => { const i = document.querySelector('#bw img.sk.ph').getBoundingClientRect(), b = document.querySelector('#bw').getBoundingClientRect(); return i.left >= b.left - 1 && i.right <= b.right + 1 && i.top >= b.top - 1 && i.bottom <= b.bottom + 1; })() }));
  // 没有产品就加两件，再把第一件拖到图的中间钉住
  while ((await pg.evaluate(() => window.__m.B.products.length)) < 2) { const n = await pg.evaluate(() => window.__m.B.products.length); fc = pg.waitForFileChooser(); await pg.click('#newp'); await (await fc).accept([path.join(root, 'assets', 'merchants', 'porcelain', n ? 'A1.jpg' : 'A2.jpg')]); await pg.waitForFunction(n => window.__m.B.products.length > n, { timeout: 15000 }, n); await wait(700); await pg.click('#edx').catch(() => {}); }
  await wait(600); const t = await pg.$('#tray .t'); const tb = await t.boundingBox(), ib = await (await pg.$('#bw img.sk.ph')).boundingBox();
  const to = [ib.x + ib.width * 0.5, ib.y + ib.height * 0.62];
  await pg.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2); await pg.mouse.down(); await pg.mouse.move(tb.x + 30, tb.y - 30, { steps: 4 }); await pg.mouse.move(...to, { steps: 10 }); await pg.mouse.up(); await wait(1500);
  out.pin = await pg.evaluate(() => ({ pins: window.__m.B.pins, shown: document.querySelectorAll('#bw .prod.pin').length, tip: document.querySelector('#fxTip').textContent.slice(-12) })); await shot(pg, '效果图_2_传完自动换成效果图_钉了一件');
  await wait(900); const b = (await api('/api/mybooth?id=' + id, undefined, token)).booth; out.saved = { photo: !!b.photo, pins: (b.pins || []).length, products: b.products.length };
  if (b.draft) { const v = await api('/api/publish', { id, regNo: 'TEST-' + id }, token); out.verifyContent = v.verify.checks[0].text; await api('/api/admin/review', { id, pass: true }); }
  // 访客：进这个展位，整张效果图看得到；点图上钉的产品能开；底下一排有全部产品
  for (const [tag, w, h] of [['', 1440, 810], ['_手机横屏', 812, 375]]) { const v = await br.newPage(); v.on('pageerror', e => errs.push('visitor: ' + e.message)); await v.setViewport({ width: w, height: h }); await v.goto(H + '/?skip&noshell&res=2k', { waitUntil: 'load' }); await v.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    await v.evaluate(async id => { await window.__game.goBooth(id); }, id); await v.waitForFunction('window.__game.S.view === "booth"', { timeout: 20000 }); await wait(1500);
    const r = out['访客' + (tag || '_电脑')] = await v.evaluate(() => { const i = document.querySelector('#booth .pane:not([hidden]) img.sk.ph'), q = i && i.getBoundingClientRect(); return { where: [window.__game.S.city, window.__game.S.trade], photo: !!i, wholeImageVisible: !!q && q.left >= -1 && q.right <= innerWidth + 1 && q.top >= -1 && q.bottom <= innerHeight + 1, pins: document.querySelectorAll('#booth .pane:not([hidden]) .prod.pin').length, strip: document.querySelectorAll('#strip button[data-pid]').length, meHidden: !document.querySelector('#booth .pane:not([hidden]) .meSpr') }; });
    await shot(v, '效果图_3_访客看到的展位' + tag);
    await v.click('#booth .pane:not([hidden]) .prod.pin'); await v.waitForSelector('#stage3:not([hidden])', { timeout: 8000 }); r.pinOpensProduct = await v.$eval('.s3n', e => e.firstChild.textContent); await v.close(); }
  // 改回标准展位也行（只在页面上试，不存）
  await pg.click('#fxOff'); await wait(1200); out.backToStandard = await pg.evaluate(() => ({ photo: !!window.__m.B.photo, standardBox: !!document.querySelector('#bw .boothBox:not(.photo)') }));
  fc = pg.waitForFileChooser(); await pg.click('#fxBtn'); await (await fc).accept([FX]); await pg.waitForFunction('window.__m.B.photo', { timeout: 15000 }); await wait(1200); out.pinsKept = await pg.evaluate(() => window.__m.B.pins.length);
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
