// 整理：把 reader.js 读回来的原始材料，整理成「企业档案」和「产品清单」，再列出「拿不准的几处」。
//
// 三条铁律（方案第五节第 4 步）：
//   1 只提取，不编造：官网没写的留空，进“拿不准的几处”；介绍文字只取官网原文。
//   2 每条带出处：哪一页、原文里的哪一句。
//   3 主推顺序看官网：首页上出现过的、写着“主推/新品”的排前面，其余照官网的顺序。
//
// 样板里“认公司、给产品分类”用的是下面这些规则；正式版这一步交给 Fable 5.2（接口钥匙还没开），
// 规则留着当它的核对：Fable 5.2 给的每条信息，出处都要能在读回来的网页文字里逐字找到。

// 总规则：布展内容不带产品金额。下面两条用来认出带金额的规格行，读的时候就筛掉。
const MONEY = /(?:US\$|CN¥|JP¥|RMB|USD|KRW|CNY|JPY|EUR|GBP|[¥￥₩$€£₹฿])\s?\d|\d[\d,]*(?:\.\d+)?\s?(?:[万萬千천만]\s?(?:日元|韩元|美元|元|원|円)|万元|萬元|元(?!素)|원|円|美元|달러|欧元|韩元|日元|(?:KRW|USD|RMB|CNY|JPY|EUR|GBP|yuan|won|dollars?|yen|euros?)\b)/i;
const MONEY_G = new RegExp(MONEY.source, 'gi');
const hasMoney = s => MONEY.test(String(s || ''));
const stripMoney = s => String(s).replace(MONEY_G, '').replace(/[ \t]{2,}/g, ' ').trim();
// 带金额的那半句整个去掉（只挖掉数字，剩下的话读不通）
const dropMoney = s => String(s).split(/(?<=[。！？!?；;，,、\n])/).filter(x => !hasMoney(x)).join('').replace(/[，,、；;]\s*$/, '').trim();

const PRICE_KEY = /(?<!性)价(?!比)|售(?!后)|折扣|优惠|运费|price|cost|discount|shipping|가격|금액|판매가|소비자가|할인|렌탈|적립|구매(?!처)|배송|価格|割引|送料/i;
const CJK = /[一-龥]/;
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const typeOf = o => [].concat(o && o['@type'] || []).join(',');
const isProductLd = o => /Product/i.test(typeOf(o));

