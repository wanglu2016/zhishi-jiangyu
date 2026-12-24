"""把普查结果整理成版图要用的三把尺，并决定谁和谁相邻。
输入 data/census/census.npz、data/topics.csv、data/topic_notes.json（OpenAlex 的主题说明与关键词）
输出 build/meta.json 与 build/{vol,land,imp}.bin"""
import json, sys
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
sys.path.insert(0, str(Path(__file__).parent / 'census')); sys.path.insert(0, str(Path(__file__).parent))
from common import ROWS, NAT, NN, NT, NY, ROOT
from nations import NATIONS, SUBFIELD_ZH, AI_PROVINCES
B = ROOT / 'build'
d = np.load(ROOT / 'data' / 'census' / 'census.npz')
B.mkdir(exist_ok=True); T = {k: {'description': v[0], 'keywords': v[1]} for k, v in json.load(open(ROOT / 'data' / 'topic_notes.json', encoding='utf8')).items()}

# 重排：同一国、同一省的城放在一起
key = {n[0]: i for i, n in enumerate(NATIONS)}
Y0 = 1980
order = sorted(range(NT), key=lambda i: (key[ROWS[i]['nation']], ROWS[i]['province'] if ROWS[i]['nation'] != 'ai' else str(1000 + list(AI_PROVINCES).index(ROWS[i]['province'])), -int(d['vol'][i].sum())))
ROWS = [ROWS[i] for i in order]
num = {k: d[k][order] if d[k].shape[:2] == (NT, NY) else d[k] for k in d.files}
# 修补。① 某一年突然涨到前后几年的两倍以上、随即落回的，多是成批补录，压回前后年份的中位数；
# ② 2002 年：IEEE 把许多更早的会议论文登记在这一年，产量与引用的份额都改用 2001、2003 两年的平均
fix = []
v = num['vol'].astype(float)
for t in range(NT):
    for y in range(1, NY - 1):
        nb = [num['vol'][t, k] for k in range(max(0, y - 3), min(NY, y + 4)) if k != y]; m = float(np.median(nb)); side = max(num['vol'][t, y - 1], num['vol'][t, y + 1])
        if y != 22 and v[t, y] > 1000 and v[t, y] > 2 * max(m, 1) and v[t, y] > 1.6 * side: fix.append((Y0 + y, ROWS[t]['id'], ROWS[t]['zh'], int(v[t, y]), int(m))); v[t, y] = m
# ③ 最后一年没有“随即落回”可查：甲虫分类 2026 年忽然多出近六千条没有出处的记录，按 2025 年的份额算
t = next(i for i, r in enumerate(ROWS) if r['en'] == 'Coleoptera Taxonomy and Distribution'); m = v[t, -2] / v[:, -2].sum() * v[:, -1].sum(); fix.append((Y0 + NY - 1, ROWS[t]['id'], ROWS[t]['zh'], int(v[t, -1]), int(m))); v[t, -1] = m
for a in (v, num['land'].astype(float)):
    s2 = a / a.sum(0); a[:, 22] = (s2[:, 21] + s2[:, 23]) / 2 * a[:, 22].sum()
    if a is v: num['vol'] = np.round(a).astype(np.int64)
    else: num['land'] = np.round(a).astype(np.int64)
for k in ('men', 'gen', 'absn', 'out', 'out_ai'): a = num[k].astype(float); a[:, 22] = (a[:, 21] + a[:, 23]) / 2; num[k] = np.round(a).astype(np.int64)
import csv
with open(ROOT / 'data' / 'repairs.csv', 'w', encoding='utf8', newline='') as f: w = csv.writer(f); w.writerow(['年份', '主题编号', '主题', '原来的篇数', '改成']); w.writerows(sorted(fix))
print('修补', len(fix), '处')
provs, pid = [], {}
for i, r in enumerate(ROWS):
    k = (r['nation'], r['province'])
    if k not in pid: pid[k] = len(provs); provs.append({'n': NAT.index(r['nation']), 'code': r['province'], 'topics': []})
    provs[pid[k]]['topics'].append(i)
