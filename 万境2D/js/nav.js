// 可走范围和找路。坐标都用场景坐标（主画面按 2000 宽算）。
export function inPoly(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export class Nav {
  constructor(scene, cell = 6) {
    this.cell = cell; this.W = Math.ceil(scene.w / cell); this.H = Math.ceil(scene.h / cell);
    this.ok = new Uint8Array(this.W * this.H);
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const p = [(x + .5) * cell, (y + .5) * cell];
      if (inPoly(p, scene.walk) && !(scene.blocks || []).some(b => inPoly(p, b))) this.ok[y * this.W + x] = 1;
    }
  }
  cellOf(p) { return [Math.min(this.W - 1, Math.max(0, Math.floor(p[0] / this.cell))), Math.min(this.H - 1, Math.max(0, Math.floor(p[1] / this.cell)))]; }
  center(c) { return [(c[0] + .5) * this.cell, (c[1] + .5) * this.cell]; }
  walkable(p) { const [x, y] = this.cellOf(p); return !!this.ok[y * this.W + x]; }
  // 离 p 最近的可走点
  nearest(p) {
    if (this.walkable(p)) return p;
    const [cx, cy] = this.cellOf(p); let best = null, bd = 1e9;
    for (let r = 1; r < 80 && !best; r++) {
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= this.W || y >= this.H) continue;
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        if (!this.ok[y * this.W + x]) continue;
        const d = (x - cx) ** 2 + ((y - cy) * 2.2) ** 2;        // 竖直方向差得更“远”：画面里上下是纵深
        if (d < bd) { bd = d; best = [x, y]; }
      }
    }
    return best ? this.center(best) : null;
  }
  // 两点之间能不能直着走
  clear(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (this.cell * .5));
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.walkable([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false; }
    return true;
  }
  // A* 找路，返回拉直后的拐点
  path(from, to) {
    from = this.nearest(from); to = this.nearest(to); if (!from || !to) return null;
    if (this.clear(from, to)) return [from, to];
    const W = this.W, H = this.H, s = this.cellOf(from), e = this.cellOf(to), si = s[1] * W + s[0], ei = e[1] * W + e[0];
    const g = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), open = [si], inOpen = new Uint8Array(W * H);
    g[si] = 0; inOpen[si] = 1; const hh = i => Math.hypot(i % W - e[0], Math.floor(i / W) - e[1]);
    const f = new Float32Array(W * H).fill(1e9); f[si] = hh(si);
    let found = false, guard = 0;
    while (open.length && guard++ < 200000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open.splice(bi, 1)[0]; inOpen[cur] = 0;
      if (cur === ei) { found = true; break; }
      const cx = cur % W, cy = (cur - cx) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx;
        if (!this.ok[ni]) continue;
        if (dx && dy && (!this.ok[cy * W + nx] || !this.ok[ny * W + cx])) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; prev[ni] = cur; f[ni] = ng + hh(ni); if (!inOpen[ni]) { open.push(ni); inOpen[ni] = 1; } }
      }
    }
    if (!found) return null;
    const cells = []; for (let i = ei; i !== -1; i = prev[i]) cells.push(this.center([i % W, Math.floor(i / W)]));
    cells.reverse(); cells[0] = from; cells[cells.length - 1] = to;
    const out = [cells[0]]; let a = 0;
    while (a < cells.length - 1) { let b = cells.length - 1; while (b > a + 1 && !this.clear(cells[a], cells[b])) b--; out.push(cells[b]); a = b; }
    return out;
  }
  // 自查：所有可走的格子是不是都连在一起
  check(start) {
    const W = this.W, H = this.H, s = this.cellOf(this.nearest(start)), seen = new Uint8Array(W * H), q = [s[1] * W + s[0]]; seen[q[0]] = 1; let n = 0;
    while (q.length) { const c = q.pop(); n++; const x = c % W, y = (c - x) / W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ni = ny * W + nx; if (this.ok[ni] && !seen[ni]) { seen[ni] = 1; q.push(ni); } } }
    let total = 0; for (let i = 0; i < W * H; i++) total += this.ok[i];
    return { total, reached: n, unreachable: total - n };
  }
}
