/* Trao đổi với phần mềm khác (#50).
   1) Xuất tkz-euclide: hình phẳng hiện tại → mã dựng hình bằng điểm + lệnh \tkz…, kèm danh sách mục không có lệnh tương ứng.
   2) Nhập .ggb (GeoGebra): đọc zip → geogebra.xml → dựng lại bằng đối tượng của ứng dụng, kèm danh sách mục bỏ qua.
   Chạy sau app.js nên dùng được các tên chung: objs, nid, byId, mk, commit, cbox, tzUnit, tzK, TZ, ROLES, roleOf, themeOf, ptStyle,
   ldir, condOk, isP/isL/isC, inter, clip, pn, TN, G, GS_CUR và các hàm vectơ sub/add/mul/dot/crs/len/nrm/unit. */
(function(){
'use strict';
const R=String.raw,q=s=>document.querySelector(s);
const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dist=(p,r)=>len(sub(p,r));

/* ====================================================================== */
/* 1. XUẤT tkz-euclide                                                     */
/* ====================================================================== */
// Đơn vị: tkz-euclide tính theo cm của TikZ (x=1cm, y=1cm), nên mọi toạ độ nhân với đơn vị của hình (cm trên mỗi đơn vị thế giới).
// Quy ước đã đối chiếu bằng pdfLaTeX + tkz-euclide 5.06c (gen/m13_tkz.js biên dịch và so toạ độ từng điểm):
//   \tkzDefLine[perpendicular]: q = P + quay90(L2−L1) · [parallel]: q = P + (L2−L1) · [mediator]: M ± (√3/2)·quay90(B−A)
//   [bisector](A,B,C): q = B + |BA|·(u+w)/2 · \tkzInterLC[near]: điểm thứ nhất là điểm gần đầu đường thẳng hơn
//   \tkzInterCC(O1,A)(O2,B): điểm thứ nhất nằm bên trái hướng O1→O2.
const TKZ_FILL=.12; // độ mờ nền đa giác khi chưa chọn, cùng giá trị với bộ xuất TikZ
function tkzExport(opIn){
 const op=Object.assign({},TZ,opIn||{}),bw=cbox(op),u=tzUnit(op,bw),K=tzK(op,bw,u),
  b={x0:bw.cx0??bw.x0,x1:bw.cx1??bw.x1,y0:bw.cy0??bw.y0,y1:bw.cy1??bw.y1},th=themeOf(op);
 const F=n=>String(Math.round(n*1e5)/1e5+0),cm=x=>F(x*u),C2=p=>cm(p[0])+'/'+cm(p[1]);
 const vis=o=>!!o.v&&o.s.sh!==0&&condOk(o);
 const rep=[],note=(o,kind,why)=>rep.push({id:o.id,n:o.n,t:TN[o.t]||o.t,kind,why});
 // ---- tên điểm trong tkz: chỉ chữ và số; đặt trước cho mọi đối tượng để tên phụ không đè lên tên của người dùng
 const used=new Set(),nameOf=new Map(),uniq=base=>{let n=base;while(used.has(n))n+='x';used.add(n);return n};
 for(const o of objs)nameOf.set(o.id,uniq(/^[A-Za-z][A-Za-z0-9]*$/.test(o.n)?o.n:'P'+o.id));
 const tname=o=>nameOf.get(o.id),aux=(k,o)=>uniq('gs'+k+o.id);
 // ---- màu
 const colors={},hex=c=>c.slice(1).toUpperCase(),RC={ink:['gsInk',th.ink],mu:['gsMu',th.mu],pen:['gsPen',th.pen]};
 const cc=h=>{colors['gs'+h]=h;return'gs'+h},rcol=o=>{const x=RC[ROLES[roleOf(o)].col];colors[x[0]]=x[1];return x[0]};
 const C=o=>o.s.c?cc(hex(o.s.c)):rcol(o),CF=o=>{const c=o.s.fc||o.s.c;return c?cc(hex(c)):rcol(o)};
 const pcol=(t,o)=>t=='base'?C(o):t=='paper'?'white':cc(hex(t));
 const stroke=(o,more)=>{const r=roleOf(o),w=(o.s.w!==undefined?o.s.w:1.8*ROLES[r].w)*.25*op.lw*K,d=o.s.d!==undefined?!!o.s.d:!!ROLES[r].dash;
  return['color='+C(o),'line width='+F(w)+'pt',d?'dash pattern=on 2.5pt off 2pt':'',...(more||[])].filter(Boolean).join(', ')};
 const te=s=>[...s].map(c=>'{}$&#_%'.includes(c)?'\\'+c:(c=='\\'||c=='~'||c=='^')?'':c).join(''),
  lbt=o=>o.s.lt?te(o.s.lt):'$'+o.n.replace(/^([A-Za-z])([0-9]+)$/,'$1_{$2}')+'$';
 // ---- bộ đệm dòng
 const out=[],pend=[],flush=()=>{if(pend.length){out.push(R`  \tkzDefPoints{${pend.join(', ')}}`);pend.length=0}},emit=s=>{flush();out.push('  '+s)};
 const fixedAt=(name,p)=>pend.push(C2(p)+'/'+name);
 const done=new Set(),reps=new Map(),creps=new Map();
 const WHY={fix:'Loại này không có lệnh dựng tương ứng trong tkz-euclide: xuất theo toạ độ hiện tại, không đi theo khi sửa điểm gốc.',
  slide:'Điểm trượt trên đường: tkz-euclide không có điểm trượt, xuất theo toạ độ hiện tại.',
  dep:'Phụ thuộc vào đối tượng không dựng được bằng lệnh tkz: xuất theo toạ độ hiện tại.',
  amb:'Hai giao điểm gần cách đều đầu đường thẳng, tkz có thể đảo thứ tự: xuất theo toạ độ hiện tại.',
  skip:'Chưa có lệnh tkz-euclide tương ứng nên không xuất.'};
 const P=id=>{const o=byId(id);if(!o||!isP(o)||!o.v)return null;def(o);return tname(o)};
 // ---- giao điểm
 const kindOf=o=>o&&o.v&&(isC(o)?'C':isL(o)&&o.t!='Ineq'?'L':null);
 function interCmd(o,n){
  const a=byId(o.a[0]),c=byId(o.a[1]),ka=kindOf(a),kb=kindOf(c);if(!ka||!kb)return null;
  if(ka=='L'&&kb=='L'){const r1=lineRep(a),r2=lineRep(c);return r1&&r2?R`\tkzInterLL(${r1.n[0]},${r1.n[1]})(${r2.n[0]},${r2.n[1]})\tkzGetPoint{${n}}`:null}
  if(ka=='C'&&kb=='C'){const r1=circRep(a),r2=circRep(c);if(!r1||!r2)return null;
   const e=sub(c.v.c,a.v.c),s=crs(e,sub(o.v,a.v.c));if(Math.abs(s)<1e-6*len(e)*(a.v.r+c.v.r))return'amb';
   return R`\tkzInterCC(${r1.c},${r1.p})(${r2.c},${r2.p})${s>0?R`\tkzGetFirstPoint`:R`\tkzGetSecondPoint`}{${n}}`}
  const l=ka=='L'?a:c,k=ka=='L'?c:a,rl=lineRep(l),rc=circRep(k);if(!rl||!rc)return null;
  const lv={p:l.v.p,d:l.v.d,lo:-Infinity,hi:Infinity},p1=inter(lv,k.v,0),p2=inter(lv,k.v,1);if(!p1||!p2)return null; // nghiệm tính trên cả đường thẳng, vì tkz không giới hạn theo đoạn/tia
  const mine=dist(o.v,p1)<=dist(o.v,p2)?p1:p2,other=mine===p1?p2:p1,dm=dist(rl.w[0],mine),dx=dist(rl.w[0],other);
  if(Math.abs(dm-dx)<.02/u)return'amb';  // 0,2 mm: dưới ngưỡng này thứ tự của tkz có thể đảo
  return R`\tkzInterLC[near](${rl.n[0]},${rl.n[1]})(${rc.c},${rc.p})${dm<dx?R`\tkzGetFirstPoint`:R`\tkzGetSecondPoint`}{${n}}`}
 // ---- định nghĩa một điểm
 function def(o){
  if(done.has(o.id))return;done.add(o.id);
  const n=tname(o),A=o.a,t=o.t;
  if(t=='P'){pend.push(C2(o.v)+'/'+n);return}
  const pts=k=>{const r=[];for(let i=0;i<k;i++){const x=P(A[i]);if(!x)return null;r.push(x)}return r};
  let s=null,why=WHY.fix;
  switch(t){
   case'Mid':{const a=pts(2);if(a)s=R`\tkzDefMidPoint(${a[0]},${a[1]})\tkzGetPoint{${n}}`;break}
   case'Foot':{const p=P(A[0]),l=byId(A[1]),r=l&&l.v&&isL(l)&&l.t!='Ineq'&&lineRep(l);if(p&&r)s=R`\tkzDefPointBy[projection=onto ${r.n[0]}--${r.n[1]}](${p})\tkzGetPoint{${n}}`;break}
   case'Foot3':{const a=pts(3);if(a)s=R`\tkzDefPointBy[projection=onto ${a[1]}--${a[2]}](${a[0]})\tkzGetPoint{${n}}`;break}
   case'Orth':case'Cen':case'Cir':case'Inc':{const a=pts(3);if(a)s=R`\tkzDefTriangleCenter[${{Orth:'ortho',Cen:'centroid',Cir:'circum',Inc:'in'}[t]}](${a[0]},${a[1]},${a[2]})\tkzGetPoint{${n}}`;break}
   case'RefL':{const p=P(A[0]),l=byId(A[1]),r=l&&l.v&&isL(l)&&l.t!='Ineq'&&lineRep(l);if(p&&r)s=R`\tkzDefPointBy[reflection=over ${r.n[0]}--${r.n[1]}](${p})\tkzGetPoint{${n}}`;break}
   case'RefP':{const a=pts(2);if(a)s=R`\tkzDefPointBy[symmetry=center ${a[1]}](${a[0]})\tkzGetPoint{${n}}`;break}
   case'Rot':{const a=pts(2),d=pn(A[2]);if(a&&isFinite(d))s=R`\tkzDefPointBy[rotation=center ${a[1]} angle ${F(d)}](${a[0]})\tkzGetPoint{${n}}`;break}
   case'Dil':{const a=pts(2),k=pn(A[2]);if(a&&isFinite(k))s=R`\tkzDefPointBy[homothety=center ${a[1]} ratio ${F(k)}](${a[0]})\tkzGetPoint{${n}}`;break}
   case'Tr':{const a=pts(3);if(a)s=R`\tkzDefPointBy[translation=from ${a[1]} to ${a[2]}](${a[0]})\tkzGetPoint{${n}}`;break}
   case'SL':{const a=P(A[0]),L=pn(A[1]),d=pn(A[2]);if(a&&isFinite(L)&&isFinite(d))s=R`\coordinate (${n}) at ($(${a})+(${F(d)}:${F(L*u)})$);`;break}
   case'Ctr':{const c=byId(A[0]),r=c&&c.v&&isC(c)&&circRep(c);if(r)s=R`\coordinate (${n}) at (${r.c});`;break}
   case'Inter':{const r=interCmd(o,n);if(r=='amb')why=WHY.amb;else if(r)s=r;else why=WHY.dep;break}
   case'On':why=WHY.slide;break;
  }
  if(s){emit(s);return}
  fixedAt(n,o.v);note(o,'coord',why)}
 // ---- đường thẳng: hai điểm xác định đường (tên trong tkz) và toạ độ thật của chúng (để tính độ dài nét vẽ)
 function lineRep(o){
  if(reps.has(o.id))return reps.get(o.id);
  const A=o.a,t=o.t,pw=i=>{const x=byId(A[i]);return x&&x.v};let r=null;
  if(t=='Line'||t=='Seg'||t=='Ray'||t=='Vec'){const a=P(A[0]),c=P(A[1]);if(a&&c)r={n:[a,c],w:[pw(0),pw(1)]}}
  else if(t=='Perp'||t=='Par'){const p=P(A[0]),l=byId(A[1]),lr=l&&l.v&&isL(l)&&l.t!='Ineq'&&lineRep(l);
   if(p&&lr){const q2=aux('q',o),d=sub(lr.w[1],lr.w[0]);emit(R`\tkzDefLine[${t=='Perp'?'perpendicular':'parallel'}=through ${p}](${lr.n[0]},${lr.n[1]})\tkzGetPoint{${q2}}`);
    r={n:[p,q2],w:[pw(0),add(pw(0),t=='Perp'?nrm(d):d)]}}}
  else if(t=='PBis'){const a=P(A[0]),c=P(A[1]);
   if(a&&c){const m1=aux('m',o),m2=aux('n',o),M=mul(add(pw(0),pw(1)),.5),h=mul(nrm(sub(pw(1),pw(0))),Math.sqrt(3)/2);
    emit(R`\tkzDefLine[mediator](${a},${c})\tkzGetPoints{${m1}}{${m2}}`);r={n:[m1,m2],w:[add(M,h),sub(M,h)]}}}
  else if(t=='ABis'){const a=P(A[0]),bb=P(A[1]),c=P(A[2]);
   if(a&&bb&&c){const B=pw(1),u1=unit(sub(pw(0),B)),w1=unit(sub(pw(2),B));
    if(u1&&w1&&len(add(u1,w1))>1e-6){const q2=aux('q',o);emit(R`\tkzDefLine[bisector](${a},${bb},${c})\tkzGetPoint{${q2}}`);
     r={n:[bb,q2],w:[B,add(B,mul(add(u1,w1),len(sub(pw(0),B))/2))]}}}}
  if(!r){ // dựng bằng hai điểm cố định trên đường
   const v=o.v,a=aux('a',o),c=aux('b',o),p1=add(v.p,mul(v.d,isFinite(v.lo)?v.lo:0)),p2=add(v.p,mul(v.d,isFinite(v.hi)?v.hi:(isFinite(v.lo)?v.lo:0)+1));
   fixedAt(a,p1);fixedAt(c,p2);note(o,'coord',t=='Perp'||t=='Par'||t=='PBis'||t=='ABis'?WHY.dep:WHY.fix);r={n:[a,c],w:[p1,p2]}}
  reps.set(o.id,r);return r}
 // ---- đường tròn: tâm c và một điểm p nằm trên đường tròn (tkz vẽ đường tròn qua hai điểm này)
 function circRep(o){
  if(creps.has(o.id))return creps.get(o.id);
  const A=o.a,t=o.t;let r=null;
  if(t=='Circ'){const c=P(A[0]),p=P(A[1]);if(c&&p)r={c,p}}
  else if(t=='Circ3'||t=='InCirc'||t=='Nine'){const a=P(A[0]),bb=P(A[1]),c=P(A[2]);
   if(a&&bb&&c){const i=aux('o',o);
    if(t=='Circ3'){emit(R`\tkzDefCircle[circum](${a},${bb},${c})\tkzGetPoint{${i}}`);r={c:i,p:a}}
    else{const q2=aux('t',o);emit(R`\tkzDefCircle[${t=='Nine'?'euler':'in'}](${a},${bb},${c})\tkzGetPoints{${i}}{${q2}}`);r={c:i,p:q2}}}}
  else if(t=='CircR'){const c=P(A[0]),rad=pn(A[1]);if(c&&rad>0){const q2=aux('r',o);emit(R`\coordinate (${q2}) at ($(${c})+(0:${F(rad*u)})$);`);r={c,p:q2}}}
  else if(t=='CircC'){const a=P(A[0]),bb=P(A[1]),c=P(A[2]);if(a&&bb&&c){const q2=aux('r',o);emit(R`\tkzDefPointBy[translation=from ${a} to ${bb}](${c})\tkzGetPoint{${q2}}`);r={c,p:q2}}}
  if(!r){const c=aux('c',o),p=aux('r',o);fixedAt(c,o.v.c);fixedAt(p,add(o.v.c,[o.v.r,0]));note(o,'coord',WHY.fix);r={c,p}}
  creps.set(o.id,r);return r}
 // ---- vẽ
 const L={poly:[],line:[],ang:[]},lines=[],pgroups=new Map(),labs=[],cmts=[];
 const NOLINE=new Set(['Ineq']),LINEFIX=new Set(['Polar','TanF','TanFx','CTan','Ext','Rad']);
 const tkLine=(o,r)=>{const tk=+o.s.tk;if(tk>=1&&tk<=3)L.line.push(R`\tkzMarkSegment[mark=${'|'.repeat(tk)}, color=${C(o)}](${r.n[0]},${r.n[1]})`);
  if(+o.s.pm)note(o,'attr','Dấu song song trên đoạn chưa xuất.')};
 const fr=b;
 for(const o of objs){
  if(!vis(o))continue;
  const t=o.t;
  if(isP(o)){
   def(o);const ps=ptStyle(o),fill=pcol(ps.fill,o),bc=ps.border?pcol(ps.bc,o):fill,sz=F(2*(o.s.sz??3.8)*.34*op.pt*K),key=`${bc}|${fill}|${sz}`;
   if(!pgroups.has(key))pgroups.set(key,{bc,fill,sz,n:[]});pgroups.get(key).n.push(tname(o));
   if(lab(o)){const ang=((ldir(o)%360)+360)%360,pos=['right','above right','above','above left','left','below left','below','below right'][Math.round(ang/45)%8],lc=pcol(ps.lc,o);
    labs.push(R`\tkzLabelPoint[${pos}, font=\small, inner sep=1.5pt, text=${lc}](${tname(o)}){${lbt(o)}}`)}
   continue}
  if(isL(o)&&!NOLINE.has(t)){
   const fix=LINEFIX.has(t),r=lineRep(o);if(!r)continue;const v=o.v;
   const fin=a=>isFinite(a);
   if(t=='Seg'||t=='Vec'||(fix&&fin(v.lo)&&fin(v.hi))){
    const arrow=t=='Vec'?'-{Stealth}':'';
    L.line.push(R`\tkzDrawSegment[${stroke(o,arrow?[arrow]:[])}](${r.n[0]},${r.n[1]})`);if(t=='Seg')tkLine(o,r)}
   else{ // đường thẳng hoặc tia: kéo dài đủ phủ khung hình, phần thừa bị \clip cắt
    const d=sub(r.w[1],r.w[0]),cl=clip(r.w[0],d,-Infinity,Infinity,fr);if(!cl)continue;
    const fwd=Math.max(0,cl[1]-1)+.02,back=(t=='Ray'||(fix&&fin(v.lo)))?0:Math.max(0,-cl[0])+.02;
    L.line.push(R`\tkzDrawLine[${stroke(o)}, add=${F(back)} and ${F(fwd)}](${r.n[0]},${r.n[1]})`)}
   if(o.s.ls&&!isP(o))note(o,'attr','Nhãn của đường/đoạn chưa xuất.');
   continue}
  if(isC(o)){
   const r=circRep(o);if(!r)continue;
   L.line.push(R`\tkzDrawCircle[${stroke(o,o.s.fo?[`fill=${CF(o)}`,`fill opacity=${F(o.s.fo)}`]:[])}](${r.c},${r.p})`);
   if(o.s.ls)note(o,'attr','Nhãn của đường tròn chưa xuất.');continue}
  if(t=='Poly'){
   const nm=o.a.map(P);if(nm.some(x=>!x)){note(o,'skip',WHY.dep);continue}
   L.poly.push(R`\tkzDrawPolygon[${stroke(o,[`fill=${CF(o)}`,`fill opacity=${F(o.s.fo??TKZ_FILL)}`])}](${nm.join(',')})`);continue}
  if(t=='Ang'){
   const a=P(o.a[0]),vx=P(o.a[1]),c=P(o.a[2]);if(!(a&&vx&&c)){note(o,'skip',WHY.dep);continue}
   const V=o.v,B=byId(o.a[1]).v,d0=Math.atan2(byId(o.a[0]).v[1]-B[1],byId(o.a[0]).v[0]-B[0]),dd=Math.abs(Math.atan2(Math.sin(V.a1-d0),Math.cos(V.a1-d0))),
    first=dd<1e-6?a:c,second=dd<1e-6?c:a,dg=V.th*180/Math.PI,right=Math.abs(dg-90)<1e-9,ar=Math.min(3,Math.max(1,+o.s.ar||1));
   if(right)L.ang.push(R`\tkzMarkRightAngle[size=.3, ${stroke(o)}](${first},${vx},${second})`);
   else L.ang.push(R`\tkzMarkAngle[size=.6, arc=${'l'.repeat(ar)}, ${stroke(o)}](${first},${vx},${second})`);
   if(lab(o)&&!(right&&!o.s.lt))L.ang.push(R`\tkzLabelAngle[pos=.95, text=${C(o)}](${first},${vx},${second}){${o.s.lt?te(o.s.lt):R`$${dg.toFixed(G.dec)}^\circ$`}}`);
   continue}
  note(o,'skip',WHY.skip);cmts.push(`% Chưa xuất: ${TN[t]||t} ${o.n}`)}
 flush();
 // ---- ghép
 const fx=[b.x0*u,b.x1*u,b.y0*u,b.y1*u].map(F),pl=[];
 for(const g of pgroups.values())pl.push(R`  \tkzDrawPoints[color=${g.bc}, fill=${g.fill}, size=${g.sz}](${g.n.join(',')})`);
 const body=[R`\begin{tikzpicture}`,
  ...Object.entries(colors).sort().map(([k,h])=>R`  \definecolor{${k}}{HTML}{${h}}`),
  ...out,
  R`  \begin{scope}`,R`    \clip (${fx[0]},${fx[2]}) rectangle (${fx[1]},${fx[3]});`,...[...L.poly,...L.line,...L.ang].map(s=>'    '+s),R`  \end{scope}`,
  ...pl,...labs.map(s=>'  '+s),...cmts.map(s=>'  '+s),
  R`\end{tikzpicture}`].join('\n');
 const hasVec=objs.some(o=>o.t=='Vec'&&vis(o)),uni=objs.some(o=>vis(o)&&o.s.lt&&/[^\x00-\x7f]/.test(o.s.lt)),eng=op.engine||'pdflatex';
 const head=['% Geometry Studio — mã tkz-euclide (đã thử với tkz-euclide 5.06c, pdfLaTeX)',
  R`% Cần trong phần mào đầu: \usepackage{tkz-euclide}`+(hasVec?R` và \usetikzlibrary{arrows.meta}`:''),
  '% Toạ độ tính bằng cm; điểm tự do khai báo bằng \\tkzDefPoints, các điểm còn lại dựng từ chúng.',
  '% Khung hình cắt bằng \\clip của TikZ, không dùng \\tkzInit: lệnh đó dời gốc toạ độ khi xmin hoặc ymin dương (gặp ở 5.06c).'].join('\n');
 const code=head+'\n'+body+'\n';
 const full=[R`\documentclass[border=4pt]{standalone}`,R`\usepackage{tkz-euclide}`,hasVec?R`\usetikzlibrary{arrows.meta}`:'',
  uni?(eng=='pdflatex'?R`\usepackage[utf8]{inputenc}`+'\n'+R`\usepackage[T5]{fontenc}`:R`\usepackage{fontspec}`):'',R`\begin{document}`,body,R`\end{document}`,''].filter(x=>x!=='').join('\n');
 const extra=[];
 if(op.mf)extra.push('Chế độ nhiều khung chưa áp dụng cho tkz-euclide: mã chỉ gồm khung đang hiển thị.');
 if(op.axes)extra.push('Trục toạ độ và lưới chưa xuất sang tkz-euclide.');
 const total=objs.filter(vis).length;
 return{code,full,body,report:rep,extra,total,frame:fx,u,names:[...nameOf]}}

/* ---------- hộp thoại xuất tkz ---------- */
let tkd=null,tkRes=null;
function tkMsg(t){const m=q('#tkxmsg');if(m)m.textContent=t||''}
function repHTML(r){
 const g=new Map();for(const x of r.report){const k=x.kind+'|'+x.why;if(!g.has(k))g.set(k,{kind:x.kind,why:x.why,names:[]});g.get(k).names.push(x.n)}
 const T={coord:'Xuất theo toạ độ cố định',skip:'Không xuất',attr:'Một phần chưa xuất'};
 const rows=[...g.values()].map(x=>`<li class="macrow"><div class="macin"><b>${T[x.kind]}: ${esc2(x.names.join(', '))}</b><span class="macs">${esc2(x.why)}</span></div></li>`).join('')
  +r.extra.map(s=>`<li class="macrow"><div class="macin"><span class="macs">${esc2(s)}</span></div></li>`).join('');
 const n=r.report.length;
 return`<p class="macnote">${r.total?`Đã xuất ${r.total} đối tượng đang hiển thị.`:'Chưa có đối tượng nào đang hiển thị để xuất.'} ${n?`Có ${n} mục không thành lệnh dựng tkz-euclide, liệt kê dưới đây:`:'Mọi đối tượng đều thành lệnh dựng tkz-euclide.'}</p>${rows?`<ul class="maclist" id="tkxlist">${rows}</ul>`:''}`}
function ensureTk(){
 if(tkd)return tkd;
 tkd=document.createElement('dialog');tkd.id='tkx';tkd.setAttribute('aria-labelledby','tkxt');
 tkd.innerHTML='<div class="mach"><h2 id="tkxt">Xuất tkz-euclide</h2><button type="button" class="ghost" data-act="close">Đóng</button></div><div class="macb"><p class="macnote">Điểm tự do được khai báo bằng toạ độ, các điểm còn lại dựng từ chúng bằng lệnh của gói tkz-euclide (trung điểm, giao điểm, chân vuông góc…), nên đổi một điểm gốc thì cả hình đi theo. Sao chép chỉ lấy phần tikzpicture để dán vào bài; tệp .tex tải về đã có sẵn mào đầu để biên dịch ngay.</p><textarea id="tkxcode" class="mono" spellcheck="false" readonly aria-label="Mã tkz-euclide"></textarea><div id="tkxrep"></div></div><div class="macf"><div id="tkxmsg" role="status" aria-live="polite"></div><div class="macact"><button type="button" data-act="dl">Tải tệp .tex</button><button type="button" class="primary" data-act="copy">Sao chép mã</button></div></div>';
 document.body.appendChild(tkd);
 tkd.addEventListener('keydown',e=>e.stopPropagation());
 tkd.addEventListener('click',e=>{const bt=e.target.closest('[data-act]');if(!bt)return;const a=bt.dataset.act;
  if(a=='close')tkd.close();
  else if(a=='copy'){const ta=q('#tkxcode');ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(x){}
   if(!ok&&navigator.clipboard)navigator.clipboard.writeText(ta.value).then(()=>tkMsg('Đã sao chép.'),()=>tkMsg('Trình duyệt không cho sao chép tự động: bôi đen và nhấn Ctrl+C.'));else tkMsg(ok?'Đã sao chép.':'Trình duyệt không cho sao chép tự động: bôi đen và nhấn Ctrl+C.')}
  else if(a=='dl'&&tkRes){const x=document.createElement('a');x.href=URL.createObjectURL(new Blob([tkRes.full],{type:'text/x-tex'}));x.download='hinh-tkz.tex';x.click();setTimeout(()=>URL.revokeObjectURL(x.href),2000);tkMsg('Đã tạo tệp hinh-tkz.tex.')}});
 return tkd}
function openTkz(){
 if(typeof GS_CUR!=='undefined'&&GS_CUR!=='plane'){toast('Xuất tkz-euclide chỉ dùng cho hình phẳng.');return null}
 const d=ensureTk();tkRes=tkzExport();q('#tkxcode').value=tkRes.code;q('#tkxrep').innerHTML=repHTML(tkRes);tkMsg('');
 if(!d.open)d.showModal();return tkRes}

/* ====================================================================== */
/* 2. NHẬP .ggb (GeoGebra)                                                 */
/* ====================================================================== */
const MAXZ=40*1024*1024; // giới hạn dung lượng sau khi giải nén
const GG_DEFAULT=new Set(['77,77,255','21,101,192','153,51,0','0,100,0']); // màu mặc định của GeoGebra: không chép sang để hình theo bộ màu của ứng dụng
const KIND_VI={numeric:'đại lượng số',angle:'đại lượng góc',function:'hàm số',text:'văn bản',boolean:'hộp kiểm',image:'hình ảnh',list:'danh sách',conic:'đường conic',vector:'vectơ',point:'điểm',segment:'đoạn thẳng',line:'đường thẳng',ray:'tia',polygon:'đa giác',locus:'quỹ tích',button:'nút bấm',textfield:'ô nhập',curvecartesian:'đường cong tham số',implicitpoly:'đường cong ẩn',point3d:'điểm 3D',surfacecartesian:'mặt 3D'};
async function inflate(data){
 if(typeof DecompressionStream==='undefined')throw new Error('Trình duyệt này không có bộ giải nén tích hợp. Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới.');
 const rd=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let n=0;
 for(;;){const r=await rd.read();if(r.done)break;n+=r.value.length;if(n>MAXZ){try{rd.cancel()}catch(e){}throw new Error('Nội dung giải nén quá lớn (trên 40 MB).')}parts.push(r.value)}
 const o=new Uint8Array(n);let p=0;for(const c of parts){o.set(c,p);p+=c.length}return o}
// Đọc geogebra.xml trong tệp zip: tìm thư mục trung tâm ở cuối tệp (kích thước thật nằm ở đó, kể cả khi tiêu đề cục bộ để trống).
async function zipXml(buf){
 const u8=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
 for(let i=u8.length-22;i>=Math.max(0,u8.length-22-65535);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
 if(e<0)throw new Error('Không đọc được cấu trúc zip của tệp.');
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true),found=null;
 for(let i=0;i<n;i++){
  if(p+46>u8.length||dv.getUint32(p,true)!==0x02014b50)throw new Error('Thư mục của tệp zip bị hỏng.');
  const meth=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),usz=dv.getUint32(p+24,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true),
   name=new TextDecoder('utf-8').decode(u8.subarray(p+46,p+46+nl));
  if(/(^|\/)geogebra\.xml$/i.test(name)){found={meth,csz,usz,lo};break}
  p+=46+nl+xl+cl}
 if(!found)throw new Error('Trong tệp zip không có geogebra.xml, nên không phải tệp GeoGebra hai chiều.');
 if(found.usz>MAXZ)throw new Error('geogebra.xml quá lớn (trên 40 MB).');
 const l=found.lo;if(dv.getUint32(l,true)!==0x04034b50)throw new Error('Tiêu đề cục bộ của geogebra.xml bị hỏng.');
 const s=l+30+dv.getUint16(l+26,true)+dv.getUint16(l+28,true),raw=u8.subarray(s,s+found.csz);
 const bytes=found.meth===0?raw:found.meth===8?await inflate(raw):null;
 if(!bytes)throw new Error('Kiểu nén của geogebra.xml (mã '+found.meth+') chưa được hỗ trợ.');
 return new TextDecoder('utf-8').decode(bytes)}
async function ggbText(file){
 const buf=await file.arrayBuffer(),b=new Uint8Array(buf,0,Math.min(4,buf.byteLength));
 if(b[0]===0x50&&b[1]===0x4b)return zipXml(buf);          // "PK": zip
 if(buf.byteLength>MAXZ)throw new Error('Tệp quá lớn (trên 40 MB).');
 return new TextDecoder('utf-8').decode(buf)}              // tệp XML trần
function ggbDoc(text){
 const d=new DOMParser().parseFromString(text,'application/xml');
 if(d.getElementsByTagName('parsererror').length)throw new Error('geogebra.xml không phải XML hợp lệ.');
 return d}

// Dựng hình từ XML vào một vùng nháp (objs/nid được tạm thay rồi trả lại), trả về {objs,nid,skipped,conv,warn,…}.
function ggbBuild(doc){
 const root=doc.documentElement;
 if(!root||root.tagName!=='geogebra')throw new Error('Không phải tệp GeoGebra (không có thẻ geogebra).');
 const cons=[...root.children].find(c=>c.tagName==='construction');
 if(!cons)throw new Error('Tệp GeoGebra này không có phần dựng hình.');
 const ch=(e,t)=>e?[...e.children].find(c=>c.tagName===t)||null:null,at=(e,k,d)=>e&&e.getAttribute(k)!=null?e.getAttribute(k):d;
 const kids=[...cons.children],els=new Map();
 for(const e of kids)if(e.tagName==='element')els.set(e.getAttribute('label'),e);
 const GRK={α:'alpha',β:'beta',γ:'gamma',δ:'delta',ε:'epsilon',θ:'theta',λ:'lambda',μ:'mu',φ:'phi',ψ:'psi',ω:'omega'};
 const norm=l=>{l=String(l).replace(/[_{}]/g,'').replace(/[α-ωΑ-Ω]/g,c=>GRK[c.toLowerCase()]||c);const m=/^([A-Za-z])('+)$/.exec(l);return m?m[1]+m[2].length:l}; // A_1 → A1, A_{12} → A12, C' → C1, α → alpha
 const reserved=new Set([...els.keys()].map(norm));
 const xy=e=>{const c=ch(e,'coords');if(!c)return null;const x=+at(c,'x',NaN),y=+at(c,'y',NaN),z=+at(c,'z',1);return isFinite(x+y+z)&&Math.abs(z)>1e-12?[x/z,y/z]:null};
 const keep={objs,nid,sel},res={skipped:[],conv:[],warn:[]};
 objs=[];nid=1;
 try{
  const map=new Map(),fail=new Map(),sides=new Map();
  const setName=(o,label)=>{const n=norm(label);
   if(/^[A-Za-z][A-Za-z0-9]*$/.test(n)&&!objs.some(x=>x!==o&&x.n===n)){o.n=n;return}
   if(reserved.has(o.n))o.n=qName()};
  const qName=()=>{let k=1;while(reserved.has('Q'+k)||objs.some(x=>x.n==='Q'+k))k++;return'Q'+k};
  const hid=o=>{o.n=qName();return o}; // điểm phụ ẩn: tên Q# để không chiếm nhãn mà tệp sẽ dùng sau đó
  const make=(t,a,s)=>{const o=mk(t,a,s);if(!o.v){objs.pop();nid=o.id;throw new Error('suy biến nên không xác định được')}return o};
  const getObj=s=>{s=String(s).trim();
   if(map.has(s))return map.get(s);
   if(sides.has(s)){const v=sides.get(s),o=make('Seg',[v[0],v[1]],{sh:0});map.set(s,o);setName(o,s);return o} // cạnh đa giác: chỉ dựng (ẩn) khi có lệnh dùng đến
   if(fail.has(s))throw new Error('phụ thuộc “'+s+'” ('+fail.get(s)+')');
   const m=/^\(\s*([-+0-9.eE]+)\s*,\s*([-+0-9.eE]+)\s*\)$/.exec(s);
   if(m)return hid(make('P',[+m[1],+m[2]],{sh:0}));                   // điểm viết thẳng trong lệnh: dựng điểm ẩn
   throw new Error('đối số “'+s+'” chưa hỗ trợ')};
  const pt=s=>{const o=getObj(s);if(!isP(o))throw new Error('“'+s+'” không phải điểm');return o};
  const ln=s=>{const o=getObj(s);if(!isL(o)||o.t==='Ineq')throw new Error('“'+s+'” không phải đường thẳng, đoạn hay tia');return o};
  const nv=s=>{s=String(s).trim();const e=els.get(s);
   if(e&&/^(numeric|angle)$/.test(e.getAttribute('type'))){const v=+at(ch(e,'value'),'val',NaN);if(isFinite(v))return v}
   const v=pn(s.replace(/π/g,'pi').replace(/°/g,'*pi/180'));if(!isFinite(v))throw new Error('giá trị “'+s+'” chưa hỗ trợ');return v};
  const deg=s=>{s=String(s).trim();const d=/°\s*$/.test(s)?pn(s.replace(/°\s*$/,'').replace(/π/g,'pi')):nv(s)*180/Math.PI;return isFinite(d)?+d.toFixed(9):d}; // có dấu ° là độ; không có là radian; làm tròn 1e-9 để 1.0471975511965976 rad → 60
  const need=(a,n)=>{if(a.length!==n)throw new Error('lệnh có '+a.length+' đối số, ứng dụng cần '+n)};
  const isNum=s=>{const e=els.get(s);return e?/^(numeric|angle)$/.test(e.getAttribute('type')):/^[-+]?[0-9.]/.test(s)};
  const B=Object.create(null),alias=(names,fn)=>names.split(' ').forEach(n=>B[n.toLowerCase()]=fn);
  const typed=(cmd,k)=>a=>{need(a,k);const ps=a.map(getObj),n0=objs.length;let o;
   try{o=runInput(cmd+'('+ps.map(x=>x.n).join(', ')+')')}catch(e){objs.length=n0;nid=Math.max(1,...objs.map(x=>x.id+1),1);throw new Error((e&&e.message)||'lệnh không chạy được')}
   if(!o||!o.v){objs.length=n0;throw new Error('suy biến nên không xác định được')}return[o]};
  alias('Segment',a=>{need(a,2);return[make('Seg',[pt(a[0]).id,pt(a[1]).id])]});
  alias('Ray',a=>{need(a,2);return[make('Ray',[pt(a[0]).id,pt(a[1]).id])]});
  alias('Vector',a=>{need(a,2);return[make('Vec',[pt(a[0]).id,pt(a[1]).id])]});
  alias('Line',a=>{need(a,2);const x=getObj(a[0]),y=getObj(a[1]);
   if(isP(x)&&isP(y))return[make('Line',[x.id,y.id])];
   if(isP(x)&&isL(y)&&y.t!=='Ineq')return[make('Par',[x.id,y.id])];
   throw new Error('Line với đối số này chưa hỗ trợ')});
  alias('Midpoint',a=>{
   if(a.length===2)return[make('Mid',[pt(a[0]).id,pt(a[1]).id])];
   if(a.length===1){const s=getObj(a[0]);if(s.t==='Seg')return[make('Mid',[s.a[0],s.a[1]])]}
   throw new Error('Midpoint với đối số này chưa hỗ trợ')});
  alias('OrthogonalLine PerpendicularLine',a=>{need(a,2);return[make('Perp',[pt(a[0]).id,ln(a[1]).id])]});
  alias('LineBisector PerpendicularBisector',a=>{
   if(a.length===2)return[make('PBis',[pt(a[0]).id,pt(a[1]).id])];
   if(a.length===1){const s=getObj(a[0]);if(s.t==='Seg')return[make('PBis',[s.a[0],s.a[1]])]}
   throw new Error('đường trung trực với đối số này chưa hỗ trợ')});
  alias('AngularBisector AngleBisector',a=>{need(a,3);return[make('ABis',[pt(a[0]).id,pt(a[1]).id,pt(a[2]).id])]});
  alias('Angle',a=>{need(a,3);return[make('Ang',[pt(a[0]).id,pt(a[1]).id,pt(a[2]).id],{am:'ccw'})]});
  alias('Circle',a=>{
   if(a.length===3)return[make('Circ3',[pt(a[0]).id,pt(a[1]).id,pt(a[2]).id])];
   need(a,2);const c=pt(a[0]);
   if(map.has(a[1])||sides.has(a[1])){const y=getObj(a[1]);
    if(isP(y))return[make('Circ',[c.id,y.id])];
    if(y.t==='Seg')return[make('CircC',[y.a[0],y.a[1],c.id])];
    throw new Error('Circle với đối số này chưa hỗ trợ')}
   return[make('CircR',[c.id,nv(a[1])])]});
  alias('Center',a=>{need(a,1);const c=getObj(a[0]);if(!isC(c))throw new Error('Center chỉ dùng cho đường tròn');return[make('Ctr',[c.id])]});
  alias('Rotate',a=>{need(a,3);const p=getObj(a[0]);if(!isP(p))throw new Error('quay cả hình (không phải điểm) chưa hỗ trợ');return[make('Rot',[p.id,pt(a[2]).id,deg(a[1])])]});
  alias('Dilate',a=>{need(a,3);const p=getObj(a[0]);if(!isP(p))throw new Error('vị tự cả hình (không phải điểm) chưa hỗ trợ');return[make('Dil',[p.id,pt(a[2]).id,nv(a[1])])]});
  alias('Translate',a=>{need(a,2);const p=getObj(a[0]),v=getObj(a[1]);
   if(!isP(p))throw new Error('tịnh tiến cả hình (không phải điểm) chưa hỗ trợ');
   if(v.t!=='Vec')throw new Error('vectơ tịnh tiến phải dựng từ hai điểm');return[make('Tr',[p.id,v.a[0],v.a[1]])]});
  alias('Mirror Reflect',a=>{need(a,2);const p=getObj(a[0]);if(!isP(p))throw new Error('đối xứng cả hình (không phải điểm) chưa hỗ trợ');const m=getObj(a[1]);
   if(isP(m))return[make('RefP',[p.id,m.id])];
   if(isL(m)&&m.t!=='Ineq')return[make('RefL',[p.id,m.id])];
   if(isC(m))return[make('RefC',[p.id,m.id])];
   throw new Error('đối xứng qua đối tượng này chưa hỗ trợ')});
  alias('TriangleCenter',a=>{need(a,4);const t={1:'Inc',2:'Cen',3:'Cir',4:'Orth'}[Math.round(nv(a[3]))];if(!t)throw new Error('tâm số '+a[3]+' của tam giác chưa hỗ trợ');return[make(t,[pt(a[0]).id,pt(a[1]).id,pt(a[2]).id])]});
  alias('Centroid',a=>{need(a,1);const p=getObj(a[0]);if(p.t!=='Poly'||p.a.length!==3)throw new Error('Centroid chỉ hỗ trợ tam giác');return[make('Cen',p.a.slice())]});
  alias('Point',(a,outs)=>{
   const h=getObj(a[0]);if(!((isL(h)&&h.t!=='Ineq')||isC(h)))throw new Error('điểm trên đối tượng này chưa hỗ trợ');
   const tg=xy(els.get(outs[0]));let t;
   if(isC(h))t=tg?Math.atan2(tg[1]-h.v.c[1],tg[0]-h.v.c[0]):0;
   else{const v=h.v;t=tg?dot(sub(tg,v.p),v.d)/dot(v.d,v.d):(isFinite(v.lo)&&isFinite(v.hi)?(v.lo+v.hi)/2:0);t=Math.min(v.hi,Math.max(v.lo,t))}
   return[make('On',[h.id,t])]});
  alias('Intersect',(a,outs)=>{
   if(a.length<2||a.length>3)throw new Error('Intersect với '+a.length+' đối số chưa hỗ trợ');
   const x=getObj(a[0]),y=getObj(a[1]),okT=o=>(isL(o)&&o.t!=='Ineq')||isC(o);
   if(!okT(x)||!okT(y))throw new Error('giao của loại đối tượng này chưa hỗ trợ');
   if(outs.length>2)throw new Error('giao nhiều hơn hai điểm chưa hỗ trợ');
   const hint=a.length===3?Math.max(0,Math.round(nv(a[2]))-1)&1:null,r=[];
   for(let j=0;j<outs.length;j++){
    const tg=xy(els.get(outs[j])),pref=hint!==null?hint:j&1,c=[pref,1-pref].map(k=>({k,p:inter(x.v,y.v,k)})).filter(z=>z.p);
    if(!c.length)throw new Error('không có giao điểm');
    // chọn nghiệm khớp với toạ độ ghi trong tệp: thứ tự giao điểm của GeoGebra không trùng thứ tự của ứng dụng
    const best=tg?c.reduce((m,z)=>dist(z.p,tg)<dist(m.p,tg)?z:m):c[0];
    r.push(make('Inter',[x.id,y.id,best.k]))}
   return r});
  alias('Polygon',(a,outs)=>{
   const m=new Map(),regular=a.length===3&&isNum(a[2]);let ids;
   if(regular){const A=pt(a[0]),Bp=pt(a[1]),n=Math.round(nv(a[2]));if(!(n>=3&&n<=60))throw new Error('đa giác đều '+a[2]+' cạnh chưa hỗ trợ');
    ids=[A.id,Bp.id];const np=outs.filter(l=>at(els.get(l),'type','')==='point');
    for(let i=2;i<n;i++){const v=make('RV',[A.id,Bp.id,i,n]);ids.push(v.id);if(np[i-2]!==undefined)m.set(np[i-2],v)}}
   else{if(a.length<3)throw new Error('đa giác cần ít nhất 3 đỉnh');ids=a.map(s=>pt(s).id)}
   const poly=make('Poly',ids);m.set(outs[0],poly);
   const sl=outs.slice(1).filter(l=>at(els.get(l),'type','')==='segment');
   sl.forEach((l,i)=>sides.set(l,[ids[i%ids.length],ids[(i+1)%ids.length]]));
   return m});
  alias('Semicircle',typed('Semicircle',2));alias('CircleArc CircularArc',typed('CircularArc',3));alias('CircumcircleArc CircumcircularArc',typed('CircumcircularArc',3));
  alias('CircleSector CircularSector',typed('CircularSector',3));alias('CircumcircleSector CircumcircularSector',typed('CircumcircularSector',3));
  alias('Ellipse',typed('Ellipse',3));alias('Hyperbola',typed('Hyperbola',3));alias('Parabola',typed('Parabola',2));

  // ---- kiểu dáng
  const GGANG={0:'ccw',1:'int',2:'ref',3:'ccw'};
  const style=(o,el)=>{
   const sh=ch(el,'show');
   if(sh){if(at(sh,'object','true')==='false')o.s.sh=0;o.s.ls=at(sh,'label','false')==='true'?1:0}
   const c=ch(el,'objColor');
   if(c){const r=+at(c,'r',0),g=+at(c,'g',0),b=+at(c,'b',0),al=+at(c,'alpha',0);
    if(!(r===g&&g===b)&&!GG_DEFAULT.has(r+','+g+','+b))o.s.c='#'+[r,g,b].map(v=>Math.max(0,Math.min(255,v|0)).toString(16).padStart(2,'0')).join('');
    if((o.t==='Poly'&&Math.abs(al-.1)>.01&&al>0)||(isC(o)&&al>0))o.s.fo=Math.round(al*100)/100}
   const ls=ch(el,'lineStyle');
   if(ls&&!isP(o)){const th=+at(ls,'thickness',5);if(isFinite(th)&&th!==5&&th>0)o.s.w=Math.round(1.8*th/5*100)/100;if(+at(ls,'type',0)!==0)o.s.d=1}
   const ps=ch(el,'pointSize');if(ps&&isP(o)){const v=+at(ps,'val',5);if(isFinite(v)&&v!==5&&v>0)o.s.sz=Math.round(3.8*v/5*10)/10}
   if(o.t==='Ang'){const as=ch(el,'angleStyle');o.s.am=GGANG[+at(as,'val',0)]||'ccw'}
   const cap=ch(el,'caption'),lm=ch(el,'labelMode');
   if(cap&&at(lm,'val','')==='3'&&at(cap,'val','')!=='')o.s.lt=at(cap,'val','')};
  const bind=(label,o)=>{map.set(label,o);setName(o,label);const el=els.get(label);if(el){style(o,el);
   if(isP(o)){const tg=xy(el);if(tg&&o.v&&dist(o.v,tg)>1e-5*(1+len(tg)))res.warn.push({label,why:'vị trí khác tệp gốc '+dist(o.v,tg).toExponential(1)+' đơn vị'})}}};

  // ---- đi qua từng nút dựng hình theo thứ tự
  const skip=(label,type,why)=>{res.skipped.push({label,type:KIND_VI[type]||type||'đối tượng',why});fail.set(label,why)};
  for(const nd of kids){
   if(nd.tagName==='command'){
    const name=nd.getAttribute('name'),inp=ch(nd,'input'),out=ch(nd,'output'),a=[],outs=[];
    for(let i=0;inp&&inp.getAttribute('a'+i)!=null;i++)a.push(inp.getAttribute('a'+i));
    for(let i=0;out&&out.getAttribute('a'+i)!=null;i++)outs.push(out.getAttribute('a'+i));
    const f=B[String(name).toLowerCase()];let r=null,why=null;
    if(!f)why='lệnh '+name+' chưa hỗ trợ';
    else{try{r=f(a,outs)}catch(e){why=(e&&e.message)||String(e)}}
    if(why){for(const l of outs)fail.set(l,why);continue}
    const pairs=r instanceof Map?[...r]:r.map((o,i)=>[outs[i],o]);
    for(const [l,o] of pairs)if(l!==undefined&&o)bind(l,o);
    for(const l of outs)if(!map.has(l)&&!sides.has(l))fail.set(l,'lệnh '+name+' không tạo ra đối tượng này')
   }else if(nd.tagName==='element'){
    const label=nd.getAttribute('label'),type=nd.getAttribute('type');
    if(map.has(label)||sides.has(label))continue;
    if(type==='point'){
     const p=xy(nd);
     if(!p){skip(label,type,'điểm ở vô cực hoặc chưa xác định');continue}
     const o=make('P',p);bind(label,o);
     if(fail.has(label))res.conv.push({label,type:'điểm',why:'giữ ở toạ độ cố định, vì '+fail.get(label)});
     continue}
    if(type==='line'&&!fail.has(label)){ // đường thẳng cho bằng phương trình ax+by+c=0: dựng bằng hai điểm ẩn
     const c=ch(nd,'coords'),A=+at(c,'x',NaN),Bq=+at(c,'y',NaN),Cc=+at(c,'z',NaN);
     if(isFinite(A+Bq+Cc)&&(A||Bq)){const k=A*A+Bq*Bq,p0=[-A*Cc/k,-Bq*Cc/k],p1=add(p0,[-Bq,A]),u0=hid(make('P',p0,{sh:0})),u1=hid(make('P',p1,{sh:0})),o=make('Line',[u0.id,u1.id]);bind(label,o);res.conv.push({label,type:'đường thẳng',why:'đường thẳng cho bằng phương trình, dựng bằng hai điểm ẩn'});continue}}
    skip(label,type,fail.has(label)?fail.get(label):(type==='numeric'||type==='angle')?'đại lượng số, ứng dụng không giữ riêng (các lệnh dùng nó được dựng với giá trị hiện tại)':'loại đối tượng chưa hỗ trợ')}}
  const ev=[...root.children].find(c=>c.tagName==='euclidianView'),evs=ch(ev,'evSettings');
  res.axes=at(evs,'axes','true')==='true';res.grid=at(evs,'grid','false')==='true';
  for(const o of objs)o.v=comp(o);
  res.labels=Object.fromEntries([...map].map(([l,o])=>[l,o.id]));
  res.objs=objs;res.nid=nid;res.total=objs.length;res.hidden=objs.filter(o=>o.s.sh===0).length;
  return res}
 finally{objs=keep.objs;nid=keep.nid;sel=keep.sel}}

function fitView(){
 if(!objs.some(o=>o.v&&o.s.sh!==0))return;
 const bx=cboxObjs(),r=cv.getBoundingClientRect(),w=Math.max(120,r.width),h=Math.max(120,r.height),
  s=Math.min(w/Math.max(1e-9,bx.x1-bx.x0),h/Math.max(1e-9,bx.y1-bx.y0));
 G.view={ox:w/2-s*(bx.x0+bx.x1)/2,oy:h/2+s*(bx.y0+bx.y1)/2,s}}
function ggbApply(r){
 objs=r.objs;nid=r.nid;sel=null;pend=[];
 if(typeof anim!=='undefined')anim.clear();
 G.axes=r.axes?1:0;G.grid=r.grid?1:0;
 recompute();fitView();commit()}

/* ---------- hộp thoại nhập .ggb ---------- */
let gd=null,gRes=null;
function gMsg(t,err){const m=q('#ggbmsg');if(!m)return;m.textContent=t||'';m.classList.toggle('err',!!err)}
function groupRows(list,key){
 const g=new Map();for(const x of list){const k=key(x);if(!g.has(k))g.set(k,[]);g.get(k).push(x)}
 return[...g.entries()]}
function ggbReport(r){
 const rows=(title,list,why)=>list.length?`<h3 class="xh3">${esc2(title)} (${list.length})</h3><ul class="maclist">${groupRows(list,why).map(([w,xs])=>`<li class="macrow"><div class="macin"><b>${esc2(xs.map(x=>x.label+' ('+x.type+')').join(', '))}</b><span class="macs">${esc2(w)}</span></div></li>`).join('')}</ul>`:'';
 const imp=r.total-r.hidden;
 return`<p class="macnote">Đọc được ${r.total} đối tượng${r.hidden?` (trong đó ${r.hidden} đối tượng ẩn hoặc dựng thêm)`:''}. ${r.skipped.length?`Bỏ qua ${r.skipped.length} mục.`:'Không bỏ qua mục nào.'}${r.conv.length?` Đổi dạng ${r.conv.length} mục.`:''}</p>`
  +rows('Bỏ qua',r.skipped,x=>x.why)+rows('Giữ nhưng đổi dạng',r.conv,x=>x.why)+rows('Cần kiểm tra',r.warn.map(x=>({label:x.label,type:'điểm',why:x.why})),x=>x.why)}
function ensureGg(){
 if(gd)return gd;
 gd=document.createElement('dialog');gd.id='ggb';gd.setAttribute('aria-labelledby','ggbt');
 gd.innerHTML='<div class="mach"><h2 id="ggbt">Nhập tệp GeoGebra</h2><button type="button" class="ghost" data-act="close">Đóng</button></div><div class="macb"><p class="macnote">Chọn tệp .ggb (hoặc geogebra.xml). Hình đọc được sẽ thay hình đang có; Ctrl+Z hoàn tác trong một bước. Điểm, đoạn, đường, đường tròn, đa giác, góc, giao điểm, trung điểm, đường vuông góc, song song, phân giác, phép quay, tịnh tiến, đối xứng và vị tự được dựng lại bằng chính lệnh dựng; mục nào chưa hỗ trợ sẽ được liệt kê, không bỏ lặng lẽ.</p><input type="file" id="ggbfile" accept=".ggb,.xml,application/xml,application/vnd.geogebra.file" hidden><div id="ggbres" aria-live="polite"></div></div><div class="macf"><div id="ggbmsg" role="status" aria-live="polite"></div><div class="macact"><button type="button" data-act="pick">Chọn tệp…</button><button type="button" class="primary" data-act="apply" disabled>Nhập vào hình</button></div></div>';
 document.body.appendChild(gd);
 gd.addEventListener('keydown',e=>e.stopPropagation());
 gd.addEventListener('click',e=>{const bt=e.target.closest('[data-act]');if(!bt)return;const a=bt.dataset.act;
  if(a=='close')gd.close();
  else if(a=='pick')q('#ggbfile').click();
  else if(a=='apply'&&gRes){ggbApply(gRes);gd.close();toast('Đã nhập '+gRes.total+' đối tượng từ GeoGebra'+(gRes.skipped.length?', bỏ qua '+gRes.skipped.length:'')+'.')}});
 gd.addEventListener('change',async e=>{if(e.target.id!=='ggbfile')return;const f=e.target.files&&e.target.files[0];e.target.value='';if(f)await ggbPick(f)});
 return gd}
async function ggbPick(f){
 gRes=null;q('#ggbres').innerHTML='';q('[data-act=apply]',gd)&&(gd.querySelector('[data-act=apply]').disabled=true);gMsg('Đang đọc '+f.name+'…');
 try{const r=ggbBuild(ggbDoc(await ggbText(f)));gRes=r;q('#ggbres').innerHTML=ggbReport(r);
  if(r.total){gd.querySelector('[data-act=apply]').disabled=false;gMsg('Đã đọc '+f.name+'. Xem danh sách bên dưới rồi bấm “Nhập vào hình”.')}
  else gMsg('Tệp không có đối tượng nào dựng lại được.',true)}
 catch(err){gMsg('Không nhập được: '+((err&&err.message)||err),true)}}
function openGgb(){
 if(typeof GS_CUR!=='undefined'&&GS_CUR!=='plane'){toast('Nhập tệp GeoGebra chỉ dùng cho hình phẳng.');return null}
 const d=ensureGg();gRes=null;q('#ggbres').innerHTML='';d.querySelector('[data-act=apply]').disabled=true;gMsg('');if(!d.open)d.showModal();return d}

/* ---------- nút trong mục "Xuất và lưu" ---------- */
(function init(){
 const side=document.querySelector('aside:last-of-type');
 if(side)side.addEventListener('click',e=>{const x=e.target.dataset&&e.target.dataset.x;if(x==='tkz')openTkz();else if(x==='ggb')openGgb()});
 window.GSXchg={tkzExport,openTkz,ggbText,ggbDoc,ggbBuild,ggbApply,ggbPick,openGgb,zipXml,fitView,state:()=>({tk:tkRes,gg:gRes})}})();
})();
