// 多语言（《多语言展位方案 V1》第一步：访客这边）。
// 选语言：网址 ?lang= → 访客自己选过的 → 手机/浏览器设的语言 → 都不是这 4 种就用英文。不弹选择框。
// 界面文字：代码里照旧写中文，显示时用 tx('中文') 查 js/lang/ui.js；地名、行业名用 tp() 查 js/lang/geo.js；国名用浏览器自带的标准名称。
// 商家的内容不在这里翻：服务器按语言给（/api/booths?lang=），原文附在 _o 里。
// 查不到译文的字照中文显示，并记进 window.__i18nMiss，自查脚本 tools/check_lang.js 会把它们列出来。
export const LANGS = [['zh', '中文', '中'], ['en', 'English', 'EN'], ['ko', '한국어', '한'], ['ja', '日本語', '日']];
const HTML = { zh: 'zh-CN', en: 'en', ko: 'ko', ja: 'ja' }, IX = { en: 0, ko: 1, ja: 2 };
const ok = l => LANGS.some(x => x[0] === l);
function pick() {
  const q = new URLSearchParams(location.search).get('lang'); if (ok(q)) return q;
  try { if (ok(localStorage.wjLang)) return localStorage.wjLang; } catch { }
  if (navigator.webdriver) return 'zh';      // 自查脚本（puppeteer）的浏览器默认是英文；以前的自查都按中文界面写，没指定 ?lang= 就用中文

  for (const l of navigator.languages || [navigator.language]) { const s = String(l || '').toLowerCase().slice(0, 2); if (ok(s)) return s; }
  return 'en';
}
export let L = pick();
let UI = {}, PL = {}, ISO = {}, loaded = false, dn = null;
const miss = window.__i18nMiss = new Set();
async function load() {
  if (L !== 'zh' && !loaded) { const [u, g] = await Promise.all([import('./lang/ui.js'), import('./lang/geo.js')]); UI = u.UI; PL = g.PLACES; ISO = g.ISO; loaded = true; }
  dn = null; document.documentElement.lang = HTML[L];
}
const fill = (r, a) => a.length ? r.replace(/\{(\d)\}/g, (m, i) => a[+i] ?? '') : r;
// 界面文字
export function tx(s, ...a) { let r = s; if (L !== 'zh' && s) { const e = UI[s]; if (e && e[IX[L]] != null) r = e[IX[L]]; else miss.add(s); } return fill(r, a); }
// 地名、行业名、洲名
export function tp(s) { if (L === 'zh' || !s) return s; const e = PL[s] || UI[s]; if (e && e[IX[L]] != null) return e[IX[L]]; miss.add('地名:' + s); return s; }
// 首都名：同一个中文名对应两座城市时（金斯敦），按「国家:城市」查
export const city = (cn, s) => L !== 'zh' && PL[cn + ':' + s] ? PL[cn + ':' + s][IX[L]] : tp(s);
// 国名：中文名 → 国家代码 → 浏览器按访客语言给的标准名称
export function country(s) { if (L === 'zh') return s; const c = ISO[s]; try { if (c) { dn = dn || new Intl.DisplayNames([HTML[L]], { type: 'region' }); const r = dn.of(c); if (r && r !== c) return r; } } catch { } return tp(s); }
// 原文的标记：给原文小字加 lang，让它用原文的字体
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));      // 商家填的字拼进 innerHTML 之前一律过一遍
export const orig = (o, now, src = 'zh', tag = 'small') => o && o !== now ? `<${tag} class="o" lang="${esc(HTML[src] || src)}">${esc(o)}</${tag}>` : '';
// 网页里写死的字：<x data-i18n>中文</x>、data-tph（输入框提示）、data-ttl（鼠标悬停提示）
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { if (el.__t0 == null) el.__t0 = el.innerHTML.trim(); el.innerHTML = tx(el.__t0); });
  root.querySelectorAll('[data-tph]').forEach(el => { if (el.__p0 == null) el.__p0 = el.placeholder; el.placeholder = tx(el.__p0); });
  root.querySelectorAll('[data-ttl]').forEach(el => { if (el.__l0 == null) el.__l0 = el.title; el.title = tx(el.__l0); });
  document.title = tx('万境 · 2D 版');
}
export async function setLang(l) { if (!ok(l)) return; L = l; try { localStorage.wjLang = l; } catch { } await load(); applyStatic(); }

// ---------- 价格：原币种原价在前，后面跟「约合」访客的钱 ----------
const USD = { CNY: 0.14, USD: 1, KRW: 0.00072, JPY: 0.0067, EUR: 1.08 }, HOME = { zh: 'CNY', en: 'USD', ko: 'KRW', ja: 'JPY' }, LI = { zh: 0, en: 1, ko: 2, ja: 3 };
// 「¥」在日本是日元，所以人民币给英文访客写 CN¥、韩文写 위안、日文写「人民元」
const FMT = { CNY: ['¥{0}', 'CN¥{0}', '{0}위안', '{0} 人民元'], USD: ['{0} 美元', 'US${0}', '{0}달러', '{0} ドル'], KRW: ['₩{0}', '₩{0}', '{0}원', '{0} ウォン'], JPY: ['{0} 日元', 'JP¥{0}', '{0}엔', '{0} 円'], EUR: ['€{0}', '€{0}', '{0}유로', '{0} ユーロ'] };
const SYM = { 'US$': 'USD', '$': 'USD', '₩': 'KRW', '€': 'EUR', 'JP¥': 'JPY', 'CN¥': 'CNY', 'RMB': 'CNY', '元': 'CNY', '円': 'JPY', '원': 'KRW', '美元': 'USD' };
export function parsePrice(s, src = 'zh') {
  const m = String(s || '').replace(/\s/g, '').match(/^(US\$|CN¥|JP¥|RMB|\$|¥|￥|₩|€)?([\d,]+(?:\.\d+)?)(元|円|원|美元)?/); if (!m || !m[2]) return null;
  return { v: +m[2].replace(/,/g, ''), c: SYM[m[1] || m[3]] || ({ ja: 'JPY', ko: 'KRW', en: 'USD' }[src] || 'CNY') };
}
const num = (v, l) => v.toLocaleString(HTML[l], { maximumFractionDigits: v < 100 ? 2 : 0 });
export function money(s, src) {
  const p = parsePrice(s, src); if (!p || !FMT[p.c]) return { main: s, cv: '' };
  const main = FMT[p.c][LI[L]].replace('{0}', num(p.v, L)), to = HOME[L]; if (to === p.c) return { main, cv: '' };
  const x = p.v * USD[p.c] / USD[to];
  const cv = L === 'en' ? '≈ US$' + num(Math.round(x), 'en') : L === 'ko' ? (x >= 10000 ? `약 ${num(Math.round(x / 1000) / 10, 'ko')}만 원` : `약 ${num(Math.round(x), 'ko')}원`)
    : L === 'ja' ? (x >= 10000 ? `約 ${num(Math.round(x / 1000) / 10, 'ja')} 万円` : `約 ${num(Math.round(x), 'ja')} 円`) : `约 ¥${num(Math.round(x), 'zh')}`;
  return { main, cv };
}

await load(); applyStatic();
