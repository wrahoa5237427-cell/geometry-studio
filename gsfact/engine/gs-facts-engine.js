/*! Geometry Studio — "Đọc hình" engine v2 (GSFacts)
 *  Mục tiêu: để AI (và người) đọc ĐÚNG hình đang vẽ, không ngộ nhận. Thuần JavaScript, không phụ thuộc app:
 *  nhận bản đồ điểm {tên:[x,y]} rồi trả sự thật kèm bằng chứng số. Mọi kết luận đều từ vài vị từ cơ sở
 *  (định hướng, khoảng cách, góc, nằm trên đường tròn) nên không phải liệt kê từng trường hợp.
 *  Ba mức chắc chắn: 'exact' (đúng tới sai số máy), 'approx' (đúng gần đúng trong bản vẽ), 'no'.
 */
(function(root){
'use strict';
const F={version:'2.0'}, H=Math.hypot; let EX=1e-7, AP=2e-3;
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
// ================================================================== v2 — phần A: vị từ mới
// Nguyên tắc: AI chỉ được dùng một sự thật khi tool trả 'exact' (đúng tới sai số máy). 'approx' = chỉ gần đúng trong bản vẽ (KHÔNG được dùng
// làm giả thiết), 'no' = sai. Mỗi vị từ trả kèm lý do bằng lời và (nếu có) cách nói đúng.
F.version='2.0';
F.setTolerance=function(t){ if(t&&t.exact) EX=t.exact; if(t&&t.approx) AP=t.approx; return {exact:EX,approx:AP} };
F.getTolerance=()=>({exact:EX,approx:AP});
// dung sai theo độ chính xác của tọa độ nhập vào: toạ độ làm tròn tới `decimals` chữ số thập phân (vd ảnh chụp/đo tay)
F.toleranceFor=function(pts,decimals){ const sc=scaleOf(pts),e=3*Math.pow(10,-decimals)/sc; return {exact:Math.max(1e-7,e),approx:Math.max(2e-3,10*e)} };
const unit=u=>{const l=len(u);return l<1e-300?[0,0]:[u[0]/l,u[1]/l]};
const mid2=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const ptEq=(pts,a,b)=>len(sub(P(pts,a),P(pts,b)))<1e-9*scaleOf(pts);
function rayRel(u,w){ const lu=len(u),lw=len(w); if(lu<1e-300||lw<1e-300) return null; const s=Math.abs(cross(u,w))/(lu*lw); if(cls(s)==='no') return null; return {rel:dot(u,w)>0?'same':'opposite',level:cls(s)} }
const ang3=(a,v,c)=>'∠'+a+v+c;
// ------------------------------------------------------------------ THỐNG NHẤT thước đo "thẳng hàng": độ lệch so với CẠNH DÀI NHẤT (khoảng cách từ điểm tới đường qua hai điểm kia, chia cho độ dài cạnh dài nhất).
// v1 đo orient/between bằng sin góc (chia cho hai cạnh ngắn) nên khi hai điểm gần nhau thì cùng một bộ ba lúc "chính xác" lúc "xấp xỉ".
const devOf=(A,B,C)=>{const u=sub(B,A),v=sub(C,A),L=Math.max(len(u),len(v),len(sub(C,B)));return Math.abs(cross(u,v))/(L*L+1e-300)};
F.orient=function(pts,a,b,c){const A=P(pts,a),B=P(pts,b),C=P(pts,c),u=sub(B,A),v=sub(C,A),cr=cross(u,v),s=Math.abs(cr)/(len(u)*len(v)+1e-300),d=devOf(A,B,C);
  return {sign:cls(d)==='exact'?0:(cr>0?1:-1),cross:cr,sin:s,dev:d,level:cls(d)}};
F.between=function(pts,a,b,c){const A=P(pts,a),B=P(pts,b),C=P(pts,c),u=sub(A,B),v=sub(C,B),d=devOf(A,B,C);
  return {collinear:cls(d)!=='no',between:dot(u,v)<0,level:cls(d)}};
// ------------------------------------------------------------------ góc: có thật không? (bắt lỗi "∠HCF" khi H, C, F thẳng hàng)
F.angleInfo=function(pts,a,v,c){
  const A=P(pts,a),V=P(pts,v),C=P(pts,c),u=sub(A,V),w=sub(C,V),lu=len(u),lw=len(w),sc=scaleOf(pts);
  if(lu<1e-9*sc||lw<1e-9*sc) return {valid:false,degenerate:true,kind:'trùng đỉnh',deg:null,explain:'Điểm '+(lu<1e-9*sc?a:c)+' trùng với đỉnh '+v+': không có góc.'};
  const cs=dot(u,w)/(lu*lw),sn=Math.abs(cross(u,w))/(lu*lw),deg=Math.acos(Math.max(-1,Math.min(1,cs)))*180/Math.PI,lvl=cls(sn);
  if(lvl!=='no'){
    if(cs>0) return {valid:false,degenerate:true,kind:'zero',deg:0,level:lvl,explain:ang3(a,v,c)+' SUY BIẾN: '+a+', '+v+', '+c+' thẳng hàng và '+a+', '+c+' nằm cùng một phía của '+v+' (tia '+v+a+' trùng tia '+v+c+') nên góc bằng 0°; không thể dùng làm góc của tam giác/tứ giác/đường tròn.'};
    return {valid:true,degenerate:false,straight:true,kind:'bẹt',deg:180,level:lvl,explain:ang3(a,v,c)+' là góc bẹt 180° ('+v+' nằm giữa '+a+' và '+c+').'} }
  const lv=cls(Math.abs(cs)),type=lv==='exact'?'vuông':(lv==='approx'?'gần vuông':(cs>0?'nhọn':'tù'));
  return {valid:true,degenerate:false,kind:'thường',deg,level:lv==='exact'?'exact':'exact',type,rightLevel:lv,explain:ang3(a,v,c)+' = '+deg.toFixed(4)+'° ('+type+(lv==='approx'?', CHỈ GẦN vuông trong bản vẽ':'')+')'};
};
// ------------------------------------------------------------------ quan hệ giữa HAI GÓC: trùng / đối đỉnh / kề bù / so le / đồng vị / cùng chắn cung ...
const side=(pts,p,a,b)=>{const o=F.orient(pts,a,b,p);return o.level==='exact'?0:(o.cross>0?1:-1)};
F.side=function(pts,p,ab){const o=F.orient(pts,ab[0],ab[1],p);return {side:o.level==='exact'?0:(o.cross>0?1:-1),level:o.level}};
F.sameSide=function(pts,p,q,ab){const s1=side(pts,p,ab[0],ab[1]),s2=side(pts,q,ab[0],ab[1]);return {ok:s1!==0&&s1===s2,sides:[s1,s2],explain:s1===0||s2===0?((s1===0?p:q)+' nằm trên đường thẳng '+ab.join('')):(p+' và '+q+(s1===s2?' CÙNG phía':' KHÁC phía')+' đối với đường thẳng '+ab.join(''))}};
const REL_KEYS={'đối đỉnh':'doidinh','doi dinh':'doidinh','vertical':'doidinh','doidinh':'doidinh','trùng':'trung','trung':'trung','cùng một góc':'trung','same':'trung','kề bù':'kebu','ke bu':'kebu','kebu':'kebu','supplementary':'kebu',
  'so le trong':'soletrong','soletrong':'soletrong','alternate':'soletrong','đồng vị':'dongvi','dong vi':'dongvi','dongvi':'dongvi','corresponding':'dongvi','so le ngoài':'solengoai','trong cùng phía':'trongcungphia',
  'cùng chắn cung':'chancung','chắn cung':'chancung','chancung':'chancung','inscribed':'chancung','chancungbu':'chancungbu','chắn hai cung bù':'chancungbu','chan hai cung bu':'chancungbu','bằng nhau':'equal','equal':'equal','cạnh song song':'canhsong'};
F.angleRel=function(pts,A1,A2){
  const [a1,v1,c1]=A1,[a2,v2,c2]=A2,i1=F.angleInfo(pts,a1,v1,c1),i2=F.angleInfo(pts,a2,v2,c2),res={a:A1.slice(),b:A2.slice(),valueA:i1.deg,valueB:i2.deg};
  if(!i1.valid||!i2.valid){res.relation='suy biến';res.key='degenerate';res.explain=[!i1.valid?i1.explain:null,!i2.valid?i2.explain:null].filter(Boolean).join(' ');return res}
  const d=Math.abs(i1.deg-i2.deg)/180,s=Math.abs(i1.deg+i2.deg-180)/180; res.equal=cls(d);res.supplementary=cls(s);
  const V1=P(pts,v1),V2=P(pts,v2),u1=sub(P(pts,a1),V1),w1=sub(P(pts,c1),V1),u2=sub(P(pts,a2),V2),w2=sub(P(pts,c2),V2),nums=ang3(a1,v1,c1)+'='+i1.deg.toFixed(3)+'°, '+ang3(a2,v2,c2)+'='+i2.deg.toFixed(3)+'°';
  const set=(rel,key,why)=>{res.relation=rel;res.key=key;res.why=why;res.explain=why+' ('+nums+')';return res};
  // --- cùng đỉnh
  if(v1===v2||ptEq(pts,v1,v2)){
    const R1=[u1,w1],find=x=>{for(let k=0;k<2;k++){const r=rayRel(x,R1[k]);if(r)return {k,rel:r.rel}}return null},m1=find(u2),m2=find(w2);
    if(m1&&m2&&m1.k!==m2.k){
      if(m1.rel==='same'&&m2.rel==='same') return set('trùng nhau','trung',ang3(a1,v1,c1)+' và '+ang3(a2,v2,c2)+' là CÙNG MỘT góc (tia '+v1+a1+' ≡ tia '+v2+(m1.k===0?a2:c2)+', hai tia còn lại cũng trùng), KHÔNG phải hai góc đối đỉnh');
      if(m1.rel==='opposite'&&m2.rel==='opposite') return set('đối đỉnh','doidinh','hai góc đối đỉnh (mỗi tia của góc này là tia đối của một tia góc kia)');
      return set('kề bù','kebu','hai góc kề bù (chung một tia, hai tia còn lại đối nhau)');
    }
    if(m1||m2){const m=m1||m2;return set(m.rel==='same'?'chung một tia':'có tia đối nhau',m.rel==='same'?'chungtia':'tiadoi','hai góc cùng đỉnh, '+(m.rel==='same'?'chung đúng một tia':'có một cặp tia đối nhau')+' (chưa đủ để kết luận bằng nhau)')}
    return set('cùng đỉnh, khác tia','khac','hai góc cùng đỉnh nhưng không chung tia nào và không có tia đối nhau');
  }
  // --- khác đỉnh: ba nhận dạng: (1) so le/đồng vị qua cát tuyến, (2) cạnh tương ứng song song, (3) cùng chắn cung
  const t=unit(sub(V2,V1)),R1=[u1,w1],R2=[u2,w2];
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){ // R1[i] nằm trên cát tuyến v1v2, R2[j] nằm trên cát tuyến
    const ra=rayRel(R1[i],t),rb=rayRel(R2[j],t); if(!ra||!rb) continue;
    const r=R1[1-i],s2=R2[1-j],par=rayRel(r,s2); if(!par) continue;
    const in1=ra.rel==='same',in2=rb.rel==='opposite'; // tia trên cát tuyến hướng về đỉnh kia (trong) hay ra xa (ngoài)
    const sg1=Math.sign(cross(t,r)),sg2=Math.sign(cross(t,s2)),opp=sg1!==sg2;
    let name,key,eq;
    if(in1&&in2){name=opp?'so le trong':'trong cùng phía';key=opp?'soletrong':'trongcungphia';eq=opp}
    else if(!in1&&!in2){name=opp?'so le ngoài':'ngoài cùng phía';key=opp?'solengoai':'ngoaicungphia';eq=opp}
    else {name=opp?'bù nhau (một trong, một ngoài, khác phía)':'đồng vị';key=opp?'bunhau':'dongvi';eq=!opp}
    return set(name,key,'hai góc '+name+' (cát tuyến '+v1+v2+', hai cạnh còn lại song song) nên '+(eq?'bằng nhau':'bù nhau (tổng 180°)'));
  }
  const pp=[];for(let i=0;i<2;i++)for(let j=0;j<2;j++){const r=rayRel(R1[i],R2[j]);if(r&&!pp.some(q=>q.i===i||q.j===j))pp.push({i,j,rel:r.rel})}
  if(pp.length===2){const eq=pp[0].rel===pp[1].rel;return set('hai cặp cạnh song song','canhsong','hai góc có hai cặp cạnh tương ứng song song '+(eq?'(cùng chiều hoặc cùng ngược chiều) nên bằng nhau':'(một cặp cùng chiều, một cặp ngược chiều) nên bù nhau'))}
  // cùng chắn cung: chung hai đầu mút dây cung
  const e1=[a1,c1].slice().sort().join(),e2=[a2,c2].slice().sort().join();
  if(e1===e2){const cy=F.cyclic(pts,[v1,v2,a1,c1]);
    if(cy.ok){const sm=F.sameSide(pts,v1,v2,[a1,c1]).ok;return set(sm?'cùng chắn cung':'chắn hai cung bù',sm?'chancung':'chancungbu',sm?'hai góc nội tiếp cùng chắn cung '+a1+c1+' (đồng viên, cùng phía dây '+a1+c1+') nên bằng nhau':'hai góc nội tiếp chắn dây '+a1+c1+' từ hai phía (tứ giác nội tiếp) nên BÙ nhau, không bằng nhau')}
    return set('không cùng chắn cung','khongchancung','hai góc chung dây '+a1+c1+' nhưng '+v1+', '+v2+', '+a1+', '+c1+' KHÔNG đồng viên nên KHÔNG phải hai góc nội tiếp cùng chắn một cung');
  }
  return set('không nhận dạng được quan hệ hình học trực tiếp','khac','hai góc khác đỉnh, không có cặp cạnh song song/cát tuyến chung/chung dây cung');
};
// ------------------------------------------------------------------ đồng viên có giải thích; đường tròn đường kính pq
F.cyclic=function(pts,names){
  const deg=F.degenerateTriples(pts,names),out={names:names.slice(),degenerateTriples:deg};
  if(deg.length&&deg.some(d=>d.level==='exact')){ const d=deg.find(x=>x.level==='exact'); out.ok=false;out.level='no';out.reason='degenerate';
    out.explain='KHÔNG đồng viên: ba điểm '+d.points.join(',')+' thẳng hàng (thứ tự '+d.points.join('-')+') nên không thể cùng nằm trên một đường tròn'+(names.length===4?'; '+names.join('')+' cũng KHÔNG phải một tứ giác':'')+'.'; return out }
  // tam giác cơ sở: chọn bộ ba "khoẻ" nhất (diện tích lớn so với cạnh dài nhất²) để đường tròn qua chúng không bị méo; không lấy bộ ba đầu tiên (có thể gần thẳng hàng)
  let base=null,bestQ=-1;for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)for(let k=j+1;k<names.length;k++){ if(F.orient(pts,names[i],names[j],names[k]).level!=='no') continue;
    const A=P(pts,names[i]),B=P(pts,names[j]),C=P(pts,names[k]),u=sub(B,A),v=sub(C,A),w=sub(C,B),L=Math.max(u[0]*u[0]+u[1]*u[1],v[0]*v[0]+v[1]*v[1],w[0]*w[0]+w[1]*w[1]),q=Math.abs(cross(u,v))/(L+1e-300);if(q>bestQ){bestQ=q;base=[names[i],names[j],names[k]]}}
  if(!base){out.ok=false;out.level='no';out.explain='Các điểm thẳng hàng hoặc chưa đủ ba điểm phân biệt, không có đường tròn.';return out}
  const C=circle3(pts,base[0],base[1],base[2]),off=[];let worst=0;
  for(const n of names){const p=P(pts,n),dv=Math.abs(H(p[0]-C.c[0],p[1]-C.c[1])-C.r)/C.r;worst=Math.max(worst,dv);if(cls(dv)==='no')off.push({name:n,dev:dv})}
  out.level=cls(worst);out.ok=out.level!=='no';out.dev=worst;out.center=C.c;out.radius=C.r;out.off=off;out.through=base;
  if(out.ok){out.explain='Các điểm '+names.join(',')+' đồng viên ('+out.level+(out.level==='approx'?', CHỈ GẦN ĐÚNG trong bản vẽ — đừng dùng làm giả thiết':'')+').';return out}
  // tập con đồng viên lớn nhất, để gợi ý cách nói đúng
  let best=[];for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)for(let k=j+1;k<names.length;k++){ if(F.orient(pts,names[i],names[j],names[k]).level!=='no') continue;
    const c=circle3(pts,names[i],names[j],names[k]),mem=names.filter(n=>{const p=P(pts,n);return cls(Math.abs(H(p[0]-c.c[0],p[1]-c.c[1])-c.r)/c.r)!=='no'}); if(mem.length>best.length) best=mem }
  out.largestConcyclic=best; const odd=names.filter(n=>!best.includes(n));
  out.explain='KHÔNG đồng viên. '+(best.length>=3&&odd.length?('Chỉ {'+best.join(',')+'} đồng viên với nhau; '+odd.join(', ')+' KHÔNG thuộc đường tròn qua chúng.'):('Các điểm '+off.map(o=>o.name).join(',')+' không nằm trên đường tròn qua '+base.join(',')+'.'));return out};
F.degenerateTriples=function(pts,names){const out=[];for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)for(let k=j+1;k<names.length;k++){const o=F.orient(pts,names[i],names[j],names[k]);
  if(o.level!=='no'){const ord=F.order(pts,[names[i],names[j],names[k]]);out.push({points:ord.actual||[names[i],names[j],names[k]],level:o.level})}}return out};
F.diameter=function(pts,pq,names){
  const [p,q]=pq,on=[],off=[];
  for(const x of names){ if(x===p||x===q){on.push(x);continue}
    const inf=F.angleInfo(pts,p,x,q); if(inf.valid&&!inf.straight&&cls(Math.abs(Math.cos(inf.deg*Math.PI/180)))!=='no'){on.push(x)} else off.push({name:x,angle:inf.deg}) }
  const c=mid2(P(pts,p),P(pts,q));
  return {ok:off.length===0,on,off,center:c,radius:len(sub(P(pts,p),P(pts,q)))/2,
    explain:off.length?('KHÔNG cùng thuộc đường tròn đường kính '+p+q+': '+off.map(o=>o.name+' (∠'+p+o.name+q+' = '+(o.angle==null?'?':o.angle.toFixed(2)+'°')+' ≠ 90°)').join('; ')):('Mọi điểm '+names.join(',')+' thuộc đường tròn đường kính '+p+q+' (∠'+p+'X'+q+' = 90°).')}};
// ------------------------------------------------------------------ đồng dạng/bằng nhau: có ĐÚNG THỨ TỰ đỉnh không, thứ tự đúng là gì
const PERM3=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
F.similarBest=function(pts,T1,T2){
  const t1=F.triangle(pts,T1),t2=F.triangle(pts,T2);
  if(t1.degenerate||t2.degenerate) return {ok:false,claimedOk:false,degenerate:true,explain:'Tam giác '+(t1.degenerate?nm(T1):nm(T2))+' suy biến: '+(t1.degenerate?t1.explain:t2.explain)};
  const good=[];for(const p of PERM3){const T2p=p.map(i=>T2[i]),r=F.similar(pts,T1,T2p);if(r.ok)good.push({order:T2p,map:T1.map((x,i)=>x+'↔'+T2p[i]).join(', '),ratio:r.ratio[0],level:r.level,sameOrientation:r.sameOrientation})}
  const claimed=F.similar(pts,T1,T2),out={claimedOk:claimed.ok,ok:claimed.ok,level:claimed.level,correct:good,ratio:claimed.ratio};
  if(claimed.ok){out.explain='△'+nm(T1)+' ~ △'+nm(T2)+' ĐÚNG theo thứ tự đỉnh ('+T1.map((x,i)=>x+'↔'+T2[i]).join(', ')+'), tỉ số '+claimed.ratio[0].toFixed(4)+'.';return out}
  if(good.length){const g=good[0];out.explain='△'+nm(T1)+' ~ △'+nm(T2)+' SAI về thứ tự đỉnh. Hai tam giác ĐỒNG DẠNG nhưng đúng phải là △'+nm(T1)+' ~ △'+nm(g.order)+' ('+g.map+'), tỉ số '+g.ratio.toFixed(4)+'. Các cặp cạnh tỉ lệ: '+T1[0]+T1[1]+'/'+g.order[0]+g.order[1]+' = '+T1[1]+T1[2]+'/'+g.order[1]+g.order[2]+' = '+T1[2]+T1[0]+'/'+g.order[2]+g.order[0]+'.';out.fix={similar:[T1,g.order]};return out}
  out.explain='△'+nm(T1)+' và △'+nm(T2)+' KHÔNG đồng dạng theo bất kỳ thứ tự đỉnh nào ('+claimed.explain.replace(/^Tam giác [A-Z0-9']+ KHÔNG đồng dạng [A-Z0-9']+/,'').trim()+').';return out};
// ------------------------------------------------------------------ biểu thức độ dài: AE*BC, MN/BD, HC/2, (EC-AC)/EC, 1-AC/EC ... ; kiểm tra theo CHUỖI đẳng thức
const NAMEPAT="[A-Z][0-9']*";
function tokExpr(s){
  s=s.replace(/\s+/g,'').replace(/[·×]/g,'*').replace(/:/g,'/').replace(/[−–]/g,'-'); const re=new RegExp("(\\d+(?:\\.\\d+)?)|S\\(((?:"+NAMEPAT+"){3,})\\)|\\[((?:"+NAMEPAT+"){3,})\\]|("+NAMEPAT+")("+NAMEPAT+")|([*\\/+\\-()])","y"),T=[],nmRe=new RegExp(NAMEPAT,'g');let pos=0;
  while(pos<s.length){re.lastIndex=pos;const m=re.exec(s);if(!m)throw new Error('không đọc được biểu thức: '+s);pos=re.lastIndex;
    if(m[1]!==undefined)T.push({t:'num',v:parseFloat(m[1])});else if(m[2]!==undefined||m[3]!==undefined)T.push({t:'area',v:(m[2]||m[3]).match(nmRe)});else if(m[4]!==undefined)T.push({t:'seg',a:m[4],b:m[5]});else T.push({t:'op',v:m[6]})}
  return T}
function parseExpr(s){ const T=tokExpr(s);let i=0; const pk=()=>T[i],eat=()=>T[i++];
  const isOp=v=>pk()&&pk().t==='op'&&pk().v===v;
  function expr(){let l=term();while(isOp('+')||isOp('-')){const o=eat().v,r=term();l={k:'bin',op:o,l,r}}return l}
  function term(){let l=fac();while(true){if(isOp('*')||isOp('/')){const o=eat().v,r=fac();l={k:'bin',op:o,l,r}}else if(pk()&&(pk().t==='seg'||pk().t==='num'||pk().t==='area'||isOp('('))){const r=fac();l={k:'bin',op:'*',l,r}}else break}return l}
  function fac(){const t=pk();if(!t)throw new Error('biểu thức thiếu vế: '+s);
    if(isOp('-')){eat();return {k:'neg',x:fac()}} if(isOp('+')){eat();return fac()}
    if(isOp('(')){eat();const e=expr();if(!isOp(')'))throw new Error('thiếu dấu ) trong '+s);eat();return e}
    if(t.t==='num'){eat();return {k:'num',v:t.v}} if(t.t==='seg'){eat();return {k:'seg',a:t.a,b:t.b}} if(t.t==='area'){eat();return {k:'area',v:t.v}} throw new Error('không đọc được biểu thức: '+s)}
  const e=expr(); if(i<T.length)throw new Error('thừa ký tự trong biểu thức: '+s); return e}
F.areaOf=function(pts,names){if(names.length<3)throw new Error('diện tích cần ít nhất 3 đỉnh');if(names.length>3){const r=polyCore(pts,names);if(!r.simple)throw new Error('đa giác '+names.join('')+' không đơn (tự cắt hoặc suy biến): không tính được diện tích theo thứ tự đỉnh này')}
  let a2=0;for(let i=0;i<names.length;i++){const p=P(pts,names[i]),q=P(pts,names[(i+1)%names.length]);a2+=cross(p,q)}return Math.abs(a2)/2};
function evalAst(pts,n){switch(n.k){case 'num':return n.v;case 'seg':return F.length(pts,n.a,n.b);case 'area':return F.areaOf(pts,n.v);case 'neg':return -evalAst(pts,n.x);
  default:{const l=evalAst(pts,n.l),r=evalAst(pts,n.r);return n.op==='+'?l+r:(n.op==='-'?l-r:(n.op==='*'?l*r:l/r))}}}
// dạng "tích/thương của các đoạn" (để gợi ý đẳng thức đúng giữa bốn đoạn)
function simpleForm(n,inv,out){out=out||{num:[],den:[],coef:1};inv=!!inv;
  if(n.k==='num'){out.coef=inv?out.coef/n.v:out.coef*n.v;return out}
  if(n.k==='seg'){(inv?out.den:out.num).push([n.a,n.b]);return out}
  if(n.k==='bin'&&(n.op==='*'||n.op==='/')){if(!simpleForm(n.l,inv,out))return null;return simpleForm(n.r,n.op==='/'?!inv:inv,out)}
  return null}
const nearEq=(x,y)=>Math.abs(x-y)/Math.max(Math.abs(x),Math.abs(y),1e-300);
F.exprEq=function(pts,text){
  const parts=text.split('=').map(x=>x.trim()).filter(x=>x.length),A=parts.map(parseExpr),V=A.map(a=>evalAst(pts,a));
  let worst=0,failedAt=-1,failLvl='exact';
  for(let i=1;i<V.length;i++){const d=nearEq(V[i],V[i-1]);if(d>worst)worst=d;if(cls(d)==='no'&&failedAt<0)failedAt=i}
  const lv=failedAt>=0?'no':cls(worst),out={values:V,level:lv,dev:worst,ok:lv!=='no',failedAt};
  out.explain=parts.map((p,i)=>p+' = '+V[i].toFixed(5)).join('  |  ');
  if(failedAt>=0){out.explain+='  → SAI ở bước '+failedAt+': "'+parts[failedAt-1]+' = '+parts[failedAt]+'" ('+V[failedAt-1].toFixed(5)+' ≠ '+V[failedAt].toFixed(5)+')';
    const L=simpleForm(A[failedAt-1]),R=simpleForm(A[failedAt]);
    if(L&&R){const segs=[].concat(L.num,L.den,R.num,R.den);
      if(segs.length===4&&L.coef===1&&R.coef===1){const Ls=segs.map(s=>F.length(pts,s[0],s[1])),nmS=segs.map(s=>s.join('')),ok=[];
        for(const [x,y,z,w] of [[0,1,2,3],[0,2,1,3],[0,3,1,2]]){const p=Ls[x]*Ls[y],q=Ls[z]*Ls[w];if(cls(nearEq(p,q))!=='no')ok.push(nmS[x]+'·'+nmS[y]+' = '+nmS[z]+'·'+nmS[w])}
        out.trueProductsAmong4=ok;out.explain+=ok.length?'. Đẳng thức ĐÚNG giữa bốn đoạn này: '+ok.join(' ; ')+' (suy ra tỉ lệ thức tương ứng).':'. Không có đẳng thức tích nào đúng giữa bốn đoạn này.'}}}
  else out.explain+=lv==='approx'?'  → chỉ GẦN bằng nhau trong bản vẽ (đừng dùng làm giả thiết)':'  → BẰNG NHAU';
  return out};
// ------------------------------------------------------------------ biểu thức góc: ∠CED = 90° - ∠ACB = ∠ABC ; ∠BHM = ∠HKM + ∠HMK ; kiểm theo chuỗi
function evalNum(s){let i=0;const pk=()=>s[i],pr=()=>{let v=md();while(pk()==='+'||pk()==='-'){const o=s[i++],r=md();v=o==='+'?v+r:v-r}return v},
  md=()=>{let v=at();while(true){if(pk()==='*'||pk()==='/'){const o=s[i++],r=at();v=o==='*'?v*r:v/r}else if(pk()==='('||/[0-9.]/.test(pk()||'')){v*=at()}else break}return v},
  at=()=>{if(pk()==='-'){i++;return -at()}if(pk()==='+'){i++;return at()}if(pk()==='('){i++;const v=pr();if(pk()!==')')throw new Error('thiếu )');i++;return v}
    let j=i;while(i<s.length&&/[0-9.]/.test(s[i]))i++;if(j===i)throw new Error('biểu thức góc không hợp lệ: '+s);return parseFloat(s.slice(j,i))};
  const v=pr();if(i<s.length)throw new Error('thừa ký tự: '+s.slice(i));return v}
F.angExprEq=function(pts,text){
  const parts=text.split('=').map(x=>x.trim()).filter(Boolean),V=[],re=new RegExp('∠('+NAMEPAT+')('+NAMEPAT+')('+NAMEPAT+')','g');
  for(const p of parts){let bad=null;const q=p.replace(re,(m,a,v,c)=>{const inf=F.angleInfo(pts,a,v,c);if(!inf.valid&&!bad)bad=inf;return '('+(inf.deg==null?0:inf.deg)+')'}).replace(/°/g,'').replace(/[−–]/g,'-').replace(/[·×]/g,'*').replace(/\s+/g,'');
    if(bad)return {ok:false,degenerate:true,level:'no',explain:'Biểu thức "'+p+'" chứa góc suy biến: '+bad.explain,values:V};
    V.push(evalNum(q))}
  let failedAt=-1,worst=0;for(let i=1;i<V.length;i++){const d=Math.abs(V[i]-V[i-1])/180;worst=Math.max(worst,d);if(cls(d)==='no'&&failedAt<0)failedAt=i}
  const lv=failedAt>=0?'no':cls(worst),ex=parts.map((p,i)=>p+' = '+V[i].toFixed(4)+'°').join('  |  ');
  return {ok:lv!=='no',level:lv,values:V,failedAt,explain:ex+(failedAt>=0?'  → SAI ở bước '+failedAt+': "'+parts[failedAt-1]+' = '+parts[failedAt]+'" ('+V[failedAt-1].toFixed(4)+'° ≠ '+V[failedAt].toFixed(4)+'°)':(lv==='approx'?'  → chỉ GẦN bằng nhau':'  → BẰNG NHAU'))}};
