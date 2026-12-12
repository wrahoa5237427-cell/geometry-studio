#!/usr/bin/env python3
# patch80: thanh nút đầu trang trên điện thoại (≤560px). Bản gộp thêm hai nút engine (✦ Thế hình đẹp, ☰ Đánh giá hình) nên cả chín nút
# không còn vừa một hàng với biểu tượng: trên máy cảm ứng 390px thanh rộng 402px làm tràn trang (nút Xuất ra ngoài màn hình, trang tự thu nhỏ → chạm trượt).
# Cách sửa: dải nút chiếm phần còn lại của hàng đầu, cuộn ngang được (ẩn thanh cuộn); nút Xuất luôn dính mép phải (giữ nền nhấn của nó). Không sửa refine.css.
import sys
APP = '/home/claude/gs/m13/src/app.css'
t = open(APP, encoding='utf-8').read()
if 'patch80' in t:
    print('patch80 đã áp rồi'); sys.exit(0)
old = " .top-actions .primary{padding:0 var(--s3)}\n"
assert t.count(old) == 1, t.count(old)
new = (" .top-actions .primary{padding:0 var(--s3)}\n"
       " /* patch80: dải nút cuộn ngang trên điện thoại, nút Xuất dính mép phải */\n"
       " #top .top-actions{flex:1 1 0;min-width:0;margin-left:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}\n"
       " #top .top-actions::-webkit-scrollbar{display:none}\n"
       " #top .top-actions>*{flex:none}\n"
       " #top .top-actions>:first-child{margin-left:auto}\n"
       " #top .top-actions .primary{position:sticky;right:0}\n")
t = t.replace(old, new)
open(APP, 'w', encoding='utf-8').write(t)
print('patch80 ok')
