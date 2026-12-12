/*! Geometry Studio — "Đọc hình" engine v1 (GSFacts)
 *  Mục tiêu: để AI (và người) đọc ĐÚNG hình đang vẽ, không ngộ nhận. Thuần JavaScript, không phụ thuộc app:
 *  nhận bản đồ điểm {tên:[x,y]} rồi trả sự thật kèm bằng chứng số. Mọi kết luận đều từ vài vị từ cơ sở
 *  (định hướng, khoảng cách, góc, nằm trên đường tròn) nên không phải liệt kê từng trường hợp.
 *  Ba mức chắc chắn: 'exact' (đúng tới sai số máy), 'approx' (đúng gần đúng trong bản vẽ), 'no'.
 */
(function(root){
'use strict';
const F={version:'1.0'}, H=Math.hypot, EX=1e-7, AP=2e-3;
const cls=(rel)=>rel<EX?'exact':(rel<AP?'approx':'no');
const nm=(a)=>a.join('');
function P(pts,a){const v=pts[a]; if(!v) throw new Error('thiếu điểm '+a); return v}
function sub(a,b){return [a[0]-b[0],a[1]-b[1]]}
function cross(u,v){return u[0]*v[1]-u[1]*v[0]}
function dot(u,v){return u[0]*v[0]+u[1]*v[1]}
function len(u){return H(u[0],u[1])}
function scaleOf(pts){let x0=1e18,x1=-1e18,y0=1e18,y1=-1e18;for(const k in pts){const p=pts[k];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}return Math.max(x1-x0,y1-y0,1e-12)}
// ------------------------------------------------------------------ vị từ cơ sở
F.orient=function(pts,a,b,c){const A=P(pts,a),B=P(pts,b),C=P(pts,c),u=sub(B,A),v=sub(C,A),cr=cross(u,v),s=Math.abs(cr)/(len(u)*len(v)+1e-300);
  return {sign:cls(s)==='exact'?0:(cr>0?1:-1),cross:cr,sin:s,level:cls(s)}};
F.collinear=function(pts,names){ // mọi điểm cùng thuộc đường thẳng qua hai điểm xa nhất
  let best=[0,1,-1];for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const d=len(sub(P(pts,names[i]),P(pts,names[j])));if(d>best[2])best=[i,j,d]}
  const A=P(pts,names[best[0]]),B=P(pts,names[best[1]]),L=best[2]; let worst=0;
  for(const n of names){const d=Math.abs(cross(sub(B,A),sub(P(pts,n),A)))/(L*L+1e-300); worst=Math.max(worst,d)}
  return {level:cls(worst),dev:worst,axis:[names[best[0]],names[best[1]]]}};
F.order=function(pts,names){
  const c=F.collinear(pts,names); if(c.level==='no') return {collinear:false,dev:c.dev};
  const A=P(pts,c.axis[0]),B=P(pts,c.axis[1]),d=sub(B,A);
  const t=names.map(n=>({n,t:dot(sub(P(pts,n),A),d)/dot(d,d)})).sort((x,y)=>x.t-y.t);
  const actual=t.map(x=>x.n); const claimed=names; const rev=actual.slice().reverse();
  const same=(x,y)=>x.every((v,i)=>v===y[i]);
  return {collinear:true,level:c.level,actual,matches:same(actual,claimed)||same(rev,claimed),t:t.map(x=>+x.t.toFixed(4))}};
F.between=function(pts,a,b,c){const A=P(pts,a),B=P(pts,b),C=P(pts,c),u=sub(A,B),v=sub(C,B),cr=Math.abs(cross(u,v))/(len(u)*len(v)+1e-300);
  return {collinear:cls(cr)!=='no',between:dot(u,v)<0,level:cls(cr)}};
F.length=function(pts,a,b){return len(sub(P(pts,a),P(pts,b)))};
F.cmpLen=function(pts,p,q){const x=F.length(pts,p[0],p[1]),y=F.length(pts,q[0],q[1]),rel=Math.abs(x-y)/Math.max(x,y,1e-300);
  return {x,y,rel,rel_sym:rel<EX?'=':(x<y?'<':'>'),level:cls(rel),approxEq:rel<AP}};
F.angle=function(pts,a,b,c){const u=sub(P(pts,a),P(pts,b)),v=sub(P(pts,c),P(pts,b));return Math.acos(Math.max(-1,Math.min(1,dot(u,v)/(len(u)*len(v)+1e-300))))*180/Math.PI};
function segInter(a,b,c,d){ // giao điểm của hai đoạn (kể cả chạm), null nếu không giao
  const r=sub(b,a),s=sub(d,c),den=cross(r,s),qp=sub(c,a);
  if(Math.abs(den)<1e-12*(len(r)*len(s)+1e-300)){ // song song hoặc cùng đường thẳng
    if(Math.abs(cross(qp,r))>1e-9*(len(r)*len(qp)+1e-300)) return null;
    const rr=dot(r,r),t0=dot(qp,r)/rr,t1=t0+dot(s,r)/rr,lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(1,Math.max(t0,t1));
    return lo<=hi+1e-12?{overlap:true,at:[a[0]+r[0]*lo,a[1]+r[1]*lo],t:lo,u:null}:null}
  const t=cross(qp,s)/den,u=cross(qp,r)/den,e=1e-9;
  if(t<-e||t>1+e||u<-e||u>1+e) return null; return {at:[a[0]+r[0]*t,a[1]+r[1]*t],t,u}}
// ------------------------------------------------------------------ đa giác: đỉnh có đúng thứ tự không?
function permsCyc(arr){ // mọi thứ tự vòng quanh (bỏ xoay, bỏ lật) với phần tử đầu cố định
  const first=arr[0],rest=arr.slice(1),out=[]; (function rec(cur,left){ if(!left.length){ if(cur.length<3||cur[0]<cur[cur.length-1]) out.push([first].concat(cur)); return }
    for(let i=0;i<left.length;i++) rec(cur.concat(left[i]),left.slice(0,i).concat(left.slice(i+1))) })([],rest); return out}
function polyCore(pts,names){
  const n=names.length,V=names.map(x=>P(pts,x)),sc=scaleOf(pts),res={names:names.slice(),n,distinct:new Set(names).size===n,crossings:[],straight:[],reflex:[]};
  if(!res.distinct||n<3){res.simple=false;res.convex=false;return res}
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++) if(len(sub(V[i],V[j]))<1e-9*sc){res.coincide=[names[i],names[j]]}
  const edges=names.map((x,i)=>[i,(i+1)%n]);
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){ const e=edges[i],f=edges[j]; if(e[1]===f[0]||f[1]===e[0]||e[0]===f[0]||e[1]===f[1]) continue;
    const I=segInter(V[e[0]],V[e[1]],V[f[0]],V[f[1]]); if(I){ let at=null; for(const k in pts){ if(len(sub(pts[k],I.at))<1e-6*sc){at=k;break} }
      res.crossings.push({edges:[names[e[0]]+names[e[1]],names[f[0]]+names[f[1]]],at:I.at,atName:at}) } }
  let area2=0,turn=[];
  for(let i=0;i<n;i++){const a=V[i],b=V[(i+1)%n],c=V[(i+2)%n]; area2+=cross(a,b); const cr=cross(sub(b,a),sub(c,b)),s=Math.abs(cr)/(len(sub(b,a))*len(sub(c,b))+1e-300);
    if(cls(s)==='exact'){ const d=dot(sub(b,a),sub(c,b)); res.straight.push(names[(i+1)%n]+(d<0?'(quay đầu)':'(thẳng)')); turn.push(0) } else turn.push(cr>0?1:-1) }
  res.area=area2/2; res.orientation=area2>0?'ccw':'cw';
  const pos=turn.filter(t=>t>0).length,neg=turn.filter(t=>t<0).length;
  res.simple=res.crossings.length===0&&res.straight.length===0&&!res.coincide;
  res.convex=res.simple&&(pos===0||neg===0);
  if(res.simple&&!res.convex){const dom=pos>=neg?1:-1;turn.forEach((t,i)=>{if(t===-dom)res.reflex.push(names[(i+1)%n])})}
  return res}