// ------------------------------------------------------------------ tam giác bằng nhau (có kiểm thứ tự đỉnh)
F.congruentBest=function(pts,T1,T2){
  const s=F.similarBest(pts,T1,T2); if(s.degenerate)return {ok:false,claimedOk:false,degenerate:true,explain:s.explain};
  const isCong=r=>r&&cls(Math.abs(r-1))!=='no',good=(s.correct||[]).filter(g=>isCong(g.ratio));
  if(s.claimedOk&&isCong(s.ratio[0]))return {ok:true,claimedOk:true,level:s.level,explain:'△'+nm(T1)+' = △'+nm(T2)+' ĐÚNG theo thứ tự đỉnh ('+T1.map((x,i)=>x+'↔'+T2[i]).join(', ')+').'};
  if(good.length)return {ok:false,claimedOk:false,explain:'△'+nm(T1)+' = △'+nm(T2)+' SAI về thứ tự đỉnh; hai tam giác bằng nhau theo thứ tự △'+nm(T1)+' = △'+nm(good[0].order)+' ('+good[0].map+').',fix:{congruent:[T1,good[0].order]}};
  if(s.claimedOk||(s.correct||[]).length)return {ok:false,claimedOk:false,explain:'△'+nm(T1)+' và △'+nm(T2)+' ĐỒNG DẠNG nhưng KHÔNG bằng nhau (tỉ số '+((s.ratio&&s.ratio[0])||(s.correct[0]&&s.correct[0].ratio)).toFixed(4)+' ≠ 1).'};
  return {ok:false,claimedOk:false,explain:'△'+nm(T1)+' và △'+nm(T2)+' KHÔNG bằng nhau (cũng không đồng dạng).'}};
// ------------------------------------------------------------------ góc ngoài của tam giác: ∠pVq là góc ngoài tại V của △tri ?
F.exterior=function(pts,ang,tri,at){
  const [p,q]=[ang[0],ang[2]],V=ang[1]; at=at||V;
  if(!tri.includes(V)) return {ok:false,explain:'Đỉnh '+V+' không phải đỉnh của tam giác '+nm(tri)+'.'};
  const oth=tri.filter(x=>x!==V),VP=P(pts,V),r=n=>sub(P(pts,n),VP),cand=[];
  for(const [X,Y] of [[oth[0],oth[1]],[oth[1],oth[0]]]) for(const [s,e] of [[p,q],[q,p]]){ // một cạnh = tia VY của tam giác, cạnh kia = tia ĐỐI của tia VX
    const a=rayRel(r(s),r(Y)),b=rayRel(r(e),r(X)); cand.push({X,Y,s,e,sideOK:!!(a&&a.rel==='same'),extOK:!!(b&&b.rel==='opposite')}) }
  const hit=cand.find(c=>c.sideOK&&c.extOK);
  if(hit) return {ok:true,explain:ang3(p,V,q)+' là góc ngoài tại '+V+' của △'+nm(tri)+': tia '+V+hit.s+' trùng cạnh '+V+hit.Y+', tia '+V+hit.e+' là tia ĐỐI của cạnh '+V+hit.X+'. Nó bằng tổng hai góc trong không kề với nó (tại '+hit.X+' và '+hit.Y+').',detail:hit};
  const names=Object.keys(pts),real=[];
  for(const X of oth){const onExt=names.filter(z=>z!==V&&z!==X&&(rayRel(sub(P(pts,z),VP),r(X))||{}).rel==='opposite');real.push('tia đối của '+V+X+': '+(onExt.length?'có '+onExt.join(', '):'KHÔNG có điểm nào trong hình'))}
  const part=cand.find(c=>c.sideOK);
  const why=part?('tia '+V+part.s+' trùng cạnh '+V+part.Y+' của tam giác, nhưng '+part.e+' KHÔNG nằm trên tia đối của '+V+part.X+' ('+part.e+', '+V+', '+part.X+' không thẳng hàng)')
    :('không có cạnh nào của '+ang3(p,V,q)+' trùng với cạnh '+V+oth[0]+' hay '+V+oth[1]+' của tam giác');
  return {ok:false,explain:ang3(p,V,q)+' KHÔNG phải góc ngoài tại '+V+' của △'+nm(tri)+': '+why+'. Góc ngoài tại '+V+' = một cạnh của tam giác + phần KÉO DÀI của cạnh kia. Các tia đối có thể dùng: '+real.join('; ')+'.',candidates:cand}};
// ------------------------------------------------------------------ trung điểm, trung trực, đối xứng, cân
F.isMidpoint=function(pts,m,ab){const A=P(pts,ab[0]),B=P(pts,ab[1]),M=P(pts,m),d=len(sub(M,mid2(A,B)))/(len(sub(A,B))+1e-300);return {ok:cls(d)!=='no',level:cls(d),dev:d,explain:m+(cls(d)==='no'?' KHÔNG phải':' là')+' trung điểm '+ab.join('')+(cls(d)==='no'?' ('+ab[0]+m+'='+F.length(pts,ab[0],m).toFixed(4)+', '+m+ab[1]+'='+F.length(pts,m,ab[1]).toFixed(4)+', '+(F.collinear(pts,[ab[0],m,ab[1]]).level==='no'?'không thẳng hàng':'thẳng hàng')+')':'')}};
F.perpBisector=function(pts,cd,ab){const [c,d]=cd,[a,b]=ab,e1=F.cmpLen(pts,[c,a],[c,b]),e2=F.cmpLen(pts,[d,a],[d,b]);const ok=e1.level!=='no'&&e2.level!=='no'&&!ptEq(pts,c,d);
  return {ok,explain:cd.join('')+(ok?' là':' KHÔNG phải')+' đường trung trực của '+ab.join('')+(ok?'':' ('+c+a+'='+e1.x.toFixed(4)+', '+c+b+'='+e1.y.toFixed(4)+'; '+d+a+'='+e2.x.toFixed(4)+', '+d+b+'='+e2.y.toFixed(4)+')')}};
F.isosceles=function(pts,apex,xy){const r=F.cmpLen(pts,[apex,xy[0]],[apex,xy[1]]),t=F.triangle(pts,[xy[0],apex,xy[1]]);
  return {ok:r.level!=='no'&&!t.degenerate,level:r.level,explain:t.degenerate?('Tam giác '+xy[0]+apex+xy[1]+' suy biến.'):('△'+xy[0]+apex+xy[1]+(r.level!=='no'?' cân tại '+apex:' KHÔNG cân tại '+apex)+' ('+apex+xy[0]+'='+r.x.toFixed(4)+', '+apex+xy[1]+'='+r.y.toFixed(4)+')')}};
F.inside=function(pts,p,poly){const V=poly.map(n=>P(pts,n)),X=P(pts,p);let sgn=0,ok=true,onEdge=null;
  for(let i=0;i<V.length;i++){const a=V[i],b=V[(i+1)%V.length],c=cross(sub(b,a),sub(X,a)),s=Math.abs(c)/(len(sub(b,a))*len(sub(X,a))+1e-300);if(cls(s)==='exact'){onEdge=poly[i]+poly[(i+1)%V.length];continue}const g=c>0?1:-1;if(!sgn)sgn=g;else if(sgn!==g)ok=false}
  return {inside:ok&&!onEdge,onEdge,explain:p+(onEdge?' nằm trên cạnh '+onEdge:(ok?' nằm TRONG ':' nằm NGOÀI ')+nm(poly))}};

// ================================================================== v2 — phần B: khai thác sự thật mở rộng + sổ đăng ký sự thật nguyên tử
const mineV1=F.mine;
function eqLenGroups(pts){ // nhóm các đoạn nối hai điểm có cùng độ dài (chính xác), có cấu trúc
  const names=Object.keys(pts),n=names.length,sc=scaleOf(pts),segs=[];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)segs.push({a:names[i],b:names[j],l:len(sub(pts[names[i]],pts[names[j]]))});
  segs.sort((x,y)=>x.l-y.l);const out=[];let cur=[segs[0]];
  const flush=()=>{if(cur.length>=2&&cur[0].l>1e-9*sc)out.push({pairs:cur.map(s=>[s.a,s.b]),length:cur[0].l})};
  for(let i=1;i<segs.length;i++){if(Math.abs(segs[i].l-cur[cur.length-1].l)/Math.max(segs[i].l,1e-300)<EX)cur.push(segs[i]);else{flush();cur=[segs[i]]}}
  if(segs.length)flush();return out}
function rayClusters(pts,v,names){ // gom các điểm cùng nằm trên một tia xuất phát từ v
  const V=pts[v],cl=[];
  for(const x of names){if(x===v)continue;const u=sub(pts[x],V),l=len(u);if(l<1e-9*scaleOf(pts))continue;const d=[u[0]/l,u[1]/l];
    let c=cl.find(k=>Math.abs(cross(k.dir,d))<EX&&dot(k.dir,d)>0);if(!c){c={dir:d,members:[]};cl.push(c)}c.members.push(x)}
  return cl}
F.mine=function(pts,opts){
  opts=opts||{};const m=mineV1(pts,opts),names=Object.keys(pts),n=names.length,sc=scaleOf(pts);
  m.cocircular=m.cocircular.filter(c=>c.radius<1e3*sc); // ba điểm gần thẳng hàng cho đường tròn khổng lồ: không phải đồng viên thật
  const grp=(a,b)=>{const g=m.collinear.find(g=>g.points.includes(a)&&g.points.includes(b));return g?g.points.slice():[a,b]};
  // 1) bộ ba suy biến (thẳng hàng): TUYỆT ĐỐI không dùng làm tam giác / góc / tứ giác
  m.degenerate=[];for(const g of m.collinear){const p=g.points;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(let k=j+1;k<p.length;k++)m.degenerate.push([p[i],p[j],p[k]])}
  // 2) đường tròn: tâm có tên, đường kính, góc vuông nội tiếp
  m.diameters=[];for(const c of m.cocircular){const cn=names.find(x=>len(sub(pts[x],c.center))<1e-7*sc);c.centerName=cn||null;c.diameters=[];
    for(let i=0;i<c.points.length;i++)for(let j=i+1;j<c.points.length;j++){const a=c.points[i],b=c.points[j];if(Math.abs(len(sub(pts[a],pts[b]))-2*c.radius)<1e-7*c.radius)c.diameters.push([a,b])}
    for(const d of c.diameters)m.diameters.push({circle:c.points,diameter:d,center:c.centerName,others:c.points.filter(x=>x!==d[0]&&x!==d[1])})}
  // 3) góc vuông tại đỉnh có tên
  m.rightAngles=[];for(const pp of m.perpendicular){const A=grp(pp.pairs[0][0],pp.pairs[0][1]),B=grp(pp.pairs[1][0],pp.pairs[1][1]),V=A.find(x=>B.includes(x));
    if(V)m.rightAngles.push({vertex:V,rays:[A.filter(x=>x!==V),B.filter(x=>x!==V)]});else m.rightAngles.push({vertex:null,lines:[A.join(''),B.join('')],note:'vuông góc nhưng giao điểm không có tên'})}
  // 4) cân / tâm cách đều / trung trực (suy từ độ dài bằng nhau có cấu trúc)
  const EL=eqLenGroups(pts);m.isosceles=[];m.equidistant=[];m.perpBisectors=[];const apexOf=new Map();
  for(const g of EL){const adj=new Map();for(const [a,b] of g.pairs){(adj.get(a)||adj.set(a,[]).get(a)).push(b);(adj.get(b)||adj.set(b,[]).get(b)).push(a)}
    for(const [V,L] of adj){ if(L.length<2)continue;
      const okL=[];for(const x of L){if(!okL.length||true)okL.push(x)}
      const nd=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){if(F.orient(pts,L[i],V,L[j]).level==='no'){nd.push([L[i],L[j]]);m.isosceles.push({apex:V,base:[L[i],L[j]],legs:g.length});const k=L[i]<L[j]?L[i]+'|'+L[j]:L[j]+'|'+L[i];(apexOf.get(k)||apexOf.set(k,{base:[L[i],L[j]],apexes:[]}).get(k)).apexes.push(V)}}
      if(L.length>=3){let nondeg=false;for(let i=0;i<L.length&&!nondeg;i++)for(let j=i+1;j<L.length&&!nondeg;j++)for(let k=j+1;k<L.length;k++)if(F.orient(pts,L[i],L[j],L[k]).level==='no'){nondeg=true;break}
        if(nondeg)m.equidistant.push({center:V,points:L.slice().sort(),radius:g.length})} } }
  for(const {base,apexes} of apexOf.values()){ if(apexes.length>=2)m.perpBisectors.push({line:apexes.slice().sort(),of:base});
    else{const mp=m.midpoint.find(q=>q.of.includes(base[0])&&q.of.includes(base[1]));if(mp&&mp.point!==apexes[0])m.perpBisectors.push({line:[apexes[0],mp.point],of:base})} }
  // 5) góc bằng nhau (mỗi góc là một cặp TIA, không phải một bộ ba tên) kèm lý do
  const A=[];for(const v of names){const cl=rayClusters(pts,v,names);for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++){const c=dot(cl[i].dir,cl[j].dir),s=Math.abs(cross(cl[i].dir,cl[j].dir));if(s<EX)continue;
    A.push({v,deg:Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI,rep:[cl[i].members[0],v,cl[j].members[0]],rays:[cl[i].members,cl[j].members]})}}
  A.sort((x,y)=>x.deg-y.deg);m.equalAngles=[];let cur=[A[0]];
  const fl=()=>{if(cur.length>=2){const rel=new Set();for(let i=0;i<cur.length&&i<5;i++)for(let j=i+1;j<cur.length&&j<5;j++){const r=F.angleRel(pts,cur[i].rep,cur[j].rep);rel.add(r.relation)}
      m.equalAngles.push({deg:cur[0].deg,angles:cur.map(x=>x.rep),relations:[...rel]})}};
  for(let i=1;i<A.length;i++){if(Math.abs(A[i].deg-cur[cur.length-1].deg)<1e-6)cur.push(A[i]);else{fl();cur=[A[i]]}} if(A.length)fl();
  m.equalAngles=m.equalAngles.filter(g=>g.angles.length>=2);
  // 6) tam giác đồng dạng (đỉnh xếp theo độ lớn góc tăng dần => vị trí tương ứng chính là phép tương ứng đỉnh ĐÚNG)
  m.similar=[];const maxN=opts.similarMax||16;
  if(n<=maxN){const T=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){if(F.orient(pts,names[i],names[j],names[k]).level!=='no')continue;
      const t=[names[i],names[j],names[k]],ang=[F.angle(pts,t[1],t[0],t[2]),F.angle(pts,t[0],t[1],t[2]),F.angle(pts,t[0],t[2],t[1])],ord=[0,1,2].sort((x,y)=>ang[x]-ang[y]);
      T.push({v:ord.map(q=>t[q]),a:ord.map(q=>ang[q]),per:F.length(pts,t[0],t[1])+F.length(pts,t[1],t[2])+F.length(pts,t[0],t[2])})}
    T.sort((x,y)=>x.a[0]-y.a[0]||x.a[1]-y.a[1]);let c=[T[0]];
    const flT=()=>{if(c.length>=2){const base=c[0];const grp=c.filter(x=>Math.abs(x.a[0]-base.a[0])<1e-6&&Math.abs(x.a[1]-base.a[1])<1e-6);if(grp.length>=2)m.similar.push({triangles:grp.map(x=>x.v),congruent:grp.every(x=>Math.abs(x.per-base.per)<1e-7*base.per)})}};
    for(let i=1;i<T.length;i++){if(Math.abs(T[i].a[0]-c[c.length-1].a[0])<1e-6)c.push(T[i]);else{flT();c=[T[i]]}} if(T.length)flT();
    // một cụm theo góc nhỏ nhất có thể gộp nhiều lớp đồng dạng: tách theo góc thứ hai
    const split=[];for(const g of m.similar){const rest=g.triangles.slice(),done=[];while(rest.length){const f=rest.shift(),fa=F.angle(pts,f[1],f[0],f[2]);const sm=[f];for(let i=rest.length-1;i>=0;i--){const x=rest[i];if(Math.abs(F.angle(pts,x[1],x[0],x[2])-fa)<1e-6&&Math.abs(F.angle(pts,x[0],x[1],x[2])-F.angle(pts,f[0],f[1],f[2]))<1e-6){sm.push(x);rest.splice(i,1)}}if(sm.length>=2)done.push(sm)}for(const d of done)split.push({triangles:d,congruent:g.congruent})}
    m.similar=split.length?split:m.similar}
  // 7) đồng quy tại điểm KHÔNG có tên (giữa các đường thẳng có ≥3 điểm)
  m.concurrent=[];const LN=m.collinear.filter(g=>g.points.length>=3);
  for(let i=0;i<LN.length;i++)for(let j=i+1;j<LN.length;j++){const X=lineInterPts(pts,LN[i].points,LN[j].points);if(!X)continue;if(names.some(q=>len(sub(pts[q],X))<1e-7*sc))continue;
    for(let k=j+1;k<LN.length;k++){const a=pts[LN[k].points[0]],b=pts[LN[k].points[LN[k].points.length-1]];if(Math.abs(cross(sub(b,a),sub(X,a)))/(len(sub(b,a))*sc)<EX)m.concurrent.push({lines:[LN[i].points.join(''),LN[j].points.join(''),LN[k].points.join('')],at:X})}}
  return m};
function lineInterPts(pts,g1,g2){const a=pts[g1[0]],b=pts[g1[g1.length-1]],c=pts[g2[0]],d=pts[g2[g2.length-1]],r=sub(b,a),s=sub(d,c),den=cross(r,s);if(Math.abs(den)<1e-12*(len(r)*len(s)+1e-300))return null;const t=cross(sub(c,a),s)/den;return [a[0]+r[0]*t,a[1]+r[1]*t]}
// ------------------------------------------------------------------ sổ đăng ký sự thật NGUYÊN TỬ: mỗi sự thật = (loại, bộ đối số) + hàm đánh giá trên một bản đồ điểm bất kỳ
F.facts=function(pts,opts){
  const m=F.mine(pts,opts),f=[];
  for(const g of m.collinear){const p=g.points;for(let j=2;j<p.length;j++)f.push({k:'col',a:[p[0],p[1],p[j]]});for(let i=0;i+2<p.length;i++)f.push({k:'order',a:[p[i],p[i+1],p[i+2]]})}
  for(const c of m.cocircular){const p=c.points;for(let j=3;j<p.length;j++)f.push({k:'cyc',a:[p[0],p[1],p[2],p[j]]})}
  for(const q of m.parallel)f.push({k:'par',a:q.pairs});for(const q of m.perpendicular)f.push({k:'perp',a:q.pairs});
  for(const q of m.equalLen){const sg=q.segments;}
  for(const g of eqLenGroups(pts)){for(let i=0;i+1<g.pairs.length;i++)f.push({k:'eqlen',a:[g.pairs[i],g.pairs[i+1]]})}
  for(const q of m.midpoint)f.push({k:'mid',a:[q.point,q.of]});
  for(const g of m.equalAngles){for(let i=0;i+1<g.angles.length;i++)f.push({k:'eqang',a:[g.angles[i],g.angles[i+1]]})}
  for(const g of m.similar){const b=g.triangles[0];for(let i=1;i<g.triangles.length;i++)f.push({k:'sim',a:[b,g.triangles[i]]})}
  for(const h of (F._factHooks||[]))h(m,f);
  return f};
F.evalFact=function(pts,fact){
  try{const a=fact.a;switch(fact.k){
    case 'col':{const o=F.orient(pts,a[0],a[1],a[2]);return {level:o.level,dev:o.sin}}
    case 'order':{const o=F.between(pts,a[0],a[1],a[2]);return {level:o.collinear?(o.between?o.level:'no'):'no',dev:0}}
    case 'cyc':{const r=F.cyclic(pts,a);return {level:r.level||'no',dev:r.dev||0}}
    case 'par':{const r=F.parallel(pts,a[0],a[1]);return {level:r.level,dev:r.dev}}
    case 'perp':{const r=F.perpendicular(pts,a[0],a[1]);return {level:r.level,dev:r.dev}}
    case 'eqlen':{const r=F.cmpLen(pts,a[0],a[1]);return {level:r.level,dev:r.rel}}
    case 'mid':{const r=F.isMidpoint(pts,a[0],a[1]);return {level:r.level,dev:r.dev}}
    case 'eqang':{const x=F.angleInfo(pts,...a[0]),y=F.angleInfo(pts,...a[1]);if(!x.valid||!y.valid)return {level:((x.degenerate&&x.level==='approx')||(y.degenerate&&y.level==='approx'))?'inconclusive':'no',dev:1};const d=Math.abs(x.deg-y.deg)/180;return {level:cls(d),dev:d}}
    case 'sim':{const r=F.similar(pts,a[0],a[1]);return {level:r.level||'no',dev:0}}
    default:if(F._eval&&F._eval[fact.k])return F._eval[fact.k](pts,fact);return {level:'no',dev:1}}}catch(e){return {level:'no',dev:1,error:String(e.message||e)}}};
// phân loại sự thật theo nhiều bản vẽ cùng một cấu hình (tự do được nhiễu loạn): luôn đúng (thuộc cấu hình) hay chỉ trùng hợp ở một bản vẽ
F.generic=function(instances,opts){
  opts=opts||{};const base=instances[0],facts=F.facts(base,opts),out=[],same=instances.map((I,i)=>i===0||!F.sameConfig||F.sameConfig(base,I));
  out.sameConfigInstances=same.filter(Boolean).length;out.otherConfigInstances=same.filter(x=>!x).length;
  for(const f of facts){let ok=0,bad=0,inc=0,okS=0,badS=0,nS=0;
    instances.forEach((I,idx)=>{const e=F.evalFact(I,f);if(e.level==='inconclusive'){inc++;return}const good=e.level==='exact';good?ok++:bad++;if(same[idx]){nS++;good?okS++:badS++}});
    const generic=bad===0,config=bad>0&&badS===0&&nS>=3;
    out.push({k:f.k,a:f.a,holds:ok,of:ok+bad,inconclusive:inc,holdsSame:okS,ofSame:nS,generic,configDependent:config,accidental:!generic&&!config,level:generic?'generic':(config?'config':'accidental')})}
  return out};
// so sánh sự thật của hai bản vẽ (dùng để kiểm tra một thay đổi thế hình có làm mất/đẻ thêm tính chất không)
F.diffFacts=function(before,after,opts){
  const fb=F.facts(before,opts),fa=F.facts(after,opts),lost=[],gained=[];
  for(const f of fb){if(F.evalFact(before,f).level!=='exact')continue;const e=F.evalFact(after,f);if(e.level!=='exact')lost.push({k:f.k,a:f.a,nowLevel:e.level})}
  for(const f of fa){const e=F.evalFact(before,f);if(e.level==='no')gained.push({k:f.k,a:f.a})}
  return {lost,gained,before:fb.length,after:fa.length}};

// ================================================================== v2 — phần C: kiểm tra khẳng định, cú pháp khẳng định, API kiểu MCP, bản đọc hình
const lineAngle=(pts,p,q)=>{const u=sub(P(pts,p[1]),P(pts,p[0])),v=sub(P(pts,q[1]),P(pts,q[0])),a=Math.acos(Math.min(1,Math.abs(dot(u,v))/(len(u)*len(v)+1e-300)))*180/Math.PI;return a};
const segNames=tok=>{const m=tok.match(new RegExp('^('+NAMEPAT+')('+NAMEPAT+')$'));if(!m)throw new Error('không đọc được đoạn '+tok);return [m[1],m[2]]};
function V(ok,level,explain,extra){ // chuẩn hóa kết quả: ok CHỈ true khi đúng chính xác; gần đúng KHÔNG được coi là đúng
  const lv=level||(ok?'exact':'no');let verdict=ok?'ĐÚNG':'SAI',okk=!!ok;
  if(ok&&lv==='approx'){verdict='GẦN ĐÚNG';okk=false}
  const r={ok:okk,verdict,level:lv,explain};if(extra)Object.assign(r,extra);return r}
