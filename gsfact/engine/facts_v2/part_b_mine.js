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
