// 看产品：全息展台。产品放大在中间，四角四块全息屏（图集、视频、参数、联系商家）；点任何一块都放大到全屏。
// 没有视频的产品：视频那一块先轮播产品图，等商家上传了视频再放视频。
// 多语言：商家的内容是服务器按访客语言给的（原文在 _o 里）。角上一行小字「机器翻译 · 看原文」，点 1 下整页换原文，再点换回来。
import { tx, money, esc } from './i18n.js';
const $ = s => document.querySelector(s);
const yt = u => (String(u || '').match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/) || [])[1];
let st = null, slideTimer = null, showO = false;      // showO：现在看的是不是原文（换产品也保持，直到访客再点回来）

const translated = b => !!(b.i18n && b.i18n.lang !== b.i18n.src);
const safeUrl = v => /^(?:assets\/[^\s"'<>()\\:]+|https?:\/\/[^\s"'<>()\\]+)$/.test(String(v || '')) && !String(v).includes('..') ? v : '';
const fix = p => ({ ...p, video: safeUrl(p.video), images: p.images && p.images.length ? p.images : [{ src: '', tag: '' }] });      // 视频只收 http(s) 或 assets/；没有图的产品给一张空图占位，免得点开就报错
const view = (p, b) => { const [a, c] = showO && translated(b) ? [{ ...p, ...p._o }, { ...b, company: { ...b.company, ...b.company._o } }] : [p, b]; return [fix(a), c]; };       // 现在该显示的：译文还是原文
const langAttr = b => showO && translated(b) ? ` lang="${esc(b.i18n.src === 'zh' ? 'zh-CN' : b.i18n.src)}"` : '';
function chip(b) {
  if (!translated(b)) return '';
  if (!b.i18n.n) return `<span class="trc off">${tx('暂未翻译 · 显示的是原文')}</span>`;
  return `<button class="trc">${showO ? tx('原文 · 看译文') : tx('机器翻译 · 看原文')}</button>`;
}
function videoHtml(p, big, sound) {
  if (!p.video) return '';
  const y = yt(p.video);
  if (y) return `<iframe src="https://www.youtube.com/embed/${y}?autoplay=1&mute=${big && sound ? 0 : 1}&loop=1&playlist=${y}&controls=${big ? 1 : 0}&playsinline=1" allow="autoplay; fullscreen"></iframe>`;
  return `<video src="${esc(p.video)}" autoplay loop playsinline ${big ? 'controls' : ''} ${big && sound ? '' : 'muted'}></video>`;
}
const specRows = p => (p.specs || []).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');

export function open(p0, booth0, ctx) {
  close(); st = { p: p0, booth: booth0, ctx };
  const [p, booth] = view(p0, booth0), list = booth0.products, i = list.indexOf(p0), el = $('#stage3');
  el.innerHTML = `<svg class="s3l" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M26 30 L41 42 M26 72 L41 60 M74 30 L59 42 M74 72 L59 60"/></svg>
    <button class="s3x">${tx('× 回展位')}</button>${chip(booth0) ? `<div class="s3tr">${chip(booth0)}</div>` : ''}
    <div class="s3c"${langAttr(booth0)}><div class="s3n">${esc(p.name)}<small>${esc(booth.company.name)} · ${esc(p.typeName)}　${i + 1} / ${list.length}</small></div>
      <div class="s3d" data-f="img"><img src="${esc(p.images[0].src)}" alt=""></div><i class="s3ring"></i>
      <button class="s3a l">‹</button><button class="s3a r">›</button></div>
    <div class="s3p p1" data-f="img"><h4>${tx('高清图 · {0} 张', p.images.length)}<u>${tx('全屏看 ⤢')}</u></h4><div class="s3t">${p.images.slice(0, 4).map(im => `<span><img src="${esc(im.src)}" alt=""></span>`).join('')}</div></div>
    <div class="s3p p2" data-f="video"><h4>${p.video ? tx('产品视频') : tx('产品图片')}<u>${tx('全屏看 ⤢')}</u></h4><div class="s3v">${p.video ? videoHtml(p, false) : `<img class="sl" src="${esc(p.images[0].src)}" alt="">`}</div>${p.video ? `<small>${tx('静音自动播 · 全屏后出声')}</small>` : `<small>${tx('商家还没上传视频，先看产品图')}</small>`}</div>
    <div class="s3p p3" data-f="info"${langAttr(booth0)}><h4>${tx('产品信息')}<u>${tx('全屏看 ⤢')}</u></h4><table>${specRows(p)}</table><div class="s3desc">${esc(p.desc)}</div></div>
    <div class="s3p p4" data-f="contact"><h4>${tx('联系商家')}<u>${tx('全屏看 ⤢')}</u></h4><div class="s3b"><b data-act="ask">${tx('询价')}</b><b class="o" data-act="meet">${tx('预约洽谈')}</b></div><small>${tx('填了名片的，会自动留给这家商家')}</small></div>`;
  el.hidden = false;
  el.querySelector('.s3x').onclick = close;
  el.querySelector('.trc')?.addEventListener('click', e => { e.stopPropagation(); flip(); });
  el.querySelector('.s3a.l').onclick = () => ctx.go(list[(i - 1 + list.length) % list.length]);
  el.querySelector('.s3a.r').onclick = () => ctx.go(list[(i + 1) % list.length]);
  el.querySelectorAll('[data-f]').forEach(n => n.onclick = e => { const a = e.target.closest('[data-act]'); if (a) { act(a.dataset.act); return; } full(n.dataset.f); });
  if (!p.video && p.images.length > 1) { let k = 0; slideTimer = setInterval(() => { const im = el.querySelector('.s3v .sl'); if (im) im.src = p.images[++k % p.images.length].src; }, 2500); }
}
function flip(mode, idx) { const { p, booth, ctx } = st; showO = !showO; open(p, booth, ctx); if (mode) full(mode, idx); }      // 译文 ⇄ 原文
function act(a) { const { p, booth, ctx } = st; if (ctx.act) return ctx.act(a, p); ctx.toast(a === 'ask' ? tx('已向{0}询价：{1}（演示里不会真的发出去）', esc(booth.company.name), esc(p.name)) : tx('预约洽谈：选时间这一步排在后面做')); }

// 全屏：四种内容用顶上的页签切换
export function full(mode, idx = 0) {
  const { p: p0, booth: booth0, ctx } = st, [p, booth] = view(p0, booth0), el = $('#full'); let zoom = false;
  const tabs = [['img', tx('图片 {0}', p.images.length)], ['video', p.video ? tx('视频') : tx('视频（暂无）')], ['info', tx('信息')], ['contact', tx('联系商家')]];
  const head = `<div class="fh"><b>${esc(p.name)}</b>${tabs.map(([k, t]) => `<span class="${k === mode ? 'on' : ''}" data-m="${k}">${t}</span>`).join('')}${chip(booth0)}<button class="fx">${tx('× 关闭')}</button></div>`;
  let main;
  if (mode === 'video' && p.video) { main = `<div class="fv">${videoHtml(p, true, ctx.sound())}</div>`; if (ctx.sound() && ctx.track) ctx.track('video', p); }
  else if (mode === 'img' || mode === 'video') main = `${mode === 'video' ? `<div class="fnote">${tx('商家还没上传视频，先看产品图。商家传了视频，这里就换成视频。')}</div>` : ''}
    <div class="fi"><img src="${esc(p.images[idx].src)}" alt=""><i>${esc(p.images[idx].tag)}　${tx('点图放大看细节')}</i>${p.images.length > 1 ? '<button class="fa l">‹</button><button class="fa r">›</button>' : ''}</div>
    <div class="ft">${p.images.map((im, k) => `<img src="${esc(im.src)}" class="${k === idx ? 'on' : ''}" data-k="${k}" alt="">`).join('')}</div>`;
  else if (mode === 'info') main = `<div class="ff"${langAttr(booth0)}><div class="fcol"><h3>${esc(p.name)}</h3><div class="fsub">${esc(booth.company.name)} · ${esc(p.typeName)}</div><p>${esc(p.desc)}</p>
      <table>${specRows(p)}<tr><td>${tx('摆放大小')}</td><td>${tx('按高 {0} 厘米', Math.round(p.h * 100))}${p.sizeFrom ? '' : tx('（官网没写尺寸，按同类常见大小）')}</td></tr><tr><td>${tx('出处')}</td><td>${tx('商家官网')} ${esc(p.page)}</td></tr></table></div>
      <div class="fcol"><h3>${esc(booth.company.name)}</h3><div class="fsub">${esc(booth.company.slogan)}</div><p>${esc(booth.company.intro).replace(/\n/g, '<br>')}</p>${(booth.company.history || []).map(h => `<div class="frow"><b>${esc(h.year)}</b><span>${esc(h.text)}</span></div>`).join('')}</div></div>`;
  else main = `<div class="ff"><div class="fcol"><h3>${tx('联系{0}', esc(booth.company.name))}</h3><div class="fsub">${esc(p.name)}</div>
      <div class="s3b big"><b data-act="ask">${tx('询价')}</b><b class="o" data-act="meet">${tx('预约洽谈')}</b></div><p>${tx('填了名片的，名片会自动留给这家商家，商家按上面的联系方式回复你。还没填的，点询价时会让你填。不想留，可以在右上角「名片夹」里关掉，或在左下角的记录里点撤回。')}</p></div>
      <div class="fcol"><div class="fpic"><img src="${esc(p.images[0].src)}" alt=""></div></div></div>`;
  el.innerHTML = head + `<div class="fm">${main}</div>`; el.hidden = false;
  el.querySelector('.fx').onclick = () => { el.hidden = true; el.innerHTML = ''; };
  el.querySelector('.fh .trc')?.addEventListener('click', e => { e.stopPropagation(); flip(mode, idx); });
  el.querySelectorAll('[data-m]').forEach(n => n.onclick = () => full(n.dataset.m));
  el.querySelectorAll('[data-act]').forEach(n => n.onclick = () => act(n.dataset.act));
  el.querySelectorAll('.ft img').forEach(n => n.onclick = () => full(mode, +n.dataset.k));
  const n = p.images.length; el.querySelector('.fa.l')?.addEventListener('click', e => { e.stopPropagation(); full(mode, (idx - 1 + n) % n); }); el.querySelector('.fa.r')?.addEventListener('click', e => { e.stopPropagation(); full(mode, (idx + 1) % n); });
  const fi = el.querySelector('.fi'); if (fi) fi.onclick = e => { const im = fi.querySelector('img'), r = fi.getBoundingClientRect(); zoom = !zoom; im.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; im.style.transform = zoom ? 'scale(2.6)' : ''; fi.classList.toggle('zoom', zoom); };
}
export function close() { clearInterval(slideTimer); slideTimer = null; st = null; for (const id of ['#stage3', '#full']) { const e = $(id); if (e) { e.hidden = true; e.innerHTML = ''; } } }
export const isOpen = () => !!st;
