// 商家布展：① 贴官网链接自动搭好 ② 在展位上直接改（拖产品、换图、加视频、改字）③ 提交发布。改了就存。
import { Booth } from './booth.js';
import { SKELETONS, skeletonOf, SIZES, SIZE_NAME, BY_SIZE, BRAND_BY_SIZE, slotCount, kindOf, kindOfTrade, sizeFor, place } from './skeletons.js';
import { scenes, DOOR_PINS, DOOR_SCALE } from './data.js';
const $ = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms));
let B = null, view = null, sel = null, saveT = null, justDragged = false, ME = null;
let skTab = null;      // 骨架选择里现在翻到哪个规格
let JOB = null, FILL = false;      // JOB：正在读官网；FILL：产品正在一件件读进展位（这时候不能改、不存，免得把刚读进来的盖掉）
// 从展馆里点空位过来的：网址里带着想订的城市、行业、馆、位子
const qp = new URLSearchParams(location.search); let WANT = qp.get('city') ? { city: qp.get('city'), trade: qp.get('trade'), sub: qp.get('sub') || '', hall: +qp.get('hall') || 0, slot: qp.has('slot') ? +qp.get('slot') : null } : null;

const tradeName = p => p.trade + (p.sub ? ' · ' + p.sub : '');       // 行业 + 小项（食品饮料 · 酒水）
const placeName = p => `${p.city} · ${tradeName(p)} · ${p.hall + 1} 馆 · ${String(p.slot + 1).padStart(2, '0')} 号位`;
async function moveToWanted() {
  if (!WANT || WANT.slot == null || !WANT.trade) return;
  if (!B) { if (!$('#pick').hidden) msg('你有好几个展位。在左下角「我的展位」里选一个，选了就挪到刚才点的位子。', 'ok'); return; }
  const w = WANT, old = B.place; WANT = null;
  if (old && old.city === w.city && old.trade === w.trade && (old.sub || '') === (w.sub || '') && old.hall === w.hall && old.slot === w.slot) return;
  const r = await (await api('/api/place', { method: 'POST', body: JSON.stringify({ id: B.id, ...w }) })).json();
  if (!r.ok) { await openPlace(w); return msg('你点的那个位子订不了（' + r.error + '）。在右边另选一个绿色的空位。', 'warn'); }
  B.place = r.place; B.trade = w.trade; side();
  msg('展位已经挪到你刚才点的位子：' + placeName(r.place) + '。' + (old ? ' <u id="mvBack" style="cursor:pointer">挪回原来的位子</u>' : ''), 'ok');
  const back = $('#mvBack'); if (back) back.onclick = async () => { const q = await (await api('/api/place', { method: 'POST', body: JSON.stringify({ id: B.id, ...old }) })).json(); if (q.ok) { B.place = q.place; B.trade = old.trade; side(); msg('已挪回：' + placeName(q.place) + '。', 'ok'); } else msg('原来的位子挪不回去了（' + q.error + '）。点「换位置」另选。', 'warn'); };
}
async function takeWanted() { if (!WANT || WANT.slot == null || !WANT.trade || !B) return; const w = WANT; WANT = null; const r = await (await api('/api/place', { method: 'POST', body: JSON.stringify({ id: B.id, ...w }) })).json(); if (r.ok) { B.place = r.place; B.trade = w.trade; side(); } else msg('你点的那个位子订不了（' + r.error + '），先排在了别的空位，可以点「换位置」再选。', 'warn'); }
const STAGE = { read: '读网站', company: '认公司', products: '找产品' };
const recFor = n => sizeFor(Math.max(1, n), kindOf(skeletonOf(B.skeleton)));      // 按件数推荐规格：同一类骨架里，从小到大第一个摆得下的
const api = (url, opt = {}) => fetch(url, { ...opt, headers: { ...(opt.headers || {}), 'X-Merchant': localStorage.wjMerchant || '' } });      // 带上登录凭证

