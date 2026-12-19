// 自查：商家贴链接 → 自动搭展位 → 拖产品换位 → 给一件产品加图、加视频 → 发布 → 访客在 2 馆里看到，视频框里是视频。
// 要先开着两个服务：万境2D（4400）和 布展系统（4300，带示例官网 4301）。node tools/check_merchant.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push('merchant: ' + e.message)); await pg.setViewport({ width: 1440, height: 810 });
  const out = {}, shot = (p, n) => p.screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 80 });
  await pg.goto('http://localhost:4400/merchant.html', { waitUntil: 'load' });
  // 第 1 步：注册（填 4 项；验证码演示版直接显示在页面上，填满 6 位自动进入）
  out.regShown = await pg.$eval('#reg', e => !e.hidden); await shot(pg, '商家_0_注册');
  await pg.type('#rc', '听岚茶器有限公司'); await pg.type('#rd', '自查茶器'); await pg.waitForFunction('document.querySelector("#rt").options.length > 0'); await pg.select('#rcity', '北京'); await pg.select('#rt', '工艺美术'); await pg.type('#rk', 'check' + Date.now() + '@example.com');
  await pg.waitForFunction('/验证码是 \\d{6}/.test(document.querySelector("#rmsg").textContent)', { timeout: 8000 }); const code = await pg.$eval('#rmsg', e => e.textContent.match(/(\d{6})/)[1]);
  out.wrongCode = await pg.evaluate(async k => (await fetch('/api/register', { method: 'POST', body: JSON.stringify({ company: 'xx有限公司', display: 'x', trade: 't', contact: k, code: '000000' }) })).status, await pg.$eval('#rk', e => e.value));
  await pg.type('#rv', code); await pg.waitForFunction('document.querySelector("#reg").hidden', { timeout: 8000 }); out.registered = true;
  out.noTokenBlocked = await pg.evaluate(async () => (await fetch('/api/build', { method: 'POST', body: JSON.stringify({ url: 'http://localhost:4301/' }) })).status);
  // 一段测试视频
  const b64 = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'); let n = 0; const iv = setInterval(() => { n++; g.fillStyle = `hsl(${200 + n * 2},60%,35%)`; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fff'; g.font = '44px sans-serif'; g.textAlign = 'center'; g.fillText('商家上传的产品视频（测试）', 320, 170); g.fillText(String(n), 320, 240); }, 40);
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), ch = []; rec.ondataavailable = e => ch.push(e.data); rec.start(); await new Promise(r => setTimeout(r, 2500)); rec.stop(); await new Promise(r => rec.onstop = r); clearInterval(iv);
    const buf = new Uint8Array(await new Blob(ch).arrayBuffer()); let s = ''; for (const x of buf) s += String.fromCharCode(x); return btoa(s); });
  const vid = path.join(root, 'tools', '_test_video.webm'); fs.writeFileSync(vid, Buffer.from(b64, 'base64'));
  // ① 贴链接（不点任何按钮）
  const t0 = Date.now(); await pg.type('#url', 'http://localhost:4301/');
  await pg.waitForFunction('!document.querySelector("#pk").hidden || document.querySelector("#msg.bad")', { timeout: 150000 }); if (await pg.$('#pkGo')) { await wait(800); await pg.click('#pkGo'); }      // 清单出来（默认全选）→ 点 1 下「用这 N 件布展」
  await pg.waitForFunction('/展位搭好了/.test(document.querySelector("#msg").textContent) || document.querySelector("#msg.bad")', { timeout: 420000 }); await wait(1500);
  out.buildSeconds = Math.round((Date.now() - t0) / 1000); out.msg = await pg.$eval('#msg', e => e.textContent.slice(0, 80));
  const B0 = await pg.evaluate(() => window.__m.B && { id: __m.B.id, name: __m.B.company.name, products: __m.B.products.length, placed: __m.B.placement.length, draft: __m.B.draft });
  out.built = B0; if (!B0) { console.log(JSON.stringify({ out, errs })); await b.close(); process.exit(1); }
  await wait(1500); await shot(pg, '商家_1_贴链接后自动搭好');
  // 草稿访客看不到
  out.draftHidden = !(await (await fetch('http://localhost:4400/api/booths')).json()).some(x => x.id === B0.id);
  // ③ 拖：把中岛台正中那件拖到最左边的主推位
  const pos = await pg.evaluate(() => { const r = s => { const e = document.querySelector(`#bw .prod[data-slot="${s}"]`).getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }; return { a: r('I1'), b: r('I3'), pa: __m.B.placement.find(x => x.slot === 'I1').pid, pb: __m.B.placement.find(x => x.slot === 'I3').pid }; });
  await pg.mouse.move(...pos.a); await pg.mouse.down(); await pg.mouse.move(pos.a[0] - 30, pos.a[1] - 10, { steps: 4 }); await pg.mouse.move(...pos.b, { steps: 8 }); await pg.mouse.up(); await wait(1200);
  out.dragSwapped = await pg.evaluate(p => __m.B.placement.find(x => x.slot === 'I3').pid === p.pa && __m.B.placement.find(x => x.slot === 'I1').pid === p.pb, pos);
  // 点一件产品 → 加一张图、加视频、改名字
  await pg.click('#bw .prod[data-slot="I1"]'); await wait(400); out.editorOpen = await pg.$eval('#ed', e => !e.hidden);
  const pid = await pg.evaluate(() => __m.B.placement.find(x => x.slot === 'I1').pid);
  let fc = pg.waitForFileChooser(); await pg.click('#addimg'); await (await fc).accept([path.join(root, 'assets', 'merchants', 'porcelain', 'A2.jpg')]); await wait(1800);
  fc = pg.waitForFileChooser(); await pg.click('#addv'); await (await fc).accept([vid]); await wait(1500);
  await pg.click('#pn', { clickCount: 3 }); await pg.type('#pn', '主推产品（商家改过名）'); await wait(900);
  await shot(pg, '商家_2_在展位上改产品');
  // 提交发布 → 自动核验。先不填注册号、再填错一位、再填对
  const uscc = base => { const C = '0123456789ABCDEFGHJKLMNPQRTUWXY', W = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28]; let n = 0; for (let i = 0; i < 17; i++) n += C.indexOf(base[i]) * W[i]; return base + C[(31 - n % 31) % 31]; };
  const good = uscc('9111' + String(Date.now()).slice(-13)), bad = good.slice(0, 17) + (good[17] === '0' ? '1' : '0');
  const vstat = () => pg.evaluate(() => __m.B.verify && __m.B.verify.status), live = async id => (await (await fetch('http://localhost:4400/api/booths')).json()).some(x => x.id === id);
  await pg.click('#ed #edx').catch(() => {}); await pg.click('#pub'); await wait(600); out.noRegNo = { asked: await pg.$eval('#msg', e => e.textContent.includes('注册号')), live: await live(B0.id) };
  await pg.type('#regno', bad); await pg.click('#pub'); await wait(1200); out.badRegNo = { status: await vstat(), live: await live(B0.id) }; await shot(pg, '核验_没通过');
  await pg.$eval('#regno', e => e.value = ''); await pg.type('#regno', good); await pg.click('#pub'); await wait(1200); out.goodRegNo = { status: await vstat(), live: await live(B0.id), button: await pg.$eval('#pub', e => e.textContent) }; await shot(pg, '核验_通过自动上线');
  // 第二家：没有官网、注册号和第一家一样 → 拿不准，转人工；后台点通过才上线
  const api = async (path, body, token) => (await fetch('http://localhost:4400' + path, { method: body === undefined ? 'GET' : 'POST', headers: token ? { 'X-Merchant': token } : {}, body: body === undefined ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)) })).json();
  const k2 = 'check2' + Date.now() + '@example.com', c2 = (await api('/api/register/code', { contact: k2 })).demoCode, t2 = (await api('/api/register', { company: '自查用第二家有限公司', display: '自查二号', trade: '文化艺术与工艺美术', contact: k2, code: c2 })).token;
  const id2 = (await api('/api/booth/new', {}, t2)).id, up = await api('/api/upload?b=' + id2 + '&name=a.jpg', fs.readFileSync(path.join(root, 'assets', 'merchants', 'porcelain', 'A2.jpg')), t2);
  const b2 = (await api('/api/mybooth?id=' + id2, undefined, t2)).booth; b2.products = [{ id: 'n1', name: '自查产品', typeName: '产品', desc: '', specs: [], h: 0.15, sizeFrom: '', price: null, priceConfirmed: false, page: '', video: '', images: [{ src: up.src, tag: '' }] }]; b2.placement = [{ slot: 'I1', pid: 'n1' }]; b2.draft = false;
  await api('/api/booth', { booth: b2 }, t2); out.cannotSelfPublish = !(await live(id2));
  out.review = { status: (await api('/api/publish', { id: id2, regNo: good }, t2)).verify.status, live: await live(id2), othersCannotRead: !(await api('/api/mybooth?id=' + B0.id, undefined, t2)).ok };
  out.filesBlocked = [(await fetch('http://localhost:4400/data/merchants.json')).status, (await fetch('http://localhost:4400/data/custom.json')).status];
  const ad = await b.newPage(); await ad.setViewport({ width: 1100, height: 900 }); await ad.goto('http://localhost:4400/admin.html', { waitUntil: 'load' }); await ad.waitForSelector(`.rv[data-id="${id2}"]`, { timeout: 8000 });
  await (await ad.$(`.rv[data-id="${id2}"]`)).scrollIntoView(); await shot(ad, '核验_后台人工核对'); await ad.click(`.rv[data-id="${id2}"] button[data-p="1"]`); await wait(1000); out.afterApprove = { live: await live(id2), status: (await api('/api/mybooth?id=' + id2, undefined, t2)).booth.verify.status }; await ad.close();
  const saved = (await (await fetch('http://localhost:4400/api/booths')).json()).find(x => x.id === B0.id), sp = saved && saved.products.find(p => p.id === pid);
  out.published = !!saved; out.savedProduct = sp && { name: sp.name, images: sp.images.length, video: sp.video };
  // 访客：2 馆里看到它，点开产品，视频框里是视频
  const g = await b.newPage(); g.on('pageerror', e => errs.push('game: ' + e.message)); await g.setViewport({ width: 1440, height: 810 });
  await g.goto('http://localhost:4400/?skip&scene=atrium', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 20000 });
  await g.evaluate(async (id, pid) => { await window.__game.goBooth(id, pid); }, B0.id, pid); await g.waitForSelector('#stage3:not([hidden])', { timeout: 15000 }); await wait(1500);
  out.visitor = await g.evaluate(() => ({ hall: document.querySelector('#whereName').textContent, title: document.querySelector('.s3n').firstChild.textContent, videoPlaying: (() => { const v = document.querySelector('.s3v video'); return !!v && !v.paused; })(), thumbs: document.querySelectorAll('.s3t img').length }));
  await shot(g, '访客_全息展台_有视频');
  await g.click('.s3p[data-f="video"] h4'); await wait(900); out.fullVideo = await g.evaluate(() => { const v = document.querySelector('#full .fv video'); return !!v && v.controls; }); await shot(g, '访客_视频全屏');
  await g.click('#full [data-m="img"]'); await wait(500); await shot(g, '访客_图片全屏');
  fs.unlinkSync(vid); console.log(JSON.stringify({ out, errs }, null, 1)); await b.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
