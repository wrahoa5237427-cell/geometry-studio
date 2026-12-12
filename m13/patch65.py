#!/usr/bin/env python3
# patch65: (1) kiểu chấm mới của bản thử vào bản chính: mọi điểm mặc định có viền, lõi trắng, lõi đổi màu được (s.pf);
#              bỏ ô "Kiểu chấm" của trang (G.pst chỉ còn để mở tệp cũ); nhãn menu "Màu lõi khác".
#          (2) sửa lỗi PerpLine 3D: biến cục bộ H che hàm H() ("H is not a function").
P='/home/claude/gs/m13/src/app.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)

# 1. ptStyle + chú thích
t=rep1(t,
"// s.pf = màu chấm · s.pk = viền (1 có, 0 không) · s.pc = màu viền · s.lc = màu nhãn · G.pst = kiểu chấm mặc định của cả trang ('hollow': rỗng, nền trắng, có viền).\n"
"// Chưa đặt gì thì giữ đúng cách cũ: điểm tự do đặc không viền, điểm dẫn xuất (giao điểm…) rỗng có viền; màu chung s.c (cũ) vẫn có tác dụng.\n",
"// s.pf = màu chấm · s.pk = viền (1 có, 0 không) · s.pc = màu viền · s.lc = màu nhãn · mọi điểm mặc định có viền, lõi trắng, lõi đổi màu được (s.pf).\n"
"// G.pst chỉ còn để mở tệp cũ ('solid': điểm tự do đặc; 'hollow': mọi điểm rỗng), giao diện không còn lựa chọn này.\n"
"// Chưa đặt gì: mọi điểm có viền, lõi trắng. Điểm đã đặt riêng (s.pf, s.pk, s.pc) giữ nguyên; màu chung s.c (cũ) vẫn có tác dụng.\n",'cmt')
t=rep1(t,
"function ptStyle(o){const s=o.s,hollow=G.pst=='hollow'||!(o.t=='P'||o.t=='On'),fill=s.pf||(hollow?'paper':'base');",
"function ptStyle(o){const s=o.s,free=o.t=='P'||o.t=='On',old=free&&s.c!=null&&!s.pf&&G.pst!='hollow',hollow=!old&&(G.pst!='solid'||!free),fill=s.pf||(hollow?'paper':'base');",'ptStyle')

# 2. bỏ ô "Kiểu chấm" khỏi bảng trang, phần đồng bộ trong refresh(), mục trợ giúp
t=rep1(t,
" +fld('Kiểu chấm','g.pst',`<select data-g=\"pst\"><option value=\"solid\"${G.pst=='hollow'?'':' selected'}>Đặc</option><option value=\"hollow\"${G.pst=='hollow'?' selected':''}>Rỗng (nền trắng, có viền)</option></select>`)\n",
"",'fld-pst')
t=rep1(t,
"const sp=document.querySelector('#set [data-g=pst]');if(sp)sp.value=G.pst=='hollow'?'hollow':'solid';","",'refresh-pst')
i=t.index(" 'g.pst':{t:'Kiểu chấm cho cả trang'"); j=t.index("\n",i)+1
t=t[:i]+t[j:]
t=rep1(t,"G[k]=k=='pst'?t.value:t.type=='checkbox'?+t.checked:+t.value;","G[k]=t.type=='checkbox'?+t.checked:+t.value;",'oninput-1')
t=rep1(t,"render();if(k=='pst')commit()}};","render()}};",'oninput-2')

# 3. menu chuột phải: điểm đổi tên nhãn màu thành "Màu lõi khác"
t=rep1(t,"align-items:center\">Màu khác <input type=\"color\" id=\"cmc\"","align-items:center\">'+(P?'Màu lõi khác':'Màu khác')+' <input type=\"color\" id=\"cmc\"",'menu-label')

# 4. PerpLine 3D: đổi biến cục bộ H thành Hf
t=rep1(t,
"const H=spFootLine(pt[0],pt[1],pt[2]);it.r=spDrop(H(),pt[0],H,[pt[1],pt[2]],spReach(H(),pt[1],pt[2],H));break}",
"const Hf=spFootLine(pt[0],pt[1],pt[2]);it.r=spDrop(H(),pt[0],Hf,[pt[1],pt[2]],spReach(H(),pt[1],pt[2],Hf));break}",'perpline')
open(P,'w',encoding='utf-8').write(t)
print('patch65 ok')