const relKey=s=>{if(!s)return null;const k=String(s).toLowerCase().trim();return REL_KEYS[k]||REL_KEYS[s]||k};
F.check=function(pts,c){const r=checkCore(pts,c);if(r&&r.degenerate&&r.ok===false)r.verdict='SUY BIẾN';return r};
function checkCore(pts,c){
  const need=[].concat(c.names||[],c.a&&Array.isArray(c.a)?c.a.flat(2):[],c.b&&Array.isArray(c.b)?c.b.flat(2):[],c.line?[].concat(c.line):[],c.of?[].concat(c.of):[],c.apex?[c.apex]:[],c.base||[],c.poly||[],c.tri||[],c.ang||[],c.lines?c.lines.flat():[],c.point?[c.point]:[],c.pq||[]).filter(x=>typeof x==='string'&&/^[A-Z]/.test(x));
  const miss=[...new Set(need.filter(x=>!pts[x]))];if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
  try{switch(c.type){
    case 'polygon':case 'quad':case 'convex_polygon':{const r=F.polygon(pts,c.names),dg=F.degenerateTriples(pts,c.names).filter(d=>d.level==='exact'),what=c.names.length===4?'tứ giác':'đa giác',need=c.type==='convex_polygon';
      if(dg.length)return V(false,'no','KHÔNG phải '+what+' '+nm(c.names)+': các điểm '+dg.map(d=>d.points.join('-')).join('; ')+' thẳng hàng (suy biến). '+r.explain,{detail:r,degenerate:true});
      if(!r.simple)return V(false,'no',r.explain,{detail:r});
      const al=r.alternatives||{},cv=al.convex||[];
      if(r.convex)return V(true,null,what+' '+nm(c.names)+' hợp lệ và LỒI.',{detail:r,convex:true});
      const ex=what+' '+nm(c.names)+' hợp lệ nhưng LÕM (đỉnh lõm: '+((r.reflex&&r.reflex.join(','))||'có')+'): không thể là tứ giác nội tiếp. '+(cv.length?'Thứ tự lồi: '+cv.join(', ')+'.':'KHÔNG có thứ tự nào của các điểm này tạo '+what+' lồi.');
      return V(!need,need?'no':null,ex,{detail:r,convex:false,warn:'LÕM'})}
    case 'triangle':{const t=F.triangle(pts,c.names);return V(!t.degenerate,null,t.explain,{detail:t,degenerate:!!t.degenerate})}
    case 'collinear':{const r=F.collinear(pts,c.names);return V(r.level!=='no',r.level,'Các điểm '+c.names.join(',')+(r.level!=='no'?' thẳng hàng ('+r.level+')'+(r.level==='approx'?' — CHỈ GẦN ĐÚNG trong bản vẽ':''):' KHÔNG thẳng hàng (độ lệch '+r.dev.toExponential(2)+')'))}
    case 'order':{const r=F.order(pts,c.names);return V(r.collinear&&r.matches,r.level,!r.collinear?'Không thẳng hàng.':(r.matches?'Thứ tự '+c.names.join('-')+' đúng.':'SAI thứ tự. Thứ tự đúng trên đường thẳng: '+r.actual.join('-')+' (không phải '+c.names.join('-')+').'),r.collinear?{actual:r.actual}:null)}
    case 'between':{const r=F.between(pts,c.names[0],c.names[1],c.names[2]);const ord=F.order(pts,c.names);
      return V(r.collinear&&r.between,r.level,c.names[1]+(r.collinear&&r.between?' nằm giữa ':' KHÔNG nằm giữa ')+c.names[0]+' và '+c.names[2]+(r.collinear?(r.between?'':'. Thứ tự đúng: '+ord.actual.join('-')):'. (Ba điểm không thẳng hàng)'),r.collinear?{actual:ord.actual}:null)}
    case 'cyclic':{const r=F.cyclic(pts,c.names);return V(r.ok,r.level,r.explain,{detail:{center:r.center,radius:r.radius,largestConcyclic:r.largestConcyclic,degenerateTriples:r.degenerateTriples}})}
    case 'diameter':{const r=F.diameter(pts,c.pq||c.a,c.names);return V(r.ok,r.ok?'exact':'no',r.explain,{detail:{on:r.on,off:r.off}})}
    case 'parallel':{const r=F.parallel(pts,c.a,c.b),a=lineAngle(pts,c.a,c.b);return V(r.level!=='no',r.level,c.a.join('')+(r.level!=='no'?' // ':' KHÔNG // ')+c.b.join('')+' (góc giữa hai đường = '+a.toFixed(4)+'°)'+(r.level==='approx'?' — CHỈ GẦN song song trong bản vẽ':''))}
    case 'perp':{const r=F.perpendicular(pts,c.a,c.b),a=lineAngle(pts,c.a,c.b);return V(r.level!=='no',r.level,c.a.join('')+(r.level!=='no'?' ⟂ ':' KHÔNG ⟂ ')+c.b.join('')+' (góc giữa hai đường = '+a.toFixed(4)+'°)'+(r.level==='approx'?' — CHỈ GẦN vuông trong bản vẽ':''))}
    case 'concurrent':{const r=F.concurrent(pts,c.lines);return V(r.ok,r.level,'Các đường '+c.lines.map(l=>l.join('')).join(', ')+(r.ok?' đồng quy ('+r.level+')':' KHÔNG đồng quy'))}
    case 'similar':{const r=F.similarBest(pts,c.a,c.b);return V(r.claimedOk,r.level,r.explain,{fix:r.fix,correct:r.correct,degenerate:!!r.degenerate})}
    case 'len':{const r=F.cmpLen(pts,c.a,c.b),want=c.rel||'=';let ok=want==='<'?r.rel_sym==='<':(want==='>'?r.rel_sym==='>':r.level!=='no');
      if((want==='<'||want==='>')&&r.level==='approx')return V(false,'approx',c.a.join('')+' và '+c.b.join('')+' gần BẰNG nhau trong bản vẽ ('+r.x.toFixed(4)+' và '+r.y.toFixed(4)+'): KHÔNG thể khẳng định '+c.a.join('')+' '+want+' '+c.b.join('')+' từ hình.');
      return V(ok,want==='='?r.level:'exact',c.a.join('')+' '+r.rel_sym+' '+c.b.join('')+' trong hình ('+r.x.toFixed(4)+' và '+r.y.toFixed(4)+')'+(want==='='&&r.level==='approx'?' — CHỈ GẦN bằng nhau':''))}
    case 'angexpr':{const r=F.angExprEq(pts,c.text);return V(r.ok,r.level,r.explain,{values:r.values,degenerate:!!r.degenerate})}
    case 'congruent':{const r=F.congruentBest(pts,c.a,c.b);return V(r.claimedOk,r.level,r.explain,{fix:r.fix,degenerate:!!r.degenerate})}
    case 'expr':{const r=F.exprEq(pts,c.text);return V(r.ok,r.level,r.explain,{values:r.values,trueProductsAmong4:r.trueProductsAmong4})}
    case 'angle':{const r=F.angleInfo(pts,...c.names);if(c.value==null)return V(r.valid,r.valid?'exact':'no',r.explain,{deg:r.deg,degenerate:!r.valid&&r.degenerate});
      if(!r.valid)return V(false,'no',r.explain+' Không thể có '+ang3(...c.names)+' = '+c.value+'°.',{deg:r.deg,degenerate:true});
      const d=Math.abs(r.deg-c.value)/180,lv=cls(d);return V(lv!=='no',lv,ang3(...c.names)+' = '+r.deg.toFixed(4)+'°'+(lv!=='no'?(lv==='approx'?' — CHỈ GẦN '+c.value+'° trong bản vẽ':' = '+c.value+'° ĐÚNG'):' ≠ '+c.value+'°'),{deg:r.deg})}
    case 'right':{const r=F.angleInfo(pts,...c.names);if(!r.valid)return V(false,'no',r.explain,{degenerate:true});const lv=cls(Math.abs(Math.cos(r.deg*Math.PI/180)));return V(lv!=='no',lv,ang3(...c.names)+' = '+r.deg.toFixed(4)+'°'+(lv==='exact'?' = 90° ĐÚNG':(lv==='approx'?' — CHỈ GẦN vuông trong bản vẽ':' ≠ 90° (KHÔNG vuông)')),{deg:r.deg})}
    case 'angle_eq':{const x=F.angleInfo(pts,...c.a),y=F.angleInfo(pts,...c.b);
      if(!x.valid||!y.valid)return V(false,'no','Có góc suy biến: '+[!x.valid?x.explain:null,!y.valid?y.explain:null].filter(Boolean).join(' '),{degenerate:true});
      const d=Math.abs(x.deg-y.deg)/180,lv=cls(d),rel=F.angleRel(pts,c.a,c.b);
      return V(lv!=='no',lv,ang3(...c.a)+' = '+x.deg.toFixed(4)+'°, '+ang3(...c.b)+' = '+y.deg.toFixed(4)+'° → '+(lv==='exact'?'BẰNG NHAU':(lv==='approx'?'chỉ GẦN bằng nhau trong bản vẽ':'KHÔNG bằng nhau'))+(rel.why&&rel.key!=='khac'?'. Quan hệ: '+rel.why:''),{relation:rel.relation})}
    case 'angle_rel':{const r=F.angleRel(pts,c.a,c.b),want=relKey(c.rel);
      if(r.key==='degenerate')return V(false,'no',r.explain,{degenerate:true});
      let ok=want==='equal'?r.equal!=='no':(r.key===want);
      if(!ok&&want==='dongvi'&&r.key==='canhsong')ok=true;
      return V(ok,ok?(r.equal==='no'&&r.supplementary!=='no'?'exact':(r.equal||'exact')):'no',(ok?'ĐÚNG: ':'SAI: ')+(c.rel?('quan hệ "'+c.rel+'" — '):'')+r.explain,{relation:r.relation,actualRelation:r.key,equal:r.equal,supplementary:r.supplementary})}
    case 'exterior':{const r=F.exterior(pts,c.ang,c.tri,c.at);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'midpoint':{const r=F.isMidpoint(pts,c.point,c.of);return V(r.ok,r.level,r.explain)}
    case 'perpbis':{const r=F.perpBisector(pts,c.line,c.of);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'isosceles':{const r=F.isosceles(pts,c.apex,c.base);return V(r.ok,r.level,r.explain)}
    case 'sameside':{const r=F.sameSide(pts,c.a[0],c.a[1],c.line);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'inside':{const r=F.inside(pts,c.point,c.poly);return V(r.inside,r.inside?'exact':'no',r.explain)}
    case 'quadtype':{const q=F.quadType(pts,c.names),ok=q.types.includes(c.kind);return V(ok,ok?'exact':'no',ok?c.names.join('')+' là '+c.kind:c.names.join('')+(q.polygon.simple&&q.polygon.convex?' KHÔNG phải '+c.kind+' (loại thực tế: '+(q.types.join(', ')||'tứ giác thường')+')':': '+q.polygon.explain))}
    default:return {ok:null,verdict:'KHÔNG HỖ TRỢ',explain:'Loại khẳng định chưa hỗ trợ: '+c.type};
  }}catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}}
// ------------------------------------------------------------------ cú pháp khẳng định gọn (AI hoặc người đều viết được)
//  cquad A B C D (lồi) | col A B C | order B K M | between B M K (M giữa B,K) | tri A B C | quad H M C F | cyc A M H D C | diam H C : A M D
//  par A M | B C | perp A M | E D | sim E D C ~ A B C | len AB < CD | eq MN/BD = DN/ED | ang H C F [= 90] | ang A E H = ang C E D
//  angx ∠CED = 90° - ∠ACB = ∠ABC | cong E H A ~ E H M | angrel A E H ~ C E D : doidinh | ext B H M of K H M | mid N A M | perpbis E D | A M | iso H : K M | sameside A C | H D | inside P : A B C | right A V C
F.parse=function(text){
  const s=String(text).trim(),sp=x=>x.trim().split(/\s+/).filter(Boolean),kw=sp(s)[0].toLowerCase(),rest=s.slice(s.search(/\s|$/)).trim();
  switch(kw){
    case 'col':case 'collinear':return {type:'collinear',names:sp(rest)};
    case 'order':return {type:'order',names:sp(rest)};
    case 'between':return {type:'between',names:sp(rest)};
    case 'tri':case 'triangle':return {type:'triangle',names:sp(rest)};
    case 'quad':case 'poly':case 'polygon':return {type:'polygon',names:sp(rest)};
    case 'cquad':case 'convex':return {type:'convex_polygon',names:sp(rest)};
    case 'cyc':case 'cyclic':return {type:'cyclic',names:sp(rest)};
    case 'diam':{const [a,b]=rest.split(':');return {type:'diameter',pq:sp(a),names:sp(b)}}
    case 'par':case 'perp':{const [a,b]=rest.split('|');return {type:kw==='par'?'parallel':'perp',a:sp(a),b:sp(b)}}
    case 'conc':return {type:'concurrent',lines:rest.split('|').map(sp)};
    case 'sim':{const [a,b]=rest.split('~');return {type:'similar',a:sp(a),b:sp(b)}}
    case 'len':{const m=rest.match(/^(\S+)\s*(<|>|=)\s*(\S+)$/);return {type:'len',a:segNames(m[1]),b:segNames(m[3]),rel:m[2]}}
    case 'eq':return {type:'expr',text:rest};
    case 'ang':{const mm=rest.match(/^(.*?)=\s*ang\s+(.*)$/i);if(mm)return {type:'angle_eq',a:sp(mm[1]),b:sp(mm[2])};const m2=rest.match(/^(.*?)=\s*([\d.]+)$/);return m2?{type:'angle',names:sp(m2[1]),value:parseFloat(m2[2])}:{type:'angle',names:sp(rest)}}
    case 'right':return {type:'right',names:sp(rest)};
    case 'angx':return {type:'angexpr',text:rest};
    case 'cong':{const [a,b]=rest.split('~');return {type:'congruent',a:sp(a),b:sp(b)}}
    case 'angrel':{const [ab,rel]=rest.split(':'),[a,b]=ab.split('~');return {type:'angle_rel',a:sp(a),b:sp(b),rel:(rel||'equal').trim()}}
    case 'ext':{const m=rest.match(/^(.*?)\s+of\s+(.*)$/i);const t=sp(m[2]);return {type:'exterior',ang:sp(m[1]),tri:t,at:sp(m[1])[1]}}
    case 'mid':{const t=sp(rest);return {type:'midpoint',point:t[0],of:[t[1],t[2]]}}
    case 'perpbis':{const [a,b]=rest.split('|');return {type:'perpbis',line:sp(a),of:sp(b)}}
    case 'iso':{const [a,b]=rest.split(':');return {type:'isosceles',apex:sp(a)[0],base:sp(b)}}
    case 'sameside':{const [a,b]=rest.split('|');return {type:'sameside',a:sp(a),line:sp(b)}}
    case 'inside':{const [a,b]=rest.split(':');return {type:'inside',point:sp(a)[0],poly:sp(b)}}
    default:throw new Error('không hiểu khẳng định: '+s)}};
F.checkText=function(pts,text){let c;try{c=F.parse(text)}catch(e){return {claim:text,ok:null,verdict:'LỖI CÚ PHÁP',explain:String(e.message)}}const r=F.check(pts,c);r.claim=text;return r};
// kiểm tra qua nhiều bản vẽ của cùng cấu hình: luôn đúng hay chỉ trùng hợp?
F.checkAcross=function(instances,claim){
  const base0=instances[0],c=typeof claim==='string'?F.parse(claim):claim,rs=instances.map(p=>F.check(p,c)),same=instances.map((I,i)=>i===0||!F.sameConfig||F.sameConfig(base0,I));
  const good=rs.filter(r=>r.ok===true).length,nS=same.filter(Boolean).length,goodS=rs.filter((r,i)=>same[i]&&r.ok===true).length,all=instances.length,base=rs[0];
  let g;
  if(good===all)g='LUÔN ĐÚNG (thuộc cấu hình)';
  else if(good===0)g='LUÔN SAI';
  else if(base.ok===true&&goodS===nS&&nS>=3)g='ĐÚNG KHI CÁC ĐIỂM CÙNG THỨ TỰ NHƯ HÌNH NÀY (phụ thuộc cấu hình; ở thứ tự khác có thể sai)';
  else if(base.ok===true)g=(good===1?'CHỈ ĐÚNG Ở BẢN VẼ NÀY':'CHỈ ĐÚNG Ở MỘT SỐ HÌNH')+' (trùng hợp do cách vẽ, KHÔNG dùng làm sự thật)';
  else g='CHỈ ĐÚNG Ở MỘT SỐ HÌNH (phụ thuộc cách vẽ, không dùng làm sự thật)';
  const warn=(good>0&&good<all)?('  ⚠ Chỉ đúng ở '+good+'/'+all+' bản vẽ'+(nS<all?' ('+goodS+'/'+nS+' bản vẽ cùng thứ tự điểm)':'')+': '+(base.ok===true&&goodS===nS&&nS>=3?'tính chất này phụ thuộc vị trí tương đối của các điểm.':'đây là trùng hợp của bản vẽ, không phải tính chất của hình.')):'';
  return Object.assign({},base,{claim:typeof claim==='string'?claim:undefined,holdsIn:good+'/'+all,holdsSameConfig:goodS+'/'+nS,generic:g,explain:base.explain+warn})};
// ------------------------------------------------------------------ API kiểu MCP: một hàm vào ra JSON
F.run=function(req){
  const pts=req.pts,inst=req.instances;
  switch(req.op){
    case 'check':return inst?F.checkAcross(inst,req.claim):(typeof req.claim==='string'?F.checkText(pts,req.claim):F.check(pts,req.claim));
    case 'batch':{const out=req.claims.map(c=>inst?F.checkAcross(inst,c):(typeof c==='string'?F.checkText(pts,c):F.check(pts,c)));
      const cnt={};for(const r of out)cnt[r.verdict]=(cnt[r.verdict]||0)+1;const res={results:out,summary:cnt,wrong:out.filter(r=>r.ok===false).map(r=>r.claim||r.explain)};
      if(inst)res.accidental=out.filter(r=>r.ok===true&&/CHỈ ĐÚNG|CÙNG THỨ TỰ/.test(r.generic||'')).map(r=>(r.claim||'')+' — '+r.generic);return res}
    case 'describe':return {text:F.describe(pts,req.opts||{})};
    case 'mine':return F.mine(pts,req.opts||{});
    case 'angle':return F.angleInfo(pts,...req.names);
    case 'angleRel':return F.angleRel(pts,req.a,req.b);
    case 'facts':return F.facts(pts,req.opts||{});
    case 'generic':return F.generic(inst,req.opts||{});
    default:return {error:'op không hợp lệ: '+req.op}}};
F.ops=['check','batch','describe','mine','angle','angleRel','facts','generic'];
// ------------------------------------------------------------------ bản đọc hình cho AI (có mục "bẫy")
F.describe=function(pts,opts){
  opts=opts||{};const m=opts._m||F.mine(pts,opts),out=[],names=Object.keys(pts),cap=opts.cap||40,gl=opts._genLines||null;
  const lim=(arr,f)=>{const a=arr.slice(0,cap).map(f);if(arr.length>cap)a.push('… (+'+(arr.length-cap)+')');return a};
  if(m.collinear.length)out.push('THẲNG HÀNG — thứ tự ĐÚNG trên đường (điểm ở giữa nằm giữa hai điểm kề nó): '+lim(m.collinear,g=>g.points.join('-')).join('; '));
  if(m.degenerate.length)out.push('BẪY SUY BIẾN — ba điểm thẳng hàng, KHÔNG được dùng làm tam giác/góc/tứ giác/đường tròn: '+lim(m.degenerate,t=>'{'+t.join(',')+'}').join(' '));
  const al=[];for(const v of names){let cl=rayClusters(pts,v,names);if(gl){const o2=[];for(const c of cl){const by={};for(const x of c.members){const li=gl.findIndex(L=>L.includes(v)&&L.includes(x));if(li>=0)(by[li]=by[li]||[]).push(x)}for(const key in by)o2.push({members:by[key],dir:c.dir,li:key})}cl=o2}const same=cl.filter(c=>c.members.length>=2).map(c=>{const o=c.members.slice().sort((a,b)=>len(sub(pts[a],pts[v]))-len(sub(pts[b],pts[v])));return 'tia '+v+o.join(' ≡ tia '+v)});
    const opp=[];for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++)if(cl[i].li===cl[j].li&&Math.abs(cross(cl[i].dir,cl[j].dir))<EX&&dot(cl[i].dir,cl[j].dir)<0)opp.push('tia '+v+cl[i].members[0]+' đối tia '+v+cl[j].members[0]);
    if(same.length||opp.length)al.push(v+': '+same.concat(opp).join(', '))}
  if(al.length)out.push('TIA TRÙNG / TIA ĐỐI (tên khác nhau có thể là CÙNG MỘT góc; đừng gọi là đối đỉnh): '+lim(al,x=>x).join(' | '));
  if(m.cocircular.length)out.push('ĐỒNG VIÊN: '+lim(m.cocircular,g=>g.points.join(',')+(g.centerName?' (tâm '+g.centerName+')':'')+(g.diameters&&g.diameters.length?' (đường kính '+g.diameters.map(d=>d.join('')).join(',')+')':'')).join('; '));
  if(m.rightAngles.length)out.push('GÓC VUÔNG: '+lim(m.rightAngles,r=>r.vertex?'tại '+r.vertex+' giữa tia '+r.rays[0].join('/')+' và tia '+r.rays[1].join('/'):r.lines.join(' ⟂ ')+' (giao điểm không tên)').join('; '));
  if(m.parallel.length)out.push('SONG SONG: '+lim(m.parallel,g=>g.lines.join(' // ')).join('; '));
  if(m.perpendicular.length)out.push('VUÔNG GÓC: '+lim(m.perpendicular,g=>g.lines.join(' ⟂ ')).join('; '));
  if(m.midpoint.length)out.push('TRUNG ĐIỂM: '+lim(m.midpoint,g=>g.point+' của '+g.of.join('')).join('; '));
  if(m.perpBisectors.length)out.push('TRUNG TRỰC: '+lim(m.perpBisectors,g=>g.line.join('')+' là trung trực của '+g.of.join('')).join('; '));
  if(m.equidistant.length)out.push('TÂM CÁCH ĐỀU (điểm cách đều ≥3 điểm, tức là tâm đường tròn qua chúng): '+lim(m.equidistant,g=>g.center+' cách đều '+g.points.join(',')).join('; '));
  if(m.isosceles.length)out.push('TAM GIÁC CÂN: '+lim(m.isosceles,g=>'△'+g.base[0]+g.apex+g.base[1]+' cân tại '+g.apex).join('; '));
  if(m.equalLen.length)out.push('ĐỘ DÀI BẰNG NHAU: '+lim(m.equalLen,g=>g.segments.join('=')).join('; '));
  if(m.equalAngles.length)out.push('GÓC BẰNG NHAU (lý do): '+lim(m.equalAngles,g=>g.angles.map(a=>ang3(...a)).join(' = ')+(()=>{const rl=g.relations.filter(x=>!/không nhận dạng|cùng đỉnh, khác tia/.test(x)),dg=g.deg==null?'':g.deg.toFixed(2)+'°';return (dg||rl.length)?' ('+dg+(rl.length?(dg?'; ':'')+rl.join('/'):'')+')':''})()).join('; '));
  if(m.similar.length)out.push('TAM GIÁC ĐỒNG DẠNG (đỉnh viết theo thứ tự tương ứng ĐÚNG): '+lim(m.similar,g=>g.triangles.map(t=>'△'+t.join('')).join(' ~ ')+(g.congruent?' (bằng nhau)':'')).join('; '));
  if(m.concurrent.length)out.push('ĐỒNG QUY tại điểm không tên: '+lim(m.concurrent,g=>g.lines.join(', ')).join('; '));
  if(opts.edges){const adj={};for(const [a,b] of opts.edges){(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)}
    const tri=[],quad=[];const ns=Object.keys(adj).sort();
    for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){if(!adj[ns[i]].has(ns[j]))continue;for(let k=j+1;k<ns.length;k++){if(adj[ns[i]].has(ns[k])&&adj[ns[j]].has(ns[k])){const t=F.triangle(pts,[ns[i],ns[j],ns[k]]);if(!t.degenerate)tri.push(t.explain)}}}
    for(let i=0;i<ns.length;i++)for(let j=0;j<ns.length;j++){if(j===i||!adj[ns[i]].has(ns[j]))continue;for(let k=0;k<ns.length;k++){if(k===i||k===j||!adj[ns[j]].has(ns[k]))continue;for(let l=0;l<ns.length;l++){if([i,j,k].includes(l)||!adj[ns[k]].has(ns[l])||!adj[ns[l]].has(ns[i]))continue;
      const cyc=[ns[i],ns[j],ns[k],ns[l]];if(cyc[0]!==cyc.slice().sort()[0]||cyc[1]>cyc[3])continue;const pg=F.polygon(pts,cyc);if(pg.simple&&pg.convex){const qt=F.quadType(pts,cyc).types;quad.push(cyc.join('')+(qt.length?' ('+qt.join(', ')+')':''))}}}}
    if(tri.length)out.push('TAM GIÁC (từ các đoạn đã vẽ): '+tri.join(' | '));
    if(quad.length)out.push('TỨ GIÁC LỒI (đỉnh theo thứ tự, từ các đoạn đã vẽ): '+quad.join('; '))}
  if(F._extraSections)F._extraSections(pts,m,opts,out,lim);
  let txt=out.join('\n'),max=opts.maxChars||7000;
  if(txt.length>max)txt=txt.slice(0,max)+'\n… (đã rút gọn vì quá dài; dùng op "mine"/"check" để hỏi phần còn lại)';
  return txt};

// ================================================================== v2.1 — phần D: đường tròn & tiếp xúc, tâm đặc biệt của tam giác, phân giác
F.version='2.1';
const distLine=(X,A,B)=>Math.abs(cross(sub(B,A),sub(X,A)))/(len(sub(B,A))+1e-300);
const footOn=(X,A,B)=>{const d=sub(B,A),t=dot(sub(X,A),d)/dot(d,d);return [A[0]+d[0]*t,A[1]+d[1]*t]};
const missingOf=(pts,arr)=>[...new Set(arr.filter(x=>typeof x==='string'&&/^[A-Z]/.test(x)&&!pts[x]))];
// ------------------------------------------------------------------ đường tròn từ mô tả: (O;T) tâm O qua T · (BC) đường kính · (ABC) qua ba điểm · (O) đã khai báo / tự nhận theo tâm O
F.circleFrom=function(pts,spec,circles){
  circles=circles||{};
  if(spec&&typeof spec==='object'){
    if(Array.isArray(spec.c)&&typeof spec.r==='number')return {c:spec.c,r:spec.r,name:spec.name||null};
    // v3.2: tâm theo TÊN điểm (tính lại ở từng bản vẽ) + bán kính là số — Circle(O,3); hoặc bán kính = độ dài đoạn — Compass(A,B,O)
    if(typeof spec.c==='string'&&typeof spec.r==='number'){const c=P(pts,spec.c);return {c,r:spec.r,name:spec.c}}
    if(typeof spec.c==='string'&&Array.isArray(spec.rad)&&spec.rad.length===2){const c=P(pts,spec.c),r=len(sub(P(pts,spec.rad[0]),P(pts,spec.rad[1])));return {c,r,name:spec.c,rad:spec.rad}}
    if(spec.c&&spec.through&&!Array.isArray(spec.through)){const c=P(pts,spec.c);return {c,r:len(sub(c,P(pts,spec.through))),name:spec.c,through:spec.through}}
    if(spec.diam){const a=P(pts,spec.diam[0]),b=P(pts,spec.diam[1]);return {c:mid2(a,b),r:len(sub(a,b))/2,name:null,diam:spec.diam}}
    if(Array.isArray(spec.through)&&spec.through.length===3){const C=circle3(pts,...spec.through);if(!C)throw new Error('ba điểm thẳng hàng, không có đường tròn');return {c:C.c,r:C.r,name:null,through:spec.through}}
    throw new Error('mô tả đường tròn không hiểu được')}
  const s=String(spec).trim().replace(/^\(\s*|\s*\)$/g,''),nmRe=new RegExp(NAMEPAT,'g');let m;
  if((m=s.match(new RegExp('^('+NAMEPAT+')\\s*;\\s*('+NAMEPAT+')$'))))return F.circleFrom(pts,{c:m[1],through:m[2]},circles);
  const ns=s.match(nmRe)||[];
  if(ns.join('')===s){
    if(ns.length===1){ const nmc=ns[0]; if(circles[nmc])return F.circleFrom(pts,circles[nmc],{});
      if(!pts[nmc])throw new Error('chưa khai báo đường tròn ('+nmc+') và không có điểm '+nmc);
      // tự nhận: nhóm các điểm cách đều tâm nmc
      const O=pts[nmc],sc=scaleOf(pts),items=Object.keys(pts).filter(x=>x!==nmc).map(x=>({x,d:len(sub(pts[x],O))})).sort((a,b)=>a.d-b.d),grp=[];let cur=[items[0]];
      for(let i=1;i<items.length;i++){if(Math.abs(items[i].d-cur[cur.length-1].d)<1e-7*sc)cur.push(items[i]);else{grp.push(cur);cur=[items[i]]}} if(items.length)grp.push(cur);
      const big=grp.filter(g=>g.length>=3);const use=big.length?big:grp.filter(g=>g.length>=2);
      if(use.length===1)return {c:O,r:use[0][0].d,name:nmc,through:use[0].map(g=>g.x).join('')};
      throw new Error('đường tròn ('+nmc+') chưa rõ: '+(use.length?'có '+use.length+' đường tròn tâm '+nmc+' (bán kính '+use.map(g=>g[0].d.toFixed(3)).join(', ')+'); hãy viết ('+nmc+';ĐiểmTrênĐườngTròn)':'không có điểm nào cách đều '+nmc))}
    if(ns.length===2)return F.circleFrom(pts,{diam:ns},{});
    if(ns.length===3)return F.circleFrom(pts,{through:ns},{})}
  throw new Error('không hiểu đường tròn "'+spec+'"')};
const cname=C=>'('+(C.name||(C.diam?C.diam.join(''):(C.through&&Array.isArray(C.through)?C.through.join(''):'?')))+')';
// ------------------------------------------------------------------ vị trí điểm so với đường tròn
F.onCircle=function(pts,C,names){
  const on=[],inn=[],out=[];for(const n of names){const p=P(pts,n),dv=(len(sub(p,C.c))-C.r)/C.r,lv=cls(Math.abs(dv));if(lv==='exact'||lv==='approx')on.push({name:n,level:lv});else(dv<0?inn:out).push({name:n,dev:dv})}
  const ok=!inn.length&&!out.length&&on.every(o=>o.level==='exact');
  return {ok,on,inside:inn,outside:out,approx:on.filter(o=>o.level==='approx').map(o=>o.name),
    explain:ok?('Mọi điểm '+names.join(',')+' thuộc '+cname(C)+'.'):('KHÔNG cùng thuộc '+cname(C)+': '+inn.map(o=>o.name+' nằm TRONG').concat(out.map(o=>o.name+' nằm NGOÀI'),on.filter(o=>o.level==='approx').map(o=>o.name+' chỉ GẦN trên đường tròn')).join('; ')+'.')}};
// ------------------------------------------------------------------ tiếp tuyến: đường thẳng–đường tròn; hai đường tròn
F.tangentLine=function(pts,line,C,at){
  const A=P(pts,line[0]),B=P(pts,line[1]),d=distLine(C.c,A,B),dev=Math.abs(d-C.r)/C.r,lv=cls(dev),F0=footOn(C.c,A,B),ln=line.join(''),out={distance:d,radius:C.r,foot:F0,level:lv};
  if(lv==='no'){out.ok=false;out.kind=d<C.r?'cắt':'không giao';out.explain=ln+' KHÔNG tiếp xúc '+cname(C)+': khoảng cách từ tâm tới '+ln+' = '+d.toFixed(4)+(d<C.r?' < bán kính '+C.r.toFixed(4)+' nên '+ln+' CẮT đường tròn tại hai điểm':' > bán kính '+C.r.toFixed(4)+' nên '+ln+' KHÔNG có điểm chung với đường tròn')+'.';return out}
  out.kind='tiếp xúc';const names=Object.keys(pts).filter(x=>len(sub(pts[x],F0))<1e-7*scaleOf(pts));out.tangentPoint=names[0]||null;out.ok=lv==='exact';
  if(at){const ap=P(pts,at),good=len(sub(ap,F0))<1e-7*scaleOf(pts);if(!good){out.ok=false;out.explain=ln+' tiếp xúc '+cname(C)+' nhưng tiếp điểm KHÔNG phải '+at+(out.tangentPoint?' mà là '+out.tangentPoint:'')+'.';return out}}
  out.explain=ln+(out.ok?' TIẾP XÚC ':' chỉ GẦN tiếp xúc ')+cname(C)+(out.tangentPoint?' tại '+out.tangentPoint:' (tiếp điểm không có tên)')+(out.ok?' (khoảng cách từ tâm = bán kính = '+C.r.toFixed(4)+', nên bán kính tại tiếp điểm ⟂ '+ln+')':' — đừng dùng làm giả thiết')+'.';return out};
F.tangentCircles=function(pts,C1,C2){
  const d=len(sub(C1.c,C2.c)),ext=Math.abs(d-(C1.r+C2.r))/(C1.r+C2.r),inn=Math.abs(d-Math.abs(C1.r-C2.r))/Math.max(C1.r,C2.r),lv=cls(Math.min(ext,inn)),out={level:lv,d};
  if(lv==='no'){out.ok=false;out.kind=d>C1.r+C2.r?'rời nhau':(d<Math.abs(C1.r-C2.r)?'đựng nhau':'cắt nhau');out.explain=cname(C1)+' và '+cname(C2)+' KHÔNG tiếp xúc: '+out.kind+' (khoảng cách hai tâm '+d.toFixed(4)+', R+r='+(C1.r+C2.r).toFixed(4)+', |R−r|='+Math.abs(C1.r-C2.r).toFixed(4)+').';return out}
  out.kind=ext<=inn?'ngoài':'trong';const T=out.kind==='ngoài'?[C1.c[0]+(C2.c[0]-C1.c[0])*C1.r/d,C1.c[1]+(C2.c[1]-C1.c[1])*C1.r/d]:(()=>{const u=[(C1.c[0]-C2.c[0])/d,(C1.c[1]-C2.c[1])/d],R=C1.r>C2.r?C1:C2,O=R===C1?C1.c:C2.c,sg=C1.r>C2.r?1:-1;return d<1e-12?O:[C1.c[0]+(C2.c[0]-C1.c[0])*(C1.r/d)*sg,C1.c[1]+(C2.c[1]-C1.c[1])*(C1.r/d)*sg]})();
  const nmT=Object.keys(pts).find(x=>len(sub(pts[x],T))<1e-7*scaleOf(pts));out.tangentPoint=nmT||null;out.ok=lv==='exact';
  out.explain=cname(C1)+' và '+cname(C2)+(out.ok?' TIẾP XÚC ':' chỉ GẦN tiếp xúc ')+out.kind+(nmT?' tại '+nmT:'')+' (ba điểm: hai tâm và tiếp điểm thẳng hàng).';return out};