for p in provs: p['name'] = SUBFIELD_ZH.get(p['code']) or AI_PROVINCES[p['code']][0]

# 内容相近程度：主题名称、关键词、说明的词频向量
doc = [' '.join([r['en']] * 2 + T[r['id']]['keywords'] * 2 + [T[r['id']]['description']]) if r['id'] in T else r['en'] + ' ' + r['keywords'] for r in ROWS]
X = TfidfVectorizer(stop_words='english', sublinear_tf=True, min_df=2, ngram_range=(1, 2)).fit_transform(doc)
X = TruncatedSVD(200, random_state=1).fit_transform(X); X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9
P = np.array([X[p['topics']].mean(0) for p in provs]); P /= np.linalg.norm(P, axis=1, keepdims=True) + 1e-9
nat_t = np.array([NAT.index(r['nation']) for r in ROWS])

# 国与国：一半看互相引用，一半看内容
flow = num['flow'].sum(0).astype(float)
exp = flow.sum(1, keepdims=True) * flow.sum(0, keepdims=True) / flow.sum()
S = np.log1p((flow + flow.T) / (exp + exp.T)); np.fill_diagonal(S, 0); S /= S.max()
N = np.array([X[nat_t == n].mean(0) for n in range(NN)]); N /= np.linalg.norm(N, axis=1, keepdims=True); C = N @ N.T; np.fill_diagonal(C, 0); C = np.clip(C, 0, None) / C.max()
S = 0.7 * S + 0.3 * C
size = (num['vol'].sum(1).astype(float) / num['vol'].sum())
area = np.array([sum(size[t] for t in range(NT) if nat_t[t] == n) for n in range(NN)]) ** .5

def place(seed):
    """把 30 国放进椭圆：相近者相吸，彼此按面积互斥。返回位置与代价。"""
    g = np.random.default_rng(seed); q = g.normal(size=(NN, 2)) * [250, 150]
    R = area / np.sqrt((area ** 2).sum()) * np.sqrt(470 * 290) * 0.95
    for it in range(1500):
        lr = 0.12 * (1 - it / 1500) + 0.004
        D = q[:, None] - q[None]; r = np.hypot(D[..., 0], D[..., 1]) + 1e-6; u = D / r[..., None]
        need = R[:, None] + R[None]
        rep = np.clip(need - r, 0, None) * 0.5; att = S ** 1.6 * np.clip(r - need, 0, None) * 0.22
        np.fill_diagonal(rep, 0); np.fill_diagonal(att, 0)
        f = ((rep - att)[..., None] * u).sum(1)
        e = np.hypot(q[:, 0] / (470 - R * .8), q[:, 1] / (290 - R * .8)); f -= np.where(e > 1, 1 - 1 / np.maximum(e, 1e-6), 0)[:, None] * q
        q += f * lr * 4 + g.normal(size=q.shape) * 9 * (1 - it / 1500) ** 2
    D = q[:, None] - q[None]; r = np.hypot(D[..., 0], D[..., 1])
    return q, (S ** 1.6 * np.clip(r - need, 0, None)).sum() + 3 * np.clip(need * .8 - r, 0, None).sum()
best = min((place(s) for s in range(60)), key=lambda z: z[1]); q = best[0]
# 定方向：临床医学在右，社会与人文在上
ix = {n: i for i, n in enumerate(NAT)}
if q[ix['med'], 0] < 0: q[:, 0] *= -1
if q[ix['soc'], 1] + q[ix['phil'], 1] > 0: q[:, 1] *= -1

meta = {'ny': NY, 'nt': NT, 'nations': [], 'provs': []}
prov_n = np.array([p['n'] for p in provs])
for n in range(NN):
    ps = [k for k in range(len(provs)) if provs[k]['n'] == n]
    meta['nations'].append({'id': NAT[n], 'name': NATIONS[n][1], 'fam': NATIONS[n][2], 'home': [500 + q[n, 0], 320 + q[n, 1]], 'prov': ps})
