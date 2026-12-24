/* 预计算逐年的版图：国 → 省 → 城三层。站点位置逐年平滑移动，权重用牛顿法解到面积恰好等于份额。
   用法：node tools/layout.js build/vol.bin build/meta.json build/layout_vol.bin */
const fs = require('fs'), path = require('path');
const Geo = require('../assets/geo.js');
const [, , fIn, fMeta, fOut] = process.argv;
const M = JSON.parse(fs.readFileSync(fMeta));             // {ny, nations:[{id,home:[x,y],prov:[pi]}], provs:[{n,home?,topics:[ti]}], nt}
const buf = fs.readFileSync(fIn), V = new Float64Array(M.nt * M.ny);
for (let i = 0; i < V.length; i++) V[i] = buf.readDoubleLE(i * 8);
const NN = M.nations.length, NP = M.provs.length, NT = M.nt, NY = M.ny, ALL = NN + NP + NT;
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const land = Geo.continent();

function solve(parent, X, Y, Wt, n, target, relax) {
  const A = Math.abs(Geo.area(parent));
  if (n === 1) { const c = Geo.centroid(parent); X[0] = c[0]; Y[0] = c[1]; Wt[0] = 0; return 0; }
  const cen = Geo.centroid(parent);
  for (let i = 0; i < n; i++) {                            // 站点必须在父多边形内，且不重合
    let g = 0; while (!Geo.inside(parent, X[i], Y[i]) && g++ < 60) { X[i] += (cen[0] - X[i]) * 0.15; Y[i] += (cen[1] - Y[i]) * 0.15; }
    for (let j = 0; j < i; j++) if (Math.hypot(X[i] - X[j], Y[i] - Y[j]) < 1e-4) { X[i] += (rnd() - 0.5) * 0.02; Y[i] += (rnd() - 0.5) * 0.02; }
  }
  const T = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) s += target[i];
  let fl = A * 2e-5; for (let i = 0; i < n; i++) T[i] = Math.max(s ? target[i] / s * A : A / n, fl);
  s = T.reduce((a, b) => a + b); for (let i = 0; i < n; i++) T[i] *= A / s;
  let err = 1;
  for (let r = 0; r <= relax; r++) {
    err = newton(parent, X, Y, Wt, n, T, r === relax ? 40 : 14, r === relax ? 0.004 : 0.03);
    if (r < relax) {
      const c = Geo.power(parent, X, Y, Wt, n);
      const f = relax > 8 ? 0.8 : 0.3;
      for (let i = 0; i < n; i++) if (c[i]) { const g = Geo.centroid(c[i]); X[i] += (g[0] - X[i]) * f; Y[i] += (g[1] - Y[i]) * f; }
    }
  }
  return err;
}