// 产品类型 → 展位里放哪、按多大摆。先认的排前面（“大茶仓”先算镇店大件，“煮水壶”先算煮水器，不算茶壶）
export const TYPES = [
  { k: 'feature', name: '镇店大件', re: /大茶仓|花瓶|梅瓶|摆件|雕塑|屏风|大罐|vase|sculpture/i, h: 0.42 },
  { k: 'kettle', name: '煮水器', re: /煮水|铁壶|银壶|铜壶|提梁壶|烧水|电陶炉|茶炉|kettle|tetsubin/i, h: 0.24 },
  { k: 'gaiwan', name: '盖碗', re: /盖碗|gaiwan/i, h: 0.10 },
  { k: 'pitcher', name: '公道杯', re: /公道|匀杯|茶海|pitcher|fair\s?cup/i, h: 0.10 },
  { k: 'tray', name: '茶盘', re: /茶盘|壶承|茶台|tea\s?tray/i, h: 0.06 },
  // 其它行业常见的产品类型（中、英、韩、日），排在茶具那几类前面认，免得“50g 面霜”被当成茶叶、“jar”被当成茶叶罐
  { k: 'suncare', name: '防晒', re: /防晒|隔离霜|sun\s?(screen|block|cream|stick)|SPF\s?\d|\bSPF\b|[선썬]\s?크림|[선썬]\s?블록|선스틱|자외선|日焼け止め/i, h: 0.14 },
  { k: 'serum', name: '精华', re: /精华|安瓶|原液|serum|ampoule|essence|세럼|앰플|에센스|美容液/i, h: 0.12 },
  { k: 'cleanser', name: '洁面', re: /洁面|洗面奶|卸妆|cleanser|cleansing|face\s?wash|클렌징|클렌저|폼(?![\u4e00-\u9fff\uac00-\ud7a3])|洗顔|クレンジング/i, h: 0.15 },
  { k: 'mask', name: '面膜', re: /面膜|贴片|\bmask\b|\bsheet\b|마스크|팩(?![\u4e00-\u9fff\uac00-\ud7a3])|패드|パック/i, h: 0.16 },
  { k: 'toner', name: '水乳', re: /爽肤水|化妆水|乳液|柔肤水|toner|lotion|emulsion|\bmist\b|토너|스킨(?![\u4e00-\u9fff\uac00-\ud7a3])|로션|에멀전|미스트|化粧水|乳液/i, h: 0.16 },
  { k: 'cream', name: '面霜', re: /面霜|眼霜|乳霜|凝霜|霜(?![\u4e00-\u9fff\uac00-\ud7a3])|cream|balm|\bgel\b|크림|젤(?![\u4e00-\u9fff\uac00-\ud7a3])|クリーム/i, h: 0.07 },
  { k: 'makeup', name: '彩妆', re: /口红|唇|粉底|气垫|眼影|睫毛|腮红|BB\b|CC\b|\blip|foundation|cushion|mascara|blush|립|쿠션|파운데이션|비비|섀도우|ファンデ/i, h: 0.09 },
  { k: 'fragrance', name: '香氛', re: /香水|香氛|香薰|perfume|parfum|fragrance|diffuser|향수|디퓨저|香水/i, h: 0.12 },
  { k: 'bodycare', name: '洗护', re: /洗发|护发|沐浴|身体乳|护手|shampoo|conditioner|body\s?(wash|lotion)|hand\s?cream|샴푸|린스|트리트먼트|바디|핸드|シャンプー/i, h: 0.19 },
  { k: 'beautydev', name: '美容仪器', re: /美容仪|导入仪|射频|脱毛仪|洁面仪|beauty\s?device|디바이스|美顔器/i, h: 0.18 },
  { k: 'phone', name: '手机平板', re: /手机|平板|phone|tablet|스마트폰|태블릿|スマホ/i, h: 0.16 },
  { k: 'audio', name: '耳机音响', re: /耳机|音箱|音响|earbuds?|headphones?|speaker|이어폰|헤드폰|스피커|イヤホン/i, h: 0.12 },
  { k: 'computer', name: '电脑', re: /笔记本|电脑|显示器|键盘|鼠标|laptop|notebook|monitor|keyboard|노트북|모니터|키보드|パソコン/i, h: 0.26 },
  { k: 'wearable', name: '手表穿戴', re: /手表|腕表|手环|watch|\bband\b|시계|워치|腕時計/i, h: 0.08 },
  { k: 'appliance', name: '家电', re: /空气净化|吸尘|风扇|加湿|电饭|微波|烤箱|咖啡机|vacuum|purifier|humidifier|\boven\b|청소기|공기청정기|가습기|밥솥/i, h: 0.4 },
  { k: 'liquor', name: '酒', re: /白酒|红酒|葡萄酒|啤酒|清酒|烧酒|威士忌|whisk(e)?y|wine|beer|\bsake\b|soju|소주|막걸리|맥주|와인|日本酒/i, h: 0.3 },
  { k: 'drink', name: '饮品', re: /咖啡|果汁|饮料|牛奶|coffee|juice|drink|커피|주스|음료|コーヒー/i, h: 0.18 },
  { k: 'food', name: '食品', re: /零食|饼干|糕点|糖果|巧克力|酱|面条|米(?![\u4e00-\u9fff\uac00-\ud7a3])|蜂蜜|snack|cookie|chocolate|sauce|noodle|honey|과자|꿀|초콜릿|김치|라면|김(?![\u4e00-\u9fff\uac00-\ud7a3])|お菓子/i, h: 0.18 },
  { k: 'jewelry', name: '首饰', re: /戒指|项链|耳环|耳钉|手镯|手链|吊坠|\bring\b|necklace|earrings?|bracelet|pendant|반지|목걸이|귀걸이|팔찌|指輪|ネックレス/i, h: 0.06 },
  { k: 'bag', name: '箱包', re: /背包|手提包|钱包|行李箱|\bbag\b|backpack|wallet|luggage|가방|백팩|지갑|バッグ/i, h: 0.3 },
  { k: 'shoes', name: '鞋', re: /鞋|靴|sneakers?|shoes?|boots?|운동화|신발|부츠|靴/i, h: 0.14 },
  { k: 'apparel', name: '服装', re: /衬衫|外套|裤|裙|毛衣|T恤|羽绒|shirt|jacket|\bcoat\b|pants|\bdress\b|sweater|hoodie|셔츠|자켓|코트|바지|원피스|니트|シャツ/i, h: 0.5 },
  { k: 'lighting', name: '灯具', re: /台灯|吊灯|落地灯|灯具|\blamp|lighting|조명|램프|スタンド/i, h: 0.4 },
  { k: 'furniture', name: '家具', re: /沙发|椅|桌|床|柜|sofa|chair|\btable\b|desk|\bbed\b|cabinet|소파|의자|테이블|책상|침대|ソファ/i, h: 0.5 },
  { k: 'toy', name: '玩具手办', re: /玩具|手办|积木|公仔|\btoys?\b|figure|lego|plush|장난감|피규어|인형|フィギュア/i, h: 0.2 },
  { k: 'canister', name: '茶叶罐', re: /茶叶罐|茶罐|茶仓|罐|caddy|canister|\bjar\b/i, h: 0.15 },
  { k: 'tea', name: '茶叶', re: /茶饼|白茶|红茶|绿茶|普洱|乌龙|岩茶|小种|铁观音|龙井|茶叶|\d+\s*(克|g)\b|black tea|green tea|oolong|pu-?erh|white tea/i, h: 0.22 },
  { k: 'teapot', name: '茶壶', re: /壶|teapot|yixing|zisha/i, h: 0.11 },
  { k: 'cup', name: '杯盏', re: /杯|盏|碗|\bcups?\b|bowl|tasting/i, h: 0.06 },
];
const OTHER = { k: 'other', name: '其他', h: 0.15 };
export function classify(text) {
  for (const t of TYPES) { const m = String(text).match(t.re); if (m) return { type: t.k, typeName: t.name, why: '名称里有“' + m[0] + '”', h: t.h }; }
  return { type: OTHER.k, typeName: OTHER.name, why: '名称里没有能认出类型的字', h: OTHER.h };
}

