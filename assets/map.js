/* 人类知识疆域图：地图页 */
(async function () {
  'use strict';
  const $ = s => document.querySelector(s), { W, H } = Geo, Y0 = 1980, REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RUL = { vol: ['产量', '当年发表的论文和书有多少'], land: ['引用', '当年全世界的引用落在哪里'], imp: ['影响', '当年被引最多的 1% 出在哪里'] };
  const MODES = { nation: '诸国', ai: '人工智能渗透', diff: '涨落' };
  const WINS = [1, 3, 5, 10, 20, 40];
  const FAM = { hum: ['社会与人文', '#c98a12'], med: ['健康', '#8a4fbf'], bio: ['生命与环境', '#2e8b57'], phy: ['理工', '#1f6fb2'], ai: ['人工智能', '#c2186b'] };
  const LANDS = { hum: ['#ecd6a4', '#e3c78a', '#f0dfb9', '#dcc08a', '#e8cd95'], med: ['#d5c3e6', '#c9b2de', '#dfd1ec'], bio: ['#bcd9c4', '#a9cdb4', '#cbe2d0', '#b3d3ab'], phy: ['#b4cde3', '#a1c0dc', '#c3d8ea', '#abc9da', '#bccbe4'], ai: ['#c2186b'] };

  // —— 数据 ——
  let D, L = {}, WK = null;
  try {
    await Promise.all([Codec.script('assets/data.js'), Codec.script('assets/layout_vol.js')]);
    D = await Codec.unpack(ZS.data);
  } catch (e) { $('#load').textContent = '地图没有打开：' + e.message; return; }
  const NY = D.head.ny, YE = Y0 + NY - 1, NAT = D.head.nations.map(([id, name, fam]) => ({ id, name, fam, prov: [] })), PROV = D.head.provs.map(([n, name, a, b], i) => { NAT[n].prov.push(i); return { n, name, a, b }; });
  const TOP = D.head.topics.map(([id, name, en]) => ({ id, name, en })), NN = NAT.length, NP = PROV.length, NT = TOP.length, ALL = NN + NP + NT;
  NAT.forEach(n => { n.a = PROV[n.prov[0]].a; n.b = PROV[n.prov[n.prov.length - 1]].b; });
  PROV.forEach((p, i) => { for (let t = p.a; t < p.b; t++) { TOP[t].p = i; TOP[t].n = p.n; } });
  const AI = NAT.findIndex(n => n.id === 'ai'), famCount = {};
  NAT.forEach(n => { const c = LANDS[n.fam], k = famCount[n.fam] = (famCount[n.fam] ?? -1) + 1; n.tint = c[k % c.length]; });
  // 前缀和：任何一段连续的城，任何一年，立刻求和
  const KEYS = ['vol', 'land', 'imp', 'impraw', 'men', 'gen', 'absn', 'out', 'out_ai'], CUM = {}, TOTAL = {};
  for (const k of KEYS) { const c = new Float64Array((NT + 1) * NY), a = D[k]; for (let t = 0; t < NT; t++) for (let y = 0; y < NY; y++) c[(t + 1) * NY + y] = c[t * NY + y] + a[t * NY + y]; CUM[k] = c; TOTAL[k] = c.slice(NT * NY); }
  const sum = (k, a, b, y) => CUM[k][b * NY + y] - CUM[k][a * NY + y];
  const E = g => g < NN ? NAT[g] : g < NN + NP ? PROV[g - NN] : { a: g - NN - NP, b: g - NN - NP + 1, ...TOP[g - NN - NP] };
  const val = (k, g, y) => { const e = E(g); return sum(k, e.a, e.b, y); }, share = (k, g, y) => val(k, g, y) / TOTAL[k][y];
  const lerpY = (f, y) => { const i = Math.min(NY - 1, Math.floor(y)), j = Math.min(NY - 1, i + 1); return f(i) + (f(j) - f(i)) * (y - i); };
  const pen = (g, y) => { const e = E(g), a = Math.max(0, y - 1), b = Math.min(NY - 1, y + (e.b - e.a < 2 ? 1 : 0)); let m = 0, n = 0; for (let k = e.b - e.a < 2 ? a : y; k <= b; k++) { m += sum('men', e.a, e.b, k); n += sum('absn', e.a, e.b, k); } return n < 20 ? 0 : m / n; };
  const pct = x => x >= .0995 ? (x * 100).toFixed(1) + '%' : x >= .0095 ? (x * 100).toFixed(1) + '%' : x >= .00095 ? (x * 100).toFixed(2) + '%' : x > 0 ? (x * 100).toFixed(3) + '%' : '0';
  const big = x => x >= 1e8 ? (x / 1e8).toFixed(2) + ' 亿' : x >= 1e4 ? (x / 1e4).toFixed(x >= 1e6 ? 0 : 1) + ' 万' : Math.round(x).toLocaleString('zh-CN');
  const cnt = (x, u) => big(x) + (x >= 1e4 ? '' : ' ') + u;
  const times = r => !isFinite(r) ? '从无到有' : r >= 1.995 ? r.toFixed(r >= 9.95 ? 0 : 1) + ' 倍' : r >= 1 ? '涨 ' + Math.round((r - 1) * 100) + '%' : '缩 ' + Math.round((1 - r) * 100) + '%';

  async function layout(k) {
    if (L[k]) return L[k];
    await Codec.script(`assets/layout_${k}.js`); const u = await Codec.unpack(ZS['layout_' + k]); ZS['layout_' + k] = null;
    const o = { x: new Float32Array(ALL * NY), y: new Float32Array(ALL * NY), w: new Float32Array(ALL * NY) }, st = u.head.step, q = u.head.q;
    const step = g => g < NN ? st[0] : g < NN + NP ? st[1 + PROV[g - NN].n] : st[1 + NN + TOP[g - NN - NP].p];
    for (let g = 0; g < ALL; g++) { const s = step(g); for (let y = 0; y < NY; y++) { const i = g * NY + y, j = y * ALL + g; o.x[j] = u.x[i] * q; o.y[j] = u.y[i] * q; o.w[j] = u.w[i] * s; } }
    return L[k] = o;
  }
  await layout('vol');

  // —— 状态 ——
  const S = { y: NY - 1, r: 'vol', m: 'nation', w: 10, grow: false, sel: -1, hover: -1, tab: 'now', lv: 't', k: 1, x: 500, z: 320, play: false };
  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1)); if (h.has('y')) S.y = Math.max(0, Math.min(NY - 1, +h.get('y') - Y0 || 0));
    if (RUL[h.get('r')]) S.r = h.get('r'); if (MODES[h.get('c')]) S.m = h.get('c'); if (WINS.includes(+h.get('w'))) S.w = +h.get('w'); S.grow = h.get('g') === '1';
    const s = h.get('s'); if (s) { const g = s[0] === 'n' ? NAT.findIndex(n => n.id === s.slice(2)) : s[0] === 'T' ? TOP.findIndex(t => t.id === s) + NN + NP : -1; if (g >= 0 && g !== NN + NP - 1) { S.sel = g; S.tab = 'info'; } }
    if (h.has('t') && TABS[h.get('t')]) S.tab = h.get('t'); else if (S.m === 'diff' && !s) S.tab = 'diff';
  }
  let hashT; function writeHash() { clearTimeout(hashT); hashT = setTimeout(() => { const h = [`y=${Y0 + Math.round(S.y)}`]; if (S.r !== 'vol') h.push('r=' + S.r); if (S.m !== 'nation') h.push('c=' + S.m); if (S.w !== 10) h.push('w=' + S.w); if (S.grow) h.push('g=1'); if (S.sel >= 0 && S.sel < NN) h.push('s=n-' + NAT[S.sel].id); if (S.sel >= NN + NP) h.push('s=' + TOP[S.sel - NN - NP].id); if (S.tab !== 'now' && S.tab !== 'info') h.push('t=' + S.tab); history.replaceState(null, '', '#' + h.join('&')); }, 250); }

  // —— 几何 ——
  const land = Geo.continent(), LANDA = Math.abs(Geo.area(land)), SX = new Float64Array(ALL), SY = new Float64Array(ALL), SW = new Float64Array(ALL);
  let morph = null, cell = new Array(ALL).fill(null), cellKey = '';
  function sites(lay, y, X, Y, Wt) { const i = Math.floor(y), j = Math.min(NY - 1, i + 1), f = y - i, a = i * ALL, b = j * ALL; for (let g = 0; g < ALL; g++) { X[g] = lay.x[a + g] * (1 - f) + lay.x[b + g] * f; Y[g] = lay.y[a + g] * (1 - f) + lay.y[b + g] * f; Wt[g] = lay.w[a + g] * (1 - f) + lay.w[b + g] * f; } }
  const TX = new Float64Array(ALL), TY = new Float64Array(ALL), TW = new Float64Array(ALL);
  function split(parent, from, to, off) { return Geo.power(parent, SX.subarray(off + from, off + to), SY.subarray(off + from, off + to), SW.subarray(off + from, off + to), to - from); }
  function build() {
    const key = S.y.toFixed(3) + S.r + (morph ? morph.t.toFixed(3) : ''); if (key === cellKey) return; cellKey = key;
    sites(L[S.r], S.y, SX, SY, SW);
    if (morph) { sites(L[morph.from], S.y, TX, TY, TW); const t = morph.t * morph.t * (3 - 2 * morph.t); for (let g = 0; g < ALL; g++) { SX[g] = TX[g] + (SX[g] - TX[g]) * t; SY[g] = TY[g] + (SY[g] - TY[g]) * t; SW[g] = TW[g] + (SW[g] - TW[g]) * t; } }
    const nc = split(land, 0, NN, 0);
    for (let n = 0; n < NN; n++) {
      cell[n] = nc[n]; const ps = NAT[n].prov, p0 = ps[0], p1 = p0 + ps.length;
      const pc = nc[n] ? split(nc[n], p0, p1, NN) : ps.map(() => null);
      for (let k = 0; k < ps.length; k++) { const p = p0 + k, c = pc[k], { a, b } = PROV[p]; cell[NN + p] = c; const tc = c ? split(c, a, b, NN + NP) : null; for (let t = a; t < b; t++) cell[NN + NP + t] = tc ? tc[t - a] : null; }
    }
  }

  // —— 画布 ——
  const cv = $('#map'), cx = cv.getContext('2d'); let CW = 0, CH = 0, DPR = 1, base = 1, ox = 0, oy = 0, dirty = true;
  function resize() { const r = $('#stage').getBoundingClientRect(); CW = r.width; CH = r.height; DPR = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR); const small = innerWidth <= 760; base = Math.min(CW / (small ? 1000 : 1010), CH / (small ? 640 : 645)); oy = small ? 46 : 8; dirty = true; drawTime(); }
  const grown = () => { if (!S.grow) return 1; const m = Math.max(...TOTAL[S.r === 'imp' ? 'impraw' : S.r]); const v = lerpY(i => TOTAL[S.r === 'imp' ? 'impraw' : S.r][i], S.y); return Math.sqrt(v / m); };
  let gk = 1;                                             // 陆地缩放
  const scale = () => base * S.k, px = (x, y) => [(500 + (x - 500) * gk - S.x) * scale() + CW / 2 + ox, (320 + (y - 320) * gk - S.z) * scale() + CH / 2 + oy];
  const inv = (sx, sy) => [((sx - CW / 2 - ox) / scale() + S.x - 500) / gk + 500, ((sy - CH / 2 - oy) / scale() + S.z - 320) / gk + 320];
  function clampView() { S.k = Math.max(1, Math.min(60, S.k)); const mx = 500 * (1 - 1 / S.k), my = 320 * (1 - 1 / S.k); S.x = Math.max(500 - mx, Math.min(500 + mx, S.x)); S.z = Math.max(320 - my, Math.min(320 + my, S.z)); }
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  const ramp = stops => { const s = stops.map(([p, c]) => [p, hex(c)]); return t => { for (let i = 1; i < s.length; i++) if (t <= s[i][0]) return css(mix(s[i - 1][1], s[i][1], (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0]))); return css(s[s.length - 1][1]); }; };
  const NB = 32, penRamp = ramp([[0, '#f4f2ee'], [.25, '#f0c9da'], [.5, '#dd86ae'], [.75, '#c2186b'], [1, '#6e0a3b']]), diffRamp = ramp([[0, '#0f4c63'], [.22, '#4b8ea6'], [.4, '#b9d3dc'], [.5, '#f2f1ee'], [.6, '#f3cdb2'], [.78, '#d9773f'], [1, '#8a2f0b']]);
  const PENC = Array.from({ length: NB }, (_, i) => penRamp(i / (NB - 1))), DIFC = Array.from({ length: NB }, (_, i) => diffRamp(i / (NB - 1)));
  const penT = v => Math.min(1, Math.sqrt(v / .6)), span = w => w <= 1 ? .5 : w <= 3 ? 1 : w <= 5 ? 1.32 : 2;    // 涨落色标两端对应几倍（取 2 的对数）
  let bucketKey = '', bucket = new Uint8Array(NT);
  function buckets() {
    const y = Math.round(S.y), key = S.m + y + S.r + S.w; if (key === bucketKey) return; bucketKey = key;
    if (S.m === 'ai') for (let t = 0; t < NT; t++) bucket[t] = Math.round(penT(pen(NN + NP + t, y)) * (NB - 1));
    else { const y1 = Math.max(0, y - S.w), sp = span(S.w), a = D[S.r]; const eps = S.r === 'imp' ? 12 / 1e6 : 0;
      for (let t = 0; t < NT; t++) { const q = (a[t * NY + y] / TOTAL[S.r][y] + eps) / (a[t * NY + y1] / TOTAL[S.r][y1] + eps), v = Math.log2(q); bucket[t] = Math.round(Math.max(0, Math.min(1, isNaN(v) ? .5 : v / sp / 2 + .5)) * (NB - 1)); } }
  }
  const inView = (p, v) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < a) a = p[i]; if (p[i] > b) b = p[i]; if (p[i + 1] < c) c = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; } return b > v[0] && a < v[2] && d > v[1] && c < v[3]; };

  function draw() {
    dirty = false; gk = grown(); build(); $('#stage').classList.toggle('zoomed', S.k * gk > 1.08); const small = innerWidth <= 760;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#e6eef1'; cx.fillRect(0, 0, cv.width, cv.height);
    const s = scale() * gk * DPR, o = px(0, 0); cx.setTransform(s, 0, 0, s, o[0] * DPR, o[1] * DPR);
    const u = DPR / s;                                      // 一个屏幕像素
    const seg = Math.max(.6, Math.min(6, 7 * u)), a = inv(0, 0), b = inv(CW, CH), v = [a[0] - 10, a[1] - 10, b[0] + 10, b[1] + 10];
    const coast = new Path2D(); Geo.trace(coast, land, seg);
    cx.lineJoin = 'round';
    for (const [w, c] of [[64, '#dde8ec'], [38, '#d2e1e7'], [16, '#c3d7df']]) { cx.lineWidth = w * u * Math.min(2.2, S.k ** .5); cx.strokeStyle = c; cx.stroke(coast); }
    if (S.grow) rings(u, seg);
    const vis = []; for (let n = 0; n < NN; n++) if (cell[n] && inView(cell[n], v)) vis.push(n);
    const provs = []; for (const n of vis) for (const p of NAT[n].prov) if (cell[NN + p] && inView(cell[NN + p], v)) provs.push(p);
    const cities = S.k * gk >= 2.1 || S.m !== 'nation'; const path = (g, P) => Geo.trace(P, cell[g], seg);
    if (S.m === 'nation') {
      for (const n of vis) { const P = new Path2D(); path(n, P); cx.fillStyle = NAT[n].tint; cx.strokeStyle = NAT[n].tint; cx.lineWidth = u; cx.fill(P); cx.stroke(P); }
    } else {
      buckets(); const C = S.m === 'ai' ? PENC : DIFC, B = new Array(NB).fill(null);
      for (const p of provs) for (let t = PROV[p].a; t < PROV[p].b; t++) { const g = NN + NP + t; if (cell[g] && (S.k < 3 || inView(cell[g], v))) path(g, B[bucket[t]] || (B[bucket[t]] = new Path2D())); }
      for (let i = 0; i < NB; i++) if (B[i]) { cx.fillStyle = cx.strokeStyle = C[i]; cx.lineWidth = .9 * u; cx.fill(B[i]); cx.stroke(B[i]); }
    }
    if (cities) { const P = new Path2D(), Q = new Path2D(); for (const p of provs) for (let t = PROV[p].a; t < PROV[p].b; t++) { const g = NN + NP + t; if (cell[g] && (S.k < 3 || inView(cell[g], v))) path(g, PROV[p].n === AI && S.m === 'nation' ? Q : P); } cx.lineWidth = .6 * u; const al = S.m === 'nation' ? Math.min(.34, (S.k * gk - 2.1) * .16 + .05) : Math.min(.3, .05 + (S.k * gk - 1) * .06); cx.strokeStyle = `rgba(0,0,0,${Math.max(0, al)})`; cx.stroke(P); cx.strokeStyle = `rgba(255,255,255,${Math.max(0, al * 1.6)})`; cx.stroke(Q); }
    { const P = new Path2D(), Q = new Path2D(); for (const p of provs) path(NN + p, PROV[p].n === AI && S.m === 'nation' ? Q : P); cx.lineWidth = (S.k > 2 ? 1.1 : .7) * u; cx.strokeStyle = `rgba(0,0,0,${S.k > 2 ? .5 : .22})`; cx.stroke(P); cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.stroke(Q); }
    { const P = new Path2D(); for (const n of vis) path(n, P); cx.lineWidth = (S.k > 2 ? 2 : 1.3) * u; cx.strokeStyle = '#000'; cx.stroke(P); }
    cx.lineWidth = 1.8 * u; cx.stroke(coast);
    if (S.m !== 'nation' && cell[AI]) { const P = new Path2D(); path(AI, P); cx.lineWidth = 3 * u; cx.strokeStyle = '#c2186b'; cx.stroke(P); }
    if (S.sel >= 0 && cell[S.sel]) {
      const P = new Path2D(); path(S.sel, P); cx.lineWidth = 5 * u; cx.strokeStyle = '#fff'; cx.stroke(P); cx.lineWidth = 2.6 * u; cx.strokeStyle = '#000'; cx.stroke(P);
      if (S.m === 'diff') ghost(S.sel, u, seg);
    }
    if (S.hover >= 0 && S.hover !== S.sel && cell[S.hover]) { const P = new Path2D(); path(S.hover, P); cx.lineWidth = 2 * u; cx.strokeStyle = '#000'; cx.stroke(P); }
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); labels(vis, provs, small);
  }
  /* 旧大小：以现在的位置为心，画出 N 年前按份额该有的大小 */
  function ghost(g, u, seg) { const y = Math.round(S.y), y1 = Math.max(0, y - S.w), q = Math.sqrt(share(S.r, g, y1) / share(S.r, g, y)); if (!isFinite(q) || q <= 0) return; const c = Geo.centroid(cell[g]), p = cell[g].map((v, i) => i % 2 ? c[1] + (v - c[1]) * q : c[0] + (v - c[0]) * q), P = new Path2D(); Geo.trace(P, p, seg); cx.setLineDash([6 * u, 4 * u]); cx.lineWidth = 4 * u; cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.stroke(P); cx.lineWidth = 1.8 * u; cx.strokeStyle = '#000'; cx.stroke(P); cx.setLineDash([]); }
  const RINGY = [1980, 1990, 2000, 2010, 2020, 2025]; let ringT = [];
  function rings(u, seg) { ringT = []; const k = S.r === 'imp' ? 'impraw' : S.r, now = lerpY(i => TOTAL[k][i], S.y); for (const Y of RINGY) { const q = Math.sqrt(TOTAL[k][Y - Y0] / now); if (q <= 1.004) continue; const p = land.map((v, i) => i % 2 ? 320 + (v - 320) * q : 500 + (v - 500) * q), P = new Path2D(); for (let i = 0; i < p.length; i += 2) i ? P.lineTo(p[i], p[i + 1]) : P.moveTo(p[i], p[i + 1]); P.closePath(); cx.setLineDash([3 * u, 5 * u]); cx.lineWidth = u; cx.strokeStyle = '#47525a'; cx.stroke(P); cx.setLineDash([]); ringT.push([Y, 500, 320 + 286 * q * 1.0]); } }

  // —— 地名 ——
  const alpha = new Map(); let textW = {};
  const font = (sz, serif, wt) => `${wt} ${sz}px ${serif ? '"ZS Serif","Noto Serif SC","Songti SC",serif' : '"ZS Sans","Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif'}`;
  function chord(p, y) { let a = 1e9, b = -1e9; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const y0 = p[j + 1], y1 = p[i + 1]; if ((y0 <= y) !== (y1 <= y)) { const x = p[j] + (p[i] - p[j]) * (y - y0) / (y1 - y0); if (x < a) a = x; if (x > b) b = x; } } return [a, b]; }
  function units(str) { let n = 0; for (const c of str) n += c.charCodeAt(0) > 255 ? 1 : .56; return n; }
  const segm = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
  const cutCache = {}; function cut(name) { return cutCache[name] || (cutCache[name] = (() => { const o = [[name]], n = name.length; if (n >= 5) { let best = null; const ok = segm ? new Set([...segm.segment(name)].map(w => w.index)) : null; for (let i = 2; i <= n - 2; i++) { const pre = name.slice(0, i), post = name.slice(i); let c = Math.abs(units(pre) - units(post)); if (ok && !ok.has(i)) c += 5; if (/[、，：]$/.test(pre)) c -= 2.5; if (/^[与和的]/.test(post)) c -= 1.2; if (/^[、，：）]/.test(post) || /[（与和]$/.test(pre) || (/[A-Za-z0-9]$/.test(pre) && /^[A-Za-z0-9]/.test(post))) c += 9; if (!best || c < best[0]) best = [c, [pre.replace(/、$/, '、'), post]]; } o.push(best[1]); } return o; })()); }
  /* 在凸多边形里找得下的最大字号（屏幕像素）；extra 为名字下面附加一行的高度比例 */
  function fit(p, name, extra, max, k, wide) {
    const c0 = Geo.centroid(p); let best = null, y0 = 1e9, y1 = -1e9; if (wide) for (let i = 1; i < p.length; i += 2) { if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    for (const dy of wide ? [0, -.14, .14, -.26, .26] : [0]) for (const lines of cut(name)) {
      const c = [c0[0], c0[1] + dy * (wide ? y1 - y0 : 0)];
      const w = Math.max(...lines.map(units)), h = lines.length * 1.16 + extra; let fs = max;
      for (let i = 0; i < 9; i++) { const hh = fs * h / 2 / k, A = chord(p, c[1] - hh), B = chord(p, c[1] + hh), x0 = Math.max(A[0], B[0]), x1 = Math.min(A[1], B[1]), room = (x1 - x0) * k * .9; if (x1 > x0 && room >= w * fs) { if (!best || fs > best.fs * (lines.length > 1 ? 1.12 : 1) * (dy ? 1.18 : 1)) best = { fs, lines, x: (x0 + x1) / 2, y: c[1] }; break; } fs = x1 > x0 ? Math.max(fs * .55, Math.min(fs * .93, room / w)) : fs * .75; if (fs < 7) break; }
    }
    return best;
  }
  function labels(vis, provs, small) {
    const k = scale() * gk, boxes = [], put = [], T = [0, 0]; const y = Math.round(S.y);
    const hit = (x, y, w, h) => boxes.some(b => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]);
    const add = (g, f, serif, wt, sub, color, halo, ghosty) => { const [wx, wy] = Geo.warp(f.x, f.y), [sx, sy] = px(wx, wy), w = Math.max(...f.lines.map(units)) * f.fs, h = f.lines.length * f.fs * 1.16 + (sub ? f.fs * .5 + 2 : 0); if (sx + w / 2 < 0 || sx - w / 2 > CW || sy + h / 2 < 0 || sy - h / 2 > CH) return; if (hit(sx - w / 2, sy - h / 2, w, h)) return; boxes.push([sx - w / 2, sy - h / 2, sx + w / 2, sy + h / 2]); put.push({ g, f, sx, sy, h, serif, wt, sub, color, halo, ghosty }); };
    const big_ = S.k < (small ? 3.2 : 2.6);
    for (const n of [...vis].sort((a, b) => share(S.r, b, y) - share(S.r, a, y))) {
      const f = fit(cell[n], NAT[n].name, .6, Math.min(small ? 26 : 46, 60), k, true); if (!f || !big_) continue; const mn = small ? 7.5 : 9; if (f.fs < mn) continue;
      const onAi = n === AI && S.m === 'nation'; add(n, f, true, 700, pct(lerpY(i => share(S.r, n, i), S.y)), onAi ? '#fff' : '#000', onAi || S.m === 'nation' ? null : 'rgba(255,255,255,.82)');
    }
    if (S.k * gk > 1.7) for (const p of provs) { const f = fit(cell[NN + p], PROV[p].name, big_ ? 0 : .6, big_ ? 15 : 30, k, true); if (!f || f.fs < 10) continue; if (!big_ && S.k > 9 && f.fs > 26) { continue; } const onAi = PROV[p].n === AI && S.m === 'nation'; if (S.k < 5 || f.fs < 22) add(NN + p, f, !big_, big_ ? 400 : 700, big_ ? '' : pct(share(S.r, NN + p, y)), onAi ? '#fff' : big_ ? '#26323a' : '#000', S.m === 'nation' ? null : 'rgba(255,255,255,.8)'); }
    if (S.k * gk > 3) for (const p of provs) for (let t = PROV[p].a; t < PROV[p].b; t++) { const g = NN + NP + t; if (!cell[g]) continue; const f = fit(cell[g], TOP[t].name, 0, 17, k); if (!f || f.fs < 9.5) continue; const dark = (PROV[p].n === AI && S.m === 'nation') || (S.m !== 'nation' && (S.m === 'ai' ? bucket[t] > NB * .62 : Math.abs(bucket[t] / (NB - 1) - .5) > .33)); add(g, f, false, 400, '', dark ? '#fff' : '#000', null); }
    const seen = new Set(put.map(p => p.g)); cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    for (const p of put) {
      let al = alpha.get(p.g) ?? (still ? 1 : 0); al = Math.min(1, al + (still ? 1 : .14)); alpha.set(p.g, al); if (al < 1) dirty = true;
      cx.globalAlpha = al; cx.font = font(p.f.fs, p.serif, p.wt); cx.fillStyle = p.color; let yy = p.sy - p.h / 2 + p.f.fs * .98;
      for (const l of p.f.lines) { if (p.halo) { cx.lineWidth = 3; cx.strokeStyle = p.halo; cx.strokeText(l, p.sx, yy); } cx.fillText(l, p.sx, yy); yy += p.f.fs * 1.16; }
      if (p.sub) { const z = Math.max(10, p.f.fs * .46); cx.font = font(z, false, 400); yy += z * .3 - p.f.fs * .42; if (p.halo) { cx.lineWidth = 3; cx.strokeText(p.sub, p.sx, yy); } cx.fillText(p.sub, p.sx, yy); }
    }
    for (const g of alpha.keys()) if (!seen.has(g)) alpha.delete(g);
    cx.globalAlpha = 1;
    if (S.grow) { cx.font = font(11, false, 400); cx.fillStyle = '#47525a'; let pb = -99; for (const [Y, x, yy] of ringT) { const [a, b] = px(x, yy); if (b < CH - 4 && b - pb > 13) { pb = b; cx.lineWidth = 4; cx.strokeStyle = '#e6eef1'; cx.strokeText(Y, a, b + 4); cx.fillText(Y, a, b + 4); } } }
  }

  // —— 时间轴 ——
  const tl = $('#tl'), tx = tl.getContext('2d'); let TWd = 0, THt = 0; const ORDER = [AI, ...['phy', 'bio', 'med', 'hum'].flatMap(f => NAT.map((n, i) => i).filter(i => NAT[i].fam === f))];
  const tX = y => 14 + y / (NY - 1) * (TWd - 28);
  function drawTime() {
    const r = $('#tl-wrap').getBoundingClientRect(); TWd = r.width; THt = r.height; const d = Math.min(2, devicePixelRatio || 1); tl.width = TWd * d; tl.height = THt * d; tx.setTransform(d, 0, 0, d, 0, 0); tx.clearRect(0, 0, TWd, THt);
    const small = THt < 100, top = small ? 6 : 24, bot = THt - 26, k = S.r === 'imp' && S.grow ? 'impraw' : S.r, mx = Math.max(...TOTAL[k]);
    const acc = new Float64Array(NY); const yy = (v, y) => bot - (bot - top) * v / (S.grow ? mx : TOTAL[k][y]);
    for (const n of ORDER) { tx.beginPath(); for (let y = 0; y < NY; y++) tx.lineTo(tX(y), yy(acc[y], y)); for (let y = NY - 1; y >= 0; y--) { acc[y] += sum(k, NAT[n].a, NAT[n].b, y); tx.lineTo(tX(y), yy(acc[y], y)); } tx.closePath(); tx.fillStyle = S.sel >= 0 && S.sel < NN && S.sel !== n ? '#e9eef0' : NAT[n].tint; tx.fill(); tx.lineWidth = .5; tx.strokeStyle = 'rgba(0,0,0,.35)'; tx.stroke(); }
    // 图廓：一格一年，黑白相间
    for (let y = 0; y < NY; y++) { const a = Math.max(tX(0), tX(y - .5)), b = Math.min(tX(NY - 1), tX(y + .5)); tx.fillStyle = y % 2 ? '#fff' : '#000'; tx.fillRect(a, bot + 1, b - a, 5); } tx.strokeStyle = '#000'; tx.lineWidth = 1; tx.strokeRect(tX(0), bot + 1, tX(NY - 1) - tX(0), 5);
    tx.font = font(11, false, 400); tx.textAlign = 'center'; tx.fillStyle = '#47525a'; const every = TWd < 520 ? 10 : 5, cur = Math.round(S.y); for (let y = 0; y < NY; y += every) if (Math.abs(tX(y) - tX(S.y)) > 34) tx.fillText(Y0 + y, tX(y), bot + 20);
    if (!small) { let last = -99; for (const [Y, t] of STORY.marks) { const x = tX(Y - Y0), w = units(t) * 11; const l = Math.max(tX(0), Math.min(tX(NY - 1) - w, x - w / 2)); if (l < last + 8) continue; last = l + w; tx.textAlign = 'left'; tx.fillStyle = '#47525a'; tx.fillText(t, l, 13); tx.fillStyle = '#000'; tx.fillRect(x - .5, 17, 1, 6); } }
    const x = tX(S.y); tx.fillStyle = '#000'; tx.fillRect(x - 1, top - 4, 2, bot - top + 10); tx.font = font(13, false, 700); tx.textAlign = 'center'; const xx = Math.max(16, Math.min(TWd - 16, x)); tx.fillText(Y0 + cur, xx, bot + 20);
  }

  // —— 面板 ——
  const TABS = { now: '此年', diff: '涨落', all: '诸国', info: '详情', note: '说明' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nameOf = g => g < NN ? NAT[g].name : g < NN + NP ? PROV[g - NN].name : TOP[g - NN - NP].name;
  const homeOf = g => g < NN ? '' : g < NN + NP ? NAT[PROV[g - NN].n].name : NAT[TOP[g - NN - NP].n].name;
  const btn = (g, extra = '') => `<button data-g="${g}">${esc(nameOf(g))}${extra}</button>`;
  function spark(f, y, color, w = 88, h = 22) { let mx = 0; const v = []; for (let i = 0; i < NY; i++) { v[i] = f(i); if (v[i] > mx) mx = v[i]; } const X = i => i / (NY - 1) * (w - 4) + 2, Y = q => h - 2 - (h - 5) * (mx ? q / mx : 0); return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="display:block"><path d="M${v.map((q, i) => X(i).toFixed(1) + ',' + Y(q).toFixed(1)).join('L')}" fill="none" stroke="${color}" stroke-width="1.5"/><circle cx="${X(y)}" cy="${Y(v[y])}" r="2.6" fill="${color}"/></svg>`; }
  function lines(series, y, opt = {}) {
    const w = 316, h = opt.h || 150, l = 34, r = 6, t = 8, b = 20; let mx = 0; series.forEach(s => { s.v = Array.from({ length: NY }, (_, i) => s.f(i)); mx = Math.max(mx, ...s.v); }); if (!mx) mx = 1;
    const st = [1, 2, 5].flatMap(q => [-6, -5, -4, -3, -2, -1].map(e => q * 10 ** e)).sort((a, b) => a - b).find(q => mx / q <= 4) || .2, X = i => l + i / (NY - 1) * (w - l - r), Y = v => h - b - v / (mx * 1.06) * (h - t - b);
    let g = ''; for (let v = 0; v <= mx * 1.02; v += st) g += `<line x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#cfd8dc" stroke-width="${v ? .6 : 1}"/><text x="${l - 5}" y="${Y(v) + 4}" text-anchor="end">${+(v * 100).toPrecision(3)}%</text>`;
    for (let i = 0; i < NY; i += 10) g += `<text x="${X(i)}" y="${h - 5}" text-anchor="middle">${Y0 + i}</text>`;
    const c = `<line class="cur" x1="${X(y)}" x2="${X(y)}" y1="${t}" y2="${h - b}" stroke="#000" stroke-width="1"/>`;
    const id = 'c' + Math.random().toString(36).slice(2, 8); charts[id] = { series, X, l, r, w, y };
    return `<figure class="c" id="${id}"><svg viewBox="0 0 ${w} ${h}">${g}${c}${series.map(s => `<path d="M${s.v.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('L')}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`).join('')}</svg><p class="q key"></p></figure>`;
  }
  let charts = {};
  function keyText(c, i) { return `${Y0 + i} 年：` + c.series.map(s => `<span style="white-space:nowrap"><svg width="18" height="8" aria-hidden="true"><line x1="0" x2="18" y1="4" y2="4" stroke="${s.c}" stroke-width="2.4"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/></svg> ${s.n} ${pct(s.v[i])}</span>`).join('　'); }
  function wireCharts() { for (const [id, c] of Object.entries(charts)) { const el = document.getElementById(id); if (!el) { delete charts[id]; continue; } const k = el.querySelector('.key'), cur = el.querySelector('.cur'); const set = i => { k.innerHTML = keyText(c, i); cur.setAttribute('x1', c.X(i)); cur.setAttribute('x2', c.X(i)); }; set(c.y); const mv = e => { const r = el.querySelector('svg').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * c.w; set(Math.max(0, Math.min(NY - 1, Math.round((x - c.l) / (c.w - c.l - c.r) * (NY - 1))))); }; el.onpointermove = mv; el.onpointerleave = () => set(c.y); } }

  function movers(lv, w, y, r, n) {
    const y1 = Math.max(0, y - w), out = [], a = lv === 'n' ? 0 : lv === 'p' ? NN : NN + NP, b = lv === 'n' ? NN : lv === 'p' ? NN + NP : ALL;
    for (let g = a; g < b; g++) { const s0 = share(r, g, y1), s1 = share(r, g, y); out.push([g, s1 - s0, s1 / s0, s0, s1]); }
    out.sort((p, q) => q[1] - p[1]); return [out.slice(0, n).filter(o => o[1] > 0), out.slice(-n).reverse().filter(o => o[1] < 0)];
  }
  function fastest(y, w, r) { const y1 = Math.max(0, y - w), o = [], min = r === 'imp' ? 3e-4 : 2.5e-4; for (let g = NN + NP; g < ALL; g++) { const s0 = share(r, g, y1), s1 = share(r, g, y); if (s1 > min) o.push([g, s1 / (s0 || 1e-9), s1]); } return o.sort((a, b) => b[1] - a[1]).slice(0, 8); }

  const byName = new Map(TOP.map((t, i) => [t.name, NN + NP + i])), COV = TOP.map((t, i) => [t, i]).filter(([t]) => /COVID|SARS/.test(t.en)).map(o => o[1]);
  const HELP = {
    x(n, a, b, k = 'vol') { const g = byName.get(n), q = share(k, g, b - Y0) / share(k, g, a - Y0); return q > 20 ? ' ' + Math.round(q) + ' 倍' : ' ' + q.toFixed(1) + ' 倍'; },
    n: (id, y, k = 'vol') => pct(share(k, NAT.findIndex(n => n.id === id), y - Y0)), sum: (ids, y, k = 'vol') => pct(ids.reduce((s, id) => s + share(k, NAT.findIndex(n => n.id === id), y - Y0), 0)),
    m: y => pct(TOTAL.men[y - Y0] / TOTAL.absn[y - Y0]), covid: y => pct(COV.reduce((s, t) => s + D.vol[t * NY + y - Y0], 0) / TOTAL.vol[y - Y0])
  };
  const panel = {
    now() {
      const y = Math.round(S.y), Y = Y0 + y, e = STORY.eras.filter(e => e.y <= Y).pop(), rk = NAT.map((_, n) => n).sort((a, b) => share(S.r, b, y) - share(S.r, a, y)).indexOf(AI) + 1;
      const rows = [['产量', i => share('vol', AI, i)], ['引用', i => share('land', AI, i)], ['影响', i => share('imp', AI, i)], ['提到它', i => TOTAL.men[i] / TOTAL.absn[i]]];
      const f = y >= 5 ? fastest(y, Math.min(10, y), S.r) : [];
      return `<h2>${e.t}</h2><p>${e.p(HELP)}</p><h3>${Y} 年，人工智能有多重</h3><table class="weigh">${rows.map(([n, q]) => `<tr><td>${n}</td><td>${spark(q, y, '#c2186b')}</td><td class="num">${pct(q(y))}</td></tr>`).join('')}</table>
      <p class="q">按${RUL[S.r][0]}算，它在 30 国里排第 ${rk}。“提到它”指全部有摘要的成果里，标题或摘要出现人工智能相关字样的占多少，不限于它自己的国土。</p>
      ${f.length ? `<h3>${Math.min(10, y)} 年里长得最快的城</h3><ul class="rows">${f.map(([g, q, s]) => `<li>${btn(g, `<small>${homeOf(g)}</small>`)}<b class="num up">${isFinite(q) && q < 1e4 ? times(q) : '新出现'}</b></li>`).join('')}</ul><p class="q">比的是份额，不是篇数。只列份额超过万分之二点五的城。</p>` : ''}
      ${Y === YE ? `<p class="q">${YE} 年的数据到 10 月初为止，还不是全年。</p>` : ''}<a class="go" href="faxian.html">从这张图里看出的十件事</a>`;
    },
    diff() {
      const y = Math.round(S.y), w = Math.min(S.w, y), lv = S.lv; if (!w) return '<h2>涨落</h2><p>这里比的是份额的变化。把年份拖到 1981 年以后再看。</p>';
      const [u, d] = movers(lv, w, y, S.r, lv === 'n' ? 15 : 12), mx = Math.max(...u.map(o => o[1]), ...d.map(o => -o[1]));
      const bar = (o, c) => `<li>${btn(o[0])}<span class="t"><i style="left:0;width:${(Math.abs(o[1]) / mx * 100).toFixed(1)}%;background:${c}"></i></span><span class="v num">${o[1] > 0 ? '+' : '−'}${(Math.abs(o[1]) * 100).toFixed(Math.abs(o[1]) >= .001 ? 2 : 3)}</span></li>`;
      return `<h2>${Y0 + y - w}—${Y0 + y} 年，谁涨谁落</h2><div class="opts"><div class="seg tight" data-set="w">${WINS.map(v => `<button data-v="${v}" aria-pressed="${v === S.w}">${v}</button>`).join('')}</div><span>年</span><div class="seg tight" data-set="lv">${[['n', '国'], ['p', '省'], ['t', '城']].map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === lv}">${n}</button>`).join('')}</div></div>
      <p class="q">按${RUL[S.r][0]}。数字是份额变了几个百分点：+1 表示从占全世界的 3% 变成 4%。</p><h3>涨得最多</h3><ul class="bars">${u.map(o => bar(o, '#c4511c')).join('')}</ul><h3>落得最多</h3><ul class="bars">${d.map(o => bar(o, '#1d6f8c')).join('')}</ul>
      <p class="q">份额落了，不等于这门学问做得少了。总量一直在长，多数“落”是别人长得更快。</p>${S.m !== 'diff' ? '<p><button class="link" data-act="diff">在地图上用颜色看涨落</button></p>' : ''}`;
    },
    all() {
      const y = Math.round(S.y), y1 = Math.max(0, y - 10), o = NAT.map((_, n) => n).sort((a, b) => share(S.r, b, y) - share(S.r, a, y));
      return `<h2>三十国</h2><p class="q">按 ${Y0 + y} 年的${RUL[S.r][0]}排。最右一栏是它自己的成果里有多少提到人工智能。</p><table class="nat"><thead><tr><th>国</th><th>份额</th><th>${Y0 + y1} 年</th><th>提到 AI</th></tr></thead><tbody>${o.map(n => `<tr data-g="${n}"><td><i style="background:${NAT[n].tint}"></i>${btn(n)}</td><td class="num">${pct(share(S.r, n, y))}</td><td class="num">${pct(share(S.r, n, y1))}</td><td class="num">${pct(pen(n, y))}</td></tr>`).join('')}</tbody></table>`;
    },
    info() {
      const g = S.sel; if (g < 0) return '<h2>还没有选中地方</h2><p>点地图上的一国、一省或一城，这里会写它的来历：份额怎样变、最近涨落、被引最多的成果。</p><p class="q">地图放大以后，才点得到省和城。</p>';
      const y = Math.round(S.y), e = E(g), y1 = Math.max(0, y - S.w), q = share(S.r, g, y) / share(S.r, g, y1), pn = pen(g, y);
      const crumb = g < NN ? FAM[NAT[g].fam][0] : g < NN + NP ? btn(PROV[g - NN].n) : btn(TOP[g - NN - NP].n) + ' ／ ' + btn(NN + TOP[g - NN - NP].p);
      let h = `<p class="crumb">${crumb}</p><h2>${esc(nameOf(g))}</h2>${e.en ? `<p class="en">${esc(e.en)}</p>` : ''}
      <p>${Y0 + y} 年有 ${cnt(val('vol', g, y), '件')}成果，占全世界的 ${pct(share('vol', g, y))}；收到 ${cnt(val('land', g, y), '次')}引用，占 ${pct(share('land', g, y))}。按${RUL[S.r][0]}，份额比 ${Y0 + y1} 年${q >= 1 ? '<b class="up">' : '<b class="down">'}${times(q)}</b>。</p>
      <h3>占全世界的份额</h3>${lines([{ n: '产量', c: '#000', f: i => share('vol', g, i) }, { n: '引用', c: '#1f6fb2', f: i => share('land', g, i) }, { n: '影响', c: '#c98a12', f: i => share('imp', g, i), dash: '5 3' }], y)}`;
      if (!(g === AI || (g >= NN && e.n === AI))) h += `<h3>人工智能进来了多少</h3>${lines([{ n: '提到它', c: '#c2186b', f: i => pen(g, i) }, { n: '引用里占', c: '#6e0a3b', dash: '2 3', f: i => { const o = val('out', g, i); return o < 50 ? 0 : val('out_ai', g, i) / o; } }], y, { h: 120 })}<p class="q">“引用里占”：这里的成果引用的文献里，有多少出自人工智能国。</p>`;
      if (g < NN) { const F = i => { const a = []; for (let m = 0; m < NN; m++) if (m !== g) a.push([m, i(m)]); return a.sort((p, q) => q[1] - p[1]).slice(0, 5); }, fl = (a, b) => D.flow[(a * NN + b) * NY + y]; let so = 0, si = 0; for (let m = 0; m < NN; m++) { so += fl(g, m); si += fl(m, g); } const li = a => a.map(([m, v]) => `<li>${btn(m)}<b class="num">${pct(v)}</b></li>`).join('');
        h += `<h3>它从哪里取用</h3><ul class="rows">${li(F(m => fl(g, m) / so))}</ul><p class="q">自己引自己的占 ${pct(fl(g, g) / so)}。</p><h3>谁在用它</h3><ul class="rows">${li(F(m => fl(m, g) / si))}</ul>`; }
      const kids = g < NN ? NAT[g].prov.map(p => NN + p) : []; if (kids.length > 1) h += `<h3>各省</h3><ul class="rows">${kids.sort((a, b) => share(S.r, b, y) - share(S.r, a, y)).map(p => `<li>${btn(p)}<b class="num">${pct(share(S.r, p, y))}</b></li>`).join('')}</ul>`;
      if (g < NN + NP) { const c = []; for (let t = e.a; t < e.b; t++) { const z = NN + NP + t; c.push([z, share(S.r, z, y), share(S.r, z, y1)]); } h += `<h3>最大的城</h3><ul class="rows">${[...c].sort((a, b) => b[1] - a[1]).slice(0, 10).map(o => `<li>${btn(o[0])}<b class="num">${pct(o[1])}</b></li>`).join('')}</ul>`; const m = c.filter(o => o[1] > 5e-5).sort((a, b) => b[1] / (b[2] || 1e-9) - a[1] / (a[2] || 1e-9)).slice(0, 6); if (m.length > 2 && y1 < y) h += `<h3>${S.w} 年里长得最快的城</h3><ul class="rows">${m.map(o => `<li>${btn(o[0])}<b class="num up">${o[2] ? times(o[1] / o[2]) : '新出现'}</b></li>`).join('')}</ul>`; }
      else h += `<div id="works"><h3>被引最多的成果</h3><p class="q">正在取……</p></div>`;
      return h;
    },
    note() { return STORY.note(D.head.info); }
  };
  async function fillWorks() {
    const g = S.sel, el = $('#works'); if (!el || g < NN + NP) return;
    try { if (!WK) { await Codec.script('assets/works.js'); WK = JSON.parse(new TextDecoder().decode(await Codec.gunzip(ZS.works))); ZS.works = null; }
      if (S.sel !== g || !$('#works')) return; const [kw, w] = WK[g - NN - NP];
      $('#works').innerHTML = `${kw ? `<h3>关键词</h3><p class="q">${esc(kw.replace(/; /g, ', '))}</p>` : ''}<h3>被引最多的成果</h3><ul class="works">${w.map(([id, y, c, t]) => `<li><a href="https://openalex.org/W${id}" target="_blank" rel="noopener">${esc(t || '（无题）')}</a><small>${y} 年，被引 ${c.toLocaleString('zh-CN')} 次</small></li>`).join('')}</ul><p class="q">1980 年以来的成果，按至今的被引次数。</p>`;
    } catch (e) { if ($('#works')) $('#works').innerHTML = '<h3>被引最多的成果</h3><p class="q">没有取到，请刷新再试。</p>'; }
  }
  let shown = '';
  function renderPanel(force) {
    const key = [S.tab, Math.round(S.y), S.r, S.w, S.lv, S.sel, S.m].join(); if (!force && key === shown) return; const same = shown.split(',')[0] === S.tab && shown.split(',')[5] === String(S.sel); shown = key; charts = {};
    const b = $('#body'), top = b.scrollTop; b.innerHTML = panel[S.tab](); b.scrollTop = same ? top : 0; wireCharts(); fillWorks();
  }
  function renderChrome() {
    const y = Math.round(S.y); $('#year').textContent = Y0 + y; $('#yr').value = Y0 + y; const k = S.r, t = TOTAL[k][y];
    $('#sub').textContent = k === 'vol' ? `${cnt(t, '件')}成果` + (Y0 + y === YE ? '（到 10 月初）' : '') : k === 'land' ? `${cnt(t, '次')}引用的落点` : `被引最多的 1%，${cnt(TOTAL.impraw[y], '件')}`;
    document.querySelectorAll('#ruler button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.r)); document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.m)); document.querySelectorAll('#win button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === S.w));
    $('#win-ctl').hidden = S.m !== 'diff'; $('#grow').checked = S.grow; document.querySelectorAll('#tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.v === S.tab); });
    $('#legend').innerHTML = S.m === 'nation' ? ['ai', 'phy', 'bio', 'med', 'hum'].map(f => `<span><i style="background:${LANDS[f][0]};${f === 'ai' ? '' : 'box-shadow:inset 0 0 0 1px ' + FAM[f][1]}"></i>${FAM[f][0]}</span>`).join('')
      : S.m === 'ai' ? `<span class="ramp">没有提到<span class="bar" style="background:linear-gradient(90deg,${PENC.join()})"></span>六成以上提到人工智能</span>`
      : `<span class="ramp">${['缩掉三成', '缩一半', '缩六成', '缩到四分之一'][[.5, 1, 1.32, 2].indexOf(span(S.w))]}<span class="bar" style="background:linear-gradient(90deg,${DIFC.join()})"></span>${['涨四成', '翻一倍', '翻到两倍半', '翻到四倍'][[.5, 1, 1.32, 2].indexOf(span(S.w))]}</span>`;
  }
  let still = REDUCE;
  function update(o = {}) { dirty = true; renderChrome(); drawTime(); if (o.panel !== false) renderPanel(); writeHash(); }

  // —— 操作 ——
  function setYear(y, quiet) { S.y = Math.max(0, Math.min(NY - 1, y)); update({ panel: !quiet }); }
  let playT = 0; function play(on) { S.play = on; $('#play').setAttribute('aria-label', on ? '暂停' : '播放'); $('#play-i').setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); if (on) { if (S.y > NY - 1.01) S.y = 0; playT = performance.now(); } else setYear(Math.round(S.y)); dirty = true; }
  $('#play').onclick = () => play(!S.play);
  $('#yr').oninput = e => { if (S.play) play(false); glide(+e.target.value - Y0); };
  let gl = null; function glide(to) { if (REDUCE || Math.abs(to - S.y) > 14) { gl = null; setYear(to); return; } gl = { from: S.y, to, t: performance.now(), d: 160 + 40 * Math.abs(to - S.y) }; dirty = true; }
  async function setRuler(r) { if (r === S.r) return; const from = S.r; document.querySelectorAll('#ruler button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === r)); try { await layout(r); } catch (e) { $('#sub').textContent = '这把尺没有读到，请刷新再试。'; return; } S.r = r; if (!REDUCE) morph = { from, t: 0, s: performance.now() }; update(); }
  $('#ruler').innerHTML = Object.entries(RUL).map(([k, v]) => `<button data-v="${k}" title="${v[1]}">${v[0]}</button>`).join(''); $('#mode').innerHTML = Object.entries(MODES).map(([k, v]) => `<button data-v="${k}">${v}</button>`).join(''); $('#win').innerHTML = WINS.map(k => `<button data-v="${k}" class="n">${k}</button>`).join('');
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button role="tab" data-v="${k}">${v}</button>`).join('');
  $('#ruler').onclick = e => e.target.dataset.v && setRuler(e.target.dataset.v);
  const setMode = m => { S.m = m; if (m === 'diff' && S.tab === 'now') S.tab = 'diff'; update(); };
  $('#mode').onclick = e => e.target.dataset.v && setMode(e.target.dataset.v);
  $('#win').onclick = e => { if (e.target.dataset.v) { S.w = +e.target.dataset.v; update(); } };
  $('#grow').onchange = e => { S.grow = e.target.checked; update(); };
  $('#tabs').onclick = e => { if (e.target.dataset.v) { S.tab = e.target.dataset.v; update(); } };
  function select(g, fly) { S.sel = g; if (g >= 0) S.tab = 'info'; else if (S.tab === 'info') S.tab = 'now'; if (fly && g >= 0) flyTo(g); update(); }
  $('#body').onclick = e => { const s = e.target.closest('[data-set] button'); if (s) { S[s.parentNode.dataset.set] = s.parentNode.dataset.set === 'w' ? +s.dataset.v : s.dataset.v; update(); return; } if (e.target.dataset.act === 'diff') { setMode('diff'); return; } const b = e.target.closest('[data-g]'); if (b) select(+b.dataset.g, true); };
  let fly = null;
  function flyTo(g) { build(); const p = cell[g]; if (!p) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } const f = g < NN ? .62 : g < NN + NP ? .5 : .2, k = Math.max(1, Math.min(40, Math.min(CW / base / (b - a), CH / base / (d - c)) * f / gk)); const to = { k, x: 500 + ((a + b) / 2 - 500) * gk, z: 320 + ((c + d) / 2 - 320) * gk }; if (REDUCE) { Object.assign(S, to); clampView(); dirty = true; } else { fly = { from: { k: S.k, x: S.x, z: S.z }, to, t: performance.now() }; dirty = true; } }
  function zoomAt(f, sx = CW / 2, sy = CH / 2) { fly = null; const q = scale(), wx = (sx - CW / 2 - ox) / q + S.x, wy = (sy - CH / 2 - oy) / q + S.z; S.k = Math.max(1, Math.min(60, S.k * f)); const q2 = scale(); S.x = wx - (sx - CW / 2 - ox) / q2; S.z = wy - (sy - CH / 2 - oy) / q2; clampView(); dirty = true; }
  $('#zin').onclick = () => zoomAt(1.6); $('#zout').onclick = () => zoomAt(1 / 1.6); $('#zfit').onclick = () => { fly = { from: { k: S.k, x: S.x, z: S.z }, to: { k: 1, x: 500, z: 320 }, t: performance.now() }; dirty = true; };
  function pick(sx, sy) { build(); const w = inv(sx, sy), [x, y] = Geo.unwarp(w[0], w[1]); for (let n = 0; n < NN; n++) if (cell[n] && Geo.inside(cell[n], x, y)) { if (S.k * gk < 1.7) return n; for (const p of NAT[n].prov) if (cell[NN + p] && Geo.inside(cell[NN + p], x, y)) { if (S.k * gk < 3.2) return NN + p; for (let t = PROV[p].a; t < PROV[p].b; t++) if (cell[NN + NP + t] && Geo.inside(cell[NN + NP + t], x, y)) return NN + NP + t; return NN + p; } return n; } return -1; }
  const pts = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; pinch = 0; fly = null; if (pts.size === 1) cv.classList.add('drag'); });
  cv.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) { const o = pts.get(e.pointerId), n = [e.offsetX, e.offsetY];
      if (pts.size === 1) { moved += Math.hypot(n[0] - o[0], n[1] - o[1]); if (moved > 4) { S.x -= (n[0] - o[0]) / scale(); S.z -= (n[1] - o[1]) / scale(); clampView(); dirty = true; } }
      pts.set(e.pointerId, n); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; moved = 99; } if (moved > 4) $('#tip').hidden = true; return; }
    if (e.pointerType === 'touch') return; const g = pick(e.offsetX, e.offsetY); cv.classList.toggle('hit', g >= 0); if (g !== S.hover) { S.hover = g; dirty = true; } tip(g, e.offsetX, e.offsetY);
  });
  const up = e => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); pinch = 0; if (!pts.size) cv.classList.remove('drag'); if (was && moved <= 4 && e.type === 'pointerup') { const g = pick(e.offsetX, e.offsetY); select(g === S.sel ? g : g, false); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (S.hover >= 0) { S.hover = -1; dirty = true; } $('#tip').hidden = true; });
  cv.addEventListener('dblclick', e => { const g = pick(e.offsetX, e.offsetY); if (g >= 0) flyTo(g); });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.offsetX, e.offsetY); }, { passive: false });
  function tip(g, x, y) { const t = $('#tip'); if (g < 0) { t.hidden = true; return; } const i = Math.round(S.y), i1 = Math.max(0, i - S.w), q = share(S.r, g, i) / share(S.r, g, i1); t.innerHTML = `<b>${esc(nameOf(g))}</b>${homeOf(g) ? `<span>　${homeOf(g)}</span>` : ''}<br>${RUL[S.r][0]}占 ${pct(share(S.r, g, i))}${i1 < i ? `，比 ${Y0 + i1} 年${times(q)}` : ''}<br>${pct(pen(g, i))}的成果提到人工智能`; t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.min(CW - w - 6, x + 16) + 'px'; t.style.top = (y + h + 20 > CH ? y - h - 12 : y + 18) + 'px'; }
  addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.key === ' ' && !/BUTTON|A/.test(e.target.tagName)) { e.preventDefault(); play(!S.play); } else if (e.key === 'Escape') select(-1); else if (e.target === cv || e.target === document.body) { if (e.key === 'ArrowRight') { play(false); glide(Math.min(NY - 1, Math.round(S.y) + 1)); } else if (e.key === 'ArrowLeft') { play(false); glide(Math.max(0, Math.round(S.y) - 1)); } else if (e.key === '+' || e.key === '=') zoomAt(1.4); else if (e.key === '-') zoomAt(1 / 1.4); } });

  // 查找
  const q = $('#q'), hits = $('#hits'); let hi = 0, list = [];
  function find() { const s = q.value.trim().toLowerCase(); if (!s) { hits.hidden = true; q.setAttribute('aria-expanded', false); return; } const y = Math.round(S.y); list = []; for (let g = 0; g < ALL; g++) { const n = nameOf(g).toLowerCase(), en = g >= NN + NP ? TOP[g - NN - NP].en.toLowerCase() : '', i = n.indexOf(s), j = en.indexOf(s); if (i < 0 && j < 0) continue; list.push([g, (n === s ? 0 : i === 0 ? 1 : i > 0 ? 2 : 3) - (g < NN ? 1.5 : g < NN + NP ? .8 : 0) - Math.min(.9, share('vol', g, y) * 400)]); } list.sort((a, b) => a[1] - b[1]); const n = list.length; list = list.slice(0, 40).map(o => o[0]); hi = 0; hits.innerHTML = n ? list.map((g, i) => `<li role="option" data-i="${i}" aria-selected="${!i}">${esc(nameOf(g))}<span>${homeOf(g) || '国'}</span></li>`).join('') : '<li class="none">没有叫这个名字的城。换个说法，或用英文试试。</li>'; hits.hidden = false; q.setAttribute('aria-expanded', true); }
  q.oninput = find; q.onfocus = find; q.onblur = () => setTimeout(() => { hits.hidden = true; }, 180);
  const go = i => { if (list[i] == null) return; q.value = ''; hits.hidden = true; q.blur(); select(list[i], true); };
  q.onkeydown = e => { if (e.key === 'Enter') go(hi); else if (e.key === 'Escape') { q.value = ''; q.blur(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, Math.min(list.length - 1, hi + (e.key === 'ArrowDown' ? 1 : -1))); [...hits.children].forEach((l, i) => { l.setAttribute('aria-selected', i === hi); if (i === hi) l.scrollIntoView({ block: 'nearest' }); }); } };
  hits.onpointerdown = e => { const l = e.target.closest('[data-i]'); if (l) { e.preventDefault(); go(+l.dataset.i); } };

  // —— 帧 ——
  function frame(now) {
    if (S.play) { const dt = Math.min(80, now - playT); playT = now; const pre = Math.round(S.y); S.y += dt / 520; if (S.y >= NY - 1) { S.y = NY - 1; play(false); } else { dirty = true; if (Math.round(S.y) !== pre) { renderChrome(); renderPanel(); } drawTime(); } }
    if (gl) { const t = Math.min(1, (now - gl.t) / gl.d); S.y = gl.from + (gl.to - gl.from) * (1 - (1 - t) ** 3); dirty = true; if (t >= 1) { S.y = gl.to; gl = null; update(); } else { renderChrome(); drawTime(); } }
    if (morph) { morph.t = Math.min(1, (now - morph.s) / 900); dirty = true; if (morph.t >= 1) { morph = null; } }
    if (fly) { const t = Math.min(1, (now - fly.t) / 700), e = t * t * (3 - 2 * t), { from: a, to: b } = fly; S.k = a.k * (b.k / a.k) ** e; const r = Math.abs(b.k - a.k) < 1e-6 ? e : (1 / a.k - 1 / S.k) / (1 / a.k - 1 / b.k); S.x = a.x + (b.x - a.x) * r; S.z = a.z + (b.z - a.z) * r; clampView(); dirty = true; if (t >= 1) fly = null; }
    if (dirty) draw(); requestAnimationFrame(frame);
  }
  readHash(); if (S.r !== 'vol') { try { await layout(S.r); } catch (e) { S.r = 'vol'; } }
  try { await document.fonts.load('700 20px "ZS Serif"', '知识'); await document.fonts.load('400 14px "ZS Sans"', '知识'); } catch (e) { /* 用系统字体 */ }
  $('#load').remove(); addEventListener('resize', resize); resize(); if (S.sel >= 0) { flyTo(S.sel); } update(); requestAnimationFrame(frame);
  addEventListener('hashchange', async () => { const r = S.r; readHash(); if (S.r !== r) { const n = S.r; S.r = r; await setRuler(n); } update(); });
  window.__map = { S, D, NAT, PROV, TOP, share, pen, setYear, setRuler, setMode, select, flyTo, get cell() { return cell; }, frameMs() { const t = performance.now(); cellKey = ''; draw(); return performance.now() - t; } };
})();
