// 清掉自查脚本留下的测试账号和测试展位。check_place / check_entry / check_fx 每跑一次会再建出固定的测试账号，跑完自查后再跑一次这个。
// 认定为测试的：企业名称或展示名称里有「自查」、或以「别家」开头的账号，和它们名下的展位；没有主人、来源是本机示例官网（localhost）的展位。
// 清之前先把三份数据文件和测试展位的上传文件夹备份到 备份\测试展位-时间\。data/booths.json 里的 10 家示例商家不动。
// node tools/clean_test.js        只列出来，不动
// node tools/clean_test.js go     备份并清掉（要先停掉 4400：服务把访客记录放在内存里，开着的话下次有人参观会把清掉的测试记录又写回去，所以 4400 在监听时 go 会拒绝执行）
const fs = require('fs'), path = require('path'), net = require('net');
const listening = () => new Promise(ok => { const s = net.connect(+process.env.PORT || 4400, '127.0.0.1'); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); });
(async () => {
if (process.argv[2] === 'go' && await listening()) { console.log('4400 还开着，先停掉万境2D再跑 go（开着的话访客记录会被写回去）。'); process.exit(1); }
const root = path.join(__dirname, '..'), D = f => path.join(root, 'data', f), GO = process.argv[2] === 'go';
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(D(f), 'utf8')); } catch { return d; } };
const M = read('merchants.json', { list: [] }), C = read('custom.json', { booths: {} }), V = read('visits.json', {});
const isTest = m => /自查/.test((m.company || '') + (m.display || '')) || /^别家/.test(m.display || '') || /^别家/.test(m.company || '');
const tm = M.list.filter(isTest), tid = new Set(tm.map(m => m.id)), byId = Object.fromEntries(M.list.map(m => [m.id, m]));
const tb = Object.values(C.booths).filter(b => b.owner ? tid.has(b.owner) : /^https?:\/\/localhost/.test(String(b.source || '')));
const keepB = Object.values(C.booths).filter(b => !tb.includes(b)), keepM = M.list.filter(m => !isTest(m));
console.log('测试账号 ' + tm.length + ' 个，留下 ' + keepM.length + ' 个');
console.log('测试展位 ' + tb.length + ' 个，留下 ' + keepB.length + ' 个：');
for (const b of tb) { const p = b.place || {}, m = byId[b.owner]; console.log('  ' + (p.city || '?') + ' · ' + (p.trade || '?') + ' · ' + ((p.hall || 0) + 1) + ' 馆 ' + String((p.slot || 0) + 1).padStart(2, '0') + ' 号  ' + (m ? m.display : '（无主，示例官网搭的）') + '  ' + b.id); }
for (const b of keepB) console.log('  留下：' + b.id + ' ' + ((byId[b.owner] || {}).display || ''));
if (!GO) { console.log('只是列出来，没有动。要清掉：node tools/clean_test.js go'); process.exit(0); }
const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13), bak = path.join(root, '..', '备份', '测试展位-' + stamp); fs.mkdirSync(path.join(bak, 'uploads'), { recursive: true });
for (const f of ['merchants.json', 'custom.json', 'visits.json']) if (fs.existsSync(D(f))) fs.copyFileSync(D(f), path.join(bak, f));
for (const b of tb) { delete C.booths[b.id]; delete V[b.id]; const up = path.join(root, 'assets', 'uploads', b.id); if (fs.existsSync(up)) fs.renameSync(up, path.join(bak, 'uploads', b.id));
  const mc = path.join(root, 'assets', 'merchants', b.id); if (fs.existsSync(mc)) { fs.mkdirSync(path.join(bak, 'merchants'), { recursive: true }); fs.renameSync(mc, path.join(bak, 'merchants', b.id)); } }      // 从官网搭出来的展位，图在 assets/merchants/<展位编号>
M.list = keepM;
fs.writeFileSync(D('custom.json'), JSON.stringify(C, null, 1)); fs.writeFileSync(D('merchants.json'), JSON.stringify(M, null, 1)); fs.writeFileSync(D('visits.json'), JSON.stringify(V));
console.log('已清掉。备份在 ' + bak);
})();