// ------------------------------------------------------------------ tâm đặc biệt của tam giác
const CENTER_NAME={G:'trọng tâm',O:'tâm đường tròn ngoại tiếp',H:'trực tâm',I:'tâm đường tròn nội tiếp',Ia:'tâm đường tròn bàng tiếp (đối diện đỉnh thứ nhất)',Ib:'tâm đường tròn bàng tiếp (đối diện đỉnh thứ hai)',Ic:'tâm đường tròn bàng tiếp (đối diện đỉnh thứ ba)',N:'tâm đường tròn Euler (chín điểm)',K:'điểm đối trung (Lemoine)'};
const CENTER_ALIAS={'trọngtâm':'G','trongtam':'G','centroid':'G','ngoạitiếp':'O','ngoaitiep':'O','tâmngoạitiếp':'O','circumcenter':'O','trựctâm':'H','tructam':'H','orthocenter':'H','nộitiếp':'I','noitiep':'I','tâmnộitiếp':'I','incenter':'I','euler':'N','chínđiểm':'N','lemoine':'K','đốitrung':'K'};
F.triCenters=function(pts,T){
  const [a,b,c]=T,A=P(pts,a),B=P(pts,b),C=P(pts,c),la=len(sub(B,C)),lb=len(sub(C,A)),lc=len(sub(A,B)),cc=circle3(pts,a,b,c);if(!cc)return null;
  const wsum=(wa,wb,wc)=>{const s=wa+wb+wc;return [(wa*A[0]+wb*B[0]+wc*C[0])/s,(wa*A[1]+wb*B[1]+wc*C[1])/s]};
  const O=cc.c,Hh=[A[0]+B[0]+C[0]-2*O[0],A[1]+B[1]+C[1]-2*O[1]];
  return {G:wsum(1,1,1),O,H:Hh,I:wsum(la,lb,lc),Ia:wsum(-la,lb,lc),Ib:wsum(la,-lb,lc),Ic:wsum(la,lb,-lc),N:mid2(O,Hh),K:wsum(la*la,lb*lb,lc*lc)}};
const centerLabel=(kind,T)=>kind.length===2?'tâm đường tròn bàng tiếp trong góc '+T[{a:0,b:1,c:2}[kind[1]]]:CENTER_NAME[kind];
F.checkCenter=function(pts,p,T,kind){
  const Cn=F.triCenters(pts,T),t=F.triangle(pts,T);if(!Cn||t.degenerate)return {ok:false,degenerate:true,level:'no',explain:'Tam giác '+nm(T)+' suy biến.'};
  const k=CENTER_ALIAS[String(kind).toLowerCase().replace(/\s+/g,'')]||kind;if(!Cn[k])return {ok:false,level:'no',explain:'Không biết loại tâm "'+kind+'" (dùng G O H I Ia Ib Ic N K).'};
  const X=P(pts,p),sc=scaleOf(pts),d=len(sub(X,Cn[k]))/sc,lv=cls(d),out={level:lv,dev:d};
  if(lv!=='no'){out.ok=lv==='exact';out.explain=p+(out.ok?' LÀ ':' chỉ GẦN là ')+centerLabel(k,T)+' của △'+nm(T)+(out.ok?'':' — đừng dùng làm giả thiết')+'.';return out}
  const real=Object.keys(Cn).filter(q=>len(sub(X,Cn[q]))/sc<EX);out.actual=real;
  out.explain=p+' KHÔNG phải '+centerLabel(k,T)+' của △'+nm(T)+(real.length?'; thực ra '+p+' là '+real.map(q=>centerLabel(q,T)).join(' và '):'; '+p+' cũng không trùng tâm đặc biệt nào của tam giác này')+'. (Cách vị trí đúng '+d.toFixed(3)+' lần kích thước hình.)';out.ok=false;return out};
// ------------------------------------------------------------------ phân giác: tia vx có phải phân giác của ∠avc không
F.bisector=function(pts,v,x,a,c){
  const V=P(pts,v),u=unit(sub(P(pts,a),V)),w=unit(sub(P(pts,c),V)),z=unit(sub(P(pts,x),V)),ia=F.angleInfo(pts,a,v,c);
  if(!ia.valid)return {ok:false,degenerate:true,level:'no',explain:ia.explain};
  const sideOf=(q)=>{const r=rayRel(sub(P(pts,x),V),sub(P(pts,q),V));return r&&r.rel==='same'};
  if(sideOf(a)||sideOf(c))return {ok:false,level:'no',kind:'cạnh',explain:'Tia '+v+x+' trùng với cạnh '+v+(sideOf(a)?a:c)+' của ∠'+a+v+c+': không thể là phân giác.'};
  const s=unit([u[0]+w[0],u[1]+w[1]]);if(len(s)<1e-12)return {ok:false,level:'no',explain:'∠'+a+v+c+' là góc bẹt.'};
  const cr1=Math.abs(cross(s,z)),internal=cls(cr1)!=='no'&&dot(s,z)>0,opp=cls(cr1)!=='no'&&dot(s,z)<0,ext=cls(Math.abs(dot(s,z)))!=='no',x1=F.angleInfo(pts,a,v,x),x2=F.angleInfo(pts,x,v,c);
  if(internal)return {ok:cls(cr1)==='exact',level:cls(cr1),kind:'trong',explain:v+x+' là tia PHÂN GIÁC (trong) của ∠'+a+v+c+(x1.valid&&x2.valid?' (∠'+a+v+x+' = ∠'+x+v+c+' = '+x1.deg.toFixed(4)+'°)':'')+'.'};
  if(ext)return {ok:cls(Math.abs(dot(s,z)))==='exact',level:cls(Math.abs(dot(s,z))),kind:'ngoài',explain:v+x+' nằm trên đường phân giác NGOÀI của ∠'+a+v+c+' (vuông góc với phân giác trong), KHÔNG phải phân giác trong.'};
  return {ok:false,level:'no',kind:'không',explain:v+x+' KHÔNG phải phân giác của ∠'+a+v+c+': ∠'+a+v+x+' = '+(x1.deg==null?'?':x1.deg.toFixed(4))+'° ≠ ∠'+x+v+c+' = '+(x2.deg==null?'?':x2.deg.toFixed(4))+'°.'}};

// ------------------------------------------------------------------ lớp cấu hình: các bản vẽ chỉ so sánh được khi CÙNG thứ tự điểm (dấu định hướng mọi bộ ba, điểm nằm giữa, phía của điểm với đường tròn)
F.configSig=function(pts){
  const ns=Object.keys(pts).sort(),n=ns.length,out=[];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){const A=pts[ns[i]],B=pts[ns[j]],C=pts[ns[k]],u=sub(B,A),v=sub(C,A),s=Math.abs(cross(u,v))/(len(u)*len(v)+1e-300);
    if(s<EX){const d1=dot(sub(B,A),sub(C,A)),d2=dot(sub(A,B),sub(C,B));out.push(d1<0?'a':(d2<0?'b':'c'))}else out.push(cross(u,v)>0?'+':'-')}
  return out.join('')};
// "cùng lớp cấu hình" so với bản vẽ gốc a: dấu định hướng của MỌI bộ ba KHÔNG thẳng hàng ở a phải giữ nguyên ở b.
// Các bộ ba thẳng hàng ở a bị bỏ qua (đó chính là tính chất đang được kiểm, không phải đặc trưng của lớp).
F.sameConfig=function(a,b){
  const ns=Object.keys(a).sort();if(ns.length!==Object.keys(b).length||ns.some(k=>!b[k]))return false;
  for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++)for(let k=j+1;k<ns.length;k++){
    const A=a[ns[i]],B=a[ns[j]],C=a[ns[k]],u=sub(B,A),v=sub(C,A),s=Math.abs(cross(u,v))/(len(u)*len(v)+1e-300);if(s<EX)continue;
    const A2=b[ns[i]],B2=b[ns[j]],C2=b[ns[k]],u2=sub(B2,A2),v2=sub(C2,A2),c2=cross(u2,v2),s2=Math.abs(c2)/(len(u2)*len(v2)+1e-300);
    if(s2<EX||(c2>0)!==(cross(u,v)>0))return false}
  return true};
// ------------------------------------------------------------------ khai thác: tiếp tuyến, hai đường tròn tiếp xúc, tâm đặc biệt, phân giác
const mineD=F.mine;
F.mine=function(pts,opts){
  opts=opts||{};const m=mineD(pts,opts),names=Object.keys(pts),n=names.length,sc=scaleOf(pts);
  m.tangents=[];m.tangentCircles=[];m.centers=[];m.bisectors=[];
  const lineOf=(t,x)=>{const g=m.collinear.find(g=>g.points.includes(t)&&g.points.includes(x));return g?g.points.slice():[t,x]};
  for(const g of m.cocircular){const C=g.center,r=g.radius,seen=new Set();
    for(const T of g.points)for(const X of names){ if(X===T||g.points.includes(X))continue;
      const tx=sub(pts[X],pts[T]),rv=sub(pts[T],C),l1=len(tx),l2=len(rv); if(l1<1e-9*sc||l2<1e-9*sc)continue;
      if(Math.abs(dot(tx,rv))/(l1*l2)<EX){const L=lineOf(T,X),key=T+'|'+L.slice().sort().join('');if(seen.has(key))continue;seen.add(key);m.tangents.push({point:T,line:L,circle:g.points.slice(),center:g.centerName||null})}}}
  for(let i=0;i<m.cocircular.length;i++)for(let j=i+1;j<m.cocircular.length;j++){const a=m.cocircular[i],b=m.cocircular[j];if(a.points.filter(x=>b.points.includes(x)).length>=2)continue;
    const R=F.tangentCircles(pts,{c:a.center,r:a.radius,name:a.centerName},{c:b.center,r:b.radius,name:b.centerName});if(R.ok)m.tangentCircles.push({circles:[a.points.slice(),b.points.slice()],kind:R.kind,at:R.tangentPoint})}
  if(n<=opts.centersMax||n<=40){const seen=new Set();
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){const T=[names[i],names[j],names[k]];if(F.orient(pts,...T).level!=='no')continue;const Cn=F.triCenters(pts,T);if(!Cn)continue;
      for(const q of names){if(T.includes(q))continue;for(const kind of Object.keys(Cn)){if(len(sub(pts[q],Cn[kind]))<1e-7*sc){
        if(kind==='O'&&m.cocircular.some(g=>g.centerName===q&&T.every(x=>g.points.includes(x))))continue; // đã nêu ở mục ĐỒNG VIÊN (tâm có tên)
        const key=q+'|'+T.join('')+'|'+kind;if(!seen.has(key)){seen.add(key);m.centers.push({point:q,kind,of:T.slice(),label:centerLabel(kind,T)})}}}}}}
  const rank={H:0,I:1,Ia:2,Ib:2,Ic:2,G:3,N:4,K:5,O:6};m.centers.sort((x,y)=>(rank[x.kind]-rank[y.kind])||0);
  for(const v of names){const cl=rayClusters(pts,v,names).map(c=>({members:c.members,th:Math.atan2(c.dir[1],c.dir[0])})).sort((x,y)=>x.th-y.th),R=cl.length;
    for(let i=0;i<R;i++)for(let j=0;j<R;j++){if(j===i)continue;for(let k=0;k<R;k++){if(k===i||k===j)continue;const d1=(cl[j].th-cl[i].th+2*Math.PI)%(2*Math.PI),d2=(cl[k].th-cl[j].th+2*Math.PI)%(2*Math.PI);
      if(d1<1e-9||d2<1e-9||d1+d2>=Math.PI-1e-9||i>k)continue;if(Math.abs(d1-d2)<EX*Math.PI)m.bisectors.push({vertex:v,ray:cl[j].members.slice(),between:[cl[i].members.slice(),cl[k].members.slice()],deg:(d1+d2)*180/Math.PI})}}}
  return m};
// sổ sự thật nguyên tử cho các họ mới (để phân loại luôn-đúng / trùng hợp và so sánh trước-sau)
F._factHooks=(F._factHooks||[]);F._eval=(F._eval||{});
F._factHooks.push((m,f)=>{
  for(const t of m.tangents){const c=t.circle;f.push({k:'tan',a:[t.point,t.line.find(x=>x!==t.point),c.slice(0,3)]})}
  for(const q of m.centers)f.push({k:'center',a:[q.point,q.of,q.kind]});
  for(const b of m.bisectors)f.push({k:'bis',a:[b.vertex,b.ray[0],b.between[0][0],b.between[1][0]]})});
F._eval.tan=(pts,f)=>{const [T,X,c3]=f.a,C=circle3(pts,...c3);if(!C)return {level:'no',dev:1};const tx=sub(pts[X],pts[T]),rv=sub(pts[T],C.c),on=Math.abs(len(sub(pts[T],C.c))-C.r)/C.r,d=Math.abs(dot(tx,rv))/(len(tx)*len(rv)+1e-300);return {level:cls(Math.max(on,d)),dev:d}};
F._eval.center=(pts,f)=>{const [p,T,k]=f.a,Cn=F.triCenters(pts,T);if(!Cn)return {level:'no',dev:1};const d=len(sub(pts[p],Cn[k]))/scaleOf(pts);return {level:cls(d),dev:d}};
F._eval.bis=(pts,f)=>{const [v,x,a,c]=f.a,r=F.bisector(pts,v,x,a,c);return {level:r.kind==='trong'?r.level:'no',dev:0}};
// ------------------------------------------------------------------ khẳng định mới: tan, tan2, on, center, bis
const checkD=F.check;
F.check=function(pts,c){
  const mk=(r,ex)=>{const lv=r.level||(r.ok?'exact':'no');let verdict=r.ok?'ĐÚNG':(lv==='approx'?'GẦN ĐÚNG':'SAI');if(r.degenerate&&!r.ok)verdict='SUY BIẾN';return Object.assign({ok:!!r.ok&&lv!=='approx',verdict,level:lv,explain:r.explain},ex||{})};
  try{switch(c.type){
    case 'tangent':{const miss=missingOf(pts,[].concat(c.line,c.at||[]));if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const C=F.circleFrom(pts,c.circle,c.circles),r=F.tangentLine(pts,c.line,C,c.at);return mk(r,{detail:{distance:r.distance,radius:r.radius,kind:r.kind,tangentPoint:r.tangentPoint}})}
    case 'tangent2':{const r=F.tangentCircles(pts,F.circleFrom(pts,c.circle,c.circles),F.circleFrom(pts,c.circle2,c.circles));return mk(r,{detail:{kind:r.kind,tangentPoint:r.tangentPoint}})}
    case 'oncircle':{const miss=missingOf(pts,c.names);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const C=F.circleFrom(pts,c.circle,c.circles),r=F.onCircle(pts,C,c.names);return mk({ok:r.ok,level:r.ok?'exact':(r.approx.length&&!r.inside.length&&!r.outside.length?'approx':'no'),explain:r.explain},{detail:{inside:r.inside,outside:r.outside}})}
    case 'center':{const miss=missingOf(pts,[c.point].concat(c.tri));if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};const r=F.checkCenter(pts,c.point,c.tri,c.kind);return mk(r,{actual:r.actual})}
    case 'bisector':{const miss=missingOf(pts,[c.vertex,c.ray].concat(c.angle));if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};const r=F.bisector(pts,c.vertex,c.ray,c.angle[0],c.angle[1]);return mk(r,{kind:r.kind})}
  }}catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}
  return checkD(pts,c)};
const parseD=F.parse;
F.parse=function(text){
  const s=String(text).trim(),kw=s.split(/\s+/)[0].toLowerCase(),rest=s.slice(s.search(/\s|$/)).trim(),sp=x=>x.trim().split(/\s+/).filter(Boolean);
  switch(kw){
    case 'tan':{const [l,r]=rest.split('|'),[cs,at]=(r||'').split(':');return {type:'tangent',line:sp(l),circle:cs.trim(),at:at?sp(at)[0]:undefined}}
    case 'tan2':{const [a,b]=rest.split('|');return {type:'tangent2',circle:a.trim(),circle2:b.trim()}}
    case 'on':{const [cs,ns]=rest.split(':');return {type:'oncircle',circle:cs.trim(),names:sp(ns||'')}}
    case 'center':{const parts=rest.split(':');return {type:'center',point:sp(parts[0])[0],tri:sp(parts[1]),kind:(parts[2]||'').trim()}}
    case 'bis':{const [a,b]=rest.split(':'),t=sp(a),u=sp(b);return {type:'bisector',vertex:t[0],ray:t[1],angle:u}}
  }
  return parseD(text)};
// ------------------------------------------------------------------ describe: thêm các mục mới + "trùng hợp của bản vẽ" khi có nhiều bản vẽ
F._extraSections=function(pts,m,opts,out,lim){
  if(m.tangents.length)out.push('TIẾP TUYẾN (bán kính tại tiếp điểm ⟂ tiếp tuyến): '+lim(m.tangents,t=>t.line.join('')+' tiếp xúc đường tròn ('+t.circle.slice(0,4).join('')+(t.center?', tâm '+t.center:'')+') tại '+t.point).join('; '));
  if(m.tangentCircles.length)out.push('HAI ĐƯỜNG TRÒN TIẾP XÚC: '+m.tangentCircles.map(t=>'('+t.circles[0].join('')+') và ('+t.circles[1].join('')+') tiếp xúc '+t.kind+(t.at?' tại '+t.at:'')).join('; '));
  if(m.centers.length)out.push('ĐIỂM ĐẶC BIỆT CỦA TAM GIÁC: '+lim(m.centers,c=>c.point+' là '+c.label+' của △'+c.of.join('')).join('; '));
  if(m.bisectors.length)out.push('PHÂN GIÁC: '+lim(m.bisectors,b=>'tia '+b.vertex+b.ray[0]+' là phân giác của ∠'+b.between[0][0]+b.vertex+b.between[1][0]+(b.deg==null?'':' ('+b.deg.toFixed(2)+'°)')).join('; '));
  if(opts.instances&&opts.instances.length){const G=F.generic([pts].concat(opts.instances),{}),acc=G.filter(x=>x.accidental),cfg=G.filter(x=>x.configDependent),inc=G.filter(x=>x.inconclusive>0&&x.generic).length;
    out.push('KIỂM TRA ĐẶC BIỆT HÓA qua '+(opts.instances.length+1)+' bản vẽ cùng cấu hình: '+G.filter(x=>x.generic).length+'/'+G.length+' sự thật LUÔN ĐÚNG'+(acc.length?'; '+acc.length+' sự thật CHỈ ĐÚNG Ở BẢN VẼ NÀY (trùng hợp do cách vẽ, KHÔNG dùng): '+lim(acc,x=>fmtFact(x)).join('; '):'')+(cfg.length?'; '+cfg.length+' sự thật chỉ đúng khi các điểm cùng thứ tự như hình này (phụ thuộc cấu hình): '+lim(cfg,x=>fmtFact(x)).join('; '):'')+(inc?' ('+inc+' sự thật có bản vẽ gần suy biến nên bỏ qua bản vẽ đó)':'')+'.')}};
function fmtFact(f){const a=f.a;switch(f.k){case 'col':return a.join(',')+' thẳng hàng';case 'order':return a[1]+' giữa '+a[0]+','+a[2];case 'cyc':return a.join(',')+' đồng viên';case 'par':return a[0].join('')+'//'+a[1].join('');
  case 'perp':return a[0].join('')+'⟂'+a[1].join('');case 'eqlen':return a[0].join('')+'='+a[1].join('');case 'mid':return a[0]+' trung điểm '+a[1].join('');case 'eqang':return '∠'+a[0].join('')+'=∠'+a[1].join('');
  case 'sim':return '△'+a[0].join('')+'~△'+a[1].join('');case 'tan':return a[0]+a[1]+' tiếp tuyến tại '+a[0];case 'center':return a[0]+' là '+(CENTER_NAME[a[2]]||a[2])+' △'+a[1].join('');case 'bis':return a[0]+a[1]+' phân giác ∠'+a[2]+a[0]+a[3];default:return f.k+JSON.stringify(a)}}
F.fmtFact=fmtFact;

// ================================================================== v3 — phần E: họ khẳng định mới
//  shape (loại tứ giác + THỨ TỰ ĐỈNH đúng), equi (tam giác đều), foot (chân đường vuông góc), inter (giao điểm hai đường thẳng),
//  onseg/onray/online (thuộc đoạn/tia/đường thẳng), segcross (hai đoạn cắt nhau), cycquad (tứ giác nội tiếp ĐÚNG THỨ TỰ), symm (đối xứng).
//  Thêm: diện tích S(ABC) trong biểu thức (sửa ở phần A), khai thác hình đặc biệt (m.shapes, m.rightTriangles).
F.version='3.0';
const SHAPE_KINDS={hbh:'hình bình hành',hcn:'hình chữ nhật',thoi:'hình thoi',vuong:'hình vuông',thang:'hình thang',thangcan:'hình thang cân',thangvuong:'hình thang vuông',dieu:'hình diều'};
const SHAPE_RANK=['vuong','hcn','thoi','hbh','thangcan','thangvuong','thang','dieu'];
const SHAPE_ALIAS=(()=>{const o={};const add=(k,...a)=>{o[k]=k;for(const x of a)o[x]=k};
  add('hbh','hinhbinhhanh','hình bình hành','hinh binh hanh','parallelogram','binhhanh');add('hcn','hinhchunhat','hình chữ nhật','hinh chu nhat','rectangle','chunhat');
  add('thoi','hinhthoi','hình thoi','hinh thoi','rhombus');add('vuong','hinhvuong','hình vuông','hinh vuong','square');
  add('thang','hinhthang','hình thang','hinh thang','trapezoid');add('thangcan','hinhthangcan','hình thang cân','hinh thang can','isosceles-trapezoid');
  add('thangvuong','hinhthangvuong','hình thang vuông','hinh thang vuong','right-trapezoid');add('dieu','hinhdieu','hình diều','hinh dieu','kite');return o})();
const shapeKey=s=>{const k=String(s||'').toLowerCase().trim().replace(/\s+/g,' ');return SHAPE_ALIAS[k]||SHAPE_ALIAS[k.replace(/\s/g,'')]||null};
F.shapeKinds=SHAPE_KINDS;F.shapeKey=shapeKey;
const fmtPt=X=>'('+(+X[0].toFixed(3))+'; '+(+X[1].toFixed(3))+')';
const nameAtPt=(pts,X,skip)=>{const sc=scaleOf(pts);for(const k of Object.keys(pts))if(k!==skip&&len(sub(pts[k],X))<1e-7*sc)return k;return null};
const lvOk=(l,lvl)=>lvl==='exact'?l==='exact':l!=='no';
const isRightAt=(pts,x,v,z,lvl)=>{const u=sub(P(pts,x),P(pts,v)),w=sub(P(pts,z),P(pts,v)),l=len(u)*len(w);return l>1e-300&&lvOk(cls(Math.abs(dot(u,w))/l),lvl)};
const eqAng=(pts,a1,a2,lvl)=>{const x=F.angleInfo(pts,...a1),y=F.angleInfo(pts,...a2);return !!(x.valid&&y.valid&&lvOk(cls(Math.abs(x.deg-y.deg)/180),lvl))};
// tứ giác a-b-c-d (đã là tứ giác lồi): các loại đặc biệt đúng ở mức lvl ('exact' | 'approx' = chấp nhận gần đúng)
function quadInfo(pts,names,lvl){
  lvl=lvl||'exact';const [a,b,c,d]=names;
  const par=(p,q)=>lvOk(F.parallel(pts,p,q).level,lvl),eq=(p,q)=>lvOk(F.cmpLen(pts,p,q).level,lvl);
  const p1=par([a,b],[d,c]),p2=par([a,d],[b,c]);
  const right={a:isRightAt(pts,d,a,b,lvl),b:isRightAt(pts,a,b,c,lvl),c:isRightAt(pts,b,c,d,lvl),d:isRightAt(pts,c,d,a,lvl)};
  const hbh=p1&&p2,thoi=hbh&&eq([a,b],[b,c]),hcn=hbh&&(right.a||right.b||right.c||right.d),vuong=thoi&&hcn,thang=p1||p2;
  let thangcan=false,thangvuong=false;
  if(p1){thangcan=thangcan||eqAng(pts,[d,a,b],[a,b,c],lvl);thangvuong=thangvuong||right.a||right.b}
  if(p2){thangcan=thangcan||eqAng(pts,[b,a,d],[a,d,c],lvl);thangvuong=thangvuong||right.a||right.d}
  const dieu=(eq([a,b],[a,d])&&eq([c,b],[c,d]))||(eq([b,a],[b,c])&&eq([d,a],[d,c]));
  const t={vuong,hcn,thoi,hbh,thangcan,thangvuong,thang,dieu};
  return {kinds:SHAPE_RANK.filter(k=>t[k]),parallel:{ab_dc:p1,ad_bc:p2},names:names.slice()}}
F.quadInfo=quadInfo;
const kindsText=ks=>ks.map(k=>SHAPE_KINDS[k]).join(', ');
const parText=(qi,names)=>{const [a,b,c,d]=names,o=[];if(qi.parallel.ab_dc)o.push(a+b+'∥'+d+c);if(qi.parallel.ad_bc)o.push(a+d+'∥'+b+c);return o};
const degRes=(explain,extra)=>Object.assign(V(false,'no',explain,Object.assign({degenerate:true},extra||{})),{verdict:'SUY BIẾN'});
function convexOrders(pts,names,pred){return permsCyc(names).filter(p=>{const q=polyCore(pts,p);return q.simple&&q.convex&&(!pred||pred(p))})}
function checkShape(pts,c){
  const kind=shapeKey(c.kind),names=c.names;
  if(!kind)return {ok:null,verdict:'KHÔNG HỖ TRỢ',explain:'Loại hình chưa hỗ trợ: "'+c.kind+'". Hỗ trợ: '+Object.keys(SHAPE_KINDS).join(', ')};
  if(!names||names.length!==4)return {ok:null,verdict:'LỖI',explain:'Cần đúng 4 đỉnh, nhận '+(names?names.length:0)};
  const label=SHAPE_KINDS[kind],N=nm(names),dg=F.degenerateTriples(pts,names).filter(d=>d.level==='exact');
  if(dg.length)return degRes('KHÔNG phải '+label+' '+N+': các điểm '+dg.map(d=>d.points.join('-')).join('; ')+' thẳng hàng (tứ giác suy biến).');
  const pg=F.polygon(pts,names);
  if(!(pg.simple&&pg.convex)){
    const alts=convexOrders(pts,names,p=>quadInfo(pts,p).kinds.includes(kind)).map(nm),why=pg.crossings.length?'cạnh '+pg.crossings.map(x=>x.edges[0]+' và '+x.edges[1]+' cắt nhau').join('; '):(pg.simple?'tứ giác lõm':'không tạo tứ giác đơn');
    const ex='KHÔNG phải '+label+' '+N+' theo thứ tự đỉnh này ('+why+'). '+(alts.length?'Thứ tự đỉnh ĐÚNG để là '+label+': '+alts.join(' hoặc ')+' (các đỉnh liên tiếp theo chu vi).':'Bốn điểm này không tạo '+label+' ở thứ tự nào.');
    return V(false,'no',ex,{detail:{polygon:pg},fix:alts.length?{order:alts[0].split(/(?=[A-Z])/)}:null,orderProblem:true})}
  const ex=quadInfo(pts,names,'exact'),ap=quadInfo(pts,names,'approx'),ok=ex.kinds.includes(kind),okA=ap.kinds.includes(kind);
  const pars=parText(ex,names);
  if(ok){const others=ex.kinds.filter(k=>k!==kind&&!(kind==='hbh'&&false));
    return V(true,'exact',label+' '+N+' ĐÚNG (đỉnh theo thứ tự). '+(pars.length?'Cạnh song song: '+pars.join(', ')+'. ':'')+(others.length?'Thực tế còn là: '+kindsText(others)+'.':''),{kinds:ex.kinds})}
  if(okA)return V(true,'approx',N+' chỉ GẦN là '+label+' trong bản vẽ (sai lệch nhỏ): KHÔNG dùng làm sự thật.',{kinds:ap.kinds});
  return V(false,'no',N+' KHÔNG phải '+label+'. Tứ giác lồi hợp lệ; '+(pars.length?'cạnh song song: '+pars.join(', '):'không có cặp cạnh đối nào song song')+'; loại thực tế: '+(ex.kinds.length?kindsText(ex.kinds):'tứ giác thường')+'.',{kinds:ex.kinds})}
