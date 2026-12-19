// 生成「听岚茶器」示例官网：node sample-site/build.mjs
//
// 这是测试“贴链接自动布展”用的虚构商家：品牌、公司、价格、历程都是编的；图是 Tripo 出图页（GPT Image 2.5）生成的示例图，
// 每张图都带 data-tag="示例图·AI生成"，布展台读到以后会原样标出来。
// 网站结构照常见的品牌官网做：首页（品牌大图 + 主推）、全部产品、产品详情（带结构化数据、参数表、相关产品）、关于（品牌故事 + 历程）。
// 故意留的几处，用来测布展台的“拿不准的几处”：掇球壶、建盏没写高度；价格都要商家确认。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const TAG = '示例图·AI生成';
const BRAND = '听岚茶器', LEGAL = '听岚茶器有限公司';

const P = [
  ['P01', '朱泥石瓢壶', '紫砂壶', 1680, ['P01.webp', 'D01.jpg', 'D02.jpg'], '选用宜兴黄龙山朱泥，泥性紧结，出汤利落。三角形壶身稳重，直流嘴出水有力，桥形钮便于提拿。适合泡乌龙、岩茶。', [['泥料', '朱泥'], ['容量', '200 毫升'], ['尺寸', '高约8厘米'], ['工艺', '全手工']]],
  ['P02', '紫泥西施壶', '紫砂壶', 1280, ['P02.webp', 'D03.jpg'], '壶身圆润饱满，倒把握持顺手，短流出水圆柔。紫泥颜色沉稳，越养越润。', [['泥料', '紫泥'], ['容量', '240 毫升'], ['尺寸', '高约9厘米'], ['工艺', '全手工']]],
  ['P03', '段泥仿古壶', '紫砂壶', 1180, ['P03.webp'], '段泥本色米黄，颗粒感明显。扁圆壶身配大口盖，投茶、清洗都方便。', [['泥料', '段泥'], ['容量', '260 毫升'], ['尺寸', '高约9厘米'], ['工艺', '半手工']]],
  ['P04', '黑泥汉瓦壶', '紫砂壶', 1380, ['P04.webp'], '汉瓦造型扁平矮身，宽底稳当。黑泥乌润带微光，适合泡熟普和老白茶。', [['泥料', '黑泥'], ['容量', '220 毫升'], ['尺寸', '高约7厘米'], ['工艺', '全手工']]],
  ['P05', '紫泥掇球壶', '紫砂壶', 1580, ['P05.jpg'], '壶身、壶盖、壶钮三球相叠，大小呼应，是紫砂的传统器型。', [['泥料', '紫泥'], ['容量', '300 毫升'], ['工艺', '全手工']]],
  ['P06', '龙泉青瓷茶叶罐', '茶叶罐', 368, ['P06.webp'], '粉青釉色温润如玉，罐口密封好，存放绿茶、白茶。', [['材质', '龙泉青瓷'], ['尺寸', '高约15厘米'], ['容量', '约150克茶叶']]],
  ['P07', '纯锡茶叶罐', '茶叶罐', 520, ['P07.webp'], '锡罐隔潮避光，素面细锤纹，越用越亮。', [['材质', '纯锡（99.9%）'], ['尺寸', '高约14厘米']]],
  ['P08', '粉彩缠枝花茶叶罐', '茶叶罐', 428, ['P08.webp'], '胭脂红底配粉彩缠枝花卉，喜庆，适合做礼品。', [['材质', '景德镇瓷'], ['尺寸', '高约15厘米']]],
  ['P09', '霁蓝描金茶叶罐', '茶叶罐', 458, ['P09.webp'], '霁蓝釉面描金缠枝纹，蓝金相衬，端庄大气。', [['材质', '景德镇瓷'], ['尺寸', '高约15厘米']]],
  ['P10', '福鼎白茶饼 357克', '茶叶', 298, ['P10.webp'], '福鼎白牡丹压制，棉纸包装，配胡桃木饼架，可以直接摆在茶席上。', [['产地', '福建福鼎'], ['净含量', '357 克'], ['尺寸', '高约22厘米（含木架）']]],
  ['P11', '正山小种红茶纸罐', '茶叶', 168, ['P11.webp'], '武夷山正山小种，牛皮纸罐配朱红腰封，日常自饮。', [['产地', '福建武夷山'], ['净含量', '100 克'], ['尺寸', '高约16厘米']]],
  ['P12', '汝窑天青品茗杯', '杯盏', 128, ['P12.webp'], '天青釉薄胎，开片自然，单只装。', [['材质', '汝窑'], ['尺寸', '口径约7厘米，高约4.5厘米']]],
  ['P13', '兔毫建盏', '杯盏', 680, ['P13.webp'], '黑釉上金褐色兔毫细密，束口造型，适合点茶、斗茶。', [['材质', '建窑'], ['口径', '约11厘米']]],
  ['P14', '汝窑公道杯', '公道杯', 238, ['P14.webp'], '天青色汝窑公道杯，小流口断水干净。', [['材质', '汝窑'], ['尺寸', '高约9厘米']]],
  ['P15', '青花缠枝莲盖碗', '盖碗', 398, ['P15.jpg'], '碗、盖、托三件，青花缠枝莲纹，拿取不烫手。', [['材质', '景德镇青花瓷'], ['尺寸', '高约10厘米']]],
  ['P16', '铸铁提梁煮水壶', '煮水器', 1280, ['P16.webp'], '铸铁霰点纹壶身配铜色提梁，煮水圆润，可用炭炉或电陶炉。', [['材质', '铸铁'], ['容量', '1.2 升'], ['尺寸', '高约22厘米']]],
  ['P17', '青花山水大茶仓', '镇店之宝', 3800, ['P17.webp'], '景德镇青花山水纹大茶仓，圆肩带盖，可存放大量茶叶，也是茶室的陈设。', [['材质', '景德镇青花瓷'], ['尺寸', '高约40厘米']]],
];
const FEATURED = ['P01', 'P02', 'P03', 'P04', 'P05'];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const price = n => '¥' + n.toLocaleString('en-US');

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect x="6" y="6" width="108" height="108" rx="10" fill="#a8341f"/>
  <rect x="14" y="14" width="92" height="92" rx="6" fill="none" stroke="#f6e7cf" stroke-width="3"/>
  <text x="60" y="56" text-anchor="middle" font-family="STKaiti,KaiTi,Kaiti SC,serif" font-size="34" fill="#f6e7cf">听岚</text>
  <text x="60" y="94" text-anchor="middle" font-family="STKaiti,KaiTi,Kaiti SC,serif" font-size="26" fill="#f6e7cf" letter-spacing="6">茶器</text>