F.polygon=function(pts,names){
  const r=polyCore(pts,names); const n=names.length;
  if(r.simple&&r.convex){r.explain='Đa giác lồi, đỉnh theo thứ tự '+(r.orientation==='ccw'?'ngược':'cùng')+' chiều kim đồng hồ.';return r}
  if(n>8){r.explain='Thứ tự đỉnh không tạo đa giác lồi (n>8, không liệt kê hết).';return r}
  const all=permsCyc(names).map(p=>({p,c:polyCore(pts,p)}));
  const convex=all.filter(x=>x.c.simple&&x.c.convex), simple=all.filter(x=>x.c.simple);
  r.alternatives={convex:convex.map(x=>nm(x.p)),simple:simple.map(x=>nm(x.p))};
  const why=[];
  if(r.crossings.length) why.push('cạnh '+r.crossings.map(c=>c.edges[0]+' và '+c.edges[1]+' cắt nhau'+(c.atName?' tại '+c.atName:'')).join('; '));
  if(r.straight.length) why.push('ba đỉnh liên tiếp thẳng hàng tại '+r.straight.join(', '));
  if(r.simple&&!r.convex) why.push('đa giác không lồi (đỉnh lõm: '+r.reflex.join(', ')+')');
  if(r.coincide) why.push('hai đỉnh trùng nhau '+r.coincide.join(','));
  let fix='';
  if(convex.length){ fix=' Thứ tự đỉnh đúng của đa giác lồi: '+convex.map(x=>nm(x.p)).join(' hoặc ')+'.'; r.suggestion=convex[0].p }
  else if(simple.length){ fix=' Các điểm không ở vị trí lồi; thứ tự tạo đa giác đơn: '+simple.slice(0,3).map(x=>nm(x.p)).join(', ')+'.' }
  else fix=' Không có thứ tự nào tạo đa giác đơn.';
  r.explain='Thứ tự '+nm(names)+' sai: '+(why.join('; ')||'không tạo đa giác lồi')+'.'+fix; return r};
