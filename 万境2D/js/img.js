// 场景图有两档：电脑用 4K（4096 宽，能放大看细节），手机和平板用 2K（2048 宽，下载快、不占满显存）。
// 文件名规则：xxx.jpg 是最早的 1792 初稿，xxx_4k.jpg、xxx_2k.jpg 是放大后的两档。网址加 ?res=2k 或 ?res=4k 可以强制用某一档。
const forced = new URLSearchParams(location.search).get('res');
export const RES = forced === '4k' || forced === '2k' ? forced : matchMedia('(pointer:coarse)').matches || Math.max(screen.width, screen.height) < 1200 ? '2k' : '4k';
export const pic = (u, res = RES) => typeof u === 'string' && /^assets\/(?:(?:bg|cut|booth)\/[\w]+|skeletons\/(?:S|M|L|XL)\d(?:_[A-Z]+)?)\.jpg$/.test(u) && !/_(2k|4k)\.jpg$/.test(u) ? u.replace(/\.jpg$/, `_${res}.jpg`) : u;
