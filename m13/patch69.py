#!/usr/bin/env python3
# patch69: Hình không gian, bảng tham số bên phải: gõ số ở một ô rồi bấm sang ô khác thì ô mới không được chọn
#   (sự kiện change dựng lại cả bảng nên chuột bấm vào ô cũ đã bị thay). Sửa: ô số đã được nhận thì không dựng lại;
#   ô khác (chọn đáy, hộp đánh dấu) dựng lại rồi trả tiêu điểm về đúng ô đó để dùng bàn phím liên tục.
P='/home/claude/gs/m13/src/app.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
t=rep1(t,"q$('#sright').addEventListener('change',e=>{const t=e.target;if(t.dataset.sp=='preset')changePreset(t.value);else if(t.dataset.sq){refresh('all')}});",
"q$('#sright').addEventListener('change',e=>{const t=e.target;if(t.dataset.sp=='preset')changePreset(t.value);else if(t.dataset.sq){\n"
"  if(t.type=='number'&&+t.value===+SPD.q[t.dataset.sq])return;// số đã nhận ở sự kiện input: không dựng lại bảng, giữ chuột/bàn phím đang ở ô nào thì ở đó\n"
"  const k=t.dataset.sq;refresh('all');const n=q$('#sp-params [data-sq=\"'+k+'\"]');if(n&&t.type!='number')n.focus()}});",'change')
open(P,'w',encoding='utf-8').write(t)
print('patch69 ok')