// ---------- ① 贴链接
let urlT; $('#url').addEventListener('input', () => { clearTimeout(urlT); const u = $('#url').value.trim(); if (/^https?:\/\/\S{4,}/.test(u)) urlT = setTimeout(() => build(u), 500); });
// 分两步：先出产品清单（十几秒），全屏给商家勾；勾完只读勾中的，读一件往展位里放一件。放进现在开着的展位，没开着才新建。
const stepHtml = j => { const last = {}; for (const s of j.steps || []) last[s.stage] = s; return Object.keys(last).map(k => `<span class="${last[k].state === 'done' ? 'done' : 'run'}">${last[k].state === 'done' ? '✓' : '…'} ${STAGE[k] || k}${last[k].note ? '：' + esc(last[k].note) : ''}</span>`).join(''); };
const failMsg = j => msg(esc(j.message) + (j.advice && j.advice.length ? '<br>' + j.advice.map(esc).join('<br>') : '') + '<br>也可以不用官网：点左下角「从空展位开始」，直接上传图片。', 'bad');
async function build(url) {
  if (JOB) return; JOB = { url }; msg('', ''); $('#steps').innerHTML = '<span class="run">正在打开官网找产品，一般十几秒…</span>';
  try {
    const r = await (await api('/api/build', { method: 'POST', body: JSON.stringify({ url }) })).json(); if (!r.ok) return msg(r.error, 'bad');
    const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);
    for (;;) { await wait(700); const j = await (await fetch('/api/build/' + r.id)).json();
      if (j.state === 'fail') { $('#steps').innerHTML = stepHtml(j); return failMsg(j); }
      if (j.state === 'run') { $('#steps').innerHTML = stepHtml(j) + `<span>${sec()} 秒</span>`; continue; }
      if (!j.candidates) { if (j.boothId) await load(j.boothId); return msg('展位搭好了。（读官网的服务还是旧版，重启 4400 和 4300 以后才有勾选产品这一步。）', 'warn'); }      // 页面比服务新（服务还没重启）：老服务直接回 done、不带清单，照老办法打开展位
      $('#steps').innerHTML = `<span class="done">✓ 找到 ${j.candidates.length} 件产品</span>`;
      const keys = await pickProducts(j); if (!keys) { $('#steps').innerHTML = ''; return msg('这次没有布展。想再来，把链接重新贴一次。', 'warn'); }
      const s = await (await api(`/api/build/${r.id}/pick`, { method: 'POST', body: JSON.stringify({ keys, booth: B ? B.id : '' }) })).json(); if (!s.ok) return msg(esc(s.error), 'bad');
      return await fill(r.id, sec);
    }
  } catch (e) { msg('读官网时连接断了，请再贴一次。', 'bad'); } finally { JOB = null; FILL = false; }
}
async function fill(id, sec) {
  FILL = true; clearTimeout(saveT); $('#ed').hidden = true; sel = null; msg('正在一件件读选中的产品，读一件摆一件。读完之前先别改展位。', 'warn'); let shown = -1, drawn = 0;
  for (;;) { await wait(800); const j = await (await fetch('/api/build/' + id)).json(), rd = j.reading;
    $('#steps').innerHTML = `<span class="${j.state === 'run' ? 'run' : 'done'}">${j.state === 'run' ? '…' : '✓'} 读产品 ${rd ? rd.n : 0} / ${j.total}${rd && j.state === 'run' ? '：' + esc(rd.name) : ''}</span><span class="done">已摆进展位 ${j.n} 件</span><span>${sec()} 秒</span>`;
    if (j.boothId && (j.state !== 'run' || (j.n !== shown && Date.now() - drawn > 2500))) { shown = j.n; drawn = Date.now(); await load(j.boothId); }
    if (j.state === 'fail') return failMsg(j);
    if (j.state === 'done') { FILL = false; marks(); await takeWanted(); const sk = j.skipped || [], rec = recFor(B.products.length);
      return msg(`展位搭好了：这次摆进 ${j.n} 件${j.had ? `，另有 ${j.had} 件展位里本来就有` : ''}，用时 ${sec()} 秒。` + (sk.length ? `<br><span class="warn">${sk.length} 件没读出来：${sk.slice(0, 4).map(x => esc(x.name)).join('、')}${sk.length > 4 ? ' 等' : ''}。</span>` : '') + (j.unplaced ? `<br><span class="warn">这张展位的位子摆满了，${j.unplaced} 件在底下一排。按 ${B.products.length} 件算要 ${rec} 规格：在左边「展位大小和骨架」里换。</span>` : '') + (j.warn ? `<br><span class="warn">${esc(j.warn)}</span>` : '') + '<br>现在是草稿，访客看不到。看一眼右边，没问题就点「提交发布」。', 'ok'); } }
}
// 全屏勾选：默认全部打钩，点一下去掉。顶上实时算件数和推荐的展位规格。点「用这 N 件布展」1 下开始。
function pickProducts(j) { return new Promise(done => {
  const e = $('#pk'), C = j.candidates, on = new Set(C.map(c => c.key)), fresh = !B || (!B.products.length && !B.photo), kind = B ? kindOf(skeletonOf(B.skeleton)) : kindOfTrade(ME && ME.trade), free = fresh ? 0 : slotCount(skeletonOf(B.skeleton)) - new Set(B.placement.map(x => x.slot)).size;      // 空展位：按勾的件数自动配规格；已经有产品的展位：不换骨架，往空位上加
  e.innerHTML = `<div class="hd"><h2>${esc(j.company || '官网')} · 找到 ${C.length} 件产品</h2><span class="mut">打钩的会摆上展位，不要的点一下去掉。</span><span class="sp"></span><span class="b s" id="pkAll">全选</span><span class="b s" id="pkNone">全不选</span><span class="b s" id="pkX">不布展了</span><span class="b p" id="pkGo"></span></div><div id="pkTip"></div>
    <div id="pkGrid">${C.map(c => `<div class="pc on" data-k="${esc(c.key)}"><div class="ph">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : '没有小图'}</div><div class="nm">${esc(c.name)}</div><i class="ck">✓</i>${c.sure ? '' : '<span class="un">可能不是产品</span>'}</div>`).join('')}</div>`;
  const draw = () => { const n = on.size, rec = sizeFor(Math.max(1, n), kind), cap = fresh ? slotCount(SKELETONS[rec + kind] || skeletonOf('')) : free; $('#pkGo').textContent = n ? `用这 ${n} 件布展` : '先勾一件'; $('#pkGo').classList.toggle('off', !n);
    $('#pkTip').innerHTML = `已选 <b>${n}</b> 件 · ` + (fresh ? `展位用 <b>${SIZE_NAME[rec]}</b> 规格（${cap} 个位子，搭好后可以换）` : `加进现在的展位（还有 ${Math.max(0, cap)} 个空位）`) + (n > 60 ? ' <span class="warn">一次最多读 60 件，多出的不会读。</span>' : n > cap ? ` <span class="warn">多出的 ${n - Math.max(0, cap)} 件会先放在底下一排、摆不出来。${fresh ? '想每件都摆出来，少选几件。' : '搭好后在「展位大小和骨架」里换大一号。'}</span>` : ' <span class="ok">每一件都摆得出来。</span>'); };
  const close = v => { e.hidden = true; e.innerHTML = ''; document.removeEventListener('keydown', key); done(v); }, key = ev => { if (ev.key === 'Escape') close(null); };
  $('#pkGrid').onclick = ev => { const c = ev.target.closest('.pc'); if (!c) return; const k = c.dataset.k; if (on.has(k)) on.delete(k); else on.add(k); c.classList.toggle('on', on.has(k)); draw(); };
  const all = v => { on.clear(); if (v) C.forEach(c => on.add(c.key)); e.querySelectorAll('.pc').forEach(c => c.classList.toggle('on', v)); draw(); };
  $('#pkAll').onclick = () => all(true); $('#pkNone').onclick = () => all(false); $('#pkX').onclick = () => close(null);
  $('#pkGo').onclick = () => { if (on.size) close(C.filter(c => on.has(c.key)).map(c => c.key)); };      // 照官网的顺序交回去
  document.addEventListener('keydown', key); draw(); e.hidden = false; }); }
