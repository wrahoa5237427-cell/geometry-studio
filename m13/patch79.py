#!/usr/bin/env python3
# patch79: hoàn thiện giao điểm tổng quát (XPt) và đỉnh miền nghiệm (IVert) trong danh sách "Mọi đối tượng trên trang":
#  - dòng định nghĩa ghi thứ tự giao điểm khi có nhiều giao điểm cùng cặp: Intersect(f, xAxis, 2)
#  - sửa trực tiếp được dòng giao điểm: đổi hàm / trục / thứ tự, đổi tên (như GeoGebra); lỗi thì hoàn lại như các dòng khác
#  - đỉnh miền nghiệm là đối tượng chỉ đọc (đổi theo bất phương trình), nhấn vào dòng chỉ chọn, không mở ô sửa
import sys
R = '/home/claude/gs/m13/'
APP = R + 'src/app.js'
t = open(APP, encoding='utf-8').read()
if 'function edXPt(' in t:
    print('patch79 đã áp rồi'); sys.exit(0)

def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)

# 1. dòng định nghĩa trong danh sách: có thứ tự khi cần phân biệt
t = rep1(t, "if(o.t=='XPt')return NB+'Intersect('+nn(a[0])+', '+nn(a[1])+')';",
            "if(o.t=='XPt')return NB+'Intersect('+nn(a[0])+', '+nn(a[1])+(xIdxShow(o)?', '+(a[2]+1):'')+')';", 'defn XPt')
t = rep1(t, "function pseudoHL(ids,v,W,H){",
 "// ghi thứ tự giao điểm khi cần phân biệt: không phải điểm đầu, hoặc đã có điểm khác cùng cặp đối tượng\n"
 "function xIdxShow(o){return o.a[2]>0||objs.some(p=>p!==o&&p.t==='XPt'&&p.a[0]===o.a[0]&&p.a[1]===o.a[1])}\n"
 "function pseudoHL(ids,v,W,H){", 'xIdxShow')

# 2. ô sửa: giao điểm sửa được, đỉnh miền nghiệm chỉ đọc
t = rep1(t, "  case'ALine':case'RegOp':return null;",
            "  case'ALine':case'RegOp':case'IVert':return null;\n"
            "  case'XPt':return T(n+' = Intersect('+nn(a[0])+', '+nn(a[1])+', '+(a[2]+1)+')','xpt');", 'edInfo XPt/IVert')
t = rep1(t, " if(inf.k=='fpt'){edFpt(o,text,px);return edDone()}",
            " if(inf.k=='fpt'){edFpt(o,text,px);return edDone()}\n if(inf.k=='xpt'){edXPt(o,text,px);return edDone()}", 'edApply0 xpt')
t = rep1(t, "// Áp dụng văn bản đã sửa cho một đối tượng; trả về đối tượng, hoặc ném Error (khi đó mọi thay đổi đã được hoàn lại)",
 "// Giao điểm tổng quát: Intersect(A, B [, thứ tự]): đổi đối tượng hay thứ tự là đổi giao điểm được bám theo\n"
 "function edXPt(o,text,px){const m=/^\\s*(?:([\\p{L}][\\p{L}\\p{N}]*)\\s*=\\s*)?Intersect\\s*\\(([\\s\\S]*)\\)\\s*$/u.exec(text);\n"
 " if(!m)throw new Error('Viết dạng Intersect(A, B) hoặc Intersect(A, B, thứ tự)');\n"
 " const args=splitTop(m[2]);if(args.length<2||args.length>3)throw new Error('Intersect(đối tượng 1, đối tượng 2, thứ tự)');\n"
 " const A=argObj(args[0]),B=argObj(args[1]);\n"
 " if(!A||!B||A.num!==undefined||B.num!==undefined||A===o||B===o||!pathKind(A)||!pathKind(B))throw new Error('Intersect cần hai đối tượng là đường: hàm số, đường cong, đường thẳng, đường tròn, trục toạ độ…');\n"
 " const k=args.length>2?Math.round(val1(args[2])):1;if(!(k>=1))throw new Error('Thứ tự giao điểm tính từ 1');\n"
 " if((isL(A)||isC(A))&&(isL(B)||isC(B))){if(k>2||!A.v||!B.v||!inter(A.v,B.v,k-1))throw new Error('Không có giao điểm thứ '+k);o.t='Inter';o.a=[A.id,B.id,k-1];if(px&&px!==o.n)edRename(o,px);return}// đường thẳng / đường tròn: giao điểm chính xác như lệnh Intersect thường\n"
 " const all=xAll(A,B);if(k>all.length)throw new Error(all.length?'Trong khung nhìn hiện tại chỉ có '+all.length+' giao điểm':'Không có giao điểm trong khung nhìn hiện tại (hãy thu nhỏ để thấy rộng hơn)');\n"
 " const q=all[k-1];o.t='XPt';o.a=[A.id,B.id,k-1,q[0],q[1]];o.v=null;/* bỏ vị trí cũ: bộ bám theo xuất phát từ giao điểm mới chọn */if(px&&px!==o.n)edRename(o,px)}\n"
 "// Áp dụng văn bản đã sửa cho một đối tượng; trả về đối tượng, hoặc ném Error (khi đó mọi thay đổi đã được hoàn lại)", 'edXPt')

