// 自查：展位骨架的陈列位。给每张骨架的每个位子都摆上一件示例产品，截图存到 shots/骨架_摆满/，人看位置准不准；
// 同时核对：每个位子都画出来了、没有画到图外面、同一规格每一类都有、按件数推荐的规格摆得下。要先开着万境2D。
// node tools/check_sizes.js [端口=4400] [只看这几张，如 S1 M3 XL5]
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '骨架_摆满'), port = process.argv[2] || '4400', only = process.argv.slice(3); fs.mkdirSync(dir, { recursive: true });
(async () => {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' }), pg = await br.newPage(), errs = [], bad = [], out = {}; pg.on('pageerror', e => errs.push(e.message));
  await pg.setViewport({ width: 1792, height: 1024 }); await pg.goto(`http://localhost:${port}/merchant.html`, { waitUntil: 'load' });
  const info = await pg.evaluate(async () => { const m = await import('/js/skeletons.js'); return { ids: Object.keys(m.SKELETONS), by: m.BY_SIZE, n: Object.fromEntries(Object.values(m.SKELETONS).map(s => [s.id, m.slotCount(s)])), rec: [3, 10, 11, 25, 26, 33, 60].map(n => [n, [1, 2, 3, 4, 5].map(k => { const z = m.sizeFor(n, k); return [z + k, m.slotCount(m.SKELETONS[z + k])]; })]) }; });
  out.count = info.n; out.bySize = info.by;
  for (const z of ['S', 'M', 'L', 'XL']) if (info.by[z].length !== 5) bad.push(z + ' 规格不是 5 张');
  for (const [n, list] of info.rec) for (const [id, cap] of list) if (cap < n && !id.startsWith('XL')) bad.push(`${n} 件推荐了 ${id}，只有 ${cap} 个位子`);
  const base = (await (await fetch(`http://localhost:${port}/api/booths`)).json()).find(b => b.id === 'tea');
  for (const id of info.ids.filter(k => !only.length || only.includes(k))) {
    const r = await pg.evaluate(async (id, base) => { const { Booth } = await import('/js/booth.js'), m = await import('/js/skeletons.js'), sk = m.SKELETONS[id], slots = Object.keys(sk.slots);
      const products = slots.map((s, i) => ({ ...base.products[i % base.products.length], id: 'q' + i })), d = { ...base, id: 'sizecheck', skeleton: sk.img, photo: null, pins: [], products, placement: slots.map((s, i) => ({ slot: s, pid: 'q' + i })), company: { ...base.company, name: id + ' · ' + sk.name + ' · ' + slots.length + ' 个位子' } };
      document.body.innerHTML = '<div id="t" style="position:fixed;inset:0;background:#000"><div class="pane" id="p"></div></div>'; const v = new Booth(document.querySelector('#p'), d, { open() {}, company() {} }); await v.build(); v.layout(); await new Promise(r => setTimeout(r, 400));
      const box = v.box.getBoundingClientRect(), k = v.k, pr = [...v.box.querySelectorAll('.prod')].map(e => { const b = e.getBoundingClientRect(); return [(b.left - box.left) / k, (b.top - box.top) / k, (b.right - box.left) / k, (b.bottom - box.top) / k]; });
      return { slots: slots.length, drawn: pr.length, out: pr.filter(b => b[0] < 0 || b[1] < 150 || b[2] > 1792 || b[3] > 1024).length, errs: v.report.filter(x => x.err).length, sign: !!v.box.querySelector('.sign') }; }, id, base);
    out[id] = r; if (r.drawn !== r.slots || r.out || r.errs) bad.push(id + ' 有位子没画出来或画到了图外');
    await pg.screenshot({ path: path.join(dir, id + '.jpg'), type: 'jpeg', quality: 84 }); }
  console.log(JSON.stringify({ out, errs, bad })); await br.close(); process.exit(bad.length || errs.length ? 1 : 0);
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
