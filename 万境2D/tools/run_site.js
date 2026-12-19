// 用一个真实官网链接跑一遍商家流程：注册 → 贴链接自动搭展位 → 截布展后的照片。发布要填企业注册号，这里不填、不发布，展位停在草稿。
// 要先开着万境2D（4400）和布展台（4300）。
// node tools/run_site.js <官网链接> <展示名称> <企业名称> <城市> <行业> <联系邮箱> [publish]
// 最后一个参数写 publish 才会发布：展位会真的上线、写进真实数据；不写就停在草稿。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
const [url, display, company, city, trade, contact] = process.argv.slice(2);
const dir = path.join(root, 'shots', '跑流程_' + display); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 900000, args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(), errs = [], out = {}; process.on('exit', () => {}); global.__pg = pg; global.__dir = dir; pg.on('pageerror', e => errs.push(e.message)); await pg.setViewport({ width: 1440, height: 810 });
  const shot = n => pg.screenshot({ path: path.join(dir, n + '.jpg'), type: 'jpeg', quality: 86 });
  await pg.goto('http://localhost:4400/merchant.html', { waitUntil: 'load' });
  await pg.type('#rc', company); await pg.type('#rd', display); await pg.waitForFunction('document.querySelector("#rt").options.length > 0'); await pg.select('#rcity', city); await wait(300); await pg.select('#rt', trade); await pg.type('#rk', contact);
  await pg.waitForFunction('/验证码是 \\d{6}/.test(document.querySelector("#rmsg").textContent)', { timeout: 8000 }); await shot('1_注册');
  await pg.type('#rv', await pg.$eval('#rmsg', e => e.textContent.match(/(\d{6})/)[1])); await pg.waitForFunction('document.querySelector("#reg").hidden', { timeout: 8000 });
  await wait(2500); await pg.waitForFunction('window.__m && document.querySelector("#url")', { timeout: 20000 });      // 注册完页面会重新载入一次，等它稳了再贴
  const t0 = Date.now(); await pg.click('#url', { clickCount: 3 }); await pg.type('#url', url); await wait(2500); if (!(await pg.$eval('#url', e => e.value))) { await pg.type('#url', url); await wait(1500); } await shot('2_贴链接后正在读');
  await pg.waitForFunction('!document.querySelector("#pk").hidden || document.querySelector("#msg.bad")', { timeout: 150000 }); if (await pg.$('#pkGo')) { await wait(800); await pg.click('#pkGo'); }      // 清单出来（默认全选）→ 点 1 下「用这 N 件布展」
  await pg.waitForFunction('/展位搭好了/.test(document.querySelector("#msg").textContent) || document.querySelector("#msg.bad")', { timeout: 420000 }); await wait(1500);
  out.buildSeconds = Math.round((Date.now() - t0) / 1000); out.msg = await pg.$eval('#msg', e => e.textContent.slice(0, 200));
  out.built = await pg.evaluate(() => window.__m.B && { id: __m.B.id, name: __m.B.company.name, legal: __m.B.company.legalName, slogan: __m.B.company.slogan, products: __m.B.products.map(p => p.name + '｜' + (p.typeName || '') + '｜图' + (p.images || []).length), placed: __m.B.placement.length, issues: __m.B.issues, place: __m.B.place, draft: __m.B.draft });
  await wait(3000); await shot('3_搭好的展位'); await pg.screenshot({ path: path.join(dir, '3_搭好的展位_整页.jpg'), type: 'jpeg', quality: 86, fullPage: true });
  out.more = await pg.evaluate(() => window.__m.B && { skeleton: __m.B.skeleton, slogan: __m.B.company.slogan, hero: !!__m.B.company.hero, logo: !!__m.B.company.logo, regNoFound: __m.B.regNoFound || '', regnoBox: document.querySelector('#regno').value, regTip: document.querySelector('#regTip').textContent, types: Object.entries(__m.B.products.reduce((o, p) => (o[p.typeName] = (o[p.typeName] || 0) + 1, o), {})).map(x => x.join(' ')).join('、'), money: __m.B.products.filter(p => p.price || /[¥￥₩]\s?\d|\d[\d,]*\s?(元|원)/.test(p.desc + JSON.stringify(p.specs))).length, steps: document.querySelector('#steps').textContent.slice(0, 200) });
  if (process.argv[8] === 'publish' && out.built) {      // 发布：注册号用页面上预填的（从官网页脚读的），不另外填
    await pg.click('#pub'); await wait(2500); out.publish = await pg.evaluate(() => ({ status: __m.B.verify && __m.B.verify.status, checks: (__m.B.verify && __m.B.verify.checks || []).map(c => c.name + '：' + (c.ok === true ? '过' : c.ok === false ? '不对' : '拿不准')), button: document.querySelector('#pub').textContent, msg: document.querySelector('#msg').textContent.slice(0, 120) })); await shot('4_提交发布后');
    const live = (await (await fetch('http://localhost:4400/api/booths')).json()).some(x => x.id === out.built.id); out.live = live;
    if (live) { const g = await b.newPage(); g.on('pageerror', e => errs.push('game: ' + e.message)); await g.setViewport({ width: 1440, height: 810 }); await g.goto('http://localhost:4400/?skip&scene=atrium', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
      await g.evaluate(async id => { await window.__game.goBooth(id); }, out.built.id); await wait(5000); out.visitor = await g.evaluate(() => ({ where: document.querySelector('#whereName')?.textContent, prods: document.querySelectorAll('.boothBox .prod').length, sk: (document.querySelector('.boothBox img.sk') || {}).src?.split('/').pop(), sign: document.querySelector('.boothBox .sign')?.textContent.trim().slice(0, 30) })); await g.screenshot({ path: path.join(dir, '5_访客看到的展位.jpg'), type: 'jpeg', quality: 88 });
      await g.click('.boothBox .prod'); await wait(2500); out.visitorProduct = await g.evaluate(() => ({ open: !!document.querySelector('#stage3:not([hidden])'), text: (document.querySelector('#stage3')?.innerText || '').replace(/\s+/g, ' ').slice(0, 160) })); await g.screenshot({ path: path.join(dir, '6_访客点开产品.jpg'), type: 'jpeg', quality: 88 });
      await g.setViewport({ width: 812, height: 375 }); await g.reload({ waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 }); await g.evaluate(async id => { await window.__game.goBooth(id); }, out.built.id); await wait(5000); await g.screenshot({ path: path.join(dir, '7_手机横屏看展位.jpg'), type: 'jpeg', quality: 86 }); } }
  console.log(JSON.stringify({ out, errs }, null, 1)); await b.close(); process.exit(0);
})().catch(async e => { console.log('FAILED', e.message, '| cause:', e.cause && e.cause.message, '| at:', String(e.stack || '').split(String.fromCharCode(10)).slice(1, 5).join(' ; ')); try { console.log(await global.__pg.evaluate(() => JSON.stringify({ reg: !document.querySelector('#reg').hidden, rmsg: document.querySelector('#rmsg').textContent, msg: document.querySelector('#msg').textContent, hasB: !!(window.__m && window.__m.B) }))); await global.__pg.screenshot({ path: path.join(global.__dir, '出错时.jpg'), type: 'jpeg', quality: 80 }); } catch (x) { console.log('no page', x.message); } process.exit(1); });