// 尺寸：只认官网写出来的（“高约15厘米”“直径 7cm”），没写就按类型的常见大小摆，并提示补
export function parseSize(texts) {
  const all = texts.map(clean).join(' ； ');
  const num = (re) => { const m = all.match(re); if (!m) return null; let v = parseFloat(m[1]); if (/毫米|mm/i.test(m[2])) v /= 10; return { cm: v, quote: m[0] }; };
  const h = num(/高(?:度)?\s*[:：]?\s*约?\s*(\d+(?:\.\d+)?)\s*(厘米|公分|cm|毫米|mm)/i);
  const d = num(/(?:直径|口径|宽(?:度)?)\s*[:：]?\s*约?\s*(\d+(?:\.\d+)?)\s*(厘米|公分|cm|毫米|mm)/i);
  return { h, d };
}

function pickName(home, about) {
  const lds = [...home.ld, ...((about && about.ld) || [])];
  const org = lds.find(o => /Organization|Store|Brand|LocalBusiness|Corporation/i.test(typeOf(o)));
  const titleBits = clean(home.title).split(/\s*[|｜\-–—_·•]\s*/).filter(Boolean);
  const cands = [];
  if (org && org.name) cands.push({ v: clean(org.name), page: home.url, quote: '结构化数据 Organization.name：' + org.name });
  if (home.meta.ogSite) cands.push({ v: clean(home.meta.ogSite), page: home.url, quote: 'og:site_name：' + home.meta.ogSite });
  if (home.meta.appName) cands.push({ v: clean(home.meta.appName), page: home.url, quote: 'application-name：' + home.meta.appName });
  const tb = (titleBits.find(b => CJK.test(b) && b.length <= 14) || titleBits[0] || '').replace(/(官方网站|官网|首页|官方商城|旗舰店)$/, '');
  if (tb) cands.push({ v: tb, page: home.url, quote: '网页标题：' + home.title });
  const legalRe = /([一-龥（）()]{2,40}?(?:股份有限公司|有限责任公司|有限公司|集团|工作室))/;
  let legal = null;
  for (const d of [home, about].filter(Boolean)) { const m = d.footer.match(legalRe); if (m) { legal = { v: m[1].replace(/^(版权所有|copyright|©)\s*/i, ''), page: d.url, quote: (d.footer.slice(Math.max(0, m.index - 20), m.index + m[0].length + 10)).trim() }; break; } }
  return { cands, legal };
}

