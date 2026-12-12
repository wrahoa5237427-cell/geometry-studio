#!/usr/bin/env python3
# patch67: Hình không gian: phần mới của bản thử vào bộ dựng của bản chính
#   - chấm 3D: viền màu vai trò, ruột trắng (cùng kiểu với hình phẳng); đỉnh có cờ nodot thì không vẽ chấm
#   - mẫu "Hệ trục Oxyz": ba trục có mũi tên, vạch chia, số, tên trục, tô mặt Oxy, màu trục như GeoGebra; khung nhìn riêng (Oz đứng, Ox xiên xuống trái)
#   - lệnh Plane(2x+y-z=3) (mặt phẳng theo phương trình, cắt bởi khung hộp) và Box(A) (hình hộp toạ độ của một điểm)
#   - tham số kiểu cờ (hộp đánh dấu) trong bảng tham số của mẫu; nl (nửa trục âm) cho phép bằng 0
#   - dữ liệu dùng chung nằm trong port67_helpers.js (các khối @@@TÊN@@@)
P='/home/claude/gs/m13/src/app.js'
H='/home/claude/gs/m13/port67_helpers.js'
t=open(P,encoding='utf-8').read()
h=open(H,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
# tách các khối của tệp dữ liệu
import re
parts=re.split(r'^@@@([A-Z]+)@@@\n',h,flags=re.M)
CH={'OXYZ':parts[0].rstrip('\n')}
for i in range(1,len(parts),2): CH[parts[i]]=parts[i+1].rstrip('\n')
for k in ('AXES','BOX','EQ','FRAME','AXTZ','AXSV','BOXCASE'): assert k in CH,k

# 1. khung nhìn riêng của hệ trục
t=rep1(t,"function spFrame(view){\n if(view.mode=='orb')","function spFrame(view,preset){\n if(preset=='oxyz')return spFrameXyz(view);\n if(view.mode=='orb')",'frame-head')
t=rep1(t,"const spProj=(F,p)=>[F.M[0][0]*p[0]+F.M[0][1]*p[1]+F.M[0][2]*p[2],F.M[1][0]*p[0]+F.M[1][1]*p[1]+F.M[1][2]*p[2]];\n",
"const spProj=(F,p)=>[F.M[0][0]*p[0]+F.M[0][1]*p[1]+F.M[0][2]*p[2],F.M[1][0]*p[0]+F.M[1][1]*p[1]+F.M[1][2]*p[2]];\n"+CH['FRAME']+"\n",'frame-xyz')
t=rep1(t,"F=spFrame(D.view),v=F.v,Q=p=>spProj(F,p),G={S,F,FP,pts:[],segs:[],fills:[],marks:[],items:D.items};","F=spFrame(D.view,D.preset),v=F.v,Q=p=>spProj(F,p),G={S,F,FP,pts:[],segs:[],fills:[],marks:[],items:D.items};",'frame-geom')

# 2. khung hộp, phương trình mặt phẳng; spDiam biết khung của hệ trục
t=rep1(t,
"// \"Cỡ\" của khối (đường chéo hộp bao các đỉnh): để kéo dài đường thẳng, vẽ mảnh mặt phẳng vừa đủ nhìn\nfunction spDiam(S){const P=S.order.map(n=>S.verts[n]);if(!P.length)return 1;",
CH['BOX']+"\n"+CH['EQ']+"\n"+
"// \"Cỡ\" của khối (đường chéo hộp bao các đỉnh): để kéo dài đường thẳng, vẽ mảnh mặt phẳng vừa đủ nhìn\nfunction spDiam(S){if(S.box)return v3.dist(S.box[0],S.box[1]);const P=S.order.map(n=>S.verts[n]);if(!P.length)return 1;",'diam')

# 3. mẫu Hệ trục Oxyz
t=rep1(t,"// Mẫu dựng sẵn: id → {n: tên, ps: [[khóa, nhãn, mặc định]…], build(q)}\nconst SP_PRESETS={",
CH['OXYZ']+"\n// Mẫu dựng sẵn: id → {n: tên, ps: [[khóa, nhãn, mặc định]…], build(q)}\nconst SP_PRESETS={",'oxyz-fn')
t=rep1(t," 'free':{n:'Khối tuỳ ý (nhập toạ độ đỉnh)',g:'tự do',ps:[],build:q=>spFree(q)}\n};",
" 'free':{n:'Khối tuỳ ý (nhập toạ độ đỉnh)',g:'tự do',ps:[],build:q=>spFree(q)},\n"
" 'oxyz':{n:'Hệ trục Oxyz',g:'toạ độ',ps:[['xr','Ox: ghi số đến',4],['yr','Oy: ghi số đến',4],['zr','Oz: ghi số đến',4],['nl','Nửa trục âm dài',1.5],['nums','Ghi số trên trục',1,'flag'],['pl','Tô mặt phẳng Oxy',1,'flag'],['gg','Màu trục như GeoGebra',1,'flag']],build:q=>spOxyz(q)}\n};",'oxyz-preset')

# 4. lệnh Box, Plane(phương trình)
t=rep1(t,"const SP_ALIAS={planeinter:'intersectpp'};",
"SP_CMDS.box={pts:[1,1],kind:'box',nm:'Box',h:'Hình hộp toạ độ: hình chiếu của điểm lên các trục và mặt phẳng toạ độ (nét đứt)'};\nconst SP_ALIAS={planeinter:'intersectpp'};",'cmd-box')
t=rep1(t," const cmd0=m[1].toLowerCase(),cmd=SP_ALIAS[cmd0]||cmd0,d=SP_CMDS[cmd];",
" if(m[1].toLowerCase()=='plane'&&m[2].includes('=')){if(name)throw new Error('Plane không cần đặt tên');return{kind:'plane',cmd:'planeq',name:null,pts:[],num:[],eq:spEq(m[2])}}// Plane(2x+y-z=3): mặt phẳng theo phương trình\n"
" const cmd0=m[1].toLowerCase(),cmd=SP_ALIAS[cmd0]||cmd0,d=SP_CMDS[cmd];",'parse-eq')
t=rep1(t,"case'onplane':{",
"case'planeq':{const e=c.eq,nn=[e.a,e.b,e.c],Ln=v3.len(nn);if(Ln<1e-12)throw new Error('Hệ số của x, y, z không được cùng bằng 0');const pl={n:v3.mul(nn,1/Ln),d:e.d/Ln},poly=spSection(spBoxSolid(spBoxOf(H())),pl);if(!poly)throw new Error('Mặt phẳng này nằm ngoài khung vẽ');it.r={poly,pl,eq:e};break}\n"
+CH['BOXCASE'].lstrip()+"\n"+
"case'onplane':{",'compute')
t=rep1(t,"case'line':return'đường thẳng';case'plane':return'mặt phẳng';",
"case'line':return'đường thẳng';case'plane':return c.cmd=='planeq'?'mặt phẳng '+spEqText(r.eq):'mặt phẳng';case'box':return'hình hộp toạ độ';",'rowval')
t=rep1(t,"const spDefRole=c=>c.kind=='line'||c.kind=='plane'?'them':","const spDefRole=c=>c.kind=='line'||c.kind=='plane'||c.kind=='box'?'them':",'defrole')

# 5. spGeom: đỉnh không vẽ chấm, lớp trục, khung bao
t=rep1(t,"vertex:1,lab:D.opt.vlab?1:0,hid:spHidden(FP,S.verts[n],v)});","vertex:1,lab:D.opt.vlab?1:0,hid:spHidden(FP,S.verts[n],v),nodot:S.nodot&&S.nodot.includes(n)?1:0});",'geom-nodot')
t=rep1(t," // khung bao\n let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;"," if(S.axes)spAxes(G,S.axes,Q);\n // khung bao\n let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;",'geom-axes')
t=rep1(t,"for(const k of G.cur)for(const rn of k.runs)for(const q of rn.pts)up(q)\n G.b=x0>x1?","for(const k of G.cur)for(const rn of k.runs)for(const q of rn.pts)up(q);if(G.axes)for(const l of G.axes.lines){up(l.a2);up(l.b2)}\n G.b=x0>x1?",'geom-bound')

# 6. đặt nhãn: số và tên trục, tránh trục, tìm xa hơn khi hết chỗ
t=rep1(t,"function spPlaceLabels(G,ctx){const u=ctx.u,","function spPlaceLabels(G,ctx){if(G.axes)spPlaceAxes(G,ctx);const u=ctx.u,",'place-head')
t=rep1(t," const cc=S(G.c2),ANG=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8];",
" if(G.axes){for(const r of G.axes.rects)c.placed.push(r);for(const l of G.axes.lines)c.lines.push([S(l.a2),S(l.b2)])}\n const cc=S(G.c2),ANG=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8];",'place-obst')
t=rep1(t,"  c.placed.push(best.r);p.lbl={x:best.cx/u,",
"  // cảnh có hệ trục: quanh gốc có 6 tia nên coi đè nét là hết chỗ, tìm xa hơn\n"
"  if(G.axes&&best.cost>=60)for(const k of ANG)for(const extra of[.2,.35,.5,.8]){const a=(isNaNb?Math.PI/4:base)+k*Math.PI/8,e=[Math.cos(a),Math.sin(a)],sup=hw*Math.abs(e[0])+hh*Math.abs(e[1]),d=dr+1.2*PTCM+sup+extra,cx=q[0]+e[0]*d,cy=q[1]+e[1]*d,r=lpR(cx,cy,hw,hh),cost=Math.abs(k)*1.6+extra*20+lpHit(c,r);if(cost<best.cost)best={cost,cx,cy,r}}\n"
"  c.placed.push(best.r);p.lbl={x:best.cx/u,",'place-far')

# 7. lớp trục (dùng chung TikZ và SVG) đặt trước phần xuất TikZ
t=rep1(t,"// ===== Xuất TikZ cho hình không gian =====\n",CH['AXES']+"\n// ===== Xuất TikZ cho hình không gian =====\n",'axes-layer')

# 8. TikZ: chấm rỗng, trục
t=rep1(t,"const co=[],fi=[],hid=[],vis=[],mk=[],pt=[],lb=[],sb=tzStyleBlock(op,K,F),show=SPD.opt.hidden;\n",
"const co=[],fi=[],hid=[],vis=[],mk=[],pt=[],lb=[],sb=tzStyleBlock(op,K,F),show=SPD.opt.hidden,ax=[];\n"+CH['AXTZ']+"\n",'tikz-ax')
t=rep1(t,"pt.push(`  ${BS}fill[color=${rc(role)}] ${P(p.q)} circle (${F(rad)}pt);`);","if(!p.nodot)pt.push(`  ${BS}draw[color=${rc(role)}, fill=white] ${P(p.q)} circle (${F(rad)}pt);`);",'tikz-pt')
t=rep1(t,"...co,...(fi.length?['  % thiết diện (tô nhạt)',...fi]:[]),...(hid.length?","...co,...(fi.length?['  % thiết diện (tô nhạt)',...fi]:[]),...ax,...(hid.length?",'tikz-out')

# 9. SVG: chấm rỗng, trục
t=rep1(t,"// o={s: px mỗi đơn vị, ox, oy: gốc, col(role): màu, lw: px, dash: 'a b', pr: bán kính chấm px, fs: cỡ chữ px, paper: màu nền cho viền chữ}",
"// o={s: px mỗi đơn vị, ox, oy: gốc, col(role): màu, lw: px, dash: 'a b', pr: bán kính chấm px, fs: cỡ chữ px, paper: màu nền (ruột chấm, viền chữ), pt: px mỗi pt (cỡ mũi tên trục), mono: trục một màu}",'svg-cmt')
t=rep1(t," for(const s of G.segs){const[h,v]=paths(s.pieces,s.role,1);hid+=h||'';vis+=v||''}",CH['AXSV']+"\n for(const s of G.segs){const[h,v]=paths(s.pieces,s.role,1);hid+=h||'';vis+=v||''}",'svg-ax')
t=rep1(t,
"const it=p.item?SPD.items.find(x=>x.id==p.item):null,role=it?it.role:'de';pts+=`<circle cx=\"${f(X(p.q[0]))}\" cy=\"${f(Y(p.q[1]))}\" r=\"${f(o.pr)}\" fill=\"${o.col(role)}\"${o.sel&&o.sel.includes(p.n)?' stroke=\"var(--accent)\" stroke-width=\"3\"':''}/>`+(o.pick?",
"const it=p.item?SPD.items.find(x=>x.id==p.item):null,role=it?it.role:'de',sl=o.sel&&o.sel.includes(p.n);if(!p.nodot||sl)pts+=`<circle cx=\"${f(X(p.q[0]))}\" cy=\"${f(Y(p.q[1]))}\" r=\"${f(o.pr)}\" fill=\"${p.nodot?'none':(o.paper||'#fff')}\" stroke=\"${sl?'var(--accent)':o.col(role)}\" stroke-width=\"${sl?3:f(o.lw*ROLES[role].w)}\"/>`;pts+=(o.pick?",'svg-pt')
t=rep1(t," return fills+hid+vis+mk+pts+lab}"," return fills+ax+hid+vis+mk+pts+lab}",'svg-ret')
t=rep1(t,"pr:rad*pt,fs:fpt*pt,paper:'#fff'})","pr:rad*pt,fs:fpt*pt,pt,mono:op.theme=='den',paper:'#fff'})",'preview')

# 10. bảng tham số: cờ, nửa trục âm có thể bằng 0
t=rep1(t,"   if(t=='bool'){h+=fld('Lăng trụ xiên','sp.obl',",
"   if(t=='flag'){h+=fld(l,'',`<input type=\"checkbox\" data-sq=\"${k}\"${q[k]?' checked':''} aria-label=\"${l}\">`);continue}\n"
"   if(t=='bool'){h+=fld('Lăng trụ xiên','sp.obl',",'flag')
t=rep1(t,"h+=fld(l,k=='h'?'sp.h':'',inp(k,q[k],k=='ox'||k=='oy'?null:.01))}","h+=fld(l,k=='h'?'sp.h':'',inp(k,q[k],k=='ox'||k=='oy'?null:k=='nl'?0:/^[xyz]r$/.test(k)?1:.01))}",'inp-min')
t=rep1(t,"if(t.value===''||!Number.isFinite(v)||(k!='ox'&&k!='oy'&&!(v>0)))return;","if(t.value===''||!Number.isFinite(v)||(k=='nl'?v<0:k!='ox'&&k!='oy'&&!(v>0)))return;",'sq-num')

# 11. chữ trên giao diện riêng cho hệ trục
t=rep1(t,"  return v.mode=='obl'?sl('alpha',10,80,1,'Góc trục sâu','sp.alpha',v.alpha)+sl('k',.2,1,.05,'Độ rút ngắn','sp.k',v.k):",
"  const ox=SPD.preset=='oxyz';return v.mode=='obl'?sl('alpha',10,80,1,ox?'Góc trục Ox':'Góc trục sâu','sp.alpha',v.alpha)+sl('k',.2,1,.05,ox?'Độ rút ngắn Ox':'Độ rút ngắn','sp.k',v.k):",'view-lbl')
t=rep1(t,"let h=!S.order.length?'':`<div class=\"ac\">Đỉnh của khối</div>","let h=!S.order.length?'':`<div class=\"ac\">${SPD.preset=='oxyz'?'Gốc toạ độ':'Đỉnh của khối'}</div>",'list-head')
t=rep1(t,"n=o.length,ex=n<2?['A=(0,0,0)','B=(4,0,0)','C=(2,3,0)','S=(1,1,4)','Pyramid(A,B,C,S)']:","n=o.length,ex=SPD.preset=='oxyz'?['A=(2,3,4)','Box(A)','Plane(2x+y-z=3)']:n<2?['A=(0,0,0)','B=(4,0,0)','C=(2,3,0)','S=(1,1,4)','Pyramid(A,B,C,S)']:",'chips')
t=rep1(t,"SPD.view.mode=='obl'?'Kéo chuột để đổi góc trục sâu và độ rút ngắn (kiểu SGK). Cuộn chuột để phóng to hoặc thu nhỏ.'",
"SPD.view.mode=='obl'?(SPD.preset=='oxyz'?'Kéo chuột để đổi góc và độ rút ngắn của trục Ox (kiểu SGK). ':'Kéo chuột để đổi góc trục sâu và độ rút ngắn (kiểu SGK). ')+'Cuộn chuột để phóng to hoặc thu nhỏ.'",'hint')
t=rep1(t,"q$('#sp-preset').value=SPD.preset;ws.querySelectorAll('.segctl button')",
"q$('#sp-preset').value=SPD.preset;q$('#sin').placeholder='Ví dụ: '+(SPD.preset=='blank'?'A=(0,0,0)   B=(0,0,4)   Cylinder(A,B,2)':SPD.preset=='oxyz'?'A=(1,2,3)   Box(A)   Plane(2x+y-z=3)':'M=Midpoint(S,A)');ws.querySelectorAll('.segctl button')",'placeholder')

# 12. công cụ bấm: OnPlane (hai ô u, v), Box
t=rep1(t,"['LineSphere','Giao của đường thẳng và mặt cầu: 2 điểm của đường, tâm; nhập bán kính',3,2,null,'Bán kính']]],",
"['LineSphere','Giao của đường thẳng và mặt cầu: 2 điểm của đường, tâm; nhập bán kính',3,2,null,'Bán kính'],['OnPlane','Điểm trên mặt phẳng: bấm 3 điểm A, B, C; nhập u rồi v (điểm = A + u·AB + v·AC)',3,0.5,null,'u',0.5,'v']]],",'tool-onplane')
t=rep1(t,"['Net','Khai triển: hình khai triển của khối vừa dựng, không cần bấm điểm',0]]],",
"['Box','Hình hộp toạ độ: bấm một điểm, vẽ nét đứt hình chiếu lên các trục và mặt phẳng toạ độ',1],['Net','Khai triển: hình khai triển của khối vừa dựng, không cần bấm điểm',0]]],",'tool-box')

# 13. trợ giúp
t=rep1(t,"HELP['sp.preset'].b.push('<b>Trống</b>: không có khối sẵn. Đặt điểm bằng công cụ \"Điểm tự do\" hoặc lệnh <code>A=(x,y,z)</code>, rồi dựng Hình chóp, Lăng trụ, mặt phẳng, thiết diện từ chính các điểm đó.');",
"HELP['sp.preset'].b.push('<b>Trống</b>: không có khối sẵn. Đặt điểm bằng công cụ \"Điểm tự do\" hoặc lệnh <code>A=(x,y,z)</code>, rồi dựng Hình chóp, Lăng trụ, mặt phẳng, thiết diện từ chính các điểm đó.');\n"
"HELP['sp.preset'].b.push('<b>Hệ trục Oxyz</b>: ba trục có mũi tên, vạch chia, số và tên trục; có thể tô mặt phẳng Oxy và tô màu trục như GeoGebra. Kéo chuột đổi góc và độ rút ngắn của trục Ox. Đặt điểm bằng <code>A=(2,3,4)</code>.');\n"
"HELP['sp.cmd'].b.push('<b>Toạ độ</b>: <code>Box(A)</code> hình hộp toạ độ của điểm A (hình chiếu lên các trục và mặt phẳng toạ độ, nét đứt), <code>Plane(2x+y-z=3)</code> mặt phẳng theo phương trình, <code>OnPlane(A,B,C,u,v)</code> điểm A + u·AB + v·AC, <code>Frustum(A,B,r1,r2)</code> hình nón cụt');",'help')

open(P,'w',encoding='utf-8').write(t)
print('patch67 ok')
