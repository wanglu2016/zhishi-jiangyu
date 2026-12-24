"""“从图上看出的十件事”用到的全部数字，写进 assets/faxian-data.js。每个数都从普查结果算出。"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent / 'census')); sys.path.insert(0, str(Path(__file__).parent))
from common import NAT, NN, NT, NY, ROOT
from nations import NATIONS, AI_PROVINCES
B = ROOT / 'build'; N = np.load(B / 'num.npz'); R = json.load(open(B / 'rows.json')); M = json.load(open(B / 'meta.json')); S = np.load(ROOT / 'data/census/survey.npz')
Y = lambda y: y - 1980; YR = list(range(1980, 2027)); zh = [r['zh'] for r in R]; ix = {z: i for i, z in enumerate(zh)}; nm = [n[1] for n in NATIONS]; fam = [n[2] for n in NATIONS]
nat = np.array([NAT.index(r['nation']) for r in R]); AI = NAT.index('ai')
vol, land, men, absn, out, oai, impr = [N[k].astype(float) for k in ('vol', 'land', 'men', 'absn', 'out', 'out_ai', 'imp')]
imp = np.fromfile(B / 'imp.bin', '<f8').reshape(NT, NY)
V, L, I = vol / vol.sum(0), land / land.sum(0), imp / imp.sum(0)
by = lambda a: np.array([a[nat == n].sum(0) for n in range(NN)])
r = lambda a, k=5: np.round(np.asarray(a, float), k).tolist()
F = {'nat': [[NAT[i], nm[i], fam[i]] for i in range(NN)]}
nV, nL, nI = by(V), by(L), by(I)

# 1 四种重量
F['w'] = {'vol': r(nV[AI]), 'land': r(nL[AI]), 'imp': r(nI[AI]), 'men': r(men.sum(0) / absn.sum(0))}
# 2 每一国最好的十年
def best(S_):
    o = []
    for i in range(NN):
        g = [(S_[i, y] - S_[i, y - 10], y) for y in range(10, NY)]; d, y = max(g); o.append([i, round(d * 100, 3), 1980 + y - 10, 1980 + y])
    return sorted(o, key=lambda x: -x[1])[:10]
F['best'] = {'vol': best(nV), 'land': best(nL)}
# 3 提到与取用（2025—2026）
a = slice(Y(2025), NY); m, q = by(men)[:, a].sum(1) / by(absn)[:, a].sum(1), by(oai)[:, a].sum(1) / by(out)[:, a].sum(1)
m0, q0 = by(men)[:, Y(2014):Y(2015) + 1].sum(1) / by(absn)[:, Y(2014):Y(2015) + 1].sum(1), by(oai)[:, Y(2014):Y(2015) + 1].sum(1) / by(out)[:, Y(2014):Y(2015) + 1].sum(1)
F['use'] = [[i, round(m[i], 4), round(q[i], 4), round(m0[i], 4), round(q0[i], 4)] for i in np.argsort(-m) if i != AI]
nai = nat != AI; F['useall'] = [round(men[nai][:, a].sum() / absn[nai][:, a].sum(), 4), round(oai[nai][:, a].sum() / out[nai][:, a].sum(), 4)]
# 4 人工智能国自己
P = [p for p in M['provs'] if p['n'] == AI]; ai_tot = vol[nat == AI].sum(0)
F['inside'] = [[p['name'], r(vol[p['topics']].sum(0) / ai_tot, 4)] for p in P]
fl = N['flow'].astype(float); F['trade'] = []
for y0, y1 in ((1985, 1989), (1995, 1999), (2005, 2009), (2015, 2017), (2020, 2021), (2025, 2026)):
    x = fl[Y(y0):Y(y1) + 1].sum(0); o = x[AI].copy(); o[AI] = 0; g = x[:, AI].copy(); g[AI] = 0
    F['trade'].append([f'{y0}—{y1}' if y1 % 100 else y0, r(o / o.sum(), 4), r(g / g.sum(), 4), round(g.sum() / o.sum(), 3), round(x[AI, AI] / x[AI].sum(), 3)])
F['bal'] = r([(fl[max(0, y - 1):y + 2].sum(0)[:, AI].sum() - fl[max(0, y - 1):y + 2, AI, AI].sum()) / (fl[max(0, y - 1):y + 2].sum(0)[AI].sum() - fl[max(0, y - 1):y + 2, AI, AI].sum()) for y in range(NY)], 3)
# 5 笔下的字
en = S['en'].sum(0).astype(float); yy = np.arange(2010, 2027); base = np.arange(2015, 2023)
def excess(p):                                             # 用 2015—2022 年的直线外推，差额是下限
    k = np.polyfit(base, p[Y(2015):Y(2022) + 1], 1); return np.polyval(k, yy)
F['words'] = {'years': yy.tolist()}
for k in ('rare', 'plain', 'ctrl'):
    if k in S: p = np.divide(S[k].sum(0), en, out=np.zeros(NY), where=en > 0); F['words'][k] = r(p[Y(2010):], 4); F['words'][k + '_t'] = r(excess(p), 4)
if 'size' in S: F['words']['size'] = r(S['size'].sum(0)[Y(2010):] / en[Y(2010):], 1)
import re
src = (ROOT / 'tools/census/survey.py').read_text('utf8'); W = sum([re.search(k + r" = '([^']+)'", src)[1].split() for k in ('RARE', 'PLAIN', 'CTRL')], [])
w = S['word'].sum(0).astype(float); F['words']['each'] = {x: r(1000 * w[Y(2010):, W.index(x)] / en[Y(2010):], 2) for x in ('delves', 'underscores', 'intricate', 'transformative', 'across', 'within')}
idx = {t: i for i, t in enumerate([z for z in json.load(open(B / 'order_ids.json'))])}
so = np.array([idx[x['id']] for x in R])                   # 普查次序 → 版图次序
e_, p_ = by(S['en'][so].astype(float)), by(S['plain'][so].astype(float))
F['words']['nat'] = []
for i in range(NN):
    p = np.divide(p_[i], e_[i], out=np.zeros(NY), where=e_[i] > 0); t = excess(p); F['words']['nat'].append([i, round(float(p[Y(2025)] - t[15]), 4), int(e_[i][Y(2025)])])
F['words']['nat'].sort(key=lambda x: -x[1])
# 6 涌进公共仓库的
cat = S['cat'].astype(float)[so]; z = cat[..., 3]; al = cat.sum((0, 2)); F['zen'] = {'share': r((z.sum(0) / al)[Y(2015):], 4), 'n': z.sum(0)[Y(2015):].astype(int).tolist(), 'ar': r((cat[..., 5].sum(0) / al)[Y(2015):], 4)}
k = np.argsort(-z[:, -1])[:14]; F['zen']['top'] = [[zh[t], int(z[t, -1]), int(cat[t, -1].sum()), int(z[t, Y(2024)])] for t in k]
if 'bycat' in S: b = S['bycat'].astype(float); F['zen']['words'] = {c: r([b[c, y, 2] / max(1, b[c, y, 0]) for y in range(Y(2018), NY)], 4) for c in (0, 3, 5)}; F['zen']['words'] = {str(c): v for c, v in F['zen']['words'].items()}; F['zen']['en'] = b[3, Y(2018):, 0].astype(int).tolist()
# 7 四十六年的大势
F['long'] = {'land': [[i, round(nL[i, 0], 5), round(nL[i, Y(2000)], 5), round(nL[i, -1], 5)] for i in np.argsort(nL[:, 0] - nL[:, -1])], 'vol': [[i, round(nV[i, 0], 5), round(nV[i, -1], 5)] for i in np.argsort(nV[:, 0] - nV[:, -1])]}
# 8 三个转折
half = lambda S_: [int((np.cumsum(np.sort(S_[:, y])[::-1]) < .5).sum() + 1) for y in range(NY)]
move = lambda S_, w_: [None if y < w_ else round(float(np.abs(S_[:, y] - S_[:, y - w_]).sum() / 2), 4) for y in range(NY)]
def med(a): c = a.cumsum(); return float(np.interp(.5, c / c[-1], np.arange(len(a)) + .5))
age = N['age'].astype(float); cov = np.array(['COVID' in x['en'] or 'SARS' in x['en'] for x in R]); pen = men[:, Y(2024):].sum(1) / np.maximum(1, absn[:, Y(2024):].sum(1)); aiy = (nat == AI) | (pen > .3); rest = ~(aiy | cov); LR, VR = L[rest] / L[rest].sum(0), V[rest] / V[rest].sum(0)
F['turn'] = {'half': half(L), 'halfR': half(LR), 'halfV': half(V), 'halfVR': half(VR), 'move': move(L, 5), 'moveR': move(LR, 5), 'moveV': move(V, 5), 'moveVR': move(VR, 5), 'age': [round(med(age[y].sum(0)), 2) for y in range(NY)], 'ageN': {NAT[i]: [round(med(age[max(0, y - 1):y + 2, i].sum(0)), 2) for y in range(NY)] for i in range(NN)}, 'aiy': int(aiy.sum()), 'cov': int(cov.sum())}
F['covid'] = r(V[cov].sum(0), 5)
# 9 热潮的下场
rows = []
for y in range(1990, 2017, 2):
    for t in range(NT):
        a_, b_, c_ = L[t, Y(y - 5)], L[t, Y(y)], L[t, Y(y + 10)]
        if b_ >= 1.5e-4 and a_ > 0: rows.append((b_ / a_, c_ / b_, V[t, Y(y)] / V[t, Y(y - 5)] if V[t, Y(y - 5)] > 0 else np.nan))
rows = np.array(rows); F['fate'] = []
for lo, hi in ((0, .7), (.7, .85), (.85, 1), (1, 1.2), (1.2, 1.5), (1.5, 2), (2, 3), (3, 1e9)):
    q_ = rows[(rows[:, 0] >= lo) & (rows[:, 0] < hi)]; F['fate'].append([lo, hi, len(q_), round((q_[:, 1] > 1).mean(), 3), round(float(np.median(q_[:, 1])), 2), round((q_[:, 1] < .5).mean(), 3), round((q_[:, 1] > 2).mean(), 3)])
h = rows[rows[:, 2] > 1.5]; F['cold'] = [round((h[h[:, 0] > 1.5][:, 1] > 1).mean(), 3), int((h[:, 0] > 1.5).sum()), round((h[h[:, 0] < 1.15][:, 1] > 1).mean(), 3), int((h[:, 0] < 1.15).sum())]
F['curves'] = {k: r(L[ix[k]] * 1e4, 2) for k in ('核物理', '超导与磁性', 'HIV 病毒学', '一氧化氮与内皮素', '细胞死亡', '富勒烯', '点对点网络', '微小RNA', '石墨烯', '钙钛矿', '区块链', '新冠临床研究') if k in ix}
# 10 此刻
g5, v5 = L[:, -1] / np.maximum(L[:, -6], 1e-9), V[:, -1] / np.maximum(V[:, -6], 1e-9)
o = np.where((L[:, -1] > 6e-4))[0]; o = o[np.argsort(-g5[o])][:24]; F['now'] = [[R[t]['id'], zh[t], nm[nat[t]], round(float(g5[t]), 2), round(float(v5[t]), 2), round(L[t, -1] * 1e4, 1), round(L[t, -6] * 1e4, 1)] for t in o]
o = np.where((V[:, -1] > 2.5e-4) & (v5 > 1.8) & (g5 < 1.15))[0]; o = o[np.argsort(-v5[o])][:14]; F['hype'] = [[R[t]['id'], zh[t], nm[nat[t]], round(float(g5[t]), 2), round(float(v5[t]), 2), round(V[t, -1] * 1e4, 1)] for t in o]
F['total'] = {'vol': vol.sum(0).astype(int).tolist(), 'land': land.sum(0).astype(int).tolist()}
F['pen'] = {NAT[i]: r(by(men)[i] / np.maximum(1, by(absn)[i]), 4) for i in range(NN)}
(ROOT / 'assets/faxian-data.js').write_text('window.FX=' + json.dumps(F, ensure_ascii=False, separators=(',', ':'), default=lambda o: o.item() if hasattr(o, 'item') else str(o)) + ';\n', 'utf8')
if __name__ == '__main__': json.dump(F, open(B / 'findings.json', 'w'), ensure_ascii=False, indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o)); print('写好', (ROOT / 'assets/faxian-data.js').stat().st_size // 1024, 'KB')