function bestLogo(home, about) {
  const lds = [...home.ld, ...((about && about.ld) || [])];
  const org = lds.find(o => o.logo);
  if (org) { const l = typeof org.logo === 'string' ? org.logo : (org.logo.url || org.logo.contentUrl); if (l) return { src: l, page: home.url, quote: '结构化数据 Organization.logo' }; }
  if (home.logo && home.logo.src) return { src: home.logo.src, page: home.url, quote: '页头的 LOGO 图片' + (home.logo.alt ? '（' + home.logo.alt + '）' : '') };
  if (home.logo && home.logo.svg) return { svg: home.logo.svg, page: home.url, quote: '页头的 LOGO 矢量图' };
  const ic = home.icons.slice().sort((a, b) => (parseInt(b.sizes) || 0) - (parseInt(a.sizes) || 0))[0];
  if (ic && (parseInt(ic.sizes) || 0) >= 120) return { src: ic.href, page: home.url, quote: '网站图标（' + ic.sizes + '）', weak: true };
  return null;
}

const validColor = c => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c || '') || /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i.test(c || '');

// 全站每页都有的图（页头、页脚、广告条），不算产品图
function chromeImages(pages) {
  const cnt = new Map();
  for (const d of pages) for (const s of new Set(d.images.map(i => i.src))) cnt.set(s, (cnt.get(s) || 0) + 1);
  const n = pages.length, out = new Set();
  for (const [s, c] of cnt) if (c >= 3 && c >= n * 0.4) out.add(s);
  return out;
}

