// 自查：做一段 2 秒的测试视频 → 在后台页面贴它的链接 → 看展馆大屏是不是在播 → 清掉。node tools/check_ad.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..');
const adF = path.join(root, 'data', 'ad.json'), testF = path.join(root, 'assets', 'ad_test.webm'), adBak = fs.existsSync(adF) ? fs.readFileSync(adF) : null;      // 测之前的线上广告设置
process.on('exit', () => { try { fs.unlinkSync(testF); } catch { } try { if (adBak) fs.writeFileSync(adF, adBak); else fs.unlinkSync(adF); } catch { } });      // 不管成功还是中途出错：删掉测试视频，线上广告设置还原
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  // 1 测试视频：彩条在动、写着「测试视频」
  await pg.goto('http://localhost:4400/admin.html');
  const b64 = await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 580; c.height = 326; const g = c.getContext('2d'); let n = 0; const iv = setInterval(() => { n++; g.fillStyle = `hsl(${n * 6},70%,45%)`; g.fillRect(0, 0, 580, 326); g.fillStyle = '#fff'; g.font = '60px sans-serif'; g.textAlign = 'center'; g.fillText('测试视频 ' + n, 290, 180); }, 40);
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }), chunks = []; rec.ondataavailable = e => chunks.push(e.data); rec.start(); await new Promise(r => setTimeout(r, 2200)); rec.stop(); await new Promise(r => rec.onstop = r); clearInterval(iv);
    const buf = new Uint8Array(await new Blob(chunks).arrayBuffer()); let s = ''; for (const x of buf) s += String.fromCharCode(x); return btoa(s); });
  fs.writeFileSync(path.join(root, 'assets', 'ad_test.webm'), Buffer.from(b64, 'base64'));
  // 2 后台：贴链接（不点任何按钮）
  await pg.type('#u', 'http://localhost:4400/assets/ad_test.webm'); await new Promise(r => setTimeout(r, 1500));
  const st = await pg.$eval('#st', e => e.textContent), saved = JSON.parse(fs.readFileSync(path.join(root, 'data', 'ad.json'), 'utf8')).video;
  await pg.setViewport({ width: 900, height: 760 }); await pg.screenshot({ path: path.join(root, 'shots', '后台_广告大屏.jpg'), type: 'jpeg', quality: 80 });
  // 3 展馆：大屏在不在播
  const g2 = await b.newPage(); g2.on('pageerror', e => errs.push(e.message)); await g2.setViewport({ width: 1440, height: 810 });
  await g2.goto('http://localhost:4400/?skip&scene=atrium', { waitUntil: 'load' }); await g2.waitForFunction('window.__game && window.__game.me', { timeout: 20000 }); await new Promise(r => setTimeout(r, 2500));
  const v = await g2.evaluate(() => { const e = document.querySelector('.adv'); if (!e) return null; const r = e.getBoundingClientRect(); return { tag: e.tagName, playing: !e.paused && e.currentTime > 0, t: +e.currentTime.toFixed(2), box: [r.x, r.y, r.width, r.height].map(Math.round) }; });
  await g2.screenshot({ path: path.join(root, 'shots', '广告屏_放视频.jpg'), type: 'jpeg', quality: 85 });
  // 4 非法链接被拒；清掉后改回轮播
  const bad = await pg.evaluate(async () => (await fetch('/api/ad', { method: 'POST', body: JSON.stringify({ video: 'javascript:alert(1)' }) })).status);
  await pg.bringToFront();      // 后台页面被游戏页面挡在后面时浏览器不给它画面，点不动，先切到前面
  await pg.click('#clr'); await new Promise(r => setTimeout(r, 600)); const cleared = JSON.parse(fs.readFileSync(path.join(root, 'data', 'ad.json'), 'utf8')).video;
  await new Promise(r => setTimeout(r, 9000)); const gone = await g2.evaluate(() => !document.querySelector('.adv'));
  console.log(JSON.stringify({ status: st, saved, video: v, badLinkStatus: bad, clearedTo: cleared, backToSlides: gone, errs }, null, 1));
  await b.close(); process.exit(0);
})();
