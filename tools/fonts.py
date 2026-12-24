"""按页面实际用到的字裁剪思源宋体、思源黑体。用法：python3 tools/fonts.py <noto-cjk 目录>
字体来自 https://github.com/notofonts/noto-cjk （SIL OFL 1.1）"""
import csv, re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; SRC = Path(sys.argv[1]); OUT = ROOT / 'assets' / 'fonts'; OUT.mkdir(parents=True, exist_ok=True)
txt = ''.join((ROOT / f).read_text('utf8') for f in ['index.html', 'faxian.html', 'assets/map.js', 'assets/story.js', 'assets/faxian.js', 'assets/faxian-data.js', 'tools/nations.py'] if (ROOT / f).exists())
names = ''.join(r['zh'] for r in csv.DictReader(open(ROOT / 'data' / 'topics.csv', encoding='utf8')))
basic = ''.join(map(chr, range(32, 127))) + '　、。，；：？！（）《》“”‘’—…·％＋－／×−→≥≤～'
allc = ''.join(sorted(set(txt + names + basic))); serif = allc
css = []
for fam, w, src, chars in [('ZS Serif', 700, 'Serif/SubsetOTF/SC/NotoSerifSC-Bold.otf', serif), ('ZS Serif', 500, 'Serif/SubsetOTF/SC/NotoSerifSC-Medium.otf', serif), ('ZS Sans', 400, 'Sans/SubsetOTF/SC/NotoSansSC-Regular.otf', allc), ('ZS Sans', 700, 'Sans/SubsetOTF/SC/NotoSansSC-Bold.otf', allc)]:
    name = f"{fam.split()[1].lower()}-{w}.woff2"; (OUT / 'c.txt').write_text(chars, 'utf8')
    subprocess.run(['pyftsubset', str(SRC / src), f'--text-file={OUT / "c.txt"}', '--flavor=woff2', '--layout-features=*', f'--output-file={OUT / name}'], check=True)
    css.append(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url('{name}') format('woff2')}}"); print(name, (OUT / name).stat().st_size // 1024, 'KB')
(OUT / 'c.txt').unlink(); (OUT / 'fonts.css').write_text('\n'.join(css) + '\n')
(OUT / 'OFL.txt').write_bytes((SRC / 'Sans' / 'LICENSE').read_bytes()); print(len(allc), '字')
