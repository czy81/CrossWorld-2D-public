// 自查：首尔、北京各 20 个行业馆都能进——画面能加载（4K 和 2K 两档文件都在）、人物在画面里、10 个空位名牌都在屏幕上、尽头有广告屏。
// 另外看展馆导览能不能放下二十多个行业、商家注册页能不能选到这些行业。要先开着万境2D（4400）。node tools/check_trades.js
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), H = 'http://localhost:' + (process.env.WJ_PORT || 4400);      // WJ_PORT=4410 可以查别的端口
const READY = JSON.parse((fs.readFileSync(path.join(__dirname, '..', 'js', 'arrive30.js'), 'utf8').match(/export const HALLS_READY = ({[^}]*})/) || [0, '{}'])[1].replace(/'/g, '"'));      // 其余 30 国里馆内已画好的首都（js/arrive30.js），一起查

(async () => {
  const out = { files: {}, bad: [] }, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  fs.mkdirSync(path.join(root, 'shots', '行业馆'), { recursive: true }); const shot = (n, p2) => { if (typeof n !== 'string') [n, p2] = [p2, n]; return p2.screenshot({ path: path.join(root, 'shots', '行业馆', n + '.jpg'), type: 'jpeg', quality: 82 }); };
  for (const c of ['K', 'C', ...Object.values(READY)]) for (let i = 1; i <= 20; i++) for (const r of ['4k', '2k']) { const f = path.join(root, 'assets', 'bg', 'h_' + c + String(i).padStart(2, '0') + '_' + r + '.jpg'); if (!fs.existsSync(f)) out.bad.push('缺文件 ' + path.basename(f)); }
  const g = await br.newPage(); g.on('pageerror', e => errs.push(e.message)); const PH = process.argv[2] === 'phone'; await g.setViewport(PH ? { width: 812, height: 375 } : { width: 1440, height: 810 }); await g.goto(H + '/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
  for (const city of ['首尔', '北京', ...Object.keys(READY)]) {
    await g.evaluate(async c => { const G = window.__game; G.setCity(c); await G.goScene('atrium'); }, city); await wait(900);
    const n = await g.evaluate(() => window.__game.WORLD[window.__game.S.city].length); out[city + '_行业数'] = n;
    await g.evaluate(() => window.__game.openHalls()); await wait(400); out[city + '_导览'] = await g.evaluate(() => { const b = document.querySelector('.gbox').getBoundingClientRect(), l = document.querySelector('.gdl'); return { fits: b.top >= 0 && b.bottom <= innerHeight, trades: l.querySelectorAll('[data-t]').length, scrolls: l.scrollHeight > l.clientHeight }; }); await shot(g, city + '_展馆导览'); await g.evaluate(() => { document.querySelector('#globe').hidden = true; });
    for (let ti = n - 20; ti < n; ti++) {
      await g.evaluate(t => window.__game.toHall(t, 0), ti); await g.waitForFunction(t => window.__game.S.trade === t && window.__game.me && !window.__game.S.busy, { timeout: 30000 }, ti); await wait(2000);
      const r = await g.evaluate(() => { const G = window.__game, top = G.scene.toScreen(G.me.x, G.me.y - G.scene.heightAt(G.me.y)), feet = G.scene.toScreen(G.me.x, G.me.y), on = e => { const q = e.getBoundingClientRect(); return q.right > 0 && q.left < innerWidth && q.bottom > 0 && q.top < innerHeight; };
        return { where: document.querySelector('#whereName').textContent, bg: G.scene.d.bg.hi, doors: document.querySelectorAll('#labels .lab.door').length, doorsOn: [...document.querySelectorAll('#labels .lab.door')].filter(on).length, meVisible: top[1] >= 0 && feet[1] <= innerHeight, mePx: Math.round(feet[1] - top[1]), ad: !!G.scene.d.adScreen, overlap: (() => { const L = [...document.querySelectorAll('#labels .lab.door')].map(e => [e.textContent.slice(0, 2), e.getBoundingClientRect()]), o = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i][1], b = L[j][1]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) o.push(L[i][0] + '/' + L[j][0]); } return o.join(' '); })() }; });
      if (r.overlap) (out.overlap = out.overlap || []).push(r.bg.slice(-9, -4) + ' ' + r.overlap);
      if (r.doors !== 10 || r.doorsOn !== 10 || !r.meVisible || !r.ad) out.bad.push(JSON.stringify(r));
      if ([1, 7, 20].includes(ti - (n - 20) + 1)) await shot(g, (PH ? '手机_' : '') + city + '_' + String(ti - (n - 20) + 1).padStart(2, '0') + '_' + r.bg.slice(-9, -4));
      out.files[r.bg] = r.where;
    }
  }
  out.halls = Object.keys(out.files).length; delete out.files;
  // 商家注册页：城市选首尔，行业下拉里有这些行业
  const m = await br.newPage(); await m.goto(H + '/merchant.html?city=' + encodeURIComponent('首尔'), { waitUntil: 'load' }); await wait(1500); out.注册页行业数 = await m.$$eval('#rt option', o => o.length).catch(() => 'no #rt');
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
