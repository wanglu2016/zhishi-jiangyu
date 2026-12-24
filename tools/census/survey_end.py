"""汇总补查结果，写进 data/census/survey.npz 与 sources.json。"""
import json, sys
import numpy as np
from common import *
IN = Path(sys.argv[1]); D = ROOT / 'data' / 'census'; t = {}
for p in sorted(IN.glob('**/s_*.npz')):
    x = np.load(p)
    for k in x.files: t[k] = t.get(k, 0) + x[k]
np.savez_compressed(D / 'survey.npz', **{k: v.astype(np.int64 if v.max() > 2**31 - 1 else np.int32) for k, v in t.items()})
c = duckdb.connect(); c.execute(f"create table s as select k,y,s,sum(n)::bigint n from read_parquet('{IN}/**/src_*.parquet') group by all")
sp = json.load(open('spikes.json')) if Path('spikes.json').exists() else []
out = {'spikes': {}, 'big': {}}
for k, y in sp: out['spikes'][f'{k},{y}'] = c.execute('select s,n from s where k=? and y=? order by n desc limit 6', [k, y]).fetchall()
for y in (2024, 2025, 2026): out['big'][y] = c.execute('select s,sum(n)::bigint n from s where y=? group by 1 order by 2 desc limit 60', [y - Y0]).fetchall()
out['grow'] = {str(k): c.execute('select s,n from s where k=? and y=? order by n desc limit 6', [int(k), NY - 1]).fetchall() for k in range(NT) if t['cat'][k, -1].sum() > 3000}
json.dump(out, open(D / 'sources.json', 'w', encoding='utf8'), ensure_ascii=False, indent=0)
print({k: int(v.sum()) for k, v in t.items()})
