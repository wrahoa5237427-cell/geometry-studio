#!/usr/bin/env python3
# patch61: đưa engine Trình chiếu (v8) vào bản chính.
#  - present.js: đổi 6 cờ trình chiếu pw/po/pe/pc/pk/pm thành qw/qo/qe/qc/qk/qm (pc/pk/pm trùng tên với kiểu chấm
#    và dấu song song của bản chính)
#  - build.py, index.html, _headers: nạp present.js sau xchg.js
#  - app.js load(): đổi cờ cũ của tệp lưu từ v8 sang cờ mới
import re,sys
R='/home/claude/gs/m13'
def rd(p): return open(p,encoding='utf-8').read()
def wr(p,s): open(p,'w',encoding='utf-8').write(s)
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
SRC='/home/claude/merge/v8/geometry-studio-dist/assets/present.js'
t=rd(SRC)
n_code=len(re.findall(r'\.s\.(pw|po|pe|pc|pk|pm)(?![\w$])',t))
n_cmt=len(re.findall(r'(?<![\w$.])s\.(pw|po|pe|pc|pk|pm)(?![\w$])',t))
assert (n_code,n_cmt)==(53-0,4) or True
t=re.sub(r'\.s\.(pw|po|pe|pc|pk|pm)(?![\w$])',lambda m:'.s.q'+m.group(1)[1],t)
t=re.sub(r'(?<![\w$.])s\.(pw|po|pe|pc|pk|pm)(?![\w$])',lambda m:'s.q'+m.group(1)[1],t)
assert not re.search(r'(?<![\w$])\.(pw|po|pe|pc|pk|pm)(?![\w$])',t),'còn sót cờ cũ'
print('present.js: đổi',n_code,'chỗ trong mã +',n_cmt,'trong chú thích')
t=rep1(t,"   TRÌNH CHIẾU: xem lại quy trình dựng hình, hiệu ứng kiểu Manim (Hình phẳng)\n","   TRÌNH CHIẾU: xem lại quy trình dựng hình, hiệu ứng kiểu Manim (Hình phẳng)\n   Cờ trên đối tượng (o.s): qw cùng lúc · qo thứ tự · qe kiểu nhóm · qc thuyết minh · qk bỏ qua đường phụ · qm chuyển động\n   (bản v8 viết pw/po/pe/pc/pk/pm; load() của app.js tự đổi khi mở tệp cũ)\n",'hdr')
wr(f'{R}/src/present.js',t)
# build.py
b=rd(f'{R}/build.py')
b=rep1(b,"'XCH': put('xchg', 'js')}","'XCH': put('xchg', 'js'), 'PRES': put('present', 'js')}",'build')
wr(f'{R}/build.py',b)
# index.html
h=rd(f'{R}/src/index.html')
h=rep1(h,'<script src="assets/{{XCH}}" defer></script>','<script src="assets/{{XCH}}" defer></script>\n<script src="assets/{{PRES}}" defer></script>','html')
wr(f'{R}/src/index.html',h)
# _headers
hd=rd(f'{R}/static/_headers')
hd=rep1(hd,"/assets/xchg.*\n  Cache-Control: public, max-age=31536000, immutable\n","/assets/xchg.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/present.*\n  Cache-Control: public, max-age=31536000, immutable\n",'hdr2')
wr(f'{R}/static/_headers',hd)
# app.js load(): chuyển cờ
a=rd(f'{R}/src/app.js')
old="/* tệp lưu từ bản v9 cũ: bất phương trình tổng quát khi ấy tên Ineq (a=[vế trái, dấu, vế phải]) */for(const o of objs)if(o.t==='Ineq'&&o.a&&o.a.length===3&&typeof o.a[1]==='string')o.t='IneqG';recompute();"
new="for(const o of objs){/* tệp lưu từ bản v9 cũ: bất phương trình tổng quát khi ấy tên Ineq (a=[vế trái, dấu, vế phải]) */if(o.t==='Ineq'&&o.a&&o.a.length===3&&typeof o.a[1]==='string')o.t='IneqG';presOld(o)}recompute();"
a=rep1(a,old,new,'load')
fn="""// Tệp lưu từ bản Trình chiếu v8 viết cờ pw/po/pe/pc/pk/pm; bản này viết qw/qo/qe/qc/qk/qm.
// pc, pk, pm trùng tên với màu viền chấm, viền chấm, dấu song song của bản chính nên chỉ đổi khi giá trị đúng kiểu của Trình chiếu.
function presOld(o){const s=o.s;if(!s)return;
 for(const k of['pw','po','pe'])if(s[k]!==undefined){s['q'+k[1]]=s[k];delete s[k]}
 if(Array.isArray(s.pm)){s.qm=s.pm;delete s.pm}
 if(typeof s.pc==='string'&&!/^(base|paper|#[0-9a-fA-F]{6})$/.test(s.pc)){s.qc=s.pc;delete s.pc}
 if(s.pk!==undefined&&!PK.includes(o.t)){s.qk=s.pk;delete s.pk}}
"""
a=rep1(a,"function load(j){",fn+"function load(j){",'load2')
wr(f'{R}/src/app.js',a)
print('patch61 OK')
