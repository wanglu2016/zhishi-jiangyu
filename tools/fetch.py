"""从 OpenAlex 取数。只用标准库，可断点续跑：每一步做完就写进 data/raw/，额度用完就停，下次接着取。

环境变量 OPENALEX_KEY 是 OpenAlex 的免费密钥（没有也能跑，但每天额度只有十分之一，也不能翻页）。
步骤（按重要性排列）：
  volume    每个主题每年的成果数
  mention   标题或摘要提到人工智能的成果数（主题 × 年）
  impact    当年被引用最多的 1% 成果落在哪些主题
  flow      每年抽样若干篇成果，看它们引用的文献属于哪个主题、哪一年
  works     每个主题被引最多的三篇
"""
import csv, json, os, random, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data' / 'raw'
RAW.mkdir(parents=True, exist_ok=True)
KEY = os.environ.get('OPENALEX_KEY', '').strip()
Y0, Y1 = 1980, int(os.environ.get('LAST_YEAR') or time.gmtime().tm_year)
YEARS = list(range(Y0, Y1 + 1))
TYPES = 'type:article|review|conference-paper|preprint|book|book-chapter'
WORDS = ['machine learning', 'deep learning', 'artificial intelligence', 'neural network',
         'language model', 'generative AI', 'ChatGPT']
TERMS = 'title_and_abstract.search:' + '|'.join(f'"{w}"' for w in WORDS)
TOPICS = [r['id'] for r in csv.DictReader(open(ROOT / 'data' / 'topics.csv', encoding='utf8'))]
T_INDEX = {t: i for i, t in enumerate(TOPICS)}
SPENT = {'usd': 0.0, 'n': 0}


class Stop(Exception):
    """当天额度用完。"""


def get(path, **params):
    if KEY:
        params['api_key'] = KEY
    url = f'https://api.openalex.org/{path}?' + urllib.parse.urlencode(params, safe=':|,*!<>-"')
    url = url.replace('"', '%22').replace(' ', '%20')
    for attempt in range(7):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'zhishi-jiangyu (https://github.com/wanglu2016/zhishi-jiangyu)'})
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.load(r)
                SPENT['usd'] += float((d.get('meta') or {}).get('cost_usd') or 0)
                SPENT['n'] += 1
                return d
        except urllib.error.HTTPError as e:
            body = e.read().decode('utf8', 'replace')[:300].replace(KEY or '\0', '***')
            remain = e.headers.get('X-RateLimit-Remaining-USD')
            if e.code == 429:
                if remain is not None and float(remain) < 0.0005 or 'budget' in body.lower() or 'daily' in body.lower():
                    raise Stop(body)
                time.sleep(2 + attempt * 2)
                continue
            if e.code in (500, 502, 503, 504):
                time.sleep(3 + attempt * 4)
                continue
            raise RuntimeError(f'HTTP {e.code} {body}')
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as e:
            time.sleep(3 + attempt * 4)
    raise RuntimeError('多次重试仍失败：' + path)


def short(x):
    return x.rsplit('/', 1)[-1]


def groups(filt, by='primary_topic.id'):
    """分组计数，翻页取全。"""
    out, cur = {}, '*'
    while cur:
        d = get('works', filter=filt, group_by=by, per_page=200, **({'cursor': cur} if KEY else {}))
        g = d['group_by']
        for x in g:
            out[short(x['key'])] = x['count']
        cur = d['meta'].get('next_cursor') if KEY and len(g) else None
    return out


def load(name, default):
    p = RAW / name
    return json.load(open(p, encoding='utf8')) if p.exists() else default