// ------------------------------------------------------------------ tam giác
F.triangle=function(pts,names){
  const [a,b,c]=names, o=F.orient(pts,a,b,c);
  if(o.sign===0){ const ord=F.order(pts,[a,b,c]); return {degenerate:true,level:o.level,explain:'Ba điểm '+a+','+b+','+c+' thẳng hàng ('+o.level+'), không tạo tam giác. Thứ tự trên đường thẳng: '+(ord.actual||[]).join(' - ')+'.'} }
  const A=F.angle(pts,b,a,c),B=F.angle(pts,a,b,c),C=F.angle(pts,a,c,b), sA=F.length(pts,b,c),sB=F.length(pts,a,c),sC=F.length(pts,a,b);
  const maxA=Math.max(A,B,C), cosM=Math.abs(Math.cos(maxA*Math.PI/180)), type=Math.abs(maxA-90)<1e-5?'vuông':(Math.abs(maxA-90)<0.1?'gần vuông':(maxA>90?'tù':'nhọn'));
  const eq=(x,y)=>Math.abs(x-y)/Math.max(x,y); const e1=eq(sA,sB),e2=eq(sB,sC),e3=eq(sA,sC);
  const iso=[]; if(e1<EX)iso.push(c); if(e2<EX)iso.push(a); if(e3<EX)iso.push(b);
  const near=[]; if(e1<AP&&e1>=EX)near.push(c); if(e2<AP&&e2>=EX)near.push(a); if(e3<AP&&e3>=EX)near.push(b);
  return {degenerate:false,angles:{[a]:A,[b]:B,[c]:C},sides:{[b+c]:sA,[a+c]:sB,[a+b]:sC},type,isoscelesAt:iso,approxIsoscelesAt:near,equilateral:iso.length===3,orientation:o.sign>0?'ccw':'cw',
    explain:'Tam giác '+a+b+c+': '+type+(iso.length?(iso.length===3?', đều':', cân tại '+iso.join(',')):(near.length?', gần cân tại '+near.join(',')+' (xấp xỉ)':', thường'))}};
