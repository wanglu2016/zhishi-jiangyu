/* 十件事的文字与图的配置 */
window.FXTEXT = function (K) {
  'use strict';
  const { X, YR, INK, GREY, AI, BLUE, OCH, FAM, nm, ai, id, y, p1, p0, link, line, bars, bells, stack, sec, P, Q, NAR } = K;
  const W = X.w, T = X.turn, Z = X.zen, D = X.words, L = Object.fromEntries(X.long.land.map(r => [r[0], r])), C = i => FAM[X.nat[i][2]];
  const at = (a, Y) => a[y(Y)], use = Object.fromEntries(X.use.map(r => [r[0], r])), U = s => use[id(s)], last = a => a[a.length - 1], wy = Y => D.years.indexOf(Y), gap = Y => D.plain[wy(Y)] - D.plain_t[wy(Y)];
  const grp = (ids, k) => ids.reduce((s, q) => s + L[id(q)][k], 0), life = ['med', 'gene', 'neuro', 'immu'], base = ['phys', 'chem', 'math', 'earth'], make = ['mech', 'elec', 'mat', 'energy', 'civil', 'env'];
  const tr = X.trade, T0 = tr[0], T9 = last(tr), wan = v => v >= 1e4 ? (v / 1e4).toFixed(1) + ' 万' : v.toLocaleString('zh-CN'), pp = v => (v >= 0 ? '+' : '−') + (Math.abs(v)).toFixed(1);
  const f9 = X.fate, hotUp = f9.slice(5).reduce((s, r) => s + r[3] * r[2], 0) / f9.slice(5).reduce((s, r) => s + r[2], 0);
  const m = i => `<a href="index.html#y=2026&s=n-${X.nat[i][0]}">${nm(i)}</a>`;

  return `
  <div class="lead"><h1>从图上看出的十件事</h1>
  ${P(`把 1980 年以来的 ${(X.total.vol.reduce((a, b) => a + b) / 1e8).toFixed(1)} 亿件论文和书、${Math.round(X.total.land.reduce((a, b) => a + b) / 1e8)} 亿次引用逐条数完，画成${link('那张地图', 'y=2026')}。这一页写从中看出的事：前六件关于人工智能，后四件关于整张版图。`)}
  ${P('每张图都能指着看数，图下可以展开原始数字。怎么算的、哪里靠不住，写在每节末尾和地图的“说明”里。')}</div>` +

  sec('zhongliang', `十件成果里有一件提到人工智能，<wbr>它自己的国土只占 ${p0(at(W.vol, 2026))}`,
    P(`问人工智能有多重，要先问用哪杆秤。2026 年的新成果里，${p1(at(W.men, 2026))}在标题或摘要里提到它；专门研究它的只占${p1(at(W.vol, 2026))}；全世界的引用落在它身上的，${p1(at(W.land, 2026))}。声音最大，国土次之，根基最浅。`),
    line('人工智能的四种重量', '占全世界的比例，1980—2026', YR, [{ n: '提到它', v: W.men, c: AI, b: 1, w: 3 }, { n: '影响', tn: '影响（前 1%）', v: W.imp, c: OCH, dash: '6 4' }, { n: '产量', v: W.vol, c: INK }, { n: '引用', v: W.land, c: BLUE }]),
    P(`次序也值得看。最先动的是“影响”：2014 年前后，每年被引最多的那 1% 里，人工智能的份额已经离开老水平。两年后，提到它的成果开始变多。它自己的产量最后动，到 2018 年前后才明显长起来。想知道下一个变大的是谁，看顶尖的 1% 比看总数早好几年，只是这把尺要等两三年才量得准。`),
    Q('“影响”在 2024 年以后往下掉，不能当真：新成果还没来得及被引，这把尺最近两三年不可靠。“提到”只在有英文摘要或标题的成果里数得准。')) +

  sec('kuozhang', '按产量，它是四十六年里<wbr>扩张最猛的国；<wbr>按引用，它只排第八',
    P(`给每一国挑出它最好的十年。按产量，人工智能 2016—2026 年多占了 ${X.best.vol[0][1].toFixed(1)} 个百分点，是三十国、四十六年里最大的一次。换成引用，扩张最猛的是机械与工程，其次是环境，都在这十年里。`),
    `<div class="pair">${['vol', 'land'].map((k, j) => bars(['按产量', '按引用'][j], '最好的十年里，份额多了几个百分点', X.best[k].map(([i, v, a, b]) => ({ n: nm(i), v, t: `${pp(v)}　${a}—${b}`, c: i === ai ? AI : '#a9b6bc' })), { r: 112 })).join('')}</div>`,
    P('也就是说，这十年搬动知识根基的，除了人工智能，还有一片不大上新闻的地方：电池、催化、微塑料、混凝土、储能。按引用，机械、环境、能源加起来多占的地方，是人工智能的好几倍。'),
    P(`${link('在地图上看引用的十年涨落', 'y=2026&r=land&c=diff&w=10')}`)) +

  sec('tidao', '提到它的多，取用它的少',
    P(`人工智能国以外的成果，2025 年以来有 ${p1(X.useall[0])}提到它；可是它们引用的文献里，只有 ${p1(X.useall[1])}出自人工智能国。能源提到它的有 ${p1(U('energy')[1])}，引它的只有 ${p1(U('energy')[2])}；材料是 ${p1(U('mat')[1])}对 ${p1(U('mat')[2])}。`),
    bells('提到人工智能的成果，和引到人工智能国的文献', '空心：引用的文献里有多少出自人工智能国；实心：成果里有多少提到它。2025—2026', X.use.map(([i, a, b, a0, b0]) => ({ n: nm(i), a: b, b: a, sa: AI, cb: AI, lc: '#e6b3cb', h: `<b>${nm(i)}</b><br>提到它 ${p1(a)}（2014—2015 年 ${p1(a0)}）<br>引用出自人工智能国 ${p1(b)}（${p1(b0)}）` })), { max: .285, table: [['国', '提到它', '引用出自人工智能国', '提到它（2014—2015）', '引用（2014—2015）'], X.use.map(([i, a, b, a0, b0]) => [nm(i), p1(a), p1(b), p1(a0), p1(b0)])] }),
    P('多数学问把它当工具：拿来用，在摘要里写一笔，引的还是本行的文献。人文几国相反，提到它的不多，但提到它的比例和引它的比例最接近。'),
    Q('有两个原因会把“引用”压低：软件和模型本身常常不被引；各行自己做的人工智能应用，算在各行自己的国土里。')) +

  sec('neibu', '它自己也换了一代人',
    P(`2010 年，人工智能国里最大的两省是视觉（${p0(X.inside[2][1][30])}）和“推理、知识与进化计算”（${p0(X.inside[5][1][30])}）。后一省是老派人工智能的家业：逻辑、专家系统、规划、遗传算法。到 2026 年它只剩 ${p1(last(X.inside[5][1]))}，而“应用与伦理”从 ${p0(X.inside[6][1][30])}长到 ${p0(last(X.inside[6][1]))}。`),
    stack('人工智能国各省的比重', '占人工智能国产量的比例', YR, [...X.inside].map(([n, v], i) => ({ n: n.replace('推理、知识与进化计算', NAR ? '推理与知识' : '推理、知识、进化'), v, c: ['#7d0f45', '#a81b5f', '#c94a83', '#dc7ea6', '#e9a9c4', '#8b989f', '#c98a12'][i] }))),
    P(`老师也换了。1980 年代后期，它向外引用的文献里，神经科学占 ${p1(T0[1][id('neuro')])}，心理学占 ${p1(T0[1][id('psych')])}；现在是 ${p1(T9[1][id('neuro')])}和 ${p1(T9[1][id('psych')])}。它起家时研究人怎样想，如今研究的多是医院、工厂和生意里的用处：临床医学从 ${p1(T0[1][id('med')])}升到 ${p1(T9[1][id('med')])}。`),
    line('谁欠谁', '别国引人工智能的次数，除以人工智能引别国的次数。大于 1，就是给出去的比拿进来的多', YR, [{ n: '出 ÷ 进', v: X.bal, c: AI, lab: false }], { f: v => v.toFixed(2), af: v => v.toFixed(1), h: NAR ? 220 : 240, min: .8, max: 1.45, r: 20 }),
    P(`1990 年代，人工智能拿进来的比给出去的多。2000 年前后反过来，现在每拿一份，给出 ${last(X.bal).toFixed(2)} 份。`)) +

  sec('daibi', `它进了所有人的笔：<wbr>至少四分之一的英文摘要<wbr>带着语言模型的痕迹`,
    P(`前面数的是“写到它”。还有一层是“用它写”。语言模型有偏爱的字眼，2022 年以后这些字眼突然多了起来。拿十个平常词（across、crucial、insights、within 等），看多少摘要至少用到一个，再和 2015—2022 年的趋势比：2024 年高出 ${(gap(2024) * 100).toFixed(1)} 个百分点，2025 年 ${(gap(2025) * 100).toFixed(1)}，2026 年 ${(gap(2026) * 100).toFixed(1)}。这是下限，因为没用这十个词的、或者改掉了的，都没有算进来。`),
    line('用到这十个词的英文摘要', '每年占比；虚线是照 2015—2022 年的趋势本来该有的样子', D.years, [{ n: '实际', v: D.plain, c: AI, w: 3, b: 1 }, { n: '照旧趋势', v: D.plain_t, c: INK, dash: '5 4' }, ...(D.ctrl ? [{ n: '对照词', tn: '对照词（between、however 等）', v: D.ctrl, c: GREY }] : [])], { gap: [D.plain, D.plain_t], gapFrom: 2022, every: 2, min: 0, last: false }),
    P(`模型换代，口头禅也换。delves 在 2024 年到顶，两年后只剩七分之一；underscores 在 2025 年到顶；而 across 和 within 到 2026 年还在涨。所以不能靠一张固定的词表去抓人，看的只能是整体。`),
    `<div class="many" style="grid-template-columns:repeat(${NAR ? 2 : 3},minmax(0,1fr))">${Object.entries(D.each).map(([w, v]) => line(w, '', D.years, [{ n: w, v, c: AI, lab: false }], { w: NAR ? 178 : 300, h: NAR ? 120 : 150, l: 34, r: 12, f: v => v.toFixed(v < 10 ? 1 : 0) + '‰', af: v => +v.toFixed(1) + '‰', ticks: NAR ? 2 : 3, every: NAR ? 10 : 5, last: false, table: false })).join('')}</div>`,
    P('各国深浅不一。最深的是人工智能自己，其次是能源、计算机、土木、机械和商业；最浅的是数学、历史、哲学。'),
    bars('高出旧趋势多少', '2025 年，英文摘要，百分点', D.nat.map(([i, v]) => ({ n: nm(i), v, t: (v * 100).toFixed(1), c: i === ai ? AI : '#a9b6bc' })), { w: NAR ? 380 : 960, rh: 22, l: 128, r: 50 }),
    Q(`方法来自 Kobak 等人 2025 年发表在<a href="https://doi.org/10.1126/sciadv.adt3813" target="_blank" rel="noopener">《科学进展》</a>上的研究。他们数生物医学摘要，得出 2024 年至少 13.5%；这里数全部学科，同一年是 ${(gap(2024) * 100).toFixed(1)}%。灰线是八个模型并不偏爱的常用词，2022 年以后没有这样的跳升，说明不是摘要变长造成的。“带着痕迹”包括只请模型润色，不等于内容由模型写成。`)) +

  sec('hongshui', '公共仓库里<wbr>涌进一场理论的洪水',
    P(`Zenodo 是欧洲核子研究中心办的公共仓库，谁都能上传，不审查对错。2024 年它收的论文类文件占全世界的 ${p1(Z.share[9])}，2025 年 ${p1(Z.share[10])}，2026 年到 10 月初 ${p1(Z.share[11])}，${wan(Z.n[11])}件。`),
    `<div class="pair">${bars('Zenodo 上的论文类文件', '占全世界当年成果的比例', Z.share.map((v, i) => ({ n: String(2015 + i), v, t: `${p1(v)}　${wan(Z.n[i])}件`, c: i === 11 ? AI : '#a9b6bc' })), { l: 48, r: 130 })}${bars('2026 年涌进了哪些城', '件数；括号里是 2024 年', Z.top.slice(0, 12).map(([n, v, , o]) => ({ n, v, t: `${v.toLocaleString('zh-CN')}（${o}）`, c: '#a9b6bc' })), { l: 146, r: 104 })}</div>`,
    P(`来得最多的是相对论、宇宙学、量子、数论和科学哲学。以“相对论”为例，2024 年 Zenodo 上有 ${Z.top[0][3]} 件，2026 年有 ${wan(Z.top[0][1])}件，是全世界其他地方这一年相对论成果总和的三倍。这些正是一个人在家、不用实验室就能写“大理论”的题目。`),
    P(`很容易猜想是语言模型让写大理论变得不费力。Zenodo 今年也专门立了<a href="https://support.zenodo.org/help/en-gb/2/141" target="_blank" rel="noopener">规矩</a>，不收主要由人工智能生成、又没有研究依据的东西。有审查的地方也在涨：有人<a href="https://arxiv.org/abs/2609.04872" target="_blank" rel="noopener">统计</a>，arXiv 数学类 2026 年头八个月比上年同期多三分之一。不过单看用词，这批文件并不比期刊论文更像模型写的，所以这仍是猜想。`),
    Q('这批文件没有画进地图，也没有算进其他九节。其中混着少量别的东西：成批录入的文学资料，还有借地方打广告的。')) +

  sec('dashi', '四十六年里，引用从<wbr>生命和基础科学<wbr>流向工程、材料、环境',
    P(`1980 年，临床医学、生化与遗传、神经科学、免疫与微生物四国占去全世界引用的 ${p0(grp(life, 1))}；物理、化学、数学、地球科学再占 ${p0(grp(base, 1))}。2026 年，前一组剩 ${p0(grp(life, 3))}，后一组剩 ${p0(grp(base, 3))}。机械、电子、材料、能源、土木、环境六国从 ${p0(grp(make, 1))}涨到 ${p0(grp(make, 3))}。`),
    bells('各国占全世界引用的份额', '空心：1980 年；实心：2026 年。从涨得最多排到落得最多', X.long.land.map(([i, a, , c]) => ({ n: nm(i), a, b: c, ca: '#fff', sa: '#47525a', cb: i === ai ? AI : c >= a ? '#c4511c' : '#1d6f8c', h: `<b>${nm(i)}</b><br>1980 年 ${p1(a)}<br>2026 年 ${p1(c)}` })), { max: .21, table: [['国', '1980', '2000', '2026'], X.long.land.map(([i, a, b, c]) => [nm(i), p1(a), p1(b), p1(c)])] }),
    P('这不是说生命科学做得少了。那四国 2025 年收到的引用次数是 1980 年的二十倍，只是工程和材料涨得更快。'),
    P(`人文在这把尺上几乎看不见：语言与文学、历史与考古、哲学宗教艺术三国合起来，按引用占 ${p1(grp(['lit', 'hist', 'phil'], 3))}，按产量占 ${p1(X.long.vol.filter(r => [id('lit'), id('hist'), id('phil')].includes(r[0])).reduce((s, r) => s + r[2], 0))}。人文多写书，少引用，用引用去量它们不公平。`),
    Q('背后是哪些国家、哪些机构在推动，这份普查没有分开数，答不了。')) +

  sec('zhuanzhe', '2019 年前后，<wbr>三条走了三十多年的线<wbr>一齐掉头',
    P(`从 1980 年起，知识一直在散开、在变老、按差不多的步子挪动。占去一半引用的城，从 ${at(T.half, 1980)} 座增加到 2019 年的 ${at(T.half, 2019)} 座；被引文献的中位年龄从 ${at(T.age, 1980).toFixed(1)} 年升到 ${at(T.age, 2019).toFixed(1)} 年；每五年约有一成引用从一处挪到另一处。然后三条线都变了。`),
    `<div class="tri">${line('散开还是聚拢', '多少座城占去一半引用', YR, [{ n: '全部', v: T.half, c: INK, lab: false }, { n: '去掉人工智能与新冠', v: T.halfR, c: GREY, dash: '4 3', lab: false }], { w: 320, h: 220, l: 34, r: 8, f: v => Math.round(v) + '', min: 200, max: 640, every: 20, last: false })}${line('挪得有多快', '五年里换了地方的引用份额', YR, [{ n: '全部', v: T.move, c: INK, lab: false }, { n: '去掉人工智能与新冠', v: T.moveR, c: GREY, dash: '4 3', lab: false }], { w: 320, h: 220, l: 34, r: 8, f: p1, af: p0, step: .02, min: .06, max: .15, every: 20, last: false })}${line('用旧书还是新书', '被引文献的中位年龄（年）', YR, [{ n: '全部', v: T.age, c: INK, lab: false }], { w: 320, h: 220, l: 34, r: 8, f: v => v.toFixed(1), af: v => +v.toFixed(1) + '', min: 5, max: 8.4, every: 20, last: false })}</div>`,
    P(`现在，占去一半引用的城回到 ${at(T.half, 2026)} 座，是 ${YR[T.half.findIndex(v => v >= at(T.half, 2026))]} 年前后的水平；被引文献年轻了一年半；五年里挪动的份额升到 ${p0(at(T.move, 2026))}。知识在聚拢，换得更勤，记性变短。`),
    P(`人工智能和新冠只解释一部分。虚线是把 ${T.aiy} 座人工智能的城和 ${T.cov} 座新冠的城都拿掉以后的样子，聚拢照旧，加快也还剩大半。也就是说，别的学问自己也在这样变。`),
    Q('人工智能的城，指人工智能国全部，加上 2024 年以来三成以上成果提到它的城。为什么掉头，这份数据只能提出问题。可以想到的有：预印本让新成果更快被用上，几个应用领域吸走了大量人手，检索工具偏向新文献。')) +

  sec('rechao', '热潮比想象的耐久，<wbr>冷门比想象的难翻身',
    P(`把 1990 年到 2016 年每一座够大的城拿来，看它过去五年引用份额怎样变，再看十年之后。过去五年涨了一半以上的，十年后有 ${p0(hotUp)}比当时更大；过去五年缩掉三成以上的，十年后只有 ${p0(f9[0][3])}翻过身来。`),
    bars('十年后比当时更大的，占多少', '按过去五年引用份额的变化分组', f9.map(([a, b, n, up], i) => ({ n: ['缩三成以上', '缩一成半到三成', '缩一成半以内', '涨两成以内', '涨两成到五成', '涨五成到一倍', '翻一倍到两倍', '翻两倍以上'][i], v: up, t: `${p0(up)}　${n.toLocaleString('zh-CN')} 例`, c: up > .5 ? '#c4511c' : '#1d6f8c', h: `<b>${p0(up)}十年后更大</b><br>中位数：变成 ${f9[i][4]} 倍<br>翻倍的 ${p0(f9[i][6])}，腰斩的 ${p0(f9[i][5])}` })), { w: NAR ? 380 : 760, l: 128, r: 120, max: 1, rh: 28 }),
    P(`涨得越猛，结局越分明：翻两倍以上的那一组，十年后再翻一倍的有 ${p0(f9[7][6])}，腰斩的也有 ${p0(f9[7][5])}。还有一个信号管用：产量在涨、引用没有跟着涨的，十年后更大的只有 ${p0(X.cold[2])}（${X.cold[3]} 例）；两样一起涨的有 ${p0(X.cold[0])}。写的人多，不如用的人多。`),
    P(`不过十年是十年。放到二三十年看，热潮没有不退的：下面前七场，如今都不到最高时的五分之一。`),
    `<figure><figcaption>十二场热潮后来怎样<span>占全世界引用的万分之几，1980—2026。纵轴各不相同，只看形状</span></figcaption></figure><div class="many">${Object.entries(X.curves).map(([n, v]) => line(n, `最高 ${Math.max(...v).toFixed(0)}，如今 ${last(v).toFixed(1)}`, YR, [{ n, v, c: '#c4511c', lab: false }], { w: NAR ? 176 : 230, h: NAR ? 104 : 120, l: 26, r: 8, f: v => v.toFixed(1), af: v => +v.toFixed(1) + '', ticks: 2, every: 20, last: false, table: false })).join('')}</div>`,
    Q('这里有个绕不开的偏差：城是今天的人回头看时划的，当年热闹、后来连名字都没留下的题目不在里面。真实的成活率要比图上低。')) +

  sec('cike', '此刻涨得最快的，<wbr>和写得多用得少的',
    P(`下面是 2021 到 2026 年引用份额涨得最快的城，只列已经有些分量的。照上一节的老规律，其中七成左右十年后会更大，但没有人知道是哪七成。`),
    `<table class="big"><thead><tr><th>城</th><th>国</th><th>引用份额变成</th><th class="opt">产量份额变成</th><th>占引用的万分之</th></tr></thead><tbody>${X.now.map(([tid, n, c, g, v, s]) => `<tr><td><a href="index.html#y=2026&r=land&s=${tid}">${n}</a></td><td>${c}</td><td>${g > 20 ? Math.round(g) : g.toFixed(1)} 倍</td><td class="opt">${v > 20 ? Math.round(v) : v.toFixed(1)} 倍</td><td>${s.toFixed(1)}</td></tr>`).join('')}</tbody></table>`,
    P('和人工智能有关的约占三分之一，而且多是“用在哪里”：教育、医疗、服务业、材料、农业。其余大半是电池、催化、二氧化碳、污染物和水，一条很清楚的能源与环境的线。'),
    P(`反过来，这些城的产量猛涨，引用却没有跟上：${X.hype.map(([tid, n]) => `<a href="index.html#y=2026&s=${tid}">${n}</a>`).join('、')}。里面有几座正是语言模型和智能体的老家，产量份额涨到两三倍，引用份额几乎没动。可能是还没来得及，也可能是写得太多。`),
    P(`${link('回到地图，自己看', 'y=2026&r=land&c=diff&w=5')}`)) +

  `<footer><p>数据：<a href="https://openalex.org" target="_blank" rel="noopener">OpenAlex</a> 全库，2026 年 10 月 14 日发布，CC0。2026 年只到 10 月初。算法、代码和每一步的中间结果都在 <a href="https://github.com/wanglu2016/zhishi-jiangyu" target="_blank" rel="noopener">GitHub 仓库</a>。</p></footer>`;
};
