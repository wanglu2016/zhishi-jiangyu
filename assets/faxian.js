/* 从图上看出的十件事：图与文字。数字全部来自 faxian-data.js，由 tools/findings.py 从普查算出。 */
(function () {
  'use strict';
  const X = window.FX, main = document.getElementById('main'), tipEl = document.getElementById('ftip'), NAR = innerWidth <= 760;
  const YR = Array.from({ length: 47 }, (_, i) => 1980 + i), INK = '#000', GREY = '#8b989f', AI = '#c2186b', BLUE = '#1f6fb2', OCH = '#c98a12', RULE = '#dde4e7';
  const FAM = { hum: '#c98a12', med: '#8a4fbf', bio: '#2e8b57', phy: '#1f6fb2', ai: '#c2186b' };
  const nm = i => X.nat[i][1], ai = X.nat.findIndex(n => n[0] === 'ai'), id = s => X.nat.findIndex(n => n[0] === s), y = Y => Y - 1980;
  const p1 = v => (v * 100).toFixed(1) + '%', p0 = v => Math.round(v * 100) + '%', esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const link = (s, h) => `<a href="index.html#${h}">${s}</a>`;
  let uid = 0; const hover = {};
  const table = (head, rows) => `<details><summary>看数字</summary><div><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</table></div></details>`;
  const cap = (t, s) => `<figcaption>${t}${s ? `<span>${s}</span>` : ''}</figcaption>`;
  const nice = (mx, n = 4) => [1, 2, 2.5, 5].flatMap(q => Array.from({ length: 14 }, (_, e) => q * 10 ** (e - 7))).sort((a, b) => a - b).find(q => mx / q <= n + .01);

  /* 折线。series: {n 名, v 值[], c 颜色, dash, w, dy 标签偏移}；xs 年份 */
  function line(title, sub, xs, series, o = {}) {
    const w = o.w || (NAR ? 380 : 960), h = o.h || (NAR ? 260 : 340), l = o.l ?? 44, r = o.r ?? (NAR ? 84 : 128), t = 12, b = 26, f = o.f || p1, vals = series.flatMap(s => s.v.filter(v => v != null)), mn = o.min ?? 0, mx = o.max ?? Math.max(...vals) * 1.04;
    const px = i => l + (xs[i] - xs[0]) / (xs[xs.length - 1] - xs[0]) * (w - l - r), py = v => h - b - (v - mn) / (mx - mn) * (h - t - b), st = o.step || nice(mx - mn, o.ticks || 4); let g = '';
    for (let v = Math.ceil(mn / st - 1e-9) * st; v <= mx + 1e-9; v += st) g += `<line x1="${l}" x2="${w - r}" y1="${py(v)}" y2="${py(v)}" stroke="${Math.abs(v) < 1e-9 ? '#9aa8b0' : RULE}"/><text x="${l - 7}" y="${py(v) + 4}" text-anchor="end">${(o.af || f)(v)}</text>`;
    const every = o.every || (xs.length > 30 ? 10 : xs.length > 12 ? 5 : 2); xs.forEach((x, i) => { if (x % every === 0 || (o.last !== false && i === xs.length - 1 && x % every > every * .45)) g += `<text x="${px(i)}" y="${h - 6}" text-anchor="middle">${x}</text>`; });
    const path = v => { let d = '', on = false; v.forEach((q, i) => { if (q == null) { on = false; return; } d += (on ? 'L' : 'M') + px(i).toFixed(1) + ',' + py(q).toFixed(1); on = true; }); return d; };
    if (o.gap) { const [a, c] = o.gap, k = a.map((_, i) => i).filter(i => xs[i] >= o.gapFrom); g += `<path d="M${k.map(i => px(i) + ',' + py(a[i])).join('L')}L${k.slice().reverse().map(i => px(i) + ',' + py(c[i])).join('L')}Z" fill="${AI}" opacity=".13"/>`; }
    // 末端标签，防重叠
    const lab = series.filter(s => s.n && s.lab !== false).map(s => ({ s, y: py(s.v.filter(v => v != null).pop()) })).sort((a, c) => a.y - c.y); for (let k = 0; k < 40; k++) for (let i = 1; i < lab.length; i++) { const d = 16 - (lab[i].y - lab[i - 1].y); if (d > 0) { lab[i].y += d / 2; lab[i - 1].y -= d / 2; } }
    g += series.map(s => `<path d="${path(s.v)}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2.2}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`).join('');
    g += lab.map(q => `<text class="${q.s.b ? 'b' : 'k'}" x="${w - r + 8}" y="${q.y + 4}">${q.s.n}</text>`).join('');
    const k = 'h' + uid++; hover[k] = { type: 'x', n: xs.length, px, l, r, w, h, t, b, html: i => `<b>${xs[i]}</b>` + series.filter(s => s.v[i] != null).map(s => `<br><i style="background:${s.c}"></i>${s.tn || s.n} ${f(s.v[i])}`).join('') };
    return `<figure>${title ? cap(title, sub) : ''}<svg viewBox="0 0 ${w} ${h}" data-h="${k}" role="img" aria-label="${esc((title || '').replace(/<[^>]+>/g, ''))}">${g}<line class="cur" y1="${t}" y2="${h - b}" stroke="#000" visibility="hidden"/></svg>${o.table === false ? '' : table(['年', ...series.map(s => s.tn || s.n)], xs.map((x, i) => [x, ...series.map(s => s.v[i] == null ? '' : f(s.v[i]))]))}</figure>`;
  }
  /* 横条 */
  function bars(title, sub, rows, o = {}) {
    const w = o.w || (NAR ? 380 : 458), rh = o.rh || 24, l = o.l || 118, r = o.r || 92, h = rows.length * rh + 6, mx = o.max || Math.max(...rows.map(q => q.v)); const k = 'h' + uid++; hover[k] = { type: 'row', rh, rows };
    return `<figure>${cap(title, sub)}<svg viewBox="0 0 ${w} ${h}" data-h="${k}" role="img" aria-label="${esc(title)}">${rows.map((q, i) => { const W = Math.max(1.5, q.v / mx * (w - l - r)), Y = i * rh + 4, R = Math.min(3, W / 2); return `<text class="k" x="${l - 8}" y="${Y + rh / 2 + 2}" text-anchor="end">${q.n}</text><path d="M${l},${Y}h${W - R}q${R},0 ${R},${R}v${rh - 10 - 2 * R}q0,${R} ${-R},${R}h${-(W - R)}z" fill="${q.c || GREY}"/><text x="${l + W + 7}" y="${Y + rh / 2 + 2}">${q.t}</text>`; }).join('')}</svg></figure>`;
  }
  /* 哑铃：每行两点 */
  function bells(title, sub, rows, o) {
    const w = NAR ? 380 : 960, l = o.l || 128, r = o.r || 26, rh = NAR ? 22 : 23, top = 30, h = top + rows.length * rh + 10, mx = o.max, px = v => l + v / mx * (w - l - r), st = nice(mx, NAR ? 4 : 7); let g = ''; for (let v = 0; v <= mx + 1e-9; v += st) g += `<line x1="${px(v)}" x2="${px(v)}" y1="${top - 6}" y2="${h - 6}" stroke="${v ? RULE : '#9aa8b0'}"/><text x="${px(v)}" y="${top - 13}" text-anchor="middle">${p0(v)}</text>`;
    const k = 'h' + uid++; hover[k] = { type: 'row', rh, top, rows };
    return `<figure>${cap(title, sub)}<svg viewBox="0 0 ${w} ${h}" data-h="${k}" role="img" aria-label="${esc(title)}">${g}${rows.map((q, i) => { const Y = top + i * rh + rh / 2; return `<text class="k" x="${l - 10}" y="${Y + 4}" text-anchor="end">${q.n}</text><line x1="${px(q.a)}" x2="${px(q.b)}" y1="${Y}" y2="${Y}" stroke="${q.lc || '#c3ced3'}" stroke-width="2.4"/><circle cx="${px(q.a)}" cy="${Y}" r="5" fill="${q.ca || '#fff'}" stroke="${q.sa || INK}" stroke-width="1.6"/><circle cx="${px(q.b)}" cy="${Y}" r="5.4" fill="${q.cb || INK}"/>`; }).join('')}</svg>${o.table ? table(o.table[0], o.table[1]) : ''}</figure>`;
  }
  /* 叠放面积（占比） */
  function stack(title, sub, xs, parts) {
    const w = NAR ? 380 : 960, h = NAR ? 280 : 360, l = 44, r = NAR ? 96 : 168, t = 10, b = 26, px = i => l + i / (xs.length - 1) * (w - l - r), py = v => h - b - v * (h - t - b), acc = xs.map(() => 0); let g = ''; const mid = [];
    for (const p of parts) { const lo = acc.slice(); p.v.forEach((v, i) => { acc[i] += v; }); g += `<path d="M${lo.map((v, i) => px(i).toFixed(1) + ',' + py(v).toFixed(1)).join('L')}L${acc.map((v, i) => px(i).toFixed(1) + ',' + py(v).toFixed(1)).reverse().join('L')}Z" fill="${p.c}" stroke="#fff" stroke-width="1.6"/>`; mid.push({ n: p.n, y: py((lo[lo.length - 1] + acc[acc.length - 1]) / 2), v: p.v[p.v.length - 1] }); }
    for (let k = 0; k < 40; k++) for (let i = 1; i < mid.length; i++) { const d = 17 - (mid[i - 1].y - mid[i].y); if (d > 0) { mid[i].y -= d / 2; mid[i - 1].y += d / 2; } }
    g += mid.map(m => `<text class="k" x="${w - r + 8}" y="${m.y + 4}">${m.n} ${p0(m.v)}</text>`).join('') + [0, .5, 1].map(v => `<text x="${l - 7}" y="${py(v) + 4}" text-anchor="end">${p0(v)}</text>`).join('') + xs.map((x, i) => x % 10 ? '' : `<text x="${px(i)}" y="${h - 6}" text-anchor="middle">${x}</text>`).join('');
    const k = 'h' + uid++; hover[k] = { type: 'x', n: xs.length, px, l, r, w, h, t, b, html: i => `<b>${xs[i]}</b>` + parts.slice().reverse().map(p => `<br><i style="background:${p.c}"></i>${p.n} ${p1(p.v[i])}`).join('') };
    return `<figure>${cap(title, sub)}<svg viewBox="0 0 ${w} ${h}" data-h="${k}" role="img" aria-label="${esc(title)}">${g}<line class="cur" y1="${t}" y2="${h - b}" stroke="#000" visibility="hidden"/></svg>${table(['年', ...parts.map(p => p.n)], xs.map((x, i) => [x, ...parts.map(p => p1(p.v[i]))]))}</figure>`;
  }
  const sec = (idn, h, ...body) => `<section id="${idn}"><h2>${h}</h2>${body.join('')}</section>`, P = s => `<p>${s}</p>`, Q = s => `<p class="q">${s}</p>`;
  window.FXK = { X, YR, INK, GREY, AI, BLUE, OCH, RULE, FAM, nm, ai, id, y, p1, p0, esc, link, table, line, bars, bells, stack, sec, P, Q, NAR };

  main.innerHTML = window.FXTEXT(window.FXK).replace(/(\d%|\d)(?=[\u4e00-\u9fff])/g, '$1 ');
  document.querySelectorAll('svg[data-h]').forEach(s => {
    const H = hover[s.dataset.h], cur = s.querySelector('.cur');
    const mv = e => { const b = s.getBoundingClientRect(), vw = s.viewBox.baseVal.width, x = (e.clientX - b.left) / b.width * vw, yy = (e.clientY - b.top) / b.width * vw; let html = '';
      if (H.type === 'x') { let k = 0, best = 1e9; for (let i = 0; i < H.n; i++) { const d = Math.abs(H.px(i) - x); if (d < best) { best = d; k = i; } } html = H.html(k); cur.setAttribute('x1', H.px(k)); cur.setAttribute('x2', H.px(k)); cur.setAttribute('visibility', 'visible'); }
      else { const q = H.rows[Math.floor((yy - (H.top || 0)) / H.rh)]; if (!q || !q.h) { out(); return; } html = q.h; }
      tipEl.innerHTML = html; tipEl.hidden = false; const w = tipEl.offsetWidth, h = tipEl.offsetHeight; tipEl.style.left = Math.max(6, Math.min(innerWidth - w - 8, e.clientX + 16)) + 'px'; tipEl.style.top = Math.max(6, Math.min(innerHeight - h - 8, e.clientY + 16)) + 'px'; };
    const out = () => { tipEl.hidden = true; if (cur) cur.setAttribute('visibility', 'hidden'); };
    s.addEventListener('pointermove', mv); s.addEventListener('pointerdown', mv); s.addEventListener('pointerleave', out);
  });
})();
