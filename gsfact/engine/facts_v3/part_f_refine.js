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
