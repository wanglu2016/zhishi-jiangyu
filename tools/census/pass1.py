"""第一遍：逐主题逐年计数；提到人工智能的成果；每篇成果的（编号，主题，年份）索引，供第二遍查引用。"""
import json, os, re, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from common import *

i, n = int(sys.argv[1]), int(sys.argv[2])
limit = int(os.environ.get('LIMIT') or 0)
OUT = Path('out'); OUT.mkdir(exist_ok=True)

# 标题或摘要里出现下列任何一个词组，就算“提到人工智能”；GEN 是其中属于大语言模型与生成式的
AI_RE = re.compile(r'\b(?:machine[\s-]learning|deep[\s-]learning|artificial[\s-]intelligence|neural[\s-]net(?:work)?s?|language[\s-]models?|generative[\s-](?:ai|artificial)|chat-?gpt)\b')
GEN_RE = re.compile(r'\b(?:language[\s-]models?|generative[\s-](?:ai|artificial)|chat-?gpt)\b')


def text(title, inv):
    s = (title or '').lower()
    if inv:
        try:
            d = json.loads(inv)
        except ValueError:
            return s
        w = {}
        for k, ps in d.items():
            for p in ps:
                w[p] = k
        s += ' . ' + ' '.join(w[p] for p in sorted(w)).lower()
    return s


def flag(batch):
    out = []
    for title, inv in batch:
        s = text(title, inv)
        out.append((1 if AI_RE.search(s) else 0) + (2 if GEN_RE.search(s) else 0))
    return out


if __name__ == '__main__':
    c = connect()
    vol = np.zeros((NT, NY), np.int64); men = vol.copy(); gen = vol.copy(); absn = np.zeros((NT, NY), np.int64)
    allyear = np.zeros(NY, np.int64); hist = np.zeros((NY, 5001), np.int64)
    index = []; best = []
    fs = shard(i, n, limit); t0 = time.time()
    with ProcessPoolExecutor(4) as ex:
        for q, u in enumerate(fs):
            c.execute('drop table if exists w')
            for k in range(5):
                try:
                    c.execute(f"""create table w as select cast(substr(p.id,23) as ubigint) wid, p.publication_year y, p.type ty, t.k k,
                        coalesce(p.cited_by_count,0) c, p.title title, p.abstract_inverted_index inv, p.src src, coalesce(p.is_xpac,false) x
                        from (select id, publication_year, type, primary_topic.id tid, cited_by_count, title, is_xpac, primary_location.source.display_name src,
                              case when publication_year between {Y0} and {Y1} and type in {TYPES} then abstract_inverted_index end abstract_inverted_index
                              from read_parquet('{u}')) p left join t on p.tid=t.id""")
                    break
                except Exception as e:
                    print('重试', u, str(e)[:200], flush=True); time.sleep(5 + 10 * k)
            else:
                raise RuntimeError(u)
            # 引用索引：任何类型、任何年份，只要有主题
            r = run(c, 'select wid, k, least(greatest(y-1800,0),255) y from w where k is not null and y is not null')
            index.append((plain(r['wid'], np.uint64) << np.uint64(21)) | (plain(r['k'], np.uint64) << np.uint64(8)) | plain(r['y'], np.uint64))
            c.execute(f'create or replace table s as select * from w where not x and y between {Y0} and {Y1} and ty in {TYPES} and {counted(year="y")}')
            r = run(c, f'select y-{Y0} y, count(*) n from s group by 1'); allyear[plain(r['y'], int)] += plain(r['n'], np.int64)
            r = run(c, f'select k, y-{Y0} y, count(*) n, count(inv) a from s where k is not null group by all')
            a, b = plain(r['k'], int), plain(r['y'], int); vol[a, b] += plain(r['n'], np.int64); absn[a, b] += plain(r['a'], np.int64)
            r = run(c, f'select y-{Y0} y, least(c,5000) c, count(*) n from s group by all')
            np.add.at(hist, (plain(r['y'], int), plain(r['c'], int)), plain(r['n'], np.int64))
            best += c.execute('select k, wid, y, c, left(title,180) from s where k is not null and c>0 qualify row_number() over (partition by k order by c desc)<=4').fetchall()
            # 先用便宜的条件筛一遍，再逐篇核对词组
            c.execute("""create or replace table m as select k,y,title,inv, lower(coalesce(title,'')||' '||coalesce(inv,'')) z from s where k is not null""")
            r = c.execute("""select k,y,title,inv from m where (contains(z,'learning') and (contains(z,'machine') or contains(z,'deep')))
                or (contains(z,'artificial') and contains(z,'intelligence')) or (contains(z,'neural') and contains(z,'net'))
                or (contains(z,'language') and contains(z,'model')) or contains(z,'generative') or contains(z,'gpt')""").fetchall()
            bs = [[(x[2], x[3]) for x in r[j:j + 500]] for j in range(0, len(r), 500)]
            fl = [f for b in ex.map(flag, bs) for f in b]
            for x, f in zip(r, fl):
                if f & 1: men[x[0], x[1] - Y0] += 1
                if f & 2: gen[x[0], x[1] - Y0] += 1
            if q % 10 == 0 or limit:
                print(q + 1, len(fs), int(vol.sum()), int(men.sum()), f'{time.time()-t0:.0f}s', flush=True)
            if len(best) > 60000:
                best = sorted(best, key=lambda x: (x[0], -x[3]))
                keep, last, cnt = [], None, 0
                for b_ in best:
                    cnt = cnt + 1 if b_[0] == last else 1; last = b_[0]
                    if cnt <= 4: keep.append(b_)
                best = keep
    np.savez_compressed(OUT / f'p1_{i}.npz', vol=vol, men=men, gen=gen, absn=absn, allyear=allyear, hist=hist)
    ix = np.concatenate(index); ix.sort(); np.save(OUT / f'ix_{i}.npy', ix)
    json.dump(best, open(OUT / f'best_{i}.json', 'w'), ensure_ascii=False)
    print('完成', len(ix), int(vol.sum()), f'{time.time()-t0:.0f}s')