# 3. rê chuột vào giao điểm đã có: báo "đã có" thay vì mời tạo lại (nhấp cũng không tạo trùng)
t = rep1(t, "function xMake(A,B,k,q){if((isL(A)||isL(B)||isC(A)||isC(B))&&(isL(A)||isC(A))&&(isL(B)||isC(B))){if(objs.some(o=>o.t==='Inter'&&o.a[0]===A.id&&o.a[1]===B.id&&o.a[2]===k))return null;return mk('Inter',[A.id,B.id,k])}\n"
            " const all=xAll(A,B);let kk=0,bd=1e18;all.forEach((p,i)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd){bd=d;kk=i}});\n"
            " if(objs.some(o=>o.t==='XPt'&&o.a[0]===A.id&&o.a[1]===B.id&&o.v&&Math.hypot(o.v[0]-q[0],o.v[1]-q[1])<1e-6*(1+Math.hypot(q[0],q[1]))))return null;\n"
            " return mk('XPt',[A.id,B.id,kk,q[0],q[1]])}",
 "// đã có điểm giao đúng chỗ này chưa (cùng cặp đối tượng, cùng vị trí)\n"
 "function xExists(A,B,k,q){if((isL(A)||isC(A))&&(isL(B)||isC(B)))return objs.some(o=>o.t==='Inter'&&o.a[0]===A.id&&o.a[1]===B.id&&o.a[2]===k);\n"
 " return objs.some(o=>o.t==='XPt'&&o.a[0]===A.id&&o.a[1]===B.id&&o.v&&Math.hypot(o.v[0]-q[0],o.v[1]-q[1])<1e-6*(1+Math.hypot(q[0],q[1])))}\n"
 "function xMake(A,B,k,q){if((isL(A)||isL(B)||isC(A)||isC(B))&&(isL(A)||isC(A))&&(isL(B)||isC(B))){if(xExists(A,B,k,q))return null;return mk('Inter',[A.id,B.id,k])}\n"
 " const all=xAll(A,B);let kk=0,bd=1e18;all.forEach((p,i)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd){bd=d;kk=i}});\n"
 " if(xExists(A,B,kk,q))return null;\n"
 " return mk('XPt',[A.id,B.id,kk,q[0],q[1]])}", 'xExists')
t = rep1(t, " if(x){pv=x.q;mw=x.q;hov=[x.a.id,x.b.id];hint('Giao điểm của '+x.a.n+' và '+x.b.n+': nhấp để tạo.')}",
            " if(x){pv=x.q;mw=x.q;hov=[x.a.id,x.b.id];hint(xExists(x.a,x.b,x.k,x.q)?'Giao điểm này đã có.':'Giao điểm của '+x.a.n+' và '+x.b.n+': nhấp để tạo.')}", 'hover: đã có')

open(APP, 'w', encoding='utf-8').write(t)
print('patch79 ok')
