// 出方案示意图：先截一张干净的真实展位当底图，再把 mock.html 里每个方案截成一张图。node tools/mock.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
  const g = await b.newPage(); await g.setViewport({ width: 1280, height: 720 });
  await g.goto('http://localhost:4400/?skip&scene=atrium', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 20000 });
  await g.evaluate(async () => { await window.__game.enterBooth('porcelain'); document.querySelectorAll('#top,#strip,#log,#back,#toasts,#mini,#card').forEach(e => e.style.display = 'none'); });
  await new Promise(r => setTimeout(r, 2500)); await g.screenshot({ path: path.join(root, 'shots', '_booth.jpg'), type: 'jpeg', quality: 88 });
  const pg = await b.newPage(); await pg.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1.5 });
  await pg.goto('file:///' + path.join(root, 'tools', 'mock.html').split(path.sep).join('/'), { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 800));
  const names = { m1: '布展方案A_贴链接全自动', m2: '布展方案B_在展位上直接改', m3: '布展方案C_跟AI说一句话', v1: '看产品方案1_侧边卡片', v2: '看产品方案2_全屏产品页', v3: '看产品方案3_全息展台' };
  for (const [id, n] of Object.entries(names)) await (await pg.$('#' + id)).screenshot({ path: path.join(root, 'shots', n + '.jpg'), type: 'jpeg', quality: 86 });
  console.log('ok'); await b.close(); process.exit(0);
})();
