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
