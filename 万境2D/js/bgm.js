// 不用音乐文件，浏览器现场合成。第二版：慢一点、暖一点——像电钢琴的分解和弦，一个音一个音慢慢弹，底下垫一层很轻的长音。
// 和弦循环 Dmaj9 → Bm7 → Gmaj7 → A6sus，每个 10 秒，每个和弦慢慢弹 6 个音（偶尔漏一个，听着不机械）。
// 只在天穹港出发大厅、开着声音时响；离开大厅、关声音时 1.5 秒内淡出。总音量比第一版低一半多（0.11 → 0.045）。
const VOL = 0.045, BAR = 10;
const ROOT = [73.42, 61.74, 49.0, 55.0];      // 低音：D2 B1 G1 A1
const ARP = [[293.66, 369.99, 440.0, 554.37, 659.25, 554.37], [246.94, 293.66, 369.99, 440.0, 587.33, 440.0], [196.0, 246.94, 293.66, 369.99, 493.88, 369.99], [220.0, 293.66, 329.63, 369.99, 493.88, 440.0]];
let ctx = null, out = null, bus = null, echo = null, timer = null, nextBar = 0, bar = 0, on = false;

function build() {      // 要在点击里调用一次（手机浏览器只在点击时放行声音）
  if (ctx) return; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(out);
  bus = ctx.createGain(); bus.gain.value = 1; bus.connect(lp);
  const dl = ctx.createDelay(1.5); dl.delayTime.value = 0.62; const fb = ctx.createGain(); fb.gain.value = 0.35; const wet = ctx.createGain(); wet.gain.value = 0.35;
  dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(lp); echo = dl;
}
function drone(t, f) {      // 底下的长音：低音和高八度两只正弦，慢起慢落，很轻
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 4); g.gain.linearRampToValueAtTime(0.0001, t + BAR + 2.5); g.connect(bus);
  [[f, 1], [f * 2, 0.4]].forEach(([fr, k]) => { const o = ctx.createOscillator(), h = ctx.createGain(); o.type = 'sine'; o.frequency.value = fr; h.gain.value = k; o.connect(h); h.connect(g); o.start(t); o.stop(t + BAR + 2.6); });
}
function key(t, f) {      // 电钢琴一样的音：正弦 + 一点三角波，轻轻敲下去，3.5 秒慢慢消失，带一点颤音，送一份进回声
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
  const tg = ctx.createGain(); tg.gain.value = 1; g.connect(tg); tg.connect(bus); tg.connect(echo);      // 颤音放在音量包络后面，音落下去颤音也跟着没了
  const trem = ctx.createOscillator(), td = ctx.createGain(); trem.frequency.value = 4.5; td.gain.value = 0.12; trem.connect(td); td.connect(tg.gain); trem.start(t); trem.stop(t + 3.6);
  [['sine', f, 1], ['triangle', f, 0.18]].forEach(([ty, fr, k]) => { const o = ctx.createOscillator(), h = ctx.createGain(); o.type = ty; o.frequency.value = fr; h.gain.value = k; o.connect(h); h.connect(g); o.start(t); o.stop(t + 3.6); });
}
function schedule() {      // 提前排好下一小节
  if (!on || !ctx) return;
  while (nextBar < ctx.currentTime + 1) {
    const i = bar++ % ARP.length, t = nextBar;
    drone(t, ROOT[i]);
    ARP[i].forEach((f, k) => { if (k === 0 || Math.random() < 0.85) key(t + 0.3 + k * 1.5 + Math.random() * 0.12, f); });
    nextBar += BAR;
  }
}
// want：此刻该不该响。每一帧调都行，只在变了的时候动手。
export function set(want) {
  if (want === on) return; if (want && !ctx) return;      // 还没在点击里 build 过：先不响
  on = want; const n = ctx.currentTime; out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(out.gain.value, n);
  if (on) { ctx.resume?.(); out.gain.linearRampToValueAtTime(VOL, n + 3); if (nextBar < n) nextBar = n + 0.05; schedule(); timer = setInterval(schedule, 500); }
  else { out.gain.linearRampToValueAtTime(0.0001, n + 1.5); clearInterval(timer); timer = null; }
}
export const init = build;
