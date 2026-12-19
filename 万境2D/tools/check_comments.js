// 自查：找「一行里 // 注释后面还跟着代码」的地方。这个项目很多代码是一行写好几句，在行中间加 // 注释，会把同一行后面的代码一起注释掉
// （2026-11-30 展馆导览的 × 关不掉就是这样来的）。行中间要加注释请用 /* */，或者把注释放到行尾。
// 找到的每一条都要人看一眼：注释里只是提到了代码（比如举例）的不算问题。  node tools/check_comments.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), up = path.join(root, '..', '布展系统');
const ls = (dir, ext) => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(ext)).map(f => path.join(dir, f)) : [];
const files = [...ls(path.join(root, 'js'), '.js'), ...ls(path.join(root, 'js', 'lang'), '.js'), ...ls(root, '.html'), path.join(root, 'server.js'), path.join(up, 'server.js'), ...ls(path.join(up, 'lib'), '.js')];
// 注释里像「还要执行的代码」的样子：给属性赋值、箭头函数、const/let/if/return 开头的语句、调用后面跟分号
const CODE = /(\.\w+\s*=\s*[^=\s]|=>\s*[\w({[]|(^|[;{}]\s*)(const|let|var|if|for|return|await)\b\s*[\w({[$]|\w\([^)]*\)\s*;\s*\S)/;
const BS = String.fromCharCode(92), bad = [];
for (const f of files) {
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
    let q = null, at = -1;      // 找不在字符串、网址里的 //
    for (let j = 0; j < line.length - 1; j++) { const c = line[j];
      if (q) { if (c === BS) j++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || c === '`') { q = c; continue; }
      if (c === '/' && line[j + 1] === '/' && line[j - 1] !== ':' && line[j - 1] !== BS) { at = j; break; } }
    if (at < 0 || !line.slice(0, at).trim()) return;      // 整行都是注释的不算
    const tail = line.slice(at + 2).replace(/`[^`]*`|'[^']*'|"[^"]*"|「[^」]*」|（[^）]*）/g, '');      // 注释里引号、括号中举的例子不算
    if (CODE.test(tail)) bad.push(path.relative(path.join(root, '..'), f) + ':' + (i + 1) + '  //' + line.slice(at + 2).slice(0, 200));
  });
}
console.log(JSON.stringify({ files: files.length, bad }, null, 1)); process.exit(bad.length ? 1 : 0);
