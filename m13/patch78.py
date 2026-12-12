#!/usr/bin/env python3
# patch78: ghép "giao điểm tổng quát" của v9.6 (bản vá p13_xpt) vào bản chính.
#  - trục toạ độ (xAxis, yAxis) và cạnh đa giác là "đường thẳng" thật (id âm) → dùng được cho giao điểm, điểm trên trục, vuông góc…
#  - điểm giao XPt của hai đối tượng bất kỳ (hàm số, đường cong, đường ẩn, cônic, cung, đoạn, trục…) tìm bằng Levenberg–Marquardt,
#    bám theo khi kéo; di chuột gần giao điểm hiện gợi ý "Giao điểm của f và xAxis"; Intersect(f, xAxis [, k]); Point(xAxis)
#  - giao điểm ở gốc toạ độ tự đặt tên O (G.autoO, mặc định bật)
#  - màu điểm theo loại trên màn hình: tự do tím, phụ thuộc xám (G.ptdep, mặc định bật; không áp cho xuất ảnh / TikZ / xem trước,
#    giữ nguyên kiểu rỗng/đặc của bản chính, chỉ đổi màu viền/tô)
#  - lưu / hoàn tác G.ptdep, G.autoO đã nằm trong GKEYS (patch76)
import os, sys
R = '/home/claude/gs/m13/'
sys.path.insert(0, R + 'port9')
from tp import TP
import p13_xpt

APP = R + 'src/app.js'
txt = open(APP, encoding='utf-8').read()
if 'function xMake(' in txt:
    print('patch78 đã áp rồi, bỏ qua'); sys.exit(0)

def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)

BLK = p13_xpt.XPT_BLOCK
# bản chính chưa có cvRect (bộ nhớ đệm khung canvas của v9): dùng thẳng getBoundingClientRect
BLK = BLK.lstrip('\n')
BLK = '\n// khung canvas hiện tại\nfunction cvRect(){return cv.getBoundingClientRect()}\n' + BLK
# màu theo loại chỉ áp khi người dùng chưa tự chọn tô/viền của điểm
BLK = rep1(BLK, "if(ex||G.ptdep===0||o.s.c!==undefined||(o.s.role&&o.s.role!=='de'))return null;",
           "if(ex||G.ptdep===0||o.s.c!==undefined||o.s.pf!==undefined||o.s.pk!==undefined||(o.s.role&&o.s.role!=='de'))return null;", 'ptDS')
p13_xpt.XPT_BLOCK = BLK

OVR = {
    'PK: XPt': ("'BisF','ExCen','IVert'];", "'BisF','ExCen','IVert','XPt'];"),
    'hit: trục toạ độ khi dựng hình': (
        " for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.t=='Fam'&&vis(o)&&famNear(o,m,S,v.s,bx)<7)return o}",
        " if(tool!=='sel'&&tool!=='Hide'&&G.axes!==0)for(const id of[-1,-2]){const ao=axObj(id);if(dpx(ao,m)<7)return ao}// khi dựng hình, bấm trúng trục toạ độ là chọn trục\n"
        " for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.t=='Fam'&&vis(o)&&famNear(o,m,S,v.s,bx)<7)return o}"),
    # màu điểm theo loại: giữ kiểu rỗng/đặc và hình dạng của bản chính, chỉ thay màu
    'điểm: tím/xám theo loại': (
        "h+=ptSvg(shp,f(x),f(y),R,rc(ps.fill),ps.border?rc(ps.bc):'none',ps.border?1.6*LWS:0,ps.border?rc(ps.bc):rc(ps.fill));",
        "{const ds=ptDS(o,ex);h+=ds?ptSvg(shp,f(x),f(y),R,ps.fill=='base'?ds.f:rc(ps.fill),ds.s,1.6*LWS,ds.s):ptSvg(shp,f(x),f(y),R,rc(ps.fill),ps.border?rc(ps.bc):'none',ps.border?1.6*LWS:0,ps.border?rc(ps.bc):rc(ps.fill))}"),
    'viền sáng cho đối tượng giả khi rê/chọn': (
        "bx=box();let h='',tx='';",
        "bx=box();let h='',tx='';\n if(!ex)h+=pseudoHL([...hov,...pend],v,W,H);"),
}
SKIP = {'điểm giao tô đặc theo mặc định', 'snap: màu điểm', 'load: màu điểm'}

P = TP(txt, skip=SKIP, ovr=OVR)
p13_xpt.apply(P, None)
P.rep("'p.pdrop':{t:'Đường gióng',",
      "'p.pdep':{t:'Màu điểm theo loại',b:['Trên màn hình, điểm tự do (kéo được) có viền tím và điểm phụ thuộc (giao điểm, trung điểm, …) có viền xám, như GeoGebra.','Chỉ là màu hiển thị: ảnh xuất ra, xem trước TikZ và mã TikZ vẫn theo màu và kiểu điểm bạn đã chọn.']},\n"
      " 'p.pdrop':{t:'Đường gióng',", 'help: màu điểm theo loại')

for l in P.log: print('  •', l)
open(APP, 'w', encoding='utf-8').write(P.t)
print('patch78 ok:', len(P.log), 'bước, app.js', len(txt), '->', len(P.t))
