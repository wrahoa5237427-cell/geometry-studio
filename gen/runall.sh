#!/bin/bash
# chạy lần lượt các bộ kiểm thử, ghi tóm tắt mỗi bộ vào logs/<tên>.log và dòng cuối vào logs/summary.txt
S=$1; shift
export NODE_PATH=$(npm root -g)
: > $S/logs/summary.txt
for t in "$@"; do
  timeout 420 node $S/gen/$t.js $S > $S/logs/$t.log 2>&1
  rc=$?
  echo "== $t rc=$rc :: $(grep -v '^OK ' $S/logs/$t.log | tail -3 | cut -c1-240 | tr '\n' '|')" >> $S/logs/summary.txt
done
echo DONE >> $S/logs/summary.txt
