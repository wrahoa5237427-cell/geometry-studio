#!/usr/bin/env python3
# patch72: sửa tại chỗ trong cột "Danh sách" (kiểu GeoGebra)
#   - bấm vào dòng nào cũng sửa được định nghĩa (hàm số, điểm, đoạn, lệnh…), Enter áp dụng, Esc huỷ, Tab/↑/↓ sang dòng khác, hoàn tác được
#   - áp dụng = chạy lại bộ phân tích của ô Nhập rồi đặt kết quả vào chính đối tượng cũ (giữ mã số, màu, nét, nhãn, các đối tượng dựa vào nó)
#   - tự xếp lại thứ tự khi định nghĩa mới dựa vào đối tượng đứng sau; vòng lặp phụ thuộc thì báo lỗi và hoàn lại
#   - đổi tên đối tượng ngay trong dòng, tự sửa tên trong các biểu thức đang dùng nó (có kiểm tra)
#   - sửa lỗi: mục "Bất phương trình" bị khai báo hai lần trong CATS nên các dòng hiện trùng
#   - sửa lỗi: Rotate(A, 30°, O) lưu 29.999999999999996 do sai số nổi
import re,shutil
P='/home/claude/gs/m13/src/app.js'
C='/home/claude/gs/m13/src/app.css'
H='/home/claude/gs/m13/port72_helpers.js'
shutil.copyfile(P,P+'.bak-r72');shutil.copyfile(C,C+'.bak-r72')
t=open(P,encoding='utf-8').read()
parts=re.split(r'^@@@([A-Z]+)@@@\n',open(H,encoding='utf-8').read(),flags=re.M)
CH={parts[i]:parts[i+1].rstrip('\n') for i in range(1,len(parts),2)}
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)

# 1. lex: tách phần chuẩn hoá chuỗi thành lexNorm để dùng chung (không đổi hành vi)
i=t.index("function lex(src,N){src=String(src)");j=t.index(" const T=[],ks=Object.keys(N).sort((a,b)=>b.length-a.length);let i=0,bars=0;",i)
body=t[i+len("function lex(src,N){"):j]
assert body.startswith("src=String(src)") and body.count("\n")==4 and t.count("function lex(src,N){")==1,(body[:60],body.count("\n"))
t=t[:i]+"function lexNorm(src){"+body+" return src}\nfunction lex(src,N){src=lexNorm(src);\n"+t[j:]

# 2. Rotate: làm tròn góc (độ) sau khi đổi từ radian để Rotate(A, 30°, O) lưu đúng 30
t=rep1(t,"M('Rot',[pid,A[2].id,A[1].num*180/Math.PI])","M('Rot',[pid,A[2].id,+(A[1].num*180/Math.PI).toFixed(9)])",'rot1')
t=rep1(t,"M('Rot',[ids[0],ids[2],A[1].num*180/Math.PI])","M('Rot',[ids[0],ids[2],+(A[1].num*180/Math.PI).toFixed(9)])",'rot2')

# 2b. tên lệnh GeoGebra cho conic qua 5 điểm và đối xứng qua đường tròn (trước đây dòng hiện Con5(…), RefC(…) không phải lệnh)
t=rep1(t,"SL:'PointAtDistance'};","SL:'PointAtDistance',Con5:'Conic',RefC:'Reflect'};",'ggn')

# 3. danh sách: trạng thái ô sửa + alg() mới (không lặp nhóm, có ô sửa)
i=t.index("function alg(){if(slDrag)return;let h='';");e0="$('#list').innerHTML=h}\n";j=t.index(e0,i)+len(e0)
assert t.count("function alg(){")==1
t=t[:i]+CH['STATE']+"\n"+CH['ALG']+"\n"+t[j:]

# 4. bấm vào dòng: chọn + mở ô sửa
old="$('#list').onclick=e=>{const el=e.target.closest('[data-i]');if(!el)return;const o=byId(+el.dataset.i);if(e.target.dataset.e){o.s.sh=o.s.sh===0?1:0;commit()}else{if(e.ctrlKey||e.metaKey||e.shiftKey)msToggle(o.id);else sel=o.id;refresh()}};"
t=rep1(t,old,CH['CLICK'],'click')

# 5. thay trình xử lý nhấp đúp cũ (điền vào ô Nhập) bằng phần lõi sửa tại chỗ
i=t.index("$('#list').addEventListener('dblclick',");j=t.index("\n",i)+1
assert "aPrev()})" in t[i:j] and t.count("addEventListener('dblclick',")>=1
t=t[:i]+CH['CORE']+"\n"+t[j:]
open(P,'w',encoding='utf-8').write(t)

# 5b. runInput: trong lúc sửa, tên cũ của đối tượng vẫn là TÊN dù nó đọc được như tích của các đối tượng khác (vd. pl = p·l)
t=open(P,encoding='utf-8').read()
t=rep1(t,"try{if(!names()[L]&&lex(L,names()).length){nm=null;rhs=s}}catch(e){}","try{if(!names()[L]&&L!==RDN&&lex(L,names()).length){nm=null;rhs=s}}catch(e){}",'rdn')
open(P,'w',encoding='utf-8').write(t)

# 6. CSS
c=open(C,encoding='utf-8').read()
anchor=".av button[data-pl]{min-height:28px;padding:0 10px;vertical-align:middle}\n"
assert c.count(anchor)==1
css=("/* sửa tại chỗ: ô nhập định nghĩa ngay trong dòng */\n"
".ar.ed{cursor:default}\n"
".aed{display:block;width:100%;min-width:0;min-height:36px;padding:4px 8px;font:400 var(--t-2)/1.3 var(--f-mono)}\n"
".aer{margin-top:var(--s2);font-size:var(--t-1);line-height:1.4;color:var(--danger);overflow-wrap:anywhere}\n"
"@media (pointer:coarse){.aed{min-height:44px}}\n")
c=c.replace(anchor,anchor+css)
open(C,'w',encoding='utf-8').write(c)
print('patch72 ok')
