#!/usr/bin/env bash
# Bộ thử engine v9.4 (Python Playwright) trên bản build hiện tại.
#   bash gen/eng_all.sh [thư mục dự án] [thư mục web v14.1 gốc để so TikZ]
# labels_auto cần bật engLab/engSize nên chạy riêng với GS_ENG_ON=1 (mặc định hai tuỳ chọn này TẮT).
ROOT=${1:-/home/claude/gs}; OLD=${2:-/tmp/zchk/geometry-studio-dist}
export GS_APP="$ROOT/build/geometry-studio-dist" GS_OLD="$OLD"
cd "$ROOT" || exit 1
python3 -I gen/eng/run_all.py props measures robust regress pw_regress lint embed race tex || exit 1
GS_ENG_ON=1 python3 -I gen/eng/labels_auto.py | tail -n 2