// ------------------------------------------------------------------ đường tròn, đồng viên
function circle3(pts,a,b,c){ // đường tròn qua 3 điểm — dùng gốc cục bộ tại A để không mất chữ số khi hình nằm xa gốc toạ độ
  const A=P(pts,a),B=P(pts,b),C=P(pts,c),bx=B[0]-A[0],by=B[1]-A[1],cx=C[0]-A[0],cy=C[1]-A[1],b2=bx*bx+by*by,c2=cx*cx+cy*cy,d=2*(bx*cy-by*cx);
  if(!(Math.abs(d)>1e-14*(b2+c2))) return null;   // ba điểm (gần) thẳng hàng: so với kích thước của chính tam giác, không so với 1 hằng số tuyệt đối
  const ux=(cy*b2-by*c2)/d,uy=(bx*c2-cx*b2)/d;
  return {c:[A[0]+ux,A[1]+uy],r:H(ux,uy)}}
F.cyclic=function(pts,names){
  const o=F.orient(pts,names[0],names[1],names[2]); if(o.sign===0) return {ok:false,explain:'Ba điểm đầu thẳng hàng, không có đường tròn.'};
  const C=circle3(pts,names[0],names[1],names[2]); let worst=0; for(const n of names){const p=P(pts,n);worst=Math.max(worst,Math.abs(H(p[0]-C.c[0],p[1]-C.c[1])-C.r)/C.r)}
  return {ok:cls(worst)!=='no',level:cls(worst),dev:worst,center:C.c,radius:C.r}};
F.circleRel=function(pts,p,names){const C=circle3(pts,names[0],names[1],names[2]); if(!C)return null;const q=P(pts,p),d=H(q[0]-C.c[0],q[1]-C.c[1]),rel=(d-C.r)/C.r;return {rel,pos:Math.abs(rel)<EX?'on':(rel<0?'inside':'outside')}};
// ------------------------------------------------------------------ các quan hệ giữa hai đường (song song, vuông góc), đồng quy
F.parallel=function(pts,p,q){const u=sub(P(pts,p[1]),P(pts,p[0])),v=sub(P(pts,q[1]),P(pts,q[0])),s=Math.abs(cross(u,v))/(len(u)*len(v)+1e-300);return {level:cls(s),dev:s}};
F.perpendicular=function(pts,p,q){const u=sub(P(pts,p[1]),P(pts,p[0])),v=sub(P(pts,q[1]),P(pts,q[0])),s=Math.abs(dot(u,v))/(len(u)*len(v)+1e-300);return {level:cls(s),dev:s}};
function lineInter(pts,p,q){const A=P(pts,p[0]),B=P(pts,p[1]),C=P(pts,q[0]),D=P(pts,q[1]),r=sub(B,A),s=sub(D,C),den=cross(r,s); if(Math.abs(den)<1e-12*(len(r)*len(s)+1e-300)) return null; const t=cross(sub(C,A),s)/den; return [A[0]+r[0]*t,A[1]+r[1]*t]}
F.concurrent=function(pts,L){const X=lineInter(pts,L[0],L[1]); if(!X) return {ok:false,explain:'Hai đường đầu song song.'};
  let worst=0;for(const l of L){const A=P(pts,l[0]),B=P(pts,l[1]),d=Math.abs(cross(sub(B,A),sub(X,A)))/(len(sub(B,A))*scaleOf(pts));worst=Math.max(worst,d)}
  return {ok:cls(worst)!=='no',level:cls(worst),dev:worst,at:X}};
