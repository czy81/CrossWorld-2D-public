// 把全部自查脚本挨个跑一遍，每个的输出存到 shots/自查结果/，最后列一张表。要先开着万境2D（4400）和布展台（4300）。
// 判「没过」的条件：退出码不是 0、输出里有 FAILED、errs 不是空的、bad 不是空的。别的要人看输出。跑完用 clean_test.js 清测试展位。
// node tools/run_all_checks.js            全部
// node tools/run_all_checks.js merchant   只跑名字里带这个词的
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'shots', '自查结果'); fs.mkdirSync(dir, { recursive: true });
const LIST = [['check_comments'], ['check_trades'], ['check_trades', 'phone'], ['check_nav'], ['check_seoul'], ['check_camera'], ['check_phone'], ['check_stage'], ['check_ad'], ['check_lang'], ['check_cards'], ['check_scan'], ['check_pick'],
  ['check_entry'], ['check_place'], ['check_fx'], ['check_skeletons', '4400', '4400'], ['check_sizes'], ['check_where'], ['check_merchant'], ['check_buildflow'], ['check_flight'], ['check_takeoff'], ['check_arrive'], ['check_adreel'], ['audit_doors']];
const only = process.argv[2], rows = [];
for (const [name, ...args] of LIST) { const tag = name + (args.length && name !== 'check_skeletons' ? '_' + args.join('_') : ''); if (only && !tag.includes(only)) continue; if (!fs.existsSync(path.join(__dirname, name + '.js'))) continue;
  const t0 = Date.now(), r = spawnSync('node', [path.join(__dirname, name + '.js'), ...args], { cwd: root, encoding: 'utf8', timeout: 900000, maxBuffer: 64e6 }), out = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(dir, tag + '.txt'), out);
  const flat = out.replace(/\s+/g, ''), errs = (flat.match(/"errs":\[(.*?)\]/g) || []).some(x => x !== '"errs":[]'), bad = (flat.match(/"bad":\[(.*?)\]/g) || []).some(x => x !== '"bad":[]'), failed = /FAILED/.test(out);
  const ok = r.status === 0 && !failed && !errs && !bad && !r.error;
  rows.push({ tag, ok, sec: Math.round((Date.now() - t0) / 1000), why: [r.status !== 0 && '退出码 ' + r.status, r.error && String(r.error.message).slice(0, 60), failed && (out.match(/FAILED.*/) || [''])[0].slice(0, 120), errs && 'errs 不空', bad && 'bad 不空'].filter(Boolean).join('；') });
  console.log((ok ? '过   ' : '没过 ') + tag + '  ' + rows[rows.length - 1].sec + ' 秒  ' + rows[rows.length - 1].why); }
fs.writeFileSync(path.join(dir, '_汇总.json'), JSON.stringify(rows, null, 1));
console.log('共 ' + rows.length + ' 项，过 ' + rows.filter(r => r.ok).length + '，没过 ' + rows.filter(r => !r.ok).length);
