#!/usr/bin/env python3
# patch88: chấm báo "có thiết lập" của nhóm hiện NGAY khi gập nhóm (trước đây chỉ hiện sau lần vẽ lại bảng)
#  - chấm luôn nằm trong tiêu đề khi nhóm có thiết lập; CSS chỉ cho hiện lúc nhóm đang gập
import sys, shutil
R = '/home/claude/gs/m13/src/'
APP, CSS = R + 'app.js', R + 'app.css'
rd = lambda p: open(p, encoding='utf-8').read()
wr = lambda p, s: open(p, 'w', encoding='utf-8').write(s)
t, c = rd(APP), rd(CSS)
if 'data-has="1"' in t:
    print('patch88 đã áp rồi'); sys.exit(0)
for p in (APP, CSS):
    shutil.copyfile(p, p + '.bak-r88')
old = """out+=`<details class="pg" data-pg="${key}"${open?' open':''}><summary><span class="pgw"><span class="pgt">${g.t}</span>${has&&!open?'<i class="pgdot" """
new = """out+=`<details class="pg" data-pg="${key}"${has?' data-has="1"':''}${open?' open':''}><summary><span class="pgw"><span class="pgt">${g.t}</span>${has?'<i class="pgdot" """
assert t.count(old) == 1, t.count(old)
t = t.replace(old, new)
import re
m = re.search(r"details\.pg>summary \.pgdot\{[^}]*\}", c)
assert m, 'không thấy .pgdot trong css'
c = c.replace(m.group(0), m.group(0) + "\ndetails.pg>summary .pgdot{display:none}\ndetails.pg:not([open])>summary .pgdot{display:block}")
wr(APP, t); wr(CSS, c)
print('patch88 OK')