function msg(t, c) { const e = $('#msg'); e.className = c; e.innerHTML = t; }

// ---------- 读一个展位进来
async function load(id) {
  const r = await (await api('/api/mybooth?id=' + encodeURIComponent(id), { cache: 'no-store' })).json(); if (!r.ok) return msg('没找到这个展位', 'bad'); B = r.booth;
  delete B.isNew; skTab = null; $('#empty')?.remove(); $('#info').hidden = false; $('#tray').hidden = false; $('#cname').value = B.company.name; $('#cslogan').value = B.company.slogan || '';
  const oldPane = $('#bw').querySelector('.pane'), el = document.createElement('div'); el.className = 'pane'; el.style.visibility = 'hidden'; $('#bw').append(el);      // 新画面搭好再换上去，读一件摆一件的时候不会闪
  const v = new Booth(el, B, { open: (p, slot) => { if (!justDragged && !FILL) edit(p, slot); }, company: () => $('#cname').focus() }); await v.build(); oldPane?.remove(); el.style.visibility = ''; view = v; view.layout(); marks(); side(); tray(); $('#place').hidden = true; history.replaceState(null, '', '?b=' + id + location.hash); $('#cards').hidden = true; cardCount(); if (location.hash === '#cards') openCardBox();
}
function side() {
  if (B.regNoFound && !$('#regno').value.trim()) { $('#regno').value = B.regNoFound; $('#regTip').textContent = '这个号是从官网页脚读到的，请核对；不对就改。'; }
  const cur = skeletonOf(B.skeleton), rec = recFor(B.products.length); if (!skTab || !BY_SIZE[skTab].length) skTab = BY_SIZE[cur.size] && BY_SIZE[cur.size].length ? cur.size : 'L';
  $('#skSize').innerHTML = SIZES.filter(z => BY_SIZE[z].length).map(z => `<span class="b s ${z === skTab ? 'on' : ''}" data-z="${z}">${SIZE_NAME[z]}${B.products.length && z === rec ? '<i>推荐</i>' : ''}</span>`).join('');
  const liquor = B.place && B.place.trade === '食品饮料' && B.place.sub === '酒水';      /* 酒水的展位：四大名酒的品牌展位排在最前面 */
  $('#skPick').innerHTML = (liquor ? BRAND_BY_SIZE[skTab] : []).concat(BY_SIZE[skTab]).map(k => `<img data-sk="${k}" class="${k === cur.id ? 'on' : ''}" src="${SKELETONS[k].img}" title="${SKELETONS[k].name} · ${slotCount(SKELETONS[k])} 个位子" alt="${SKELETONS[k].name}">`).join('');
  $('#skName').textContent = `现在用的：${SIZE_NAME[cur.size] || 'L 大型'} · ${cur.name} · ${slotCount(cur)} 个位子`; $('#skBox').hidden = !!(B.photo && B.photo.src);
  const FX = !!(B.photo && B.photo.src); $('#fxBtn').textContent = FX ? '换一张布展效果图' : '上传布展效果图，自动布展'; $('#fxOff').hidden = !FX;
  $('#fxTip').textContent = FX ? `现在展位用的是你的效果图。访客从底下一排点产品；想让图上的产品能直接点，把底下的产品拖到图上它所在的位置（已钉 ${(B.pins || []).length} 件）。` : '传一张做好的展位效果图（jpg、png），展位马上换成这张图，不用再一件件摆。';
  const P = B.place; $('#placeTxt').innerHTML = P ? `<b>${esc(P.city)} · ${esc(tradeName(P))}</b> · ${P.hall + 1} 馆 · ${P.slot < 5 ? '左' : '右'}侧 ${String(P.slot + 1).padStart(2, '0')} 号位` : '<span class="warn">还没有排位置</span>';
  $('#sum').textContent = (B.products.length ? `按 ${B.products.length} 件算，推荐 ${rec} 规格展位。` : '') + `${B.products.length} 件产品 · ${B.products.reduce((n, p) => n + p.images.length, 0)} 张图 · ${B.products.filter(p => p.video).length} 段视频 · ` + (FX ? `效果图上钉了 ${(B.pins || []).length} 件` : `摆了 ${B.placement.length} 个位`);
  $('#issues').innerHTML = (B.issues || []).length ? '<h4 class="warn">拿不准的几处</h4>' + B.issues.map(i => `<div class="mut">· ${esc(i.text)}</div>`).join('') : '';
  const v = B.verify, st = v && v.status; $('#pub').textContent = st === 'pass' ? '已上线（改动即时生效）' : st === 'review' ? '人工核对中 · 可以继续改' : st === 'fail' ? '改好了，重新提交' : '提交发布'; const GP = B.place; $('#go').href = GP ? '/?skip&' + new URLSearchParams({ city: GP.city, trade: GP.trade, sub: GP.sub || '', hall: GP.hall, booth: B.id }) : '/?skip';      // 进展位看：落在自己展位所在的那个馆，并直接进这个展位（没上线的也能自己预览）
  const MARK = { true: ['ok', '✓'], false: ['bad', '✗'], null: ['warn', '？'], undefined: ['mut', '－'] };
  $('#vres').innerHTML = !v ? '' : `<b class="${st === 'pass' ? 'ok' : st === 'review' ? 'warn' : 'bad'}">${st === 'pass' ? (v.by ? '人工核对通过，已上线' : '核验通过，已自动上线') : st === 'review' ? '有拿不准的地方，已转人工核对。核对完自动上线，这期间可以继续改展位。' : '没通过' + (v.reason ? '：' + esc(v.reason) : '，改好下面标 ✗ 的再提交')}</b>` + v.checks.map(c => `<div class="mut"><span class="${MARK[c.ok][0]}">${MARK[c.ok][1]}</span> ${esc(c.name)}：${esc(c.text)}</div>`).join('');
}
async function redraw() { view.d = B; view.byId = Object.fromEntries(B.products.map(p => [p.id, p])); await view.rebuild(); marks(); side(); tray(); if (sel) view.select(sel.p.id); }
// 空着的陈列位上画一个 ＋：点一下，挑一件产品放上去
function marks() { if (!view || !view.box) return; view.box.querySelectorAll('.slotAdd').forEach(e => e.remove()); if (B.photo || FILL) return; const used = new Set(B.placement.map(x => x.slot));
  for (const [id, s] of Object.entries(view.slots)) { if (used.has(id)) continue; const d = document.createElement('div'), w = Math.max(20, Math.min(40, s.max * 0.45)); d.className = 'slotAdd'; d.textContent = '＋'; d.title = '这个位子空着：点一下，放一件产品'; d.dataset.slot = id;
    d.style.cssText = `left:${s.x - w / 2}px;top:${s.y - w - 3}px;width:${w}px;height:${w}px;line-height:${w - 4}px;font-size:${Math.round(w * 0.6)}px`; d.onclick = e => { e.stopPropagation(); chooseFor(id); }; view.box.append(d); } }
