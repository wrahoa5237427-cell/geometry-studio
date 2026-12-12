#!/usr/bin/env python3
# patch73: tiện ích đi kèm sửa tại chỗ
#   - F2: sửa đối tượng đang chọn
#   - hai nút trên dòng đang chọn: Nhân đôi (tạo bản sao rồi mở ô sửa luôn) và Xoá
#   - ô Nhập: gõ lại tên đối tượng đã có (vd. h=Segment(A,C)) thì định nghĩa lại đối tượng đó như GeoGebra, thay vì báo "tên đã được dùng"
#   - phụ đề cột Danh sách: "bấm vào dòng để sửa"
import shutil
D='/home/claude/gs/m13/src/'
for f in ('app.js','app.css','index.html'): shutil.copyfile(D+f,D+f+'.bak-r73')
def rd(f): return open(D+f,encoding='utf-8').read()
def wr(f,t): open(D+f,'w',encoding='utf-8').write(t)
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
t=rd('app.js')

# 1. dòng đang chọn có hai nút (không hiện khi đang sửa)
t=rep1(t,"""h+=`<div class="ar${o.id==sel||MS.s.has(o.id)?' s':''}${o.v?'':' u'}${ed?' ed':''}" data-i="${o.id}">""",
         """h+=`<div class="ar${o.id==sel||MS.s.has(o.id)?' s':''}${o.v?'':' u'}${ed?' ed':''}${o.id==sel&&!ed?' x':''}" data-i="${o.id}">""",'row-class')
t=rep1(t,"""vHTML(o))}</div>`}</div></div>`}}""","""vHTML(o))}</div>`}</div>${o.id==sel&&!ed?axHTML(o):''}</div>`}}""",'row-tail')

# 2. bấm nút Nhân đôi / Xoá
t=rep1(t,"""if(e.target.closest('.aed,.aer'))return;
 if(e.target.dataset.e){""","""if(e.target.closest('.aed,.aer'))return;
 const ax=e.target.closest('[data-ax]');if(ax){if(ax.dataset.ax=='del'){if(!MS.s.has(o.id))msSet([o.id]);msDelete()}else edDup(o.id);return}
 if(e.target.dataset.e){""",'ax-click')

# 3. hàm nhân đôi, nút, phím F2
t=rep1(t,"""$('#list').addEventListener('keydown',e=>{const t=e.target;if(!t||t.id!='aed')return;""",
"""// Hai nút trên dòng đang chọn
function axHTML(o){return`<span class="ax"><button type="button" class="ib" data-ax="dup" title="Nhân đôi" aria-label="Nhân đôi ${esc(o.n)}">${icon('copy')}</button><button type="button" class="ib" data-ax="del" title="Xoá (Delete)" aria-label="Xoá ${esc(o.n)}">${icon('close')}</button></span>`}
// Nhân đôi: bản sao cùng định nghĩa, cùng kiểu dáng (trừ nhãn), tên mới; điểm tự do lệch đi một chút; rồi mở ô sửa của bản sao
function edDup(id){const o=byId(id);if(!o)return;const a=JSON.parse(JSON.stringify(o.a)),s=JSON.parse(JSON.stringify(o.s));
 if(o.t=='P'&&a.length>1){a[0]=+(a[0]+0.5).toFixed(6);a[1]=+(a[1]-0.5).toFixed(6)}
 delete s.lt;const c=mk(o.t,a,s);recompute();msSet([c.id]);commit();if(edInfo(c))edStart(c.id)}
// F2: sửa đối tượng đang chọn
addEventListener('keydown',e=>{if(e.key!='F2'||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;
 if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable]'))return;if(sel==null||!byId(sel))return;e.preventDefault();edStart(sel)});
$('#list').addEventListener('keydown',e=>{const t=e.target;if(!t||t.id!='aed')return;""",'core-add')

# 4. ô Nhập: gõ lại tên đã có thì định nghĩa lại đối tượng đó
t=rep1(t,"""catch(x){objs=objs.filter(o=>o.id<n0);nid=n0;recompute();$('#aout').innerHTML='<div class="err" role="alert">""",
"""catch(x){objs=objs.filter(o=>o.id<n0);nid=n0;recompute();
  if(/đã được dùng/.test(x.message)){const pm=EDNAME.exec(txt),ex=pm&&names()[pm[1]];if(ex&&edInfo(ex)){try{edApply(ex,txt);hist2.push(txt);hi2=hist2.length;i.value='';$('#aout').innerHTML='';commit();return}catch(y){x=y}}}
  $('#aout').innerHTML='<div class="err" role="alert">""",'ain-redef')
wr('app.js',t)

# 5. phụ đề
h=rd('index.html')
h=rep1(h,'<span class="sub">mọi đối tượng trên trang</span>','<span class="sub">bấm vào dòng để sửa</span>','sub')
wr('index.html',h)

# 6. CSS
c=rd('app.css')
anchor="@media (pointer:coarse){.aed{min-height:44px}}\n"
css=(".ar.x{grid-template-columns:18px minmax(0,1fr) auto}\n"
".ax{display:flex;gap:2px;align-self:start;margin:-6px -4px -6px 0}\n"
".ar .ax .ib{width:32px;min-height:32px}\n"
"@media (pointer:coarse){.ar .ax .ib{width:44px;min-height:44px}}\n")
c=rep1(c,anchor,anchor+css,'css')
wr('app.css',c)
print('patch73 ok')