def spread(z, w):
    """按中心向外的次序把点铺匀到单位圆，保留方向"""
    z = z - (z * w[:, None]).sum(0) / w.sum(); a = np.arctan2(z[:, 1], z[:, 0]); r = np.hypot(*z.T); o = np.argsort(np.argsort(r)); rr = np.sqrt((o + .4) / len(z))
    return np.c_[np.cos(a) * rr, np.sin(a) * rr]
PS = P @ P.T
for n in range(NN):
    ps = meta['nations'][n]['prov']; other = prov_n != n
    dirs = q - q[n]; dirs /= np.hypot(*dirs.T)[:, None] + 1e-9
    z = np.zeros((len(ps), 2)); w = np.array([size[provs[p]['topics']].sum() for p in ps]) + 1e-9
    for i, p in enumerate(ps):                             # 省朝着与它最相近的外国那一侧
        s = np.array([np.sort(PS[p][prov_n == m])[-3:].mean() if m != n else -1 for m in range(NN)]); near = np.exp(-np.hypot(*(q - q[n]).T) / 220)
        s = np.clip(s - np.sort(s)[-8], 0, None) * near; z[i] = (s[:, None] * dirs).sum(0) / (s.sum() + 1e-9)
    if len(ps) > 2:                                        # 再让相近的省互相靠拢
        z = spread(z, w); s = np.clip(PS[np.ix_(ps, ps)], 0, 1); np.fill_diagonal(s, 0)
        for _ in range(200):
            D = z[:, None] - z[None]; r = np.hypot(D[..., 0], D[..., 1]) + 1e-6; f = (((0.75 / np.sqrt(len(ps))) / r ** 2).clip(0, 9) * .5 - s ** 2 * r * 1.6); np.fill_diagonal(f, 0)
            z += 0.02 * (f[..., None] * D / r[..., None]).sum(1); z /= max(1, np.hypot(*z.T).max())
        z = spread(z, w)
    for i, p in enumerate(ps): provs[p]['home'] = [float(z[i, 0]), float(z[i, 1])]
prov_pos = np.array([q[p['n']] + np.array(p['home']) * area[p['n']] * 150 for p in provs])
off = np.zeros((NT, 2))
for k, p in enumerate(provs):
    t = np.array(p['topics']); s = X[t] @ P.T; s[:, k] = -1; near = np.exp(-np.hypot(*(prov_pos - prov_pos[k]).T) / 60); s = np.clip(s - np.sort(s, 1)[:, -12][:, None], 0, None) * near
    v = prov_pos - prov_pos[k]; v /= np.hypot(*v.T)[:, None] + 1e-9; z = (s[..., None] * v[None]).sum(1) / (s.sum(1)[:, None] + 1e-9) + np.random.default_rng(k).normal(size=(len(t), 2)) * .02
    off[t] = spread(z, size[t] + 1e-9) if len(t) > 1 else 0
meta['provs'] = [{k: p[k] for k in ('n', 'code', 'name', 'topics', 'home')} for p in provs]
meta['off'] = np.round(off, 4).tolist()
json.dump(meta, open(B / 'meta.json', 'w'), ensure_ascii=False)
json.dump(ROWS, open(B / 'rows.json', 'w'), ensure_ascii=False); json.dump([r['id'] for r in csv.DictReader(open(ROOT / 'data' / 'topics.csv', encoding='utf8'))], open(B / 'order_ids.json', 'w'))
np.savez(B / 'num.npz', **num)
for k in ('vol', 'land', 'imp'):
    v = d[k].astype(float); v = np.maximum(v, 0)
    if k == 'imp':                                         # 前 1% 的作品数少，跨三年平滑
        w = np.zeros_like(v); 
        for y in range(NY): a = slice(max(0, y - 1), min(NY, y + 2)); w[:, y] = (v[:, a] / num['imp'][:, a].sum(0)).mean(1)
        v = w * 1e6
    v.astype('<f8').tofile(B / f'{k}.bin')
print('国', NN, '省', len(provs), '城', NT, '代价', round(best[1]))
print({m['name']: [round(x) for x in m['home']] for m in meta['nations']})