// ------------------------------------------------------------------ tam giác đều
function checkEqui(pts,c){const t=F.triangle(pts,c.names),N=nm(c.names);if(t.degenerate)return degRes('KHÔNG phải tam giác '+N+': '+t.explain);
  const [a,b,cc]=c.names,sA=F.length(pts,b,cc),sB=F.length(pts,a,cc),sC=F.length(pts,a,b),m=Math.max(sA,sB,sC),dv=(Math.max(sA,sB,sC)-Math.min(sA,sB,sC))/m,lv=cls(dv);
  const side=b+cc+'='+sA.toFixed(4)+', '+a+cc+'='+sB.toFixed(4)+', '+a+b+'='+sC.toFixed(4);
  return V(lv!=='no',lv,lv==='exact'?'△'+N+' ĐỀU ('+side+').':(lv==='approx'?'△'+N+' chỉ GẦN đều trong bản vẽ ('+side+').':'△'+N+' KHÔNG đều ('+side+'). '+t.explain+'.'))}
// ------------------------------------------------------------------ vị trí điểm so với đường/đoạn/tia
function paramOn(pts,p,a,b){const A=P(pts,a),B=P(pts,b),X=P(pts,p),d=sub(B,A),l2=dot(d,d),t=l2>0?dot(sub(X,A),d)/l2:0,o=F.orient(pts,a,b,p),dist=Math.abs(cross(d,sub(X,A)))/(len(d)+1e-300);return {t,level:o.level,dist,rel:dist/(len(d)+1e-300),ordered:F.order(pts,[a,b,p]),atA:len(sub(X,A))<1e-9*scaleOf(pts),atB:len(sub(X,B))<1e-9*scaleOf(pts)}}
function checkOn(pts,c){const [p,a,b]=c.names,r=paramOn(pts,p,a,b),L=a+b;
  const where=r.t<0?'về phía '+a+' (ngoài đoạn, nằm trên tia đối của tia '+b+a+')':(r.t>1?'về phía '+b+' (ngoài đoạn, nằm trên tia đối của tia '+a+b+')':'');
  const seq=r.ordered&&r.ordered.actual?' Thứ tự trên đường thẳng: '+r.ordered.actual.join('-')+'.':'';
  if(c.type==='online'){if(r.atA||r.atB||r.level==='exact')return V(true,'exact',p+' thuộc đường thẳng '+L+'.'+(r.t<0||r.t>1?' (nằm ngoài đoạn '+L+')':''));
    if(r.level==='approx')return V(true,'approx',p+' chỉ GẦN nằm trên đường thẳng '+L+' trong bản vẽ (không dùng làm sự thật).');
    return V(false,'no',p+' KHÔNG thuộc đường thẳng '+L+' (cách đường thẳng '+r.dist.toFixed(4)+', bằng '+(100*r.rel).toFixed(2)+'% độ dài '+L+').')}
  if(c.type==='onseg'){if(r.atA||r.atB)return V(true,'exact',p+' trùng với mút '+(r.atA?a:b)+' của đoạn '+L+' (thuộc đoạn nhưng trùng đầu mút).');
    if(r.level==='no')return V(false,'no',p+' KHÔNG thuộc đường thẳng '+L+' nên không thuộc đoạn '+L+' (cách đường thẳng '+r.dist.toFixed(4)+').');
    if(r.level==='approx')return V(true,'approx',p+' chỉ GẦN nằm trên đoạn '+L+' trong bản vẽ (không dùng làm sự thật).');
    return r.t>0&&r.t<1?V(true,'exact',p+' thuộc đoạn '+L+' (nằm giữa '+a+' và '+b+').'):V(false,'no',p+' thuộc đường thẳng '+L+' nhưng NẰM NGOÀI đoạn '+L+': '+where+'.'+seq)}
  if(r.atA||(r.level==='exact'&&r.t>=0))return V(true,'exact',p+' thuộc tia '+L+' (gốc '+a+', đi qua '+b+').'+(r.t>1?' ('+p+' nằm ngoài đoạn '+L+', về phía '+b+')':''));
  if(r.level==='approx')return V(true,'approx',p+' chỉ GẦN nằm trên tia '+L+' trong bản vẽ (không dùng làm sự thật).');
  if(r.level==='exact')return V(false,'no',p+' thuộc đường thẳng '+L+' nhưng nằm trên tia ĐỐI của tia '+L+' (phía bên kia '+a+').'+seq);
  return V(false,'no',p+' KHÔNG thuộc đường thẳng '+L+' (cách đường thẳng '+r.dist.toFixed(4)+').')}
// ------------------------------------------------------------------ chân đường vuông góc
function checkFoot(pts,c){const [H,A]=[c.point,c.from],[B,C]=c.line,PA=P(pts,A),PB=P(pts,B),PC=P(pts,C),d=sub(PC,PB),l2=dot(d,d);
  if(l2<1e-24)return {ok:null,verdict:'LỖI',explain:'Hai điểm '+B+', '+C+' trùng nhau, không xác định đường thẳng.'};
  const t=dot(sub(PA,PB),d)/l2,Fp=[PB[0]+d[0]*t,PB[1]+d[1]*t],sc=scaleOf(pts),dh=len(sub(P(pts,H),Fp))/sc,lv=cls(dh),nameF=nameAtPt(pts,Fp,H);
  const pos=t<-1e-9?'NGOÀI đoạn '+B+C+' (về phía '+B+')':(t>1+1e-9?'NGOÀI đoạn '+B+C+' (về phía '+C+')':(Math.abs(t)<1e-9||Math.abs(t-1)<1e-9?'trùng đầu mút '+(Math.abs(t)<1e-9?B:C):'nằm giữa '+B+' và '+C));
  const real=nameF?nameF:fmtPt(Fp);
  if(lv==='exact')return V(true,'exact',H+' là chân đường vuông góc hạ từ '+A+' xuống '+B+C+'; chân đường cao '+pos+'.');
  if(lv==='approx')return V(true,'approx',H+' chỉ GẦN là chân đường vuông góc hạ từ '+A+' xuống '+B+C+' trong bản vẽ.');
  const onl=paramOn(pts,H,B,C).level,pp=F.perpendicular(pts,[A,H],[B,C]).level;
  return V(false,'no',H+' KHÔNG phải chân đường vuông góc hạ từ '+A+' xuống '+B+C+'. Chân thật là '+real+' ('+pos+'). '+(onl==='no'?H+' không thuộc đường thẳng '+B+C+'. ':H+' thuộc '+B+C+'. ')+(pp==='no'?A+H+' không vuông góc '+B+C+'.':A+H+' ⟂ '+B+C+'.'),{actualFoot:nameF||Fp})}
// ------------------------------------------------------------------ giao điểm hai đường thẳng; hai đoạn cắt nhau
function lineX(A,B,C,D){const r=sub(B,A),s=sub(D,C),den=cross(r,s),qp=sub(C,A),nl=len(r)*len(s);if(nl<1e-300)return {bad:true};
  if(Math.abs(den)/nl<1e-9){const same=Math.abs(cross(qp,r))/(len(r)*len(qp)+1e-300)<1e-9||len(qp)<1e-12;return {parallel:true,same}}
  const t=cross(qp,s)/den,u=cross(qp,r)/den;return {t,u,at:[A[0]+r[0]*t,A[1]+r[1]*t]}}
const posOnSeg=(t,a,b)=>t<-1e-9?'ngoài đoạn '+a+b+' (kéo dài về phía '+a+')':(t>1+1e-9?'ngoài đoạn '+a+b+' (kéo dài về phía '+b+')':(Math.abs(t)<1e-9||Math.abs(t-1)<1e-9?'trùng đầu mút '+(Math.abs(t)<1e-9?a:b)+' của đoạn '+a+b:'nằm trong đoạn '+a+b));
function checkInter(pts,c){const X=c.point,[A,B]=c.a,[C,D]=c.b,r=lineX(P(pts,A),P(pts,B),P(pts,C),P(pts,D));
  if(r.bad)return {ok:null,verdict:'LỖI',explain:'Có đường thẳng xác định bởi hai điểm trùng nhau.'};
  if(r.parallel)return V(false,'no',r.same?'Đường thẳng '+A+B+' và '+C+D+' TRÙNG NHAU: không có giao điểm duy nhất, '+X+' không xác định.':A+B+' ∥ '+C+D+': hai đường thẳng KHÔNG cắt nhau nên không có giao điểm '+X+'.');
  const sc=scaleOf(pts),dx=len(sub(P(pts,X),r.at))/sc,lv=cls(dx),named=nameAtPt(pts,r.at,X),ps=posOnSeg(r.t,A,B)+'; '+posOnSeg(r.u,C,D);
  if(lv==='exact')return V(true,'exact',X+' là giao điểm của đường thẳng '+A+B+' và '+C+D+' ('+ps+').');
  if(lv==='approx')return V(true,'approx',X+' chỉ GẦN là giao điểm của '+A+B+' và '+C+D+' trong bản vẽ.');
  const o1=paramOn(pts,X,A,B).level!=='no',o2=paramOn(pts,X,C,D).level!=='no';
  return V(false,'no',X+' KHÔNG phải giao điểm của '+A+B+' và '+C+D+'. Giao điểm thật là '+(named?named:fmtPt(r.at))+' ('+ps+'). '+X+(o1?' thuộc ':' KHÔNG thuộc ')+A+B+', '+(o2?'thuộc ':'KHÔNG thuộc ')+C+D+'.',{actualIntersection:named||r.at})}
function checkSegCross(pts,c){const [A,B]=c.a,[C,D]=c.b,r=lineX(P(pts,A),P(pts,B),P(pts,C),P(pts,D)),e=1e-9;
  if(r.bad)return {ok:null,verdict:'LỖI',explain:'Có đoạn suy biến (hai đầu mút trùng nhau).'};
  if(r.parallel)return V(false,'no',r.same?'Đoạn '+A+B+' và '+C+D+' nằm trên cùng một đường thẳng: không cắt nhau tại một điểm.':A+B+' ∥ '+C+D+': hai đoạn KHÔNG cắt nhau.');
  const inA=r.t>e&&r.t<1-e,inC=r.u>e&&r.u<1-e,named=nameAtPt(pts,r.at),at=named?named:'một điểm không có tên';
  if(inA&&inC)return V(true,'exact','Đoạn '+A+B+' và '+C+D+' CẮT NHAU tại '+at+' (điểm này nằm trong cả hai đoạn).',{at:named||r.at});
  const touch=(r.t>=-e&&r.t<=1+e)&&(r.u>=-e&&r.u<=1+e);
  if(touch)return V(false,'no','Hai đoạn '+A+B+' và '+C+D+' chỉ CHẠM nhau ở đầu mút (tại '+at+'), không cắt nhau tại điểm nằm trong cả hai đoạn.');
  return V(false,'no','Hai đoạn '+A+B+' và '+C+D+' KHÔNG cắt nhau: đường thẳng '+A+B+' và '+C+D+' cắt nhau tại '+at+' nhưng điểm đó '+[!inA?posOnSeg(r.t,A,B):null,!inC?posOnSeg(r.u,C,D):null].filter(Boolean).join(' và ')+'.')}
// ------------------------------------------------------------------ tứ giác nội tiếp: đúng THỨ TỰ trên đường tròn
function checkCycQuad(pts,c){const names=c.names,N=nm(names);if(names.length!==4)return {ok:null,verdict:'LỖI',explain:'Tứ giác cần đúng 4 đỉnh.'};
  const dg=F.degenerateTriples(pts,names).filter(d=>d.level==='exact');if(dg.length)return degRes('KHÔNG phải tứ giác nội tiếp '+N+': các điểm '+dg.map(d=>d.points.join('-')).join('; ')+' thẳng hàng.');
  const cy=F.cyclic(pts,names);if(!cy.ok)return V(false,cy.level==='approx'?'approx':'no',N+' KHÔNG nội tiếp: '+cy.explain,{detail:{largestConcyclic:cy.largestConcyclic}});
  let C=null;for(const t of [[0,1,2],[0,1,3],[0,2,3],[1,2,3]]){C=circle3(pts,names[t[0]],names[t[1]],names[t[2]]);if(C)break}
  if(!C)return {ok:null,verdict:'LỖI',explain:'Không dựng được đường tròn qua '+N};
  const th=names.map(n=>({n,a:Math.atan2(P(pts,n)[1]-C.c[1],P(pts,n)[0]-C.c[0])})).sort((x,y)=>x.a-y.a).map(x=>x.n),
    same=(x,y)=>{for(let s=0;s<4;s++){const r=x.slice(s).concat(x.slice(0,s));if(r.every((v,i)=>v===y[i])||r.slice().reverse().every((v,i)=>v===y[i]))return true}return false};
  const act=nm(th),opp=[th[0]+th[2],th[1]+th[3]];
  if(same(th,names))return V(true,cy.level,'Tứ giác '+N+' NỘI TIẾP (4 điểm đồng viên và thứ tự trên đường tròn đúng là '+names.join('-')+'). Cặp đỉnh đối: '+names[0]+names[2]+', '+names[1]+names[3]+' (tổng hai góc đối = 180°).',{circleOrder:th});
  return V(false,'no','Bốn điểm '+names.join(',')+' ĐỒNG VIÊN nhưng thứ tự trên đường tròn là '+th.join('-')+', nên "tứ giác '+N+'" KHÔNG đúng thứ tự (hai cạnh cắt nhau). Tứ giác nội tiếp đúng là '+act+' với các cặp đỉnh đối '+opp.join(', ')+'.',{circleOrder:th,fix:{order:th},orderProblem:true})}
// ------------------------------------------------------------------ đối xứng
function checkSymm(pts,c){const A=P(pts,c.point),A2=P(pts,c.image),sc=scaleOf(pts);
  if(c.center){const r=F.isMidpoint(pts,c.center,[c.point,c.image]);return V(r.ok,r.level,r.ok?c.image+' đối xứng với '+c.point+' qua điểm '+c.center+' ('+c.center+' là trung điểm '+c.point+c.image+').':c.image+' KHÔNG đối xứng với '+c.point+' qua điểm '+c.center+': '+r.explain)}
  const [B,C]=c.line,PB=P(pts,B),PC=P(pts,C),d=sub(PC,PB),l2=dot(d,d),t=dot(sub(A,PB),d)/l2,Fp=[PB[0]+d[0]*t,PB[1]+d[1]*t],R=[2*Fp[0]-A[0],2*Fp[1]-A[1]],dv=len(sub(A2,R))/sc,lv=cls(dv),nameR=nameAtPt(pts,R,c.image);
  if(lv==='exact')return V(true,'exact',c.image+' đối xứng với '+c.point+' qua đường thẳng '+B+C+'.');
  if(lv==='approx')return V(true,'approx',c.image+' chỉ GẦN đối xứng với '+c.point+' qua '+B+C+' trong bản vẽ.');
  return V(false,'no',c.image+' KHÔNG đối xứng với '+c.point+' qua '+B+C+'. Điểm đối xứng thật của '+c.point+' là '+(nameR?nameR:fmtPt(R))+'.',{actualImage:nameR||R})}
// ------------------------------------------------------------------ móc vào F.check / F.parse / F.mine
const checkE=F.check;
F.check=function(pts,c){
  const T={shape:1,equilateral:1,foot:1,inter:1,onseg:1,onray:1,online:1,segcross:1,cycquad:1,symmetric:1};
  if(!T[c.type])return checkE(pts,c);
  const need=[].concat(c.names||[],c.point?[c.point]:[],c.from?[c.from]:[],c.image?[c.image]:[],c.center?[c.center]:[],c.line||[],c.a||[],c.b||[]);
  const miss=missingOf(pts,need);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
  try{switch(c.type){
    case 'shape':return checkShape(pts,c);case 'equilateral':return checkEqui(pts,c);case 'foot':return checkFoot(pts,c);case 'inter':return checkInter(pts,c);
    case 'onseg':case 'onray':case 'online':return checkOn(pts,c);case 'segcross':return checkSegCross(pts,c);case 'cycquad':return checkCycQuad(pts,c);case 'symmetric':return checkSymm(pts,c)}
  }catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}};
const parseE=F.parse;
F.parse=function(text){
  const s=String(text).trim(),sp=x=>x.trim().split(/\s+/).filter(Boolean),m0=s.match(/^(\S+)/),kw=m0?m0[1].toLowerCase():'',rest=s.slice(s.search(/\s|$/)).trim();
  if(/^(hbh|hcn|thoi|vuong|thang|thangcan|thangvuong|dieu)$/.test(kw))return {type:'shape',kind:kw,names:sp(rest)};
  switch(kw){
    case 'shape':{const t=sp(rest);return {type:'shape',kind:t[0],names:t.slice(1)}}
    case 'equi':return {type:'equilateral',names:sp(rest)};
    case 'foot':{const [a,b]=rest.split('|'),t=sp(a);return {type:'foot',point:t[0],from:t[1],line:sp(b)}}
    case 'inter':{const [x,r]=rest.split(':'),[a,b]=(r||'').split('|');return {type:'inter',point:sp(x)[0],a:sp(a||''),b:sp(b||'')}}
    case 'onseg':case 'onray':case 'online':return {type:kw,names:sp(rest)};
    case 'segcross':{const [a,b]=rest.split('|');return {type:'segcross',a:sp(a),b:sp(b||'')}}
    case 'cycquad':return {type:'cycquad',names:sp(rest)};
    case 'symm':{if(rest.includes(':')){const [a,o]=rest.split(':'),t=sp(a);return {type:'symmetric',point:t[0],image:t[1],center:sp(o)[0]}}const [a,b]=rest.split('|'),t=sp(a);return {type:'symmetric',point:t[0],image:t[1],line:sp(b||'')}}
  }
  return parseE(text)};
// khai thác hình đặc biệt: tứ giác lồi đặc biệt (từ MỌI bộ bốn điểm) và tam giác vuông
const mineE=F.mine;
F.mine=function(pts,opts){
  opts=opts||{};const m=mineE(pts,opts),names=Object.keys(pts),n=names.length;
  m.shapes=[];
  if(n<=(opts.shapesMax||26)){
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++)for(let l=k+1;l<n;l++){
      const q=[names[i],names[j],names[k],names[l]];
      if(F.orient(pts,q[0],q[1],q[2]).level==='exact'||F.orient(pts,q[0],q[1],q[3]).level==='exact'||F.orient(pts,q[0],q[2],q[3]).level==='exact'||F.orient(pts,q[1],q[2],q[3]).level==='exact')continue;
      const co=convexOrders(pts,q);if(!co.length)continue;const ord=co[0],info=quadInfo(pts,ord,'exact');if(info.kinds.length)m.shapes.push({order:ord,kinds:info.kinds,parallel:info.parallel})}
    m.shapes.sort((x,y)=>SHAPE_RANK.indexOf(x.kinds[0])-SHAPE_RANK.indexOf(y.kinds[0]))}
  m.rightTriangles=[];const seenRT=new Set();
  for(const ra of m.rightAngles||[]){if(!ra.vertex)continue;for(const a of ra.rays[0])for(const b of ra.rays[1]){const key=ra.vertex+'|'+[a,b].sort().join('');if(seenRT.has(key))continue;seenRT.add(key);m.rightTriangles.push({vertex:ra.vertex,legs:[a,b].sort()})}}
  return m};

// ================================================================== v3.1 — phần F: LỌC TRÙNG HỢP, mô tả sạch cho AI, gợi ý sửa
//  Ý tưởng: vẽ lại CÙNG MỘT hình nhiều lần (điểm tự do bị nhích ~1% kích thước, điểm dựng từ giả thiết tự tính lại).
//  Tính chất nào còn đúng ở MỌI bản vẽ ⇒ thuộc về cấu hình (giả thiết + hệ quả). Tính chất nào chỉ đúng ở bản gốc ⇒ TRÙNG HỢP do toạ độ đẹp.
F.version='3.1';
const nameTokF=s=>String(s).match(new RegExp(NAMEPAT,'g'))||[];
const ufNew=n=>{const p=Array.from({length:n},(_,i)=>i),f=x=>p[x]===x?x:(p[x]=f(p[x]));return {find:f,union:(a,b)=>{p[f(a)]=f(b)}}};
const compsF=(n,edges)=>{const u=ufNew(n),g=new Map();for(const [a,b] of edges)u.union(a,b);for(let i=0;i<n;i++){const r=u.find(i);(g.get(r)||g.set(r,[]).get(r)).push(i)}return [...g.values()]};
// nhóm các phần tử có quan hệ TƯƠNG ĐƯƠNG (bằng nhau, song song, đồng dạng…): rel(I,i,j) đúng ở mọi bản vẽ ⇒ cùng lớp
function refineEquiv(n,rel,use,limit){
  const edges=[];let full=true;
  if(n>limit){for(let i=0;i+1<n;i++){if(use.every(I=>rel(I,i,i+1)))edges.push([i,i+1]);else full=false}}
  else for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(use.every(I=>rel(I,i,j)))edges.push([i,j]);else full=false}
  return {groups:compsF(n,edges).filter(c=>c.length>=2),full}}
const maximalSets=sets=>{const all=[...sets.values()];return all.filter(S=>!all.some(T=>T!==S&&T.length>S.length&&S.every(x=>T.includes(x))))};
function refineCollinear(p,use){const k=p.length,sets=new Map();
  for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){const S=[i,j];for(let r=0;r<k;r++){if(r===i||r===j)continue;if(use.every(I=>F.orient(I,p[i],p[j],p[r]).level==='exact'))S.push(r)}
    if(S.length>=3){S.sort((a,b)=>a-b);sets.set(S.join(','),S)}}
  return maximalSets(sets)}
const onCircleI=(I,a,b,c,r)=>{const C=circle3(I,a,b,c);return !!C&&cls(Math.abs(len(sub(P(I,r),C.c))-C.r)/C.r)==='exact'};
function refineCocircular(p,use){const k=p.length,sets=new Map();
  for(let i=0;i<k;i++)for(let j=i+1;j<k;j++)for(let l=j+1;l<k;l++){
    if(use.some(I=>!circle3(I,p[i],p[j],p[l])))continue;
    const S=[i,j,l];for(let r=0;r<k;r++){if(r===i||r===j||r===l)continue;if(use.every(I=>onCircleI(I,p[i],p[j],p[l],p[r])))S.push(r)}
    if(S.length>=4){S.sort((a,b)=>a-b);sets.set(S.join(','),S)}}
  return maximalSets(sets)}
const angEqI=(I,a,b)=>{const x=F.angleInfo(I,...a),y=F.angleInfo(I,...b);return !!(x.valid&&y.valid&&cls(Math.abs(x.deg-y.deg)/180)==='exact')};
const emptyLike=m=>{const o={};for(const k of Object.keys(m))o[k]=Array.isArray(m[k])?[]:m[k];return o};
// ------------------------------------------------------------------ lọc: trả {generic, accidental, info}
F.refine=function(instances,opts){
  opts=opts||{};
  const base=instances[0],LIM=opts.refineMaxGroup||60;
  const sameF=instances.map((I,i)=>i===0||F.sameConfig(base,I)),use=instances.filter((_,i)=>sameF[i]);
  const m=opts._mined||F.mine(base,opts);
  const info={instances:instances.length,sameConfig:use.length,otherConfig:instances.length-use.length,refined:use.length>=3};
  if(!info.refined){info.warning='Chỉ có '+use.length+' bản vẽ cùng cấu hình (<3) nên CHƯA lọc được trùng hợp: các mục dưới đây chưa được kiểm tra tính tổng quát.';return {generic:m,accidental:emptyLike(m),info}}
  const ev=fn=>use.every(I=>{try{return !!fn(I)}catch(e){return false}});
  const G=emptyLike(m),A=emptyLike(m);
  // --- thẳng hàng
  for(const g of m.collinear){const p=g.points;
    if(ev(I=>F.collinear(I,p).level==='exact')){G.collinear.push(g);continue}
    A.collinear.push(g);
    if(p.length<=30)for(const S of refineCollinear(p,use))G.collinear.push({points:S.map(i=>p[i]),level:'exact'})}
  // --- đồng viên (+ tâm có tên, đường kính chỉ giữ nếu luôn đúng)
  const cocFix=(g,p,S)=>{const O=g.centerName,r0=S[0];
    const keepC=O&&ev(I=>S.every(x=>{const d1=len(sub(P(I,x),P(I,O))),d0=len(sub(P(I,r0),P(I,O)));return cls(Math.abs(d1-d0)/(d0+1e-300))==='exact'}));
    if(O&&!keepC)A.equidistant.push({center:O,points:S.slice(),radius:g.radius,note:'tâm '+O+' của đường tròn này chỉ đúng ở bản vẽ gốc'});
    const dm=(g.diameters||[]).filter(d=>S.includes(d[0])&&S.includes(d[1]));
    const dmOk=dm.filter(d=>ev(I=>{const C=circle3(I,S[0],S[1],S[2]);return !!C&&len(sub(mid2(P(I,d[0]),P(I,d[1])),C.c))/C.r<EX}));
    for(const d of dm)if(!dmOk.includes(d))A.diameters.push({circle:S.slice(),diameter:d,center:O||null,others:S.filter(x=>!d.includes(x)),note:'chỉ đúng ở bản vẽ gốc'});
    return {points:S.slice(),center:g.center,radius:g.radius,centerName:keepC?O:null,diameters:dmOk}};
  for(const g of m.cocircular){const p=g.points;
    if(p.length>=3&&ev(I=>{const C=circle3(I,p[0],p[1],p[2]);return !!C&&p.every(x=>cls(Math.abs(len(sub(P(I,x),C.c))-C.r)/C.r)==='exact')})){G.cocircular.push(cocFix(g,p,p));continue}
    A.cocircular.push(g);
    if(p.length<=26)for(const S of refineCocircular(p,use))G.cocircular.push(cocFix(g,p,S.map(i=>p[i])))}
  // --- song song (lớp tương đương các đường)
  for(const g of m.parallel){const r=refineEquiv(g.lines.length,(I,i,j)=>F.parallel(I,g.pairs[i],g.pairs[j]).level==='exact',use,LIM);
    for(const c of r.groups)G.parallel.push({lines:c.map(i=>g.lines[i]),pairs:c.map(i=>g.pairs[i]),level:'exact'});if(!r.full)A.parallel.push(g)}
  // --- vuông góc (từng cặp)
  for(const g of m.perpendicular){if(ev(I=>F.perpendicular(I,g.pairs[0],g.pairs[1]).level==='exact'))G.perpendicular.push(g);else A.perpendicular.push(g)}
  // --- độ dài bằng nhau
  for(const g of m.equalLen){const S=g.segments.map(segNames),r=refineEquiv(S.length,(I,i,j)=>F.cmpLen(I,S[i],S[j]).level==='exact',use,LIM);
    for(const c of r.groups)G.equalLen.push({segments:c.map(i=>g.segments[i]),length:g.length});if(!r.full)A.equalLen.push(g)}
  // --- trung điểm
  for(const g of m.midpoint){if(ev(I=>F.isMidpoint(I,g.point,g.of).level==='exact'))G.midpoint.push(g);else A.midpoint.push(g)}
  // --- góc vuông tại đỉnh có tên / giữa hai đường không giao tại điểm có tên
  const perpPairs=new Map();for(const g of m.perpendicular)perpPairs.set(g.lines.join('|'),g.pairs);
  for(const g of m.rightAngles){let f;
    if(g.vertex)f=I=>{const a=g.rays[0][0],b=g.rays[1][0],x=F.angleInfo(I,a,g.vertex,b);return x.valid&&cls(Math.abs(Math.cos(x.deg*Math.PI/180)))==='exact'};
    else{const pr=perpPairs.get(g.lines.join('|'));f=pr?(I=>F.perpendicular(I,pr[0],pr[1]).level==='exact'):null}
    if(f&&ev(f))G.rightAngles.push(g);else A.rightAngles.push(g)}
  // --- tam giác cân
  for(const g of m.isosceles){const [b0,b1]=g.base;if(ev(I=>F.cmpLen(I,[g.apex,b0],[g.apex,b1]).level==='exact'&&F.orient(I,b0,g.apex,b1).level==='no'))G.isosceles.push(g);else A.isosceles.push(g)}
  // --- điểm cách đều một tâm (≥3 điểm)
  for(const g of m.equidistant){const p=g.points,r=refineEquiv(p.length,(I,i,j)=>{const a=len(sub(P(I,p[i]),P(I,g.center))),b=len(sub(P(I,p[j]),P(I,g.center)));return cls(Math.abs(a-b)/(Math.max(a,b)+1e-300))==='exact'},use,LIM);
    for(const c of r.groups)if(c.length>=3)G.equidistant.push({center:g.center,points:c.map(i=>p[i]),radius:g.radius});if(!r.full)A.equidistant.push(g)}
  // --- trung trực
  for(const g of m.perpBisectors){const [c,d]=g.line,[a,b]=g.of;
    if(ev(I=>F.cmpLen(I,[c,a],[c,b]).level==='exact'&&F.cmpLen(I,[d,a],[d,b]).level==='exact'&&len(sub(P(I,c),P(I,d)))>1e-9))G.perpBisectors.push(g);else A.perpBisectors.push(g)}
  // --- góc bằng nhau
  for(const g of m.equalAngles){const r=refineEquiv(g.angles.length,(I,i,j)=>angEqI(I,g.angles[i],g.angles[j]),use,LIM);
    for(const c of r.groups){const an=c.map(i=>g.angles[i]),rel=new Set();for(let i=0;i<an.length&&i<5;i++)for(let j=i+1;j<an.length&&j<5;j++)rel.add(F.angleRel(base,an[i],an[j]).relation);
      const cst=ev(I=>{const x=F.angleInfo(I,...an[0]);return x.valid&&Math.abs(x.deg-g.deg)<1e-6});G.equalAngles.push({deg:cst?g.deg:null,angles:an,relations:[...rel]})}
    if(!r.full)A.equalAngles.push(g)}
  // --- tam giác đồng dạng (đỉnh theo thứ tự tương ứng)
  for(const g of m.similar){const T=g.triangles,r=refineEquiv(T.length,(I,i,j)=>F.similar(I,T[i],T[j]).level==='exact',use,LIM);
    for(const c of r.groups){const tr=c.map(i=>T[i]),cong=ev(I=>tr.every((t,i)=>i===0||cls(Math.abs(F.similar(I,tr[0],t).ratio[0]-1))==='exact'));G.similar.push({triangles:tr,congruent:cong})}
    if(!r.full)A.similar.push(g)}
  // --- đồng quy ở điểm không tên
  for(const g of m.concurrent){const ls=g.lines.map(s=>{const t=nameTokF(s);return [t[0],t[t.length-1]]});
    if(ev(I=>{const X=lineInterPts(I,ls[0],ls[1]);if(!X)return false;const a=P(I,ls[2][0]),b=P(I,ls[2][1]);return Math.abs(cross(sub(b,a),sub(X,a)))/(len(sub(b,a))*scaleOf(I))<EX}))G.concurrent.push(g);else A.concurrent.push(g)}
  // --- tiếp tuyến, hai đường tròn tiếp xúc, tâm đặc biệt, phân giác
  for(const t of (m.tangents||[])){const X=t.line.find(x=>x!==t.point),c3=t.circle.slice(0,3);
    if(ev(I=>F._eval.tan(I,{a:[t.point,X,c3]}).level==='exact')){const circ=t.circle.filter(q=>ev(I=>onCircleI(I,c3[0],c3[1],c3[2],q)));G.tangents.push(Object.assign({},t,{circle:circ}))}else A.tangents.push(t)}
  for(const t of (m.tangentCircles||[])){const c=t.circles.map(s=>s.slice(0,3));
    if(ev(I=>{const C1=circle3(I,...c[0]),C2=circle3(I,...c[1]);return !!C1&&!!C2&&F.tangentCircles(I,C1,C2).level==='exact'}))G.tangentCircles.push(t);else A.tangentCircles.push(t)}
  for(const q of (m.centers||[])){if(ev(I=>F._eval.center(I,{a:[q.point,q.of,q.kind]}).level==='exact'))G.centers.push(q);else A.centers.push(q)}
  for(const b of (m.bisectors||[])){if(ev(I=>F._eval.bis(I,{a:[b.vertex,b.ray[0],b.between[0][0],b.between[1][0]]}).level==='exact')){const cst=ev(I=>{const x=F.angleInfo(I,b.between[0][0],b.vertex,b.between[1][0]);return x.valid&&Math.abs(x.deg-b.deg)<1e-6});G.bisectors.push(Object.assign({},b,{deg:cst?b.deg:null}))}else A.bisectors.push(b)}
  // --- hình đặc biệt (tứ giác): giữ từng LOẠI luôn đúng; các loại chỉ đúng ở bản gốc → trùng hợp
  for(const s of (m.shapes||[])){const ok=[],bad=[];
    for(const k of s.kinds)(ev(I=>{const pg=F.polygon(I,s.order);return pg.simple&&pg.convex&&quadInfo(I,s.order,'exact').kinds.includes(k)})?ok:bad).push(k);
    if(ok.length)G.shapes.push({order:s.order,kinds:ok,parallel:{ab_dc:ev(I=>quadInfo(I,s.order,'exact').parallel.ab_dc),ad_bc:ev(I=>quadInfo(I,s.order,'exact').parallel.ad_bc)}});
    if(bad.length)A.shapes.push({order:s.order,kinds:bad,parallel:s.parallel})}
  // --- suy ra: tam giác vuông, bộ ba suy biến, đường kính (chỉ từ phần luôn đúng)
  G.rightTriangles=[];const seenRT=new Set();
  for(const ra of G.rightAngles){if(!ra.vertex)continue;for(const a of ra.rays[0])for(const b of ra.rays[1]){const key=ra.vertex+'|'+[a,b].sort().join('');if(seenRT.has(key))continue;seenRT.add(key);G.rightTriangles.push({vertex:ra.vertex,legs:[a,b].sort()})}}
  G.degenerate=[];const seenD=new Set();
  for(const g of G.collinear){const p=g.points;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(let k=j+1;k<p.length;k++){const key=[p[i],p[j],p[k]].slice().sort().join('|');if(!seenD.has(key)){seenD.add(key);G.degenerate.push([p[i],p[j],p[k]])}}}
  G.diameters=[];for(const g of G.cocircular)for(const d of g.diameters||[])G.diameters.push({circle:g.points,diameter:d,center:g.centerName,others:g.points.filter(x=>!d.includes(x))});
  A.rightTriangles=[];A.degenerate=[];
  const cnt=o=>['collinear','cocircular','parallel','perpendicular','equalLen','midpoint','rightAngles','isosceles','equidistant','perpBisectors','equalAngles','similar','concurrent','tangents','tangentCircles','centers','bisectors','shapes'].reduce((s,k)=>s+((o[k]||[]).length),0);
  info.genericItems=cnt(G);info.accidentalItems=cnt(A);
  return {generic:G,accidental:A,info}};