// ------------------------------------------------------------------ tam giác đồng dạng (theo đúng thứ tự đỉnh)
F.similar=function(pts,T1,T2){
  const t1=F.triangle(pts,T1),t2=F.triangle(pts,T2); if(t1.degenerate||t2.degenerate) return {ok:false,explain:'Có tam giác suy biến: '+(t1.degenerate?nm(T1):nm(T2))+'.'};
  const ang=(t,T)=>T.map(x=>t.angles[x]), a1=ang(t1,T1),a2=ang(t2,T2); const dev=Math.max(...a1.map((v,i)=>Math.abs(v-a2[i])));
  const r=[F.length(pts,T1[0],T1[1])/F.length(pts,T2[0],T2[1]),F.length(pts,T1[1],T1[2])/F.length(pts,T2[1],T2[2]),F.length(pts,T1[2],T1[0])/F.length(pts,T2[2],T2[0])];
  const rdev=(Math.max(...r)-Math.min(...r))/Math.max(...r); const direct=t1.orientation===t2.orientation;
  const lvl=cls(Math.max(dev*Math.PI/180,rdev));
  let why=''; if(lvl==='no'){ if(t1.type!==t2.type) why=' ('+nm(T1)+' '+t1.type+', '+nm(T2)+' '+t2.type+': hai tam giác khác loại góc nên không thể đồng dạng)'; else why=' (góc tương ứng lệch tối đa '+dev.toFixed(2)+'°)' }
  return {ok:lvl!=='no',level:lvl,ratio:r,sameOrientation:direct,angleDevDeg:dev,explain:'Tam giác '+nm(T1)+(lvl==='no'?' KHÔNG đồng dạng ':' đồng dạng ')+nm(T2)+(lvl==='no'?why:' (tỉ số '+r[0].toFixed(4)+', '+(direct?'cùng':'ngược')+' hướng)')}};
// ------------------------------------------------------------------ loại tứ giác đặc biệt (theo đúng thứ tự đỉnh)
F.quadType=function(pts,names){
  const poly=F.polygon(pts,names); const out={polygon:poly,types:[]}; if(!(poly.simple&&poly.convex)) return out;
  const [a,b,c,d]=names, AB=F.parallel(pts,[a,b],[d,c]).level,BC=F.parallel(pts,[b,c],[a,d]).level;
  const ok=l=>l!=='no';
  const sides=[F.cmpLen(pts,[a,b],[c,d]),F.cmpLen(pts,[b,c],[d,a]),F.cmpLen(pts,[a,b],[b,c])];
  if(ok(AB)&&ok(BC)) out.types.push('hình bình hành'); else if(ok(AB)||ok(BC)) out.types.push('hình thang');
  if(ok(AB)&&ok(BC)&&sides[2].level!=='no') out.types.push('hình thoi');
  const right=Math.abs(F.angle(pts,a,b,c)-90)<1e-4; if(ok(AB)&&ok(BC)&&right) out.types.push('hình chữ nhật');
  if(out.types.includes('hình thoi')&&out.types.includes('hình chữ nhật')) out.types.push('hình vuông');
  return out};
