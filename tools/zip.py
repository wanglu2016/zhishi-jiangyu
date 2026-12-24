"""离线包：download/zhishi-jiangyu-site.zip"""
import zipfile
from pathlib import Path
R = Path(__file__).resolve().parents[1]; O = R / 'download' / 'zhishi-jiangyu-site.zip'; O.parent.mkdir(exist_ok=True); N = 'zhishi-jiangyu/'
NOTE = '''人类知识疆域图（离线版）

解压整个文件夹，双击 index.html 就能看，不用联网。
用最近两三年的 Chrome、Edge、Safari 或 Firefox 打开。
“从图上看出的十件事”在 faxian.html。
成果标题的链接会去 openalex.org，需要联网。

在线版：https://wanglu2016.github.io/zhishi-jiangyu/
'''
with zipfile.ZipFile(O, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in [R / 'index.html', R / 'faxian.html', *sorted((R / 'assets').rglob('*'))]:
        if f.is_file() and not f.name.startswith('preview'): z.write(f, N + str(f.relative_to(R)))
    z.writestr(N + 'README.md', '\n'.join(l for l in (R / 'README.md').read_text('utf8').split('\n') if 'assets/preview' not in l))
    z.writestr(N + '使用说明.txt', '\ufeff' + NOTE.replace('\n', '\r\n'))
print(O.stat().st_size // 1024, 'KB')