</svg>`;

const css = `
:root{--ink:#2a1d16;--soft:#7a6a5e;--line:#e8ddd0;--red:#a8341f;--bg:#faf6f0}
*{box-sizing:border-box}body{margin:0;font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);background:var(--bg);line-height:1.75}
a{color:inherit;text-decoration:none}
.demo{padding:7px 16px;text-align:center;font-size:13px;color:#fff;background:#5b3a29}
header{display:flex;align-items:center;gap:18px;max-width:1120px;margin:0 auto;padding:14px 20px}
header .logo{width:52px;height:52px}header .brand{font-family:"STKaiti","KaiTi",serif;font-size:24px;letter-spacing:.2em}
header nav{margin-left:auto;display:flex;gap:26px;font-size:15px}header nav a:hover{color:var(--red)}
.hero{position:relative;max-width:1120px;margin:0 auto;border-radius:14px;overflow:hidden}
.hero img{display:block;width:100%;aspect-ratio:1792/860;object-fit:cover}
.hero .copy{position:absolute;left:48px;bottom:44px;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.45)}
.hero h1{margin:0;font-family:"STKaiti","KaiTi",serif;font-size:46px;letter-spacing:.18em;font-weight:400}.hero p{margin:6px 0 0;font-size:17px}
section{max-width:1120px;margin:0 auto;padding:36px 20px 8px}section h2{font-family:"STKaiti","KaiTi",serif;font-weight:400;font-size:28px;letter-spacing:.12em;margin:0 0 18px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:18px}
.card{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden;transition:box-shadow .2s}.card:hover{box-shadow:0 6px 22px rgba(60,30,10,.12)}
.card img{display:block;width:100%;aspect-ratio:1;object-fit:contain;background:#fff}.card .t{padding:10px 14px 12px}.card b{display:block;font-weight:500}.card span{color:var(--red);font-size:14px}
.card small{display:block;color:var(--soft);font-size:12px}
.crumb{max-width:1120px;margin:0 auto;padding:10px 20px;font-size:13px;color:var(--soft)}
.product{max-width:1120px;margin:0 auto;padding:10px 20px 20px;display:grid;grid-template-columns:1.1fr 1fr;gap:34px}
.gallery img{display:block;width:100%;border-radius:12px;background:#fff;border:1px solid var(--line)}.gallery .more{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
.info small{color:var(--red);letter-spacing:.2em}.info h1{margin:4px 0 6px;font-family:"STKaiti","KaiTi",serif;font-weight:400;font-size:36px;letter-spacing:.1em}
.info .price{font-size:24px;color:var(--red);margin:0 0 12px}.info .desc{color:#4b3d33}
.info dl{display:grid;grid-template-columns:auto 1fr;gap:6px 18px;margin:16px 0;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.info dt{color:var(--soft)}.info dd{margin:0}
.about{max-width:860px}.about img{width:100%;border-radius:12px;margin:8px 0 18px}.about ol{padding-left:0;list-style:none}.about li{padding:6px 0;border-bottom:1px dashed var(--line)}
footer{margin-top:40px;padding:26px 20px;text-align:center;color:var(--soft);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:760px){.product{grid-template-columns:1fr}.hero h1{font-size:30px}header nav{gap:14px}}
`;

const page = (title, body, { depth = 0, head = '' } = {}) => {
  const up = depth ? '../' : '';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="听岚茶器：宜兴手工紫砂壶、茶叶罐和茶席器物。（示例商家，虚构品牌）">
<meta property="og:site_name" content="${BRAND}">
<meta name="theme-color" content="#a8341f">
<link rel="icon" href="${up}images/logo.svg">
<link rel="stylesheet" href="${up}site.css">
${head}
</head>
<body>
<div class="demo">示例商家官网：品牌、公司、价格、历程都是虚构的；图片是 AI 生成的示例图。用来测试万境布展台的“贴链接自动布展”。</div>
<header>
  <a href="${up}index.html"><img class="logo" src="${up}images/logo.svg" alt="${BRAND} LOGO"></a>
  <a class="brand" href="${up}index.html">${BRAND}</a>
  <nav><a href="${up}index.html">首页</a><a href="${up}products.html">全部产品</a><a href="${up}about.html">关于听岚</a><a href="${up}about.html#contact">联系我们</a></nav>
</header>
${body}
<footer>© 2026 ${LEGAL}（虚构的示例公司） · 地址：测试市测试路 1 号（示例） · 本站内容仅用于测试</footer>
</body>
</html>
`;
};

const card = (p, up = '') => `<a class="card" href="${up}product/${p[0]}.html"><img src="${up}images/${p[4][0]}" alt="${esc(p[1])}" data-tag="${TAG}"><div class="t"><small>${esc(p[2])}</small><b>${esc(p[1])}</b><span>${price(p[3])}</span></div></a>`;

// 首页
fs.writeFileSync(path.join(DIR, 'index.html'), page(BRAND + ' · 宜兴手工紫砂与茶器', `
<div class="hero"><img src="images/X02.webp" alt="听岚茶室" data-tag="${TAG}"><div class="copy"><h1>一壶一器，慢煮光阴</h1><p>宜兴手工紫砂壶 · 茶叶罐 · 茶席器物</p></div></div>
<section><h2>主推新品</h2><div class="grid">${P.filter(p => FEATURED.includes(p[0])).map(p => card(p)).join('')}</div></section>
<section><h2>镇店之宝</h2><div class="grid">${card(P.find(p => p[0] === 'P17'))}</div></section>
`));

// 全部产品
fs.writeFileSync(path.join(DIR, 'products.html'), page('全部产品 · ' + BRAND, `
<section><h2>全部产品</h2><div class="grid">${P.map(p => card(p)).join('')}</div></section>
`));

// 产品详情
fs.mkdirSync(path.join(DIR, 'product'), { recursive: true });
for (const p of P) {
  const [id, name, series, pr, imgs, desc, specs] = p;
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name, sku: 'TL-' + id, category: series, brand: { '@type': 'Brand', name: BRAND },
    image: imgs.map(f => 'http://localhost:4301/images/' + f), description: desc, offers: { '@type': 'Offer', price: String(pr), priceCurrency: 'CNY', availability: 'https://schema.org/InStock' } };
  const related = P.filter(q => q[0] !== id && q[2] === series).slice(0, 3);
  fs.writeFileSync(path.join(DIR, 'product', id + '.html'), page(name + ' · ' + BRAND, `
<div class="crumb"><a href="../index.html">首页</a> › <a href="../products.html">全部产品</a> › ${esc(name)}</div>
<main>
<article class="product">
  <div class="gallery"><img src="../images/${imgs[0]}" alt="${esc(name)}" data-tag="${TAG}">${imgs.length > 1 ? `<div class="more">${imgs.slice(1).map(f => `<img src="../images/${f}" alt="${esc(name)} 细节" data-tag="${TAG}">`).join('')}</div>` : ''}</div>
  <div class="info">
    <small>${esc(series)}</small>
    <h1>${esc(name)}</h1>
    <p class="price">${price(pr)}</p>
    <p class="desc">${esc(desc)}</p>
    <dl>${specs.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <p class="desc">图片为示例图（AI 生成），价格为示例数据。</p>
  </div>
</article>
${related.length ? `<section><h2>同系列</h2><div class="grid">${related.map(q => card(q, '../')).join('')}</div></section>` : ''}
</main>
`, { depth: 1, head: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` }));
}

// 关于
fs.writeFileSync(path.join(DIR, 'about.html'), page('关于听岚 · ' + BRAND, `
<main><section class="about">
  <h1>关于听岚</h1>
  <p>听岚茶器是一家做宜兴手工紫砂壶的小工作室，也做茶叶罐和茶席上用得到的器物。我们相信一把好壶要慢慢养，所以每一把都由师傅从打泥片开始手工完成。</p>
  <p>工作室在宜兴丁蜀镇，选用本地的朱泥、紫泥和段泥。除了自己做壶，也和景德镇、龙泉的窑口合作，挑选适合日常泡茶的瓷器。</p>
  <img src="images/X03.webp" alt="手工拍打泥片围成壶身" data-tag="${TAG}">
  <h2>发展历程</h2>
  <ol>
    <li>2009年 在丁蜀镇开了第一间制壶工作室</li>
    <li>2015年 开始与景德镇、龙泉的窑口合作茶叶罐和杯盏</li>
    <li>2021年 第一次参加北京国际茶业展</li>
    <li>2025年 开设线上官网和茶器体验空间</li>
  </ol>
  <h2 id="contact">联系我们</h2>
  <p>商务合作请在万境展位里和我们聊。（示例商家，没有真实联系方式）</p>
</section></main>
`));

fs.writeFileSync(path.join(DIR, 'site.css'), css.trim() + '\n');
fs.writeFileSync(path.join(DIR, 'images', 'logo.svg'), logoSvg);
fs.writeFileSync(path.join(DIR, 'robots.txt'), 'User-agent: *\nDisallow: /admin/\n');
console.log('示例官网生成好了：' + (P.length + 3) + ' 页');