// ------------------------------------------------------------------ lọc theo điểm "tiêu điểm" (hình chằng chịt: chỉ xem phần liên quan)
function itemNames(it,out){out=out||new Set();
  const walk=(v,key)=>{if(v==null)return;if(typeof v==='string'){if(['kind','level','note','label','relations'].includes(key))return;if(new RegExp('^('+NAMEPAT+')+$').test(v))for(const t of nameTokF(v))out.add(t);return}
    if(Array.isArray(v)){for(const x of v)walk(x,key);return}
    if(typeof v==='object'){for(const k of Object.keys(v))if(!['deg','radius','center','length','at','level','kind','note','relations','label','parallel'].includes(k)||k==='center'&&typeof v[k]==='string')walk(v[k],k)}};
  walk(it,'');return out}
F.itemNames=itemNames;
function focusMined(m,focus,mode){const fs=new Set(focus),keep=it=>{const s=itemNames(it);return mode==='all'?[...fs].every(x=>s.has(x)):[...fs].some(x=>s.has(x))},o={};
  for(const k of Object.keys(m))o[k]=Array.isArray(m[k])?m[k].filter(keep):m[k];return o}
F.focusMined=focusMined;
// ------------------------------------------------------------------ loại tam giác theo các bản vẽ (cho mục "từ các đoạn đã vẽ")
function triKinds(base,use,T){
  const t=F.triangle(base,T);if(t.degenerate)return null;
  const ev=fn=>use.every(I=>{try{return !!fn(I)}catch(e){return false}}),right=[],iso=[],rightX=[],isoX=[];
  const rt=(I,v)=>{const o=T.filter(x=>x!==v),x=F.angleInfo(I,o[0],v,o[1]);return x.valid&&cls(Math.abs(Math.cos(x.deg*Math.PI/180)))==='exact'};
  for(const v of T)if(rt(base,v))(ev(I=>rt(I,v))?right:rightX).push(v);
  for(const v of t.isoscelesAt){const o=T.filter(x=>x!==v);(ev(I=>F.cmpLen(I,[v,o[0]],[v,o[1]]).level==='exact')?iso:isoX).push(v)}
  return {right,iso,rightX,isoX,equilateral:iso.length===3}}
F.triKinds=triKinds;
const triText=(T,k)=>'△'+T.join('')+': '+(k.equilateral?'đều':[k.right.length?'vuông tại '+k.right.join(','):'',k.iso.length?'cân tại '+k.iso.join(','):''].filter(Boolean).join(', ')||'thường')+((k.rightX.length||k.isoX.length)?'  [trùng hợp, KHÔNG dùng: '+[k.rightX.length?'vuông tại '+k.rightX.join(','):'',k.isoX.length?'cân tại '+k.isoX.join(','):''].filter(Boolean).join(', ')+']':'');
// ------------------------------------------------------------------ mô tả hình cho AI — bản đã lọc trùng hợp
const descD=F.describe;
F.describe=function(pts,opts){
  opts=opts||{};
  const refInst=opts.instances&&opts.instances.length?[pts].concat(opts.instances):null;
  if(!refInst&&!opts.focus&&!opts.header)return descD(pts,opts);
  const names=Object.keys(pts);let R=null,Gm,Am=null;
  if(refInst){R=F.refine(refInst,Object.assign({},opts,{instances:null}));Gm=R.generic;Am=R.accidental}else Gm=F.mine(pts,opts);
  if(opts.focus&&opts.focus.length){const f=Array.isArray(opts.focus)?opts.focus:nameTokF(opts.focus);Gm=focusMined(Gm,f,opts.focusMode||'any');if(Am)Am=focusMined(Am,f,opts.focusMode||'any')}
  const genLines=R&&R.info.refined?Gm.collinear.map(g=>g.points):null;
  const o2=Object.assign({},opts,{_m:Gm,_genLines:genLines,instances:null,maxChars:1e9,edges:null,focus:null,header:null});
  const body=descD(pts,o2).split('\n').filter(Boolean),out=[];
  // đưa các mục mới vào đúng chỗ: tứ giác đặc biệt, tam giác vuông
  let shp=(Gm.shapes||[]),plainTr=0;if(!opts.allShapes){const f=shp.filter(x=>!(x.kinds.length===1&&x.kinds[0]==='thang'));plainTr=shp.length-f.length;shp=f}
  if(shp.length||plainTr){const lim=(arr,f)=>{const a=arr.slice(0,opts.cap||40).map(f);if(arr.length>(opts.cap||40))a.push('… (+'+(arr.length-(opts.cap||40))+')');return a};
    body.push('TỨ GIÁC ĐẶC BIỆT (đỉnh viết ĐÚNG thứ tự liên tiếp theo chu vi): '+(shp.length?lim(shp,s=>s.order.join('')+' là '+s.kinds.map(k=>SHAPE_KINDS[k]).join(', ')+(parText(s,s.order).length?' ('+parText(s,s.order).join(', ')+')':'')).join('; '):'(không có)')+(plainTr?'  [còn '+plainTr+' hình thang thường chưa liệt kê: hỏi bằng khẳng định "thang A B C D"]':''))}
  if(Gm.rightTriangles&&Gm.rightTriangles.length){const by={};for(const r of Gm.rightTriangles)(by[r.vertex]=by[r.vertex]||[]).push('△'+r.legs[0]+r.vertex+r.legs[1]);body.push('TAM GIÁC VUÔNG (gom theo đỉnh góc vuông): '+Object.keys(by).map(v=>'tại '+v+': '+by[v].join(', ')).join('; '))}
  if(opts.edges){const use=refInst?refInst.filter((I,i)=>i===0||F.sameConfig(pts,I)):[pts],adj={};
    for(const [a,b] of opts.edges){(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)}
    const ns=Object.keys(adj).sort(),tri=[],quad=[];
    for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){if(!adj[ns[i]].has(ns[j]))continue;for(let k=j+1;k<ns.length;k++)if(adj[ns[i]].has(ns[k])&&adj[ns[j]].has(ns[k])){const T=[ns[i],ns[j],ns[k]],kk=triKinds(pts,use,T);if(kk)tri.push(triText(T,kk))}}
    for(let i=0;i<ns.length;i++)for(let j=0;j<ns.length;j++){if(j===i||!adj[ns[i]].has(ns[j]))continue;for(let k=0;k<ns.length;k++){if(k===i||k===j||!adj[ns[j]].has(ns[k]))continue;for(let l=0;l<ns.length;l++){if([i,j,k].includes(l)||!adj[ns[k]].has(ns[l])||!adj[ns[l]].has(ns[i]))continue;
      const cyc=[ns[i],ns[j],ns[k],ns[l]];if(cyc[0]!==cyc.slice().sort()[0]||cyc[1]>cyc[3])continue;const pg=F.polygon(pts,cyc);if(pg.simple&&pg.convex){
        const kg=use.length>=3?quadInfo(pts,cyc,'exact').kinds.filter(x=>use.every(I=>{try{return quadInfo(I,cyc,'exact').kinds.includes(x)}catch(e){return false}})):quadInfo(pts,cyc,'exact').kinds;
        quad.push(cyc.join('')+(kg.length?' ('+kg.map(x=>SHAPE_KINDS[x]).join(', ')+')':''))}}}}
    if(tri.length)body.push('TAM GIÁC (từ các đoạn đã vẽ; chỉ nêu loại LUÔN ĐÚNG): '+tri.join(' | '));
    if(quad.length)body.push('TỨ GIÁC LỒI (đỉnh theo thứ tự, từ các đoạn đã vẽ): '+quad.join('; '))}
  const ptsList=names.join(' ');
  out.push('HÌNH có '+names.length+' điểm: '+ptsList+(opts.focus&&opts.focus.length?'  [đang lọc theo điểm: '+(Array.isArray(opts.focus)?opts.focus:nameTokF(opts.focus)).join(',')+']':''));
  if(R){out.push(R.info.refined?'ĐÃ LỌC TRÙNG HỢP bằng '+R.info.sameConfig+' bản vẽ cùng cấu hình (vẽ lại hình, điểm tự do nhích nhẹ): mọi mục dưới đây (trừ mục TRÙNG HỢP) ĐÚNG Ở MỌI BẢN VẼ ⇒ là tính chất của hình, dùng được (vẫn phải nêu LÝ DO chứng minh từ giả thiết).':'⚠ '+R.info.warning)}
  else out.push('CHƯA lọc trùng hợp (không có bản vẽ nào khác để so): tính chất nào đúng do toạ độ "đẹp" của bản vẽ này vẫn có thể bị liệt kê. Hãy gọi lại kèm các bản vẽ nhích nhẹ.');
  let lines=out.concat(body);
  if(Am&&R.info.refined){const lim=(arr,f)=>{const cap=opts.accCap||6,a=arr.slice(0,cap).map(f);if(arr.length>cap)a.push('… (+'+(arr.length-cap)+' mục nữa)');return a},acc=[];
    if(Am.collinear.length)acc.push('thẳng hàng '+lim(Am.collinear,g=>g.points.join('-')).join('; '));
    if(Am.cocircular.length)acc.push('đồng viên '+lim(Am.cocircular,g=>g.points.join(',')).join('; '));
    if(Am.parallel.length)acc.push('song song '+lim(Am.parallel,g=>g.lines.join('//')).join('; '));
    if(Am.perpendicular.length)acc.push('vuông góc '+lim(Am.perpendicular,g=>g.lines.join('⟂')).join('; '));
    if(Am.rightAngles.filter(r=>r.vertex).length)acc.push('góc vuông '+lim(Am.rightAngles.filter(r=>r.vertex),r=>'tại '+r.vertex+' ('+r.rays[0][0]+'/'+r.rays[1][0]+')').join('; '));
    if(Am.equalLen.length)acc.push('độ dài '+lim(Am.equalLen,g=>g.segments.join('=')).join('; '));
    if(Am.midpoint.length)acc.push('trung điểm '+lim(Am.midpoint,g=>g.point+' của '+g.of.join('')).join('; '));
    if(Am.isosceles.length)acc.push('cân '+lim(Am.isosceles,g=>'△'+g.base[0]+g.apex+g.base[1]+' tại '+g.apex).join('; '));
    if(Am.equidistant.length)acc.push('cách đều '+lim(Am.equidistant,g=>g.center+' cách đều '+g.points.join(',')).join('; '));
    if(Am.equalAngles.length)acc.push('góc bằng nhau '+lim(Am.equalAngles,g=>g.angles.map(a=>ang3(...a)).join('=')).join('; '));
    if(Am.similar.length)acc.push('đồng dạng '+lim(Am.similar,g=>g.triangles.map(t=>'△'+t.join('')).join('~')).join('; '));
    {const sh=Am.shapes.filter(x=>!(x.kinds.length===1&&x.kinds[0]==='thang'));if(sh.length)acc.push('hình đặc biệt '+lim(sh,s=>s.order.join('')+' ('+s.kinds.map(k=>SHAPE_KINDS[k]).join(', ')+')').join('; '))}
    for(const k of ['tangents','centers','bisectors','concurrent','tangentCircles','perpBisectors','diameters'])if((Am[k]||[]).length)acc.push(({tangents:'tiếp tuyến',centers:'điểm đặc biệt tam giác',bisectors:'phân giác',concurrent:'đồng quy',tangentCircles:'hai đường tròn tiếp xúc',perpBisectors:'trung trực',diameters:'đường kính'})[k]+' ('+Am[k].length+' mục)');
    lines.push(acc.length?'TRÙNG HỢP — đúng ở bản vẽ này nhưng KHÔNG đúng khi vẽ lại hình ⇒ do toạ độ đặc biệt, TUYỆT ĐỐI KHÔNG dùng làm sự thật: '+acc.join(' | '):'TRÙNG HỢP: không có (mọi tính chất tìm thấy đều luôn đúng).')}
  // rút gọn có ưu tiên: luôn giữ tiêu đề và mục TRÙNG HỢP; cắt dần các mục dài nhất; cuối cùng mới bỏ hẳn các mục ít quan trọng
  const max=opts.maxChars||7000,must=/^(HÌNH|ĐÃ LỌC|⚠|CHƯA|TRÙNG HỢP)/,keepFirst=/^(THẲNG HÀNG|ĐỒNG VIÊN|GÓC VUÔNG|SONG SONG|VUÔNG GÓC|TRUNG ĐIỂM|TRUNG TRỰC)/;
  const total=()=>lines.reduce((s,x)=>s+x.length+1,0);
  const shrinkLine=(i,minLen)=>{const x=lines[i],cut=Math.max(minLen,Math.floor(x.length*0.6)),at=x.lastIndexOf('; ',cut),mark=' … (đã rút gọn; dùng focus hoặc gs_check_facts để hỏi riêng)';if(x.length<=minLen+mark.length)return false;lines[i]=x.slice(0,at>40?at:cut)+mark;return true};
  for(let it=0;it<200&&total()>max;it++){let bi=-1,bl=0;
    lines.forEach((x,i)=>{if(must.test(x)||x.length<=260)return;const w=keepFirst.test(x)?x.length*0.5:x.length;if(w>bl){bl=w;bi=i}});
    if(bi<0)break;if(!shrinkLine(bi,200))break}
  if(total()>max){ // vẫn dài: bỏ các mục không bắt buộc từ cuối lên, thay bằng một dòng báo
    const dropped=[];for(let i=lines.length-1;i>=0&&total()>max;i--){if(must.test(lines[i]))continue;dropped.push(lines[i].split(':')[0]);lines.splice(i,1)}
    if(dropped.length){const k=lines.findIndex(x=>/^TRÙNG HỢP/.test(x));lines.splice(k<0?lines.length:k,0,'(đã lược các mục: '+dropped.reverse().join(', ')+' — hỏi riêng bằng focus/gs_check_facts)')}}
  let txt=lines.join('\n');if(txt.length>max){const ti=lines.findIndex(x=>/^TRÙNG HỢP/.test(x));if(ti>=0){const budget=Math.max(300,max-(total()-lines[ti].length)-10);lines[ti]=lines[ti].slice(0,budget)+' …';txt=lines.join('\n')}if(txt.length>max)txt=txt.slice(0,max)+' …'}
  return txt};
// ------------------------------------------------------------------ gợi ý sửa khi khẳng định SAI (dựa trên các tính chất thật của bản vẽ hiện tại)
const mineCacheF=new WeakMap(),mineOfF=pts=>{let m=mineCacheF.get(pts);if(!m){m=F.mine(pts,{});mineCacheF.set(pts,m)}return m};
function suggestFor(pts,c,r){
  if(!r||r.ok!==false||['SUY BIẾN','THIẾU ĐIỂM','LỖI','LỖI CÚ PHÁP','KHÔNG HỖ TRỢ'].includes(r.verdict))return null;
  let m;try{m=mineOfF(pts)}catch(e){return null}
  const lineHas=(s,p)=>{const t=nameTokF(s);return p.every(x=>t.includes(x))};
  switch(c.type){
    case 'parallel':case 'perp':{const grp=c.type==='parallel'?m.parallel:m.perpendicular,key=c.type==='parallel'?'∥':'⟂',L=c.a,out=[];
      for(const g of grp){const i=g.lines.findIndex(s=>lineHas(s,L));if(i>=0)for(let j=0;j<g.lines.length;j++)if(j!==i)out.push(g.lines[j])}
      const nm0=L.join('');return out.length?'Trong hình, đường '+nm0+' thật sự '+(c.type==='parallel'?'song song':'vuông góc')+' với: '+[...new Set(out)].join(', ')+'.':'Trong hình, KHÔNG có đường nào (qua ≥2 điểm có tên) '+(c.type==='parallel'?'song song':'vuông góc')+' với '+nm0+'.'}
    case 'midpoint':{const [a,b]=c.of,M=[(P(pts,a)[0]+P(pts,b)[0])/2,(P(pts,a)[1]+P(pts,b)[1])/2],nmM=nameAtPt(pts,M,null),mine=m.midpoint.filter(q=>q.point===c.point).map(q=>q.of.join(''));
      return (nmM?'Trung điểm thật của '+a+b+' là '+nmM+'. ':'Không có điểm nào mang tên là trung điểm của '+a+b+'. ')+(mine.length?c.point+' thật sự là trung điểm của: '+mine.join(', ')+'.':c.point+' không là trung điểm của đoạn nào trong hình.')}
    case 'right':{const v=c.names[1],ra=m.rightAngles.filter(x=>x.vertex===v);return ra.length?'Góc vuông thật tại '+v+': '+ra.map(x=>'∠'+x.rays[0][0]+v+x.rays[1][0]).join(', ')+'.':'Tại '+v+' KHÔNG có góc vuông nào giữa các tia đã đặt tên.'}
    case 'collinear':{const near=m.collinear.filter(g=>c.names.filter(x=>g.points.includes(x)).length>=2);return near.length?'Các đường thẳng thật chứa ≥2 điểm trong số đó: '+near.map(g=>g.points.join('-')).join('; ')+'.':null}
    case 'isosceles':{const ap=c.apex,is=m.isosceles.filter(x=>x.apex===ap);return is.length?'Tam giác cân thật tại '+ap+': '+is.map(x=>'△'+x.base[0]+ap+x.base[1]).join(', ')+'.':'Không có tam giác cân nào tại '+ap+' trong hình.'}
    default:return null}}
F.suggestFor=suggestFor;
const checkF=F.check;
F.check=function(pts,c){const r=checkF(pts,c);if(r&&r.ok===false&&!r.suggest){try{const s=suggestFor(pts,c,r);if(s)r.suggest=s}catch(e){}}return r};
// ------------------------------------------------------------------ API mở rộng: run({op:'refine'|'describe'|'check'...}) — op mới
const runF=F.run;
F.run=function(req){
  if(req.op==='refine'){const R=F.refine(req.instances,req.opts||{});return {info:R.info,generic:R.generic,accidental:R.accidental}}
  return runF(req)};
F.ops=(F.ops||[]).concat(['refine']);


// ================================================================== v3.2 — phần G: nối với app (kiểm có đường tròn khai báo, báo cáo cho AI)
F.version='3.2';
// Kiểm MỘT khẳng định (chuỗi cú pháp gọn hoặc khẳng định đã parse). opts.circles: đường tròn khai báo trong hình (khóa = tên tâm, vd {O:{c:'O',through:'B'}});
// opts.instances: các bản vẽ khác CÙNG cấu hình ⇒ trả thêm holdsIn/generic (luôn đúng hay chỉ trùng hợp). Không bao giờ ném lỗi: lỗi thành verdict.
F.checkWith=function(pts,claim,opts){
  opts=opts||{};let c;
  if(typeof claim==='string'){try{c=F.parse(claim)}catch(e){return {claim,ok:null,verdict:'LỖI CÚ PHÁP',explain:String(e&&e.message||e)}}}
  else c=Object.assign({},claim);
  if(opts.circles)c.circles=Object.assign({},c.circles||{},opts.circles);
  let r;
  try{r=opts.instances&&opts.instances.length?F.checkAcross([pts].concat(opts.instances),c):F.check(pts,c)}
  catch(e){return {claim:typeof claim==='string'?claim:undefined,ok:null,verdict:'LỖI',explain:String(e&&e.message||e)}}
  if(typeof claim==='string')r.claim=claim;
  return r};
