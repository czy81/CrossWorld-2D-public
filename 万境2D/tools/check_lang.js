// 自查多语言（方案第一步的验收）：用韩文、英文、日文、中文各走一遍：形象工坊 → 天穹港 → 全息地球 → 落地广场 → 展馆（门牌）→ 展馆导览 → 展位 → 产品页 → 全屏信息 → 看原文 → 换回译文。
// 每一步把屏幕上看得到的字收起来：英文、韩文访客看到汉字就算漏翻（原文小字 [lang^=zh] 和印章字除外）；日文按「查不到译文的句子」算。
// 再在韩文里点右上角换成英文，看就地换字有没有问题。截图在 shots/多语言/。
// 用法：先开着万境2D（默认 4401，自查用的那份），node tools/check_lang.js [端口] [宽 高]
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), PORT = process.argv[2] || 4401, W = +process.argv[3] || 1440, H = +process.argv[4] || 810, OUT = path.join(root, 'shots', '多语言');
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const HAN = /[\u4e00-\u9fff]/;
async function seen(g) {       // 屏幕上看得到的字（跳过原文小字、印章、隐藏的）
  return g.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const n = w.currentNode, t = n.textContent.trim(); if (!t) continue; const el = n.parentElement;
      if (!el || el.closest('[lang^=zh],.seal,script,style,[hidden]')) continue; const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || r.bottom < 0 || r.top > innerHeight) continue; out.push(t); }
    document.querySelectorAll('input[placeholder]').forEach(i => i.offsetParent && out.push(i.placeholder)); return out; });
}
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required'] });
  const report = {};
  for (const lang of ['ko', 'en', 'ja', 'zh']) {
    const g = await b.newPage(), errs = [], han = new Set(); g.on('pageerror', e => errs.push(e.message)); await g.setViewport({ width: W, height: H });
    const look = async (step, shot) => { const s = await seen(g); if (lang === 'ko' || lang === 'en') s.filter(t => HAN.test(t)).forEach(t => han.add(step + '：' + t.slice(0, 60)));
      if (shot) await g.screenshot({ path: path.join(OUT, `${lang}_${shot}.jpg`), type: 'jpeg', quality: 80 }); };
    await g.goto(`http://localhost:${PORT}/?noshell&lang=${lang}`, { waitUntil: 'load' }); await g.waitForFunction('window.__game', { timeout: 20000 }); await wait(800);
    await look('形象工坊', '1_形象工坊');
    await g.evaluate(() => window.__game.start()); await g.waitForFunction('window.__game.me', { timeout: 20000 }); await wait(1200); await look('天穹港', '2_天穹港');
    await g.evaluate(() => window.__game.openGlobe()); await wait(500); await look('全息地球', '3_全息地球'); await g.evaluate(() => document.querySelector('#globe').hidden = true);
    await g.evaluate(() => window.__game.goScene('plaza')); await wait(1500); await look('落地广场');
    await g.evaluate(() => window.__game.goScene('atrium')); await wait(2000); await look('展馆', '4_展馆');
    await g.evaluate(() => window.__game.openHalls()); await wait(500); await look('展馆导览', '5_展馆导览'); await g.evaluate(() => document.querySelector('#globe').hidden = true);
    await g.evaluate(() => window.__game.enterBooth('tea')); await wait(3000); await look('展位', '6_展位');
    await g.evaluate(() => document.querySelector('#strip .info').click()); await wait(300); await look('公司介绍', '7_公司介绍'); await g.mouse.click(700, 500); await wait(200);
    await g.evaluate(() => { const g = window.__game, p = g.list.find(x => x.id === 'tea').products[0]; g.booth.select(p.id); g.booth.hooks.open(p); }); await wait(800); await look('产品页', '8_产品页');
    await g.click('.s3p[data-f="info"] h4'); await wait(500); await look('全屏信息', '9_全屏信息');
    const chip = await g.$('#full .fh .trc'); const r = { errs };
    if (chip) { r.chipText = await g.evaluate(e => e.textContent, chip); await chip.click(); await wait(400);
      r.origName = await g.$eval('#full .fh b', e => e.textContent); r.origLang = await g.$eval('#full .ff', e => e.getAttribute('lang')); await g.screenshot({ path: path.join(OUT, `${lang}_10_看原文.jpg`), type: 'jpeg', quality: 80 });
      await g.click('#full .fh .trc'); await wait(400); r.backName = await g.$eval('#full .fh b', e => e.textContent); }
    await g.click('#full .fx'); await wait(200); await g.click('.s3x'); await wait(200);
    r.search = await g.evaluate(async q => { const i = document.querySelector('#q'); i.value = q; i.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 100)); return [...document.querySelectorAll('#results button span')].map(s => s.textContent).slice(0, 3); }, { ko: '주니', en: 'teapot', ja: '急須', zh: '朱泥' }[lang]);
    if (lang === 'ko') {       // 就地换语言：韩文 → 英文
      await g.evaluate(() => document.querySelector('#btnLang').click()); await wait(300); await g.screenshot({ path: path.join(OUT, 'ko_11_语言面板.jpg'), type: 'jpeg', quality: 80 });
      await g.evaluate(() => document.querySelector('#panel [data-l="en"]').click()); await wait(3000);
      r.switched = await g.evaluate(() => ({ lang: document.documentElement.lang, booth: document.querySelector('.pane:not([hidden]) .sign span')?.childNodes[0]?.textContent, chip: document.querySelector('#langNow').textContent, strip: document.querySelector('#strip .info').textContent }));
      await g.screenshot({ path: path.join(OUT, 'ko_12_换成英文.jpg'), type: 'jpeg', quality: 80 });
    }
    r.missUI = await g.evaluate(() => [...window.__i18nMiss]); r.han = [...han]; report[lang] = r; await g.close();
  }
  console.log(JSON.stringify(report, null, 1)); await b.close(); process.exit(0);
})();
