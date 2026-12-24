/* 版图几何：加权幂图（面积 = 份额）与边界的自然弯曲。浏览器与 Node 共用。 */
(function (root) {
  'use strict';
  const W = 1000, H = 640;

  // 大陆轮廓：略不对称的凸形
  function continent() {
    const p = [];
    for (let i = 0; i < 72; i++) {
      const t = i / 72 * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), e = 2 / 2.35;
      let x = Math.sign(c) * Math.abs(c) ** e * 462, y = Math.sign(s) * Math.abs(s) ** e * 286;
      x *= 1 + 0.03 * Math.sin(t + 0.7); y *= 1 + 0.035 * Math.cos(2 * t - 0.5);
      p.push(500 + x, 320 + y);
    }
    return Float64Array.from(p);
  }

  function area(p) {
    let a = 0; const n = p.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
    return a / 2;
  }
  function centroid(p) {
    let a = 0, x = 0, y = 0; const n = p.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const c = p[j] * p[i + 1] - p[i] * p[j + 1]; a += c; x += (p[j] + p[i]) * c; y += (p[j + 1] + p[i + 1]) * c;
    }
    return a ? [x / (3 * a), y / (3 * a)] : [p[0], p[1]];
  }
  function inside(p, x, y) {            // 凸多边形，逆/顺时针都可
    let s = 0; const n = p.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const c = (p[i] - p[j]) * (y - p[j + 1]) - (p[i + 1] - p[j + 1]) * (x - p[j]);
      if (c > 1e-9) { if (s < 0) return false; s = 1; } else if (c < -1e-9) { if (s > 0) return false; s = -1; }
    }
    return true;
  }

  /* 幂图。parent: 凸多边形 [x,y,...]；返回每个站点的单元（可能为 null）及每条边对着谁（<0 为外边界）。 */
  let bx = new Float64Array(512), by = new Float64Array(512), be = new Int32Array(512);
  let cx = new Float64Array(512), cy = new Float64Array(512), ce = new Int32Array(512);
  function power(parent, X, Y, Wt, n, edges) {
    const out = new Array(n), lab = edges ? new Array(n) : null, m0 = parent.length / 2;
    for (let i = 0; i < n; i++) {
      let m = m0; const xi = X[i], yi = Y[i], wi = Wt[i], ni = xi * xi + yi * yi - wi; let R = 0;
      for (let k = 0; k < m; k++) {
        bx[k] = parent[2 * k]; by[k] = parent[2 * k + 1]; be[k] = -1 - k;
        const d = (bx[k] - xi) ** 2 + (by[k] - yi) ** 2; if (d > R) R = d;
      }
      R = Math.sqrt(R);
      for (let j = 0; j < n && m; j++) {
        if (j === i) continue;
        const ax = 2 * (X[j] - xi), ay = 2 * (Y[j] - yi), b = X[j] * X[j] + Y[j] * Y[j] - Wt[j] - ni, L = Math.hypot(ax, ay);
        if (L < 1e-9) { if (Wt[j] > wi || (Wt[j] === wi && j < i)) m = 0; continue; }
        if ((b - ax * xi - ay * yi) / L >= R) continue;
        let q = 0, cut = false, px = bx[m - 1], py = by[m - 1], pe = be[m - 1], pv = ax * px + ay * py - b;
        for (let k = 0; k < m; k++) {
          const x = bx[k], y = by[k], v = ax * x + ay * y - b;
          if ((pv <= 0) !== (v <= 0)) {
            const t = pv / (pv - v); cx[q] = px + (x - px) * t; cy[q] = py + (y - py) * t;
            ce[q++] = pv <= 0 ? j : pe; cut = true;
          }
          if (v <= 0) { cx[q] = x; cy[q] = y; ce[q++] = be[k]; }
          px = x; py = y; pe = be[k]; pv = v;
        }
        if (!cut) { if (q === 0) m = 0; continue; }
        [bx, cx] = [cx, bx]; [by, cy] = [cy, by]; [be, ce] = [ce, be]; m = q; R = 0;
        for (let k = 0; k < m; k++) { const d = (bx[k] - xi) ** 2 + (by[k] - yi) ** 2; if (d > R) R = d; }
        R = Math.sqrt(R);
      }
      if (m < 3) { out[i] = null; if (lab) lab[i] = null; continue; }
      const p = new Float64Array(2 * m); for (let k = 0; k < m; k++) { p[2 * k] = bx[k]; p[2 * k + 1] = by[k]; }
      out[i] = p; if (lab) lab[i] = be.slice(0, m);
    }
    return edges ? [out, lab] : out;
  }

  // 边界弯曲：无散度位移（面积基本不变），预先算在网格上
  const G = 4, GX = W / G + 9, GY = H / G + 9, DX = new Float32Array(GX * GY), DY = new Float32Array(GX * GY);
  (function () {
    let s = 20261224; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, w = [];
    [[150, 5.2, 5], [62, 2.6, 7], [27, 1.05, 9]].forEach(([len, amp, k]) => {
      for (let i = 0; i < k; i++) {
        const a = r() * 6.283, f = 2 * Math.PI / (len * (0.75 + 0.5 * r()));
        w.push([f * Math.cos(a), f * Math.sin(a), r() * 6.283, amp * 1.5 / Math.sqrt(k)]);
      }
    });
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const x = (i - 4) * G, y = (j - 4) * G; let dx = 0, dy = 0;
      for (const [a, b, p, m] of w) { const c = Math.cos(a * x + b * y + p) * m, k = Math.hypot(a, b); dx += c * b / k; dy -= c * a / k; }
      DX[j * GX + i] = dx; DY[j * GX + i] = dy;
    }
  })();
  function warpInto(x, y, o) {
    let u = x / G + 4, v = y / G + 4; let i = u | 0, j = v | 0; if (i < 0) i = 0; if (j < 0) j = 0; if (i > GX - 2) i = GX - 2; if (j > GY - 2) j = GY - 2;
    const fx = u - i, fy = v - j, k = j * GX + i, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, d = fx * fy;
    o[0] = x + a * DX[k] + b * DX[k + 1] + c * DX[k + GX] + d * DX[k + GX + 1];
    o[1] = y + a * DY[k] + b * DY[k + 1] + c * DY[k + GX] + d * DY[k + GX + 1];
  }
  const T = [0, 0];
  /* 把多边形沿弯曲后的边界画进路径；seg 为细分长度 */
  function trace(path, p, seg) {
    const n = p.length; let x0 = p[n - 2], y0 = p[n - 1], first = true;
    for (let i = 0; i < n; i += 2) {
      const x1 = p[i], y1 = p[i + 1], k = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / seg));
      for (let s = 0; s < k; s++) {
        warpInto(x0 + (x1 - x0) * s / k, y0 + (y1 - y0) * s / k, T);
        if (first) { path.moveTo(T[0], T[1]); first = false; } else path.lineTo(T[0], T[1]);
      }
      x0 = x1; y0 = y1;
    }
    path.closePath();
  }
  function warp(x, y) { const o = [0, 0]; warpInto(x, y, o); return o; }
  function unwarp(x, y) { let u = x, v = y; for (let k = 0; k < 6; k++) { warpInto(u, v, T); u += x - T[0]; v += y - T[1]; } return [u, v]; }

  root.Geo = { W, H, continent, area, centroid, inside, power, trace, warp, unwarp };
  if (typeof module !== 'undefined') module.exports = root.Geo;
})(typeof window !== 'undefined' ? window : globalThis);
