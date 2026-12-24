#!/bin/sh
# 从普查结果生成网页要用的全部文件。需要 python3（numpy、scipy、scikit-learn）与 node
set -e
cd "$(dirname "$0")/.."
python3 tools/prepare.py
for k in vol land imp; do node tools/layout.js build/$k.bin build/meta.json build/layout_$k.bin & done; wait
python3 tools/pack.py
python3 tools/findings.py