// 把一件产品放到一个位子上：位子上原来有别的，就和它对调（它原来没摆的话，被换下来的回到底下一排）
function putAt(slot, q) { const cur = B.placement.find(x => x.slot === slot), was = B.placement.find(x => x.pid === q.id); B.placement = B.placement.filter(x => x !== cur && x !== was); B.placement.push({ slot, pid: q.id }); if (cur && was && cur !== was) B.placement.push({ slot: was.slot, pid: cur.pid }); save(); return redraw(); }
const swapStrip = not => { const placed = new Set(B.placement.map(x => x.pid)), L = B.products.filter(q => q !== not && q.images[0]).sort((a, b) => placed.has(a.id) - placed.has(b.id)); return L.length ? `<div class="sw">${L.map(q => `<div class="t ${placed.has(q.id) ? 'up' : ''}" data-sw="${esc(q.id)}" title="${esc(q.name)}${placed.has(q.id) ? '（已经摆在别的位子，点了就和它对调）' : '（还没摆上去）'}"><img src="${esc(q.images[0].src)}" alt=""></div>`).join('')}</div>` : '<div class="mut">没有别的产品可以换。</div>'; };
function chooseFor(slot) { if (FILL) return; sel = null; const e = $('#ed');
  e.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">这个位子放哪一件</b><span class="b s" id="edx">关闭</span></div><div class="mut">点一件就放上去。颜色淡的是已经摆在别的位子上的。</div>${swapStrip(null)}`;
  e.hidden = false; $('#edx').onclick = () => { e.hidden = true; }; e.querySelectorAll('[data-sw]').forEach(n => n.onclick = async () => { const q = B.products.find(x => x.id === n.dataset.sw); e.hidden = true; await putAt(slot, q); view.select(q.id); }); }
function save() { if (FILL) return; clearTimeout(saveT); $('#saved').textContent = '正在保存…'; saveT = setTimeout(async () => { const r = await (await api('/api/booth', { method: 'POST', body: JSON.stringify({ booth: B }) })).json(); $('#saved').textContent = r.ok ? '已保存 ' + new Date().toLocaleTimeString() : '没存上：' + r.error; }, 400); }
$('#cname').oninput = () => { B.company.name = $('#cname').value; B.company.seal = B.company.name.slice(0, 2); save(); clearTimeout(urlT); urlT = setTimeout(redraw, 500); };
$('#cslogan').oninput = () => { B.company.slogan = $('#cslogan').value; save(); clearTimeout(urlT); urlT = setTimeout(redraw, 500); };
// ---------- 布展效果图：传一张图，展位直接用它
const imgSize = file => createImageBitmap(file).then(b => [b.width, b.height]);
$('#fxBtn').onclick = async () => { const f = await pickFile('image/jpeg,image/png,image/webp'); if (!f) return; const [w, h] = await imgSize(f).catch(() => [0, 0]); if (!w) return msg('这张图打不开，换一张 jpg 或 png。', 'bad');
  const r = await upload(f); if (!r) return; B.photo = { src: r.src, w, h }; B.pins = (B.pins || []).filter(x => B.products.some(p => p.id === x.pid)); save(); $('#ed').hidden = true; sel = null; await redraw();
  msg(w < 1600 ? `展位已经换成你的效果图。这张图只有 ${w} 像素宽，放大看会糊，有更大的建议换一张。` : '展位已经换成你的效果图。' + (B.products.length ? '' : '还没有产品：点底下「上传图片，加一件新产品」。'), w < 1600 ? 'warn' : 'ok'); };
$('#fxOff').onclick = async () => { delete B.photo; save(); await redraw(); msg('改回标准展位了。效果图上钉的位置还留着，再传效果图时接着用。', 'ok'); };
const photoPos = (cx, cy) => { const R = view.photoRect, r = view.box.getBoundingClientRect(), x = ((cx - r.left) / view.k - R.ox) / R.iw * 100, y = ((cy - r.top) / view.k - R.oy) / R.ih * 100; return x >= 0 && x <= 100 && y >= 0 && y <= 100 ? { x: +x.toFixed(2), y: +y.toFixed(2) } : null; };

