#!/usr/bin/env python3
# patch87: ghi chú ở tiêu đề nhóm không còn bị cắt nửa chừng ("theo thanh trượt, hộp…")
#  - ghi chú đủ chỗ thì hiện nguyên câu; không đủ chỗ thì ẩn hẳn (tiêu đề nhóm luôn đủ chữ)
#  - rút gọn 4 ghi chú dài để vừa cột phải ở độ rộng mặc định
import sys, shutil
R = '/home/claude/gs/m13/'
APP, CSS = R + 'src/app.js', R + 'src/app.css'
rd = lambda p: open(p, encoding='utf-8').read()
wr = lambda p, s: open(p, 'w', encoding='utf-8').write(s)
t, c = rd(APP), rd(CSS)
if 'class="pgw"' in t:
    print('patch87 đã áp rồi'); sys.exit(0)
for p in (APP, CSS):
    shutil.copyfile(p, p + '.bak-r87')

def rep1(s, old, new, tag):
    n = s.count(old); assert n == 1, (tag, n); return s.replace(old, new)

# --- app.js: bọc nội dung tiêu đề trong .pgw (một dòng cố định; phần xuống dòng bị cắt = ghi chú không đủ chỗ) ---
t = rep1(t, "<summary><span class=\"pgt\">${g.t}</span>${has&&!open?'<i class=\"pgdot\" title=\"Có thiết lập trong nhóm này\" aria-label=\"có thiết lập\"></i>':''}<small>${g.n||''}</small></summary>",
            "<summary><span class=\"pgw\"><span class=\"pgt\">${g.t}</span>${has&&!open?'<i class=\"pgdot\" title=\"Có thiết lập trong nhóm này\" aria-label=\"có thiết lập\"></i>':''}<small>${g.n||''}</small></span></summary>", 'pgroup')
# --- ghi chú ngắn hơn ---
t = rep1(t, "n:'vai trò, màu, độ dày, kiểu nét'", "n:'vai trò, màu, độ dày'", 'n.sty')
t = rep1(t, "n:'vạch bằng nhau, mũi tên song song'", "n:'bằng nhau, song song'", 'n.mk')
t = rep1(t, "n:'theo thanh trượt, hộp kiểm'", "n:'theo tham số'", 'n.cond')
t = rep1(t, "n:'màu điểm, bắt lưới, làm tròn'", "n:'màu, bắt lưới, làm tròn'", 'n.pt')

# --- app.css ---
old = "details.pg>summary small{flex:1;min-width:0;margin-left:var(--s1);text-align:right;color:var(--mu);font:400 var(--t-1)/1.2 var(--f-ui);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
new = ("details.pg>summary .pgw{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;align-content:flex-start;column-gap:var(--s2);height:1.2em;overflow:hidden}\n"
       "details.pg>summary small{flex:1 1 auto;margin-left:var(--s1);text-align:right;color:var(--mu);font:400 var(--t-1)/1.2 var(--f-ui);white-space:nowrap}")
c = rep1(c, old, new, 'css small')
wr(APP, t); wr(CSS, c)
print('patch87 OK')
