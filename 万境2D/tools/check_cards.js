// 自查：名片夹。访客填名片 → 参观展位自动留名片 → 询价；没填名片的访客点询价当场填；匿名访客只算人数；撤回后名片消失；商家只能看自己的。
// 要先开着万境2D（4400）。node tools/check_cards.js   每次都用同一个测试账号「名片自查」，不会越跑越多。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:4400';
const api = async (p, body, token) => { const r = await fetch(H + p, { method: body === undefined ? 'GET' : 'POST', headers: token ? { 'X-Merchant': token } : {}, body: body === undefined ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)) }); return r.headers.get('content-type').includes('json') ? r.json() : r.text(); };
(async () => {
  const out = {}, errs = [];
  // 商家：固定的测试账号，一个展位两件产品，人工核对通过后上线
  const k = 'cards-check@example.com', code = (await api('/api/register/code', { contact: k })).demoCode, token = (await api('/api/register', { company: '名片自查有限公司', display: '名片自查', trade: '文化艺术与工艺美术', contact: k, code })).token;
  let me = await api('/api/me', undefined, token), id = me.booths[0] && me.booths[0].id;
  if (!id) { id = (await api('/api/booth/new', {}, token)).id; const b = (await api('/api/mybooth?id=' + id, undefined, token)).booth;
    for (const [i, f] of ['A2.jpg', 'A1.jpg'].entries()) { const up = await api(`/api/upload?b=${id}&name=${f}`, fs.readFileSync(path.join(root, 'assets', 'merchants', 'porcelain', f)), token); b.products.push({ id: 'n' + (i + 1), name: ['青花测试瓶', '白瓷测试盘'][i], typeName: '产品', desc: '', specs: [], h: 0.2, sizeFrom: '', price: null, priceConfirmed: false, page: '', video: '', images: [{ src: up.src, tag: '' }] }); }
    b.placement = [{ slot: 'I1', pid: 'n1' }, { slot: 'I3', pid: 'n2' }]; await api('/api/booth', { booth: b }, token); }
  me = await api('/api/me', undefined, token);
  if (me.booths[0].draft) { await api('/api/publish', { id, regNo: 'TEST-' + id }, token); await api('/api/admin/review', { id, pass: true }); }
  const before = await api('/api/cards?b=' + id, undefined, token); out.before = { cards: before.cards.length, anon: before.anon.all };

  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 80 });
  const visitor = async (card, w = 1440, h = 810) => { const cx = await br.createBrowserContext(), g = await cx.newPage(); g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: w, height: h });
    if (card) await g.evaluateOnNewDocument(c => { localStorage.wjCard = c; }, JSON.stringify(card));
    await g.goto(H + '/?skip&scene=atrium', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 20000 }); return g; };
  const enter = async (g, pid) => { await g.evaluate(async (id, pid) => { await window.__game.goBooth(id, pid); }, id, pid); if (pid) await g.waitForSelector('#stage3:not([hidden])', { timeout: 15000 }); else await g.waitForFunction('window.__game.S.view === "booth"', { timeout: 15000 }); await wait(800); };

  // 访客 1：先在名片夹里填名片（截图），再参观、看两件、询价
  const g1 = await visitor(null); await g1.click('#btnCards'); await wait(300); await g1.click('#myc'); await g1.waitForSelector('#mycard .mcbox');
  const fc = g1.waitForFileChooser(); await g1.click('#mycard [data-cap=""]'); await (await fc).accept([path.join(root, 'tools', 'testcards', 'cn.jpg')]);
  await g1.waitForFunction('/认出|没认出|读不了/.test(document.querySelector("#mycard .cmsg").textContent)', { timeout: 60000 }); await shot(g1, '名片夹_访客展开我的名片'); await g1.click('#mycard .mcx');
  await enter(g1, 'n1'); out.v1Log = await g1.$eval('#log', e => e.textContent.includes('名片已留给名片自查'));
  await g1.click('#stage3 .s3a.r'); await wait(600); await g1.click('#stage3 [data-act="ask"]'); await wait(900); out.v1Toast = await g1.$eval('#toasts', e => e.textContent.slice(0, 40)); await shot(g1, '名片夹_访客询价');
  await g1.evaluate(() => window.__game.leaveBooth()); await wait(500);
  // 访客 2：没填名片，点询价 → 当场填 → 发送（手机横屏尺寸）
  const g2 = await visitor(null, 812, 375); await enter(g2, 'n1'); await g2.click('#stage3 [data-act="meet"]'); await wait(500);
  out.v2Asked = await g2.$eval('#mycard', e => !e.hidden && e.textContent.includes('预约洽谈前先填'));
  out.v2PanelFits = await g2.$eval('#mycard .mcbox', e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && e.scrollHeight <= e.clientHeight + 1; });
  await g2.type('#mycard .cin[data-k="name"]', '测试乙'); await g2.type('#mycard .cin[data-k="contact"]', '13800000000'); await shot(g2, '名片夹_没名片先填_手机横屏'); await g2.click('#csend'); await wait(900);
  out.v2Toast = await g2.$eval('#toasts', e => e.textContent.slice(0, 30));
  // 访客 3：匿名，只看不填。访客 4：留了名片又撤回
  const g3 = await visitor(null); await enter(g3, 'n2'); await g3.evaluate(() => window.__game.leaveBooth()); await wait(400);
  const g4 = await visitor({ name: '撤回的人', company: '', title: '', contact: 'gone@example.com' }); await enter(g4, 'n1'); await wait(300);
  const mid = await api('/api/cards?b=' + id, undefined, token); out.v4Left = mid.cards.some(c => c.name === '撤回的人');
  await g4.evaluate(() => [...document.querySelectorAll('#log u')].find(u => u.textContent === '撤回').click()); await wait(700);

  const d = await api('/api/cards?b=' + id, undefined, token), kim = d.cards.find(c => c.name === '测试甲'), li = d.cards.find(c => c.name === '测试乙');
  out.cards = d.cards.map(c => `${c.name}/${c.tag}/看${c.products.length}件/询价${c.asks.length}/预约${c.meets.length}/停${c.stay}秒`);
  out.photoToMerchant = [!!kim && kim.photo, (await fetch(H + `/api/cards/photo?b=${id}&k=${kim.key}`, { headers: { 'X-Merchant': token } })).status, (await fetch(H + `/api/cards/photo?b=${id}&k=${kim.key}`)).status, (await fetch(H + '/data/cardphotos/x.jpg')).status];
  out.stats = { withPhoto: d.withPhoto, today: d.today, anonToday: d.anon.today };
  out.kimOk = !!kim && kim.tag === '主动' && kim.products.length === 2 && kim.asks.length === 1 && kim.stay > 0; out.liOk = !!li && li.meets.length === 1;
  out.withdrawnGone = !d.cards.some(c => c.name === '撤回的人'); out.anonGrew = d.anon.all > out.before.anon;
  // 别人看不了：没凭证、别家的凭证、直接下文件
  const k2 = 'cards-other@example.com', t2 = (await api('/api/register', { company: '别家有限公司', display: '别家', trade: '教育', contact: k2, code: (await api('/api/register/code', { contact: k2 })).demoCode })).token;
  out.blocked = [(await fetch(H + '/api/cards?b=' + id)).status, (await fetch(H + '/api/cards?b=' + id, { headers: { 'X-Merchant': t2 } })).status, (await fetch(H + '/data/visits.json')).status];
  out.csvHead = (await api(`/api/cards?b=${id}&csv`, undefined, token)).split('\r\n')[0].replace(/^\ufeff/, '');
  // 商家打开名片夹
  const pg = await br.newPage(); pg.on('pageerror', e => errs.push('merchant: ' + e.message)); await pg.setViewport({ width: 1440, height: 810 }); await pg.evaluateOnNewDocument(t => { localStorage.wjMerchant = t; }, token);
  await pg.goto(H + '/merchant.html', { waitUntil: 'load' }); await pg.waitForFunction('window.__m && window.__m.B', { timeout: 15000 }); await wait(800); out.button = await pg.$eval('#cardsBtn', e => e.textContent);
  await pg.click('#cardsBtn'); await pg.waitForSelector('#cards:not([hidden]) .cr', { timeout: 8000 }); await shot(pg, '名片夹_商家');
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
