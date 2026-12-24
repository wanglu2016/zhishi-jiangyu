"""汇总两遍的结果，写进 data/census/。"""
import json, sys, time
import numpy as np
from common import *
A, B = Path(sys.argv[1]), Path(sys.argv[2]); D = ROOT / 'data' / 'census'; D.mkdir(parents=True, exist_ok=True)
p1 = np.load(next(A.glob('**/p1.npz'))); d = {k: p1[k] for k in ('vol', 'men', 'gen', 'absn', 'allyear', 'threshold')}
t = {}
for p in sorted(B.glob('**/p2_*.npz')):
    x = np.load(p)
    for k in x.files: t[k] = t.get(k, 0) + x[k]
d.update(t)
for k in d: d[k] = d[k].astype(np.int64 if d[k].max() > 2**31 - 1 else np.int32)
np.savez_compressed(D / 'census.npz', **d)
best = json.load(open(next(A.glob('**/best.json'))))
json.dump({TOPICS[int(k)]: v for k, v in best.items()}, open(D / 'works.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
json.dump({'time': time.strftime('%Y-%m-%d', time.gmtime()), 'release': sys.argv[3] if len(sys.argv) > 3 else '', 'works': int(d['vol'].sum()), 'refs': int(d['refs'][0]), 'refs_known': int(d['refs'][1])}, open(D / 'info.json', 'w'))
print(json.load(open(D / 'info.json')))