export function analyze(raw) {
  const { home, about } = raw;
  const allPages = [home, about, ...raw.productPages].filter(Boolean);
  const issues = [];
  const company = {};

  // ---- 名称
  const { cands, legal } = pickName(home, about);
  const display = cands.find(c => CJK.test(c.v)) || cands[0];
  if (display) company.name = { value: display.v, page: display.page, quote: display.quote };
  if (legal) company.legalName = { value: legal.v, page: legal.page, quote: legal.quote };
  const uniq = [...new Set(cands.map(c => c.v.replace(/\s/g, '')))];
  if (uniq.length > 1 && !uniq.every(u => uniq[0].includes(u) || u.includes(uniq[0]))) {
    issues.push({ id: 'name', level: 'choose', text: '公司名称有 ' + uniq.length + ' 个说法：' + uniq.slice(0, 3).join('、') + '。门头先用“' + (display && display.v) + '”。', choices: uniq.slice(0, 3) });
  }

  // ---- LOGO、主色
  const logo = bestLogo(home, about);
  if (logo) company.logo = { value: logo.src || 'svg', svg: logo.svg || '', page: logo.page, quote: logo.quote };
  else issues.push({ id: 'logo', level: 'missing', text: '官网上没找到 LOGO，门头先用公司名的字。上传一张 LOGO 会更像你们家。' });
  if (validColor(home.meta.themeColor)) company.color = { value: home.meta.themeColor, page: home.url, quote: 'theme-color：' + home.meta.themeColor };

  // ---- 口号、简介、历程
  const name = company.name ? company.name.value : '';
  if (home.h1 && home.h1.length >= 2 && home.h1.length <= 30 && home.h1 !== name) company.slogan = { value: home.h1, page: home.url, quote: home.h1 };
  else {      // 首页没有大标题：用网页简介里的第一句短话（原文，不改写）
    const first = clean(home.meta.desc || '').split(/[。.!！?？|｜\n]/).map(clean).find(x => x.length >= 4 && x.length <= 40 && x !== name);
    if (first) company.slogan = { value: first, page: home.url, quote: 'description：' + first };
    else {      // 再不行：网页标题里公司名后面那半句（“某某 - 一句话”）
      const names = new Set(cands.map(c => c.v.replace(/\s/g, '').toLowerCase())), bit = clean(home.title).split(/\s*[|｜\-–—_·•]\s*/).map(clean).find(b => b.length >= 4 && b.length <= 30 && !names.has(b.replace(/\s/g, '').toLowerCase()) && !/官方网站|官网|首页|home|official/i.test(b));
      if (bit) company.slogan = { value: bit, page: home.url, quote: '网页标题：' + home.title };
    }
  }
  // 企业注册号：官网页脚写着的（韩国事业者登记号 000-00-00000、中国统一社会信用代码 18 位），读出来给商家预填，商家自己核对
  for (const d of [home, about].filter(Boolean)) {
    const kr = d.footer.match(/사업자\s*(?:등록)?\s*번호[^0-9]{0,12}(\d{3}-\d{2}-\d{5})/) || d.footer.match(/Business\s*(?:License|Registration)[^0-9]{0,20}(\d{3}-\d{2}-\d{5})/i);
    const cn = d.footer.match(/统一社会信用代码[^0-9A-Z]{0,8}([0-9A-HJ-NP-RTUW-Y]{18})/);
    const m = kr || cn; if (m) { company.regNo = { value: m[1], page: d.url, quote: m[0].slice(0, 60) }; break; }
  }
  const introSrc = about || home;
  const ps = introSrc.paras.filter(p => p.tag === 'p' && p.t.length >= 12 && !/^((19|20)\d{2})/.test(p.t));
  if (ps.length) {
    let t = ''; for (const p of ps.slice(0, 2)) { if (t.length > 140) break; t += (t ? '\n' : '') + p.t; }   // 最多取前两段原文
    company.intro = { value: t.length > 260 ? t.slice(0, 258) + '…' : t, page: introSrc.url, quote: ps[0].t.slice(0, 60) };
  } else if (home.meta.desc) company.intro = { value: home.meta.desc, page: home.url, quote: 'description：' + home.meta.desc.slice(0, 60) };
  const hist = [];
  if (about) for (const p of about.paras) { const m = p.t.match(/^((?:19|20)\d{2})\s*年?\s*[，,、:：\s]?\s*(.{2,80})/); if (m) hist.push({ year: m[1], text: m[2], page: about.url, quote: p.t.slice(0, 60) }); }
  if (hist.length) company.history = hist.slice(0, 8);

  // ---- 品牌大图（首页最显眼的那张）、工艺图（关于页最大的那张）
  const bigImg = (d, maxTop) => d && d.images.filter(i => !i.chrome && i.w >= 900 && i.top < maxTop && !i.link).sort((a, b) => b.rw * b.rh - a.rw * a.rh)[0];
  const http = x => x && /^https?:/.test(x.src) ? x : null;
  const banner = home.images.filter(i => !i.chrome && /^https?:/.test(i.src) && i.w >= 900 && i.top < 1400 && i.rw >= 600 && i.rw > i.rh).sort((a, b) => b.rw * b.rh - a.rw * a.rh)[0];      // 首页的轮播大图多半带链接，没有别的图时也用它
  const hero = http(bigImg(home, 1400)) || (home.meta.ogImage ? { src: home.meta.ogImage, tag: '' } : null) || (home.bg[0] ? { src: home.bg[0].src } : null) || banner || null;
  if (hero) company.hero = { value: hero.src, tag: hero.tag || '', page: home.url, quote: '首页最大的图' };
  const aboutImg = bigImg(about, 1e9);
  if (aboutImg) company.aboutImage = { value: aboutImg.src, tag: aboutImg.tag || '', page: about.url, quote: (aboutImg.alt || '关于页的图').slice(0, 40) };

  // ---- 视频
  const vids = allPages.flatMap(d => d.videos.map(v => ({ ...v, page: d.url })));
  const embeds = allPages.flatMap(d => d.embeds.map(s => ({ src: s, page: d.url })));
  if (vids.length) company.video = { value: vids[0].src, poster: vids[0].poster, page: vids[0].page, quote: '页面里的视频' };
  if (embeds.length) issues.push({ id: 'embed', level: 'missing', text: '官网有 ' + embeds.length + ' 段视频放在视频网站上，没法直接搬进展位。上传视频原文件，就会放到月洞窗上。' });

  // ---- 产品
  const chrome = chromeImages(allPages);
  let products = raw.shopify ? fromShopify(raw) : raw.productPages.map((d, i) => fromPage(d, i, chrome));
  products = products.filter(p => p.images.length);
  // 主推顺序：首页上出现过的、写着“主推/新品”的排前面；其余照官网的顺序
  products.forEach((p, i) => { p.order = i; });
  products.sort((a, b) => (b.featured - a.featured) || (a.order - b.order));
  products.forEach((p, i) => { p.rank = i + 1; p.id = 'p' + String(i + 1).padStart(2, '0'); });

  // ---- 拿不准的几处
  // 总规则：布展内容不带产品金额，价格不读、不留、不提示
  const noSize = products.filter(p => !p.size.from);
  if (noSize.length) issues.push({ id: 'size', level: 'missing', text: noSize.length + ' 件产品官网没写尺寸，展位里按同类产品的常见大小摆的。补上高度会摆得更准。', products: noSize.map(p => p.id) });
  const small = products.filter(p => Math.min(p.images[0].w || 0, p.images[0].h || 0) > 0 && Math.min(p.images[0].w, p.images[0].h) < 800);
  if (small.length) issues.push({ id: 'img', level: 'missing', text: small.length + ' 件产品的主图短边不到 800 像素，近看会糊。换一张清楚的图就行。', products: small.map(p => p.id) });
  const other = products.filter(p => p.type === 'other');
  if (other.length) issues.push({ id: 'type', level: 'confirm', text: other.length + ' 件产品认不出是什么类型，先放在侧柜上。', products: other.map(p => p.id) });
  const aiTag = products.filter(p => p.images.some(im => /AI|示例|生成/.test(im.tag)));
  if (aiTag.length) issues.push({ id: 'tag', level: 'info', text: aiTag.length + ' 件产品的图在官网上标着“' + aiTag[0].images.find(im => /AI|示例|生成/.test(im.tag)).tag + '”，展位里照样标出来，买家看得到。' });
  if (!products.length) issues.push({ id: 'none', level: 'missing', text: home.links.length < 3
    ? '官网的菜单是用程序做的，页面上没有普通链接，自动读取进不去产品页。可以贴一个产品页的链接，或直接上传产品图片。'
    : '一件产品也没认出来。可以贴产品页的链接，或直接上传产品图片。' });

  // 总规则：名称、简介、口号、历程、产品名和介绍里写的金额也去掉
  const dm = o => { if (o && typeof o.value === 'string' && hasMoney(o.value)) o.value = dropMoney(o.value); };
  dm(company.slogan); dm(company.intro);
  if (company.history) company.history = company.history.map(h => hasMoney(h.text) ? { ...h, text: dropMoney(h.text) } : h).filter(h => h.text);
  for (const p of products) { if (hasMoney(p.name)) p.name = stripMoney(p.name) || p.name; if (hasMoney(p.desc)) p.desc = dropMoney(p.desc); }
  return { company, products, issues };
}

