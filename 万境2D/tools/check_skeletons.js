// 自查：展位骨架。①新展位按行业配骨架（服务端，用固定测试账号「骨架自查」，跑完用 clean_test.js 清掉）；②同一个展位换 5 种骨架，产品都落在位子上、不出画；③访客进展位看到的是换好的骨架。
// node tools/check_skeletons.js <商家页所在端口，默认 4400> <服务端验证用的端口，默认同前> <要看的展位联系邮箱，可不填>
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), P = process.argv[2] || '4400', PS = process.argv[3] || P, WHO = process.argv[4];
const dir = path.join(root, 'shots', '展位骨架'); fs.mkdirSync(dir, { recursive: true });
const api = async (port, p, body, token) => (await fetch('http://localhost:' + port + p, { method: body === undefined ? 'GET' : 'POST', headers: token ? { 'X-Merchant': token } : {}, body: body === undefined ? undefined : JSON.stringify(body) })).json();
const login = async (port, o) => { const code = (await api(port, '/api/register/code', { contact: o.contact })).demoCode; return (await api(port, '/api/register', { ...o, code })).token; };
(async () => {
  const out = { byTrade: {} }, errs = [];
  // ① 新展位按行业配骨架
  for (const [trade, want] of [['汽车出行', 'L2'], ['消费电子', 'L1'], ['服装时尚', 'L4']]) { const t = await login(PS, { company: '骨架自查' + trade + '有限公司', display: '骨架自查', city: '北京', trade, contact: 'sk-check-' + want + '@example.com' });
    const id = (await api(PS, '/api/booth/new', {}, t)).id, b = (await api(PS, '/api/mybooth?id=' + id, undefined, t)).booth; out.byTrade[trade] = { got: b.skeleton, ok: b.skeleton === `assets/skeletons/${want}.jpg` };
    b.skeleton = 'assets/../server.js'; await api(PS, '/api/booth', { booth: b }, t); out.byTrade[trade].badRejected = (await api(PS, '/api/mybooth?id=' + id, undefined, t)).booth.skeleton === `assets/skeletons/${want}.jpg`; }
  if (!WHO) { console.log(JSON.stringify({ out, errs }, null, 1)); process.exit(0); }
  // ② 换 5 种骨架
  const token = await login(P, { contact: WHO });
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] }), pg = await br.newPage(); pg.on('pageerror', e => errs.push(e.message)); await pg.setViewport({ width: 2200, height: 1100 });
  await pg.evaluateOnNewDocument(t => { localStorage.wjMerchant = t; }, token); await pg.goto('http://localhost:' + P + '/merchant.html', { waitUntil: 'load' }); await pg.waitForFunction('window.__m && window.__m.B', { timeout: 30000 }); await wait(3500);
  const start = await pg.evaluate(() => window.__m.B.skeleton); out.switch = {}; const id = await pg.evaluate(() => window.__m.B.id);
  for (const k of ['L1', 'L2', 'L4', 'L5', 'L3']) { await pg.click(`#skPick img[data-sk="${k}"]`); await pg.waitForFunction(k => document.querySelector('#bw img.sk')?.src.includes('/skeletons/' + k + '.jpg'), { timeout: 20000 }, k); await wait(3000);
    out.switch[k] = await pg.evaluate(() => { const R = e => e.getBoundingClientRect(), box = R(document.querySelector('#bw .boothBox')), pr = [...document.querySelectorAll('#bw .prod')], sg = R(document.querySelector('#bw .sign')); return { shown: pr.length, placed: window.__m.B.placement.length, outside: pr.filter(e => { const q = R(e); return q.left < box.left - 2 || q.right > box.right + 2 || q.top < box.top; }).length, signInBox: sg.left >= box.left && sg.right <= box.right + 1, picked: document.querySelector('#skPick img.on')?.dataset.sk, name: document.querySelector('#skName').textContent }; });
    const r = await (await pg.$('#bw')).boundingBox(); await pg.screenshot({ path: path.join(dir, k + '_布展后.jpg'), type: 'jpeg', quality: 88, clip: { x: r.x, y: r.y, width: r.width, height: Math.min(r.height, 1100 - r.y) } }); }
  await pg.screenshot({ path: path.join(dir, '商家页_换骨架.jpg'), type: 'jpeg', quality: 86 }); await wait(1500);
  out.saved = (await api(P, '/api/mybooth?id=' + id, undefined, token)).booth.skeleton; out.startedFrom = start;
  // ③ 手机横屏上看一眼
  await pg.setViewport({ width: 812, height: 375 }); await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction('window.__m && window.__m.B', { timeout: 30000 }); await wait(3000); await pg.screenshot({ path: path.join(dir, '商家页_手机横屏.jpg'), type: 'jpeg', quality: 84 });
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
