"""打包成网页直接能用的脚本：assets/data.js、assets/layout_*.js、assets/works.js。"""
import base64, gzip, json, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parents[1]; B = ROOT / 'build'; A = ROOT / 'assets'
M = json.load(open(B / 'meta.json')); R = json.load(open(B / 'rows.json')); N = np.load(B / 'num.npz')
NN, NP, NT, NY = len(M['nations']), len(M['provs']), M['nt'], M['ny']

def varint(a):
    """每行差分、折叠符号、变长编码"""
    a = np.asarray(a, np.int64); d = np.diff(a, axis=1, prepend=0); z = np.where(d < 0, -d * 2 - 1, d * 2).ravel()
    n = np.ones(len(z), int)
    for k in range(1, 9): n += z >= (1 << (7 * k))
    off = np.r_[0, np.cumsum(n)]; out = np.zeros(off[-1], np.uint8)
    for k in range(n.max()):
        m = n > k; out[off[:-1][m] + k] = ((z[m] >> (7 * k)) & 127) | np.where(n[m] > k + 1, 128, 0)
    return out.tobytes()
def write(name, head, arrays):
    head['arrays'] = [[k, *np.asarray(a).shape] for k, a in arrays]
    h = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    raw = np.uint32(len(h)).tobytes() + h + b''.join(varint(a) for _, a in arrays)
    z = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
    (A / f'{name}.js').write_text(f'(window.ZS=window.ZS||{{}}).{name}="{z}";\n'); print(name, len(raw) // 1024, 'KB →', len(z) // 1024, 'KB')

provs, a = [], 0
for p in M['provs']: n = len(p['topics']); assert p['topics'] == list(range(a, a + n)); provs.append([p['n'], p['name'], a, a + n]); a += n
info = json.load(open(ROOT / 'data' / 'census' / 'info.json'))
head = {'y0': 1980, 'ny': NY, 'info': info, 'nations': [[m['id'], m['name'], m['fam']] for m in M['nations']], 'provs': provs,
        'topics': [[r['id'], r['zh'], r['en']] for r in R], 'total': N['vol'].sum(0).tolist(), 'allyear': N['allyear'].tolist()}
age = N['age'].astype(np.int64)
arrays = [(k, N[k]) for k in ('vol', 'land', 'men', 'gen', 'absn', 'out', 'out_ai')]
imp = np.fromfile(B / 'imp.bin', '<f8').reshape(NT, NY); arrays.append(('imp', np.round(imp)))
arrays.append(('impraw', N['imp']))
arrays.append(('flow', N['flow'].reshape(NY, -1).T))
write('data', head, arrays)
write('extra', {'kw': [r['keywords'] for r in R]}, [('age', age.reshape(NY * NN, 101))])
for k in ('vol', 'land', 'imp'):
    L = np.fromfile(B / f'layout_{k}.bin', '<f4').reshape(NY, NN + NP + NT, 3).astype(float)
    grp = [np.arange(NN)] + [np.array(M['nations'][n]['prov']) + NN for n in range(NN)] + [np.arange(p[2], p[3]) + NN + NP for p in provs]
    step = []; W = np.zeros((NN + NP + NT, NY))
    for g in grp:
        xy = L[-1, g, :2]; s = max(0.05, np.sqrt(np.prod(xy.max(0) - xy.min(0) + 1) / len(g))) * 0.012; step.append(round(float(s), 5)); W[g] = np.round(L[:, g, 2].T / s)
    write('layout_' + k, {'step': step, 'q': 0.02}, [('x', np.round(L[:, :, 0].T / 0.02)), ('y', np.round(L[:, :, 1].T / 0.02)), ('w', W)])
w = json.load(open(ROOT / 'data' / 'census' / 'works.json'))
raw = json.dumps([w.get(r['id'], []) for r in R], ensure_ascii=False, separators=(',', ':')).encode()
z = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode(); (A / 'works.js').write_text(f'(window.ZS=window.ZS||{{}}).works="{z}";\n'); print('works', len(raw) // 1024, '→', len(z) // 1024, 'KB')
