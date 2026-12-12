"""Tách Phần B (Kết nối Claude: cài đặt) của docs/HUONG_DAN_V14.4.md thành tệp riêng.

Giao diện web nhắc tới tên tệp docs/HUONG_DAN_KET_NOI_CLAUDE.md, nên tệp này phải có trong gói.
Chạy:  python3 e2e/split_guide.py docs/HUONG_DAN_V14.4.md docs/HUONG_DAN_KET_NOI_CLAUDE.md
"""
import re
import sys

src, dst = sys.argv[1], sys.argv[2]
text = open(src, encoding='utf8').read()
m = re.search(r'^# PHẦN B\.[^\n]*\n', text, re.M)
e = re.search(r'^# PHỤ LỤC[^\n]*\n', text, re.M)
if not m or not e or e.start() <= m.end():
    sys.exit('không tìm thấy "# PHẦN B." hoặc "# PHỤ LỤC" theo đúng thứ tự trong ' + src)
body = text[m.end():e.start()].rstrip()
# bỏ dòng phân cách --- cuối phần (nếu có)
body = re.sub(r'\n-{3,}\s*$', '', body).rstrip()
head = (
    '# Geometry Studio: kết nối Claude (cài đặt)\n\n'
    'Đây là Phần B của `HUONG_DAN_V14.4.md`, tách riêng cho người chỉ cần nối Claude. '
    'Soi fact (Phần A), danh sách gói và cách chạy kiểm thử (Phụ lục) xem trong `HUONG_DAN_V14.4.md`.\n'
)
body = body.replace('(Phần A)', '(Phần A của HUONG_DAN_V14.4.md)').replace('ở mục A4', 'ở mục A4 của HUONG_DAN_V14.4.md')
open(dst, 'w', encoding='utf8').write(head + body + '\n')
print('ok', dst, len(head + body), 'ký tự')
