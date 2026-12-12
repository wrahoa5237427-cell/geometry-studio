#!/bin/bash
# chạy toàn bộ test của engine GSFacts (in kết quả gọn)
cd "$(dirname "$0")"
fail=0
for t in test_facts_v2.js test_facts_v3.js test_facts_v4.js test_facts_v5.js test_facts_v6.js test_facts_v7.js test_facts_v8.js; do
  [ -f "$t" ] || continue
  out=$(timeout 280 node "$t" 2>&1); rc=$?
  echo "$t: $(echo "$out" | grep -E 'đạt' | tail -1) (exit $rc)"
  [ $rc -ne 0 ] && { fail=1; echo "$out" | grep '✗' | head -5; }
done
out=$(cd gemini_case && timeout 280 node test_gemini.js 2>&1); rc=$?; echo "test_gemini.js: $(echo "$out" | grep -E 'đạt' | head -1) (exit $rc)"; [ $rc -ne 0 ] && fail=1
out=$(cd gemini_case && timeout 280 node soi_fact.js 2>&1 | head -2); echo "soi_fact.js: $(echo "$out" | head -1)"
timeout 120 node test_facts.js >/dev/null 2>&1; echo "test_facts.js: exit $?"
# kho 57 định lý × hình ngẫu nhiên + đột biến + trọng tài độc lập + đối xứng
out=$(timeout 280 node zoo/run_zoo.js --trials 10 --ora 8 --mut 8 --strict 2>&1); rc=$?; echo "zoo: $(echo "$out" | grep -E '^Kho định lý' | cut -c1-150) | $(echo "$out" | grep -E 'LỖI THẬT') (exit $rc)"; [ $rc -ne 0 ] && { fail=1; echo "$out" | grep -v '^$' | head -12; }
out=$(timeout 280 node zoo/fuzz.js --n 15000 2>&1); rc=$?; echo "fuzz: $(echo "$out" | tail -1) (exit $rc)"; [ $rc -ne 0 ] && { fail=1; echo "$out" | head -8; }
[ $fail -eq 0 ] && echo "TẤT CẢ ĐẠT" || echo "CÓ LỖI"
exit $fail
