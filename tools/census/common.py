"""普查的公用部分：读 OpenAlex 全库快照（公开、免登录、CC0），https://help.openalex.org/access/snapshot/"""
import csv, json, sys, time, urllib.request
from pathlib import Path
import duckdb, numpy as np

ROOT = Path(__file__).resolve().parents[2]
Y0, Y1 = 1980, 2026
NY = Y1 - Y0 + 1
TYPES = "('article','review','conference-paper','preprint','book','book-chapter')"
ROWS = list(csv.DictReader(open(ROOT / 'data' / 'topics.csv', encoding='utf8')))
TOPICS = [r['id'] for r in ROWS]
NT = len(TOPICS)
sys.path.insert(0, str(ROOT / 'tools'))
from nations import NATIONS  # noqa: E402
NAT = [n[0] for n in NATIONS]
NN = len(NAT)
NAT_OF = np.array([NAT.index(r['nation']) for r in ROWS] + [NN])   # 最后一格：不在名单里的主题
AI = NAT.index('ai')


def files():
    """列出全部作品文件，从大到小。"""
    import re, urllib.parse
    out, token = [], ''
    while True:
        q = {'list-type': '2', 'prefix': 'data/parquet/works/', 'max-keys': '1000'}
        if token:
            q['continuation-token'] = token
        x = urllib.request.urlopen('https://openalex.s3.amazonaws.com/?' + urllib.parse.urlencode(q), timeout=60).read().decode()
        out += [(int(n), k) for k, n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', x, re.S) if k.endswith('.parquet')]
        m = re.search(r'<NextContinuationToken>([^<]+)<', x)
        if not m:
            break
        token = m[1]
    return [f's3://openalex/{k}' for _, k in sorted(out, reverse=True)]


def shard(i, n, limit=0):
    f = files()[i::n]
    return f[len(f) // 2:len(f) // 2 + limit] if limit else f


def connect():
    c = duckdb.connect()
    c.execute("install httpfs; load httpfs; set s3_region='us-east-1'; set threads=8; set memory_limit='7GB'; set preserve_insertion_order=false; set http_retries=8; set enable_progress_bar=false")
    c.execute('create table t(id varchar, k usmallint)')
    c.executemany('insert into t values (?,?)', [(f'https://openalex.org/{t}', i) for i, t in enumerate(TOPICS)])
    return c


def run(c, sql, tries=5):
    for k in range(tries):
        try:
            return c.execute(sql).fetchnumpy()
        except (duckdb.IOException, duckdb.HTTPException) as e:
            print('重试', k, str(e)[:200], flush=True)
            time.sleep(5 + 10 * k)
    raise RuntimeError('读取失败')


def plain(a, dtype):
    """去掉 numpy 掩码。"""
    if np.ma.isMaskedArray(a):
        a = a.filled(0)
    return np.asarray(a).astype(dtype)
