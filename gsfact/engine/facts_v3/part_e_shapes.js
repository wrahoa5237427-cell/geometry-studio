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