// ------------------------------------------------------------------ khai thác quan hệ (đủ tổng quát: theo họ vị từ, không theo từng bài)
F.mine=function(pts,opts){
  opts=opts||{}; const names=Object.keys(pts),n=names.length,sc=scaleOf(pts),res={collinear:[],cocircular:[],parallel:[],perpendicular:[],equalLen:[],midpoint:[]};
  // thẳng hàng: gộp nhóm
  const parent={};const find=x=>parent[x]===x?x:(parent[x]=find(parent[x]));
  const groups=new Map();
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){ const key=names[i]+'|'+names[j]; const mem=[names[i],names[j]];
    for(let k=0;k<n;k++){ if(k===i||k===j) continue; const o=F.orient(pts,names[i],names[j],names[k]); if(o.level==='exact') mem.push(names[k]) }
    if(mem.length>=3){ const g=mem.slice().sort().join(','); groups.set(g,mem) } }
  // loại nhóm con
  const gl=[...groups.values()].sort((x,y)=>y.length-x.length); const kept=[];
  for(const g of gl){ if(!kept.some(h=>g.every(x=>h.includes(x)))) kept.push(g) }
  for(const g of kept){ const ord=F.order(pts,g); res.collinear.push({points:ord.actual||g,level:'exact'}) }
  // đồng viên
  const cg=new Map();
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){ if(F.orient(pts,names[i],names[j],names[k]).sign===0) continue; const C=circle3(pts,names[i],names[j],names[k]); if(!C) continue;
    const mem=[names[i],names[j],names[k]]; for(let m=0;m<n;m++){ if(m===i||m===j||m===k) continue; const p=pts[names[m]]; if(Math.abs(H(p[0]-C.c[0],p[1]-C.c[1])-C.r)/C.r<EX) mem.push(names[m]) }
    if(mem.length>=4){ cg.set(mem.slice().sort().join(','),{points:mem.slice().sort(),center:C.c,radius:C.r}) } }
  const cgl=[...cg.values()].sort((x,y)=>y.points.length-x.points.length),ck=[]; for(const g of cgl){ if(!ck.some(h=>g.points.every(x=>h.points.includes(x)))) ck.push(g) } res.cocircular=ck;
  // đường thẳng phân biệt qua cặp điểm (gộp theo nhóm thẳng hàng)
  const lines=[]; const seen=new Set();
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){ const grp=kept.find(g=>g.includes(names[i])&&g.includes(names[j])); const id=grp?grp.slice().sort().join(','):names[i]+','+names[j]; if(seen.has(id)) continue; seen.add(id);
    const u=sub(pts[names[j]],pts[names[i]]); lines.push({id,pair:[names[i],names[j]],dir:Math.atan2(u[1],u[0]),u:[u[0]/len(u),u[1]/len(u)],label:grp?grp.join(''):names[i]+names[j]}) }
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){ const a=lines[i],b=lines[j]; const s=Math.abs(cross(a.u,b.u)),c=Math.abs(dot(a.u,b.u));
    if(s<EX) res.parallel.push({lines:[a.label,b.label],pairs:[a.pair,b.pair],level:'exact'}); else if(c<EX) res.perpendicular.push({lines:[a.label,b.label],pairs:[a.pair,b.pair],level:'exact'}) }
  // độ dài bằng nhau giữa các đoạn nối hai điểm
  const segs=[]; for(let i=0;i<n;i++)for(let j=i+1;j<n;j++) segs.push({a:names[i],b:names[j],l:len(sub(pts[names[i]],pts[names[j]]))});
  segs.sort((x,y)=>x.l-y.l); let cur=[segs[0]];
  const flush=()=>{ if(cur.length>=2&&cur[0].l>1e-9*sc) res.equalLen.push({segments:cur.map(s=>s.a+s.b),length:cur[0].l}) };
  for(let i=1;i<segs.length;i++){ if(Math.abs(segs[i].l-cur[cur.length-1].l)/Math.max(segs[i].l,1e-300)<EX) cur.push(segs[i]); else { flush(); cur=[segs[i]] } } flush();
  // trung điểm
  for(const p of names)for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){ if(names[i]===p||names[j]===p) continue; const m=[(pts[names[i]][0]+pts[names[j]][0])/2,(pts[names[i]][1]+pts[names[j]][1])/2];
    if(len(sub(pts[p],m))<EX*sc) res.midpoint.push({point:p,of:[names[i],names[j]]}) }
  return res};