// 读一件交一件时用：一页产品详情 → 一件产品（金额照总规则去掉）
const noMoney = p => { if (hasMoney(p.name)) p.name = stripMoney(p.name) || p.name; if (hasMoney(p.desc)) p.desc = dropMoney(p.desc); return p; };
export const pageChrome = pages => chromeImages(pages.filter(Boolean));
export const productOf = (d, chrome) => noMoney(fromPage(d, 0, chrome));
export const productsOfShopify = raw => fromShopify(raw).map(noMoney);

function fromPage(d, i, chrome) {
  const ld = d.ld.find(isProductLd) || {};
  const name = clean(ld.name || d.h1 || d.meta.ogTitle || d.title);
  const descParas = d.paras.filter(p => p.tag === 'p' && p.t.length >= 10).map(p => p.t);
  const desc = clean(ld.description || descParas.slice(0, 2).join(' ')).slice(0, 300);
  const ldImgs = [].concat(ld.image || []).map(x => (typeof x === 'string' ? x : (x && (x.url || x.contentUrl)))).filter(Boolean).map(s => { try { return new URL(s, d.url).href; } catch { return ''; } }).filter(Boolean);
  const imgs = [];
  const seen = new Set();
  const pageImg = src => d.images.find(im => im.src === src);
  for (const s of ldImgs) { if (seen.has(s)) continue; seen.add(s); const im = pageImg(s); imgs.push({ src: s, w: im ? im.w : 0, h: im ? im.h : 0, tag: im ? im.tag : '' }); }
  const own = d.images.filter(im => !im.chrome && !chrome.has(im.src) && im.w >= 400 && im.h >= 400 && (!im.link || im.link.split('#')[0] === d.url.split('#')[0])).sort((a, b) => a.top - b.top);
  for (const im of own) { if (seen.has(im.src)) continue; seen.add(im.src); imgs.push({ src: im.src, w: im.w, h: im.h, tag: im.tag }); }
  const offer = [].concat(ld.offers || [])[0];
  const price = null;      // 总规则：布展内容不带产品金额
  const specs = d.specs.filter(([k, v]) => k && v && k.length <= 12 && !PRICE_KEY.test(k) && !MONEY.test(k + ' ' + v) && !/할인|折扣|优惠|discount|割引/i.test(v)).slice(0, 12);
  const cls = classify(name + ' ' + (ld.category || ''));
  const sz = parseSize([desc, ...specs.map(([k, v]) => k + v)]);
  const featuredWord = /主推|新品|推荐|热卖|明星|爆款|镇店|bestseller|featured|new arrival/i.test(name + ' ' + (ld.category || ''));
  return {
    name, url: d.url, key: d.key || '', desc, descQuote: desc.slice(0, 60), price, specs,
    images: imgs.slice(0, 6), ...cls,
    size: sz.h ? { h: sz.h.cm / 100, from: '官网：' + sz.h.quote } : { h: cls.h, from: '' },
    featured: !!(d.homeCard || featuredWord), featuredWhy: d.homeCard ? '首页上展示了它' : (featuredWord ? '名称里写着推荐类的字' : ''),
  };
}

function fromShopify(raw) {
  return raw.shopify.map(sp => {
    const desc = clean(String(sp.body_html || '').replace(/<[^>]+>/g, ' ')).slice(0, 300);
    const cls = classify(sp.title + ' ' + (sp.product_type || '') + ' ' + [].concat(sp.tags || []).join(' '));
    const v = (sp.variants || [])[0];
    const sz = parseSize([desc]);
    return {
      name: clean(sp.title), url: raw.site + '/products/' + sp.handle, key: 'h:' + sp.handle, desc, descQuote: desc.slice(0, 60),
      price: null, specs: [],
      images: (sp.images || []).slice(0, 4).map(im => { const big = Math.max(im.width || 0, im.height || 0), k = big > 1600 ? 1600 / big : 1; return { src: im.src + (im.src.includes('?') ? '&' : '?') + 'width=1600', w: Math.round((im.width || 0) * k), h: Math.round((im.height || 0) * k), tag: '' }; }),
      ...cls, size: sz.h ? { h: sz.h.cm / 100, from: '官网：' + sz.h.quote } : { h: cls.h, from: '' },
      featured: !!sp._onHome, featuredWhy: sp._onHome ? '首页上展示了它' : '',
    };
  });
}
