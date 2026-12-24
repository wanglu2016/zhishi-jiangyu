# 怎样从头做一遍

**一、普查**（在 GitHub Actions 上跑，公开仓库免费，约 20 分钟，不需要任何账号或钥匙）

读的是 OpenAlex 放在公共云上的全库文件，约 1,900 个、744 GB，分给 18 台机器同时读。

- Actions → “全库普查” → Run workflow：
  - `census/pass1.py` 逐篇读：每城每年的篇数、有摘要的篇数、提到人工智能的篇数，并记下每篇属于哪座城
  - `census/merge.py` 合并，定出每年“前 1%”的被引门槛
  - `census/pass2.py` 逐条读引用：落在哪座城、谁引谁、被引文献多老
  - `census/finish.py` 汇总成 `data/census/census.npz`
- Actions → “补查” → Run workflow：`census/survey.py` 查成果出处和语言模型偏爱的字眼，汇总成 `data/census/survey.npz`

剔除哪些来源，写在 `census/common.py` 的 `BLOCK`。

**二、生成网页数据**（本机，约两分钟）

```
pip install numpy scipy scikit-learn
tools/build.sh
```

- `prepare.py`：修补反常年份；按互相引用和内容相近定谁挨着谁
- `layout.js`：逐年排版。每座城是一块多边形，面积等于份额，误差不超过 0.4%；上一年的位置接着用，所以年份之间是连续移动的
- `pack.py`：压缩成 `assets/*.js`
- `findings.py`：算出“十件事”用到的每一个数

**三、字体**：`python3 tools/fonts.py <noto-cjk 目录>`

`nations.py` 是国界：哪些子领域归哪一国，人工智能一国收哪些主题。改了它，重跑第二步即可看到新版图（跨国引用要重跑普查）。

**四、上线**：`python3 tools/zip.py` 重做离线版，推送 `main`，再把同一次提交推到 `gh-pages`（网页从这个分支发布）：

```
git push origin main main:gh-pages
```
