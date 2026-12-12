#!/usr/bin/env python3
# patch74: điểm nghiệm / cực trị / điểm uốn (FPt) hiện và sửa được dạng Root(f, từ, đến, thứ tự); dòng không sửa được bằng chữ có lời giải thích
import shutil
D='/home/claude/gs/m13/src/'
for f in ('app.js',): shutil.copyfile(D+f,D+f+'.bak-r74')
t=open(D+'app.js',encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
# 1. defn: tên lệnh thật thay cho "FPt(f)"
t=rep1(t,"if(o.t=='FPt'&&a[4]=='cross')return'Intersect('+nn(a[0])+', '+nn(a[5])+', '+(a[3]+1)+')';",
         "if(o.t=='FPt'&&a[4]=='cross')return'Intersect('+nn(a[0])+', '+nn(a[5])+', '+(a[3]+1)+')';if(o.t=='FPt')return(a[4]=='root'?'Root':a[4]=='infl'?'InflectionPoint':'Extremum')+'('+nn(a[0])+', '+a[1]+', '+a[2]+', '+(a[3]+1)+')';",'defn-fpt')
# 2. văn bản sửa
t=rep1(t,"""'+(a[3]+1)+')');return null;
  case'ExCen'""","""'+(a[3]+1)+')');return T(n+' = '+(a[4]=='root'?'Root':a[4]=='infl'?'InflectionPoint':'Extremum')+'('+nn(a[0])+', '+F(a[1])+', '+F(a[2])+', '+(a[3]+1)+')','fpt');
  case'ExCen'""",'info-fpt')
# 3. áp dụng
t=rep1(t," if(inf.k=='gen'){edGen(o,text,px);return edDone()}\n"," if(inf.k=='gen'){edGen(o,text,px);return edDone()}\n if(inf.k=='fpt'){edFpt(o,text,px);return edDone()}\n",'apply-fpt')
t=rep1(t,"// Áp dụng văn bản đã sửa cho một đối tượng;","""// Điểm trên đồ thị hàm số: Root(f, từ, đến, thứ tự) | Extremum(…) | InflectionPoint(…): điểm thứ k trong khoảng; đổi tên lệnh là đổi loại điểm
function edFpt(o,text,px){const m=/^\\s*(?:([\\p{L}][\\p{L}\\p{N}]*)\\s*=\\s*)?(Root|Extremum|InflectionPoint)\\s*\\(([\\s\\S]*)\\)\\s*$/u.exec(text);
 if(!m)throw new Error('Viết dạng Root(f, từ, đến, thứ tự), Extremum(…) hoặc InflectionPoint(…)');
 const args=splitTop(m[3]);if(args.length<3||args.length>4)throw new Error(m[2]+'(hàm số, từ, đến, thứ tự)');
 const f=names()[args[0].trim()];if(!f||f.t!='Fn')throw new Error('“'+args[0].trim()+'” không phải là hàm số');
 const lo=val1(args[1]),hi=val1(args[2]),k=args.length>3?Math.round(val1(args[3])):1;
 if(!Number.isFinite(lo)||!Number.isFinite(hi))throw new Error('“từ” và “đến” phải là số');if(!(hi>lo))throw new Error('Cần từ < đến');if(!(k>=1))throw new Error('Thứ tự điểm tính từ 1');
 o.t='FPt';o.a=[f.id,lo,hi,k-1,{Root:'root',Extremum:'ext',InflectionPoint:'infl'}[m[2]]];if(px&&px!==o.n)edRename(o,px)}
// Áp dụng văn bản đã sửa cho một đối tượng;""",'core-fpt')
# 4. dòng không sửa được bằng chữ: giải thích khi bấm lần hai / F2
t=rep1(t,"if(!multi&&!e.target.closest('input,button,label,select,textarea')&&(!COARSE.matches||was))edStart(o.id)}};",
         "if(!multi&&!e.target.closest('input,button,label,select,textarea')){if(edInfo(o)){if(!COARSE.matches||was)edStart(o.id)}else if(was)edNo(o)}}};",'click-no')
t=rep1(t,"if(sel==null||!byId(sel))return;e.preventDefault();edStart(sel)});","if(sel==null||!byId(sel))return;e.preventDefault();if(!edStart(sel))edNo(byId(sel))});",'f2-no')
t=rep1(t,"// Hai nút trên dòng đang chọn\n","// Dòng do một lệnh tạo ra (tiệm cận, miền tô…) không có văn bản để sửa: nói rõ lý do\nfunction edNo(o){toast('“'+o.n+'” do một lệnh tạo ra nên chưa sửa được bằng chữ. Hãy sửa các đối tượng mà nó dựa vào.')}\n// Hai nút trên dòng đang chọn\n",'edno')
open(D+'app.js','w',encoding='utf-8').write(t)
print('patch74 ok')
