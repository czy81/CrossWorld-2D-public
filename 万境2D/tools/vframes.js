// 自查用：无界面浏览器打开一个视频，跳到几个时间点截图，并报时长和尺寸。
// node tools/vframes.js <视频相对 4400 根目录的路径> <输出前缀> 1 3 5 ...
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const [, , rel, prefix, ...ts] = process.argv;
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const pg = await b.newPage(); await pg.setViewport({ width: 1280, height: 720 });
  const src = 'http://localhost:4400/' + rel.split('/').map(encodeURIComponent).join('/');
  await pg.setContent(`<body style="margin:0;background:#000"><video id=v src="${src}" muted preload=auto style="width:1280px;height:720px;object-fit:contain"></video></body>`);
  const info = await pg.evaluate(() => new Promise((ok, no) => { const v = document.getElementById('v'); v.onloadedmetadata = () => ok({ d: v.duration, w: v.videoWidth, h: v.videoHeight }); v.onerror = () => no('video error ' + (v.error && v.error.code)); }));
  console.log('info', JSON.stringify(info));
  for (const t of ts.map(Number)) {
    await pg.evaluate(t => new Promise(ok => { const v = document.getElementById('v'); v.onseeked = () => setTimeout(ok, 150); v.currentTime = t; }), t);
    const out = path.join(__dirname, `${prefix}_${String(t).replace('.', '_')}.jpg`);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 80 }); console.log('shot', t, out);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
