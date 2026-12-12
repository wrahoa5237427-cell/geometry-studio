#!/usr/bin/env python3
# patch71: đồ thị hàm số xuất TikZ: những phần mới của bản thử vào bản chính
#   - cửa sổ tự căn theo đồ thị (nghiệm, cực trị gần gốc), không theo độ phóng của khung vẽ, khi chỉ có hàm số (và điểm, đường tròn, đa giác);
#     có bất phương trình, đường cong, tích phân, họ đường… thì giữ cách cũ (gộp thêm vùng nhìn)
#   - chữ O ở gốc chọn góc không bị đường cong đi qua
#   - nhãn trục theo π tự nới bước để hai nhãn liền nhau cách ≥ 1,15 cm
#   - trục y luôn có ít nhất một vạch chia
P='/home/claude/gs/m13/src/app.js'
H='/home/claude/gs/m13/port71_helpers.js'
t=open(P,encoding='utf-8').read()
import re
parts=re.split(r'^@@@([A-Z]+)@@@\n',open(H,encoding='utf-8').read(),flags=re.M)
CH={parts[i]:parts[i+1].rstrip('\n') for i in range(1,len(parts),2)}
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)

# bước nhãn π của trục xuất khác với piStep của khung vẽ (đã có): đổi tên để khỏi trùng
ax=CH['AX'].replace('const piStep=sc=>','const piStepSc=sc=>')
t=rep1(t,"// Cửa sổ nhìn để xuất\nfunction tzWindow(op){op=op||TZ;const w=op.win;let b;",
CH['SW']+"\n// Cửa sổ nhìn để xuất\nfunction tzWindow(op){op=op||TZ;const w=op.win;let b;",'sw')
t=rep1(t,
" else{b=cboxObjs();const hasFn=objs.some(o=>(o.t=='Fn'||o.t=='Ineq'||o.t=='Sys'||o.t=='Curve'||o.t=='IneqG'||o.t=='Impl')&&o.v&&o.s.sh!==0);\n"
"  if(hasFn){const v=box();b={x0:Math.min(b.x0,v.x0),x1:Math.max(b.x1,v.x1),y0:Math.min(b.y0,v.y0),y1:Math.max(b.y1,v.y1)}}\n",
" else{b=cboxObjs();const vis=o=>o.v&&o.s.sh!==0,un=(a,c)=>({x0:Math.min(a.x0,c.x0),x1:Math.max(a.x1,c.x1),y0:Math.min(a.y0,c.y0),y1:Math.max(a.y1,c.y1)}),\n"
"   fns=objs.filter(o=>o.t=='Fn'&&vis(o)),hasFn=objs.some(o=>(o.t=='Fn'||o.t=='Ineq'||o.t=='Sys'||o.t=='Curve'||o.t=='IneqG'||o.t=='Impl')&&vis(o)),\n"
"   special=objs.some(o=>['Ineq','Sys','IneqG','Impl','Curve','FCalc','Fam','Env','Locus','RegOp'].includes(o.t)&&vis(o));\n"
"  // chỉ có hàm số (cùng điểm, đường tròn, đa giác): khung tự căn theo đồ thị, không theo độ phóng của khung vẽ; có vùng, đường cong, tích phân… thì như cũ: gộp thêm vùng nhìn\n"
"  if(fns.length&&!special){const sw=smartWindow(fns,op.pi?[-2*Math.PI,2*Math.PI]:null),hasPts=objs.some(o=>o.t!='Fn'&&vis(o)&&(isP(o)||isC(o)||o.t=='Poly'));b=hasPts?un(b,sw):sw}\n"
"  else if(hasFn)b=un(b,box());\n",'window')
t=rep1(t,"const stepUp=m=>{const p=Math.pow(10,Math.floor(Math.log10(m))),r=m/p;return(r<=1+1e-9?1:r<=2?2:r<=5?5:10)*p};\nfunction tzAxes(",
"const stepUp=m=>{const p=Math.pow(10,Math.floor(Math.log10(m))),r=m/p;return(r<=1+1e-9?1:r<=2?2:r<=5?5:10)*p};\n"+ax+"\nfunction tzAxes(",'helpers')
t=rep1(t,"sx=op.pi?Math.PI/2:fit(b.sx||(op.xs>0?op.xs:niceStep(b.x1-b.x0)),.95*(sc||0)),sy=fit(b.sy||(op.ys>0?op.ys:niceStep(b.y1-b.y0)),.6*(sc||0)),",
"sx=op.pi?piStepSc(sc):fit(b.sx||(op.xs>0?op.xs:niceStep(b.x1-b.x0)),.95*(sc||0)),sy0=fit(b.sy||(op.ys>0?op.ys:niceStep(b.y1-b.y0)),.6*(sc||0)),sy=hasTick(b.y0,b.y1,sy0)?sy0:niceStep(b.y1-b.y0,4),",'steps')
t=rep1(t,"  oa={q1:'north east',q2:'north west',q3:'south west',q4:'south east'}[q.q]||'north east';",
"  oa=q.all?oCorner(sc):({q1:'north east',q2:'north west',q3:'south west',q4:'south east'}[q.q]||'north east');",'oa')
open(P,'w',encoding='utf-8').write(t)
print('patch71 ok')
