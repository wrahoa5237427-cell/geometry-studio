#!/usr/bin/env python3
# patch81: hai chỗ giao diện của phần ghép v9.3 chưa đạt khi chụp ảnh:
#  1. bảng thuộc tính điểm, hàng "Đường gióng": ô chọn bị ô "Ghi trên trục" ép hẹp đến cắt chữ → tách thành các hàng riêng
#     (Đường gióng / Ghi trên trục / Nhãn trên trục), hai hàng sau chỉ hiện khi cần.
#  2. nhóm Hệ trục, hàng "Bước chia x, y": ô số có mũi tên tăng giảm chiếm chỗ làm cắt chữ "tự động" và chữ 12px nhỏ hơn quy ước 14px
#     → ô văn bản (bàn phím số), chữ mặc định, nhận cả dấu phẩy thập phân (0,5).
import sys
APP = '/home/claude/gs/m13/src/app.js'
t = open(APP, encoding='utf-8').read()
if 'data-k="pjl" ${s.pjl' in t and 'fld(\'Ghi trên trục\'' in t:
    print('patch81 đã áp rồi'); sys.exit(0)

def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)

t = rep1(t,
 "</select><label class=\"chk\"><input type=\"checkbox\" data-k=\"pjl\" ${s.pjl?'checked':''}>Ghi trên trục</label>`)+((s.pj&&s.pj!=='none'&&s.pjl)?fld('Nhãn trên trục','',",
 "</select>`)+((s.pj&&s.pj!=='none')?fld('Ghi trên trục','',`<label class=\"chk\"><input type=\"checkbox\" data-k=\"pjl\" ${s.pjl?'checked':''}>Có</label>`):'')+((s.pj&&s.pj!=='none'&&s.pjl)?fld('Nhãn trên trục','',",
 'đường gióng: tách hàng')

old_x = "<input type=\"number\" data-tzs=\"xs\" value=\"${TZ.xs>0?TZ.xs:''}\" placeholder=\"tự động\" min=\"0\" step=\"any\" list=\"tzsteps\" style=\"width:76px;padding-inline:6px;font-size:12px\" aria-label=\"Bước chia trục x\">"
new_x = "<input type=\"text\" inputmode=\"decimal\" data-tzs=\"xs\" value=\"${TZ.xs>0?TZ.xs:''}\" placeholder=\"tự động\" list=\"tzsteps\" style=\"width:76px;padding-inline:4px\" aria-label=\"Bước chia trục x\">"
old_y = "<input type=\"number\" data-tzs=\"ys\" value=\"${TZ.ys>0?TZ.ys:''}\" placeholder=\"tự động\" min=\"0\" step=\"any\" list=\"tzsteps\" style=\"width:76px;padding-inline:6px;font-size:12px\" aria-label=\"Bước chia trục y\">"
new_y = "<input type=\"text\" inputmode=\"decimal\" data-tzs=\"ys\" value=\"${TZ.ys>0?TZ.ys:''}\" placeholder=\"tự động\" list=\"tzsteps\" style=\"width:76px;padding-inline:4px\" aria-label=\"Bước chia trục y\">"
t = rep1(t, old_x, new_x, 'bước chia x')
t = rep1(t, old_y, new_y, 'bước chia y')
t = rep1(t, "if(t&&t.dataset&&t.dataset.tzs){const v=+t.value;", "if(t&&t.dataset&&t.dataset.tzs){const v=+String(t.value).trim().replace(',','.');", 'bước chia: dấu phẩy')

open(APP, 'w', encoding='utf-8').write(t)
print('patch81 ok')