// ------------------------------------------------------------------ bản đọc hình bằng lời cho AI
F.describe=function(pts,opts){
  opts=opts||{}; const m=F.mine(pts,opts),out=[]; const names=Object.keys(pts);
  if(m.collinear.length) out.push('THẲNG HÀNG (đúng thứ tự trên đường): '+m.collinear.map(g=>g.points.join('-')).join('; '));
  if(m.cocircular.length) out.push('ĐỒNG VIÊN: '+m.cocircular.map(g=>g.points.join(',')).join('; '));
  if(m.parallel.length) out.push('SONG SONG: '+m.parallel.map(g=>g.lines.join(' // ')).join('; '));
  if(m.perpendicular.length) out.push('VUÔNG GÓC: '+m.perpendicular.map(g=>g.lines.join(' ⟂ ')).join('; '));
  if(m.equalLen.length) out.push('ĐỘ DÀI BẰNG NHAU: '+m.equalLen.map(g=>g.segments.join('='))  .join('; '));
  if(m.midpoint.length) out.push('TRUNG ĐIỂM: '+m.midpoint.map(g=>g.point+' của '+g.of.join('')).join('; '));
  if(opts.edges){ // tam giác và tứ giác từ các đoạn đã vẽ
    const adj={};for(const [a,b] of opts.edges){(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)}
    const tri=[],quad=[]; const ns=Object.keys(adj).sort();
    for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){ if(!adj[ns[i]].has(ns[j])) continue; for(let k=j+1;k<ns.length;k++){ if(adj[ns[i]].has(ns[k])&&adj[ns[j]].has(ns[k])){ const t=F.triangle(pts,[ns[i],ns[j],ns[k]]); if(!t.degenerate) tri.push(t.explain) } } }
    for(let i=0;i<ns.length;i++)for(let j=0;j<ns.length;j++){ if(j===i||!adj[ns[i]].has(ns[j])) continue; for(let k=0;k<ns.length;k++){ if(k===i||k===j||!adj[ns[j]].has(ns[k])) continue; for(let l=0;l<ns.length;l++){ if([i,j,k].includes(l)||!adj[ns[k]].has(ns[l])||!adj[ns[l]].has(ns[i])) continue;
      const cyc=[ns[i],ns[j],ns[k],ns[l]]; if(cyc[0]!==cyc.slice().sort()[0]||cyc[1]>cyc[3]) continue; const pg=F.polygon(pts,cyc); if(pg.simple&&pg.convex){ const qt=F.quadType(pts,cyc).types; quad.push(cyc.join('')+(qt.length?' ('+qt.join(', ')+')':'')) } } } }
    if(tri.length) out.push('TAM GIÁC (từ các đoạn đã vẽ): '+tri.join(' | '));
    if(quad.length) out.push('TỨ GIÁC LỒI (đỉnh theo thứ tự, từ các đoạn đã vẽ): '+quad.join('; '));
  }
  return out.join('\n')};