def save(name, obj):
    p = RAW / name
    tmp = p.with_suffix('.tmp')
    json.dump(obj, open(tmp, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    tmp.replace(p)


def fresh(done, y):
    """近两年的数还在涨，每 25 天重取；更早的取过就算数。"""
    t = done.get(str(y))
    return bool(t) and (y < Y1 - 1 or time.time() - t < 25 * 86400)


def by_year(name, make, years):
    """按年存：{year: {topic: count}}，done 记录取数时间。"""
    d = load(name, {'done': {}, 'years': {}})
    for y in years:
        if fresh(d['done'], y):
            continue
        d['years'][str(y)] = make(y)
        d['done'][str(y)] = int(time.time())
        save(name, d)
        print(name, y, len(d['years'][str(y)]), f"${SPENT['usd']:.3f}", flush=True)


def order():
    """先取最近十几年，再往前补。"""
    return sorted(YEARS, reverse=True)


def volume():
    t = load('totals.json', {'done': 0})
    if time.time() - t['done'] > 25 * 86400:
        a = groups(f'{TYPES},publication_year:{Y0}-{Y1}', 'publication_year')
        b = groups(f'{TYPES},publication_year:{Y0}-{Y1},has_abstract:true', 'publication_year')
        save('totals.json', {'done': int(time.time()), 'all': a, 'abstract': b})
    if KEY:
        by_year('volume.json', lambda y: groups(f'{TYPES},publication_year:{y}'), order())
        return
    # 没有密钥不能翻页：改为逐个主题取全部年份
    d = load('volume_by_topic.json', {})
    todo = [t for t in TOPICS if t not in d]
    for n, t in enumerate(todo):
        d[t] = groups(f'{TYPES},publication_year:{Y0}-{Y1},primary_topic.id:{t}', 'publication_year')
        if n % 50 == 49:
            save('volume_by_topic.json', d)
            print('volume_by_topic', len(d), flush=True)
    save('volume_by_topic.json', d)


def mention():
    if KEY:
        by_year('mention.json', lambda y: groups(f'{TYPES},publication_year:{y},{TERMS}'), order())


def impact():
    if not KEY:
        return
    tot = load('totals.json', {})['all']
    th = load('impact_threshold.json', {})

    def one(y):
        want = tot[str(y)] * 0.01
        lo, hi = 0, 2000
        while hi - lo > 1:                      # 二分找出“前 1%”的被引门槛
            mid = (lo + hi) // 2
            n = get('works', filter=f'{TYPES},publication_year:{y},cited_by_count:>{mid}', per_page=1, select='id')['meta']['count']
            if n > want:
                lo = mid
            else:
                hi = mid
        th[str(y)] = hi
        save('impact_threshold.json', th)
        return groups(f'{TYPES},publication_year:{y},cited_by_count:>{hi}')
    by_year('impact.json', one, [y for y in order() if y <= Y1 - 2])


def flow():
    """抽样看引用去向。存 (引用方主题, 被引主题, 被引年份差) 的计数。"""
    if not KEY:
        return
    d = load('flow.json', {'done': {}, 'years': {}})
    target = 12000
    for y in order():
        if fresh(d['done'], y):
            continue
        cites, papers, page = [], 0, 1
        while len(cites) < target and page <= 12:
            r = get('works', filter=f'{TYPES},publication_year:{y},has_references:true', sample=1200, seed=42,
                    per_page=100, page=page, select='id,primary_topic,referenced_works')['results']
            if not r:
                break
            for w in r:
                if not w.get('primary_topic') or len(cites) >= target:
                    continue
                src = T_INDEX.get(short(w['primary_topic']['id']))
                if src is None:
                    continue
                papers += 1
                cites += [(src, short(x)) for x in w['referenced_works']]
            page += 1
        ids = sorted({c[1] for c in cites})
        info = {}

        def look(chunk):
            r = get('works', filter='openalex:' + '|'.join(chunk), per_page=100, select='id,primary_topic,publication_year')['results']
            return [(short(w['id']), T_INDEX.get(short(w['primary_topic']['id'])) if w.get('primary_topic') else None,
                     w.get('publication_year')) for w in r]
        with ThreadPoolExecutor(6) as ex:
            for rows in ex.map(look, [ids[i:i + 100] for i in range(0, len(ids), 100)]):
                for i, t, py in rows:
                    info[i] = (t, py)
        agg = {}
        for src, ref in cites:
            t, py = info.get(ref, (None, None))
            if t is None or not py:
                continue
            age = max(0, min(99, y - py))
            k = f'{src},{t},{age}'
            agg[k] = agg.get(k, 0) + 1
        d['years'][str(y)] = {'papers': papers, 'refs': len(cites), 'known': sum(agg.values()), 'cells': agg}
        d['done'][str(y)] = int(time.time())
        save('flow.json', d)
        print('flow', y, papers, len(cites), sum(agg.values()), f"${SPENT['usd']:.3f}", flush=True)


def works():
    if not KEY:
        return
    d = load('works.json', {})
    todo = [t for t in TOPICS if t not in d]

    def one(t):
        r = get('works', filter=f'{TYPES},publication_year:{Y0}-{Y1},primary_topic.id:{t}', sort='cited_by_count:desc',
                per_page=3, select='id,display_name,publication_year,cited_by_count')['results']
        return t, [[short(w['id']), (w['display_name'] or '')[:160], w['publication_year'], w['cited_by_count']] for w in r]
    for i in range(0, len(todo), 120):
        with ThreadPoolExecutor(6) as ex:
            for t, r in ex.map(one, todo[i:i + 120]):
                d[t] = r
        save('works.json', d)
        print('works', len(d), f"${SPENT['usd']:.3f}", flush=True)


if __name__ == '__main__':
    print('密钥：', '有' if KEY else '没有（只取得到粗数据，且要分几天）', flush=True)
    status = 'complete'
    try:
        for f in (volume, mention, impact, flow, works):
            print('==', f.__name__, flush=True)
            f()
    except Stop as e:
        status = 'budget'
        print('今天的额度用完了，明天接着取。', flush=True)
    save('status.json', {'time': int(time.time()), 'status': status, 'key': bool(KEY), 'usd': round(SPENT['usd'], 4), 'requests': SPENT['n']})
    print(status, SPENT, flush=True)