$('#pub').onclick = async () => { if (B.verify && B.verify.status === 'pass') return;
  if (JOB) return msg('官网的产品还在读，读完再提交发布。', 'warn');
  if (!B.products.length) return msg('展位里还没有产品。先在底下「上传图片，加一件新产品」。', 'bad');
  const no = $('#regno').value.trim(); if (!no) { $('#regno').focus(); return msg('还差一项：在下面填企业注册号，核验要用。', 'bad'); }
  clearTimeout(saveT); await api('/api/booth', { method: 'POST', body: JSON.stringify({ booth: B }) });
  const r = await (await api('/api/publish', { method: 'POST', body: JSON.stringify({ id: B.id, regNo: no }) })).json(); if (!r.ok) return msg(r.error, 'bad');
  B.verify = r.verify; B.draft = r.draft; side(); $('#side').scrollTo({ top: $('#side').scrollHeight, behavior: 'smooth' }); msg(r.verify.status === 'pass' ? '核验通过，已上线。访客刷新后就能在展馆里看到。' : r.verify.status === 'review' ? '已提交，转人工核对。' : '没通过，原因在下面。', r.verify.status === 'pass' ? 'ok' : r.verify.status === 'review' ? 'warn' : 'bad'); };

// ---------- 上传
function pickFile(accept) { return new Promise(ok => { const f = $('#file'); f.value = ''; f.accept = accept; f.onchange = () => ok(f.files[0] || null); f.click(); }); }
async function upload(file) { if (!file) return null; $('#saved').textContent = '正在上传 ' + file.name + '…'; const r = await (await api(`/api/upload?b=${B.id}&name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file })).json(); if (!r.ok) { msg(r.error, 'bad'); return null; } return r; }

// ---------- ③ 点一件产品：换图、加视频、改文字、撤下
function edit(p, slot) {
  sel = { p, slot }; view.select(p.id); const e = $('#ed');
  if (FILL) return;
  e.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:15px">改这件产品</b><span class="b s" id="edx">关闭</span></div>
   ${slot && slot !== 'pin' ? `<h4>换一件（点一下，就换到这个位子上）</h4>${swapStrip(p)}` : ''}
   <h4>名称</h4><input class="in" id="pn" value="${esc(p.name)}">
   <h4>图片（第一张是主图，越清楚越好）</h4><div class="imgs">${p.images.map((im, i) => `<div class="im"><img src="${esc(im.src)}"><i data-di="${i}">×</i></div>`).join('')}<span class="b s" id="addimg" style="height:64px">＋ 图片<br>或拍照</span></div>
   <h4>视频</h4>${p.video ? `<div class="imgs"><div class="im" style="width:120px">${/\.(mp4|webm)(\?|$)/i.test(p.video) ? `<video src="${esc(p.video)}" muted></video>` : '<div style="padding:6px;font-size:11px;color:#04202c">视频链接</div>'}<i id="delv">×</i></div></div>` : '<div class="mut">还没有视频：访客看到的视频框里先放产品图。</div>'}
   <div style="display:flex;gap:6px;margin-top:6px"><span class="b s" id="addv">＋ 上传视频</span><input class="in" id="vlink" placeholder="或贴视频链接（mp4 / YouTube）" style="padding:5px 8px;font-size:12px"></div>
   <h4>介绍</h4><textarea id="pd">${esc(p.desc)}</textarea>
   <h4>高度（厘米，决定摆出来多大）</h4><input class="in" id="ph" type="number" min="1" max="300" value="${Math.round(p.h * 100)}">
   <div style="display:flex;gap:8px;margin-top:10px">${slot ? '<span class="b s" id="off">从这个位子撤下</span>' : ''}<span class="b s" id="delp">删掉这件产品</span></div>`;
  e.hidden = false;
  $('#edx').onclick = () => { e.hidden = true; sel = null; };
  e.querySelectorAll('[data-sw]').forEach(n => n.onclick = async () => { const q = B.products.find(x => x.id === n.dataset.sw); await putAt(slot, q); edit(q, slot); });
  $('#pn').oninput = () => { p.name = $('#pn').value; save(); }; $('#pd').oninput = () => { p.desc = $('#pd').value; save(); };
  $('#ph').onchange = () => { p.h = Math.max(0.01, +$('#ph').value / 100); p.sizeFrom = '商家填写'; save(); redraw(); };
  e.querySelectorAll('[data-di]').forEach(n => n.onclick = () => { if (p.images.length < 2) return msg('至少留一张图', 'bad'); p.images.splice(+n.dataset.di, 1); save(); redraw().then(() => edit(p, slot)); });
  $('#addimg').onclick = async () => { const r = await upload(await pickFile('image/jpeg,image/png,image/webp')); if (r) { p.images.push({ src: r.src, tag: '' }); save(); await redraw(); edit(p, slot); } };
  $('#addv').onclick = async () => { const r = await upload(await pickFile('video/mp4,video/webm')); if (r) { p.video = r.src; save(); side(); edit(p, slot); } };
  $('#vlink').onchange = () => { const v = $('#vlink').value.trim(); if (!/^https?:\/\/[^\s"'<>]+$/.test(v)) return msg('视频链接要以 http 开头，不能有引号和尖括号', 'bad'); p.video = v; save(); side(); edit(p, slot); };
  if ($('#delv')) $('#delv').onclick = () => { p.video = ''; save(); side(); edit(p, slot); };
  if ($('#off')) $('#off').onclick = () => { if (slot === 'pin') B.pins = (B.pins || []).filter(x => x.pid !== p.id); else B.placement = B.placement.filter(x => x.slot !== slot); e.hidden = true; sel = null; save(); redraw(); };
  $('#delp').onclick = () => { B.products = B.products.filter(x => x !== p); B.placement = B.placement.filter(x => x.pid !== p.id); B.pins = (B.pins || []).filter(x => x.pid !== p.id); e.hidden = true; sel = null; save(); redraw(); };
}

// ---------- 底下一排：还没摆上去的产品 + 加新产品
function tray() {
  const placed = new Set((B.photo ? B.pins || [] : B.placement).map(x => x.pid)), t = $('#tray');
  t.innerHTML = `<span class="mut" style="flex:0 0 auto">${B.photo ? '没钉到图上的<br>拖到图上它的位置 ↑' : '没摆上去的<br>拖到展位上 ↑'}</span>` + B.products.filter(p => !placed.has(p.id)).map(p => `<div class="t" data-pid="${esc(p.id)}" title="${esc(p.name)}"><img src="${esc(p.images[0] && p.images[0].src)}"></div>`).join('') + '<span class="b" id="newp" style="margin-left:auto;flex:0 0 auto">＋ 上传图片，加一件新产品</span>';
  $('#newp').onclick = async () => { const f = await pickFile('image/jpeg,image/png,image/webp'), r = await upload(f); if (!r) return; const p = { id: 'n' + Date.now().toString(36), name: f.name.replace(/\.\w+$/, ''), typeName: '产品', desc: '', specs: [], h: 0.15, sizeFrom: '', page: '', video: '', images: [{ src: r.src, tag: '' }] }; B.products.push(p); save(); tray(); side(); edit(p, null); };
}

// ---------- 拖：展位上的产品换位子；底下的产品拖上去
let drag = null;
function slotAt(cx, cy) { const r = view.box.getBoundingClientRect(), x = (cx - r.left) / view.k, y = (cy - r.top) / view.k; let best = null, bd = 1e9; for (const [id, s] of Object.entries(view.slots || {})) { const d = Math.hypot(s.x - x, (s.y - 22 - y) * 1.3); if (d < bd) { bd = d; best = id; } } return bd < 95 ? best : null; }
function hi(id) { view.box.querySelector('.slotHi')?.remove(); if (!id) return; const s = view.slots[id], d = document.createElement('div'), w = Math.min(90, s.max * 0.8 + 20); d.className = 'slotHi'; d.style.cssText = `left:${s.x - w / 2}px;top:${s.y - w}px;width:${w}px;height:${w}px`; view.box.append(d); }
document.addEventListener('pointerdown', e => { if (!B || FILL) return; const pr = e.target.closest('#bw .prod'), tr = e.target.closest('#tray .t'); if (!pr && !tr) return; drag = { pid: (pr || tr).dataset.pid, from: pr ? pr.dataset.slot : null, x: e.clientX, y: e.clientY, src: (pr || tr.querySelector('img')).src, on: false }; });
document.addEventListener('pointermove', e => { if (!drag) return; if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { drag.on = true; const g = document.createElement('img'); g.id = 'ghost'; g.src = drag.src; document.body.append(g); }
  if (drag.on) { const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; if (!B.photo) hi(slotAt(e.clientX, e.clientY)); e.preventDefault(); } });
document.addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; $('#ghost')?.remove(); if (!d.on) return; hi(null); justDragged = true; setTimeout(() => justDragged = false, 50);
  if (B.photo) { const at = photoPos(e.clientX, e.clientY); if (!at) return; B.pins = (B.pins || []).filter(x => x.pid !== d.pid); B.pins.push({ pid: d.pid, ...at }); save(); redraw(); return; }       // 效果图：钉在松手的地方
  const to = slotAt(e.clientX, e.clientY); if (!to || to === d.from) return;
  const there = B.placement.find(x => x.slot === to); B.placement = B.placement.filter(x => x.slot !== to && x.slot !== d.from); B.placement.push({ slot: to, pid: d.pid }); if (there && d.from) B.placement.push({ slot: d.from, pid: there.pid });
  save(); redraw(); });

// ---------- 名片夹：留了名片的访客，带着看了什么。打开就是，不用筛选
function esc(s) { return String(s == null ? '' : s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c])); }      // 函数声明，文件上面的代码也能用
const when = t => { const d = new Date(t), n = new Date(), hm = d.toTimeString().slice(0, 5); return d.toDateString() === n.toDateString() ? '今天 ' + hm : `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${hm}`; };
const stay = s => s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : s + ' 秒';
async function cardCount() { if (!B) return; const r = await (await api('/api/cards?b=' + B.id)).json(); if (r.ok) $('#cardsBtn').textContent = `名片夹　${r.cards.length} 张 · 今天来客 ${r.today + r.anon.today} 人`; return r; }
async function openCardBox() {
  const r = await cardCount(), e = $('#cards'); if (!r || !r.ok) return msg((r && r.error) || '名片夹没打开', 'bad');
  e.innerHTML = `<div class="hd"><h2>名片夹 · ${esc(r.name)}</h2><span class="mut">近 7 天留名片 ${r.week} 位</span><span class="b s" id="csv" style="margin-left:auto">导出表格</span><span class="b s" id="cx">回展位</span></div>` +
    `<div class="stat"><div><b>${r.today + r.anon.today}</b>今天来客</div><div class="y"><b>${r.today}</b>今天留了名片</div><div><b>${r.anon.today}</b>今天没留名片</div><div class="sep"></div><div><b>${r.cards.length + r.anon.all}</b>累计来客</div><div class="y"><b>${r.cards.length}</b>累计留名片（${r.withPhoto} 张带照片）</div><div><b>${r.anon.all}</b>累计没留</div></div>` +
    (r.cards.length ? r.cards.map(c => { const link = c.contact.includes('@') ? 'mailto:' + c.contact : 'tel:' + c.contact.replace(/[^\d+]/g, '');
      return `<div class="cr">${c.photo ? `<img class="ph" data-k="${c.key}" alt="名片照片" title="点开看大图">` : `<span class="av">${esc(c.name.slice(0, 1))}</span>`}<div style="flex:1;min-width:0"><b>${esc(c.name)}${c.company ? ' · ' + esc(c.company) : ''}${c.title ? '　' + esc(c.title) : ''}</b>
       <div class="mut">${when(c.last)} · 停留 ${stay(c.stay)}${c.products.length ? ' · 看了：' + c.products.map(p => esc(p.name) + (p.video ? '（开声音看了视频）' : '')).join('、') : ''}${c.asks.length ? ` · <span class="warn">询价 ${c.asks.length} 次：${esc([...new Set(c.asks)].join('、'))}</span>` : ''}${c.meets.length ? ` · <span class="warn">想预约洽谈</span>` : ''}</div>
       <div class="mut">${esc(c.contact)}</div></div><span class="tg ${c.tag === '主动' ? 'a' : c.tag === '有兴趣' ? 'b' : ''}">${c.tag}</span><a class="b s" href="${esc(link)}">${c.asks.length || c.meets.length ? '回复' : '联系'}</a></div>`; }).join('')
      : '<p class="mut" style="margin-top:20px">还没有访客留名片。展位上线后，填了名片的访客停留满 10 秒或点开产品，名片就自动存到这里。</p>') +
    `<div class="mut" style="margin-top:10px">没留名片的访客不出现在这里，只计人数：今天 ${r.anon.today} 人，一共 ${r.anon.all} 人${r.anon.top ? `；看得最多的是「${esc(r.anon.top)}」` : ''}。访客撤回后，名片从这里消失。</div>`;
  e.hidden = false; $('#cx').onclick = () => e.hidden = true;
  e.querySelectorAll('img.ph').forEach(async im => { const b = await (await api(`/api/cards/photo?b=${B.id}&k=${im.dataset.k}`)).blob(); im.src = URL.createObjectURL(b); im.onclick = () => { const big = document.createElement('div'); big.className = 'phbig'; big.innerHTML = `<img src="${im.src}">`; big.onclick = () => big.remove(); e.append(big); }; });
  $('#csv').onclick = async () => { const blob = await (await api(`/api/cards?b=${B.id}&csv`)).blob(), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `名片夹_${r.name}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
}
$('#cardsBtn').onclick = openCardBox;

// ---------- 换位置：城市 → 行业 → 馆 → 在馆的画面上点一个空位。自动排好的位置不满意才用得上
let WORLD = null;
async function openPlace(pre) {
  const w = await (await api('/api/world', { cache: 'no-store' })).json(); WORLD = w.cities; const e = $('#place'), P = (pre && pre.city) ? pre : B.place || {}; let city = WORLD[P.city] ? P.city : Object.keys(WORLD)[0], ti = Math.max(0, WORLD[city].findIndex(t => t.trade === P.trade)), si = Math.max(0, (WORLD[city][ti].subs || ['']).indexOf(P.sub || '')), hi = P.hall || 0;
  const draw = () => { const T = WORLD[city], t = T[ti], subs = t.subs || [''], idx = t.halls.map((_, i) => i).filter(i => (t.hallSub || [])[i] === si || !t.hallSub), H = idx.map(i => t.halls[i]); hi = Math.min(hi, H.length - 1); const sc = scenes[(t.hallScene || [])[idx[hi]]] || scenes[t.scene], pins = DOOR_PINS, S = DOOR_SCALE, free = h => h.filter(x => !x).length;       // H：这个小项的馆
    e.innerHTML = `<div class="hd"><h2>换展位位置</h2><span class="mut">选城市、行业、馆，再在下面的画面上点一个绿色的空位。点了就换好，展位里的东西不会变。</span><span class="b s" id="px" style="margin-left:auto">不换了</span></div>
      <div class="rw"><i>城市</i>${Object.keys(WORLD).map(c => `<span class="b s ${c === city ? 'on' : ''}" data-c="${c}">${c}</span>`).join('')}${(w.soon ? [] : []).join('')}<span class="mut">其它城市待开放</span></div>
      <div class="rw"><i>行业</i>${T.map((x, i) => `<span class="b s ${i === ti ? 'on' : ''}" data-t="${i}">${x.trade}${x.main ? '（主馆）' : ''}</span>`).join('')}${((w.soon || {})[city] || []).map(n => `<span class="b s off">${n} · 待开放</span>`).join('')}</div>
      ${subs.length > 1 ? `<div class="rw"><i>小项</i>${subs.map((x, i) => `<span class="b s ${i === si ? 'on' : ''}" data-u="${i}">${x}</span>`).join('')}</div>` : ''}
      <div class="rw"><i>馆</i>${H.map((h, i) => `<span class="b s ${i === hi ? 'on' : ''}" data-h="${i}">${i + 1} 馆 · 空 ${free(h)} 个</span>`).join('')}<span class="mut">最后一个馆满了会自动再开一个</span></div>
      <div class="pic" style="background-image:url(${sc.bg.hi.replace(/\.jpg$/, '_2k.jpg')})">${H[hi].map((x, k) => { const pin = (k < 5 ? pins.left : pins.right)[k % 5], cls = !x ? 'free' : x.mine && x.myId === B.id ? 'mine' : 'taken';
        return `<div class="pl ${cls}" data-s="${k}" style="left:${pin[0] / 20}%;top:${pin[1] / 11.41}%;--s:${S[k % 5]}"><b>${String(k + 1).padStart(2, '0')}</b>${!x ? '空位 · 点这里' : cls === 'mine' ? '你现在在这里' : x.live ? esc(x.name) : '已被预订'}</div>`; }).join('')}</div>`;
    $('#px').onclick = () => e.hidden = true;
    e.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { city = b.dataset.c; ti = Math.max(0, WORLD[city].findIndex(t => t.main)); si = 0; hi = 0; draw(); });
    e.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { ti = +b.dataset.t; si = 0; hi = 0; draw(); });
    e.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { si = +b.dataset.u; hi = 0; draw(); });
    e.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { hi = +b.dataset.h; draw(); });
    e.querySelectorAll('.pl.free').forEach(b => b.onclick = async () => { const r = await (await api('/api/place', { method: 'POST', body: JSON.stringify({ id: B.id, city, trade: t.trade, sub: subs[si], hall: hi, slot: +b.dataset.s }) })).json(); if (!r.ok) { msg(r.error, 'bad'); return openPlace(); }
      B.place = r.place; B.trade = t.trade; e.hidden = true; side(); msg(`位置换好了：${city} · ${tradeName({ trade: t.trade, sub: subs[si] })} · ${hi + 1} 馆 · ${String(+b.dataset.s + 1).padStart(2, '0')} 号位。`, 'ok'); }); };
  draw(); e.hidden = false;
}
$('#placeBtn').onclick = () => openPlace();

// ---------- 注册：填 4 项；手机号或邮箱填好自动发验证码；验证码填满 6 位自动进入
const rmsg = (t, c = 'mut') => { const e = $('#rmsg'); e.className = c; e.textContent = t; };
function showReg() {
  $('#reg').hidden = false;
  fetch('/api/world').then(r => r.json()).then(w => { const C = w.cities, fill = () => { $('#rt').innerHTML = C[$('#rcity').value].map(t => (t.subs || ['']).map(u => `<option value="${t.trade}|${u}">${t.trade}${u ? ' · ' + u : ''}${t.main ? '（主馆）' : ''}</option>`).join('')).join(''); };       // 分小项的行业一个小项一行：食品饮料 · 酒水
    $('#rcity').innerHTML = Object.keys(C).map(c => `<option>${c}</option>`).join(''); if (WANT && C[WANT.city]) $('#rcity').value = WANT.city; $('#rcity').onchange = fill; fill(); if (WANT && WANT.trade) { $('#rt').value = WANT.trade + '|' + (WANT.sub || ''); if (!$('#rt').value) $('#rt').selectedIndex = Math.max(0, [...$('#rt').options].findIndex(o => o.value.startsWith(WANT.trade + '|'))); } });
  let kt, sentTo = '';
  const sendCode = async () => { const k = $('#rk').value.trim(); if (!k || k === sentTo) return; const r = await (await fetch('/api/register/code', { method: 'POST', body: JSON.stringify({ contact: k }) })).json(); if (!r.ok) return rmsg(r.error, 'bad');
    sentTo = k; rmsg((r.exists ? '这个号注册过，填验证码直接进。' : '验证码已发。') + `演示版没接短信和邮件，验证码是 ${r.demoCode}`, 'ok'); $('#rv').focus(); };
  $('#rk').addEventListener('input', () => { clearTimeout(kt); kt = setTimeout(sendCode, 900); }); $('#rk').addEventListener('blur', sendCode);
  const go = async () => { const r = await (await fetch('/api/register', { method: 'POST', body: JSON.stringify({ company: $('#rc').value, display: $('#rd').value, city: $('#rcity').value, trade: $('#rt').value.split('|')[0], sub: $('#rt').value.split('|')[1] || '', contact: $('#rk').value, code: $('#rv').value }) })).json(); if (!r.ok) return rmsg(r.error, 'bad'); localStorage.wjMerchant = r.token; $('#reg').hidden = true; start(); };
  $('#rgo').onclick = go; $('#rv').addEventListener('input', () => { if ($('#rv').value.trim().length === 6) go(); });
}
async function start() {
  const me = await (await api('/api/me')).json().catch(() => ({ ok: false })); if (!me.ok) return showReg(); ME = me.merchant;
  $('#whoami').innerHTML = `${me.merchant.display} · ${me.merchant.city} · ${tradeName(me.merchant)}　<u id="out" style="cursor:pointer">退出</u>`; $('#out').onclick = () => { delete localStorage.wjMerchant; location.href = 'merchant.html'; };
  $('#regno').value = me.merchant.regNo || '';
  const pk = $('#pick'); pk.hidden = !me.booths.length; pk.innerHTML = '<option value="">我的展位…</option>' + me.booths.map(b => `<option value="${esc(b.id)}">${esc(b.name)} · ${b.products} 件${b.status === 'review' ? '（人工核对中）' : b.status === 'fail' ? '（没通过）' : b.draft ? '（草稿）' : '（已上线）'}</option>`).join(''); pk.onchange = async () => { if (!pk.value) return; await load(pk.value); await moveToWanted(); };
  $('#blank').onclick = async () => { const r = await (await api('/api/booth/new', { method: 'POST' })).json(); if (r.ok) { await load(r.id); await takeWanted(); msg('空展位建好了。点底下「上传图片，加一件新产品」，再把它拖到展位上。', 'ok'); } };
  const id = new URLSearchParams(location.search).get('b'); if (id && me.booths.some(b => b.id === id)) await load(id); else if (me.booths.length === 1) await load(me.booths[0].id);
  else if (me.booths.length > 1 && !(WANT && WANT.slot != null)) await load(me.booths.slice().sort((a, b) => (b.products > 0) - (a.products > 0) || String(b.at).localeCompare(String(a.at)))[0].id);      // 有好几个展位：先开有产品的、最新的那个，不让商家对着空白页找
  await moveToWanted();
}
// 换骨架：点 1 下。位子还在的产品不动，位子没了的（比如换小一号）自动挪到空位上；实在放不下的回到底下一排，并说清楚差几个位子
$('#skPick').onclick = async e => { const k = e.target.dataset && e.target.dataset.sk; if (!k || !B || FILL || SKELETONS[k].img === B.skeleton) return; const sk = SKELETONS[k];
  B.skeleton = sk.img; B.placement = place(B.products, sk.slots, B.placement); $('#ed').hidden = true; sel = null; save(); await redraw(); const off = B.products.length - new Set(B.placement.map(x => x.pid)).size;
  msg(`展位换成了 ${SIZE_NAME[sk.size]} · ${sk.name}（${slotCount(sk)} 个位子）。` + (off ? `<span class="warn">有 ${off} 件放不下，在底下一排。想都摆出来，换大一号。</span>` : B.products.length ? `${B.products.length} 件产品都摆上了。` : ''), off ? 'warn' : 'ok'); };
$('#skSize').onclick = e => { const z = e.target.closest('[data-z]'); if (!z || !B) return; skTab = z.dataset.z; side(); };
window.__m = { get B() { return B; }, get view() { return view; }, load, build, slotAt }; start();
