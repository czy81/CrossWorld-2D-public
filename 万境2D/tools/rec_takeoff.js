// 把视频 B 录成视频文件：无界面浏览器逐帧画（第 i 帧画 i/30 秒），按 30 帧/秒的节奏交给 MediaRecorder。
// node tools/rec_takeoff.js [test]   —— test 只测每帧耗时
const path = require('path'), fs = require('fs');
const puppeteer = require(path.join(__dirname, '..', '..', '布展系统', 'node_modules', 'puppeteer-core'));
const test = process.argv[2] === 'test';
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] });
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.setViewport({ width: 1280, height: 720 });
  await pg.goto('http://localhost:4400/tools/takeoff_b.html', { waitUntil: 'load' });
  await pg.waitForFunction('window.__ready', { timeout: 30000 });
  if (test) {
    const r = await pg.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 60; i++) frameAt(i / 30 + 2); const t1 = performance.now(); for (let i = 0; i < 60; i++) frameAt(i / 30 + 8); return { shot1: (t1 - t0) / 60, shot2: (performance.now() - t1) / 60, gl: (() => { const c = document.createElement('canvas').getContext('webgl'); const d = c && c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'none'; })() }; });
    console.log('ms per frame', JSON.stringify(r)); await b.close(); return;
  }
  const res = await pg.evaluate(async () => {
    const { T_TAKEOFF, engineSound } = await import('/js/takeoff.js');
    const cv = document.getElementById('cv'), FPS = 30, N = Math.round(T_TAKEOFF * FPS);
    const ac = new AudioContext(); await ac.resume(); const dest = ac.createMediaStreamDestination(); const snd = engineSound(ac, dest);
    const st = cv.captureStream(0), track = st.getVideoTracks()[0]; st.addTrack(dest.stream.getAudioTracks()[0]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x));
    const mr = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 20e6 }), chunks = []; mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    frameAt(0); mr.start(500); const t0 = performance.now(); let late = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / FPS; snd.set(frameAt(t), 1 - Math.max(0, (t - T_TAKEOFF + 0.7) / 0.7)); track.requestFrame();
      const due = t0 + (i + 1) * 1000 / FPS, w = due - performance.now(); if (w > 0) await new Promise(r => setTimeout(r, w)); else late++;
    }
    snd.stop(); await new Promise(ok => { mr.onstop = ok; mr.stop(); });
    const blob = new Blob(chunks, { type });
    let sent, b64 = null; try { const r = await fetch(`http://localhost:4499/takeoff_B.${type.includes('mp4') ? 'mp4' : 'webm'}`, { method: 'POST', body: blob }); sent = await r.text(); }
    catch (e) { sent = 'fail: ' + e.message; b64 = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }); }      // 4499 没人接：把录好的视频带回来自己存
    return { type, size: blob.size, late, frames: N + 1, sent, b64 };
  });
  if (res.b64) { const f = path.join(__dirname, '..', 'shots', 'takeoff_B.' + (res.type.includes('mp4') ? 'mp4' : 'webm')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(res.b64, 'base64')); res.savedTo = f; delete res.b64; }
  console.log(JSON.stringify(res), 'errors', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(String(e)); process.exit(1); });