function areas(parent, X, Y, W, n) {
  const [c, e] = Geo.power(parent, X, Y, W, n, true), a = new Float64Array(n);
  for (let i = 0; i < n; i++) a[i] = c[i] ? Math.abs(Geo.area(c[i])) : 0;
  return [c, e, a];
}
function newton(parent, X, Y, W, n, T, maxit, tol) {
  let [c, e, a] = areas(parent, X, Y, W, n), mt = Infinity;
  for (let i = 0; i < n; i++) mt = Math.min(mt, T[i]);
  if (a.some(x => x < mt * 0.02)) { W.fill(0, 0, n); [c, e, a] = areas(parent, X, Y, W, n); }  // 从维诺图重来，保证人人有地
  let floor = Infinity; for (let i = 0; i < n; i++) floor = Math.min(floor, a[i], T[i]); floor *= 0.4;
  const rel = q => { let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(q[i] - T[i]) / (T[i] + 0.6)); return m; };
  const l2 = q => { let m = 0; for (let i = 0; i < n; i++) m += (q[i] - T[i]) ** 2; return m; };
  for (let it = 0; it < maxit; it++) {
    if (rel(a) < tol) break;
    // 雅可比：-∂面积_i/∂w_j = 边长/(2·距离)
    const m = n - 1, J = new Float64Array(m * m), b = new Float64Array(m);
    for (let i = 0; i < n; i++) {
      if (!c[i]) continue; const p = c[i], q = e[i], k = q.length;
      for (let u = 0; u < k; u++) {
        const j = q[u]; if (j < 0) continue; const v = (u + 1) % k;
        const len = Math.hypot(p[2 * v] - p[2 * u], p[2 * v + 1] - p[2 * u + 1]), d = Math.hypot(X[i] - X[j], Y[i] - Y[j]) || 1e-6, h = len / (2 * d);
        if (i < m) { J[i * m + i] += h; if (j < m) J[i * m + j] -= h; }
      }
      if (i < m) { b[i] = T[i] - a[i]; J[i * m + i] += 1e-9; }
    }
    const dw = cholesky(J, b, m); if (!dw) break;
    let t = 1, ok = false; const base = l2(a), W0 = W.slice(0, n);
    for (let k = 0; k < 24; k++, t *= 0.5) {
      for (let i = 0; i < m; i++) W[i] = W0[i] + t * dw[i]; W[n - 1] = W0[n - 1];
      const r = areas(parent, X, Y, W, n); let mn = Infinity; for (let i = 0; i < n; i++) mn = Math.min(mn, r[2][i]);
      if (mn >= floor && l2(r[2]) < base * (1 - 0.2 * t)) { [c, e, a] = r; ok = true; break; }
    }
    if (!ok) { for (let i = 0; i < n; i++) W[i] = W0[i]; break; }
  }
  let mean = 0; for (let i = 0; i < n; i++) mean += W[i]; mean /= n; for (let i = 0; i < n; i++) W[i] -= mean;
  return rel(a);
}
function cholesky(A, b, n) {
  // 对称化后做 LDLᵀ
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) { const v = (A[i * n + j] + A[j * n + i]) / 2; A[i * n + j] = v; }
  for (let j = 0; j < n; j++) {
    let d = A[j * n + j]; for (let k = 0; k < j; k++) d -= A[j * n + k] ** 2; if (d <= 1e-14) d = 1e-9; d = Math.sqrt(d); A[j * n + j] = d;
    for (let i = j + 1; i < n; i++) { let s = A[i * n + j]; for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k]; A[i * n + j] = s / d; }
  }
  const x = Float64Array.from(b);
  for (let i = 0; i < n; i++) { let s = x[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * x[k]; x[i] = s / A[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = x[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * x[k]; x[i] = s / A[i * n + i]; }
  return x.every(Number.isFinite) ? x : null;
}

// 当前状态
const PX = new Float64Array(ALL), PY = new Float64Array(ALL), PW = new Float64Array(ALL), CX = new Float64Array(NN + NP), CY = new Float64Array(NN + NP), CS = new Float64Array(NN + NP);
const out = new Float32Array(NY * ALL * 3);
const sumT = (ts, y) => { let s = 0; for (const t of ts) s += V[t * NY + y]; return s; };

function level(parent, ids, off, targets, pid, first, relax0) {
  const n = ids.length, X = new Float64Array(n), Y = new Float64Array(n), W = new Float64Array(n), c = Geo.centroid(parent), S = Math.sqrt(Math.abs(Geo.area(parent)));
  if (first) {
    ids.forEach((id, i) => { const h = pid < 0 ? M.nations[id].home : off === NN ? M.provs[id].home : null;
      if (pid < 0) { X[i] = h[0]; Y[i] = h[1]; }
      else if (h) { X[i] = c[0] + h[0] * S * 0.42 + (rnd() - 0.5) * 2; Y[i] = c[1] + h[1] * S * 0.42 + (rnd() - 0.5) * 2; }
      else { X[i] = c[0] + M.off[id][0] * S * 0.45 + (rnd() - 0.5) * 0.5; Y[i] = c[1] + M.off[id][1] * S * 0.45 + (rnd() - 0.5) * 0.5; } });
  } else {
    const k = pid < 0 ? 1 : S / CS[pid], dx = pid < 0 ? 0 : c[0] - CX[pid], dy = pid < 0 ? 0 : c[1] - CY[pid];
    ids.forEach((id, i) => { const g = off + id;
      X[i] = pid < 0 ? PX[g] : c[0] + (PX[g] - CX[pid]) * k; Y[i] = pid < 0 ? PY[g] : c[1] + (PY[g] - CY[pid]) * k; W[i] = PW[g] * k * k; });
  }
  if (pid >= 0) { CX[pid] = c[0]; CY[pid] = c[1]; CS[pid] = S; }
  const err = solve(parent, X, Y, W, n, targets, relax0);
  ids.forEach((id, i) => { const g = off + id; PX[g] = X[i]; PY[g] = Y[i]; PW[g] = W[i]; });
  return [Geo.power(parent, X, Y, W, n), err];
}
let worst = [0, 0, 0], bad = 0;
function frame(y, first) {
  const nid = M.nations.map((_, i) => i), nt = nid.map(i => sumT(M.nations[i].prov.flatMap(p => M.provs[p].topics), y));
  const [nc, e0] = level(land, nid, 0, nt, -1, first, first ? 60 : 1); worst[0] = Math.max(worst[0], e0);
  nid.forEach(i => {
    const ps = M.nations[i].prov; if (!nc[i]) { bad++; return; }
    const [pc, e1] = level(nc[i], ps, NN, ps.map(p => sumT(M.provs[p].topics, y)), i, first, first ? 40 : 1); worst[1] = Math.max(worst[1], e1);
    ps.forEach((p, k) => {
      if (!pc[k]) { bad++; return; }
      const ts = M.provs[p].topics, [tc, e2] = level(pc[k], ts, NN + NP, ts.map(t => V[t * NY + y]), NN + p, first, first ? 30 : 1); worst[2] = Math.max(worst[2], e2);
      tc.forEach((z, j) => { if (!z && V[ts[j] * NY + y] > 0) bad++; });
    });
  });
  for (let g = 0; g < ALL; g++) { const o = (y * ALL + g) * 3; out[o] = PX[g]; out[o + 1] = PY[g]; out[o + 2] = PW[g]; }
}
const mid = Math.floor(NY * 0.6), t0 = Date.now();
frame(mid, true);
const keep = [PX, PY, PW, CX, CY, CS].map(a => a.slice());
for (let y = mid + 1; y < NY; y++) frame(y, false);
[PX, PY, PW, CX, CY, CS].forEach((a, i) => a.set(keep[i]));
for (let y = mid - 1; y >= 0; y--) frame(y, false);
fs.writeFileSync(fOut, Buffer.from(out.buffer));
console.log('版图', path.basename(fOut), '最大相对误差 国/省/城', worst.map(x => x.toFixed(4)).join(' / '), '缺格', bad, ((Date.now() - t0) / 1000).toFixed(0) + '秒');
