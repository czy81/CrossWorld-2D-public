// 自查：每个行业馆的广告大屏是不是在放这个行业的视频（js/adreel.js）。node tools/check_adreel.js [端口]
// 逐个馆打开 → 等大屏视频真的在播 → 截图到 shots/广告大屏_行业视频/，最后拼一张总览图。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), port = process.argv[2] || 4400, out = path.join(root, 'shots', '广告大屏_行业视频');
const reel = fs.readFileSync(path.join(root, 'js', 'adreel.js'), 'utf8'), want = {};
for (const m of reel.matchAll(/'([^']+)': \[([^\]]+)\]/g)) if (!m[1].startsWith('h_')) want[m[1]] = [...m[2].matchAll(/mk\((\d+)\)/g)].map(x => x[1]);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const only = process.argv[3] ? process.argv[3].split(',') : null, halls = [];
  for (const city of ['北京', '首尔']) for (const t of Object.keys(want)) if (!(city === '北京' && t === '民俗特色产品') && (!only || only.includes(city + ':' + t))) halls.push([city, t]);
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); await pg.setViewport({ width: 1440, height: 810 });
  const rows = [];
  for (const [city, trade] of halls) {
    await pg.goto(`http://localhost:${port}/?skip&lang=zh&city=${encodeURIComponent(city)}&trade=${encodeURIComponent(trade)}`, { waitUntil: 'load' });
    let r = null;
    for (let k = 0; k < 40; k++) { await new Promise(z => setTimeout(z, 500));
      r = await pg.evaluate(() => { const e = document.querySelector('.adv'); return { where: document.querySelector('#whereName')?.textContent, src: e?.currentSrc || '', playing: !!e && !e.paused && e.currentTime > 0.3 && e.videoWidth > 0 }; });
      if (r.playing) break; }
    const id = (r.src.match(/videos\/(\d+)\//) || [])[1], ok = r.playing && want[trade].includes(id) && r.where.includes(trade.replace(/ /g, ' '));
    const file = `${city}_${trade.replace(/[\\/:*?"<>| ]/g, '')}.jpg`; await pg.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 70 });
    rows.push({ city, trade, where: r.where, video: id || null, playing: r.playing, ok, file }); console.log(ok ? '✓' : '✗', city, trade, r.where, id, r.playing);
  }
  // 总览：每个馆截图里大屏那一块放大，拼成一张
  const sheet = await b.newPage(); await sheet.setViewport({ width: 1600, height: 100 });
  await sheet.setContent(`<body style="margin:0;background:#0b1820;font:14px 'Microsoft YaHei';color:#eafcff;display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:6px">${rows.map(r => `<div><img src="data:image/jpeg;base64,${fs.readFileSync(path.join(out, r.file)).toString('base64')}" style="width:100%;aspect-ratio:16/9;object-fit:cover;object-position:50% 52%;transform:scale(1);display:block"><div style="padding:2px 4px;color:${r.ok ? '#8dffc8' : '#ffb38a'}">${r.ok ? '✓' : '✗'} ${r.city} · ${r.trade}</div></div>`).join('')}</body>`);
  await sheet.screenshot({ path: path.join(out, '_总览.jpg'), type: 'jpeg', quality: 80, fullPage: true });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ rows, errs }, null, 1));
  console.log(`${rows.filter(r => r.ok).length}/${rows.length} 通过`, errs.length ? '页面报错：' + errs.join(' | ') : '无页面报错');
  await b.close(); process.exit(0);
})();
