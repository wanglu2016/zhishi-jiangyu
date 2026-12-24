"""补查：① 每个主题每年的成果来自哪类出处，用来辨认成批灌入的记录；② 英文摘要里大语言模型偏爱的字眼出现得多不多。"""
import json, os, sys, time
import numpy as np
from common import *

i, n = int(sys.argv[1]), int(sys.argv[2]); limit = int(os.environ.get('LIMIT') or 0)
OUT = Path('out'); OUT.mkdir(exist_ok=True)
# 字眼取自 Kobak 等人 2025 年（Science Advances）的做法：RARE 是平时少见的修饰词，PLAIN 是十个常见词
RARE = 'delve delves delving delved showcasing showcases underscore underscores underscoring underscored intricate intricacies meticulous meticulously pivotal realm multifaceted nuanced bolstering garnered commendable noteworthy surpassing surpasses seamless seamlessly transformative interplay emphasizing leveraging fostering holistic encompassing groundbreaking invaluable'.split()
PLAIN = 'across additionally comprehensive crucial enhancing exhibited insights notably particularly within'.split()
WORDS = RARE + PLAIN
RX = '"(' + '|'.join(WORDS) + ')[^a-z"]{0,3}"'
CATS = ['期刊', '会议', '图书', 'Zenodo', 'SSRN', 'arXiv', 'bioRxiv/medRxiv', 'Research Square', 'Preprints.org', 'OSF', 'ResearchGate/Figshare/HAL 等库', '其他预印本或仓库', '出处不明']
Y3 = 2010                                    # 字眼从 2010 年查起
SP = {(int(a), int(b)) for a, b in json.load(open('spikes.json'))} if Path('spikes.json').exists() else set()

c = connect()
cat = np.zeros((NT, NY, len(CATS)), np.int64); word = np.zeros((NN + 1, NY, len(WORDS)), np.int64)
en = np.zeros((NT, NY), np.int64); rare = en.copy(); plain_ = en.copy(); both = en.copy()
c.execute('create table src(k usmallint, y usmallint, s varchar, n bigint)'); c.execute('create table sp(k usmallint, y usmallint)')
if SP: c.executemany('insert into sp values (?,?)', list(SP))
c.execute('create table nat(k usmallint, g utinyint)'); c.executemany('insert into nat values (?,?)', [(a, int(NAT_OF[a])) for a in range(NT)])
fs = shard(i, n, limit); t0 = time.time()
if i == 0: print(c.execute(f"select column_name, left(column_type,200) from (describe select primary_location, language, type from read_parquet('{fs[0]}'))").fetchall(), flush=True)
case = """case when s ilike 'zenodo%' then 3 when s ilike 'ssrn%' then 4 when s ilike 'arxiv%' then 5 when s ilike 'biorxiv%' or s ilike 'medrxiv%' then 6
  when s ilike 'research square%' then 7 when s ilike 'preprints.org%' then 8 when s ilike 'osf%' or s ilike 'open science framework%' or s ilike 'psyarxiv%' or s ilike 'socarxiv%' then 9
  when s ilike 'figshare%' or s ilike 'hal %' or s ilike 'researchgate%' then 10 when st='repository' or ty='preprint' then 11
  when s is null then case when ty in ('book','book-chapter') then 2 else 12 end when st='conference' then 1 when st in ('book series','ebook platform','book') or ty in ('book','book-chapter') then 2 else 0 end"""
for q, u in enumerate(fs):
    for a in range(5):
        try:
            c.execute(f"""create or replace table w as select t.k k, publication_year-{Y0} y, type ty, primary_location.source.display_name s, primary_location.source.type st, language lg,
              case when publication_year>={Y3} and language='en' and abstract_inverted_index is not null then list_distinct(regexp_extract_all(lower(abstract_inverted_index), '{RX}', 1)) end ws
              from read_parquet('{u}') p join t on p.primary_topic.id=t.id where publication_year between {Y0} and {Y1} and type in {TYPES} and not coalesce(is_xpac,false)"""); break
        except (duckdb.IOException, duckdb.HTTPException) as e: print('重试', str(e)[:200], flush=True); time.sleep(5 + 10 * a)
    else: raise RuntimeError(u)
    r = c.execute(f'select k,y,{case} g,count(*) n from w group by all').fetchnumpy(); np.add.at(cat, (plain(r['k'], int), plain(r['y'], int), plain(r['g'], int)), plain(r['n'], np.int64))
    ls = lambda ws: '[' + ','.join(f"'{x}'" for x in ws) + ']'
    r = c.execute(f'select k,y,count(*) n, count(*) filter (list_has_any(ws,{ls(RARE)})) a, count(*) filter (list_has_any(ws,{ls(PLAIN)})) b from w where ws is not null group by all').fetchnumpy()
    k, y = plain(r['k'], int), plain(r['y'], int); en[k, y] += plain(r['n'], np.int64); rare[k, y] += plain(r['a'], np.int64); plain_[k, y] += plain(r['b'], np.int64)
    r = c.execute('select g,y,x,count(*) n from (select k,y,unnest(ws) x from w where ws is not null) join nat using(k) group by all').fetchall()
    for g, y, x, m in r: word[g, y, WORDS.index(x)] += m
    c.execute(f"insert into src select k,y,coalesce(s,'（无）')||' / '||ty,count(*) from w where y>={2024-Y0} or (k,y) in (select (k,y) from sp) group by all")
    if q % 10 == 0 or limit: print(q + 1, len(fs), int(cat.sum()), int(en.sum()), int(rare.sum()), f'{time.time()-t0:.0f}s', flush=True)
c.execute(f"copy (select k,y,s,sum(n)::bigint n from src group by all) to 'out/src_{i}.parquet' (format parquet)")
np.savez_compressed(OUT / f's_{i}.npz', cat=cat, word=word, en=en, rare=rare, plain=plain_)
print('完成', f'{time.time()-t0:.0f}s')
