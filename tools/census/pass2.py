"""第二遍：把每一条引用对应到被引成果的主题和年份。"""
import os, sys, time
import numpy as np
from common import *

i, n = int(sys.argv[1]), int(sys.argv[2]); limit = int(os.environ.get('LIMIT') or 0)
IN = Path(sys.argv[3]); OUT = Path('out'); OUT.mkdir(exist_ok=True)
ix = np.load(next(IN.glob('**/ix.npy')))
wid = (ix >> np.uint64(21)); meta = (ix & np.uint64((1 << 21) - 1)).astype(np.uint32); del ix
th = np.load(next(IN.glob('**/p1.npz')))['threshold']
c = connect()
land = np.zeros((NT, NY), np.int64)            # 当年的引用落在哪个主题
out = np.zeros((NT, NY), np.int64)             # 该主题当年发出的引用
out_ai = np.zeros((NT, NY), np.int64)          # 其中引到人工智能国的
flow = np.zeros((NY, NN, NN), np.int64)        # 年 × 引用方国 × 被引国
age = np.zeros((NY, NN, 101), np.int64)        # 年 × 被引国 × 被引文献的年龄
imp = np.zeros((NT, NY), np.int64)             # 前 1% 成果
refs_all = refs_known = 0
fs = shard(i, n, limit); t0 = time.time()
thr = ' or '.join(f'(publication_year={Y0+y} and cited_by_count>{th[y]})' for y in range(NY))
for q, u in enumerate(fs):
    base = f"""from (select publication_year, cited_by_count, primary_topic.id tid, referenced_works from read_parquet('{u}')
        where publication_year between {Y0} and {Y1} and type in {TYPES} and not coalesce(is_xpac,false)) p join t on p.tid=t.id"""
    r = run(c, f"select t.k k, publication_year-{Y0} y, unnest(list_transform(referenced_works, x -> try_cast(substr(x,23) as ubigint))) w {base} where len(referenced_works)>0")
    k, y, w = plain(r['k'], np.int64), plain(r['y'], np.int64), plain(r['w'], np.uint64)
    refs_all += len(w)
    o = np.argsort(w, kind='stable'); k, y, w = k[o], y[o], w[o]
    j = np.searchsorted(wid, w); j[j == len(wid)] = 0; ok = wid[j] == w
    k, y, m = k[ok], y[ok], meta[j[ok]]
    refs_known += len(k)
    ct = (m >> 8).astype(np.int64); a = np.clip(y + Y0 - ((m & 255).astype(np.int64) + 1800), 0, 100)
    cn, sn = NAT_OF[ct], NAT_OF[k]
    land += np.bincount(ct * NY + y, minlength=NT * NY).reshape(NT, NY)
    out += np.bincount(k * NY + y, minlength=NT * NY).reshape(NT, NY)
    z = cn == AI; out_ai += np.bincount(k[z] * NY + y[z], minlength=NT * NY).reshape(NT, NY)
    flow += np.bincount((y * NN + sn) * NN + cn, minlength=NY * NN * NN).reshape(NY, NN, NN)
    age += np.bincount((y * NN + cn) * 101 + a, minlength=NY * NN * 101).reshape(NY, NN, 101)
    r = run(c, f'select t.k k, publication_year-{Y0} y, count(*) n {base} where {thr} group by all')
    np.add.at(imp, (plain(r['k'], int), plain(r['y'], int)), plain(r['n'], np.int64))
    if q % 10 == 0 or limit: print(q + 1, len(fs), refs_all, refs_known, f'{time.time()-t0:.0f}s', flush=True)
np.savez_compressed(OUT / f'p2_{i}.npz', land=land, out=out, out_ai=out_ai, flow=flow, age=age, imp=imp, refs=np.array([refs_all, refs_known]))
print('完成', refs_all, refs_known, f'{time.time()-t0:.0f}s')
