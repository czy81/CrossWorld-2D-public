// 门牌总审查：各种屏幕尺寸 × 各个馆，查 ①门牌互相不叠 ②门牌都完整在屏幕里 ③不挡顶栏、馆名条、上一馆/下一馆 ④不盖住尽头的广告屏
// 每个馆查两遍：实际内容一遍，再把 10 个门牌都换成最长的名字（20 个字，注册时展示名称的上限）查一遍。要先开着万境2D（4400）。
// node tools/audit_doors.js        电脑和手机两种尺寸查全部馆，其余尺寸抽 8 个馆
// node tools/audit_doors.js all    每种尺寸都查全部馆（慢）
const path = require('path'), fs = require('fs');
const READY = JSON.parse((fs.readFileSync(path.join(__dirname, '..', 'js', 'arrive30.js'), 'utf8').match(/export const HALLS_READY = ({[^}]*})/) || [0, '{}'])[1].replace(/'/g, '"'));      // 其余 30 国里馆内已画好的首都（js/arrive30.js），一起查

const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms)), ALL = process.argv[2] === 'all';
const VIEWS = [['电脑 1440×810', 1440, 810, 1], ['手机横屏 812×375', 812, 375, 1], ['大屏 1920×1080', 1920, 1080], ['小笔记本 1280×720', 1280, 720], ['宽矮窗口 1575×474', 1575, 474], ['窄窗口 1000×800', 1000, 800], ['平板 1024×768', 1024, 768], ['小手机 667×375', 667, 375], ['大手机 932×430', 932, 430], ['超宽 2560×1080', 2560, 1080]];
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] }), report = {}, errs = [];
  for (const [name, w, h, full] of VIEWS) {
    const g = await br.newPage(); g.on('pageerror', e => errs.push(name + ': ' + e.message)); await g.setViewport({ width: w, height: h }); await g.goto('http://localhost:' + (process.env.WJ_PORT || 4400) + '/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 });
    const bad = []; let n = 0;
    for (const city of ['北京', '首尔', ...Object.keys(READY)]) {
      await g.evaluate(async c => { const G = window.__game; G.setCity(c); await G.goScene('atrium'); }, city); await wait(800);
      const T = await g.evaluate(() => window.__game.WORLD[window.__game.S.city].map(t => t.halls.length));
      let list = []; T.forEach((hn, ti) => { for (let hi = 0; hi < hn; hi++) list.push([ti, hi]); }); if (!full && !ALL) list = list.filter(([ti, hi]) => [0, 3, 6, 15].includes(ti));
      for (const [ti, hi] of list) {
        await g.evaluate((t, x) => window.__game.toHall(t, x), ti, hi); await g.waitForFunction((t, x) => window.__game.S.trade === t && window.__game.S.hall === x && window.__game.me && !window.__game.S.busy, { timeout: 30000 }, ti, hi); await wait(1100);
        for (const worst of [false, true]) {
          if (worst) { await g.evaluate(() => { document.querySelectorAll('#labels .lab.door').forEach(d => { const i = d.querySelector('i').outerHTML; d.classList.remove('empty'); d.innerHTML = i + '<span class="nm">万境国际文化艺术与工艺美术馆北京总店展销部</span>'; }); window.__restack(); }); await wait(500); }
          const r = await g.evaluate(() => { const G = window.__game, R = e => e.getBoundingClientRect(), hit = (a, b, t = 2) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > t && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > t, D = [...document.querySelectorAll('#labels .lab.door')].map(e => [e.textContent.slice(0, 2), R(e)]), o = [];
            if (D.length !== 10) o.push('门牌数 ' + D.length);
            for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) if (hit(D[i][1], D[j][1])) o.push('叠 ' + D[i][0] + '/' + D[j][0]);
            for (const [k, q] of D) if (q.left < 0 || q.right > innerWidth || q.top < 0 || q.bottom > innerHeight) o.push('出屏 ' + k);
            const ui = [...document.querySelectorAll('#top > *, #where, #hallNav button, #log, #mini')].filter(e => e.offsetParent && R(e).width > 0).map(R); for (const [k, q] of D) if (ui.some(u => hit(q, u))) o.push('挡界面 ' + k);
            const a = G.scene.d.adScreen; if (a) { const p = G.scene.toScreen(a.x, a.y), p2 = G.scene.toScreen(a.x + a.w, a.y + a.h), s = { left: p[0], top: p[1], right: p2[0], bottom: p2[1] }; for (const [k, q] of D) if (hit(q, s, 4)) o.push('盖广告屏 ' + k); }
            return { where: document.querySelector('#whereName').textContent, o }; });
          n++; if (r.o.length) bad.push(r.where + (worst ? '（最长名字）' : '') + '：' + r.o.join('、'));
        }
        if (!hi && ti === 3 && city === '首尔') await g.screenshot({ path: path.join(root, 'shots', '门牌审查', name.replace(/[ ×]/g, '_') + '_首尔美妆_最长名字.jpg'), type: 'jpeg', quality: 82 });
      }
    }
    report[name] = { checked: n, bad }; console.log(name, n, bad.length ? JSON.stringify(bad.slice(0, 6)) + (bad.length > 6 ? ' …共 ' + bad.length : '') : 'OK'); await g.close();
  }
  require('fs').writeFileSync(path.join(root, 'shots', '门牌审查', 'report.json'), JSON.stringify({ report, errs }, null, 1)); console.log('errs', JSON.stringify(errs)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
