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
