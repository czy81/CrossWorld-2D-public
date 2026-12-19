// 展位正面：一张空展位的画（骨架）+ 陈列位。产品用官网原图去底，按真实大小摆上去。
import { pic } from './img.js';
import { tx, orig, esc } from './i18n.js';      // 门头：访客语言的名字下面带一行原文小字
import { cutout } from './cutout.js';
import { SKELETONS, skeletonOf, place } from './skeletons.js';

// 骨架（空展位的画、门头和屏幕的位置、陈列位）都在 skeletons.js 里，按展位数据里的 skeleton 取。
const W = 1792, H = 1024;
// 商家填的值拼进 innerHTML 之前：文字过 esc；颜色只收 #十六进制 或 rgb(…)；图片只收 assets/ 路径或 http(s)
const COLOR = /^(?:#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i, col = (v, d) => COLOR.test(String(v || '')) ? v : d;
const safeUrl = v => /^(?:assets\/[^\s"'<>()\\:]+|https?:\/\/[^\s"'<>()\\]+)$/.test(String(v || '')) && !String(v).includes('..') ? v : '';
const im0 = p => (p && p.images && p.images[0] && p.images[0].src) || '';
export const SLOTS = SKELETONS.tea.slots;      // 老代码用的名字：茶具原版骨架的陈列位

export class Booth {
  constructor(el, data, hooks) { this.el = el; this.d = data; this.hooks = hooks; this.byId = Object.fromEntries(data.products.map(p => [p.id, p])); this.built = false; }

  async rebuild() { this.built = false; const x = this.el.scrollLeft; await this.build(); this.layout(); this.el.scrollLeft = this.d.photo ? 0 : x; }
  async build() {
    if (this.built) return; this.built = true;
    const c = this.d.company, el = this.el, sk = this.sk = skeletonOf(this.d.skeleton), SG = sk.sign, SC = sk.screen; this.slots = sk.slots;
    if (this.d.photo && this.d.photo.src) return this.buildPhoto();
    el.innerHTML = `<div class="boothBox" style="width:${W}px;height:${H}px">
      <img class="sk" src="${esc(pic(this.d.skeleton))}" alt="" draggable="false">
      ${safeUrl(c.hero) ? `<div class="moon" style="left:${SC[0]}px;top:${SC[1]}px;width:${SC[2]}px;height:${SC[3]}px;border-radius:${SC[4]}"><img src="${esc(c.hero)}" alt=""><i>${esc(c.heroTag)}</i></div>` : ''}
      <div class="sign" style="color:${col(c.signColor || c.color, '#0f5c63')};left:${SG[0]}px;top:${SG[1]}px;width:${SG[2]}px;height:${SG[3]}px">${safeUrl(c.logo) ? `<img src="${esc(c.logo)}" alt="">` : `<b class="seal" style="background:${col(c.sealBg || c.color, '#0f5c63')};color:${col(c.sealColor, '#fff')}">${esc(c.seal || c.name.slice(0, 2))}</b>`}<span>${esc(c.name)}${orig(c._o?.name, c.name, this.d.i18n?.src, 'em')}</span><small>${esc(c.slogan)}</small></div>
    </div>`;
    this.box = el.querySelector('.boothBox');
    el.querySelector('.sign').onclick = () => this.hooks.company();
    const report = [], cuts = {};
    if (this.d.placement.some(x => !this.slots[x.slot])) {      // 骨架的陈列位改过（比如去掉了画在砖墙上的位子），原来摆在那里的产品挪到空位上，别让它不见了
      const had = new Set(this.d.placement.map(x => x.pid)); this.d.placement = place(this.d.products.filter(p => had.has(p.id)), this.slots, this.d.placement); }
    for (const pl of this.d.placement) {
      const s = this.slots[pl.slot], p = this.byId[pl.pid]; if (!s || !p) { report.push({ slot: pl.slot, err: 'no slot' }); continue; }
      if (!cuts[p.id]) cuts[p.id] = await cutout(im0(p), { max: 512 }).then(c => ({ ...c, url: c.canvas.toDataURL('image/png') })).catch(() => null);
      const cut = cuts[p.id]; if (!cut) { report.push({ slot: pl.slot, pid: p.id, err: '图片打不开' }); continue; }
      let h = Math.min(s.max, p.h * 100 * s.pxcm), w = h * cut.aspect;
      if (cut.mode === 'plaque') { h = Math.min(s.max, 56); w = h * cut.aspect; }
      const im = document.createElement('img'); im.src = cut.url; im.className = 'prod ' + s.zone + (cut.mode === 'plaque' ? ' plaque' : ''); im.alt = p.name; im.draggable = false;
      Object.assign(im.style, { left: (s.x - w / 2) + 'px', top: (s.y - h) + 'px', width: w + 'px', height: h + 'px' });
      const sh = document.createElement('div'); sh.className = 'shadow'; Object.assign(sh.style, { left: (s.x - w * 0.55) + 'px', top: (s.y - 4) + 'px', width: (w * 1.1) + 'px' });
      this.box.append(sh, im);
      im.onclick = e => { e.stopPropagation(); this.select(p.id); this.hooks.open(p, pl.slot, im); };
      im.onmouseenter = () => this.plaque(p, s, h); im.onmouseleave = () => this.plaque(null);
      im.dataset.pid = p.id; im.dataset.slot = pl.slot; report.push({ slot: pl.slot, pid: p.id, w: Math.round(w), h: Math.round(h), mode: cut.mode });
    }
    this.report = report;
    new ResizeObserver(() => this.layout()).observe(el);
  }

  // 效果图展位：商家上传的布展效果图就是整个展位。图完整放进画框里（不裁、不变形），四周用同一张图虚化垫底。
  // 图上的圆形小图是商家钉上去的产品（pins，位置按图的百分比记），点了开产品；没钉的产品访客从底下一排点。
  async buildPhoto() {
    const d = this.d, c = d.company, el = this.el, ph = d.photo, pw = ph.w || W, phh = ph.h || H, sc = Math.min(W / pw, H / phh), iw = pw * sc, ih = phh * sc, ox = (W - iw) / 2, oy = (H - ih) / 2;
    this.photoRect = { ox, oy, iw, ih };
    el.innerHTML = `<div class="boothBox photo" style="width:${W}px;height:${H}px"><div class="phbg" style="background-image:url(${esc(safeUrl(ph.src))})"></div>
      <img class="sk ph" src="${esc(safeUrl(ph.src))}" alt="" draggable="false" style="left:${ox}px;top:${oy}px;width:${iw}px;height:${ih}px">
      <div class="sign mini" style="color:#fff">${safeUrl(c.logo) ? `<img src="${esc(c.logo)}" alt="">` : `<b class="seal" style="background:${col(c.sealBg || c.color, '#0f5c63')};color:${col(c.sealColor, '#fff')}">${esc(c.seal || c.name.slice(0, 2))}</b>`}<span>${esc(c.name)}${orig(c._o?.name, c.name, d.i18n?.src, 'em')}</span></div></div>`;
    this.box = el.querySelector('.boothBox'); el.querySelector('.sign').onclick = () => this.hooks.company();
    for (const pin of d.pins || []) { const p = this.byId[pin.pid]; if (!p) continue; const x = ox + pin.x / 100 * iw, y = oy + pin.y / 100 * ih;
      const im = document.createElement('img'); im.src = im0(p); im.className = 'prod pin'; im.alt = p.name; im.draggable = false; im.dataset.pid = p.id; im.dataset.slot = 'pin';
      Object.assign(im.style, { left: (x - 32) + 'px', top: (y - 32) + 'px', width: '64px', height: '64px' }); this.box.append(im);
      im.onclick = e => { e.stopPropagation(); this.select(p.id); this.hooks.open(p, 'pin', im); };
      im.onmouseenter = () => this.plaque(p, { x, y: y - 30 }, 0); im.onmouseleave = () => this.plaque(null); }
    this.report = [{ mode: 'photo', pins: (d.pins || []).length }];
    new ResizeObserver(() => this.layout()).observe(el);
  }

  // 人物站在展位前面（背影）
  setMe(url) { this.box.querySelector('.meSpr')?.remove(); if (!url || this.d.photo || this.d.preview) return; /* 效果图展位不放人；商家自己预览布展时也不放人，免得挡住陈列位 */ const im = document.createElement('img'); im.className = 'meSpr'; im.src = url; Object.assign(im.style, { left: '432px', top: '548px', height: '330px' }); this.box.append(im); }

  plaque(p, s, h) {
    this.box.querySelector('.plq')?.remove(); if (!p) return;
    const d = document.createElement('div'); d.className = 'plq'; d.innerHTML = `<img src="${esc(im0(p))}" alt="">${esc(p._o?.name || p.name)}<small>${esc(p.typeName)}${p.sizeFrom ? ' · ' + esc(p.sizeFrom.replace(tx('官网：'), '')) : ''}</small>`;
    Object.assign(d.style, { left: Math.min(W - 150, Math.max(150, s.x)) + 'px', top: Math.max(250, s.y - h - 14) + 'px' }); this.box.append(d);
  }
  select(pid) { this.box.querySelectorAll('.prod').forEach(e => e.classList.toggle('on', e.dataset.pid === pid)); const first = this.box.querySelector(`.prod[data-pid="${pid}"]`); if (first && this.el.scrollWidth > this.el.clientWidth) { const k = this.k; this.el.scrollTo({ left: parseFloat(first.style.left) * k - this.el.clientWidth / 2, behavior: 'smooth' }); } }

  layout() {
    if (!this.box) return;
    const vw = this.el.clientWidth, top = vw > this.el.clientHeight ? 0 : 92, vh = this.el.clientHeight - top; if (!vw || vh <= 0) return;
    this.box.style.marginTop = top + 'px';
    // 横屏：铺满；竖屏：按高度铺满，左右滑着看。画的下面三成是地面倒影，裁掉一些不要紧。
    if (this.d.photo) { const k = this.k = Math.min(vw / W, vh / H); this.box.style.transform = `scale(${k})`; this.box.style.marginTop = ((vh - H * k) / 2 + top) + 'px'; this.box.style.marginLeft = ((vw - W * k) / 2) + 'px'; this.box.style.marginBottom = (-(H - H * k)) + 'px'; this.el.querySelector('.spacer')?.remove(); this.el.scrollLeft = 0; return; }       // 效果图展位：整张图都要看得到
    const short = vw > vh && vh < 520, useH = short ? 707 : vw > vh ? H : H * 0.86, k = this.k = Math.max(vw / W, vh / useH);
    if (short) this.box.style.marginTop = (-50 * k) + 'px';
    this.box.style.transform = `scale(${k})`; this.box.style.marginBottom = (-(H - useH * 1) * k) + 'px';
    this.box.style.width = W + 'px'; this.el.style.setProperty('--bw', (W * k) + 'px');
    this.el.scrollLeft = (W * k - vw) / 2;
    // 让可以滑动的宽度等于缩放后的宽度
    let sp = this.el.querySelector('.spacer'); if (!sp) { sp = document.createElement('div'); sp.className = 'spacer'; sp.style.cssText = 'position:absolute;top:0;height:1px;pointer-events:none'; this.el.append(sp); }
    sp.style.left = (W * k - 1) + 'px'; sp.style.width = '1px';
  }
  show() { this.el.hidden = false; this.layout(); }
  hide() { this.el.hidden = true; this.plaque(null); }
}