// ------------------------------------------------------------------ báo cáo cho AI/người: R = {results[], unparsed[]?}; mỗi result: {claim, ok, verdict, explain, suggest?, holdsIn?, generic?, src?}
// Thứ tự ưu tiên khi quá dài: SAI (kèm lý do, gợi ý) → ĐÚNG NHƯNG TRÙNG HỢP → KHÔNG ĐỌC ĐƯỢC → danh sách ĐÚNG (rút gọn trước tiên).
F.formatReport=function(R,opts){
  opts=opts||{};const max=opts.maxChars||12000,res=R.results||[],unp=R.unparsed||[],par=R.partial||[];
  const clip=(s,n)=>{s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
  const cnt={};for(const r of res)cnt[r.verdict]=(cnt[r.verdict]||0)+1;
  const isAcc=r=>r.ok===true&&/CHỈ ĐÚNG|CÙNG THỨ TỰ/.test(r.generic||'');
  const bad=res.filter(r=>r.ok===false||r.ok===null),acc=res.filter(isAcc),good=res.filter(r=>r.ok===true&&!isAcc(r));
  const accHard=acc.filter(r=>/CHỈ ĐÚNG/.test(r.generic)),accOrder=acc.filter(r=>!/CHỈ ĐÚNG/.test(r.generic));
  const nInst=(()=>{const m=res.map(r=>/\/(\d+)$/.exec(r.holdsIn||'')).find(Boolean);return m?+m[1]:0})();
  const head=[];
  head.push('KẾT QUẢ SOI FACT — '+res.length+' khẳng định về hình'+(unp.length?', '+unp.length+' câu chưa đọc được':'')+(par.length?', '+par.length+' câu chỉ đọc được một phần':'')+'.');
  head.push('Tổng: '+(['ĐÚNG','SAI','GẦN ĐÚNG','SUY BIẾN','THIẾU ĐIỂM','LỖI CÚ PHÁP','KHÔNG HỖ TRỢ','LỖI'].filter(k=>cnt[k]).map(k=>k+' '+cnt[k]).join(' · ')||'(trống)')+(acc.length?' · trong đó '+acc.length+' ĐÚNG NHƯNG CHỈ DO TRÙNG HỢP/PHỤ THUỘC THỨ TỰ':'')+'.');
  if(nInst)head.push('Đã đối chiếu trên '+nInst+' bản vẽ cùng cấu hình (vẽ lại hình, điểm tự do nhích nhẹ): "luôn đúng" = tính chất của hình; "chỉ đúng ở bản vẽ này" = trùng hợp do toạ độ.');
  else head.push('Chưa đối chiếu nhiều bản vẽ: khẳng định ĐÚNG có thể chỉ đúng do toạ độ "đẹp" của hình hiện tại.');
  const sec=[];
  const badLines=bad.map((r,i)=>{const o=[(i+1)+'. ['+r.verdict+'] '+clip(r.claim,160)+(r.holdsIn&&!/^0\//.test(r.holdsIn)?'   (đúng ở '+r.holdsIn+' bản vẽ)':'')];
    if(r.src)o.push('   câu gốc: “'+clip(r.src,220)+'”');
    o.push('   lý do: '+clip(r.explain,opts.expLen||380));
    if(r.suggest)o.push('   gợi ý: '+clip(r.suggest,300));
    return o.join('\n')});
  if(bad.length)sec.push({k:'bad',t:'✗ KHÔNG ĐÚNG ('+bad.length+') — sửa lại hoặc bỏ trước khi viết tiếp:',lines:badLines});
  const accLine=r=>'- '+clip(r.claim,140)+' → '+(/CHỈ ĐÚNG/.test(r.generic)?'chỉ đúng ở '+r.holdsIn+' bản vẽ: TRÙNG HỢP, KHÔNG dùng làm sự thật':'phụ thuộc thứ tự các điểm (đúng khi sắp xếp giống hình này)');
  if(acc.length)sec.push({k:'acc',t:'⚠ ĐÚNG NHƯNG KHÔNG ĐÁNG TIN ('+acc.length+'):',lines:accHard.concat(accOrder).map(accLine)});
  if(unp.length)sec.push({k:'unp',t:'? CHƯA ĐỌC ĐƯỢC ('+unp.length+' câu có ký hiệu hình nhưng chưa trích được khẳng định nào — hãy tự rà các câu này):',lines:unp.map(u=>'- “'+clip(typeof u==='string'?u:(u.src||u.text||''),200)+'”')});
  if(par.length)sec.push({k:'par',t:'~ CHỈ ĐỌC ĐƯỢC MỘT PHẦN ('+par.length+' câu — phần chưa đọc KHÔNG được kiểm chứng; viết lại phần đó thành khẳng định riêng hoặc ghi rõ "chưa kiểm bằng máy"):',lines:par.map(u=>'- “'+clip(u.src||'',200)+'”'+(u.note?' → '+clip(u.note,160):''))});
  if(good.length)sec.push({k:'ok',t:'✓ ĐÚNG ('+good.length+'):',lines:[good.map(r=>clip(r.claim,100)).join('; ')],tail:true});
  const build=()=>head.concat(sec.flatMap(s=>['',s.t].concat(s.lines))).join('\n');
  let txt=build();
  // quá dài: (1) rút gọn danh sách ĐÚNG, (2) rút gọn lý do dài, (3) cắt bớt các mục cuối của từng phần (có ghi rõ số mục bị lược)
  if(txt.length>max){const s=sec.find(x=>x.k==='ok');if(s){let n=good.length;while(n>0&&build().length>max){n=Math.floor(n*0.6);s.lines=[good.slice(0,n).map(r=>clip(r.claim,100)).join('; ')+(n<good.length?' … (+'+(good.length-n)+' mục nữa, hỏi riêng bằng khẳng định)':'')]}
      if(n===0)s.lines=['(đã lược '+good.length+' khẳng định đúng để vừa độ dài; số lượng ở dòng "Tổng")']}
    txt=build()}
  if(txt.length>max){const s=sec.find(x=>x.k==='bad');if(s){let L=opts.expLen||380;while(L>120&&build().length>max){L=Math.floor(L*0.7);s.lines=bad.map((r,i)=>{const o=[(i+1)+'. ['+r.verdict+'] '+clip(r.claim,140)];if(r.src)o.push('   câu gốc: “'+clip(r.src,140)+'”');o.push('   lý do: '+clip(r.explain,L));if(r.suggest&&L>200)o.push('   gợi ý: '+clip(r.suggest,200));return o.join('\n')})}}
    txt=build()}
  if(txt.length>max){for(const k of ['acc','unp','par','bad']){const s=sec.find(x=>x.k===k);if(!s)continue;const keep=Math.max(3,Math.floor(s.lines.length*0.5));if(s.lines.length>keep){const n=s.lines.length-keep;s.lines=s.lines.slice(0,keep).concat(['… (+'+n+' mục nữa; hỏi riêng từng khẳng định)'])}if(build().length<=max)break}
    txt=build()}
  if(txt.length>max)txt=txt.slice(0,max-1)+'…';
  return txt};
F.ops=(F.ops||[]).concat(['formatReport']);
// ------------------------------------------------------------------ bảng cú pháp khẳng định (cho hộp "Soi fact" và cho AI tra). Mỗi ví dụ đều được test parse + kiểm được.
//  [nhóm, từ khóa, mẫu, ý nghĩa, ví dụ]
F.syntax=[
 ['Vị trí điểm','col','col A B C …','các điểm thẳng hàng','col A H B'],
 ['Vị trí điểm','order','order A B C D','các điểm thẳng hàng và nằm ĐÚNG theo thứ tự này','order B D C'],
 ['Vị trí điểm','between','between A H B','H nằm giữa A và B','between A H B'],
 ['Vị trí điểm','onseg','onseg H A B','H thuộc đoạn AB','onseg H A B'],
 ['Vị trí điểm','onray','onray H A B','H thuộc tia AB (gốc A)','onray H A B'],
 ['Vị trí điểm','online','online H A B','H thuộc đường thẳng AB (có thể ngoài đoạn)','online H A B'],
 ['Vị trí điểm','mid','mid M A B','M là trung điểm AB','mid M A B'],
 ['Vị trí điểm','inside','inside P : A B C','P nằm TRONG tam giác/đa giác ABC','inside P : A B C'],
 ['Vị trí điểm','sameside','sameside A C | H D','A và C cùng phía đường thẳng HD','sameside A C | H D'],
 ['Vị trí điểm','segcross','segcross A C | B D','hai đoạn AC và BD cắt nhau','segcross A C | B D'],
 ['Vị trí điểm','inter','inter K : A B | C D','K là giao điểm của hai đường thẳng AB và CD','inter K : A B | C D'],
 ['Vị trí điểm','foot','foot H A | B C','H là chân đường vuông góc hạ từ A xuống BC','foot H A | B C'],
 ['Vị trí điểm','symm','symm A D : O  |  symm A D | B C','D đối xứng với A qua tâm O  |  qua đường thẳng BC','symm A D : O'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','tri','tri A B C','ABC là tam giác thật (3 điểm không thẳng hàng)','tri A B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','quad','quad A B C D','ABCD là tứ giác thật (các cạnh AB,BC,CD,DA không tự cắt) — ABDC có thể KHÔNG phải','quad A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','cquad','cquad A B C D','ABCD là tứ giác LỒI','cquad A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','hbh','hbh A B C D  (cũng: hcn, thoi, vuong, thang, thangcan, thangvuong, dieu)','ABCD là hình bình hành (chữ nhật, thoi, vuông, thang, thang cân, thang vuông, diều); kiểm cả thứ tự đỉnh','hbh A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','equi','equi A B C','tam giác ABC đều','equi A B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','iso','iso A : B C','tam giác ABC cân tại A (đáy BC)','iso A : B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','right','right B A C','góc BAC vuông (đỉnh là điểm GIỮA)','right B A C'],
 ['Đường tròn','cyc','cyc A B C D','các điểm cùng thuộc một đường tròn','cyc A B C D'],
 ['Đường tròn','cycquad','cycquad A B C D','ABCD là tứ giác NỘI TIẾP (đúng thứ tự đỉnh)','cycquad A B C D'],
 ['Đường tròn','diam','diam B C : A D','BC là đường kính của đường tròn đi qua A, D','diam B C : A D'],
 ['Đường tròn','on','on (O) : A B C','A, B, C thuộc đường tròn (O). (O)=tâm O; (O;B)=tâm O qua B; (BC)=đường kính BC; (ABC)=qua 3 điểm','on (O) : A B C'],
 ['Đường tròn','tan','tan A T | (O) : T','đường thẳng AT tiếp xúc đường tròn (O) tại T','tan A T | (O) : T'],
 ['Đường tròn','tan2','tan2 (O) | (I)','hai đường tròn tiếp xúc nhau','tan2 (O) | (I)'],
 ['Đường đặc biệt','center','center H : A B C : H','H là điểm đặc biệt của △ABC: G trọng tâm, O ngoại tiếp, H trực tâm, I nội tiếp, N Euler','center H : A B C : H'],
 ['Đường đặc biệt','bis','bis A D : B A C  (cũng: bis A D : B C)','tia AD là phân giác TRONG của góc BAC (điểm giữa của góc phải là gốc tia A). Nếu AD là phân giác NGOÀI thì báo SAI và gợi ý bisx','bis A D : B A C'],
 ['Đường đặc biệt','bisx','bisx A D : B A C','tia AD là phân giác NGOÀI của góc BAC','bisx A D : B A C'],
 ['Đường đặc biệt','harm','harm A B C D','hàng điều hoà: (A,B;C,D) = −1 — C và D chia AB (trong, ngoài) theo cùng một tỉ số. Nếu sai sẽ gợi ý cách ghép đúng','harm A B C D'],
 ['Đường đặc biệt','radax','radax A B | (O) | (I)','đường thẳng AB là trục đẳng phương của hai đường tròn (O) và (I) (hai điểm của AB có cùng phương tích với cả hai đường tròn)','radax A B | (O) | (I)'],
 ['Đường đặc biệt','perpbis','perpbis E D | A M','đường thẳng ED là trung trực của đoạn AM','perpbis E D | A M'],
 ['Quan hệ giữa các đường','par','par A M | B C','AM song song BC','par A M | B C'],
 ['Quan hệ giữa các đường','perp','perp A M | E D','AM vuông góc ED','perp A M | E D'],
 ['Quan hệ giữa các đường','conc','conc A D | B E | C F','các đường AD, BE, CF đồng quy','conc A D | B E | C F'],
 ['Đồng dạng, bằng nhau','sim','sim E D C ~ B A C','△EDC ∼ △BAC — đỉnh viết đúng thứ tự TƯƠNG ỨNG (E↔B, D↔A, C↔C)','sim E D C ~ B A C'],
 ['Đồng dạng, bằng nhau','cong','cong E H A ~ E H M','△EHA = △EHM (bằng nhau, đúng thứ tự tương ứng)','cong E H A ~ E H M'],
 ['Độ dài, góc, tỉ số','len','len AB < CD','so sánh độ dài hai đoạn (<, >, =)','len AB < CD'],
 ['Độ dài, góc, tỉ số','eq','eq AE*BC = EH*AB','đẳng thức độ dài, tích, tỉ số, ví dụ MN/BD = DN/ED; diện tích S(ABC) hoặc [ABC]; chuỗi a = b = c','eq AE*BC = EH*AB'],
 ['Độ dài, góc, tỉ số','eq','eq AB^2 + AC^2 = BC^2  |  eq AB + AC > BC','luỹ thừa ^, căn sqrt(…), abs(…), pi; so sánh = < > <= >= != (so sánh chặt mà hai vế chỉ GẦN bằng nhau thì báo GẦN ĐÚNG, không tính là đúng)','eq AB^2 + AC^2 = BC^2'],
 ['Độ dài, góc, tỉ số','eq','eq AB / sin(∠ACB) = 2*OA','góc ∠ABC (đỉnh ở giữa, đơn vị ĐỘ) và sin cos tan cot asin acos atan (đối số tính bằng độ) dùng được trong mọi biểu thức','eq AB / sin(∠ACB) = 2*OA'],
 ['Độ dài, góc, tỉ số','eq','eq d(A,BC) * BC = 2 * S(ABC)','d(M,AB) là khoảng cách từ điểm M tới ĐƯỜNG THẲNG AB; d(A,B) = AB','eq d(A,BC) * BC = 2 * S(ABC)'],
 ['Độ dài, góc, tỉ số','ang','ang A B C = 90  |  ang A E H = ang C E D','số đo góc ABC bằng 90°  |  hai góc có số đo bằng nhau','ang A E H = ang C E D'],
 ['Độ dài, góc, tỉ số','angx','angx ∠CED = 90° - ∠ACB','đẳng thức giữa các góc (cộng, trừ)','angx ∠CED = 90° - ∠ACB'],
 ['Độ dài, góc, tỉ số','dang','dang A B | C D = E F | G H','góc ĐỊNH HƯỚNG (mod 180°) giữa hai đường thẳng AB, CD bằng góc giữa EF, GH; vế phải có thể là số độ (dang A B | C D = 90). Dùng cho bài chứng minh nội tiếp/đồng viên không phụ thuộc hình vẽ','dang A B | C D = E F | G H'],
 ['Độ dài, góc, tỉ số','angrel','angrel A E H ~ C E D : doidinh','quan hệ hai góc: doidinh (đối đỉnh), trung (cùng một góc), … — phát hiện "hai góc đối đỉnh" nói sai','angrel A E H ~ C E D : doidinh'],
 ['Độ dài, góc, tỉ số','ext','ext B H M of K H M','góc BHM là góc ngoài của tam giác KHM tại H','ext B H M of K H M'],
];
// văn bản cú pháp cho AI/người: gom theo nhóm
F.syntaxText=function(){
  const out=['CÚ PHÁP KHẲNG ĐỊNH (mỗi dòng một khẳng định; tên điểm viết HOA, cách nhau dấu cách; THỨ TỰ ĐỈNH QUAN TRỌNG):'];let g='';
  for(const [grp,k,form,mean,ex] of F.syntax){if(grp!==g){g=grp;out.push('['+g+']')}out.push('  '+form+'   — '+mean)}
  out.push('Có thể viết câu tiếng Việt/LaTeX thay cho cú pháp gọn, ví dụ: "Tam giác ABC vuông tại A", "A, H, B thẳng hàng", "$\\triangle EDC \\sim \\triangle BAC$" — công cụ tự trích khẳng định về hình (câu không đọc được sẽ được liệt kê).');
  return out.join('\n')};

// ================================================================== v4 — phần H: ngôn ngữ biểu thức tự do + khẳng định mới + cú pháp dễ tính
//  • eq: độ dài (AB, d(M,AB)), góc ∠ABC (độ), diện tích S(ABC), lượng giác sin/cos/tan (độ), sqrt, abs, pi, luỹ thừa ^, + − * / ( ), so sánh = < > <= >= !=, chuỗi a = b = c
//  • harm A B C D (hàng điều hoà), dang (góc định hướng mod 180°), radax (trục đẳng phương), bisx (phân giác NGOÀI); bis nhận cả "bis A D : B A C" lẫn "bis A D : B C"
//  • cú pháp dễ tính: "col ABC", "par AB | CD", "tri ABC" … (dãy tên dính liền tự tách), từ khoá lạ thì gợi ý từ gần nhất
F.version='4.0';
const H4NM="[A-Z][0-9']*";
class H4Err extends Error{constructor(kind,msg,extra){super(msg);this.kind=kind;Object.assign(this,extra||{})}}
const h4names=s=>String(s).match(new RegExp(H4NM,'g'))||[];
// ------------------------------------------------------------------ chuẩn hoá
function h4norm(s){return String(s).replace(/[·×∙]/g,'*').replace(/÷/g,'/').replace(/[−–—]/g,'-').replace(/²/g,'^2').replace(/³/g,'^3').replace(/√/g,'sqrt').replace(/π/g,'pi').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/≠/g,'!=').replace(/°/g,'').replace(/(\d),(\d)/g,'$1.$2').replace(/:/g,'/').replace(/\s+/g,'')}
const H4_FN={sin:1,cos:1,tan:1,cot:1,sqrt:1,abs:1,asin:1,acos:1,atan:1};
const H4_HELP='Chỉ dùng: số, đoạn AB, góc ∠ABC (độ), diện tích S(ABC), d(M,AB) (khoảng cách tới đường thẳng), sin cos tan cot sqrt abs asin acos atan pi (góc tính bằng ĐỘ), + − * / ^ ( ), so sánh = < > <= >= !=. Tên điểm viết HOA; chữ khác (R, r, x…) không có nghĩa — hãy viết bằng đoạn, ví dụ bán kính là OA.';
function h4lex(s){
  const T=[];let i=0;const reA=new RegExp('∠('+H4NM+')('+H4NM+')('+H4NM+')','y'),reS=new RegExp('(?:S\\(|\\[)((?:'+H4NM+'){3,})(?:\\)|\\])','y'),reG=new RegExp('('+H4NM+')('+H4NM+')','y'),reN=/\d+(?:\.\d+)?/y,reW=/[a-z]+/y;
  while(i<s.length){const ch=s[i];let m;
    if(ch==='∠'){reA.lastIndex=i;m=reA.exec(s);if(!m)throw new H4Err('syntax','góc phải viết ∠ABC (ba điểm, đỉnh ở giữa)');T.push({t:'ang',v:[m[1],m[2],m[3]]});i=reA.lastIndex;continue}
    if(ch==='S'&&s[i+1]==='('||ch==='['){reS.lastIndex=i;m=reS.exec(s);if(!m)throw new H4Err('syntax','diện tích viết S(ABC) hoặc [ABC] (từ 3 đỉnh trở lên)');T.push({t:'area',v:h4names(m[1])});i=reS.lastIndex;continue}
    if(ch>='a'&&ch<='z'){reW.lastIndex=i;m=reW.exec(s);const w=m[0];i=reW.lastIndex;
      if(w==='pi'){T.push({t:'num',v:Math.PI,c:'pi'});continue}
      if(H4_FN[w]){T.push({t:'fn',f:w});continue}
      if(w==='d'||w==='dist'||w==='ang'||w==='area'){if(s[i]!=='(')throw new H4Err('syntax','sau "'+w+'" phải là dấu (');let j=i+1,depth=1;while(j<s.length&&depth){if(s[j]==='(')depth++;else if(s[j]===')')depth--;j++}if(depth)throw new H4Err('syntax','thiếu dấu ) sau '+w+'(');
        const args=s.slice(i+1,j-1).split(',').map(a=>{const n=h4names(a);if(n.join('')!==a||!n.length)throw new H4Err('syntax','đối số "'+a+'" của '+w+'(…) phải là tên điểm');return n});i=j;
        if(w==='d'||w==='dist'){if(args.length!==2||args[0].length!==1||args[1].length<1||args[1].length>2)throw new H4Err('syntax','d(A,B) là độ dài AB; d(M,AB) là khoảng cách từ M tới đường thẳng AB');T.push(args[1].length===1?{t:'seg',a:args[0][0],b:args[1][0]}:{t:'dl',p:args[0][0],a:args[1][0],b:args[1][1]})}
        else if(w==='ang'){if(args.length!==3||args.some(a=>a.length!==1))throw new H4Err('syntax','ang(A,B,C) là góc ABC (đỉnh B)');T.push({t:'ang',v:args.map(a=>a[0])})}
        else{const v=[].concat(...args);if(v.length<3)throw new H4Err('syntax','area(A,B,C,…) cần ≥ 3 đỉnh');T.push({t:'area',v})}
        continue}
      throw new H4Err('syntax','từ "'+w+'" không dùng được trong biểu thức. '+H4_HELP)}
    if(ch>='0'&&ch<='9'){reN.lastIndex=i;m=reN.exec(s);T.push({t:'num',v:parseFloat(m[0])});i=reN.lastIndex;continue}
    if(ch>='A'&&ch<='Z'){reG.lastIndex=i;m=reG.exec(s);if(!m)throw new H4Err('syntax','điểm "'+ch+'" đứng một mình: đoạn phải viết hai điểm liền nhau (AB). '+H4_HELP);T.push({t:'seg',a:m[1],b:m[2]});i=reG.lastIndex;continue}
    const two=s.slice(i,i+2);if(two==='<='||two==='>='||two==='!='){T.push({t:'cmp',v:two});i+=2;continue}
    if(ch==='<'||ch==='>'||ch==='='){T.push({t:'cmp',v:ch});i++;continue}
    if('+-*/^(),'.includes(ch)){T.push({t:'op',v:ch});i++;continue}
    throw new H4Err('syntax','ký tự "'+ch+'" không dùng được trong biểu thức. '+H4_HELP)}
  return T}
function h4parse(T){
  let i=0;const pk=()=>T[i],isOp=v=>pk()&&pk().t==='op'&&pk().v===v;
  const startsAtom=t=>t&&(t.t==='num'||t.t==='seg'||t.t==='area'||t.t==='ang'||t.t==='dl'||t.t==='fn'||(t.t==='op'&&t.v==='('));
  function atom(){const t=pk();if(!t)throw new H4Err('syntax','biểu thức bị thiếu vế/toán hạng');
    if(t.t==='num'){i++;return {k:'num',v:t.v}}if(t.t==='seg'){i++;return {k:'seg',a:t.a,b:t.b}}if(t.t==='area'){i++;return {k:'area',v:t.v}}if(t.t==='ang'){i++;return {k:'ang',v:t.v}}if(t.t==='dl'){i++;return {k:'dl',p:t.p,a:t.a,b:t.b}}
    if(t.t==='fn'){i++;if(isOp('(')){i++;const e=expr();if(!isOp(')'))throw new H4Err('syntax','thiếu dấu ) sau '+t.f+'(');i++;return {k:'fn',f:t.f,x:e}}return {k:'fn',f:t.f,x:power()}}
    if(isOp('(')){i++;const e=expr();if(!isOp(')'))throw new H4Err('syntax','thiếu dấu )');i++;return e}
    throw new H4Err('syntax','không đọc được biểu thức gần "'+(t.v||t.t)+'"')}
  function power(){const b=atom();if(isOp('^')){i++;return {k:'pow',b,e:factor()}}return b}
  function factor(){if(isOp('-')){i++;return {k:'neg',x:factor()}}if(isOp('+')){i++;return factor()}return power()}
  function term(){let l=factor();while(true){if(isOp('*')||isOp('/')){const o=pk().v;i++;l={k:'bin',op:o,l,r:factor()}}else if(startsAtom(pk())){l={k:'bin',op:'*',l,r:factor()}}else break}return l}
  function expr(){let l=term();while(isOp('+')||isOp('-')){const o=pk().v;i++;l={k:'bin',op:o,l,r:term()}}return l}
  const ex=[expr()],ops=[];while(pk()&&pk().t==='cmp'){ops.push(pk().v);i++;ex.push(expr())}
  if(i<T.length)throw new H4Err('syntax','thừa ký tự trong biểu thức gần "'+(pk().v||pk().t)+'"');
  return {ex,ops}}
function h4collect(n,out){out=out||new Set();switch(n.k){case 'seg':out.add(n.a);out.add(n.b);break;case 'area':case 'ang':n.v.forEach(x=>out.add(x));break;case 'dl':out.add(n.p);out.add(n.a);out.add(n.b);break;
  case 'neg':h4collect(n.x,out);break;case 'fn':h4collect(n.x,out);break;case 'pow':h4collect(n.b,out);h4collect(n.e,out);break;case 'bin':h4collect(n.l,out);h4collect(n.r,out);break}return out}
const D2R=Math.PI/180;
// trả {v: giá trị, m: "độ lớn" tham chiếu để so sánh sai số tương đối kể cả khi hai vế bị triệt tiêu về 0}
function h4eval(pts,n){
  switch(n.k){
    case 'num':return {v:n.v,m:Math.abs(n.v)};
    case 'seg':{const l=F.length(pts,n.a,n.b);return {v:l,m:l}}
    case 'dl':{const A=P(pts,n.a),B=P(pts,n.b),X=P(pts,n.p),L=len(sub(B,A));if(L<1e-9*scaleOf(pts))throw new H4Err('degenerate','hai điểm '+n.a+', '+n.b+' trùng nhau nên không có đường thẳng '+n.a+n.b);const d=Math.abs(cross(sub(B,A),sub(X,A)))/L;return {v:d,m:d}}
    case 'area':{let a;try{a=F.areaOf(pts,n.v)}catch(e){throw new H4Err('degenerate',String(e.message||e))}return {v:a,m:a}}
    case 'ang':{const i=F.angleInfo(pts,...n.v);if(!i.valid)throw new H4Err('degenerate','góc ∠'+n.v.join('')+' suy biến: '+i.explain);return {v:i.deg,m:i.deg}}
    case 'neg':{const x=h4eval(pts,n.x);return {v:-x.v,m:x.m}}
    case 'fn':{const x=h4eval(pts,n.x);let v;switch(n.f){case 'sin':v=Math.sin(x.v*D2R);break;case 'cos':v=Math.cos(x.v*D2R);break;case 'tan':v=Math.tan(x.v*D2R);break;case 'cot':v=1/Math.tan(x.v*D2R);break;
      case 'abs':return {v:Math.abs(x.v),m:x.m};
      case 'sqrt':{if(x.v<0){if(-x.v<=1e-12*(x.m+1e-300))return {v:0,m:0};throw new H4Err('degenerate','căn của số âm ('+x.v.toFixed(5)+') không xác định')}return {v:Math.sqrt(x.v),m:Math.sqrt(x.m)}}
      case 'asin':case 'acos':{if(Math.abs(x.v)>1+1e-9)throw new H4Err('degenerate',n.f+' của '+x.v.toFixed(5)+' (ngoài [−1; 1]) không xác định');const c=Math.max(-1,Math.min(1,x.v));return {v:(n.f==='asin'?Math.asin(c):Math.acos(c))/D2R,m:180}}
      case 'atan':return {v:Math.atan(x.v)/D2R,m:180}}
      if(!Number.isFinite(v))throw new H4Err('degenerate',n.f+' không xác định ở '+x.v.toFixed(5));return {v,m:Math.max(Math.abs(v),1)}}
    case 'pow':{const b=h4eval(pts,n.b),e=h4eval(pts,n.e),v=Math.pow(b.v,e.v);if(!Number.isFinite(v))throw new H4Err('degenerate','luỹ thừa không xác định ('+b.v.toFixed(5)+'^'+e.v.toFixed(5)+')');return {v,m:Math.pow(Math.abs(b.m),e.v)}}
    case 'bin':{const l=h4eval(pts,n.l),r=h4eval(pts,n.r);
      if(n.op==='+')return {v:l.v+r.v,m:l.m+r.m};if(n.op==='-')return {v:l.v-r.v,m:l.m+r.m};if(n.op==='*')return {v:l.v*r.v,m:l.m*r.m};
      if(Math.abs(r.v)<=1e-12*(r.m+1e-300))throw new H4Err('degenerate','chia cho 0: mẫu số bằng 0 (có hai điểm trùng nhau hoặc đoạn có độ dài 0?)');return {v:l.v/r.v,m:l.m/Math.abs(r.v)}}}
  throw new H4Err('syntax','nút biểu thức lạ: '+n.k)}
const h4rel=(x,y)=>Math.abs(x.v-y.v)/((x.m+y.m)/2+1e-300);
// so một cặp: trả {ok, level}; ok=true & level 'approx' nghĩa là chỉ GẦN (không được dùng làm sự thật)
function h4pair(op,x,y){const d=h4rel(x,y),eq=cls(d);
  switch(op){
    case '=':return {ok:eq!=='no',level:eq,d};
    case '!=':return eq==='no'?{ok:true,level:'exact',d}:(eq==='approx'?{ok:true,level:'approx',d}:{ok:false,level:'no',d});
    case '<':case '>':{const less=x.v<y.v,want=op==='<';if(eq==='exact')return {ok:false,level:'no',d,equal:true};if(eq==='approx')return {ok:less===want,level:less===want?'approx':'no',d};return {ok:less===want,level:less===want?'exact':'no',d}}
    case '<=':case '>=':{const less=x.v<y.v,want=op==='<=';if(eq==='exact')return {ok:true,level:'exact',d};if(less===want)return {ok:true,level:'exact',d};return eq==='approx'?{ok:true,level:'approx',d}:{ok:false,level:'no',d}}}
  return {ok:false,level:'no',d}}
const H4_SPLIT=/(<=|>=|!=|≤|≥|≠|<|>|=)/;
F.exprEq=function(pts,text){
  const raw=String(text).split(H4_SPLIT),pieces=[],ops=[];for(let i=0;i<raw.length;i++){if(i%2===0)pieces.push(raw[i].trim());else ops.push(raw[i])}
  let ast;try{ast=h4parse(h4lex(h4norm(text)))}catch(e){if(e instanceof H4Err)return {ok:false,syntax:true,level:'no',explain:'Biểu thức không đọc được: '+e.message+(/Chỉ dùng/.test(e.message)?'':'. '+H4_HELP)};throw e}
  if(!ast.ops.length)return {ok:false,syntax:true,level:'no',explain:'Biểu thức thiếu dấu so sánh (= < > <= >= !=): "'+String(text).trim()+'"'};
  const need=new Set();ast.ex.forEach(e=>h4collect(e,need));
  if(!need.size)return {ok:false,syntax:true,level:'no',explain:'Biểu thức "'+String(text).trim()+'" không chứa đoạn thẳng, góc hay diện tích nào của hình — không có gì để kiểm trên hình. Ví dụ đúng: eq AB^2 + AC^2 = BC^2'};
  const missing=[...need].filter(x=>!pts[x]);if(missing.length)return {ok:null,missing,level:'no',explain:'Hình không có điểm: '+missing.join(', ')};
  let V;try{V=ast.ex.map(e=>h4eval(pts,e))}catch(e){if(e instanceof H4Err)return {ok:false,degenerate:e.kind==='degenerate',syntax:e.kind==='syntax',level:'no',explain:'Biểu thức "'+String(text).trim()+'" không tính được: '+e.message};throw e}
  const vals=V.map(x=>x.v),shown=pieces.map((p,i)=>p+' = '+(Math.abs(vals[i])>=1e5||(Math.abs(vals[i])<1e-4&&vals[i]!==0)?vals[i].toExponential(4):vals[i].toFixed(5)));
  let worst=0,failedAt=-1,lv='exact';
  for(let i=0;i<ast.ops.length;i++){const r=h4pair(ast.ops[i],V[i],V[i+1]);worst=Math.max(worst,h4rel(V[i],V[i+1]));
    if(!r.ok){if(failedAt<0)failedAt=i+1;lv='no'}else if(r.level==='approx'&&lv==='exact')lv='approx'}
  const out={values:vals,level:failedAt>=0?'no':lv,dev:worst,ok:failedAt<0,failedAt};
  out.explain=shown.join('  |  ');
  if(failedAt>=0){const op=ast.ops[failedAt-1],a=pieces[failedAt-1],b=pieces[failedAt];
    out.explain+='  → SAI ở bước '+failedAt+': "'+a+' '+op+' '+b+'" ('+vals[failedAt-1].toFixed(5)+(op==='='?' ≠ ':op==='!='?' = ':' không '+op+' ')+vals[failedAt].toFixed(5)+')';
    if(ast.ops.every(o=>o==='=')){try{const A=parseExpr(a),B=parseExpr(b),L=simpleForm(A),R=simpleForm(B);
      if(L&&R){const segs=[].concat(L.num,L.den,R.num,R.den);
        if(segs.length===4&&L.coef===1&&R.coef===1){const Ls=segs.map(s=>F.length(pts,s[0],s[1])),nmS=segs.map(s=>s.join('')),ok=[];
          for(const [x,y,z,w] of [[0,1,2,3],[0,2,1,3],[0,3,1,2]]){const p=Ls[x]*Ls[y],q=Ls[z]*Ls[w];if(cls(nearEq(p,q))!=='no')ok.push(nmS[x]+'·'+nmS[y]+' = '+nmS[z]+'·'+nmS[w])}
          out.trueProductsAmong4=ok;out.explain+=ok.length?'. Đẳng thức ĐÚNG giữa bốn đoạn này: '+ok.join(' ; ')+' (suy ra tỉ lệ thức tương ứng).':'. Không có đẳng thức tích nào đúng giữa bốn đoạn này.'}}}catch(e){/* không gợi ý được */}}}
  else out.explain+=lv==='approx'?'  → chỉ GẦN đúng trong bản vẽ (đừng dùng làm giả thiết)':'  → ĐÚNG';
  return out};
// ------------------------------------------------------------------ hàng điều hoà: (A,B;C,D) = −1
F.harmonic=function(pts,a,b,c,d){
  const nmz=[a,b,c,d],col=F.collinear(pts,nmz);
  if(col.level==='no')return {ok:false,level:'no',explain:'Bốn điểm '+nmz.join(',')+' KHÔNG thẳng hàng nên không có hàng điều hoà (độ lệch '+col.dev.toExponential(2)+').'};
  const A=P(pts,a),B=P(pts,b),u=sub(B,A),L=len(u);if(L<1e-9*scaleOf(pts))return {ok:false,degenerate:true,level:'no',explain:a+' và '+b+' trùng nhau.'};
  const t=n=>dot(sub(P(pts,n),A),u)/L,xa=0,xb=L,xc=t(c),xd=t(d),sc=scaleOf(pts);
  if(Math.abs(xc-xb)<1e-9*sc||Math.abs(xd-xa)<1e-9*sc||Math.abs(xc-xa)<1e-9*sc||Math.abs(xd-xb)<1e-9*sc)return {ok:false,degenerate:true,level:'no',explain:'Có hai điểm trùng nhau trong '+nmz.join(',')+': tỉ số kép không xác định.'};
  const cr=((xc-xa)*(xd-xb))/((xc-xb)*(xd-xa)),dv=Math.abs(cr+1)/(Math.abs(cr)+1),lv=cls(dv),ratio=(Math.abs(xc-xa)/Math.abs(xc-xb)),ratio2=(Math.abs(xd-xa)/Math.abs(xd-xb));
  const out={level:lv,crossRatio:cr,ok:lv!=='no'};
  if(lv!=='no'){out.explain='('+a+','+b+';'+c+','+d+') = '+cr.toFixed(6)+' ≈ −1: '+c+a+'/'+c+b+' = '+ratio.toFixed(5)+' và '+d+a+'/'+d+b+' = '+ratio2.toFixed(5)+', '+c+' và '+d+' chia '+a+b+' trong và ngoài theo cùng một tỉ số → hàng điều hoà'+(lv==='approx'?' (CHỈ GẦN ĐÚNG trong bản vẽ — đừng dùng làm giả thiết)':'')+'.';return out}
  // gợi ý cách ghép đúng (các hoán vị đối xứng cho cùng tỉ số kép −1)
  const crOf=(p,q,r,s)=>{const X=n=>dot(sub(P(pts,n),A),u)/L,xp=X(p),xq=X(q),xr=X(r),xs=X(s),den=(xr-xq)*(xs-xp);return Math.abs(den)<1e-12?null:((xr-xp)*(xs-xq))/den};
  const good=[];for(const [p,q,r,s] of [[a,b,c,d],[a,c,b,d],[a,d,b,c],[b,c,a,d],[b,d,a,c],[c,d,a,b]]){const v=crOf(p,q,r,s);if(v!=null&&cls(Math.abs(v+1)/(Math.abs(v)+1))!=='no'){good.push('harm '+p+' '+q+' '+r+' '+s);break}}
  out.explain='('+a+','+b+';'+c+','+d+') = '+cr.toFixed(6)+' ≠ −1 (hàng điều hoà cần đúng −1): '+c+a+'/'+c+b+' = '+ratio.toFixed(5)+' còn '+d+a+'/'+d+b+' = '+ratio2.toFixed(5)+'.'+(good.length?' Ghép ĐÚNG của bốn điểm này: '+good[0]+'.':' Không cách ghép cặp nào của bốn điểm này là điều hoà.');
  if(good.length)out.fix={harm:good[0]};return out};
// ------------------------------------------------------------------ góc định hướng giữa hai đường thẳng (mod 180°)
function h4dir(pts,a,b){const A=P(pts,a),B=P(pts,b),v=sub(B,A),l=len(v);if(l<1e-9*scaleOf(pts))throw new H4Err('degenerate','hai điểm '+a+', '+b+' trùng nhau nên không có đường thẳng '+a+b);let th=Math.atan2(v[1],v[0])/D2R;th=((th%180)+180)%180;return th}
F.dangle=function(pts,sides){ // sides: [{l1:[a,b],l2:[c,d]} | {value:số}]
  const vals=sides.map(s=>{if(s.value!=null)return ((s.value%180)+180)%180;return (((h4dir(pts,s.l2[0],s.l2[1])-h4dir(pts,s.l1[0],s.l1[1]))%180)+180)%180});
  let worst=0,failedAt=-1;for(let i=1;i<vals.length;i++){let d=Math.abs(vals[i]-vals[i-1]);d=Math.min(d,180-d);worst=Math.max(worst,d/180);if(cls(d/180)==='no'&&failedAt<0)failedAt=i}
  const lv=failedAt>=0?'no':cls(worst);
  return {ok:lv!=='no',level:lv,values:vals,failedAt,explain:sides.map((s,i)=>(s.value!=null?s.value+'°':'∠('+s.l1.join('')+','+s.l2.join('')+')')+' = '+vals[i].toFixed(4)+'° (mod 180°)').join('  |  ')+(failedAt>=0?'  → SAI ở bước '+failedAt+'.':(lv==='approx'?'  → chỉ GẦN bằng nhau trong bản vẽ.':'  → BẰNG NHAU (mod 180°).'))}};
// ------------------------------------------------------------------ trục đẳng phương
F.radicalAxis=function(pts,line,C1,C2){
  const sc=scaleOf(pts),pw=(X,C)=>{const v=sub(X,C.c);return v[0]*v[0]+v[1]*v[1]-C.r*C.r};
  if(len(sub(C1.c,C2.c))<1e-9*sc)return {ok:false,level:'no',explain:'Hai đường tròn đồng tâm: không có trục đẳng phương.'};
  const A=P(pts,line[0]),B=P(pts,line[1]);if(len(sub(A,B))<1e-9*sc)return {ok:false,degenerate:true,level:'no',explain:'Hai điểm '+line.join(',')+' trùng nhau nên không có đường thẳng.'};
  const dA=Math.abs(pw(A,C1)-pw(A,C2)),dB=Math.abs(pw(B,C1)-pw(B,C2)),ref=sc*sc,d=Math.max(dA,dB)/ref,lv=cls(d);
  return {ok:lv!=='no',level:lv,explain:line.join('')+(lv==='no'?' KHÔNG phải':' là')+' trục đẳng phương của '+cname(C1)+' và '+cname(C2)+': phương tích của '+line[0]+' đối với hai đường tròn là '+pw(A,C1).toFixed(4)+' và '+pw(A,C2).toFixed(4)+', của '+line[1]+' là '+pw(B,C1).toFixed(4)+' và '+pw(B,C2).toFixed(4)+(lv==='approx'?' (CHỈ GẦN ĐÚNG)':'')+'.'}};
// ------------------------------------------------------------------ cú pháp
const H4_KW=['col','order','between','onseg','onray','online','mid','inside','sameside','segcross','inter','foot','symm','tri','quad','cquad','hbh','hcn','thoi','vuong','thang','thangcan','thangvuong','dieu','equi','iso','right','cyc','cycquad','diam','on','tan','tan2','center','bis','bisx','perpbis','par','perp','conc','sim','cong','len','eq','ang','angx','angrel','ext','harm','dang','radax'];
const H4_NOSPLIT=new Set(['len','eq','angx']);
function h4lev(a,b){const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function h4split(rest){ // "ABC" → "A B C" (ngoài ngoặc đơn), để AI viết "col ABC", "par AB | CD" vẫn được
  return rest.split(/(\([^)]*\))/).map((seg,i)=>i%2?seg:seg.replace(new RegExp('(?<![A-Za-z0-9\'])(?:'+H4NM+'){2,}(?![A-Za-z0-9\'])','g'),m=>h4names(m).join(' '))).join('')}
// ------------------------------------------------------------------ KHÔNG BỎ QUA CHỮ NÀO: mọi điểm/số trong khẳng định phải được hiểu, nếu không thì LỖI CÚ PHÁP (tránh "ĐÚNG" cho điều chưa kiểm)
function h4tok(str){const names=[],nums=[];const t=String(str).replace(new RegExp(H4NM,'g'),m=>{names.push(m);return ' '});(t.match(/\d+(?:[.,]\d+)?/g)||[]).forEach(x=>nums.push(parseFloat(x.replace(',','.'))));return {names,nums}}
function h4claimTok(c){const names=[],nums=[];(function w(v,key){if(v==null||key==='type')return;if(typeof v==='number'){if(Number.isFinite(v))nums.push(v)}else if(typeof v==='string'){const t=h4tok(v);names.push(...t.names);nums.push(...t.nums)}else if(Array.isArray(v))v.forEach(x=>w(x,key));else if(typeof v==='object')for(const k in v)w(v[k],k)})(c);return {names,nums}}
const H4_ARITY={col:[['2+']],order:[['3+']],between:[[3]],onseg:[[3]],onray:[[3]],online:[[3]],mid:[[3]],inside:[[1,'3+']],sameside:[[2,2]],segcross:[[2,2]],inter:[[1,2,2]],foot:[[2,2]],symm:[[2,1],[2,2]],
  tri:[[3]],quad:[[4]],cquad:[[4]],hbh:[[4]],hcn:[[4]],thoi:[[4]],vuong:[[4]],thang:[[4]],thangcan:[[4]],thangvuong:[[4]],dieu:[[4]],equi:[[3]],iso:[[1,2]],right:[[3]],cyc:[['3+']],cycquad:[[4]],diam:[[2,'1+']],
  perpbis:[[2,2]],par:[[2,2]],perp:[[2,2]],harm:[[4]],angrel:[[3,3,0]],ext:[[3,3]]};
const h4ok=(n,sp)=>typeof sp==='number'?n===sp:n>=parseInt(sp,10);
const h4form=kw=>{const r=(F.syntax||[]).find(x=>x[1]===kw);return r?'Mẫu: '+r[2]+'  —  '+r[3]:''};
function h4arity(kw,rest){
  if(kw==='conc'){const cl=rest.split('|').map(h4names);if(cl.length<2||cl.some(x=>x.length!==2))throw new Error('conc viết: conc A D | B E | C F  (mỗi đường là hai điểm, các đường cách nhau dấu |, ít nhất 2 đường). '+h4form('conc'));return}
  if(kw==='sim'||kw==='cong'){const cl=rest.split('~').map(h4names);if(cl.length!==2||cl[0].length<3||cl[0].length!==cl[1].length)throw new Error(kw+' viết: '+kw+' E D C ~ B A C  (hai vế cách nhau dấu ~, mỗi vế ≥ 3 đỉnh, cùng số đỉnh, ĐÚNG thứ tự tương ứng). '+h4form(kw));return}
  if(kw==='ang'){const m=rest.match(/^(.*?)=(.*)$/);const lhs=h4names(m?m[1]:rest);if(lhs.length!==3)throw new Error('ang viết: ang A B C = 90  (góc ABC, đỉnh B ở giữa, đúng 3 điểm trước dấu =; hoặc ang A B C = ang D E F). '+h4form('ang'));return}
  if(kw==='len'){if(!/^\s*\S+\s*(<|>|=)\s*\S+\s*$/.test(rest))throw new Error('len viết: len AB < CD  (so sánh độ dài hai đoạn, dấu < > hoặc =; dùng eq nếu cần biểu thức). '+h4form('len'));return}
  const NM1='(?:'+H4NM+')',NMS=NM1+'(?:\\s+'+NM1+')*';
  if(kw==='on'&&!new RegExp('^\\([^()]+\\)\\s*:\\s*'+NMS+'\\s*$').test(rest))throw new Error('on viết: on (O) : A B C  (các điểm A, B, C cùng thuộc đường tròn (O); sau dấu : phải có ít nhất một điểm). '+h4form('on'));
  if(kw==='tan'&&!new RegExp('^'+NM1+'\\s+'+NM1+'\\s*\\|\\s*\\([^()]+\\)\\s*(?::\\s*'+NM1+'\\s*)?$').test(rest))throw new Error('tan viết: tan A T | (O) : T  (đường thẳng AT tiếp xúc đường tròn (O) tại T; phần ": T" có thể bỏ). '+h4form('tan'));
  if(kw==='tan2'&&!/^\([^()]+\)\s*\|\s*\([^()]+\)\s*$/.test(rest))throw new Error('tan2 viết: tan2 (O) | (I)  (hai đường tròn tiếp xúc nhau). '+h4form('tan2'));
  // tên điểm không được lặp trong cùng một mệnh đề (gõ nhầm: col D D, cyc A B A C…)
  const DUP={col:[0],order:[0],cyc:[0],between:[0],onseg:[0],onray:[0],online:[0],mid:[0],tri:[0],equi:[0],right:[0],quad:[0],cquad:[0],cycquad:[0],hbh:[0],hcn:[0],thoi:[0],vuong:[0],thang:[0],thangcan:[0],thangvuong:[0],dieu:[0],harm:[0],inside:[1],sim:[0,1],cong:[0,1],par:[0,1],perp:[0,1],segcross:[0,1],perpbis:[0,1],foot:[0,1],inter:[1,2],iso:'flat'};
  if(DUP[kw]){const cls=rest.split(/[:|~]/).map(h4names),sets=DUP[kw]==='flat'?[[].concat(...cls)]:DUP[kw].map(i=>cls[i]||[]);
    for(const nmz of sets){const cnt={};for(const n of nmz)cnt[n]=(cnt[n]||0)+1;const d=Object.keys(cnt).find(n=>cnt[n]>1);if(d)throw new Error(kw+': điểm '+d+' xuất hiện nhiều lần trong cùng một vế ("'+nmz.join(' ')+'") — có gõ nhầm không? Mỗi điểm chỉ viết một lần. '+h4form(kw))}}
  const spec=H4_ARITY[kw];if(!spec)return;
  const cl=rest.split(kw==='ext'?/\bof\b/i:/[:|~]/).map(x=>h4names(x).length);
  if(!spec.some(sp=>sp.length===cl.length&&sp.every((q,i)=>h4ok(cl[i],q)))){
    const want=spec.map(sp=>sp.map(q=>typeof q==='number'?q:q.replace('+',' trở lên')).join(' | ')).join('  hoặc  ');
    throw new Error(kw+': số điểm không đúng — cần (số điểm ở từng vế, các vế cách nhau bởi : | ~) '+want+'; nhận được '+cl.join(' | ')+'. '+h4form(kw))}}
function h4junk(kw,rest){ // chữ thường lạ / ký tự lạ trong khẳng định gọn (không áp dụng cho eq, angx, len: có bộ đọc riêng)
  if(kw==='eq'||kw==='angx'||kw==='len')return;
  let t=rest;if(kw==='ext')t=t.replace(/\bof\b/gi,' ');if(kw==='ang')t=t.replace(/\bang\b/gi,' ');
  if(kw==='center'){const cl=t.split(':');if(cl.length!==3||h4names(cl[0]).length!==1||h4names(cl[1]).length!==3||!cl[2].trim())throw new Error('center viết: center H : A B C : H  (điểm H là trực tâm/trọng tâm/tâm ngoại tiếp… của tam giác ABC; loại tâm: G trọng tâm, O ngoại tiếp, H trực tâm, I nội tiếp, Ia Ib Ic bàng tiếp, N Euler, K đối trung). '+h4form('center'));t=cl[0]+' '+cl[1]}
  if(kw==='ang'||kw==='dang')t=t.replace(/=\s*-?\d+(?:\.\d+)?/g,'=');
  if(kw==='angrel'){const i=t.indexOf(':');if(i>=0){const rel=t.slice(i+1).trim().toLowerCase();if(rel&&!Object.prototype.hasOwnProperty.call(REL_KEYS,rel))throw new Error('angrel: quan hệ "'+rel+'" không biết. Các quan hệ hợp lệ: '+[...new Set(Object.values(REL_KEYS))].join(', ')+'. '+h4form('angrel'));t=t.slice(0,i)}}
  t=t.replace(new RegExp(H4NM,'g'),' ');
  const words=t.match(/\p{L}+/gu);if(words)throw new Error(kw+': từ lạ "'+words[0]+'" trong khẳng định — tên điểm phải viết HOA (A, B, H1, A\'), không có chữ khác. '+h4form(kw));
  const num=t.match(/\d+(?:\.\d+)?/);if(num)throw new Error(kw+': số lạ "'+num[0]+'" trong khẳng định'+(kw==='ang'||kw==='dang'?' (số đo chỉ viết ngay sau dấu =, ví dụ ang A B C = 90)':' (khẳng định này không có số; tên điểm có thể kèm chỉ số như H1)')+'. '+h4form(kw));
  const bad=t.replace(/[\s0-9.:;|~=()'\-]/g,'');if(bad)throw new Error(kw+': ký tự lạ "'+bad[0]+'" trong khẳng định. '+h4form(kw))}
function h4guard(c,kw,rest){
  const a=h4tok(rest),b=h4claimTok(c),cntB={},cntA={};b.names.forEach(n=>cntB[n]=(cntB[n]||0)+1);a.names.forEach(n=>cntA[n]=(cntA[n]||0)+1);
  const dropped=[],invented=[];for(const n in cntA)if((cntB[n]||0)<cntA[n])dropped.push(n);for(const n in cntB)if(!cntA[n])invented.push(n);
  const lostNums=a.nums.filter(x=>!b.nums.some(y=>Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x))));
  if(dropped.length||invented.length||lostNums.length){
    const parts=[];if(dropped.length)parts.push('điểm '+dropped.join(', ')+' bị bỏ qua');if(lostNums.length)parts.push('số '+lostNums.join(', ')+' không được hiểu (số đo viết bằng chữ số, dấu thập phân . hoặc ,)');if(invented.length)parts.push('điểm '+invented.join(', ')+' không có trong khẳng định gốc');
    throw new Error(kw+': có phần của khẳng định KHÔNG được hiểu ('+parts.join('; ')+'). Công cụ không bỏ qua phần nào để khỏi báo ĐÚNG cho điều chưa kiểm — hãy viết lại cho đúng cú pháp. '+h4form(kw))}
  return c}
const parseG=F.parse;
F.parse=function(text){
  let s=String(text).trim().replace(/[∥]/g,'//');
  const m0=s.match(/^(\S+)/),kw=m0?m0[1].toLowerCase():'';let rest=s.slice(s.search(/\s|$/)).trim();
  const sp=x=>x.trim().split(/\s+/).filter(Boolean);
  if(!kw)throw new Error('khẳng định rỗng');
  if(!H4_KW.includes(kw)){const best=H4_KW.map(k=>[h4lev(kw,k),k]).sort((a,b)=>a[0]-b[0])[0];throw new Error('không hiểu từ khoá "'+kw+'"'+(best&&best[0]<=2?' — có phải "'+best[1]+'"?':'')+'. Từ khoá hợp lệ: '+H4_KW.join(', ')+'.')}
  rest=rest.replace(/[′’‘]/g,"'");
  if(kw==='ang'||kw==='dang')rest=rest.replace(/°|(?<![\p{L}])độ(?![\p{L}])|(?<![A-Za-z])deg(?![A-Za-z])/giu,'').replace(/(\d),(\d)/g,'$1.$2');
  if(!H4_NOSPLIT.has(kw))rest=rest.replace(/,/g,' ');
  rest=rest.replace(/\s+/g,' ').trim();
  const orig=rest;
  if(!H4_NOSPLIT.has(kw))rest=h4split(rest);
  h4junk(kw,rest);
  const again=(r)=>kw+(r?' '+r:'');
  h4arity(kw,rest);
  let c;
  switch(kw){
    case 'harm':{const t=sp(rest);if(t.length!==4)throw new Error('harm cần đúng 4 điểm thẳng hàng: harm A B C D nghĩa là (A,B;C,D) = −1');c={type:'harmonic',names:t};break}
    case 'bis':case 'bisx':{const [a,b]=rest.split(':'),t=sp(a||''),u=sp(b||'');if(t.length!==2||(u.length!==2&&u.length!==3))throw new Error(kw+' viết: '+kw+' A D : B A C  (tia AD là phân giác'+(kw==='bisx'?' NGOÀI':'')+' của góc BAC)');
      if(u.length===3&&u[1]!==t[0]){const oth=u.includes(t[0])?u.filter(x=>x!==t[0]):[u[0],u[2]];throw new Error(kw+': đỉnh của góc (điểm GIỮA '+u[1]+') phải trùng gốc tia ('+t[0]+'). Có phải ý bạn là: '+kw+' '+t[0]+' '+t[1]+' : '+oth[0]+' '+t[0]+' '+oth[1]+'  (tia '+t[0]+t[1]+' chia đôi góc '+oth[0]+t[0]+oth[1]+')?')}
      c={type:'bisector',vertex:t[0],ray:t[1],angle:u.length===3?[u[0],u[2]]:u,external:kw==='bisx'};if(u.length===3)c.via=u[1];break}
    case 'dang':{const sides=rest.split('=').map(x=>x.trim());if(sides.length<2)throw new Error('dang viết: dang A B | C D = E F | G H  (góc định hướng giữa đường AB và CD bằng góc giữa EF và GH, mod 180°); vế phải có thể là số độ');
      c={type:'dangle',sides:sides.map(x=>{if(/^-?[\d.]+$/.test(x))return {value:parseFloat(x)};const [l1,l2]=x.split('|');const a=sp(l1||''),b=sp(l2||'');if(a.length!==2||b.length!==2||x.split('|').length!==2)throw new Error('mỗi vế của dang phải là "A B | C D" (hai đường thẳng) hoặc một số độ: "'+x+'"');return {l1:a,l2:b}})};break}
    case 'radax':{const parts=rest.split('|').map(x=>x.trim());if(parts.length!==3||sp(parts[0]).length!==2||!parts[1]||!parts[2])throw new Error('radax viết: radax A B | (O) | (I)  (đường thẳng AB là trục đẳng phương của hai đường tròn)');c={type:'radax',line:sp(parts[0]),circle:parts[1],circle2:parts[2]};break}
    case 'ang':{const NM3='('+H4NM+'(?:\\s+'+H4NM+'){2})',m=rest.match(new RegExp('^'+NM3+'(?:\\s*=\\s*(?:(\\d+(?:\\.\\d+)?)|(?:ang|Ang)\\s+'+NM3+')\\s*)?$'));
      if(!m)throw new Error('ang viết: ang A B C = 90  (góc ABC bằng 90°, đỉnh B ở giữa)  |  ang A B C = ang D E F  (hai góc bằng nhau)  |  ang A B C  (chỉ hỏi góc ABC có thật không). '+h4form('ang'));
      c=m[3]?{type:'angle_eq',a:sp(m[1]),b:sp(m[3])}:(m[2]!==undefined?{type:'angle',names:sp(m[1]),value:parseFloat(m[2])}:{type:'angle',names:sp(m[1])});break}
    case 'angx':{c={type:'expr',text:rest};break}   // angx ≡ eq (cùng bộ đánh giá biểu thức; góc ∠ABC tính bằng độ)
    case 'len':{const m=rest.match(/^\s*(\S+)\s*(<|>|=)\s*(\S+)\s*$/);c={type:'expr',text:m[1]+' '+m[2]+' '+m[3]};break}   // len AB < CD ≡ eq AB < CD (cùng một bộ đánh giá, so sánh chặt mà chỉ GẦN bằng nhau thì báo GẦN ĐÚNG)
    default:c=parseG(again(rest))}
  h4guard(c,kw,orig);try{Object.defineProperty(c,'_h4',{value:{kw,names:h4names(orig)},enumerable:false,configurable:true,writable:true})}catch(e){/* đối tượng đóng băng: bỏ qua */}
  return c};
// ------------------------------------------------------------------ kiểm
const checkG=F.check;
// các cặp điểm (theo chỉ số trong danh sách tên viết trong khẳng định) KHÔNG được trùng nhau, nếu không đường thẳng/tam giác/tứ giác… không xác định
function h4pairs(kw,n){
  const all=(k,off)=>{const o=[];for(let i=0;i<k;i++)for(let j=i+1;j<k;j++)o.push([i+(off||0),j+(off||0)]);return o};
  switch(kw){
    case 'col':case 'cyc':case 'order':return all(n);
    case 'par':case 'perp':case 'perpbis':case 'segcross':case 'harm':return [[0,1],[2,3]];
    case 'conc':{const o=[];for(let i=0;i+1<n;i+=2)o.push([i,i+1]);return o}
    case 'foot':return [[2,3]];
    case 'inter':return [[1,2],[3,4]];
    case 'bis':case 'bisx':case 'diam':return [[0,1]];
    case 'tri':case 'equi':case 'right':case 'iso':case 'between':return all(3);
    case 'sim':case 'cong':{const k=n>>1;return all(k).concat(all(k,k))}
    case 'onseg':case 'online':case 'mid':return [[1,2]];
    case 'quad':case 'cquad':case 'cycquad':case 'hbh':case 'hcn':case 'thoi':case 'vuong':case 'thang':case 'thangcan':case 'thangvuong':case 'dieu':return all(4);
    case 'inside':{const o=[];for(let i=1;i<n;i++)for(let j=i+1;j<n;j++)o.push([i,j]);return o}
    case 'symm':return n===4?[[2,3]]:[];
  }return []}
const H4_WHY={col:'bộ ba điểm phân biệt',cyc:'bộ điểm phân biệt',order:'bộ điểm phân biệt',par:'đường thẳng',perp:'đường thẳng',perpbis:'đường thẳng/đoạn thẳng',segcross:'đoạn thẳng',harm:'đoạn thẳng',conc:'đường thẳng',foot:'đường thẳng',inter:'đường thẳng',bis:'tia/đường thẳng',bisx:'tia/đường thẳng',diam:'đường kính',tri:'tam giác',equi:'tam giác',right:'góc',iso:'tam giác',between:'ba điểm phân biệt',sim:'tam giác',cong:'tam giác',onseg:'đoạn thẳng',online:'đường thẳng',mid:'đoạn thẳng',inside:'đa giác',symm:'đường thẳng'};
function h4degenerate(pts,c){
  const info=c&&c._h4;if(!info)return null;const nm=info.names,seen=new Set();
  for(const n of nm){if(seen.has(n))continue;seen.add(n);const p=pts&&pts[n];if(!p)continue;
    if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>1e100||Math.abs(p[1])>1e100)return {ok:null,verdict:'LỖI',level:'no',explain:'Toạ độ của điểm '+n+' không hợp lệ ('+(Array.isArray(p)?p.join(', '):String(p))+'): không phải số hữu hạn hoặc lớn bất thường — kiểm tra lại cách dựng hình.'}}
  const sc=scaleOf(pts)||0;
  for(const [i,j] of h4pairs(info.kw,nm.length)){const a=pts[nm[i]],b=pts[nm[j]];if(!a||!b||nm[i]===nm[j]&&info.kw!=='harm')continue;
    if(nm[i]===nm[j]||Math.hypot(a[0]-b[0],a[1]-b[1])<=1e-9*sc)return {ok:false,degenerate:true,verdict:'SUY BIẾN',level:'no',explain:'Hai điểm '+nm[i]+' và '+nm[j]+' trùng nhau trong bản vẽ nên '+(H4_WHY[info.kw]||'hình')+' '+nm[i]+nm[j]+' không xác định — khẳng định "'+info.kw+'" vô nghĩa ở hình này.'}}
  return null}
F.check=function(pts,c){
  try{
    const dg=h4degenerate(pts,c);if(dg)return dg;
    if(c.type==='expr'){const r=F.exprEq(pts,c.text);
      if(r.missing)return {ok:null,verdict:'THIẾU ĐIỂM',missing:r.missing,explain:r.explain};
      if(r.syntax)return {ok:null,verdict:'LỖI CÚ PHÁP',explain:r.explain};
      const o=V(r.ok,r.level,r.explain,{values:r.values,trueProductsAmong4:r.trueProductsAmong4});if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN';o.ok=false}return o}
    if(c.type==='harmonic'){const miss=missingOf(pts,c.names);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const r=F.harmonic(pts,...c.names),o=V(r.ok,r.level,r.explain,{crossRatio:r.crossRatio,fix:r.fix});if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN'}return o}
    if(c.type==='dangle'){const need=[];for(const s of c.sides)if(s.l1)need.push(...s.l1,...s.l2);const miss=missingOf(pts,need);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      let r;try{r=F.dangle(pts,c.sides)}catch(e){if(e instanceof H4Err)return {ok:false,degenerate:true,verdict:'SUY BIẾN',level:'no',explain:e.message};throw e}return V(r.ok,r.level,r.explain,{values:r.values})}
    if(c.type==='radax'){const miss=missingOf(pts,c.line);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const C1=F.circleFrom(pts,c.circle,c.circles),C2=F.circleFrom(pts,c.circle2,c.circles),r=F.radicalAxis(pts,c.line,C1,C2),o=V(r.ok,r.level,r.explain);if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN'}return o}
    if(c.type==='bisector'){const r=checkG(pts,c);if(!r||r.ok===null||r.degenerate)return r;
      if(c.external){ // phân giác NGOÀI: tia phải nằm trên đường phân giác ngoài của góc
        if(r.kind==='ngoài')return Object.assign({},r,{explain:r.explain.replace(/KHÔNG phải phân giác tro[^.]*\./,'').trim()});
        if(r.kind==='trong')return Object.assign({},r,{ok:false,verdict:'SAI',level:'no',explain:c.vertex+c.ray+' là phân giác TRONG, không phải phân giác ngoài của ∠'+c.angle[0]+c.vertex+c.angle[1]+'.'});
        return Object.assign({},r,{ok:false,verdict:r.verdict==='GẦN ĐÚNG'?'GẦN ĐÚNG':'SAI',explain:r.explain+' (không phải phân giác ngoài)'})}
      if(r.kind==='ngoài')return Object.assign({},r,{ok:false,verdict:'SAI',level:'no',explain:c.vertex+c.ray+' nằm trên đường phân giác NGOÀI của ∠'+c.angle[0]+c.vertex+c.angle[1]+', KHÔNG phải phân giác (trong). Nếu đúng là phân giác ngoài, viết: bisx '+c.vertex+' '+c.ray+' : '+c.angle[0]+' '+c.vertex+' '+c.angle[1]+'.'});
      return r}
  }catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}
  return checkG(pts,c)};

if(typeof module!=='undefined'&&module.exports) module.exports=F; root.GSFacts=F;
})(typeof window!=='undefined'?window:globalThis);
