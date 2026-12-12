import sys, os
R = os.path.dirname(os.path.abspath(__file__))
path = f'{R}/src/rel.js'
s = open(path, encoding='utf8').read()
a = s.find(" const marks=(key,max,what)=>{")
b = s.find(" if(r.kind==='eq')marks('tk',3,'số vạch');")
if s.count(" const marks=(key,max,what)=>{") != 1 or s.count(" if(r.kind==='eq')marks('tk',3,'số vạch');") != 1 or not (0 < a < b):
    sys.exit('LỖI: không định vị được hàm marks')
new = """ const marks=(key,max,what)=>{ // gán cùng một loại dấu cho các đoạn của nhóm; số được chọn lúc ghi để các nhóm khác nhau không trùng nhau
  if(segs.length<2){r.note=key==='tk'?'Bán kính đường tròn chưa có dấu để ghi.':'Chỉ đoạn thẳng mới có dấu song song; đường thẳng thì không.';return}
  const have=[...new Set(segs.map(o=>+o.s[key]||0).filter(Boolean))];
  if(have.length>1){r.note='Các đoạn đã có '+what+' khác nhau ('+have.join(', ')+'). Đưa về cùng một loại trước khi ghi.';return}
  const pick=()=>{if(have[0])return have[0];const used=new Set(objs.filter(o=>o.t==='Seg').map(o=>+o.s[key]||0));for(let x=1;x<=max;x++)if(!used.has(x))return x;return 0};
  const todo=segs.filter(o=>!(+o.s[key])),none='Đã dùng hết '+max+' loại '+what+' trong hình. Bỏ dấu ở nhóm khác rồi ghi lại.';
  if(!pick()){r.note=none;return}
  r.note='Đánh dấu cùng '+what+' cho '+todo.map(o=>lname(o,OM)).join(', ')+'.';
  r.rec={apply:()=>{const n=pick();if(!n)return{ok:false,note:none};todo.forEach(o=>{o.s[key]=n});return{ok:true,n:todo.length}}}};
"""
s = s[:a] + new + s[b:]
old = "` ${unk} mục còn lại chỉ để biết, chưa có dấu để ghi.`"
if s.count(old) != 1: sys.exit('LỖI unk')
s = s.replace(old, "` ${unk} mục còn lại chưa có cách ghi, xem ghi chú ở từng dòng.`")
open(path, 'w', encoding='utf8').write(s)
print('OK')
