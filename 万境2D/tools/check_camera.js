// 自查：镜头贴着画面顶部。每个场景进去时、人物往里走以后，画面最顶上都看得到（镜头 y = 0），人物也在屏幕里；
// 只有人物走到屏幕底下时镜头才往下挪，并且刚好露出脚。要先开着万境2D（4400）。node tools/check_camera.js
const path = require('path');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = {}, errs = [], br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const [tag, w, h] of [['宽屏1920x945', 1920, 945], ['手机812x375', 812, 375], ['普通1440x810', 1440, 810]]) {
    const g = await br.newPage(); g.on('pageerror', e => errs.push(tag + ': ' + e.message)); await g.setViewport({ width: w, height: h });
    await g.goto('http://localhost:4400/?skip&noshell&res=2k', { waitUntil: 'load' }); await g.waitForFunction('window.__game && window.__game.me', { timeout: 30000 }); await wait(600);
    const state = () => g.evaluate(() => { const G = window.__game, s = G.scene, f = s.toScreen(G.me.x, G.me.y), t = s.toScreen(G.me.x, G.me.y - s.heightAt(G.me.y)); const labs = [...document.querySelectorAll('#labels .lab')].map(e => e.getBoundingClientRect()).filter(q => q.width > 0);
      return { camY: Math.round(s.cam.y), meVisible: t[1] >= -2 && f[1] <= innerHeight + 2, labelsCutAtTop: labs.filter(q => q.top < 0).length }; });
    const rows = [];
    for (const [name, city, sc, tr] of [['天穹港', '北京', 'hall'], ['北京广场', '北京', 'plaza'], ['北京主中庭', '北京', 'atrium', 0], ['首尔广场', '首尔', 'plaza'], ['首尔主展馆', '首尔', 'atrium', 0], ['首尔护肤品馆', '首尔', 'atrium', 1], ['首尔医疗器械馆', '首尔', 'atrium', 2]]) {
      await g.evaluate(async (city, sc, tr) => { const G = window.__game; G.setCity(city); if (tr != null) G.S.trade = tr; await G.goScene(sc); }, city, sc, tr); await wait(900); const a = await state();
      // 往里走（走到可走范围里最靠上的地方），再走到最靠下的地方
      const walk = async top => { await g.evaluate(top => { const G = window.__game, ys = G.scene.d.walk.map(p => p[1]), y = top ? Math.min(...ys) + 12 : Math.max(...ys) - 8, p = G.scene.nav.nearest([G.me.x, y]); G.scene.pan.user = false; G.scene.walkTo(p); }, top); await g.waitForFunction('!window.__game.me.moving', { timeout: 30000 }).catch(() => {}); await wait(900); return state(); };
      const b = await walk(true); if (tag.startsWith('宽屏') && name === '首尔广场') await g.screenshot({ path: path.join(root, 'shots', '镜头贴顶_首尔广场_人物走到里面.jpg'), type: 'jpeg', quality: 82 });
      const c = await walk(false); if (tag.startsWith('宽屏') && name === '首尔广场') await g.screenshot({ path: path.join(root, 'shots', '镜头贴顶_首尔广场_人物走到最下面.jpg'), type: 'jpeg', quality: 82 });
      rows.push(`${name}: 进场 camY=${a.camY} 人物${a.meVisible ? '在' : '不在'}屏幕里 顶上被切的字=${a.labelsCutAtTop} | 往里走 camY=${b.camY} 人物${b.meVisible ? '在' : '不在'} 被切=${b.labelsCutAtTop} | 走到最下 camY=${c.camY} 人物${c.meVisible ? '在' : '不在'}`); }
    out[tag] = rows; await g.close(); }
  console.log(JSON.stringify({ out, errs }, null, 1)); await br.close(); process.exit(0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
