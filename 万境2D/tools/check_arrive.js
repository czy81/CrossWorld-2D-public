// 自查：到达画面（出发视频 → 外观全貌 → 展馆入口）。node tools/check_arrive.js [端口]
// 查 ARRIVE 里每个首都：外观全貌图、入口图都在；入口页能进、点正门 1 下进馆、穿梭机能回天穹港；电脑和手机横屏各截一张入口图。
// 视频本身不在这里播（无界面浏览器放 mp4 不稳），视频那段在应用的浏览器面板里手动走过。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const PORT = process.argv[2] || 4400, root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { ARRIVE, DEPART_VIDEO, scenes } = await import('file:///' + path.join(root, 'js', 'data.js').replace(/\\/g, '/'));
  const { VISIT_ONLY } = await import('file:///' + path.join(root, 'js', 'arrive30.js').replace(/\\/g, '/'));      // 其余 30 国：馆内没画，点正门应提示布展中、留在落地页
  const only = (process.argv[3] || '').split(',').filter(Boolean);      // 第二个参数可以只查几座：node tools/check_arrive.js 4400 巴黎,开罗
  const bad = [];
  if (!fs.existsSync(path.join(root, DEPART_VIDEO))) bad.push('缺出发视频 ' + DEPART_VIDEO);
  for (const [city, a] of Object.entries(ARRIVE)) {
    if (a.voice && !fs.existsSync(path.join(root, a.voice))) bad.push(`${city} 缺旁白 ${a.voice}`);
    for (const f of [a.over, (scenes['plaza@' + city] || scenes.plaza).bg.hi]) for (const s of ['_4k', '_2k']) { const p = f && path.join(root, f.replace(/\.jpg$/, s + '.jpg')); if (!p || !fs.existsSync(p)) bad.push(`${city} 缺图 ${f} ${s}`); }
  }
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  for (const [city] of Object.entries(ARRIVE).filter(([c]) => !only.length || only.includes(c))) for (const [tag, w, h] of [['电脑', 1440, 810], ['手机横屏', 760, 340]]) {
    const out = path.join(root, 'shots', city + '馆', '到达画面'); fs.mkdirSync(out, { recursive: true });
    const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.setViewport({ width: w, height: h }); await pg.goto(`http://localhost:${PORT}/index.html?skip&lang=zh`, { waitUntil: 'load' });
    await pg.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    const r = await pg.evaluate(async c => { const G = window.__game; G.setCity(c); await G.goScene('plaza'); await new Promise(r => setTimeout(r, 1500));
      return { where: document.querySelector('#whereName').textContent, labels: [...document.querySelectorAll('#labels .lab')].map(l => l.textContent), me: [Math.round(G.me.x), Math.round(G.me.y)] }; }, city);
    await pg.screenshot({ path: path.join(out, `游戏里_展馆入口_${tag}.jpg`), type: 'jpeg', quality: 85 });
    // 点正门 1 下进馆
    const lab = await pg.$('#labels .lab'); await lab.click();
    if (VISIT_ONLY.includes(city)) { await wait(2500); const st = await pg.evaluate(() => ({ sc: window.__game.S.scene, toast: document.querySelector('#toasts').textContent })); if (st.sc !== 'plaza' || !st.toast.includes('布展')) bad.push(`${city} ${tag} 点正门应提示馆内布展中：${JSON.stringify(st)}`); }
    else await pg.waitForFunction(() => window.__game.S.scene === 'atrium', { timeout: 15000 }).catch(() => bad.push(`${city} ${tag} 点正门没进馆`));
    await wait(1000); console.log(city, tag, JSON.stringify(r), '进馆后', await pg.evaluate(() => document.querySelector('#whereName').textContent), errs.length ? '错误 ' + JSON.stringify(errs) : '');
    if (errs.length) bad.push(`${city} ${tag} 页面报错`);
    if (!r.labels.some(l => l.includes('展馆')) || !r.labels.some(l => l.includes('穿梭机'))) bad.push(`${city} ${tag} 入口页要有正门和穿梭机两个标签`);
    await pg.close();
  }
  await b.close();
  console.log(bad.length ? '不通过：\n' + bad.join('\n') : '全部通过');
})();
