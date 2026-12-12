#!/usr/bin/env python3
# patch82: ô "Bước chia x, y" của bảng Trang vẽ: mũi tên gợi ý (datalist) của trình duyệt chiếm chỗ làm cắt chữ "tự động" → ẩn mũi tên, vẫn gợi ý khi gõ.
import sys
APP = '/home/claude/gs/m13/src/app.css'
t = open(APP, encoding='utf-8').read()
if 'patch82' in t:
    print('patch82 đã áp rồi'); sys.exit(0)
t = t.rstrip('\n') + "\n/* patch82: ô bước chia không hiện mũi tên gợi ý để đủ chỗ cho chữ \"tự động\" */\ninput[data-tzs]::-webkit-calendar-picker-indicator{display:none!important}\n"
open(APP, 'w', encoding='utf-8').write(t)
print('patch82 ok')
