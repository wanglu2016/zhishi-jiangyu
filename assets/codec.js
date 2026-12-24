/* 解包：base64 → gzip → 差分变长整数。 */
(function (root) {
  'use strict';
  async function gunzip(b64) {
    const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    if (typeof DecompressionStream === 'undefined') throw new Error('浏览器太旧，请升级到最近两三年的版本');
    return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  /* 流：[头长 u32][头 JSON][变长整数…]，每段先按行做差分 */
  async function unpack(b64) {
    const u = await gunzip(b64), n = new DataView(u.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n)));
    let p = 4 + n; const out = { head };
    for (const [name, rows, cols] of head.arrays) {
      const a = new Float64Array(rows * cols);
      for (let r = 0; r < rows; r++) { let v = 0;
        for (let c = 0; c < cols; c++) { let x = 0, m = 1, b; do { b = u[p++]; x += (b & 127) * m; m *= 128; } while (b & 128); v += x % 2 ? -(x + 1) / 2 : x / 2; a[r * cols + c] = v; } }
      out[name] = a;
    }
    return out;
  }
  const waiting = {};
  function script(src) { return waiting[src] || (waiting[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete waiting[src]; no(new Error('没有读到 ' + src)); }; document.head.append(s); })); }
  root.Codec = { unpack, script, gunzip };
})(window);
