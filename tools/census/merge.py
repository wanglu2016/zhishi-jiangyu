"""合并第一遍的结果，定出每年“前 1%”的被引门槛。"""
import json, sys
import numpy as np
from common import *
IN = Path(sys.argv[1]); OUT = Path('out'); OUT.mkdir(exist_ok=True)
tot = {}
for p in sorted(IN.glob('**/p1_*.npz')):
    d = np.load(p)
    for k in d.files: tot[k] = tot.get(k, 0) + d[k]
th = []
for y in range(NY):
    h = tot['hist'][y]; want = h.sum() * 0.01; s = 0; c = 5000
    while c > 1 and s + h[c] <= want: s += h[c]; c -= 1
    th.append(c)                      # 被引 > c 的约占 1%
tot['threshold'] = np.array(th)
np.savez_compressed(OUT / 'p1.npz', **tot)
best = {}
for p in IN.glob('**/best_*.json'):
    for k, w, y, c, t in json.load(open(p)): best.setdefault(k, []).append([w, y, c, t])
json.dump({k: sorted(v, key=lambda x: -x[2])[:4] for k, v in best.items()}, open(OUT / 'best.json', 'w'), ensure_ascii=False)
ps = sorted(IN.glob('**/ix_*.npy')); n = sum(np.load(p, mmap_mode='r').shape[0] for p in ps)
ix = np.empty(n, np.uint64); a = 0
for p in ps:
    x = np.load(p); ix[a:a + len(x)] = x; a += len(x)
ix.sort(); np.save(OUT / 'ix.npy', ix)
print('索引', n, '成果', int(tot['vol'].sum()), '提到人工智能', int(tot['men'].sum()), '门槛', th)
