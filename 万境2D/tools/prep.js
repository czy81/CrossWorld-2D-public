// 素材准备：缩小背景图、头像；出带网格的标注底图
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..');
const url = p => 'file:///' + p.split(path.sep).join('/');
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage();
  async function shot(html, w, h, out, q = 86) {
    await pg.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    fs.writeFileSync(path.join(root, 'tools', '_t.html'), '<body style="margin:0;background:#000">' + html);
    await pg.goto(url(path.join(root, 'tools', '_t.html')), { waitUntil: 'load' });
    await pg.screenshot({ path: out, type: out.endsWith('.png') ? 'png' : 'jpeg', ...(out.endsWith('.png') ? {} : { quality: q }) });
  }
  const bg = url(path.join(root, 'assets', 'bg', 'atrium_4k.jpg'));
  await shot(`<img src="${bg}" style="width:2048px;display:block">`, 2048, 1168, path.join(root, 'assets', 'bg', 'atrium_2k.jpg'), 84);
  // 头像
  const faces = ['A01', 'A02', 'A03', 'A04', 'A05', 'A08', 'A12', 'A13'];
  for (const f of faces) {
    const src = url(path.join(root, '..', 'demo出图', '第一批', f + '_正面脸部图.png'));
    await shot(`<div style="width:320px;height:320px;overflow:hidden"><img src="${src}" style="width:320px;height:320px;object-fit:cover;object-position:50% 22%"></div>`, 320, 320, path.join(root, 'assets', 'faces', f + '.jpg'), 88);
  }
  // 标注底图：2000 宽坐标系，网格每 50
  const quads = [[0, 560, 1000, 1141], [1000, 560, 2000, 1141], [0, 0, 2000, 1141]];
  let i = 0;
  for (const [x0, y0, x1, y1] of quads) {
    const z = i < 2 ? 1.9 : 0.95; let g = '';
    for (let x = Math.ceil(x0 / 50) * 50; x <= x1; x += 50) g += `<div style="position:absolute;left:${(x - x0) * z}px;top:0;bottom:0;border-left:1px solid rgba(0,255,255,${x % 100 ? .25 : .6})"></div><div style="position:absolute;left:${(x - x0) * z + 2}px;top:2px;font:11px Arial;color:#0ff;background:#000a">${x % 100 ? '' : x}</div>`;
    for (let y = Math.ceil(y0 / 50) * 50; y <= y1; y += 50) g += `<div style="position:absolute;top:${(y - y0) * z}px;left:0;right:0;border-top:1px solid rgba(255,255,0,${y % 100 ? .25 : .6})"></div><div style="position:absolute;top:${(y - y0) * z + 2}px;left:2px;font:11px Arial;color:#ff0;background:#000a">${y}</div>`;
    await shot(`<div style="position:relative;width:${(x1 - x0) * z}px;height:${(y1 - y0) * z}px;overflow:hidden"><img src="${bg}" style="position:absolute;width:${2000 * z}px;left:${-x0 * z}px;top:${-y0 * z}px">${g}</div>`, Math.round((x1 - x0) * z), Math.round((y1 - y0) * z), path.join(root, 'tools', `grid${++i}.jpg`), 80);
  }
  await b.close();
})();