// ------------------------------------------------------------------ kiểm tra một khẳng định có cấu trúc
F.check=function(pts,c){
  const need=(c.names||[]).concat((c.pairs||[]).flat?(c.pairs||[]).flat():[]).concat(c.a?[].concat(c.a):[]).concat(c.b?[].concat(c.b):[]).filter(x=>typeof x==='string');
  const miss=need.filter(x=>!pts[x]); if(miss.length) return {ok:null,missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
  switch(c.type){
    case 'polygon': case 'quad': {const r=F.polygon(pts,c.names);return {ok:r.simple&&r.convex,explain:r.explain,detail:r}}
    case 'convex_polygon': {const r=F.polygon(pts,c.names);return {ok:r.simple&&r.convex,explain:r.explain,detail:r}}
    case 'triangle': {const t=F.triangle(pts,c.names);return {ok:!t.degenerate,explain:t.explain,detail:t}}
    case 'collinear': {const r=F.collinear(pts,c.names);return {ok:r.level!=='no',level:r.level,explain:'Các điểm '+c.names.join(',')+(r.level!=='no'?' thẳng hàng ('+r.level+')':' KHÔNG thẳng hàng (độ lệch '+r.dev.toExponential(2)+')')}}
    case 'order': {const r=F.order(pts,c.names);return {ok:r.collinear&&r.matches,explain:!r.collinear?'Không thẳng hàng.':(r.matches?'Thứ tự '+c.names.join('-')+' đúng.':'Thứ tự đúng trên đường thẳng: '+r.actual.join('-')+' (không phải '+c.names.join('-')+').')}}
    case 'between': {const r=F.between(pts,c.names[0],c.names[1],c.names[2]);return {ok:r.collinear&&r.between,explain:c.names[1]+(r.collinear&&r.between?' nằm giữa ':' KHÔNG nằm giữa ')+c.names[0]+' và '+c.names[2]}}
    case 'cyclic': {const r=F.cyclic(pts,c.names);return {ok:r.ok,level:r.level,explain:'Các điểm '+c.names.join(',')+(r.ok?' đồng viên ('+r.level+')':' KHÔNG đồng viên')}}
    case 'parallel': {const r=F.parallel(pts,c.a,c.b);return {ok:r.level!=='no',level:r.level,explain:c.a.join('')+(r.level!=='no'?' // ':' KHÔNG // ')+c.b.join('')+' (độ lệch '+r.dev.toExponential(2)+')'}}
    case 'perp': {const r=F.perpendicular(pts,c.a,c.b);return {ok:r.level!=='no',level:r.level,explain:c.a.join('')+(r.level!=='no'?' ⟂ ':' KHÔNG ⟂ ')+c.b.join('')+' (độ lệch '+r.dev.toExponential(2)+')'}}
    case 'concurrent': {const r=F.concurrent(pts,c.lines);return {ok:r.ok,level:r.level,explain:'Các đường '+c.lines.map(l=>l.join('')).join(', ')+(r.ok?' đồng quy ('+r.level+')':' KHÔNG đồng quy')}}
    case 'similar': {const r=F.similar(pts,c.a,c.b);return {ok:r.ok,level:r.level,explain:r.explain}}
    case 'len': {const r=F.cmpLen(pts,c.a,c.b),want=c.rel; const ok=want==='<'?r.rel_sym==='<':(want==='>'?r.rel_sym==='>':(want==='='?r.level!=='no':r.rel_sym===want));return {ok,explain:c.a.join('')+' '+r.rel_sym+' '+c.b.join('')+' trong hình ('+r.x.toFixed(3)+' và '+r.y.toFixed(3)+')'}}
    case 'quadtype': {const q=F.quadType(pts,c.names);const ok=q.types.includes(c.kind);return {ok,explain:ok?c.names.join('')+' là '+c.kind:c.names.join('')+(q.polygon.simple&&q.polygon.convex?' KHÔNG phải '+c.kind+' (loại thực tế: '+(q.types.join(', ')||'tứ giác thường')+')':': '+q.polygon.explain)}}
    default: return {ok:null,explain:'Loại khẳng định chưa hỗ trợ: '+c.type};
  }};
// ------------------------------------------------------------------ tên điểm trong LaTeX -> tên chuẩn
F.canon=function(t){return t.replace(/\\prime/g,"'").replace(/_\{?(\w+)\}?/g,'$1').replace(/[{}\s]/g,'')};
F.parseNames=function(s){const m=s.match(/[A-Z](?:'+|_\{?\w+\}?|\d)?/g)||[];return m.map(F.canon)};
if(typeof module!=='undefined'&&module.exports) module.exports=F; root.GSFacts=F;
})(typeof window!=='undefined'?window:globalThis);
