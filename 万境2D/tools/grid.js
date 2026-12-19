// 出带网格的标注底图：node tools/grid.js assets/bg/xxx.jpg 名字
// 坐标系按 2000 宽算；出三张：整张、下半左、下半右（放大）。
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const root = path.join(__dirname, '..'), file = process.argv[2], name = process.argv[3] || 'g';
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files'] });
  const pg = await b.newPage(); const src = 'file:///' + path.join(root, file).split(path.sep).join('/');
  const quads = [[0, 0, 2000, 1141, 0.95], [0, 480, 1000, 1141, 1.9], [1000, 480, 2000, 1141, 1.9]];
  let i = 0;
  for (const [x0, y0, x1, y1, z] of quads) {
    let g = '';
    for (let x = Math.ceil(x0 / 50) * 50; x <= x1; x += 50) g += `<div style="position:absolute;left:${(x - x0) * z}px;top:0;bottom:0;border-left:1px solid rgba(0,255,255,${x % 100 ? .25 : .6})"></div><div style="position:absolute;left:${(x - x0) * z + 2}px;top:2px;font:11px Arial;color:#0ff;background:#000a">${x % 100 ? '' : x}</div>`;
    for (let y = Math.ceil(y0 / 50) * 50; y <= y1; y += 50) g += `<div style="position:absolute;top:${(y - y0) * z}px;left:0;right:0;border-top:1px solid rgba(255,255,0,${y % 100 ? .25 : .6})"></div><div style="position:absolute;top:${(y - y0) * z + 2}px;left:2px;font:11px Arial;color:#ff0;background:#000a">${y}</div>`;
    const W = Math.round((x1 - x0) * z), H = Math.round((y1 - y0) * z);
    fs.writeFileSync(path.join(root, 'tools', '_t.html'), `<body style="margin:0;background:#000"><div style="position:relative;width:${W}px;height:${H}px;overflow:hidden"><img src="${src}" style="position:absolute;width:${2000 * z}px;left:${-x0 * z}px;top:${-y0 * z}px">${g}</div>`);
    await pg.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await pg.goto('file:///' + path.join(root, 'tools', '_t.html').split(path.sep).join('/'), { waitUntil: 'load' });
    await pg.screenshot({ path: path.join(root, 'tools', `grid_${name}_${++i}.jpg`), type: 'jpeg', quality: 80 });
  }
  await b.close(); console.log('ok');
})();
