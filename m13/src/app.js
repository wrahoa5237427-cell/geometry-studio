//ENGINE-START
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,k)=>[a[0]*k,a[1]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],crs=(a,b)=>a[0]*b[1]-a[1]*b[0],len=a=>Math.hypot(a[0],a[1]),nrm=a=>[-a[1],a[0]];
const unit=a=>{const l=len(a);return l<1e-12?null:[a[0]/l,a[1]/l]};
let objs=[],nid=1;
// id âm: -1, -2 là hai trục toạ độ; ≤ -1000 là cạnh đa giác (pseudoObj); ≤ -1e9 là điểm / đối tượng ẢO của bản xem trước khi dựng hình (nằm trong objs trong lúc vẽ)
const byId=id=>id<0?(id<=-1e9?objs.find(o=>o.id===id):pseudoObj(id)):objs.find(o=>o.id===id);
const isReg=o=>o&&(o.t=='Integ'||o.t=='IntegB'),// miền tô giữa đồ thị hàm số và trục hoành (Integ) hoặc đồ thị khác (IntegB)
LK=['Line','Seg','Ray','Perp','Par','PBis','ABis','Vec','Polar','TanF','TanFx','CTan','Ineq','Ext','Rad','ALine'],PK=['P','Mid','Inter','On','Foot','RefL','RefP','Rot','Dil','Tr','TP','RV','Ctr','SL','RefC','FPt','Orth','Cen','Inc','Cir','Foot3','BisF','ExCen','IVert','XPt'];
const isL=o=>o&&LK.includes(o.t),isC=o=>o&&(o.t=='Circ'||o.t=='Circ3'||o.t=='CircR'||o.t=='CircC'||o.t=='InCirc'||o.t=='ExCirc'||o.t=='Nine'),isP=o=>o&&PK.includes(o.t);
// Liang–Barsky: part of p+t*d, t in [lo,hi], inside box b
function clip(p,d,lo,hi,b){let t0=lo,t1=hi;for(const[i,a,c]of[[0,b.x0,b.x1],[1,b.y0,b.y1]]){if(Math.abs(d[i])<1e-15){if(p[i]<a||p[i]>c)return null;continue}let u=(a-p[i])/d[i],w=(c-p[i])/d[i];if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return null}return[t0,t1]}
// k = root index; ordering is fixed by the geometry (direction/normal), so roots never swap while dragging
function inter(a,b,k){const E=1e-10;
 if(a.d&&b.d){const den=crs(a.d,b.d);if(k||Math.abs(den)<1e-12*len(a.d)*len(b.d))return null;const w=sub(b.p,a.p),t=crs(w,b.d)/den,u=crs(w,a.d)/den;
  if(t<a.lo-E||t>a.hi+E||u<b.lo-E||u>b.hi+E)return null;return add(a.p,mul(a.d,t))}
 if(a.d||b.d){const l=a.d?a:b,c=a.d?b:a,f=sub(l.p,c.c),A=dot(l.d,l.d),B=2*dot(f,l.d),C=dot(f,f)-c.r*c.r,D=B*B-4*A*C;
  if(D<-E*(B*B+Math.abs(4*A*C)))return null;const s=Math.sqrt(Math.max(D,0)),t=(-B+(k?-s:s))/(2*A);if(t<l.lo-E||t>l.hi+E)return null;return add(l.p,mul(l.d,t))}
 const d=len(sub(b.c,a.c));if(d<1e-12)return null;const x=(a.r*a.r-b.r*b.r+d*d)/(2*d),h2=a.r*a.r-x*x;if(h2<-E*a.r*a.r)return null;
 const h=Math.sqrt(Math.max(h2,0)),e=mul(sub(b.c,a.c),1/d),m=add(a.c,mul(e,x)),n=nrm(e);return k?sub(m,mul(n,h)):add(m,mul(n,h))}
const NI=Infinity;
// Điểm đặc biệt của tam giác abc: tâm ngoại tiếp O, trực tâm H = a+b+c−2O (hệ thức vectơ), trọng tâm G, tâm nội tiếp I = (la·a+lb·b+lc·c)/chu vi, bán kính nội tiếp r = 2S/chu vi. Suy biến (3 điểm thẳng hàng) → null.
function triCenters(a,b,c){const ab=sub(b,a),ac=sub(c,a),S=Math.abs(crs(ab,ac))/2,sc=Math.max(len(ab),len(ac),len(sub(c,b)));if(!(S>1e-12*sc*sc))return null;
 const la=len(sub(b,c)),lb=len(sub(c,a)),lc=len(ab),p=la+lb+lc,D=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1])),pa=dot(a,a),pb=dot(b,b),pc=dot(c,c),
  O=[(pa*(b[1]-c[1])+pb*(c[1]-a[1])+pc*(a[1]-b[1]))/D,(pa*(c[0]-b[0])+pb*(a[0]-c[0])+pc*(b[0]-a[0]))/D],sum=add(add(a,b),c);
 return{O,H:sub(sum,mul(O,2)),G:mul(sum,1/3),I:mul(add(add(mul(a,la),mul(b,lb)),mul(c,lc)),1/p),r:2*S/p,S}}
// Cắt đa giác lồi poly bởi nửa mặt phẳng sg·(A·x + B·y + C) ≥ 0 (Sutherland–Hodgman, một mép cắt)
function clipHalf(poly,A,B,C,sg){const f=p=>sg*(A*p[0]+B*p[1]+C),out=[];for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],fp=f(p),fq=f(q);if(fp>=0)out.push(p);if((fp>=0)!=(fq>=0)){const t=fp/(fp-fq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return out}
// Miền nghiệm trong khung b = giao của các nửa mặt phẳng half = [{A,B,C,sg}]; trả đa giác lồi (≥ 3 đỉnh) hoặc null nếu rỗng
function regionPoly(b,half){let P=[[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]];for(const h of half){P=clipHalf(P,h.A,h.B,h.C,h.sg);if(P.length<3)return null}return P}
// ===== Miền tô theo phép toán: giao ∩, hợp ∪, hiệu −, hiệu đối xứng △ của các hình khép kín =====
// Toán hạng: đường tròn, đa giác, quạt tròn, nửa hình tròn hoặc cung khép bằng dây. Mỗi hình được chuẩn hóa NGƯỢC chiều kim đồng hồ,
// nhờ đó phép hợp (quy tắc nonzero) cho cùng một kết quả ở bản vẽ, ở SVG và ở TikZ.
// o.a = mã các toán hạng (từ 2 trở lên); o.s.op: 'i' giao · 'u' hợp · 'd' hiệu (hình đầu trừ các hình còn lại) · 'e' hiệu ngược (hình cuối trừ các hình còn lại) · 'x' hiệu đối xứng (thuộc số lẻ hình)
const rgHas=o=>!!o&&(isC(o)||o.t=='Poly'||isAr(o)),isSect=o=>!!o&&isAr(o)&&o.t[0]=='S'&&o.t!='Semi';
const hasFill=o=>!!o&&(o.t=='Poly'||isC(o)||isReg(o)||o.t=='Ineq'||o.t=='Sys'||o.t=='RegOp'||isSect(o)),
 fillDef=o=>o.t=='Poly'?.1:o.t=='Ineq'?.12:o.t=='Sys'?.24:isReg(o)?.2:o.t=='RegOp'?.25:isSect(o)?.12:0;
function rgShape(o){if(!o||!o.v)return null;
 if(isC(o))return o.v.r>1e-12?{k:'c',c:o.v.c,r:o.v.r}:null;
 if(o.t=='Poly'){const n=o.v.length;if(n<3)return null;let s=0;for(let i=0;i<n;i++)s+=crs(o.v[i],o.v[(i+1)%n]);if(!(Math.abs(s)>1e-12))return null;return{k:'p',p:s<0?o.v.slice().reverse():o.v.slice()}}
 if(isAr(o)){let{c,r,a0,sw}=o.v;if(!(r>1e-12)||!(Math.abs(sw)>1e-9))return null;if(sw<0){a0+=sw;sw=-sw}return{k:isSect(o)?'s':'h',c,r,a0,sw}}// 's': quạt (khép bằng hai bán kính); 'h': cung khép bằng dây
 return null}
function rgIn(s,p){
 if(s.k=='c')return len(sub(p,s.c))<=s.r;
 if(s.k=='p'){let w=false;const q=s.p;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a[1]>p[1])!=(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])w=!w}return w}
 const d=sub(p,s.c),l=len(d);if(l>s.r)return false;
 if(s.k=='s'){if(l<1e-12)return true;const T2=2*Math.PI;return(((Math.atan2(d[1],d[0])-s.a0)%T2)+T2)%T2<=s.sw}
 const m=s.a0+s.sw/2;return d[0]*Math.cos(m)+d[1]*Math.sin(m)>=s.r*Math.cos(s.sw/2)}// cung khép bằng dây: nằm trong đĩa và ở phía cung của dây
function rgEval(op,ins){const n=ins.length;return op=='u'?ins.some(Boolean):op=='x'?ins.filter(Boolean).length%2==1:op=='d'?!!ins[0]&&!ins.slice(1).some(Boolean):op=='e'?!!ins[n-1]&&!ins.slice(0,n-1).some(Boolean):ins.every(Boolean)}
function rgInside(o,p){return!!o.v&&rgEval(o.s.op||'i',o.v.sh.map(s=>rgIn(s,p)))}
function rgBBox(s){if(s.k=='c')return[s.c[0]-s.r,s.c[1]-s.r,s.c[0]+s.r,s.c[1]+s.r];
 let q;if(s.k=='p')q=s.p.slice();else{const e=t=>[s.c[0]+s.r*Math.cos(t),s.c[1]+s.r*Math.sin(t)],H=Math.PI/2;q=[e(s.a0),e(s.a0+s.sw)];if(s.k=='s')q.push(s.c);for(let j=Math.ceil(s.a0/H-1e-9);j*H<=s.a0+s.sw+1e-9;j++)q.push(e(j*H))}
 return[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))]}
// khung bao của chính miền (không phải của các toán hạng): để cửa sổ hình vẽ đủ chứa miền khi toán hạng bị ẩn
function rgBox(o){const op=o.s.op||'i',B=o.v.sh.map(rgBBox),n=B.length;if(op=='d')return B[0];if(op=='e')return B[n-1];
 if(op=='i'){const r=[Math.max(...B.map(b=>b[0])),Math.max(...B.map(b=>b[1])),Math.min(...B.map(b=>b[2])),Math.min(...B.map(b=>b[3]))];return r[0]<=r[2]&&r[1]<=r[3]?r:null}
 return[Math.min(...B.map(b=>b[0])),Math.min(...B.map(b=>b[1])),Math.max(...B.map(b=>b[2])),Math.max(...B.map(b=>b[3]))]}
const RGN={i:'Giao',u:'Hợp',d:'Hiệu',e:'Hiệu ngược',x:'Hiệu đối xứng'};
function rgLabel(o,op){op=op||o.s.op||'i';const N=o.a.map(i=>{const x=byId(i);return x?x.n:'?'}),n=N.length;
 return op=='u'?N.join(' ∪ '):op=='x'?N.join(' △ '):op=='d'?N[0]+' − '+N.slice(1).join(' − '):op=='e'?N[n-1]+' − '+N.slice(0,n-1).join(' − '):N.join(' ∩ ')}
const rgOpText=(o,k)=>RGN[k]+': '+rgLabel(o,k);
// SVG: c = {X,Y,f,k,id,fill,fo,hl}; hợp / hiệu đối xứng là một đường duy nhất (nonzero / evenodd), giao và hiệu dùng clipPath lồng nhau
function rgD(s,c){const{X,Y,f,k}=c,Pt=p=>f(X(p[0]))+' '+f(Y(p[1])),R=f(s.r*k);
 if(s.k=='p')return'M'+s.p.map(Pt).join('L')+'Z';
 if(s.k=='c'){const x=X(s.c[0]),y=Y(s.c[1]);return`M${f(x+s.r*k)} ${f(y)}A${R} ${R} 0 1 0 ${f(x-s.r*k)} ${f(y)}A${R} ${R} 0 1 0 ${f(x+s.r*k)} ${f(y)}Z`}
 const e=t=>[s.c[0]+s.r*Math.cos(t),s.c[1]+s.r*Math.sin(t)],ar=`A${R} ${R} 0 ${s.sw>Math.PI?1:0} 0 ${Pt(e(s.a0+s.sw))}Z`;
 return s.k=='s'?`M${Pt(s.c)}L${Pt(e(s.a0))}${ar}`:`M${Pt(e(s.a0))}${ar}`}
function rgBig(s,c){const b=rgBBox(s),x0=c.X(b[0])-4,x1=c.X(b[2])+4,y0=c.Y(b[3])-4,y1=c.Y(b[1])+4;return`M${c.f(x0)} ${c.f(y0)}H${c.f(x1)}V${c.f(y1)}H${c.f(x0)}Z`}
function rgSvg(o,c){const op=o.s.op||'i',S=o.v.sh,n=S.length,Ds=S.map(s=>rgD(s,c));
 const one=(fl,fo,u)=>{const at=`fill="${fl}" fill-opacity="${fo}" stroke="none"`;
  if(op=='u')return`<path d="${Ds.join('')}" ${at}/>`;
  if(op=='x')return`<path d="${Ds.join('')}" fill-rule="evenodd" ${at}/>`;
  const bi=op=='i'||op=='e'?n-1:0;let df='',open='',close='';
  S.forEach((s,j)=>{if(j==bi)return;const id=`${c.id}${u}${j}`;df+=`<clipPath id="${id}"><path d="${op=='i'?Ds[j]:rgBig(S[bi],c)+Ds[j]}"${op=='i'?'':' clip-rule="evenodd"'}/></clipPath>`;open+=`<g clip-path="url(#${id})">`;close+='</g>'});
  return df+open+`<path d="${Ds[bi]}" ${at}/>`+close};
 return(c.hl?one('var(--ac)',.25,'h'):'')+one(c.fill,c.fo,'m')}
// TikZ: c = {P,F,BS,fill,fo,pad}; trả về các dòng lệnh
function rgTk(o,c){const{P,F,BS}=c,op=o.s.op||'i',S=o.v.sh,n=S.length,deg=t=>F(t*180/Math.PI),
 T=s=>{if(s.k=='c')return`${P(s.c)} circle (${F(s.r)})`;if(s.k=='p')return s.p.map(P).join(' -- ')+' -- cycle';
  const e0=[s.c[0]+s.r*Math.cos(s.a0),s.c[1]+s.r*Math.sin(s.a0)];return(s.k=='s'?P(s.c)+' -- ':'')+`${P(e0)} arc[start angle=${deg(s.a0)}, end angle=${deg(s.a0+s.sw)}, radius=${F(s.r)}] -- cycle`},
 fl=`${BS}fill[fill=${c.fill}, fill opacity=${c.fo}`,out=[];
 if(op=='u'||op=='x')out.push(`${fl}${op=='x'?', even odd rule':''}] ${S.map(T).join(' ')};`);
 else{const bi=op=='i'||op=='e'?n-1:0;out.push(`${BS}begin{scope}${op=='i'?'':'[even odd rule]'}`);// TikZ không cho thêm tùy chọn vào chính lệnh clip: quy tắc even odd được đặt ở scope bao ngoài
  S.forEach((s,j)=>{if(j==bi)return;if(op=='i')out.push(`${BS}clip ${T(s)};`);else{const b=rgBBox(S[bi]),pd=c.pad;out.push(`${BS}clip ${P([b[0]-pd,b[1]-pd])} rectangle ${P([b[2]+pd,b[3]+pd])} ${T(s)};`)}});
  out.push(`${fl}] ${T(S[bi])};`,`${BS}end{scope}`)}
 return out}
// Bàng tiếp đối diện đỉnh thứ k (0, 1, 2) của tam giác abc: tâm J = (−la·a + lb·b + lc·c)/(−la + lb + lc), bán kính r = 2S/(−la + lb + lc) (la = cạnh đối diện a)
function excircle(a,b,c,k){const T=triCenters(a,b,c);if(!T)return null;const P=[a,b,c],L=[len(sub(b,c)),len(sub(c,a)),len(sub(a,b))],sg=[0,1,2].map(i=>i==k?-1:1),den=sg[0]*L[0]+sg[1]*L[1]+sg[2]*L[2];if(den<1e-12)return null;
 let J=[0,0];for(let i=0;i<3;i++)J=add(J,mul(P[i],sg[i]*L[i]/den));return{J,r:2*T.S/den}}
function comp0(o){const A=o.a,g=i=>{const x=byId(A[i]);return x?x.v:null};let v=null,a,b,c;
 switch(o.t){
 case'P':v=[A[0],A[1]];break;
 case'Mid':a=g(0);b=g(1);if(a&&b)v=mul(add(a,b),.5);break;
 case'Seg':case'Line':case'Ray':case'Vec':a=g(0);b=g(1);if(a&&b&&len(sub(b,a))>1e-12)v={p:a,d:sub(b,a),lo:o.t=='Line'?-NI:0,hi:o.t=='Seg'||o.t=='Vec'?1:NI};break;
 case'IVert':{const q=ivertList()[A[0]];if(q)v=[q[0],q[1]];break}
 case'XPt':{const a0=byId(A[0]),b0=byId(A[1]);if(a0&&b0&&a0.v&&b0.v){const q=xTrack(o,a0,b0);if(q){const zc=c=>Math.abs(c)<1e-11?0:c;v=[zc(q[0]),zc(q[1])];A[3]=v[0];A[4]=v[1]}}break}
 case'FCalc':{const f=byId(A[0]);if(f&&f.t=='Fn')v=fcalcVal(o,f);break}
 case'ALine':{if(byId(A[0]))v={p:[+A[1],+A[2]],d:[+A[3],+A[4]],lo:-NI,hi:NI};break}
 
 case'Perp':case'Par':a=g(0);b=g(1);if(a&&b)v={p:a,d:o.t=='Par'?b.d:nrm(b.d),lo:-NI,hi:NI};break;
 case'PBis':a=g(0);b=g(1);if(a&&b&&len(sub(b,a))>1e-12)v={p:mul(add(a,b),.5),d:nrm(sub(b,a)),lo:-NI,hi:NI};break;
 case'ABis':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const u=unit(sub(a,b)),w=unit(sub(c,b));if(u&&w){let d=add(u,w);if(len(d)<1e-9)d=nrm(u);v={p:b,d,lo:-NI,hi:NI}}}break}
 case'Circ':a=g(0);b=g(1);if(a&&b&&len(sub(b,a))>1e-12)v={c:a,r:len(sub(b,a))};break;
 case'Circ3':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const D=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1])),sc=Math.max(len(sub(a,b)),len(sub(b,c)),len(sub(a,c)));
  if(Math.abs(D)>1e-12*sc*sc){const p=dot(a,a),q=dot(b,b),r=dot(c,c),ce=[(p*(b[1]-c[1])+q*(c[1]-a[1])+r*(a[1]-b[1]))/D,(p*(c[0]-b[0])+q*(a[0]-c[0])+r*(b[0]-a[0]))/D];v={c:ce,r:len(sub(ce,a))}}}break}
 case'Orth':case'Cen':case'Inc':case'Cir':case'InCirc':{a=g(0);b=g(1);c=g(2);const T=a&&b&&c&&triCenters(a,b,c);if(T)v=o.t=='Orth'?T.H:o.t=='Cen'?T.G:o.t=='Inc'?T.I:o.t=='Cir'?T.O:{c:T.I,r:T.r};break}
 case'TanF':case'TanFx':{const f=byId(A[0]);if(f&&f.t=='Fn'){const x0=o.t=='TanF'?(g(1)||[NaN])[0]:pn(A[1]),y0=fnVal(f,x0),m=fnDeriv(f,x0);if(Number.isFinite(x0)&&Number.isFinite(y0)&&Number.isFinite(m))v={p:[x0,y0],d:unit([1,m]),lo:-NI,hi:NI}}break}// tiếp tuyến đồ thị tại hoành độ x0 (của điểm A, hoặc số)
 case'Integ':case'IntegB':{const BT=o.t=='IntegB',f=byId(A[0]),f2=BT?byId(A[1]):null,x0=pn(A[BT?2:1]),x1=pn(A[BT?3:2]);// miền giữa f và trục hoành (hoặc g) trên [x0,x1]
  if(f&&f.t=='Fn'&&(!BT||(f2&&f2.t=='Fn'))&&Number.isFinite(x0)&&Number.isFinite(x1)&&x0!=x1){const lo=Math.min(x0,x1),hi=Math.max(x0,x1),N=240,rings=[];let up=[],dn=[];
   const flush=()=>{if(up.length>1)rings.push([...up,...dn.reverse()]);up=[];dn=[]};// đường vòng khép kín: dọc f từ trái sang phải, rồi dọc g (hoặc trục) từ phải sang trái; đứt chỗ hàm không xác định
   for(let i=0;i<=N;i++){const x=lo+(hi-lo)*i/N,y1=fnVal(f,x),y2=BT?fnVal(f2,x):0;if(Number.isFinite(y1)&&Number.isFinite(y2)&&Math.abs(y1)<1e6&&Math.abs(y2)<1e6){up.push([x,y1]);dn.push([x,y2])}else flush()}flush();
   const val=BT?fnAreaBetween(f,f2,lo,hi):simpson(x=>fnVal(f,x),x0,x1);v={rings,a:lo,b:hi,val:Number.isFinite(val)?val:null}}break}// tích phân suy biến (hàm không xác định): val = null, miền vẫn được vẽ
 case'CTan':{const c1=g(0),c2=g(1),k=A[2]|0;// tiếp tuyến chung của hai đường tròn: k = 0, 1 ngoài (hai phía), k = 2, 3 trong (hai phía)
  if(c1&&c2&&c1.r!==undefined&&c2.r!==undefined){const d=sub(c2.c,c1.c),D=len(d);if(D>1e-12){const u=mul(d,1/D),w=[-u[1],u[0]],ext=k<2,cs=ext?(c2.r-c1.r)/D:-(c1.r+c2.r)/D;// đường n·x = c, n đơn vị, tâm O₁ cách đường một khoảng r₁ về phía n: n·u = (r₂ − r₁)/D (ngoài) hoặc −(r₁ + r₂)/D (trong)
   if(Math.abs(cs)<=1+1e-12){const cc=Math.max(-1,Math.min(1,cs)),ss=Math.sqrt(Math.max(0,1-cc*cc));if(!(ss<1e-9&&k%2)){const n=add(mul(u,cc),mul(w,(k%2?-1:1)*ss));v={p:mul(n,dot(n,c1.c)-c1.r),d:[-n[1],n[0]],lo:-NI,hi:NI}}}}}break}
 case'Ineq':{const IA=A[0],IB=A[1],IC=A[2],op=A[3];// bất phương trình A·x + B·y + C (<, ≤, >, ≥) 0, op = 0..3; là một đường thẳng (biên) kèm nửa mặt phẳng nghiệm
  if([IA,IB,IC].every(Number.isFinite)&&(IA||IB)){const n2=IA*IA+IB*IB,n=Math.sqrt(n2);v={p:[-IC*IA/n2,-IC*IB/n2],d:[-IB/n,IA/n],lo:-NI,hi:NI,A:IA,B:IB,C:IC,sg:op>=2?1:-1,strict:op%2==0}}break}
 case'Sys':{const half=A.map(i=>{const q=byId(i);return q&&q.t=='Ineq'&&q.v?{A:q.v.A,B:q.v.B,C:q.v.C,sg:q.v.sg}:null});if(half.length&&half.every(Boolean))v={half};break}// miền nghiệm của hệ: giao các nửa mặt phẳng
 case'RegOp':{const sh=A.map(i=>rgShape(byId(i)));if(sh.length>=2&&sh.every(Boolean))v={sh};break}// miền tô theo phép toán trên các hình (xem khối rg…); phép toán nằm ở o.s.op
 case'Foot3':a=g(0);b=g(1);c=g(2);if(a&&b&&c&&len(sub(c,b))>1e-12)v=add(b,mul(sub(c,b),dot(sub(a,b),sub(c,b))/dot(sub(c,b),sub(c,b))));break;// chân đường vuông góc hạ từ A xuống đường thẳng BC
 case'BisF':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const lb=len(sub(a,b)),lc=len(sub(a,c));if(lb+lc>1e-12&&len(sub(c,b))>1e-12)v=mul(add(mul(b,lc),mul(c,lb)),1/(lb+lc))}break}// chân đường phân giác kẻ từ A: D = (AC·B + AB·C)/(AB + AC)
 case'Ext':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const d=sub(b,a),dd=dot(d,d);if(dd>1e-18){const t=dot(sub(c,a),d)/dd;if(t<-1e-9)v={p:a,d:sub(c,a),lo:0,hi:1};else if(t>1+1e-9)v={p:b,d:sub(c,b),lo:0,hi:1}}}break}// nét kéo dài đoạn AB tới điểm C (nằm trên đường AB) khi C ra ngoài đoạn; ở trong đoạn thì không có gì
 case'ExCen':case'ExCirc':{a=g(0);b=g(1);c=g(2);const E=a&&b&&c&&excircle(a,b,c,A[3]|0);if(E)v=o.t=='ExCen'?E.J:{c:E.J,r:E.r};break}
 case'Nine':{a=g(0);b=g(1);c=g(2);const T9=a&&b&&c&&triCenters(a,b,c);if(T9)v={c:mul(add(T9.O,T9.H),.5),r:len(sub(T9.O,a))/2};break}// đường tròn Euler: tâm là trung điểm OH, bán kính R/2
 case'Rad':{a=g(0);b=g(1);if(a&&b&&a.r!==undefined&&b.r!==undefined){const n=sub(b.c,a.c),n2=dot(n,n);if(n2>1e-18){const k=(dot(b.c,b.c)-b.r*b.r)-(dot(a.c,a.c)-a.r*a.r);v={p:mul(n,k/(2*n2)),d:nrm(unit(n)),lo:-NI,hi:NI}}}break}// trục đẳng phương: 2(c₂ − c₁)·x = (|c₂|² − r₂²) − (|c₁|² − r₁²)
 case'Foot':a=g(0);b=g(1);if(a&&b)v=add(b.p,mul(b.d,dot(sub(a,b.p),b.d)/dot(b.d,b.d)));break;
 case'On':{const q=byId(A[0]),l=q&&q.v;if(q&&q.t=='Fn'){const y=fnVal(q,A[1]);if(Number.isFinite(y))v=[A[1],y];break}if(q&&q.t=='Curve'){const[cx,cy]=curveFns(q),px=fnVal(cx,A[1]),py=fnVal(cy,A[1]);if(Number.isFinite(px)&&Number.isFinite(py))v=[px,py];break}if(q&&(q.t=='Impl'||q.t=='IneqG')){v=implProject(q,A[1],A[2]);break}if(l){if(l.d)v=add(l.p,mul(l.d,Math.min(l.hi,Math.max(l.lo,A[1]))));else if(l.r!==undefined)v=[l.c[0]+l.r*Math.cos(A[1]),l.c[1]+l.r*Math.sin(A[1])]}break}
 case'Inter':a=g(0);b=g(1);if(a&&b)v=inter(a,b,A[2]);break;
 case'PLine':case'Poly':v=A.map(i=>{const x=byId(i);return x&&x.v});if(v.some(x=>!x))v=null;break;
 case'Ang':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const u=unit(sub(a,b)),w=unit(sub(c,b));if(u&&w){let th=Math.atan2(crs(u,w),dot(u,w));if(th<0)th+=2*Math.PI;const m=o.s.am||'int',fl=m=='int'?th>Math.PI+1e-12:m=='ref'?th<=Math.PI+1e-12:false;v=fl?{o:b,a1:Math.atan2(w[1],w[0]),th:2*Math.PI-th}:{o:b,a1:Math.atan2(u[1],u[0]),th}}}break}
 case'RefL':{a=g(0);b=g(1);if(a&&b){const q=add(b.p,mul(b.d,dot(sub(a,b.p),b.d)/dot(b.d,b.d)));v=sub(mul(q,2),a)}break}
 case'RefP':a=g(0);b=g(1);if(a&&b)v=sub(mul(b,2),a);break;
 case'Rot':{a=g(0);b=g(1);if(a&&b){const t=pn(A[2])*Math.PI/180,r=sub(a,b);v=add(b,[r[0]*Math.cos(t)-r[1]*Math.sin(t),r[0]*Math.sin(t)+r[1]*Math.cos(t)])}break}
 case'Dil':a=g(0);b=g(1);if(a&&b)v=add(b,mul(sub(a,b),pn(A[2])));break;
 case'Tr':a=g(0);b=g(1);c=g(2);if(a&&b&&c)v=add(a,sub(c,b));break;
 case'CircR':a=g(0);if(a&&pn(A[1])>0)v={c:a,r:pn(A[1])};break;
 case'TP':{a=g(0);b=g(1);if(a&&b&&b.r!==undefined){const dd=sub(a,b.c),d=len(dd);if(d>b.r*(1+1e-12)){const ph=Math.atan2(dd[1],dd[0]),al=Math.acos(b.r/d)*(A[2]?-1:1);v=[b.c[0]+b.r*Math.cos(ph+al),b.c[1]+b.r*Math.sin(ph+al)]}}break}
 case'RV':{a=g(0);b=g(1);if(a&&b){const th=2*Math.PI/A[3],d0=sub(b,a);let p=a;for(let j=0;j<A[2];j++){const t=th*j;p=add(p,[d0[0]*Math.cos(t)-d0[1]*Math.sin(t),d0[0]*Math.sin(t)+d0[1]*Math.cos(t)])}v=p}break}
 case'Expr':v=evalExpr(A[0]);break;
 case'Slider':v={val:+A[0]};break;
 case'Txt':v=[A[0],A[1]];break;
 case'Ctr':a=g(0);if(a&&a.r!==undefined)v=a.c;break;
 case'CircC':a=g(0);b=g(1);c=g(2);if(a&&b&&c&&len(sub(a,b))>1e-12)v={c,r:len(sub(a,b))};break;
 case'Polar':{a=g(0);b=g(1);if(a&&b&&b.r!==undefined){const dd=sub(a,b.c),l2=dot(dd,dd);if(l2>1e-18)v={p:add(b.c,mul(dd,b.r*b.r/l2)),d:nrm(dd),lo:-NI,hi:NI}}break}
 case'SL':{a=g(0);if(a){const L=pn(A[1]),t=pn(A[2])*Math.PI/180;v=add(a,[L*Math.cos(t),L*Math.sin(t)])}break}
 case'Area':a=g(0);if(Array.isArray(a)&&a.length>2){let s=0;a.forEach((q,i)=>s+=crs(q,a[(i+1)%a.length]));v={p:mul(a.reduce((x,y)=>add(x,y),[0,0]),1/a.length),val:Math.abs(s)/2}}break;
 case'Slope':a=g(0);if(a&&a.d&&Math.abs(a.d[0])>1e-12)v={p:a.p,val:a.d[1]/a.d[0]};break;
 case'Semi':{a=g(0);b=g(1);if(a&&b&&len(sub(b,a))>1e-12){const m=mul(add(a,b),.5);v={c:m,r:len(sub(b,a))/2,a0:Math.atan2(a[1]-m[1],a[0]-m[0]),sw:Math.PI}}break}
 case'ArcC':case'SectC':{a=g(0);b=g(1);c=g(2);if(a&&b&&c&&len(sub(b,a))>1e-12&&len(sub(c,a))>1e-12){const a0=Math.atan2(b[1]-a[1],b[0]-a[0]),T2=2*Math.PI;let sw=Math.atan2(c[1]-a[1],c[0]-a[0])-a0;sw=((sw%T2)+T2)%T2;v={c:a,r:len(sub(b,a)),a0,sw}}break}
 case'Arc3':case'Sect3':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const D=2*(a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]));if(Math.abs(D)>1e-12){const p=dot(a,a),q=dot(b,b),r=dot(c,c),ce=[(p*(b[1]-c[1])+q*(c[1]-a[1])+r*(a[1]-b[1]))/D,(p*(c[0]-b[0])+q*(a[0]-c[0])+r*(b[0]-a[0]))/D],an=x=>Math.atan2(x[1]-ce[1],x[0]-ce[0]),T2=2*Math.PI,md=x=>((x%T2)+T2)%T2,sA=md(an(b)-an(a)),sC=md(an(c)-an(a));v={c:ce,r:len(sub(ce,a)),a0:an(a),sw:sA<=sC?sC:sC-T2}}}break}
 case'Ell':case'Hyp':{a=g(0);b=g(1);c=g(2);if(a&&b&&c){const d1=len(sub(c,a)),d2=len(sub(c,b)),cf=len(sub(b,a))/2,m=mul(add(a,b),.5),ph=Math.atan2(b[1]-a[1],b[0]-a[0]),ca=Math.cos(ph),sa=Math.sin(ph),R2=(x,y)=>[m[0]+x*ca-y*sa,m[1]+x*sa+y*ca];
  if(o.t=='Ell'){const aa=(d1+d2)/2,bb=Math.sqrt(Math.max(aa*aa-cf*cf,0));if(aa>cf*(1+1e-9)&&aa>1e-12){const pts=[];for(let i=0;i<=240;i++){const t=i/240*2*Math.PI;pts.push(R2(aa*Math.cos(t),bb*Math.sin(t)))}v={pts:[pts],k:'ell',a:aa,b:bb}}}
  else{const aa=Math.abs(d1-d2)/2,bb=Math.sqrt(Math.max(cf*cf-aa*aa,0));if(cf>1e-12&&aa>1e-9*cf&&aa<cf*(1-1e-9)){const U=Math.min(Math.acosh(Math.max(1,60/aa)),Math.asinh(60/bb),6),p1=[],p2=[];for(let i=0;i<=240;i++){const u=(i/120-1)*U;p1.push(R2(aa*Math.cosh(u),bb*Math.sinh(u)));p2.push(R2(-aa*Math.cosh(u),bb*Math.sinh(u)))}v={pts:[p1,p2],k:'hyp',a:aa,b:bb}}}}break}
 case'Parab':{a=g(0);b=g(1);if(a&&b&&b.d){const tau=unit(b.d),n0=nrm(tau);let d=dot(sub(a,b.p),n0),n=n0;if(Math.abs(d)>1e-12){if(d<0){n=mul(n0,-1);d=-d}const V=sub(a,mul(n,d/2)),TT=Math.min(60,Math.sqrt(80*d)),pts=[];for(let i=0;i<=300;i++){const t=(i/150-1)*TT;pts.push(add(add(V,mul(tau,t)),mul(n,t*t/(2*d))))}v={pts:[pts],k:'par'}}}break}
 case'Locus':{const Q=byId(A[0]),Pp=byId(A[1]);if(Q&&Pp&&Pp.t=='On'){const L=byId(Pp.a[0]),save=Pp.a[1],pts=[];if(L&&L.v){let lo,hi;if(L.v.d){const l=len(L.v.d);lo=isFinite(L.v.lo)?L.v.lo:-40/l;hi=isFinite(L.v.hi)?L.v.hi:40/l}else{lo=0;hi=2*Math.PI}
  const i0=objs.indexOf(Pp),i1=objs.indexOf(Q);if(i0>=0&&i1>i0){for(let s=0;s<=240;s++){Pp.a[1]=lo+(hi-lo)*s/240;for(let i=i0;i<=i1;i++){const w=objs[i];if(!SW_SKIP[w.t])w.v=comp(w)}pts.push(Array.isArray(Q.v)?[Q.v[0],Q.v[1]]:null)}Pp.a[1]=save;for(let i=i0;i<=i1;i++){const w=objs[i];if(!SW_SKIP[w.t])w.v=comp(w)}v={pts:splitNull(pts)}}}}break}
 case'Fam':{const X=byId(A[0]),Pp=byId(A[1]),k=X?(isL(X)?'L':isC(X)?'C':X.t=='Poly'?'G':''):'';
  if(k&&Pp&&Pp.t=='On'&&Pp.v&&X.v){const r=famRange(Pp,o);if(r){const mem=[];if(sweepPar(Pp,X,famTs(r,famN(o,20,200),hostCirc(Pp)),()=>{if(X.v)mem.push(famCp(k,X.v))})&&mem.length)v={fam:mem,kind:k}}}break}
 case'Env':{const Fm=byId(A[0]);if(Fm&&Fm.t=='Fam'&&Fm.v&&Fm.v.kind!='G'){const X=byId(Fm.a[0]),Pp=byId(Fm.a[1]),r=X&&Pp&&famRange(Pp,Fm);
  if(r){const k=Fm.v.kind,circ=hostCirc(Pp),full=famFull(r,circ),N=famN(o,160,600),mem=[],bd=envBound(o);
   if(sweepPar(Pp,X,Array.from({length:N+1},(_,i)=>r[0]+(r[1]-r[0])*i/N),()=>mem.push(X.v?famCp(k,X.v):null))){const runs=k=='L'?envL(mem,bd,full):envC(mem,bd,full);if(runs.length)v={pts:runs}}}}break}
 case'Con5':{const Q=[0,1,2,3,4].map(g);if(Q.every(Boolean))v=conic5(Q);break}
 case'RefC':{a=g(0);b=g(1);if(a&&b&&b.r!==undefined){const dd=sub(a,b.c),l2=dot(dd,dd);if(l2>1e-18)v=add(b.c,mul(dd,b.r*b.r/l2))}break}
 case'Fn':v={ok:1};break;case'Curve':v=curveRange(o).every(Number.isFinite)?{ok:1}:null;break;case'IneqG':case'Impl':v=ineqShape(o);break;
 case'Check':v={val:+A[0]};break;
 case'FPt':{const f=byId(A[0]);if(f&&f.t=='Fn'){
   if(A[4]=='yint'){const y=fnVal(f,0);if(Number.isFinite(y))v=[0,y]}
   else if(A[4]=='cross'){const g=byId(A[5]);if(g&&g.t=='Fn'){const x=fnCross(f,g,pn(A[1]),pn(A[2]))[A[3]];if(x!==undefined){const y=fnVal(f,x);if(Number.isFinite(y))v=[x,y]}}}
   else{const xs=A[4]=='root'?fnRoots(f,pn(A[1]),pn(A[2])):A[4]=='infl'?inflX(f,pn(A[1]),pn(A[2])):fnExt(f,pn(A[1]),pn(A[2])),x=xs[A[3]];if(x!==undefined){const y=A[4]=='root'?0:fnVal(f,x);if(Number.isFinite(y))v=[x,y]}}}break}
 case'Len':a=g(0);b=g(1);if(a&&b)v={a,b,d:len(sub(b,a))};break;
 case'Dim':case'Brace':{a=g(0);b=g(1);const L=a&&b?len(sub(b,a)):0;if(L>1e-12){const d=[(b[0]-a[0])/L,(b[1]-a[1])/L],f0=+A[2];v={a,b,d:L,u:d,n:[-d[1],d[0]],off:Number.isFinite(f0)&&f0!==0?f0:.5}}break}
 case'Call':{a=g(0);if(a)v={p:a};break}}
 return v}
// Any non-finite coordinate (NaN/Infinity, e.g. from a malformed file) means "undefined", never a drawing.
const finite=v=>v==null||(typeof v=='number'?Number.isFinite(v):typeof v=='object'?Object.entries(v).every(([k,x])=>k=='lo'||k=='hi'?!Number.isNaN(x):finite(x)):true);
function comp(o){const v=comp0(o);return finite(v)?v:null}

// ---------- Họ đường, đường bao, vết (mục 47) ----------
// Quét điểm chạy Pp (điểm nằm trên đường hoặc đường tròn): lần lượt đặt tham số bằng các giá trị trong ts, tính lại chuỗi đối tượng từ Pp đến Z rồi gọi fn(t,k).
// Quỹ tích, họ đường, đường bao không tính lại ở giữa chuỗi (tránh quét lồng nhau).
const SW_SKIP={Locus:1,Fam:1,Env:1};
function sweepPar(Pp,Z,ts,fn){const i0=objs.indexOf(Pp),i1=objs.indexOf(Z);if(i0<0||i1<=i0)return false;const save=Pp.a[1],run=()=>{for(let i=i0;i<=i1;i++){const w=objs[i];if(!SW_SKIP[w.t])w.v=comp(w)}};
 try{for(let k=0;k<ts.length;k++){Pp.a[1]=ts[k];run();fn(ts[k],k)}}finally{Pp.a[1]=save;run()}return true}
const hostCirc=Pp=>{const L=byId(Pp.a[0]);return!!(L&&L.v&&L.v.d===undefined)};
function depOn(o,id,seen){seen=seen||new Set();if(!o||seen.has(o.id))return false;seen.add(o.id);return refs(o).some(r=>r==id||depOn(byId(r),id,seen))}
// khoảng chạy mặc định của điểm chạy: đường tròn = một vòng; đoạn = cả đoạn; đường thẳng, tia = phần nằm trong khung chứa các đối tượng
function famDefRange(p){const L=byId(p.a[0]);if(!L||!L.v)return[0,1];if(L.v.d===undefined)return[0,2*Math.PI];
 const d=L.v.d,lo=L.v.lo,hi=L.v.hi;if(isFinite(lo)&&isFinite(hi))return[lo,hi];
 const l=len(d)||1,c=clip(L.v.p,d,lo,hi,cboxObjs());if(c&&isFinite(c[0])&&isFinite(c[1])&&c[1]-c[0]>1e-9)return[c[0],c[1]];return[isFinite(lo)?lo:-5/l,isFinite(hi)?hi:5/l]}
function famRange(Pp,o){const s=o&&o.s,ok=x=>x!==''&&x!=null&&Number.isFinite(+x);if(s&&ok(s.t0)&&ok(s.t1)&&+s.t0!=+s.t1)return[+s.t0,+s.t1];const L=byId(Pp.a[0]);return L&&L.v?famDefRange(Pp):null}
const famN=(o,def,mx)=>Math.max(2,Math.min(mx,Math.round(+o.s.n)||def));
const famFull=(r,circ)=>!!circ&&Math.abs(Math.abs(r[1]-r[0])-2*Math.PI)<1e-4;// trọn một vòng (có dung sai vì khoảng chạy lưu làm tròn)
function famTs(r,n,circ){const full=famFull(r,circ),m=full?n:n-1;return Array.from({length:n},(_,k)=>r[0]+(r[1]-r[0])*k/m)}
const famCp=(k,w)=>k=='L'?{p:[w.p[0],w.p[1]],d:[w.d[0],w.d[1]],lo:w.lo,hi:w.hi}:k=='C'?{c:[w.c[0],w.c[1]],r:w.r}:w.map(q=>[q[0],q[1]]);
// vùng giữ lại của đường bao: khung các điểm/đường tròn/đa giác đã có, nới ra mỗi phía 1,5 lần cỡ của khung (nét chạy ra xa vô tận thì cắt bỏ)
function envBound(o){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const a1=p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])};
 for(const w of objs){if(w===o)break;if(!w.v||SW_SKIP[w.t])continue;if(isP(w))a1(w.v);else if(isC(w)){a1([w.v.c[0]-w.v.r,w.v.c[1]-w.v.r]);a1([w.v.c[0]+w.v.r,w.v.c[1]+w.v.r])}else if(w.t=='Poly')w.v.forEach(a1)}
 if(x1<x0){x0=y0=-5;x1=y1=5}const m=Math.max(x1-x0,y1-y0,2);return[x0-1.5*m,y0-1.5*m,x1+1.5*m,y1+1.5*m]}
const envExt=r=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const p of r){a=Math.min(a,p[0]);c=Math.max(c,p[0]);b=Math.min(b,p[1]);d=Math.max(d,p[1])}return Math.hypot(c-a,d-b)};
// đường bao của họ đường thẳng: giao điểm của hai vị trí liền nhau; chỉ lấy khi giao điểm nằm trên phần thật của đường (đoạn, tia)
function envL(mem,bd,full){const runs=[],jmp=Math.hypot(bd[2]-bd[0],bd[3]-bd[1])*.6,inb=p=>p[0]>=bd[0]&&p[0]<=bd[2]&&p[1]>=bd[1]&&p[1]<=bd[3];let cur=[];const flush=()=>{if(cur.length>1&&envExt(cur)>1e-6)runs.push(cur);cur=[]};
 for(let i=0;i+1<mem.length;i++){const a=mem[i],b=mem[i+1];let q=null;
  if(a&&b){const cr=crs(a.d,b.d);if(Math.abs(cr)>1e-9*len(a.d)*len(b.d)){const s=crs(sub(b.p,a.p),b.d)/cr;if((!isFinite(a.lo)||s>=a.lo-1e-6)&&(!isFinite(a.hi)||s<=a.hi+1e-6)){const pt=add(a.p,mul(a.d,s));if(inb(pt))q=pt}}}
  if(q&&cur.length&&Math.hypot(q[0]-cur[cur.length-1][0],q[1]-cur[cur.length-1][1])>jmp)flush();
  if(q)cur.push(q);else flush()}
 const closed=full&&!runs.length&&cur.length==mem.length-1;if(closed)cur.push(cur[0].slice());flush();return runs}
// đường bao của họ đường tròn: hai giao điểm của hai đường tròn liền nhau, tách thành hai nhánh (trái/phải hướng dịch chuyển của tâm)
function envC(mem,bd,full){const RA=[],RB=[],jmp=Math.hypot(bd[2]-bd[0],bd[3]-bd[1])*.6,inb=p=>p[0]>=bd[0]&&p[0]<=bd[2]&&p[1]>=bd[1]&&p[1]<=bd[3],dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);let A=[],B=[],la=null,lb=null;
 const flush=()=>{if(A.length>1&&envExt(A)>1e-6)RA.push(A);if(B.length>1&&envExt(B)>1e-6)RB.push(B);A=[];B=[];la=lb=null};
 for(let i=0;i+1<mem.length;i++){const a=mem[i],b=mem[i+1];let p1=null,p2=null;
  if(a&&b){const dx=b.c[0]-a.c[0],dy=b.c[1]-a.c[1],dd=Math.hypot(dx,dy);if(dd>1e-9){const x=(dd*dd+a.r*a.r-b.r*b.r)/(2*dd),h2=a.r*a.r-x*x;if(h2>=0){const h=Math.sqrt(h2),ux=dx/dd,uy=dy/dd,mx=a.c[0]+ux*x,my=a.c[1]+uy*x;p1=[mx-uy*h,my+ux*h];p2=[mx+uy*h,my-ux*h]}}}
  if(p1&&la&&lb&&dist(p1,lb)+dist(p2,la)<dist(p1,la)+dist(p2,lb)){const t=p1;p1=p2;p2=t}
  if(p1&&inb(p1)&&inb(p2)&&!(la&&(dist(p1,la)>jmp||dist(p2,lb)>jmp))){A.push(p1);B.push(p2);la=p1;lb=p2}else{flush();if(p1&&inb(p1)&&inb(p2)){A.push(p1);B.push(p2);la=p1;lb=p2}}}
 const closed=full&&!RA.length&&!RB.length&&A.length==mem.length-1;if(closed){A.push(A[0].slice());B.push(B[0].slice())}flush();return[...RA,...RB]}
// khung bao của họ: đường tròn, đa giác, đoạn thẳng (đường thẳng và tia không có đầu mút nên không tính)
function famBox(o,pts){const v=o.v;if(!v||!v.fam)return;for(const m of v.fam){if(v.kind=='C')pts.push([m.c[0]-m.r,m.c[1]-m.r],[m.c[0]+m.r,m.c[1]+m.r]);else if(v.kind=='G')m.forEach(q=>pts.push(q));else if(isFinite(m.lo)&&isFinite(m.hi))pts.push(add(m.p,mul(m.d,m.lo)),add(m.p,mul(m.d,m.hi)))}}
// đường bao chỉ góp vào khung khi nằm gần các đối tượng khác (phần chạy ra xa vô tận không kéo giãn hình)
function envInclude(env,pts){let b=null;if(pts.length){b=[1e9,1e9,-1e9,-1e9];for(const p of pts){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1])}const m=Math.max(b[2]-b[0],b[3]-b[1],1)*.6;b=[b[0]-m,b[1]-m,b[2]+m,b[3]+m]}
 for(const o of env)for(const r of o.v.pts)for(const p of r)if(!b||(p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3]))pts.push(p)}
// khoảng cách (điểm ảnh) từ con trỏ m tới nét gần nhất của họ
function famNear(o,m,S,sc,bx){const v=o.v;let d=1e9;if(!v||!v.fam)return d;for(const q of v.fam){if(v.kind=='L'){const c=clip(q.p,q.d,q.lo,q.hi,bx);if(c)d=Math.min(d,dseg(m,S(add(q.p,mul(q.d,c[0]))),S(add(q.p,mul(q.d,c[1])))))}else if(v.kind=='C')d=Math.min(d,Math.abs(len(sub(m,S(q.c)))-q.r*sc));else q.forEach((p,j)=>d=Math.min(d,dseg(m,S(p),S(q[(j+1)%q.length]))))}return d}
function famCheck(x,p){if(!x||!p)return'Thiếu đối tượng.';if(p.t!='On'||!p.v)return'Điểm chạy phải là điểm nằm trên một đường thẳng, đoạn, tia hoặc đường tròn (công cụ "Điểm" bấm lên đường).';
 if(!(isL(x)||isC(x)||x.t=='Poly'))return'Họ đường áp dụng cho đường thẳng, đoạn, tia, đường tròn hoặc đa giác.';
 if(objs.indexOf(x)<objs.indexOf(p)||!depOn(x,p.id))return'Hình này không phụ thuộc vào điểm chạy đã chọn: kéo điểm chạy thì hình không đổi.';return''}
function famMake(X,P){const x=byId(X),p=byId(P),why=famCheck(x,p);if(why)throw new Error(why);
 const r=famDefRange(p),o=mk('Fam',[X,P],{role:'them',d:'',n:20,t0:+r[0].toFixed(6),t1:+r[1].toFixed(6)});if(!o.v){del(o.id);throw new Error('Không tính được các vị trí của họ đường.')}return o}
function envMake(F0){const f=byId(F0);if(!f||f.t!='Fam')throw new Error('Cần một họ đường (tạo bằng công cụ "Họ đường").');if(f.v&&f.v.kind=='G')throw new Error('Đường bao chỉ áp dụng cho họ đường thẳng hoặc họ đường tròn.');
 const o=mk('Env',[F0],{});if(!o.v){del(o.id);throw new Error('Họ này không có đường bao rõ ràng (các vị trí song song, trùng nhau hoặc đường bao chạy ra xa vô tận).')}return o}
// \foreach gọn: mỗi phần tử là chuỗi a/b/c/d, mỗi dòng per phần tử
function tkFor(out,vars,items,body,cmt,per){const BS=String.fromCharCode(92);per=per||4;if(cmt)out.push('% '+cmt);out.push(BS+'foreach '+vars.map(x=>BS+x).join('/')+' in {');
 for(let i=0;i<items.length;i+=per){const last=i+per>=items.length;out.push('  '+items.slice(i,i+per).join(', ')+(last?'}':','))}out.push('  '+body)}

// ===== Biểu thức (ô nhập Đại số): số, + - * / ^, nhân ngầm, hàm, tên đối tượng, so sánh =, <, >, <=, >= =====
const ARC=['Semi','ArcC','SectC','Arc3','Sect3'],isAr=o=>o&&ARC.includes(o.t);
const FN={sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,sqrt:Math.sqrt,abs:Math.abs,ln:Math.log,log:(a,b)=>b===undefined?Math.log10(a):Math.log(b)/Math.log(a),exp:Math.exp,
 tg:Math.tan,cot:a=>1/Math.tan(a),cotg:a=>1/Math.tan(a),ctg:a=>1/Math.tan(a),sec:a=>1/Math.cos(a),csc:a=>1/Math.sin(a),cosec:a=>1/Math.sin(a),
 arcsin:Math.asin,arccos:Math.acos,arctan:Math.atan,arctg:Math.atan,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,
 atan2:Math.atan2,cbrt:Math.cbrt,lg:Math.log10,floor:Math.floor,ceil:Math.ceil,round:Math.round,sign:Math.sign,min:Math.min,max:Math.max,if:()=>NaN};
function names(){const m={};for(const o of objs)m[o.n]=o;for(const o of objs){const l=o.s&&o.s.lt;if(l&&/^[A-Za-z][A-Za-z0-9]*$/.test(l)&&!m[l])m[l]=o}return m}
// cosA: góc trong tại đỉnh A của đa giác đầu tiên chứa A
function angAt(P){for(const q of objs){if(q.t!='Poly'||!q.v)continue;const i=q.a.indexOf(P.id);if(i<0)continue;const n=q.a.length,u=sub(q.v[(i+n-1)%n],q.v[i]),w=sub(q.v[(i+1)%n],q.v[i]);return Math.atan2(Math.abs(crs(u,w)),dot(u,w))}return NaN}
function numOf(o,trig){if(!o.v)return NaN;if(isP(o))return trig?angAt(o):NaN;if(o.t=='Seg'||o.t=='Vec')return len(o.v.d);if(o.t=='Len')return o.v.d;if(o.t=='Ang')return o.v.th;if(o.t=='Expr'||o.t=='Slider'||o.t=='Area'||o.t=='Slope'||o.t=='Check')return +o.v.val;if(o.t=='Poly'){let s=0;o.v.forEach((p,i)=>s+=crs(p,o.v[(i+1)%o.v.length]));return Math.abs(s)/2}if(isC(o))return o.v.r;return NaN}
const pn=x=>{if(typeof x=='number')return x;const r=evalExpr(String(x));return r&&r.val!==undefined?r.val:NaN};
const splitNull=a=>{const r=[];let c=[];for(const p of a){if(p)c.push(p);else{if(c.length>1)r.push(c);c=[]}}if(c.length>1)r.push(c);return r};
function lexNorm(src){src=String(src).replace(/\\left|\\right/g,'').replace(/\\(cdot|times)/g,'*').replace(/\\pi\b/g,'pi').replace(/\\(leq|le)\b/g,'<=').replace(/\\(geq|ge)\b/g,'>=');
 for(let g=0;g<8&&/\\frac\s*\{[^{}]*\}\s*\{[^{}]*\}/.test(src);g++)src=src.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,'(($1)/($2))');
 src=src.replace(/\\(sqrt|sin|cos|tan|cot|sec|csc|ln|log|exp|arcsin|arccos|arctan|sinh|cosh|tanh)/g,'$1').replace(/\s(and|và)\s/gi,'∧').replace(/\s(or|hoặc)\s/gi,'∨');
 src=[...src].filter(ch=>ch.trim()).join('').replace(/²/g,'^2').replace(/³/g,'^3').replace(/⁴/g,'^4').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/[−–]/g,'-').replace(/π/g,'pi').replace(/°/g,'*pi/180').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/√/g,'sqrt').replace(/∛/g,'cbrt').replace(/∧/g,'&&').replace(/∨/g,'||').replace(/[{]/g,'(').replace(/[}]/g,')').replace(/log_\(?([0-9]+(?:\.[0-9]+)?)\)?\(/g,'log($1,');
 return src}
function lex(src,N){src=lexNorm(src);
 const T=[],ks=Object.keys(N).sort((a,b)=>b.length-a.length);let i=0,bars=0;
 while(i<src.length){const c=src[i];
  if('0123456789.'.includes(c)){let j=i;while(j<src.length&&'0123456789.'.includes(src[j]))j++;T.push({t:'n',v:parseFloat(src.slice(i,j))});i=j}
  else if(c.toLowerCase()!=c.toUpperCase()){const rest=src.slice(i);let hit='';for(const f in FN)if(rest.startsWith(f)&&f.length>hit.length)hit=f;const k=ks.find(x=>rest.startsWith(x))||'';
   if(rest.startsWith('pi')&&k.length<2&&hit.length<2&&!(LEXVAR=='p')){T.push({t:'n',v:Math.PI});i+=2}
   else if(hit&&hit.length>=k.length){T.push({t:'f',v:hit});i+=hit.length}
   else if(CX!==null&&LEXVAR!='x'&&c==LEXVAR){T.push({t:'x'});i++}
   else if(k){let d=0;const e=i+k.length;while(src[e+d]=="'")d++;T.push({t:'o',v:N[k],d});i=e+d}
   else if(CX!==null&&c=='x'){T.push({t:'x'});i++}
   else if(CY!==null&&c=='y'){T.push({t:'y'});i++}
   else if(c=='e'){T.push({t:'n',v:Math.E});i++}
   else if(LEXTOL&&c>='a'&&c<='z'){T.push({t:'n',v:1});i++}
   else throw new Error('Không hiểu “'+c+'”')}
  else if(c=='|'){const pv=T[T.length-1],eo=pv&&(pv.t=='n'||pv.t=='x'||pv.t=='y'||pv.t=='o'||(pv.t=='p'&&pv.v==')')||(pv.t=='B'&&pv.v=='|c'));
   if(bars==0&&eo&&src[i+1]=='|'){T.push({t:'p',v:'||'});i+=2;continue}
   if(bars>0&&eo){bars--;T.push({t:'B',v:'|c'})}else{bars++;T.push({t:'B',v:'|o'})}i++}
  else if(c=='&'&&src[i+1]=='&'){T.push({t:'p',v:'&&'});i+=2}
  else if('+-*/^()=<>,'.includes(c)){const s=(c=='<'||c=='>')&&src[i+1]=='='?c+'=':c;T.push({t:'p',v:s});i+=s.length}
  else throw new Error('Ký tự lạ “'+c+'”')}
 return T}
// parseExpr: xem khối GRAPH-V9 (biên dịch thành hàm, nhanh hơn nhiều)
function evalExpr(src){try{const N=names(),T=lex(String(src),N),ci=T.findIndex(t=>t.t=='p'&&['=','<','>','<=','>='].includes(t.v));
 if(ci<0)return{val:parseExpr(T)};const l=parseExpr(T.slice(0,ci)),r=parseExpr(T.slice(ci+1)),op=T[ci].v,e=1e-9*(1+Math.abs(l)+Math.abs(r));
 return{cmp:op,l,r,ok:op=='='?Math.abs(l-r)<=e:op=='<'?l<r:op=='>'?l>r:op=='<='?l<=r+e:l>=r-e}}catch(x){return{err:x.message}}}
let CX=null,CY=null,FNGEN=0,LEXTOL=false,LEXVAR='x';
function det(M){const n=M.length,a=M.map(r=>r.slice());let d=1;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(a[r][i])>Math.abs(a[p][i]))p=r;if(Math.abs(a[p][i])<1e-300)return 0;if(p!=i){[a[p],a[i]]=[a[i],a[p]];d=-d}d*=a[i][i];for(let r=i+1;r<n;r++){const f=a[r][i]/a[i][i];for(let c=i;c<n;c++)a[r][c]-=f*a[i][c]}}return d}
// Conic qua 5 điểm: hệ số là vectơ không của ma trận 5x6 (định thức con), rồi đưa về trục chính để lấy mẫu
function conic5(P){const R=P.map(([x,y])=>[x*x,x*y,y*y,x,y,1]);
 const co=[0,1,2,3,4,5].map(j=>(j%2?-1:1)*det(R.map(r=>r.filter((_,k)=>k!=j))));const mx=Math.max(...co.map(Math.abs));if(!(mx>0))return null;
 const [A,B,C,D,E,F]=co.map(c=>c/mx);if(A*A+B*B+C*C<1e-18)return null;
 const th=0.5*Math.atan2(B,A-C),ct=Math.cos(th),st=Math.sin(th),l1=A*ct*ct+B*ct*st+C*st*st,l2=A*st*st-B*ct*st+C*ct*ct,Dp=D*ct+E*st,Ep=-D*st+E*ct,bk=(u,v)=>[u*ct-v*st,u*st+v*ct],mL=Math.max(Math.abs(l1),Math.abs(l2)),e=1e-9*mL,pts=[],LIM=80;
 if(Math.abs(l1)>e&&Math.abs(l2)>e){const uc=-Dp/(2*l1),vc=-Ep/(2*l2),K=Dp*Dp/(4*l1)+Ep*Ep/(4*l2)-F;if(Math.abs(K)<1e-12*mL)return null;
  if(l1*l2>0){if(K/l1<=0)return null;const a=Math.sqrt(K/l1),b=Math.sqrt(K/l2);for(let i=0;i<=240;i++){const t=i/240*2*Math.PI;pts.push(bk(uc+a*Math.cos(t),vc+b*Math.sin(t)))}return{pts:[pts],k:'ell',a:Math.max(a,b),b:Math.min(a,b)}}
  const uAx=K/l1>0,a=Math.sqrt(Math.abs(K/l1)),b=Math.sqrt(Math.abs(K/l2)),p1=[],p2=[],U=Math.min(6,Math.acosh(Math.max(1,LIM/(uAx?a:b))),Math.asinh(LIM/(uAx?b:a)));
  for(let i=0;i<=240;i++){const t=(i/120-1)*U,c=Math.cosh(t),s=Math.sinh(t);if(uAx){p1.push(bk(uc+a*c,vc+b*s));p2.push(bk(uc-a*c,vc+b*s))}else{p1.push(bk(uc+a*s,vc+b*c));p2.push(bk(uc+a*s,vc-b*c))}}
  return{pts:[p1,p2],k:'hyp',a:uAx?a:b,b:uAx?b:a}}
 const A1=Math.abs(l1)>=Math.abs(l2),lq=A1?l1:l2,Dl=A1?Dp:Ep,Ee=A1?Ep:Dp;if(Math.abs(Ee)<1e-12*mL)return null;
 const s0=-Dl/(2*lq),T=Math.min(60,Math.sqrt(80*Math.abs(Ee/lq)));for(let i=0;i<=300;i++){const s=s0+(i/150-1)*T,w=-(lq*s*s+Dl*s+F)/Ee;pts.push(A1?bk(s,w):bk(w,s))}return{pts:[pts],k:'par'}}
// Hàm số f(x)=...: tokens được phân tích một lần, x là biến CX khi tính
function fnTokens(o){if(o._k!==o.a[0]){const s=CX;CX=0;try{o._T=lex(String(o.a[0]),names())}finally{CX=s}o._k=o.a[0]}return o._T}
// fnVal: xem khối GRAPH-V9
// fnErr: xem khối GRAPH-V9
function fnPts(o,x0,x1,n,ymax,jump){const runs=[];let cur=[],py=NaN;for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=fnVal(o,x);if(Number.isFinite(y)&&Math.abs(y)<ymax&&!(cur.length&&Math.abs(y-py)>jump)){cur.push([x,y]);py=y}else{if(cur.length>1)runs.push(cur);cur=Number.isFinite(y)&&Math.abs(y)<ymax?[[x,y]]:[];py=y}}if(cur.length>1)runs.push(cur);return runs}
// Đạo hàm số của hàm o tại x: sai phân hướng tâm có ngoại suy Richardson (sai số cỡ 1e-11 với hàm trơn).
// Hai phía lệch nhau (điểm gãy như |x| tại 0, hoặc không xác định) → NaN: không có tiếp tuyến.
function fnDeriv(o,x){const h=1e-3*Math.max(1,Math.abs(x)),D=k=>(fnVal(o,x+k)-fnVal(o,x-k))/(2*k),m=(4*D(h/2)-D(h))/3,e=1e-6*Math.max(1,Math.abs(x)),l=(fnVal(o,x)-fnVal(o,x-e))/e,r=(fnVal(o,x+e)-fnVal(o,x))/e;
 return Number.isFinite(m)&&Math.abs(l-r)<=1e-3*(1+Math.abs(m))?m:NaN}
// Tích phân số: công thức Simpson ghép (n chẵn), chính xác tuyệt đối với đa thức bậc ≤ 3; hàm trơn sai số ~ (b−a)^5·max|F⁗| / (180·n⁴)
function simpson(F,a,b,n){n=n||600;const h=(b-a)/n;let s=F(a)+F(b);for(let i=1;i<n;i++)s+=F(a+i*h)*(i%2?4:2);return s*h/3}
// Diện tích hình phẳng giữa f và g trên [a,b] = ∫|f−g| (g = null: trục hoành). Tách đoạn tại các nghiệm của f−g (dò đổi dấu rồi chia đôi),
// vì |f−g| chỉ trơn trên từng đoạn nên Simpson từng đoạn cho kết quả chính xác cả khi hai đồ thị cắt nhau.
function fnAreaBetween(f,g,a,b){const h=x=>fnVal(f,x)-(g?fnVal(g,x):0),N=800,cuts=[a];let px=a,py=h(a);
 for(let i=1;i<=N;i++){const x=a+(b-a)*i/N,y=h(x);if(Number.isFinite(py)&&Number.isFinite(y)&&py*y<0){let lo=px,hi=x,fl=py;for(let k=0;k<60;k++){const m=(lo+hi)/2,fm=h(m);if(fl*fm<=0)hi=m;else{lo=m;fl=fm}}cuts.push((lo+hi)/2)}px=x;py=y}
 cuts.push(b);let s=0;for(let i=0;i+1<cuts.length;i++)s+=simpson(x=>Math.abs(h(x)),cuts[i],cuts[i+1],200);return s}
function fnRoots(o,a,b){const k='r|'+fnKey(o)+'|'+a+'|'+b+'|'+FNGEN;let r=RTC.get(k);if(!r){r=rootsOf(x=>fnVal(o,x),a,b);if(RTC.size>200)RTC.clear();RTC.set(k,r)}return r}
function fnExt(o,a,b){const N=2000,h=(b-a)/N/4,d=x=>(fnVal(o,x+h)-fnVal(o,x-h))/(2*h),r=[];let px=a,pd=d(a);for(let i=1;i<=N;i++){const x=a+(b-a)*i/N,dv=d(x);if(Number.isFinite(pd)&&Number.isFinite(dv)&&pd*dv<0){let lo=px,hi=x,fl=pd;for(let k=0;k<60;k++){const m=(lo+hi)/2,fm=d(m);if(fl*fm<=0)hi=m;else{lo=m;fl=fm}}const xm=(lo+hi)/2,y=fnVal(o,xm);if(Number.isFinite(y)&&Math.abs(y)<1e6)r.push(xm)}px=x;pd=dv}return r}
const condOk=o=>{if(!o.s||!o.s.cond)return true;const r=evalExpr(o.s.cond);return r.err?true:r.cmp?r.ok:(r.val!==0&&!Number.isNaN(r.val))};
const recompute=()=>{envGen();for(const o of objs)if(o.t!=='IVert')o.v=comp(o);for(const o of objs)if(o.t==='IVert')o.v=comp(o);envGen()};
const NR={Dim:2,Brace:2,Call:1,ExCen:3,ExCirc:3,Ineq:0,CTan:2,Integ:1,IntegB:2,TanFx:1,On:1,CircR:1,Inter:2,TP:2,Rot:2,Dil:2,RV:2,SL:1,Expr:0,Slider:0,Txt:0,FPt:1,Fn:0,IneqG:0,Impl:0,Curve:0,TanF:2,FCalc:1,ALine:1,IVert:0,XPt:2,Check:0},refs=o=>(o.t=='P'?[]:(o.t=='FPt'&&o.a[5]!=null)?[o.a[0],o.a[5]]:NR[o.t]!=null?o.a.slice(0,NR[o.t]):o.a).map(r=>r<=-1000?Math.floor((-r-1000)/100):r);
/*GRAPH-V9-START ===== Đồ thị v9: biên dịch biểu thức, bất phương trình & đường cong ẩn tổng quát ===== */
const FRC=new Map(),RTC=new Map();
// Luỹ thừa thực: căn bậc lẻ của số âm vẫn cho giá trị thực, x^(1/3), x^(2/3)
function rpow(b,e){if(b<0&&!Number.isInteger(e)){for(let q=1;q<=25;q++){const pp=e*q;if(Math.abs(pp-Math.round(pp))<1e-9){if(q%2===1){const r=Math.pow(-b,e);return Math.round(pp)%2===0?r:-r}break}}return NaN}return Math.pow(b,e)}
// Đạo hàm số bậc n của hàm số Fn tại x (sai phân trung tâm bậc 4)
function fnDer(o,x,n){const f=t=>fnVal(o,t);if(!n)return f(x);const h=(n==1?1e-4:n==2?1e-3:5e-3)*(1+Math.abs(x));
 if(n==1)return(8*(f(x+h)-f(x-h))-(f(x+2*h)-f(x-2*h)))/(12*h);
 if(n==2)return(-f(x+2*h)+16*f(x+h)-30*f(x)+16*f(x-h)-f(x-2*h))/(12*h*h);if(n>=4)return fnDerHi(o,x,n);
 return(-f(x+3*h)+8*f(x+2*h)-13*f(x+h)+13*f(x-h)-8*f(x-2*h)+f(x-3*h))/(8*h*h*h)}
// ---------- BIÊN DỊCH: token → hàm (x,y)→số. Cùng văn phạm với bản tính trực tiếp trước đây ----------
function cexpr(T,mode){let p=0;const pk=()=>T[p],isT=(t,v)=>{const k=T[p];return !!k&&k.t==t&&(v===undefined||k.v===v)},
 sa=t=>t&&(t.t=='n'||t.t=='x'||t.t=='y'||t.t=='o'||(t.t=='p'&&t.v=='(')||(t.t=='B'&&t.v=='|o')),st=t=>t&&(sa(t)||t.t=='f'),
 REL=['<','>','<=','>=','='],isRel=()=>{const k=T[p];return !!k&&k.t=='p'&&REL.includes(k.v)};
 const close=()=>{if(!isT('p',')'))throw new Error('Thiếu dấu )');p++};
 function arg(){const t=pk();if(t&&t.t=='p'&&(t.v=='-'||t.v=='+')){p++;const a=arg();return t.v=='-'?(x,y)=>-a(x,y):a}let a=pw(true);while(sa(pk())){const b=pw(true),l=a;a=(x,y)=>l(x,y)*b(x,y)}return a}
 function at(trig){const t=T[p++];if(!t)throw new Error('Thiếu biểu thức');
  if(t.t=='n'){const v=t.v;return()=>v}
  if(t.t=='x')return x=>x;if(t.t=='y')return(x,y)=>y;
  if(t.t=='o'&&t.v.t=='Fn'&&isT('p','(')){p++;const a=add();close();const o=t.v,d=t.d||0;return(x,y)=>d?fnDer(o,a(x,y),d):fnVal(o,a(x,y))}
  if(t.t=='o'){const o=t.v,nx=pk();
   if(isP(o)&&!trig&&nx&&nx.t=='o'&&isP(nx.v)){p++;const o2=nx.v;return()=>{if(!o.v||!o2.v)throw new Error('Điểm chưa xác định');return len(sub(o.v,o2.v))}}
   return()=>{const v=numOf(o,trig);if(Number.isNaN(v))throw new Error('“'+o.n+'” không phải là số');return v}}
  if(t.t=='B'&&t.v=='|o'){const a=add();if(!(isT('B','|c')))throw new Error('Thiếu dấu | đóng giá trị tuyệt đối');p++;return(x,y)=>Math.abs(a(x,y))}
  if(t.t=='f'&&t.v=='if'){if(!isT('p','('))throw new Error('If cần dạng If(điều kiện, giá trị, giá trị khác)');p++;const pairs=[];let els=null;
   for(;;){const r=orv();if(r.c){if(!isT('p',','))throw new Error('If(điều kiện, giá trị, …): thiếu dấu phẩy sau điều kiện');p++;pairs.push([r.c,add()]);if(isT('p',',')){p++;continue}break}els=r.v;break}
   close();return(x,y)=>{for(const[c,v]of pairs)if(c(x,y))return v(x,y);return els?els(x,y):NaN}}
  if(t.t=='f'){let ex=null;if(isT('p','^')){p++;const s=pk(),ng=s&&s.t=='p'&&s.v=='-';if(s&&s.t=='p'&&(s.v=='-'||s.v=='+'))p++;ex=at();if(ng){const e0=ex;ex=(x,y)=>-e0(x,y)}}
   let A;if(isT('p','(')){p++;A=[add()];while(isT('p',',')){p++;A.push(add())}close()}else A=[arg()];
   const fn=FN[t.v];if(!fn)throw new Error('Hàm “'+t.v+'” chưa hỗ trợ');
   const g=A.length==1?(x,y)=>fn(A[0](x,y)):(x,y)=>fn(...A.map(h=>h(x,y)));return ex===null?g:(x,y)=>rpow(g(x,y),ex(x,y))}
  if(t.t=='p'&&t.v=='(')return(()=>{const a=add();close();return a})();
  throw new Error('Không hiểu “'+(t.t=='B'?'|':t.v)+'”')}
 function pw(tr){const b=at(tr);if(isT('p','^')){p++;const e=un();return(x,y)=>rpow(b(x,y),e(x,y))}return b}
 function un(){const t=pk();if(t&&t.t=='p'&&(t.v=='-'||t.v=='+')){p++;const a=un();return t.v=='-'?(x,y)=>-a(x,y):a}return pw()}
 function mul(){let a=un();for(;;){const t=pk();if(t&&t.t=='p'&&(t.v=='*'||t.v=='/')){p++;const b=un(),l=a;a=t.v=='*'?(x,y)=>l(x,y)*b(x,y):(x,y)=>l(x,y)/b(x,y)}else if(st(t)){const b=pw(),l=a;a=(x,y)=>l(x,y)*b(x,y)}else break}return a}
 function add(){let a=mul();for(;;){const t=pk();if(t&&t.t=='p'&&(t.v=='+'||t.v=='-')){p++;const b=mul(),l=a;a=t.v=='+'?(x,y)=>l(x,y)+b(x,y):(x,y)=>l(x,y)-b(x,y)}else break}return a}
 function cmpv(){const a=add();if(!isRel())return{v:a};const ts=[a],ops=[];while(isRel()){ops.push(T[p++].v);ts.push(add())}
  return{c:(x,y)=>{for(let i=0;i<ops.length;i++){const u=ts[i](x,y),w=ts[i+1](x,y),o=ops[i],e=1e-12*(1+Math.abs(u)+Math.abs(w));if(!(o=='<'?u<w:o=='>'?u>w:o=='<='?u<=w+e:o=='>='?u>=w-e:Math.abs(u-w)<=e))return false}return true}}}
 function andv(){let l=cmpv();while(isT('p','&&')||(mode=='c'&&isT('p',','))){p++;const r=cmpv();if(!l.c||!r.c)throw new Error('Điều kiện cần có dấu so sánh (<, >, <=, >=, =)');const a=l.c,b=r.c;l={c:(x,y)=>a(x,y)&&b(x,y)}}return l}
 function orv(){let l=andv();while(isT('p','||')){p++;const r=andv();if(!l.c||!r.c)throw new Error('Điều kiện cần có dấu so sánh (<, >, <=, >=, =)');const a=l.c,b=r.c;l={c:(x,y)=>a(x,y)||b(x,y)}}return l}
 let r;if(mode=='c'){const q=orv();if(!q.c)throw new Error('Điều kiện cần có dấu so sánh, ví dụ x>0 hoặc -1<=x<=2');r=q.c}else r=add();
 if(p<T.length){const q=T[p];throw new Error('Thừa ký tự “'+(q.t=='B'?'|':q.t=='x'?'x':q.t=='y'?'y':q.v&&q.v.n?q.v.n:q.v)+'”')}return r}
// Bản tính trực tiếp (giữ tương thích): biên dịch rồi gọi với x=CX, y=CY
function parseExpr(T){return cexpr(T)(CX,CY)}
// ---------- hàm số y=f(x): biên dịch một lần cho mỗi thế hệ tham số ----------
function fnC(o){const s=o.s||{},key=o.a[0]+'|'+(s.dom||'')+'|'+(s.av||'');if(o._c&&o._ck===key&&o._cg===FNGEN)return o._c;
 const sx=CX,sl=LEXVAR;CX=0;LEXVAR=s.av||'x';let c;
 try{c={f:cexpr(lex(String(o.a[0]),names())),dm:s.dom?cexpr(lex(String(s.dom),names()),'c'):null}}catch(e){c={f:()=>NaN,dm:null,err:e.message}}finally{CX=sx;LEXVAR=sl}
 o._c=c;o._ck=key;o._cg=FNGEN;return c}
function fnVal(o,x){try{const c=fnC(o);if(c.dm&&!c.dm(x,0))return NaN;return c.f(x,0)}catch(e){return NaN}}
function fnErr(o){const sx=CX,sl=LEXVAR,s=o.s||{};CX=0.37;LEXVAR=s.av||'x';try{const f=cexpr(lex(String(o.a[0]),names()));f(0.37,0);if(s.dom){const c=cexpr(lex(String(s.dom),names()),'c');c(0.37,0)}return ''}catch(e){return e.message}finally{CX=sx;LEXVAR=sl}}
// ---------- số học dùng lại: lấy mẫu an toàn, nghiệm, rút gọn, cắt ----------
function piecesOf(f,x0,x1,y0,y1,n){const H=y1-y0,lo=y0-H,hi=y1+H,thr=H*.05,ok=y=>y===y&&y>=lo&&y<=hi,isOk=x=>ok(f(x)),pieces=[];let cur=null;
 const start=(x,y)=>{cur=[[x,y]];pieces.push(cur)},minW=(x1-x0)*1e-9;
 const bis=(good,bad)=>{for(let k=0;k<64;k++){const m=(good+bad)/2;if(isOk(m))good=m;else bad=m;if(Math.abs(bad-good)<1e-14*Math.max(1,Math.abs(good)))break}return good};
 function step(px,py,pv,x,y,v,d){
  if(v&&pv){if(Math.abs(y-py)>thr){if(d>=5||x-px<minW){start(x,y);return}
    const m=16,pts=[[px,py]];for(let k=1;k<=m;k++){const xx=k==m?x:px+(x-px)*k/m;pts.push([xx,k==m?y:f(xx)])}
    let bad=false,mx=0;for(const q of pts)if(!ok(q[1]))bad=true;for(let k=1;k<=m;k++)mx=Math.max(mx,Math.abs(pts[k][1]-pts[k-1][1]));
    if(!bad&&mx<.5*Math.abs(y-py)){for(let k=1;k<=m;k++)cur.push(pts[k]);return}
    for(let k=1;k<=m;k++)step(pts[k-1][0],pts[k-1][1],ok(pts[k-1][1]),pts[k][0],pts[k][1],ok(pts[k][1]),d+1);return}
   cur.push([x,y])}
  else if(v&&!pv){const xb=bis(x,px);start(xb,f(xb));if(xb!==x)cur.push([x,y])}
  else if(!v&&pv){const xb=bis(px,x);cur.push([xb,f(xb)]);cur=null}}
 let px=x0,py=f(x0),pv=ok(py);if(pv)start(px,py);
 for(let i=1;i<=n;i++){const x=i==n?x1:x0+(x1-x0)*i/n,y=f(x),v=ok(y);step(px,py,pv,x,y,v,0);px=x;py=y;pv=v}
 return pieces.filter(p=>p.length>1)}
const fnPieces=(o,x0,x1,y0,y1,n)=>piecesOf(x=>fnVal(o,x),x0,x1,y0,y1,n);
// Có nhớ lại theo (biểu thức, điều kiện, cửa sổ, thế hệ tham số) để kéo/di chuột không tính lại
function fnRuns(o,bx,n){const key=o.id+'|'+o.a[0]+'|'+(o.s&&o.s.dom||'')+'|'+[bx.x0,bx.x1,bx.y0,bx.y1].map(v=>+v.toFixed(7)).join(',')+'|'+n+'|'+FNGEN;
 let r=FRC.get(key);if(!r){r=fnPieces(o,bx.x0,bx.x1,bx.y0,bx.y1,n);if(FRC.size>80)FRC.clear();FRC.set(key,r)}return r}
// Rút gọn đường gấp khúc (Ramer–Douglas–Peucker) trong không gian cm: k=[1 đơn vị x = ? cm, 1 đơn vị y = ? cm], tol tính bằng cm
function rdp(P,kx,ky,tol){const n=P.length;if(n<3)return P;const Q=P.map(p=>[p[0]*kx,p[1]*ky]),keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]];
 while(st.length){const[a,b]=st.pop(),dx=Q[b][0]-Q[a][0],dy=Q[b][1]-Q[a][1],L=Math.hypot(dx,dy)||1e-12;let dm=0,im=-1;
  for(let i=a+1;i<b;i++){const d=Math.abs((Q[i][0]-Q[a][0])*dy-(Q[i][1]-Q[a][1])*dx)/L;if(d>dm){dm=d;im=i}}
  if(dm>tol){keep[im]=1;st.push([a,im],[im,b])}}
 return P.filter((_,i)=>keep[i])}
// Cắt đường gấp khúc theo hình chữ nhật b (Liang–Barsky) → các đoạn nằm trong khung, kết thúc đúng tại mép khung
function clipRuns(P,b){const runs=[];let cur=null;
 for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dy=c[1]-a[1];let t0=0,t1=1,dead=false;
  for(const[pp,q]of[[-dx,a[0]-b.x0],[dx,b.x1-a[0]],[-dy,a[1]-b.y0],[dy,b.y1-a[1]]]){if(pp===0){if(q<0){dead=true;break}}else{const t=q/pp;if(pp<0){if(t>t1){dead=true;break}if(t>t0)t0=t}else{if(t<t0){dead=true;break}if(t<t1)t1=t}}}
  if(dead){cur=null;continue}
  const pa=[a[0]+t0*dx,a[1]+t0*dy],pb=[a[0]+t1*dx,a[1]+t1*dy];
  if(!cur||t0>0){cur=[pa];runs.push(cur)}cur.push(pb);if(t1<1)cur=null}
 return runs.filter(r=>r.length>1)}
// Nghiệm g(x)=0 trong [a,b]: đổi dấu, nghiệm kép (chạm trục), loại tiệm cận
function rootsOf(g,a,b,N){N=N||3000;const xs=new Array(N+1),ys=new Array(N+1);for(let i=0;i<=N;i++){xs[i]=a+(b-a)*i/N;ys[i]=g(xs[i])}
 const out=[],add=r=>{if(Math.abs(r)<1e-12)r=0;if(!out.some(q=>Math.abs(q-r)<1e-7*Math.max(1,Math.abs(r))))out.push(r)};
 const bis=(lo,hi)=>{let fl=g(lo);for(let k=0;k<100;k++){const m=(lo+hi)/2,fm=g(m);if(fm===0)return m;if((fl<0)===(fm<0)){lo=m;fl=fm}else hi=m;if(Math.abs(hi-lo)<1e-14*Math.max(1,Math.abs(lo)))break}return(lo+hi)/2};
 const gold=(f,lo,hi)=>{const r=.6180339887498949;let c=hi-r*(hi-lo),d=lo+r*(hi-lo),fc=f(c),fd=f(d);for(let k=0;k<80;k++){if(fc<fd){hi=d;d=c;fd=fc;c=hi-r*(hi-lo);fc=f(c)}else{lo=c;c=d;fc=fd;d=lo+r*(hi-lo);fd=f(d)}}return(lo+hi)/2};
 for(let i=0;i<=N;i++){const y=ys[i];if(!Number.isFinite(y))continue;
  if(y===0){add(xs[i]);continue}
  if(i<N&&Number.isFinite(ys[i+1])&&ys[i+1]!==0&&(y<0)!==(ys[i+1]<0)){const r=bis(xs[i],xs[i+1]);if(Math.abs(g(r))<1e-6*Math.max(1,Math.abs(y),Math.abs(ys[i+1])))add(r)}
  if(i>0&&i<N&&Number.isFinite(ys[i-1])&&Number.isFinite(ys[i+1])){const A=Math.abs(ys[i-1]),B=Math.abs(y),C=Math.abs(ys[i+1]);
   if(B<=A&&B<=C&&(ys[i-1]<0)===(y<0)&&(y<0)===(ys[i+1]<0)){const r=gold(t=>Math.abs(g(t)),xs[i-1],xs[i+1]);if(Math.abs(g(r))<1e-9*Math.max(1,B))add(r)}}}
 return out.sort((p,q)=>p-q)}
const fnKey=(o)=>o.id+'|'+o.a[0]+'|'+(o.s&&o.s.dom||'');
function fnCross(f,g,a,b){const k='x|'+fnKey(f)+'|'+fnKey(g)+'|'+a+'|'+b+'|'+FNGEN;let r=RTC.get(k);if(!r){r=rootsOf(x=>fnVal(f,x)-fnVal(g,x),a,b);if(RTC.size>200)RTC.clear();RTC.set(k,r)}return r}
// Vị trí nhãn tên hàm: điểm bên phải nhất còn nằm trong khung (chừa 6% mép), nhãn đặt phía trên
function fnLabelAt(runs,b){const mx=.06*(b.x1-b.x0),my=.06*(b.y1-b.y0);let best=null;
 for(const r of runs)for(const q of r)if(q[0]<b.x1-mx&&q[0]>b.x0+mx&&q[1]>b.y0+my&&q[1]<b.y1-my&&(!best||q[0]>best[0]))best=q;return best}
function clipHalfG(poly,a,b,c){const out=[],n=poly.length;for(let i=0;i<n;i++){const P=poly[i],Q=poly[(i+1)%n],dp=a*P[0]+b*P[1]+c,dq=a*Q[0]+b*Q[1]+c;if(dp>=0)out.push(P);if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);out.push([P[0]+t*(Q[0]-P[0]),P[1]+t*(Q[1]-P[1])])}}return out}
const rectPoly=r=>[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]];
const clipRect=(poly,r)=>clipHalfG(clipHalfG(clipHalfG(clipHalfG(poly,1,0,-r.x0),-1,0,r.x1),0,1,-r.y0),0,-1,r.y1);
function lineSegIn(a,b,c,r){const P=[];if(Math.abs(b)>1e-12)for(const x of[r.x0,r.x1]){const y=-(a*x+c)/b;if(y>=r.y0-1e-9&&y<=r.y1+1e-9)P.push([x,y])}
 if(Math.abs(a)>1e-12)for(const y of[r.y0,r.y1]){const x=-(b*y+c)/a;if(x>=r.x0-1e-9&&x<=r.x1+1e-9)P.push([x,y])}
 if(P.length<2)return null;let best=[P[0],P[1]],bd=-1;for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const d=Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]);if(d>bd){bd=d;best=[P[i],P[j]]}}return bd>1e-9?best:null}
const ptInPoly=(poly,x,y)=>{let ins=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)ins=!ins}return ins};
// Đường gạch song song để tô kiểu SGK: các đoạn thẳng cắt đa giác poly (toạ độ toán), góc ang (độ), khoảng cách d (đơn vị toán)
function hatchSegs(poly,ang,d){const t=ang*Math.PI/180,dx=Math.cos(t),dy=Math.sin(t),nx=-dy,ny=dx;let lo=1e18,hi=-1e18,L=0;
 for(const p of poly){const s=p[0]*nx+p[1]*ny;lo=Math.min(lo,s);hi=Math.max(hi,s)}
 for(const p of poly)for(const q of poly)L=Math.max(L,Math.hypot(p[0]-q[0],p[1]-q[1]));
 const out=[];for(let s=Math.ceil(lo/d)*d;s<=hi;s+=d){const cx=s*nx,cy=s*ny,a=[cx-dx*(L+1),cy-dy*(L+1)],b=[cx+dx*(L+1),cy+dy*(L+1)];out.push([a,b])}return out}
const HATCH={ne:[45],nw:[135],h:[0],v:[90],x:[45,135]};
// ===== Bất phương trình / đường cong ẩn tổng quát: h(x,y) = VT − VP =====
function iqC(o){const s=o.s||{},key=o.a[0]+'|'+o.a[2]+'|'+(s.av||'');if(o._ic&&o._ik===key&&o._ig===FNGEN)return o._ic;
 const sx=CX,sy=CY,sl=LEXVAR;CX=0;CY=0;LEXVAR=s.av||'x';let h;
 try{const L=cexpr(lex(String(o.a[0]),names())),R=cexpr(lex(String(o.a[2]),names()));h=(x,y)=>L(x,y)-R(x,y)}catch(e){h=()=>NaN}finally{CX=sx;CY=sy;LEXVAR=sl}
 o._ic=h;o._ik=key;o._ig=FNGEN;return h}
const ineqH=(o,x,y)=>{try{return iqC(o)(x,y)}catch(e){return NaN}};
function ineqErr(o){const sx=CX,sy=CY,sl=LEXVAR;CX=.37;CY=.53;LEXVAR=(o.s&&o.s.av)||'x';try{const L=cexpr(lex(String(o.a[0]),names())),R=cexpr(lex(String(o.a[2]),names()));L(.37,.53);R(.37,.53);return ''}catch(e){return e.message}finally{CX=sx;CY=sy;LEXVAR=sl}}
// Nhận dạng dạng của bất phương trình/phương trình để chọn cách vẽ chính xác nhất. Dạng nào cũng có (gen = lưới thích ứng).
function ineqShape(o){const op=o.a[1],h=(x,y)=>ineqH(o,x,y),base={op,strict:op=='<'||op=='>'},c=h(0,0),a=h(1,0)-c,b=h(0,1)-c;
 if([a,b,c].every(Number.isFinite)){const aff=[[3.7,2.3],[-1.9,4.1],[5.3,-2.2],[-4.4,-3.3]].every(([x,y])=>{const t=h(x,y);return Number.isFinite(t)&&Math.abs(t-(c+a*x+b*y))<=1e-9*(1+Math.abs(t))});
  if(aff&&(Math.abs(a)>1e-12||Math.abs(b)>1e-12))return Object.assign({k:'half',a,b,c},base)}
 const XS=[-3.1,.7,2.9,-.4,1.9,5.3,-6.2,.05],YS=[0,1.7,-2.3,4.4];
 const indep=(fn)=>{let ok=0,ind=true;for(const u of XS){const v=YS.map(w=>fn(u,w));if(v.every(Number.isFinite)){ok++;if(v.some(t=>Math.abs(t-v[0])>1e-9*(1+Math.abs(v[0]))))ind=false}else if(v.some(Number.isFinite))ind=false}return ok>=2&&ind};
 if(indep((x,y)=>h(x,y)))return Object.assign({k:'xset'},base);
 if(indep((y,x)=>h(x,y)))return Object.assign({k:'yset'},base);
 const aff1=(fn)=>{let b0=null;for(const u of XS){const h0=fn(u,0),h1=fn(u,1),h2=fn(u,-2.3);if(![h0,h1,h2].every(Number.isFinite))continue;const bb=h1-h0;if(b0===null)b0=bb;if(Math.abs(bb-b0)>1e-9*(1+Math.abs(b0))||Math.abs(h2-(h0-2.3*bb))>1e-8*(1+Math.abs(h2)))return null}return b0===null||Math.abs(b0)<1e-12?null:b0};
 const by=aff1((x,y)=>h(x,y));if(by!==null)return Object.assign({k:'curve',b:by,above:(op=='>'||op=='>=')===(by>0)},base);
 const bx=aff1((y,x)=>h(x,y));if(bx!==null)return Object.assign({k:'curveX',a:bx,right:(op=='>'||op=='>=')===(bx>0)},base);
 return Object.assign({k:'gen'},base)}
const ineqG=(o,x)=>{const h0=ineqH(o,x,0);return -h0/(ineqH(o,x,1)-h0)},ineqGX=(o,y)=>{const h0=ineqH(o,0,y);return -h0/(ineqH(o,1,y)-h0)};
// Quét một biến: tìm các khoảng thoả sol(g(t))
function scan1(g,sol,a,b,n){const xs=[],ins=[];for(let i=0;i<=n;i++){const x=a+(b-a)*i/n;xs.push(x);ins.push(sol(g(x)))}
 const ints=[],bd=[];let st=ins[0]?a:null;const refine=(l,h2,il)=>{for(let k=0;k<50;k++){const m=(l+h2)/2;if(sol(g(m))===il)l=m;else h2=m}return(l+h2)/2};
 for(let i=1;i<=n;i++)if(ins[i]!==ins[i-1]){const xb=refine(xs[i-1],xs[i],ins[i-1]);bd.push(xb);if(ins[i])st=xb;else{ints.push([st,xb]);st=null}}
 if(st!==null)ints.push([st,b]);return{ints,bd}}
// ----- Lưới thích ứng + marching squares: vẽ MỌI bất phương trình/đường cong ẩn. Ô thô 12px, chỉ mịn hoá (3px) ô có biên. -----
function march(h,r,pw,ph,ins,wantPoly,wantLine){const C=4,F=3,CS=C*F,nxc=Math.ceil(pw/CS),nyc=Math.ceil(ph/CS),NX=nxc*C,NY=nyc*C,NX1=NX+1,wx=(r.x1-r.x0)/pw*F,wy=(r.y1-r.y0)/ph*F;
 const X=i=>r.x0+i*wx,Y=j=>r.y1-j*wy,V=new Float64Array(NX1*(NY+1)),D=new Uint8Array(NX1*(NY+1)),polys=[],segs=[];
 const val=(i,j)=>{const k=j*NX1+i;if(!D[k]){let v=h(X(i),Y(j));if(!(v===v)||v===Infinity||v===-Infinity)v=NaN;V[k]=v;D[k]=1}return V[k]};
 const cross=(i1,j1,i2,j2,v1,v2)=>{let t=.5;if(v1===v1&&v2===v2&&v1!==v2)t=v1/(v1-v2);if(!(t>=0&&t<=1))t=.5;return[X(i1)+(X(i2)-X(i1))*t,Y(j1)+(Y(j2)-Y(j1))*t]};
 const fine=(i,j)=>{const va=val(i,j),vb=val(i+1,j),vc=val(i+1,j+1),vd=val(i,j+1),ia=ins(va),ib=ins(vb),ic=ins(vc),id=ins(vd);
  if(ia&&ib&&ic&&id){if(wantPoly)polys.push([[X(i),Y(j)],[X(i+1),Y(j)],[X(i+1),Y(j+1)],[X(i),Y(j+1)]]);return}
  if(!ia&&!ib&&!ic&&!id)return;
  const pa=[X(i),Y(j)],pb=[X(i+1),Y(j)],pc=[X(i+1),Y(j+1)],pd=[X(i),Y(j+1)],eAB=ia!==ib,eBC=ib!==ic,eCD=ic!==id,eDA=id!==ia;
  const mAB=eAB?cross(i,j,i+1,j,va,vb):null,mBC=eBC?cross(i+1,j,i+1,j+1,vb,vc):null,mCD=eCD?cross(i,j+1,i+1,j+1,vd,vc):null,mDA=eDA?cross(i,j,i,j+1,va,vd):null;
  const kAB=2*(j*NX1+i),kCD=2*((j+1)*NX1+i),kDA=2*(j*NX1+i)+1,kBC=2*(j*NX1+i+1)+1,nc=eAB+eBC+eCD+eDA;let conn=false;
  if(nc==4)conn=ins((va+vb+vc+vd)/4)===ia;
  if(wantLine){const S=(k1,m1,k2,m2)=>{if(m1&&m2)segs.push([k1,m1[0],m1[1],k2,m2[0],m2[1]])};
   if(nc==2){const L=[];if(eAB)L.push([kAB,mAB]);if(eBC)L.push([kBC,mBC]);if(eCD)L.push([kCD,mCD]);if(eDA)L.push([kDA,mDA]);S(L[0][0],L[0][1],L[1][0],L[1][1])}
   else if(nc==4){if(conn){S(kAB,mAB,kBC,mBC);S(kCD,mCD,kDA,mDA)}else{S(kDA,mDA,kAB,mAB);S(kBC,mBC,kCD,mCD)}}}
  if(wantPoly){if(nc==4&&!conn){if(ia){polys.push([pa,mAB,mDA]);polys.push([pc,mBC,mCD])}else{polys.push([pb,mBC,mAB]);polys.push([pd,mDA,mCD])}}
   else{const P=[];if(ia)P.push(pa);if(mAB)P.push(mAB);if(ib)P.push(pb);if(mBC)P.push(mBC);if(ic)P.push(pc);if(mCD)P.push(mCD);if(id)P.push(pd);if(mDA)P.push(mDA);if(P.length>2)polys.push(P)}}};
 for(let cj=0;cj<nyc;cj++){let run=null;
  for(let ci=0;ci<nxc;ci++){const i0=ci*C,j0=cj*C,s1=ins(val(i0,j0)),uni=s1===ins(val(i0+C,j0))&&s1===ins(val(i0+C,j0+C))&&s1===ins(val(i0,j0+C))&&s1===ins(val(i0+C/2,j0+C/2));
   if(uni){if(s1&&wantPoly){if(run&&run[2]==ci)run[2]=ci+1;else{run=[cj,ci,ci+1];}if(run[2]-run[1]==1)polys.push(run)}else run=null;continue}
   run=null;for(let a=0;a<C;a++)for(let b=0;b<C;b++)fine(i0+a,j0+b)}}
 // gộp các ô thô bên trong liền nhau thành một hình chữ nhật mỗi hàng
 const P2=[];for(const q of polys){if(q.length==3&&typeof q[0]=='number'){const[cj,c0,c1]=q;P2.push([[X(c0*C),Y(cj*C)],[X(c1*C),Y(cj*C)],[X(c1*C),Y((cj+1)*C)],[X(c0*C),Y((cj+1)*C)]])}else P2.push(q)}
 const lines=[];
 if(wantLine&&segs.length){const adj=new Map(),used=new Uint8Array(segs.length);segs.forEach((s,i)=>{for(const k of[s[0],s[3]]){let a=adj.get(k);if(!a)adj.set(k,a=[]);a.push(i)}});
  const walk=(si,sk)=>{const pts=[];let cur=si,key=sk,s=segs[cur];pts.push(s[0]===key?[s[1],s[2]]:[s[4],s[5]]);
   for(;;){used[cur]=1;s=segs[cur];const ek=s[0]===key?s[3]:s[0];pts.push(s[0]===key?[s[4],s[5]]:[s[1],s[2]]);const nb=(adj.get(ek)||[]).find(q=>!used[q]);if(nb===undefined)return pts;cur=nb;key=ek}};
  for(const[k,a]of adj)if(a.length==1&&!used[a[0]])lines.push(walk(a[0],k));
  for(let i=0;i<segs.length;i++)if(!used[i])lines.push(walk(i,segs[i][0]))}
 return{polys:P2,lines}}
// ----- Vùng của một bất phương trình/phương trình trong khung r (toạ độ toán); pw,ph = kích thước khung theo px -----
function regionOf(o,r,pw,ph,u){const v=o.v;if(!v)return{polys:[],lines:[],ints:null};const inv=o.s.inv===undefined?1:+o.s.inv;
 const key=['R',o.id,o.a.join('|'),o.s.av||'',inv,r.x0,r.x1,r.y0,r.y1,pw,ph,u||0,FNGEN].join('~');let c=FRC.get(key);if(c)return c;
 c=regionCalc(o,v,r,pw|0,ph|0,u,inv);if(FRC.size>80)FRC.clear();FRC.set(key,c);return c}
function regionCalc(o,v,r,pw,ph,u,inv){const op=v.op,eq=op=='=',pos=op=='>'||op=='>=',solv=eq||pos?(t=>t>0):(t=>t<0),fillIn=t=>inv?!solv(t):solv(t),n=Math.min(3000,Math.max(500,pw)),polys=[],lines=[],W=r.x1-r.x0,H=r.y1-r.y0;let ints=null;
 const compl=(arr,a,b)=>{const out=[];let c=a;for(const[l,h2]of arr){if(l>c)out.push([c,l]);c=Math.max(c,h2)}if(c<b)out.push([c,b]);return out};
 if(v.k=='half'){const s=(pos?1:-1)*(inv?-1:1),poly=clipHalfG(rectPoly(r),s*v.a,s*v.b,s*v.c),sg=lineSegIn(v.a,v.b,v.c,r);if(!eq&&poly.length>2)polys.push(poly);if(sg)lines.push(sg)}
 else if(v.k=='xset'||v.k=='yset'){const X=v.k=='xset',g=X?(t=>ineqH(o,t,0)):(t=>ineqH(o,0,t)),a=X?r.x0:r.y0,b=X?r.x1:r.y1;let sc;
  if(eq)sc={ints:[],bd:rootsOf(g,a,b)};else sc=scan1(g,solv,a,b,n);ints=sc.ints;
  if(!eq)for(const[p,q]of(inv?compl(sc.ints,a,b):sc.ints))polys.push(X?[[p,r.y0],[q,r.y0],[q,r.y1],[p,r.y1]]:[[r.x0,p],[r.x1,p],[r.x1,q],[r.x0,q]]);
  for(const t of sc.bd)if(t>=a&&t<=b)lines.push(X?[[t,r.y0],[t,r.y1]]:[[r.x0,t],[r.x1,t]])}
 else if(v.k=='curve'){const pcs=(u?piecesOf(x=>ineqG(o,x),r.x0,r.x1,r.y0,r.y1,n).map(P=>rdp(P,u,u,.003)):piecesOf(x=>ineqG(o,x),r.x0,r.x1,r.y0,r.y1,n)),above=inv?!v.above:v.above;
  for(const P of pcs){lines.push(P);if(eq)continue;const e=above?r.y1+H:r.y0-H,poly=clipRect(P.concat([[P[P.length-1][0],e],[P[0][0],e]]),r);if(poly.length>2)polys.push(poly)}}
 else if(v.k=='curveX'){const pcs=(u?piecesOf(y=>ineqGX(o,y),r.y0,r.y1,r.x0,r.x1,n).map(P=>rdp(P,u,u,.003)):piecesOf(y=>ineqGX(o,y),r.y0,r.y1,r.x0,r.x1,n)).map(P=>P.map(q=>[q[1],q[0]])),right=inv?!v.right:v.right;
  for(const P of pcs){lines.push(P);if(eq)continue;const e=right?r.x1+W:r.x0-W,poly=clipRect(P.concat([[e,P[P.length-1][1]],[e,P[0][1]]]),r);if(poly.length>2)polys.push(poly)}}
 else{const m=march((x,y)=>ineqH(o,x,y),r,pw,ph,eq?(t=>t>=0):fillIn,!eq,true);for(const p of m.polys)polys.push(p);for(const l of m.lines)lines.push(l)}
 return{polys,lines,ints}}
// nửa mặt phẳng bậc nhất đang hiện: kiểu mới (IneqG, v.k=='half') và kiểu cũ (Ineq); mỗi phần tử {a,b,c,s,o}: s·(a·x+b·y+c) ≥ 0 là phía nghiệm
function halfList(){const out=[];for(const o of objs){if(!o.v||o.s.sh===0||!condOk(o))continue;
  if(o.t=='IneqG'&&o.v.k=='half')out.push({a:o.v.a,b:o.v.b,c:o.v.c,s:(o.v.op=='>='||o.v.op=='>')?1:-1,o});
  else if(o.t=='Ineq')out.push({a:o.v.A,b:o.v.B,c:o.v.C,s:o.v.sg,o})}return out}
const isHalfLin=o=>!!o.v&&((o.t=='IneqG'&&o.v.k=='half')||o.t=='Ineq');
function solPoly(b){let poly=rectPoly(b);for(const h of halfList())poly=clipHalfG(poly,h.s*h.a,h.s*h.b,h.s*h.c);return poly}
function ineqVerts(){const H=halfList(),out=[];
 for(let i=0;i<H.length;i++)for(let j=i+1;j<H.length;j++){const A=H[i],B=H[j],det=A.a*B.b-A.b*B.a;if(Math.abs(det)<1e-12)continue;
  const x=(-A.c*B.b+B.c*A.b)/det,y=(-A.a*B.c+B.a*A.c)/det;
  if(H.every(q=>q.s*(q.a*x+q.b*y+q.c)>=-1e-9)&&!out.some(p=>Math.hypot(p[0]-x,p[1]-y)<1e-7))out.push([+x.toPrecision(12),+y.toPrecision(12)])}
 if(out.length>2){const cx=out.reduce((s,p)=>s+p[0],0)/out.length,cy=out.reduce((s,p)=>s+p[1],0)/out.length;out.sort((p,q)=>Math.atan2(p[1]-cy,p[0]-cx)-Math.atan2(q[1]-cy,q[0]-cx))}
 return out}

// ----- Chọn hàm số / bất phương trình bằng chuột -----
const fnN=rr=>Math.min(3000,Math.max(300,Math.round(rr.width*1.5)));
const rgOf=(o,bx)=>{const rc=cv.getBoundingClientRect();return regionOf(o,bx,rc.width,rc.height)};
function gDist(o,m,v,bx){const S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s];let d=1e9;const poly=r=>{for(let j=0;j+1<r.length;j++)d=Math.min(d,dseg(m,S(r[j]),S(r[j+1])))};
 const n=fnN(cv.getBoundingClientRect());
 if(o.t=='Fn')fnRuns(o,bx,n).forEach(poly);else if(o.t=='Curve')curveRuns(o,bx).forEach(poly);
 else if((o.t=='IneqG'||o.t=='Impl')&&o.v)rgOf(o,bx).lines.forEach(poly);
 return d}
function ineqHit(m,v,bx){const x=(m[0]-v.ox)/v.s,y=(v.oy-m[1])/v.s,n=fnN(cv.getBoundingClientRect());
 for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.t=='IneqG'&&o.v&&o.s.sh!==0&&condOk(o)&&rgOf(o,bx).polys.some(p=>ptInPoly(p,x,y)))return o}return null}

// ----- Bước chia trục x theo bội của π (G.pi); số trên trục vẽ ở render() -----
const piStep=raw=>{const P=Math.PI;return[P/12,P/6,P/4,P/3,P/2,P,2*P,5*P,10*P,20*P,50*P].find(s=>s>=raw*.85)||100*P};

// ----- Intersect(f, xAxis | yAxis | g): giao điểm của hàm số với trục hoặc với hàm khác (trong khung nhìn hiện tại) -----
function fnIntersect(A){const f=A[0],b=box(),a0=+b.x0.toFixed(6),b0=+b.x1.toFixed(6),ax=A[1]&&A[1].axis;
 if(ax=='y'){if(!Number.isFinite(fnVal(f,0)))throw new Error('Hàm số không xác định tại x = 0');return mk('FPt',[f.id,a0,b0,0,'yint'])}
 let kind,gid=null,xs;
 if(ax=='x'){kind='root';xs=fnRoots(f,a0,b0)}
 else if(A[1]&&A[1].t=='Fn'){kind='cross';gid=A[1].id;xs=fnCross(f,A[1],a0,b0)}
 else throw new Error('Intersect(f, xAxis), Intersect(f, yAxis) hoặc Intersect(f, g) với f, g là hàm số');
 if(!xs.length)throw new Error('Không có giao điểm trong khung nhìn hiện tại (hãy thu nhỏ để thấy rộng hơn)');
 if(A[2]&&A[2].num!==undefined){const k=Math.round(A[2].num)-1;if(!(k>=0&&k<xs.length))throw new Error('Chỉ có '+xs.length+' giao điểm');return mk('FPt',[f.id,a0,b0,k,kind,gid])}
 let r=null;xs.slice(0,40).forEach((_,k)=>{r=mk('FPt',[f.id,a0,b0,k,kind,gid])});return r}
// Nút "Giao với trục" trong bảng thuộc tính: thêm các giao điểm với Ox và Oy (bỏ qua điểm đã có)
function fnAxisPoints(o){const b=box(),a0=+b.x0.toFixed(6),b0=+b.x1.toFixed(6);let made=0;
 fnRoots(o,a0,b0).slice(0,40).forEach((x,k)=>{if(!objs.some(p=>p.t=='FPt'&&p.a[0]==o.id&&p.a[4]=='root'&&Math.abs(+p.a[1]-a0)<1e-9&&Math.abs(+p.a[2]-b0)<1e-9&&p.a[3]==k)){mk('FPt',[o.id,a0,b0,k,'root']);made++}});
 if(a0<=0&&b0>=0&&Number.isFinite(fnVal(o,0))&&Math.abs(fnVal(o,0))>1e-12&&!objs.some(p=>p.t=='FPt'&&p.a[0]==o.id&&p.a[4]=='yint')){mk('FPt',[o.id,a0,b0,0,'yint']);made++}
 return made}

// Sửa một ô trong bảng thuộc tính rồi bấm sang ô khác: không dựng lại cả bảng (bản cũ làm mất ô vừa bấm). Vẫn ghi lịch sử hoàn tác.
function commitKeep(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}autoAxes();render();upl()}
function fnPropsHTML(o){const dm=o.s.dom||'';
 return fld('Miền xác định','fn.dom',`<input type="text" data-k="dom" value="${esc(dm)}" placeholder="vd: x>0 hoặc -1<=x<=2" style="width:100%">`)
  +`<div class="fld"><button class="sm" data-fnact="axes" type="button">Giao với trục Ox, Oy → thêm điểm</button><div id="fnmsg" style="color:var(--mu);margin-top:4px"></div></div>`}

// ----- Mẫu tô (pattern) kiểu GeoGebra -----
const PATS=[['hatch','Gạch chéo /'],['hatch2','Gạch chéo \\'],['hlines','Gạch ngang'],['vlines','Gạch dọc'],['cross','Gạch chéo ×'],['grid','Lưới +'],['check','Bàn cờ'],['dots','Chấm'],['hex','Tổ ong'],['brick','Gạch xây'],['sym','Ký hiệu']];
const PATD={hatch:45,hatch2:135,hlines:0,vlines:90,cross:45,grid:0,check:0,dots:0,hex:0,brick:0,sym:0},SYMS=['★','+','○','×','♥','▲','◆'];
function patSvg(id,kind,color,sp,lw,ang,sym){const a=ang===undefined||ang===''?PATD[kind]:ang,rot=kind=='hatch'||kind=='hatch2'||kind=='hlines'||kind=='vlines'?90-a:kind=='cross'?90-a:a,f=v=>(+v).toFixed(2),S=sp,st=`stroke="${color}" stroke-width="${f(lw)}" fill="none"`;let w=S,h=S,body='';
 if(kind=='hatch'||kind=='hatch2'||kind=='hlines'||kind=='vlines')body=`<path d="M${f(S/2)} 0V${f(S)}" ${st}/>`;
 else if(kind=='cross'||kind=='grid')body=`<path d="M${f(S/2)} 0V${f(S)}M0 ${f(S/2)}H${f(S)}" ${st}/>`;
 else if(kind=='check'){w=h=2*S;body=`<path d="M0 0h${f(S)}v${f(S)}h${f(-S)}zM${f(S)} ${f(S)}h${f(S)}v${f(S)}h${f(-S)}z" fill="${color}"/>`}
 else if(kind=='dots')body=`<circle cx="${f(S/2)}" cy="${f(S/2)}" r="${f(Math.max(.8,lw*1.1))}" fill="${color}"/>`;
 else if(kind=='hex'){const s=S*.6,hh=1.7320508*s;w=3*s;h=hh;body=`<path d="M${f(s/2)} ${f(hh/2)}L${f(s)} 0M${f(s/2)} ${f(hh/2)}L${f(s)} ${f(hh)}M${f(s/2)} ${f(hh/2)}H0M${f(s)} 0H${f(2*s)}M${f(2*s)} 0L${f(2.5*s)} ${f(hh/2)}M${f(2.5*s)} ${f(hh/2)}L${f(2*s)} ${f(hh)}M${f(2.5*s)} ${f(hh/2)}H${f(3*s)}" ${st}/>`}
 else if(kind=='brick'){w=2*S;h=2*S;body=`<path d="M0 0H${f(w)}M0 ${f(S)}H${f(w)}M0 0V${f(S)}M${f(S)} ${f(S)}V${f(2*S)}" ${st}/>`}
 else if(kind=='sym'){body=`<text x="${f(S/2)}" y="${f(S/2)}" text-anchor="middle" dominant-baseline="central" font-size="${f(S*.8)}" fill="${color}" style="font-family:sans-serif;font-style:normal">${esc(sym||'★')}</text>`}
 return`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${f(w)}" height="${f(h)}" patternTransform="rotate(${f(rot)})">${body}</pattern>`}
// Vẽ trên màn hình / xem trước: vùng (gạch, kiểu tô, màu nhạt) + đường biên (nét đứt khi < hoặc >) + hiện trên trục x
function ineqSvg(o,bx,X,Y,f,color,w,dsh,sel,ex){const rc=cv.getBoundingClientRect(),rg=regionOf(o,bx,rc.width,rc.height),s=o.s,fm=s.fm||(o.t=='IneqG'?'hatch':'none'),lop=s.lop??1,path=P=>'M'+P.map(q=>f(X(q[0]))+' '+f(Y(q[1]))).join('L');let out='';
 if(o.t=='IneqG'&&fm!='none'&&rg.polys.length){const d=rg.polys.map(P=>path(P)+'Z').join('');
  if(fm=='solid')out+=`<g opacity="${s.fo??.25}"><path d="${d}" fill="${color}" stroke="${color}" stroke-width=".8" shape-rendering="crispEdges"/></g>`;
  else{const Z=ex&&PV?PV.Z:0,hs=+(s.hs??1.4),sp=Math.max(3,Z?hs*Z/10:hs*5.4),id='pt'+o.id+(ex?'p':''),lw=Z?Math.max(.7,.04*Z):Math.max(.8,(s.hw??1));
   out+=`<defs>${patSvg(id,fm,color,sp,lw,s.ha,s.sy)}</defs><path d="${d}" fill="url(#${id})" stroke="none" shape-rendering="crispEdges"/>`}}
 const bd=edgeLines(o,bx,rg.lines).map(path).join('');
 if(bd){if(sel)out+=`<path d="${bd}" fill="none" stroke="var(--ac)" stroke-width="${f(w+7)}" opacity=".25" stroke-linecap="round" stroke-linejoin="round"/>`;
  out+=`<path d="${bd}" fill="none" stroke="${color}" stroke-width="${f(w)}"${dsh} stroke-opacity="${lop}" stroke-linecap="round" stroke-linejoin="round"/>`}
 if(lab(o)&&rg.lines.length){const el=edgeLines(o,bx,rg.lines),L=(el.length?el:rg.lines).reduce((a,c)=>plen(c)>plen(a)?c:a,[]);if(L.length>1){const q=polyAt(L.map(p=>[X(p[0]),Y(p[1])]),s.lp??.5);if(q){let nx=-q.tg[1],ny=q.tg[0];if(ny>1e-9||(Math.abs(ny)<1e-9&&nx<0)){nx=-nx;ny=-ny}const off=s.lo??12;out+=`<text class="t" x="${f(q.p[0]+nx*off)}" y="${f(q.p[1]+ny*off)}" text-anchor="middle" dominant-baseline="middle" fill="${color}" style="font-size:${G.fs}px">${lblSvg(s.lt||o.n)}</text>`}}}
 if(o.t=='IneqG'&&s.xa&&rg.ints)for(const[a,b]of rg.ints){const y0=Y(0);out+=`<path d="M${f(X(a))} ${f(y0)}H${f(X(b))}" stroke="${color}" stroke-width="${f(w*2.6)}" stroke-opacity="${lop}" fill="none"/>`}
 return out}
function iqPatPicker(o){const s=o.s,cur=s.fm||'hatch',col=s.c||'#1d4ed8',sw=(k,t)=>`<button type="button" class="patb${cur==k?' on':''}" data-patk="${k}" title="${t}"><svg width="30" height="22" viewBox="0 0 30 22"><defs>${patSvg('ps'+k,k,col,6,1)}</defs><rect width="30" height="22" fill="url(#ps${k})"/></svg></button>`;
 return`<div class="patrow"><button type="button" class="patb${cur=='none'?' on':''}" data-patk="none" title="Không tô">∅</button><button type="button" class="patb${cur=='solid'?' on':''}" data-patk="solid" title="Tô màu nhạt"><svg width="30" height="22"><rect width="30" height="22" fill="${col}" fill-opacity=".3"/></svg></button>${PATS.map(([k,t])=>sw(k,t)).join('')}</div>`}
function ineqPropsHTML(o){const s=o.s,fm=s.fm||(o.t=='IneqG'?'hatch':'none'),isI=o.t=='IneqG',hv=o.v&&(o.v.k=='xset'||(o.v.k=='half'&&Math.abs(o.v.b)<1e-12));
 let h='';
 if(isI){h+=fld('Kiểu tô','iq.fm',iqPatPicker(o));
  h+=fld('Tô phần KHÔNG thoả','iq.inv',`<input type="checkbox" data-k="inv" ${(s.inv===undefined||+s.inv)?'checked':''} aria-label="Tô phần không thoả">`);
  if(!['none','solid'].includes(fm)){h+=fld('Độ thưa','',`<input type="range" data-k="hs" min="0.6" max="6" step="0.1" value="${s.hs??1.4}" aria-label="Độ thưa"><span class="val">${(+(s.hs??1.4)).toFixed(1)}</span>`);
   if(['hatch','hatch2','hlines','vlines','cross','grid','check'].includes(fm))h+=fld('Góc gạch (°)','',`<input type="range" data-k="ha" min="0" max="180" step="5" value="${s.ha??PATD[fm]}" aria-label="Góc gạch"><span class="val">${s.ha??PATD[fm]}</span>`);
   h+=fld('Độ dày gạch','',`<input type="range" data-k="hw" min="0.5" max="4" step="0.1" value="${s.hw??1}" aria-label="Độ dày gạch"><span class="val">${(+(s.hw??1)).toFixed(1)}</span>`);
   if(fm=='sym')h+=fld('Ký hiệu','',`<select data-k="sy" aria-label="Ký hiệu">${SYMS.map(c=>`<option${(s.sy||'★')==c?' selected':''}>${c}</option>`).join('')}</select>`)}
  if(fm=='solid')h+=fld('Độ đậm tô','',`<input type="range" data-k="fo" min="0.05" max="0.9" step="0.05" value="${s.fo??.25}" aria-label="Độ đậm"><span class="val">${(+(s.fo??.25)).toFixed(2)}</span>`);
  if(hv)h+=fld('Hiện trên trục x','iq.xa',`<input type="checkbox" data-k="xa" ${s.xa?'checked':''} aria-label="Hiện trên trục x">`)}
 if(lab(o)){h+=fld('Vị trí nhãn','',`<input type="range" data-k="lp" min="0" max="1" step="0.02" value="${s.lp??.5}" aria-label="Vị trí nhãn dọc đường"><span class="val">${(+(s.lp??.5)).toFixed(2)}</span>`);h+=fld('Cách nét (px)','',`<input type="range" data-k="lo" min="-40" max="40" step="1" value="${s.lo??12}" aria-label="Khoảng cách nhãn tới nét"><span class="val">${s.lo??12}</span>`)}
 h+=fld('Độ mờ nét','',`<input type="range" data-k="lop" min="0.1" max="1" step="0.05" value="${s.lop??1}" aria-label="Độ mờ nét"><span class="val">${(+(s.lop??1)).toFixed(2)}</span>`);
 if(isI&&o.v&&o.v.k=='half')h+=`<div class="fld"><button class="sm" data-ineqact="verts" type="button">Thêm các đỉnh của miền nghiệm</button><div id="iqmsg" style="color:var(--mu);margin-top:4px"></div></div>`;
 return h}
// TikZ: vùng gạch là các đoạn song song cắt theo đa giác (\clip); các kiểu tô khác tạm dùng gạch chéo khi xuất
function ineqTikz(o,b,u,op,RG,A,P,F,st,C,BS,NL){const s=o.s,fm=s.fm||(o.t=='IneqG'?'hatch':'none'),cc=C(o),rg=regionOf(o,b,Math.round((b.x1-b.x0)*u*37.8),Math.round((b.y1-b.y0)*u*37.8),u);
 if(o.t=='IneqG'){const fp=rg.polys.filter(q=>q.length>=3);if(fp.length&&fm!='none'){let path,eo='',bp=fp.flat();
  const tl=.02*(b.x1-b.x0),cl=rg.lines.filter(L=>L.length>3&&Math.hypot(L[0][0]-L[L.length-1][0],L[0][1]-L[L.length-1][1])<tl);
  if(fp.length>30&&cl.length&&cl.length==rg.lines.length){const out=fp.some(q=>ptInPoly(q,b.x0+1e-6,b.y0+1e-6)),lp=cl.map(L=>rdp(L,u,u,.003)),rc=[[b.x0,b.y0],[b.x1,b.y0],[b.x1,b.y1],[b.x0,b.y1]],ps=out?[rc,...lp]:lp;
   path=ps.map(q=>q.map(P).join(' -- ')+' -- cycle').join(NL+'    ');eo='even odd rule';bp=ps.flat()}
  else path=fp.map(q=>q.map(P).join(' -- ')+' -- cycle').join(NL+'    ');
  if(fm=='solid')RG.push(`${BS}fill[${eo?eo+', ':''}color=${cc}, fill opacity=${s.fo??.25}] ${path};`);
  else{let x0=1e18,x1=-1e18,y0=1e18,y1=-1e18;bp.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});
   const bb=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],sp=(+(s.hs??1.4))/10/u,segs=[],ang=s.ha??PATD[fm]??45,angs=fm=='cross'||fm=='grid'?[ang,ang+90]:[ang];
   angs.forEach(a=>hatchSegs(bb,a,sp).forEach(sg=>segs.push(`${P(sg[0])} -- ${P(sg[1])}`)));
   const rows=[];for(let i=0;i<segs.length;i+=3)rows.push(segs.slice(i,i+3).join(' '));
   RG.push(`${BS}begin{scope}`,`  ${BS}clip${eo?'['+eo+']':''} ${path};`,`  ${BS}draw[color=${cc}, line width=${F((s.hw??1)*.4)}pt]`+NL+'    '+rows.join(NL+'    ')+';',`${BS}end{scope}`)}}}
 const stl=st(o)+((o.s.d===undefined&&o.v&&o.v.strict)?', dash pattern=on 4pt off 3pt':'');
 const els=edgeLines(o,b,rg.lines);for(const pc of els)for(const run of clipRuns(pc,b)){const q=rdp(run,u,u,.003),rows=[];for(let i=0;i<q.length;i+=8)rows.push(q.slice(i,i+8).map(P).join(' '));A.push(`${BS}draw[${stl}] plot coordinates {${rows.join(NL+'      ')}};`)}
 if(lab(o)){const el=els.length?els:rg.lines,L=el.reduce((a,c)=>plen(c)>plen(a)?c:a,[]);if(L.length>1){const q=polyAt(L,s.lp??.5);if(q){let nx=-q.tg[1],ny=q.tg[0];if(ny<-1e-9||(Math.abs(ny)<1e-9&&nx<0)){nx=-nx;ny=-ny}const off=(s.lo??12)*.75/28.4527/u;A.push(`${BS}node[font=${BS}small, text=${cc}, inner sep=1pt] at ${P([q.p[0]+nx*off,q.p[1]+ny*off])} {${lblMath(s.lt||o.n)}};`)}}}}

// Hàm số → toạ độ đã cắt đúng mép khung, rút gọn (≈10× ít điểm hơn) nhưng sai lệch < 0,003 cm; không nối xuyên tiệm cận
function fnTikz(o,b,u,A,P,st,BS,NL,tolCm){const n=Math.round(Math.min(6000,Math.max(1500,(b.x1-b.x0)*u*90))),runs=fnRuns(o,b,n);
 for(const r of runs)for(const seg of clipRuns(r,b)){const q=rdp(seg,u,u,tolCm||.003),rows=[];for(let i=0;i<q.length;i+=8)rows.push(q.slice(i,i+8).map(P).join(' '));
  A.push(`${BS}draw[${st(o)}] plot coordinates {${rows.join(NL+'      ')}};`)}
 return fnLabelAt(runs,b)}

// Đổi tên hàm theo cách viết của GeoGebra: tg→tan, cotg→cot, log(x) (log10 của ta) → lg(x)
const ggExpr=e=>String(e).replace(/\b(cotg|ctg)\b/g,'cot').replace(/\btg\b/g,'tan').replace(/\blog\(([^(),]*)\)/g,'lg($1)').replace(/\bcosec\b/g,'csc');

function curveFns(o){if(!o._px||o._px.a[0]!==o.a[0]||o._px.s.av!==o.a[2])o._px={a:[o.a[0]],s:{av:o.a[2]}};if(!o._py||o._py.a[0]!==o.a[1]||o._py.s.av!==o.a[2])o._py={a:[o.a[1]],s:{av:o.a[2]}};return[o._px,o._py]}
function curveRange(o){const e=s=>{try{const r=evalExpr(String(s));return r&&!r.err&&r.val!==undefined?r.val:NaN}catch(_){return NaN}};return[e(o.a[3]),e(o.a[4])]}
function curveRuns(o,bx,n){const[fx,fy]=curveFns(o),[t0,t1]=curveRange(o);if(!(Number.isFinite(t0)&&Number.isFinite(t1)&&t1>t0))return[];n=n||1600;const W=bx.x1-bx.x0,H=bx.y1-bx.y0,runs=[];let cur=[],px=NaN,py=NaN;
 for(let i=0;i<=n;i++){const t=t0+(t1-t0)*i/n,x=fnVal(fx,t),y=fnVal(fy,t),ok=Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<1e6&&Math.abs(y)<1e6;
  if(ok&&!(cur.length&&(Math.abs(x-px)>W*.6||Math.abs(y-py)>H*.6))){cur.push([x,y])}else{if(cur.length>1)runs.push(cur);cur=ok?[[x,y]]:[]}px=x;py=y}
 if(cur.length>1)runs.push(cur);return runs}
function curveTikz(o,b,u,A,P,st,BS,NL){for(const r of curveRuns(o,b,Math.min(6000,Math.max(1600,Math.round((b.x1-b.x0)*u*90)))))for(const seg of clipRuns(r,b)){const q=rdp(seg,u,u,.003),rows=[];for(let i=0;i<q.length;i+=8)rows.push(q.slice(i,i+8).map(P).join(' '));A.push(`${BS}draw[${st(o)}] plot coordinates {${rows.join(NL+'      ')}};`)}}
function curveInput(s0){const m=/^\s*(?:([A-Za-z][A-Za-z0-9]*)\s*=\s*)?Curve\s*\(([\s\S]*)\)\s*$/i.exec(s0);if(!m)return null;
 const parts=[];let d=0,cur='';for(const c of m[2]){if(c=='('||c=='[')d++;else if(c==')'||c==']')d--;if(c==','&&d==0){parts.push(cur.trim());cur=''}else cur+=c}parts.push(cur.trim());
 if(parts.length!=5||!/^[A-Za-z]$/.test(parts[2]))throw new Error('Curve(x(t), y(t), t, a, b) cần 5 đối số, ví dụ Curve(cos(t), sin(t), t, 0, 2pi)');
 const v=parts[2],rg=curveRange({a:[0,0,v,parts[3],parts[4]]});if(!rg.every(Number.isFinite))throw new Error('Hai cận a, b phải là số');
 const e=autoSliders(()=>fnErr({a:[parts[0]],s:{av:v}})||fnErr({a:[parts[1]],s:{av:v}}));if(e)throw new Error(e);
 const o=mk('Curve',parts);if(m[1]&&idnF(m[1]))o.n=m[1];graphDefaults();return o}

const fcSimp=(g,a,b,fa,fm,fb,w,tol,dp)=>{const m=(a+b)/2,l=(a+m)/2,r=(m+b)/2,fl=g(l),fr=g(r),sl=(fa+4*fl+fm)*(m-a)/6,sr=(fm+4*fr+fb)*(b-m)/6;return dp<=0||Math.abs(sl+sr-w)<15*tol?sl+sr+(sl+sr-w)/15:fcSimp(g,a,m,fa,fl,fm,sl,tol/2,dp-1)+fcSimp(g,m,b,fm,fr,fb,sr,tol/2,dp-1)};
const fcNf=x=>String(+Number(x).toPrecision(10));
function integFn(h,a,b){const sg=a<=b?1:-1,lo=Math.min(a,b),hi=Math.max(a,b),fa=h(lo),fb=h(hi),fm=h((lo+hi)/2);if(![fa,fb,fm].every(Number.isFinite))return NaN;let bad=0;const gg=x=>{const y=h(x);if(!Number.isFinite(y))bad=1;return y};
 const r=fcSimp(gg,lo,hi,fa,fm,fb,(fa+4*fm+fb)*(hi-lo)/6,1e-9,16);return bad?NaN:sg*r}
function integOf(f,a,b){return integFn(x=>fnVal(f,x),a,b)}
function limAt(f,a,mode){const fin=Number.isFinite,inf=a=='inf'||a=='-inf',pos=a=='inf';
 const side=sg=>{const xs=inf?[1e4,1e6,1e8].map(k=>(pos?1:-1)*k):[1e-3,1e-5,1e-7].map(d=>(+a)+sg*d*(1+Math.abs(+a))),ys=xs.map(x=>fnVal(f,x));if(!ys.every(fin))return null;const[y1,y2,y3]=ys,d12=Math.abs(y2-y1),d23=Math.abs(y3-y2);
  if(d23<=1e-12*(1+Math.abs(y3)))return y3;
  if(d23*2.9<=d12&&d23<=.05*(1+Math.abs(y3))){const p=Math.min(4,Math.max(.23,Math.log10(d12/d23)/2));return y3+(y3-y2)/(Math.pow(100,p)-1)}
  if(Math.abs(y1)>10&&Math.abs(y2)>2*Math.abs(y1)&&Math.abs(y3)>2*Math.abs(y2)&&y1*y3>0)return y3>0?Infinity:-Infinity;return NaN};
 let L=mode=='+'?undefined:side(-1),R=inf?L:mode=='-'?undefined:side(1);if(L===undefined)L=R;if(R===undefined)R=L;if(L===null&&R===null)return 'không xác định';if(L===null)L=R;if(R===null)R=L;
 if(Number.isNaN(L)||Number.isNaN(R))return 'không tồn tại';
 if(L===R||(fin(L)&&fin(R)&&Math.abs(L-R)<1e-5*(1+Math.abs(L)))){const v=fin(L)&&Math.abs(L-Math.round(L))<1e-6?Math.round(L):L;return v===Infinity?'∞':v===-Infinity?'−∞':fcNf(v)}return 'không tồn tại'}
const FCS={lo:'LowerSum',up:'UpperSum',le:'LeftSum',ri:'RightSum',tr:'TrapezoidalSum'};
function fcDefn(o,nn){const a=o.a,k=a[1];if(k=='int')return`Integral(${nn(a[0])}, ${a[2]}, ${a[3]})`;if(k=='ib')return`IntegralBetween(${nn(a[0])}, ${nn(a[4])}, ${a[2]}, ${a[3]})`;if(k=='sum')return`${FCS[a[5]]}(${nn(a[0])}, ${a[2]}, ${a[3]}, ${a[4]})`;return`${a[3]=='+'?'LimitAbove':a[3]=='-'?'LimitBelow':'Limit'}(${nn(a[0])}, ${a[2]})`}
function fcalcVal(o,f){const A=o.a,k=A[1],fv=x=>fnVal(f,x),curve=(h,lo,hi)=>{const pts=[];for(let i=0;i<=240;i++){const x=lo+(hi-lo)*i/240,y=h(x);if(Number.isFinite(y))pts.push([x,y])}return pts};
 if(k=='int'||k=='ib'){const a=+A[2],b=+A[3],g=k=='ib'?byId(A[4]):null;if(k=='ib'&&!(g&&g.t=='Fn'))return null;const h=k=='ib'?x=>fv(x)-fnVal(g,x):fv,val=integFn(h,a,b);if(!Number.isFinite(val))return{txt:'= không xác định'};
  const lo=Math.min(a,b),hi=Math.max(a,b),up=curve(fv,lo,hi),poly=k=='ib'?up.concat(curve(x=>fnVal(g,x),lo,hi).reverse()):[[lo,0],...up,[hi,0]];return{val,txt:'= '+fcNf(Math.abs(val)<1e-12?0:val),polys:[poly]}}
 if(k=='sum'){const a=+A[2],b=+A[3],n=Math.max(1,Math.min(500,Math.round(+A[4]))),hh=(b-a)/n,kd=A[5],polys=[];let tot=0;
  for(let i=0;i<n;i++){const x0=a+i*hh,x1=x0+hh,y0=fv(x0),y1=fv(x1);if(!Number.isFinite(y0+y1))return{txt:'= không xác định'};
   if(kd=='tr'){tot+=(y0+y1)/2*hh;polys.push([[x0,0],[x0,y0],[x1,y1],[x1,0]])}
   else{let yy=kd=='le'?y0:kd=='ri'?y1:null;if(yy===null){let mn=Infinity,mx=-Infinity;for(let j=0;j<=24;j++){const y=fv(x0+hh*j/24);if(Number.isFinite(y)){mn=Math.min(mn,y);mx=Math.max(mx,y)}}yy=kd=='lo'?mn:mx}tot+=yy*hh;polys.push([[x0,0],[x0,yy],[x1,yy],[x1,0]])}}
  return{val:tot,txt:'= '+fcNf(Math.abs(tot)<1e-12?0:tot),polys}}
 return{txt:'= '+limAt(f,A[2],A[3])}}
// Tiệm cận đứng trong [a,b]: ô lưới nhỏ mà hàm "thoát đi" → tinh chỉnh → kiểm tra |f| tăng không giới hạn khi tiến lại gần
function asymV(f,a,b){const N=1600,h=(b-a)/N,fin=Number.isFinite,ff=x=>fnVal(f,x),g=x=>{const y=ff(x);return fin(y)?Math.abs(y):-1},big=y=>fin(y)&&Math.abs(y)>25,C=[];
 for(let i=0;i<N;i++){let lo=a+i*h,hi=lo+h;const y0=ff(lo),y1=ff(hi);
  if(!((fin(y0)!=fin(y1))||(fin(y0)&&y0*y1<0&&(big(y0)||big(y1)))||(big(y0)&&big(y1))))continue;
  if(fin(y0)&&fin(y1)&&y0*y1<0){for(let k=0;k<70;k++){const m=(lo+hi)/2,fm=ff(m);if(!fin(fm))break;if(fm*y0>0)lo=m;else hi=m}}
  else if(fin(y0)!=fin(y1)){const f0=fin(y0);for(let k=0;k<70;k++){const m=(lo+hi)/2;if(fin(ff(m))==f0)lo=m;else hi=m}}
  else{for(let k=0;k<90;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(g(m1)<g(m2))lo=m1;else hi=m2}}
  const xc=(lo+hi)/2,grow=sg=>{const q=[1e-3,1e-5,1e-7].map(d=>g(xc+sg*d));return q.every(v=>v>=0)&&q[1]>q[0]&&q[2]>q[1]&&q[2]>8&&q[2]>2*q[0]};
  if(grow(1)||grow(-1))C.push([xc,Math.max(g(xc-1e-7),g(xc+1e-7))])}
 const res=[];let grp=[];const flush=()=>{if(grp.length){const bt=grp.reduce((p,q)=>q[1]>p[1]?q:p);res.push(Math.abs(bt[0])<1e-9?0:+bt[0].toFixed(8));grp=[]}};
 for(const c of C){if(grp.length&&c[0]-grp[grp.length-1][0]>3*h)flush();grp.push(c)}flush();return res}
// Tiệm cận ngang / xiên: y=mx+b khi x→±∞
function asymH(f){const out=[],fin=Number.isFinite;for(const sg of[1,-1]){const X=[1e5,1e6,1e7].map(k=>sg*k),Y=X.map(x=>fnVal(f,x));if(!Y.every(fin))continue;
  const m01=(Y[1]-Y[0])/(X[1]-X[0]),m12=(Y[2]-Y[1])/(X[2]-X[1]);if(!(Math.abs(m01-m12)<1e-4*(1+Math.abs(m12))))continue;
  const m=Math.abs(m12-Math.round(m12))<1e-5?Math.round(m12):+m12.toFixed(8),B=X.map((x,i)=>Y[i]-m*x);
  if(!(Math.abs(B[2]-B[1])<1e-3*(1+Math.abs(B[2]))))continue;const b0=B[2],b=Math.abs(b0-Math.round(b0))<1e-4?Math.round(b0):+b0.toFixed(6);
  if(!out.some(z=>Math.abs(z[0]-m)<1e-7&&Math.abs(z[1]-b)<1e-6))out.push([m,b])}return out}
function calcInput(s0){const m=/^\s*(?:([A-Za-z][A-Za-z0-9]*)\s*=\s*)?(IntegralBetween|Integral|LimitAbove|LimitBelow|Limit|Asymptote|TaylorPolynomial|LowerSum|UpperSum|LeftSum|RightSum|TrapezoidalSum)\s*\(([\s\S]*)\)\s*$/i.exec(s0);if(!m)return null;
 const cm=({integral:'Integral',integralbetween:'IntegralBetween',limit:'Limit',limitabove:'LimitAbove',limitbelow:'LimitBelow',asymptote:'Asymptote',taylorpolynomial:'TaylorPolynomial',lowersum:'LowerSum',uppersum:'UpperSum',leftsum:'LeftSum',rightsum:'RightSum',trapezoidalsum:'TrapezoidalSum'})[m[2].toLowerCase()],parts=[];let d=0,cur='';for(const c of m[3]){if(c=='(')d++;else if(c==')')d--;if(c==','&&d==0){parts.push(cur.trim());cur=''}else cur+=c}parts.push(cur.trim());
 const f=names()[parts[0]];if(!f||f.t!='Fn')throw new Error(cm+'(f, …): đối số đầu phải là tên một hàm số, ví dụ f');
 const num=s=>{if(/^\+?\s*(inf|infinity|∞)$/i.test(s))return'inf';if(/^-\s*(inf|infinity|∞)$/i.test(s))return'-inf';const r=evalExpr(s);if(!r||r.err||!Number.isFinite(r.val))throw new Error('“'+s+'” không phải là số');return r.val};let o;
 if(cm=='Integral'){if(parts.length!=3)throw new Error('Integral(f, a, b)');const a=num(parts[1]),b=num(parts[2]);if(typeof a=='string'||typeof b=='string')throw new Error('Cận tích phân phải là số hữu hạn');o=mk('FCalc',[f.id,'int',a,b])}
 else if(cm=='IntegralBetween'){if(parts.length!=4)throw new Error('IntegralBetween(f, g, a, b)');const g=names()[parts[1]];if(!g||g.t!='Fn')throw new Error('Đối số 2 phải là hàm số');const a=num(parts[2]),b=num(parts[3]);if(typeof a=='string'||typeof b=='string')throw new Error('Cận phải là số hữu hạn');o=mk('FCalc',[f.id,'ib',a,b,g.id])}
 else if(/Sum$/.test(cm)){if(parts.length!=4)throw new Error(cm+'(f, a, b, n)');const a=num(parts[1]),b=num(parts[2]),n=num(parts[3]);if([a,b,n].some(x=>typeof x=='string')||!(n>=1&&n<=500))throw new Error(cm+'(f, a, b, n) với 1 ≤ n ≤ 500');o=mk('FCalc',[f.id,'sum',a,b,Math.round(n),({LowerSum:'lo',UpperSum:'up',LeftSum:'le',RightSum:'ri',TrapezoidalSum:'tr'})[cm]])}
 else if(cm=='TaylorPolynomial'){if(parts.length!=3)throw new Error('TaylorPolynomial(f, a, n)');const a0=num(parts[1]),n=Math.round(num(parts[2]));if(typeof a0=='string'||!(n>=1&&n<=8))throw new Error('TaylorPolynomial(f, a, n) với a là số, 1 ≤ n ≤ 8');
  const sa=Math.abs(a0)<1e-4&&a0!==0?a0.toFixed(10):String(+a0.toFixed(10)),xs=a0<0?'(x+'+sa.slice(1)+')':'(x-'+sa+')';let ex=f.n+'('+sa+')',fa=1;for(let k=1;k<=n;k++){fa*=k;ex+='+'+f.n+"'".repeat(k)+'('+sa+')/'+fa+'*'+xs+'^'+k}o=mk('Fn',[ex])}
 else if(cm=='LimitAbove'||cm=='LimitBelow'){if(parts.length!=2)throw new Error(cm+'(f, a)');const a=num(parts[1]);if(typeof a=='string')throw new Error('a phải là số hữu hạn');o=mk('FCalc',[f.id,'lim',a,cm=='LimitAbove'?'+':'-'])}
 else if(cm=='Limit'){if(parts.length!=2)throw new Error('Limit(f, a)  (a có thể là inf hoặc -inf)');o=mk('FCalc',[f.id,'lim',num(parts[1])])}
 else{if(parts.length!=1)throw new Error('Asymptote(f)');const bx=box(),V=asymV(f,bx.x0,bx.x1),H=asymH(f);if(!V.length&&!H.length)throw new Error('Không thấy tiệm cận trong khung nhìn hiện tại');
  for(const x of V)o=mk('ALine',[f.id,x,0,0,1]);for(const[mm,bb]of H)o=mk('ALine',[f.id,0,bb,1,mm])}
 if(m[1]&&idnF(m[1])&&cm!='Asymptote'&&cm!='TaylorPolynomial')o.n=m[1];graphDefaults();return o}
function inflX(f,a,b){return rootsOf(x=>fnDer(f,x,2),a,b).filter(x=>{const y=fnVal(f,x),d=1e-4*(1+Math.abs(x));return Number.isFinite(y)&&Math.abs(y)<1e9&&fnDer(f,x-d,2)*fnDer(f,x+d,2)<0})}
function curveNear(o,w){const[fx,fy]=curveFns(o),[t0,t1]=curveRange(o),N=800,d=t=>(fnVal(fx,t)-w[0])**2+(fnVal(fy,t)-w[1])**2;let bt=t0,bd=Infinity;for(let i=0;i<=N;i++){const t=t0+(t1-t0)*i/N,e=d(t);if(e<bd){bd=e;bt=t}}
 let lo=Math.max(t0,bt-(t1-t0)/N),hi=Math.min(t1,bt+(t1-t0)/N);for(let k=0;k<40;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(d(m1)<d(m2))hi=m2;else lo=m1}return +((lo+hi)/2).toFixed(9)}
function fnDerHi(o,x,n){for(const r0 of[.25,.1,.04]){const r=r0*(1+Math.abs(x)),M=16,U=[],Y=[];let ok=true;for(let j=0;j<M;j++){const u=Math.cos(Math.PI*(2*j+1)/(2*M)),y=fnVal(o,x+r*u);if(!Number.isFinite(y)){ok=false;break}U.push(u);Y.push(y)}if(!ok)continue;
 const A=U.map((u,i)=>{const row=[];let p=1;for(let k=0;k<M;k++){row.push(p);p*=u}row.push(Y[i]);return row});
 for(let c=0;c<M;c++){let m=c;for(let i=c+1;i<M;i++)if(Math.abs(A[i][c])>Math.abs(A[m][c]))m=i;[A[c],A[m]]=[A[m],A[c]];for(let i=c+1;i<M;i++){const q=A[i][c]/A[c][c];for(let k=c;k<=M;k++)A[i][k]-=q*A[c][k]}}
 const b=new Array(M).fill(0);for(let i=M-1;i>=0;i--){let t=A[i][M];for(let k=i+1;k<M;k++)t-=A[i][k]*b[k];b[i]=t/A[i][i]}
 let fc=1;for(let k=2;k<=n;k++)fc*=k;return b[n]*fc/Math.pow(r,n)}return NaN}
// Điểm trên đường cong ẩn: chiếu điểm lên đường h(x,y)=0 bằng Newton
function implProject(o,x,y){if(!Number.isFinite(x+y))return null;for(let it=0;it<50;it++){const g=ineqH(o,x,y);if(!Number.isFinite(g))return null;const e=1e-6*(1+Math.abs(x)+Math.abs(y)),gx=(ineqH(o,x+e,y)-ineqH(o,x-e,y))/(2*e),gy=(ineqH(o,x,y+e)-ineqH(o,x,y-e))/(2*e),n2=gx*gx+gy*gy;if(!(n2>1e-30))return null;x-=g*gx/n2;y-=g*gy/n2;if(Math.abs(g)<1e-13)break}return Number.isFinite(x+y)?[x,y]:null}

function plen(L){let s=0;for(let i=0;i+1<L.length;i++)s+=Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1]);return s}
function polyAt(L,t){const tot=plen(L);let d=tot*Math.max(0,Math.min(1,t));for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1],s=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=s||i+2>=L.length){const k=s?Math.min(1,d/s):0;return{p:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],tg:[(b[0]-a[0])/(s||1),(b[1]-a[1])/(s||1)]}}d-=s}return null}
// cắt đoạn PQ theo đa giác lồi (Cyrus–Beck)
function clipSegPoly(P,Q,poly){let t0=0,t1=1,ar=0;const d=[Q[0]-P[0],Q[1]-P[1]];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];ar+=a[0]*b[1]-b[0]*a[1]}const sg=ar>=0?1:-1;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],nx=-(b[1]-a[1])*sg,ny=(b[0]-a[0])*sg,num=nx*(P[0]-a[0])+ny*(P[1]-a[1]),den=nx*d[0]+ny*d[1];
  if(Math.abs(den)<1e-12){if(num<-1e-9)return null;continue}const t=-num/den;if(den>0){if(t>t0)t0=t}else{if(t<t1)t1=t}if(t0>t1+1e-12)return null}
 return[[P[0]+d[0]*t0,P[1]+d[1]*t0],[P[0]+d[0]*t1,P[1]+d[1]*t1]]}
// chế độ "chỉ vẽ cạnh miền nghiệm": mỗi đường biên bậc nhất chỉ còn đoạn nằm trên miền nghiệm của hệ
function edgeLines(o,bx,lines){if(!(G.sol&&G.sold&&o.t==='IneqG'&&o.v&&o.v.k==='half'))return lines;const sp=solPoly(bx);if(sp.length<3)return[];const out=[];for(const L of lines){if(L.length<2)continue;const c=clipSegPoly(L[0],L[L.length-1],sp);if(c&&plen(c)>1e-9)out.push(c)}return out}
// cùng chế độ đó cho bất phương trình kiểu cũ: thu đoạn biên [c0,c1] (tham số theo p+t·d) về phần nằm trên miền nghiệm
function edgeParam(o,c,bx){if(!c||!(G.sol&&G.sold&&o.t=='Ineq'))return c;const sp=solPoly(bx);if(sp.length<3)return null;const p=o.v.p,d=o.v.d,e=clipSegPoly(add(p,mul(d,c[0])),add(p,mul(d,c[1])),sp);
 if(!e||plen(e)<=1e-9)return null;const dd=d[0]*d[0]+d[1]*d[1];return[((e[0][0]-p[0])*d[0]+(e[0][1]-p[1])*d[1])/dd,((e[1][0]-p[0])*d[0]+(e[1][1]-p[1])*d[1])/dd]}
// nhãn: "(d_1)", "T = 640" → toán TikZ; chữ có dấu tiếng Việt giữ nguyên là chữ thường
function lblMath(t){t=String(t);if(t.includes('$'))return t;return/[^\x00-\x7F]/.test(t)?t.replace(/([%&#_{}^~\\])/g,'\\$1'):'$'+t+'$'}
function lblSvg(t){t=String(t);const re=/([_^])(\{[^}]*\}|[^\s{}])/g,parts=[];let last=0,m;while((m=re.exec(t))){parts.push({s:t.slice(last,m.index),k:0});parts.push({s:m[2].replace(/^\{|\}$/g,''),k:m[1]=='_'?1:2});last=re.lastIndex}parts.push({s:t.slice(last),k:0});
 let out='',cur=0;for(const p of parts){if(!p.s&&!p.k)continue;const want=p.k==1?3:p.k==2?-4:0,dy=want-cur;cur=want;out+=`<tspan${dy?` dy="${dy}"`:''}${p.k?' font-size="75%"':''}>${esc(p.s)}</tspan>`}if(cur)out+=`<tspan dy="${-cur}"></tspan>`;return out}
function solTikz(){const c=G.solc;if(!c)return'green!50!black';const n=parseInt(c.slice(1),16);return`{rgb,255:red,${n>>16&255};green,${n>>8&255};blue,${n&255}}`}
// đỉnh của miền nghiệm, theo chiều ngược kim đồng hồ, bắt đầu từ đỉnh gần gốc toạ độ nhất
function ivertList(){const vs=ineqVerts();if(!vs.length)return vs;let k=0,bd=Infinity;vs.forEach((p,i)=>{const d=Math.hypot(p[0],p[1]);if(d<bd-1e-9){bd=d;k=i}});return vs.slice(k).concat(vs.slice(0,k))}
function addSolVerts(){const vs=ivertList();objs=objs.filter(o=>!(o.t==='IVert'&&o.a[0]>=vs.length));let n=0;const used=new Set(objs.map(o=>o.n)),pool='ABCDEFGHIJKLMNPQRSTUVWXYZ';
 for(let k=0;k<vs.length;k++){if(objs.some(o=>o.t==='IVert'&&o.a[0]===k))continue;const orig=Math.abs(vs[k][0])<1e-9&&Math.abs(vs[k][1])<1e-9;let nm=null;
  if(orig&&G.vo!==0&&!used.has('O'))nm='O';else for(const c of pool)if(!used.has(c)){nm=c;break}
  const o=mk('IVert',[k]);if(nm){o.n=nm;used.add(nm)}n++}return n}
function syncSet(){try{$('#set').innerHTML=setHTML()}catch(_){}}
const GKEYS=['sol','solc','solo','sole','sold','vo','ptdep','autoO'];
function gSnapG(){const g={};for(const k of GKEYS)if(G[k]!==undefined)g[k]=G[k];return g}
function gLoadG(g){for(const k of GKEYS){if(g[k]!==undefined&&g[k]!==null)G[k]=g[k];else delete G[k]}syncSet()}
function envGen(){FNGEN++}// bản chính chưa có bộ nhớ đệm theo môi trường của v9: mỗi lần tính lại là một thế hệ mới
function lpPreset(){for(const o of objs){if(o.t==='IneqG')o.s.fm='none';else if(o.t==='Ineq')o.s.fo=0}G.sol=1;G.solc='#808080';G.solo=.2;G.sole=0;G.sold=1;recompute();commit();syncSet()}
function lpInput(s0){if(!/^\s*(?:Vertices|Vertex|Đỉnh|Dinh)\s*\(\s*\)\s*$/i.test(s0))return null;if(!ivertList().length)throw new Error('Chưa có miền nghiệm bị chặn: hãy nhập các bất phương trình bậc nhất, ví dụ x+y<=9');addSolVerts();const iv=objs.filter(o=>o.t==='IVert');return iv[iv.length-1]}
// hình dạng điểm (s.psh): tròn | vuông | thoi | dấu × | dấu +; chấm/viền/màu do ptStyle của bản chính quyết định
function ptSvg(sh,x,y,R,fill,stroke,sw,lc){x=+x;y=+y;const f=n=>n.toFixed(2),a=`fill="${fill}" stroke="${stroke}" stroke-width="${sw}"`;
 if(sh==='square')return`<rect x="${f(x-R)}" y="${f(y-R)}" width="${f(2*R)}" height="${f(2*R)}" ${a}/>`;
 if(sh==='diamond'){const r=R*1.3;return`<path d="M${f(x-r)} ${f(y)}L${f(x)} ${f(y-r)}L${f(x+r)} ${f(y)}L${f(x)} ${f(y+r)}Z" ${a}/>`}
 if(sh==='cross'||sh==='plus'){const r=R*1.3,d=sh==='cross'?`M${f(x-r)} ${f(y-r)}L${f(x+r)} ${f(y+r)}M${f(x-r)} ${f(y+r)}L${f(x+r)} ${f(y-r)}`:`M${f(x-r)} ${f(y)}H${f(x+r)}M${f(x)} ${f(y-r)}V${f(y+r)}`;return`<path d="${d}" fill="none" stroke="${lc||stroke}" stroke-width="${Math.max(1.8,+sw||0)}" stroke-linecap="round"/>`}
 return`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" ${a}/>`}
function ptTikz(o,r){const sh=o.s.psh||'circle',n=o.n,R=+r,q=x=>(+x.toFixed(4))+'pt';
 if(sh==='square')return` ++(-${q(R)},-${q(R)}) rectangle ++(${q(2*R)},${q(2*R)}) (${n})`;
 if(sh==='diamond'){const d=R*1.3;return` ++(-${q(d)},0pt) -- ++(${q(d)},${q(d)}) -- ++(${q(d)},-${q(d)}) -- ++(-${q(d)},-${q(d)}) -- cycle (${n})`}
 if(sh==='cross'){const d=R*1.3;return` ++(-${q(d)},-${q(d)}) -- ++(${q(2*d)},${q(2*d)}) (${n}) ++(-${q(d)},${q(d)}) -- ++(${q(2*d)},-${q(2*d)}) (${n})`}
 if(sh==='plus'){const d=R*1.3;return` ++(-${q(d)},0pt) -- ++(${q(2*d)},0pt) (${n}) ++(0pt,-${q(d)}) -- ++(0pt,${q(2*d)}) (${n})`}
 return` circle (${r}pt)`}
// nếu đã có điểm tên O đặt ở gốc toạ độ và đang hiện nhãn thì không ghi thêm chữ O của trục
const orgNamed=()=>objs.some(o=>isP(o)&&o.n==='O'&&o.v&&Math.abs(o.v[0])<1e-9&&Math.abs(o.v[1])<1e-9&&o.s.sh!==0&&lab(o));
let LPINIT=0;
function lpInit(){if(LPINIT)return;LPINIT=1;document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-tzstep]');if(!b)return;const v=+b.dataset.tzstep;TZ.xs=v;TZ.ys=v;tzSave();tzBuild();tzSched();syncSet();render()});
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.tzs){const v=+String(t.value).trim().replace(',','.');TZ[t.dataset.tzs]=Number.isFinite(v)&&v>0?v:0;tzSave();render();try{tzSched()}catch(_){}}});
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-act="ivert"],[data-act="lppreset"]');if(!b)return;
 if(b.dataset.act==='ivert'){if(!ivertList().length){const m=document.getElementById('vmsg');if(m)m.textContent='Chưa có miền nghiệm bị chặn (cần ít nhất hai bất phương trình bậc nhất cắt nhau).';return}addSolVerts();commit()}
 else{lpPreset();const m=document.getElementById('vmsg');if(m)m.textContent='Đã tô xám miền nghiệm, chỉ vẽ cạnh. Dùng công cụ Điểm bấm vào các đỉnh để lấy giao điểm.';return}
 const m=document.getElementById('vmsg');if(m)m.textContent='Đỉnh: '+objs.filter(o=>o.t==='IVert'&&o.v).map(o=>o.n+'('+(+o.v[0].toFixed(3))+'; '+(+o.v[1].toFixed(3))+')').join(', ')})}
lpInit();

function pjHide(){const X=new Set(),Y=new Set();for(const o of objs)if(isP(o)&&o.v&&o.s.pj&&o.s.pj!=='none'&&o.s.pjl&&o.s.sh!==0){if(o.s.pj==='x'||o.s.pj==='xy')X.add(+o.v[0].toFixed(9));if(o.s.pj==='y'||o.s.pj==='xy')Y.add(+o.v[1].toFixed(9))}return{X,Y}}
function pjSig(){const q=pjHide();return[...q.X].join(',')+'/'+[...q.Y].join(',')}
function splitTopC(t){const out=[];let d=0,cur='';for(const c of t){if(c=='('||c=='[')d++;else if(c==')'||c==']')d--;if(c==','&&d==0){out.push(cur.trim());cur=''}else cur+=c}out.push(cur.trim());return out}
// Đường gióng: từ điểm xuống trục Ox / sang trục Oy (nét đứt), có thể ghi giá trị hay nhãn tự đặt trên trục
function pjSvg(o,p,X,Y,c,fs){const m=o.s.pj;if(!m||m==='none')return{h:'',t:''};const x=X(p[0]),y=Y(p[1]),x0=X(0),y0=Y(0),f=n=>n.toFixed(2),fv=v=>String(+v.toFixed(G.dec)),st=`stroke="${c}" stroke-width="1.2" stroke-dasharray="5 4" fill="none" opacity=".8"`;let h='',t='';
 const lab=(s,px,py,an,bl)=>`<text class="t" x="${f(px)}" y="${f(py)}" text-anchor="${an}" dominant-baseline="${bl}" fill="${c}" style="font-size:${fs-2}px">${lblSvg(s)}</text>`;
 if(m==='x'||m==='xy'){h+=`<path d="M${f(x)} ${f(y)}V${f(y0)}" ${st}/>`;if(o.s.pjl)t+=lab(o.s.pjx||fv(p[0]),x,y0+(p[1]>=0?5:-5),'middle',p[1]>=0?'hanging':'auto')}
 if(m==='y'||m==='xy'){h+=`<path d="M${f(x)} ${f(y)}H${f(x0)}" ${st}/>`;if(o.s.pjl)t+=lab(o.s.pjy||fv(p[1]),x0+(p[0]>=0?-6:6),y,p[0]>=0?'end':'start','central')}
 return{h,t}}
function pjTikz(o,B,P,F,BS,b){const m=o.s.pj;if(!m||m==='none'||!o.v)return;const x=o.v[0],y=o.v[1],st=`${BS}draw[gs-them]`,fv=v=>String(+v.toFixed(G.dec));
 if(m==='x'||m==='xy'){B.push(`${st} ${P([x,y])} -- ${P([x,0])};`);if(o.s.pjl)B.push(`${BS}node[anchor=${y>=0?'north':'south'}, inner sep=2pt, yshift=${y>=0?'-':''}2.6pt, font=${BS}small, text=gsInk] at ${P([x,0])} {${lblMath(o.s.pjx||fv(x))}};`)}
 if(m==='y'||m==='xy'){B.push(`${st} ${P([x,y])} -- ${P([0,y])};`);if(o.s.pjl)B.push(`${BS}node[anchor=${x>=0?'east':'west'}, inner sep=2pt, xshift=${x>=0?'-':''}2.6pt, font=${BS}small, text=gsInk] at ${P([0,y])} {${lblMath(o.s.pjy||fv(y))}};`)}}
// Maximize(F) / Minimize(F [, nhãn]): giá trị hàm mục tiêu tại các đỉnh → vẽ đường mức qua đỉnh tối ưu
function lpOpt(s0){const m=/^\s*(?:([A-Za-z]\w*)\s*=\s*)?(Maximize|Minimize)\s*\(([\s\S]*)\)\s*$/i.exec(s0);if(!m)return null;
 const parts=splitTopC(m[3]),ex=parts[0],lbl=parts[1]||'F',isMax=/^maximize/i.test(m[2]);if(!ex)throw new Error('Maximize(60x+80y)  hoặc  Maximize(60x+80y, T)');
 const tmp={t:'Impl',a:[ex,'=','0'],s:{}},er=autoSliders(()=>ineqErr(tmp));if(er)throw new Error(er);
 const vs=ivertList();if(!vs.length)throw new Error('Chưa có miền nghiệm bị chặn: hãy nhập các bất phương trình bậc nhất trước');
 let best=null;for(const p of vs){const v=ineqH(tmp,p[0],p[1]);if(!Number.isFinite(v))continue;if(best===null||(isMax?v>best.v+1e-9:v<best.v-1e-9))best={v,p}}
 if(!best)throw new Error('Không tính được giá trị hàm mục tiêu tại các đỉnh');
 addSolVerts();const vstr=String(+best.v.toFixed(6)),o=mk('Impl',[ex,'=',vstr]);o.s.c='#1d6fbf';o.s.lt=lbl+' = '+vstr;o.s.ls=1;o.s.lp=.85;graphDefaults();return o}

// khung canvas hiện tại
function cvRect(){return cv.getBoundingClientRect()}
// Trục toạ độ là hai "đường thẳng" thật (id -1, -2): dùng được cho giao điểm, điểm trên trục, vuông góc, song song… như mọi đường thẳng
function axObj(id){axObj.c=axObj.c||{};if(!axObj.c[id])axObj.c[id]=id===-1?{id:-1,t:'Line',n:'xAxis',axis:'x',a:[],s:{},v:{p:[0,0],d:[1,0],lo:-Infinity,hi:Infinity}}:{id:-2,t:'Line',n:'yAxis',axis:'y',a:[],s:{},v:{p:[0,0],d:[0,1],lo:-Infinity,hi:Infinity}};return axObj.c[id]}
const edgeId=(pid,k)=>-(1000+pid*100+k);
function edgeObj(id){const n=-id-1000,pid=Math.floor(n/100),k=n%100,P=objs.find(o=>o.id===pid);if(!P||!(P.t==='Poly'||P.t==='PLine')||!Array.isArray(P.v))return null;const V=P.v,m=V.length,A=V[k],B=V[(k+1)%m];if(!A||!B||(P.t==='PLine'&&k>=m-1))return null;return{id,t:'Seg',n:P.n+'_'+(k+1),a:[],s:{},v:{p:A,d:[B[0]-A[0],B[1]-A[1]],lo:0,hi:1},poly:pid}}
function pseudoObj(id){return id>-1000?axObj(id):edgeObj(id)}
const pathKind=o=>!!(o&&o.v&&(isL(o)||isC(o)||isAr(o)||o.t==='Fn'||o.t==='Curve'||o.t==='Impl'||o.t==='IneqG'||o.t==='Ell'||o.t==='Hyp'||o.t==='Parab'||o.t==='Con5'));
function pdist(o,m){if(o.id<0||isL(o)||isC(o))return dpx(o,m);const v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s];
 if(o.v&&o.v.pts){let d=1e9;for(const r of o.v.pts)for(let j=0;j+1<r.length;j++)d=Math.min(d,dseg(m,S(r[j]),S(r[j+1])));return d}
 if(isAr(o)){const c=S(o.v.c),dx=m[0]-c[0],dy=c[1]-m[1],T2=2*Math.PI,an=Math.atan2(dy,dx),sw=o.v.sw,rel=sw>=0?(((an-o.v.a0)%T2)+T2)%T2:(((o.v.a0-an)%T2)+T2)%T2;if(rel<=Math.abs(sw))return Math.abs(Math.hypot(dx,dy)-o.v.r*v.s);
  const e1=[o.v.c[0]+o.v.r*Math.cos(o.v.a0),o.v.c[1]+o.v.r*Math.sin(o.v.a0)],e2=[o.v.c[0]+o.v.r*Math.cos(o.v.a0+sw),o.v.c[1]+o.v.r*Math.sin(o.v.a0+sw)];return Math.min(len(sub(m,S(e1))),len(sub(m,S(e2))))}
 return gDist(o,m,G.view,box())}
// tiêu điểm / đường chuẩn của cônic và hệ số cônic qua 5 điểm (nhớ theo v của đối tượng)
function confoc(o){if(o._fv===o.v)return o._fo;o._fv=o.v;const g=i=>{const q=byId(i);return q&&q.v};let r=null;if(o.t==='Parab'){const F=g(o.a[0]),L=byId(o.a[1]);if(F&&L&&L.v&&L.v.d)r={F,L:L.v}}else{const F1=g(o.a[0]),F2=g(o.a[1]);if(F1&&F2)r={F1,F2}}return o._fo=r}
function conicCoef(o){if(o._cv===o.v)return o._cc;o._cv=o.v;const Q=o.a.slice(0,5).map(i=>{const q=byId(i);return q&&q.v});if(Q.length<5||Q.some(q=>!q))return o._cc=null;const R=Q.map(([x,y])=>[x*x,x*y,y*y,x,y,1]),co=[0,1,2,3,4,5].map(j=>(j%2?-1:1)*det(R.map(r=>r.filter((_,k)=>k!=j)))),mx=Math.max(...co.map(Math.abs));return o._cc=mx>0?co.map(c=>c/mx):null}
// phần dư ẩn của một đối tượng tại (x,y): bằng 0 khi (x,y) nằm trên đường
function pRes(o,x,y){if(isL(o)){const d=o.v.d,l=Math.hypot(d[0],d[1]);return(d[0]*(y-o.v.p[1])-d[1]*(x-o.v.p[0]))/l}
 if(isC(o)||isAr(o))return Math.hypot(x-o.v.c[0],y-o.v.c[1])-o.v.r;
 if(o.t==='Fn'){const f=fnVal(o,x);return Number.isFinite(f)?y-f:NaN}
 if(o.t==='Impl'||o.t==='IneqG')return ineqH(o,x,y);
 if(o.t==='Ell'||o.t==='Hyp'){const F=confoc(o);if(!F)return NaN;const d1=Math.hypot(x-F.F1[0],y-F.F1[1]),d2=Math.hypot(x-F.F2[0],y-F.F2[1]);return o.t==='Ell'?d1+d2-2*o.v.a:Math.abs(d1-d2)-2*o.v.a}
 if(o.t==='Parab'){const F=confoc(o);if(!F)return NaN;const d=F.L.d;return Math.hypot(x-F.F[0],y-F.F[1])-Math.abs(d[0]*(y-F.L.p[1])-d[1]*(x-F.L.p[0]))/Math.hypot(d[0],d[1])}
 if(o.t==='Con5'){const c=conicCoef(o);if(!c)return NaN;const r=c[0]*x*x+c[1]*x*y+c[2]*y*y+c[3]*x+c[4]*y+c[5],g=Math.hypot(2*c[0]*x+c[1]*y+c[3],c[1]*x+2*c[2]*y+c[4]);return r/(g||1)}
 return NaN}
// (x,y) có nằm trong phạm vi thật của đối tượng không (đoạn, tia, cung, miền xác định, khoảng tham số)
function pOn(o,q){const tol=1e-6*(1+Math.hypot(q[0],q[1]));
 if(isL(o)){const d=o.v.d,l2=d[0]*d[0]+d[1]*d[1],t=((q[0]-o.v.p[0])*d[0]+(q[1]-o.v.p[1])*d[1])/l2;return t>=o.v.lo-1e-9&&t<=o.v.hi+1e-9}
 if(isAr(o)){const T2=2*Math.PI,an=Math.atan2(q[1]-o.v.c[1],q[0]-o.v.c[0]),sw=o.v.sw,rel=sw>=0?(((an-o.v.a0)%T2)+T2)%T2:(((o.v.a0-an)%T2)+T2)%T2;return rel<=Math.abs(sw)+1e-9}
 if(o.t==='Fn'){const f=fnVal(o,q[0]);return Number.isFinite(f)&&Math.abs(q[1]-f)<tol*10}
 if(o.t==='Curve'){const t=curveNear(o,q),[fx,fy]=curveFns(o),[a0,a1]=curveRange(o);return t>=a0-1e-9&&t<=a1+1e-9&&Math.hypot(fnVal(fx,t)-q[0],fnVal(fy,t)-q[1])<tol*10}return true}
// các đường gấp khúc (toạ độ toán học) biểu diễn đối tượng trong khung bx
function pPolys(o,bx,W,H){if(isL(o)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,bx);return c?[[add(o.v.p,mul(o.v.d,c[0])),add(o.v.p,mul(o.v.d,c[1]))]]:[]}
 if(isC(o)){const L=[];for(let i=0;i<=360;i++){const t=Math.PI*i/180;L.push([o.v.c[0]+o.v.r*Math.cos(t),o.v.c[1]+o.v.r*Math.sin(t)])}return[L]}
 if(isAr(o)){const n=Math.max(8,Math.ceil(Math.abs(o.v.sw)/Math.PI*180)),L=[];for(let i=0;i<=n;i++){const t=o.v.a0+o.v.sw*i/n;L.push([o.v.c[0]+o.v.r*Math.cos(t),o.v.c[1]+o.v.r*Math.sin(t)])}return[L]}
 if(o.v&&o.v.pts&&(o.t==='Ell'||o.t==='Hyp'||o.t==='Parab'||o.t==='Con5'))return o.v.pts;
 if(o.t==='Fn')return fnRuns(o,bx,fnN(cvRect()));if(o.t==='Curve')return curveRuns(o,bx);
 if(o.t==='Impl'||o.t==='IneqG')return regionOf(o,bx,W,H).lines;return[]}
function segX(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<1e-18)return null;const u=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,t=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;if(u<-1e-9||u>1+1e-9||t<-1e-9||t>1+1e-9)return null;return[a[0]+r[0]*u,a[1]+r[1]*u]}
function segNear(a,b,c,d,tol){const ds=[[a,c,d],[b,c,d],[c,a,b],[d,a,b]];let best=1e18,mid=null;for(const[p,q,r]of ds){const l2=(r[0]-q[0])**2+(r[1]-q[1])**2;let t=l2?((p[0]-q[0])*(r[0]-q[0])+(p[1]-q[1])*(r[1]-q[1]))/l2:0;t=Math.max(0,Math.min(1,t));const x=q[0]+(r[0]-q[0])*t,y=q[1]+(r[1]-q[1])*t,dd=Math.hypot(p[0]-x,p[1]-y);if(dd<best){best=dd;mid=[(p[0]+x)/2,(p[1]+y)/2]}}return best<tol?mid:null}
// Levenberg–Marquardt cho hệ hai phương trình hai ẩn fa=fb=0 (chịu được trường hợp tiếp xúc)
function lm2(fa,fb,x,y){const sc=1+Math.abs(x)+Math.abs(y);let lam=1e-3,ra=fa(x,y),rb=fb(x,y);if(!Number.isFinite(ra+rb))return null;let ph=ra*ra+rb*rb;
 for(let it=0;it<90&&ph>1e-26*sc*sc;it++){const h=1e-6*sc,a1=(fa(x+h,y)-fa(x-h,y))/(2*h),a2=(fa(x,y+h)-fa(x,y-h))/(2*h),b1=(fb(x+h,y)-fb(x-h,y))/(2*h),b2=(fb(x,y+h)-fb(x,y-h))/(2*h);if(![a1,a2,b1,b2].every(Number.isFinite))return null;
  const m11=a1*a1+b1*b1+lam,m12=a1*a2+b1*b2,m22=a2*a2+b2*b2+lam,g1=a1*ra+b1*rb,g2=a2*ra+b2*rb,det=m11*m22-m12*m12;if(!(Math.abs(det)>1e-300))return null;
  let dx=(g1*m22-g2*m12)/det,dy=(m11*g2-m12*g1)/det;const st=Math.hypot(dx,dy),mx=.5*sc;if(st>mx){dx*=mx/st;dy*=mx/st}
  const nx=x-dx,ny=y-dy,na=fa(nx,ny),nb=fb(nx,ny);if(!Number.isFinite(na+nb)){lam*=10;if(lam>1e12)return null;continue}
  const np=na*na+nb*nb;if(np<ph){x=nx;y=ny;ra=na;rb=nb;ph=np;lam=Math.max(lam/4,1e-12)}else{lam*=6;if(lam>1e12)break}}
 return ph<1e-14*sc*sc?[x,y]:null}
// tinh chỉnh một giao điểm từ điểm xuất phát q (đường tham số xử lý riêng theo tham số)
function xRefine(A,B,q){const cA=A.t==='Curve',cB=B.t==='Curve';
 if(!cA&&!cB)return lm2((x,y)=>pRes(A,x,y),(x,y)=>pRes(B,x,y),q[0],q[1]);
 if(cA&&cB){const[fx,fy]=curveFns(A),[gx,gy]=curveFns(B),r=lm2((t,s)=>fnVal(fx,t)-fnVal(gx,s),(t,s)=>fnVal(fy,t)-fnVal(gy,s),curveNear(A,q),curveNear(B,q));return r?[fnVal(fx,r[0]),fnVal(fy,r[0])]:null}
 const C=cA?A:B,O=cA?B:A,[cx,cy]=curveFns(C),t0=curveNear(C,q),[a0,a1]=curveRange(C),h=(a1-a0)/400,g=t=>pRes(O,fnVal(cx,t),fnVal(cy,t)),pt=t=>[fnVal(cx,t),fnVal(cy,t)];
 let t=t0;for(let it=0;it<40;it++){const gv=g(t);if(!Number.isFinite(gv))break;if(Math.abs(gv)<1e-13*(1+Math.abs(t)))return pt(t);const e=1e-7*(1+Math.abs(t)),d=(g(t+e)-g(t-e))/(2*e);if(!Number.isFinite(d)||Math.abs(d)<1e-300)break;const nt=Math.max(a0,Math.min(a1,t-gv/d));if(Math.abs(nt-t)<1e-15)break;t=nt}
 for(let k=1;k<=6;k++){let l=Math.max(a0,t0-h*k),r=Math.min(a1,t0+h*k);const gl=g(l),gr=g(r);if(Number.isFinite(gl)&&Number.isFinite(gr)&&gl*gr<=0){for(let i=0;i<80;i++){const m=(l+r)/2,gm=g(m);if(gl*gm<=0)r=m;else l=m}return pt((l+r)/2)}}return null}
// mọi giao điểm của hai đối tượng trong hộp lb (hạt giống từ các đoạn gấp khúc, rồi tinh chỉnh), sắp theo x rồi y
function xSolve(A,B,lb,bx,W,H){const PA=pPolys(A,bx,W,H),PB=pPolys(B,bx,W,H),inb=(p,q)=>!(Math.max(p[0],q[0])<lb.x0||Math.min(p[0],q[0])>lb.x1||Math.max(p[1],q[1])<lb.y0||Math.min(p[1],q[1])>lb.y1),sa=[],sb=[];
 for(const L of PA)for(let i=0;i+1<L.length;i++)if(inb(L[i],L[i+1]))sa.push([L[i],L[i+1]]);for(const L of PB)for(let i=0;i+1<L.length;i++)if(inb(L[i],L[i+1]))sb.push([L[i],L[i+1]]);
 const seeds=[];for(const s of sa)for(const t of sb){const q=segX(s[0],s[1],t[0],t[1]);if(q)seeds.push(q)}
 if(!seeds.length&&sa.length*sb.length<4e5){const tol=3/G.view.s;for(const s of sa)for(const t of sb){const q=segNear(s[0],s[1],t[0],t[1],tol);if(q)seeds.push(q)}}
 const out=[];for(const sd of seeds){const q=xRefine(A,B,sd);if(!q||!Number.isFinite(q[0]+q[1]))continue;if(!(q[0]>=lb.x0-1e-9&&q[0]<=lb.x1+1e-9&&q[1]>=lb.y0-1e-9&&q[1]<=lb.y1+1e-9))continue;if(!pOn(A,q)||!pOn(B,q))continue;
  if(!out.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6*(1+Math.hypot(q[0],q[1]))))out.push(q)}
 out.sort((p,q)=>p[0]-q[0]||p[1]-q[1]);return out}
function xLocal(A,B,m,Rpx){const v=G.view,bx=box(),rc=cvRect(),w=[(m[0]-v.ox)/v.s,(v.oy-m[1])/v.s],R=Rpx/v.s;return xSolve(A,B,{x0:w[0]-R,x1:w[0]+R,y0:w[1]-R,y1:w[1]+R},bx,rc.width,rc.height)}
function xAll(A,B){const b=box(),w=b.x1-b.x0,h=b.y1-b.y0,b2={x0:b.x0-w,x1:b.x1+w,y0:b.y0-h,y1:b.y1+h},rc=cvRect();return xSolve(A,B,b2,b2,rc.width*3,rc.height*3)}
// theo dõi giao điểm khi các đối tượng cha thay đổi: tinh chỉnh từ vị trí cũ; mất thì tìm lại gần vị trí cũ nhất
function xTrack(o,A,B){const seed=o.v||[+o.a[3],+o.a[4]];if(!Number.isFinite(seed[0]+seed[1]))return null;
 const q=xRefine(A,B,seed),lim=Math.max(2,220/G.view.s);if(q&&Number.isFinite(q[0]+q[1])&&pOn(A,q)&&pOn(B,q)&&Math.hypot(q[0]-seed[0],q[1]-seed[1])<=lim)return q;
 let best=null,bd=1e18;for(const p of xAll(A,B)){const d=Math.hypot(p[0]-seed[0],p[1]-seed[1]);if(d<bd){bd=d;best=p}}return best}
// giao điểm dưới con trỏ: cặp đối tượng (kể cả trục) cắt nhau gần chuột; ưu tiên đối tượng người dùng hơn trục
function xpt(){const r=cvRect(),m=[lastE.clientX-r.left,lastE.clientY-r.top],v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s],cand=[];
 for(const o of objs)if(pathKind(o)&&o.s.sh!==0&&condOk(o)){const d=pdist(o,m);if(d<16)cand.push(o)}
 if(G.axes!==0)for(const id of[-1,-2]){const o=axObj(id);if(dpx(o,m)<16)cand.push(o)}
 for(const o of objs){if(!o.v||o.s.sh===0||!(o.t==='Poly'||o.t==='PLine')||!Array.isArray(o.v))continue;const V=o.v,n=V.length,ne=o.t==='PLine'?n-1:n;for(let k=0;k<ne;k++)if(dseg(m,S(V[k]),S(V[(k+1)%n]))<16){const e=edgeObj(edgeId(o.id,k));if(e)cand.push(e)}}
 let best=null,bd=11.5;
 for(let i=0;i<cand.length;i++)for(let j=i+1;j<cand.length;j++){const A=cand[i],B=cand[j],pen=(A.id<0&&A.id>-1000||B.id<0&&B.id>-1000)?.8:0;if(A.poly!==undefined&&A.poly===B.poly)continue;
  if((isL(A)||isC(A))&&(isL(B)||isC(B))){for(const k of[0,1]){const q=inter(A.v,B.v,k);if(q){const d=len(sub(S(q),m))+pen;if(d<bd){bd=d;best={a:A,b:B,k,q,num:false}}}}}
  else for(const q of xLocal(A,B,m,34)){const d=len(sub(S(q),m))+pen;if(d<bd){bd=d;best={a:A,b:B,k:-1,q,num:true}}}}
 return best}
// tạo điểm giao (Inter cho đường thẳng/đường tròn, XPt cho còn lại); trả về số điểm mới
// đã có điểm giao đúng chỗ này chưa (cùng cặp đối tượng, cùng vị trí)
function xExists(A,B,k,q){if((isL(A)||isC(A))&&(isL(B)||isC(B)))return objs.some(o=>o.t==='Inter'&&o.a[0]===A.id&&o.a[1]===B.id&&o.a[2]===k);
 return objs.some(o=>o.t==='XPt'&&o.a[0]===A.id&&o.a[1]===B.id&&o.v&&Math.hypot(o.v[0]-q[0],o.v[1]-q[1])<1e-6*(1+Math.hypot(q[0],q[1])))}
function xMake(A,B,k,q){if((isL(A)||isL(B)||isC(A)||isC(B))&&(isL(A)||isC(A))&&(isL(B)||isC(B))){if(xExists(A,B,k,q))return null;return mk('Inter',[A.id,B.id,k])}
 const all=xAll(A,B);let kk=0,bd=1e18;all.forEach((p,i)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd){bd=d;kk=i}});
 if(xExists(A,B,kk,q))return null;
 return mk('XPt',[A.id,B.id,kk,q[0],q[1]])}
function xInterAll(A,B,only){let n=0,last=null;if((isL(A)||isC(A))&&(isL(B)||isC(B))){for(const k of[0,1]){if(only!=null&&only!==k)continue;if(A.v&&B.v&&inter(A.v,B.v,k)){const q=xMake(A,B,k,inter(A.v,B.v,k));if(q){n++;last=q}}}return last}
 const all=xAll(A,B);all.slice(0,40).forEach((p,k)=>{if(only!=null&&only!==k)return;const q=xMake(A,B,k,p);if(q){n++;last=q}});return last}
// lệnh Intersect(A, B [, k]) khi có đường không phải thẳng/tròn (hoặc có trục): trả về điểm vừa tạo, hoặc undefined nếu để mã cũ xử lý
function xCmd(A){const a=A[0],b=A[1];if(!a||!b||!pathKind(a)||!pathKind(b))return;if((isL(a)||isC(a))&&(isL(b)||isC(b)))return;
 const idx=A[2]&&A[2].num!==undefined?Math.round(A[2].num)-1:null,r=xInterAll(a,b,idx);if(!r)throw new Error('Không có giao điểm trong khung nhìn hiện tại (hãy thu nhỏ để thấy rộng hơn)');return r}
// ghi thứ tự giao điểm khi cần phân biệt: không phải điểm đầu, hoặc đã có điểm khác cùng cặp đối tượng
function xIdxShow(o){return o.a[2]>0||objs.some(p=>p!==o&&p.t==='XPt'&&p.a[0]===o.a[0]&&p.a[1]===o.a[1])}
function pseudoHL(ids,v,W,H){let h='';const st=' fill="none" stroke="var(--ac)" stroke-width="9" opacity=".25" stroke-linecap="round"/>';for(const id of new Set(ids)){if(!(id<0))continue;if(id===-1)h+=`<path d="M0 ${v.oy.toFixed(2)}H${W}"`+st;else if(id===-2)h+=`<path d="M${v.ox.toFixed(2)} 0V${H}"`+st;else{const e=edgeObj(id);if(e){const a=e.v.p,b=[a[0]+e.v.d[0],a[1]+e.v.d[1]];h+=`<path d="M${(v.ox+a[0]*v.s).toFixed(2)} ${(v.oy-a[1]*v.s).toFixed(2)}L${(v.ox+b[0]*v.s).toFixed(2)} ${(v.oy-b[1]*v.s).toFixed(2)}"`+st}}}return h}
function fnAxisPoints(o){let n=0;for(const ax of[axObj(-1),axObj(-2)]){const before=objs.length;xInterAll(o,ax);n+=objs.length-before}return n}
// màu điểm trên màn hình: điểm tự do (tím) và điểm phụ thuộc (xám); không áp dụng cho TikZ / xem trước
function ptDS(o,ex){if(ex||G.ptdep===0||o.s.c!==undefined||o.s.pf!==undefined||o.s.pk!==undefined||(o.s.role&&o.s.role!=='de'))return null;return(o.t==='P'||o.t==='On')?{f:'#8b7cff',s:'#5b47e6'}:{f:'#707782',s:'#454b53'}}
/*GRAPH-V9-END*/

// ----- Nhập thông minh: hàm số, phương trình ẩn, cực toạ độ, bất phương trình — dạng nào cũng nhận -----
const idnF=t=>t&&[...t].every((c,i)=>(c.toLowerCase()!=c.toUpperCase())||(i>0&&'0123456789'.includes(c)));
const TOKR=['<','>','<=','>=','='];
// Tách phần miền xác định {điều kiện} ở cuối chuỗi
function domCut(s){const m0=/\{([^{}]*[<>=≤≥][^{}]*)\}\s*$/.exec(s);return m0?{s:s.slice(0,m0.index).trim(),dom:m0[1].trim()}:{s,dom:null}}
// Tập chữ cái x, y có xuất hiện trong chuỗi (chữ lạ coi như tham số)
function xyIn(s,av){const sx=CX,sy=CY,st=LEXTOL,sl=LEXVAR;CX=0;CY=0;LEXTOL=true;LEXVAR=av||'x';try{const T=lex(s,names());return{x:T.some(t=>t.t=='x'),y:T.some(t=>t.t=='y')}}catch(e){return{x:false,y:false}}finally{CX=sx;CY=sy;LEXTOL=st;LEXVAR=sl}}
function fnSplit(s0){if(isCmdInput(s0))return null;const{s,dom}=domCut(s0);
 if(/^\s*([A-Za-z][A-Za-z0-9]*)\s*\(\s*[A-Za-z]\s*\)\s*=\s*$/.test(s))throw new Error('Thiếu biểu thức sau dấu =, ví dụ f(x)=x^2');
 let m=/^\s*([A-Za-z][A-Za-z0-9]*)\s*\(\s*([A-Za-z])\s*\)\s*=\s*(.+)$/.exec(s);
 if(m&&m[3].trim()&&!/[<>≤≥=]/.test(m[3])&&(m[2]=='x'||!names()[m[2]]||true))return{n:m[1],v:m[2],body:m[3].trim(),dom};
 m=/^\s*y\s*=\s*(.+)$/.exec(s);if(m&&!names()['y']&&!/[=<>≤≥]/.test(m[1])&&!xyIn(m[1]).y)return{n:null,v:'x',body:m[1].trim(),dom};
 if(/[=<>≤≥]/.test(s)||/&&|\|\||∧|∨/.test(s))return null;
 const q=xyIn(s);return q.x&&!q.y?{n:null,v:'x',body:s.trim(),dom}:null}
// Gõ a*sin(bx): chữ cái chưa định nghĩa (a, b, c…) tự thành thanh trượt = 1, kéo trong cột Đại số
function autoSliders(test){for(let k=0;k<6;k++){const e=test(),m=/^Không hiểu “([a-df-wzθ])”$/.exec(e);if(!m||names()[m[1]])return fnMsg(e);const sl=mk('Slider',[1,-5,5,0.1]);sl.n=m[1]}return fnMsg(test())}
const fnMsg=e=>e&&/^Không hiểu “y”$/.test(e)?'Hàm số y=f(x) chỉ có biến x. Muốn dùng tham số, hãy dùng chữ a, b, c… (tự tạo thanh trượt).':e;
function fnInput(s){const sp=fnSplit(s);if(!sp)return null;const{n,v,body,dom}=sp,st=v&&v!='x'?{av:v}:{};if(dom)st.dom=dom;
 if(n){if(!idnF(n))throw new Error('Tên hàm “'+n+'” không hợp lệ');const ex0=names()[n];if(ex0&&ex0.t!='Fn')throw new Error('Tên “'+n+'” đã được dùng');
  if(ex0){const old=[ex0.a[0],ex0.s.dom,ex0.s.av];ex0.a[0]=body;delete ex0.s.dom;delete ex0.s.av;Object.assign(ex0.s,st);const e=autoSliders(()=>fnErr(ex0));
   if(e){ex0.a[0]=old[0];delete ex0.s.dom;delete ex0.s.av;if(old[1])ex0.s.dom=old[1];if(old[2])ex0.s.av=old[2];throw new Error(e)}return ex0}}
 const e0=autoSliders(()=>fnErr({a:[body],s:Object.assign({},st)}));if(e0)throw new Error(e0);
 const o=mk('Fn',[body]);if(n)o.n=n;Object.assign(o.s,st);graphDefaults();return o}
// Hệ trục của HÌNH XUẤT (TZ.axes, đặt trong hộp Xuất hình sang LaTeX) độc lập với hệ trục trên trang vẽ (G.axes).
// Khi người dùng chưa tự chọn (TZ._axSet) nó theo hình: có đồ thị (hàm số, đường cong, phương trình hai ẩn, bất phương trình) thì bật,
// hết đồ thị thì tắt lại. Trước đây bật một lần là dính mãi kể cả khi đã xoá hết đồ thị, làm engine từ chối với lời báo khó hiểu.
const GRAPH_AX=new Set(['Fn','Curve','Impl','IneqG']);
function autoAxes(){try{if(TZ._axSet)return;const w=objs.some(o=>GRAPH_AX.has(o.t)&&o.s&&o.s.sh!==0)?1:0;if(!!TZ.axes!==!!w){TZ.axes=w;tzSave()}}catch(e){}}
function graphDefaults(){autoAxes()}
// Phương trình hai ẩn bất kỳ: x^2+y^2=1, y^2=4x, x*y=1, x=3, 2x+3y=6 … → đối tượng Impl
function implInput(s0){if(isCmdInput(s0))return null;const{s}=domCut(s0);if(/[<>≤≥]/.test(s)||/&&|\|\||∧|∨/.test(s))return null;
 const ps=s.split('=');if(ps.length!=2||!ps[0].trim()||!ps[1].trim())return null;const L=ps[0].trim(),R=ps[1].trim();
 const q=xyIn(L+'+'+R);if(!q.x&&!q.y)return null;
 if(/^[A-Za-z]$/.test(L)&&L!='x'&&L!='y'&&!q.y&&!/x/.test(R))return null;
 const o0={a:[L,'=',R],s:{}},e=autoSliders(()=>ineqErr(o0));if(e)throw new Error(e);
 const o=mk('Impl',[L,'=',R]);graphDefaults();return o}
// Cực toạ độ: r=2sin(3θ), r=1+cosθ, r=3 → đổi sang phương trình ẩn √(x²+y²)=r(atan2(y,x)) (phần r<0 chưa vẽ)
function polarInput(s0){if(isCmdInput(s0))return null;const m=/^\s*r\s*=\s*(.+)$/i.exec(domCut(s0).s);if(!m)return null;const R=m[1].trim().replace(/θ/g,'t');
 const tt=xyIn(R,'t');if(!tt.x&&/[A-Za-z]/.test(R.replace(/pi|sin|cos|tan|sqrt|exp|ln|abs/g,''))===false&&/\d/.test(R)===false)return null;
 const xs='('+R+')*cos(t)',ys='('+R+')*sin(t)',e=autoSliders(()=>fnErr({a:[xs],s:{av:'t'}})||fnErr({a:[ys],s:{av:'t'}}));if(e)throw new Error(e);
 const o=mk('Curve',[xs,ys,'t','0','2pi']);graphDefaults();return o}
// Bất phương trình bất kỳ: 2x+6>=4, x^2+2x>=7, sin(2x)>=0.5, x^2+y^2<=1, |x|+|y|<1, -1<x<=3, x>0 && y<x^2
function ineqInput(s0){if(isCmdInput(s0))return null;const q=s0.replace(/≤/g,'<=').replace(/≥/g,'>=');
 // tách theo && / || (mỗi vế thành một bất phương trình riêng; || thì tô phần thoả thay vì gạch phần không thoả)
 const cj=q.split(/&&|∧|\|\||∨|\s(?:and|và|or|hoặc)\s/i);
 if(cj.length>1){const isOr=/\|\||∨|\s(?:or|hoặc)\s/i.test(q);let r=null;for(const part of cj){const o=ineqInput(part);if(!o)return null;if(isOr)o.s.inv=0;r=o}return r}
 const parts=[],ops=[];let depth=0,cur='';
 for(let i=0;i<q.length;i++){const c=q[i];if(c=='('||c=='{')depth++;else if(c==')'||c=='}')depth--;
  if(depth==0&&(c=='<'||c=='>')){const two=q[i+1]=='=';ops.push(c+(two?'=':''));parts.push(cur);cur='';if(two)i++;continue}
  if(depth==0&&c=='=')return null;cur+=c}
 parts.push(cur);if(!ops.length)return null;
 const qq=xyIn(parts.join('+'));if(!qq.x&&!qq.y)return null;
 if(ops.length>2)throw new Error('Quá nhiều dấu so sánh trong một bất phương trình');
 if(parts.some(p=>!p.trim()))throw new Error('Thiếu một vế của bất phương trình');
 let r=null;for(let i=0;i<ops.length;i++)r=mkIneq(parts[i].trim(),ops[i],parts[i+1].trim());return r}
function mkIneq(L,op,R){const o0={a:[L,op,R],s:{}},e=autoSliders(()=>ineqErr(o0));if(e)throw new Error(e);const o=mk('IneqG',[L,op,R]);graphDefaults();return o}

//ENGINE-END
// ===== Hình học không gian: vectơ 3D và phép chiếu song song =====
// Hệ trục: x sang phải, y đi vào trong (xa người nhìn), z hướng lên. Mọi điểm là mảng [x,y,z].
const v3={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2]);return l?[a[0]/l,a[1]/l,a[2]/l]:[0,0,0]},
 lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],mid:(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],
 cen:ps=>{const s=[0,0,0];for(const p of ps){s[0]+=p[0];s[1]+=p[1];s[2]+=p[2]}return[s[0]/ps.length,s[1]/ps.length,s[2]/ps.length]},
 dist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])};
const D2R=Math.PI/180;
// Khung chiếu: {M:[[..3],[..3]] biến [x,y,z] thành tọa độ màn hình, v: hướng TỪ cảnh VỀ PHÍA người nhìn}
// Kiểu SGK ("xiên"): trục sâu y nghiêng góc alpha, rút ngắn k lần. Kiểu xoay: chiếu trực giao theo (az, el).
function spFrame(view,preset){
 if(preset=='oxyz')return spFrameXyz(view);
 if(view.mode=='orb'){const th=view.az*D2R,ph=view.el*D2R,r=[Math.cos(th),Math.sin(th),0],v=[Math.cos(ph)*Math.sin(th),-Math.cos(ph)*Math.cos(th),Math.sin(ph)],u=v3.cross(v,r);return{M:[r,u],v,mode:'orb'}}
 const a=view.alpha*D2R,k=view.k;return{M:[[1,k*Math.cos(a),0],[0,k*Math.sin(a),1]],v:[k*Math.cos(a),-1,k*Math.sin(a)],mode:'obl'}}
const spProj=(F,p)=>[F.M[0][0]*p[0]+F.M[0][1]*p[1]+F.M[0][2]*p[2],F.M[1][0]*p[0]+F.M[1][1]*p[1]+F.M[1][2]*p[2]];
// Hệ trục Oxyz (SGK): Oz thẳng đứng, Oy nằm ngang sang phải, Ox xiên về phía người xem (xuống dưới-trái). Hệ thuận: x × y = z.
// Kiểu xiên: Ox vẽ nghiêng góc alpha so với phương ngang, rút ngắn k lần. Kiểu xoay: chiếu trực giao; az cộng 154° để góc mặc định (−32°) cho Ox xuống dưới-trái như GeoGebra 3D.
function spFrameXyz(view){
 if(view.mode=='orb'){const th=(view.az+154)*D2R,ph=view.el*D2R,r=[Math.cos(th),Math.sin(th),0],v=[Math.cos(ph)*Math.sin(th),-Math.cos(ph)*Math.cos(th),Math.sin(ph)],u=v3.cross(v,r);return{M:[r,u],v,mode:'orb'}}
 const a=view.alpha*D2R,k=view.k;return{M:[[-k*Math.cos(a),1,0],[-k*Math.sin(a),0,1]],v:[1,k*Math.cos(a),k*Math.sin(a)],mode:'obl'}}
// ===== Thư viện khối đa diện lồi =====
// spBuild(spec) → {verts:{tên:[x,y,z]}, order:[tên…], faces:[[tên…]] (hướng ra ngoài), edges:[[tên,tên]…], label}
// Đáy được dựng theo chiều ngược kim đồng hồ nhìn từ trên xuống, cạnh AB nằm phía trước (y nhỏ), nên hình xiên kiểu SGK nhìn tự nhiên.
const SP_BASES={
 'tri-eq':{n:'Tam giác đều',p:[['a','Cạnh a',4]],f:q=>[[0,0],[q.a,0],[q.a/2,q.a*Math.sqrt(3)/2]]},
 'tri-right':{n:'Tam giác vuông tại A',p:[['a','AB',4],['b','AC',3]],f:q=>[[0,0],[q.a,0],[0,q.b]]},
 'tri-gen':{n:'Tam giác bất kì',p:[['a','AB',5],['b','AC',4],['g','Góc A (độ)',60]],f:q=>[[0,0],[q.a,0],[q.b*Math.cos(q.g*D2R),q.b*Math.sin(q.g*D2R)]]},
 'sq':{n:'Hình vuông',p:[['a','Cạnh a',4]],f:q=>[[0,0],[q.a,0],[q.a,q.a],[0,q.a]]},
 'rect':{n:'Hình chữ nhật',p:[['a','AB',4],['b','AD',3]],f:q=>[[0,0],[q.a,0],[q.a,q.b],[0,q.b]]},
 'par':{n:'Hình bình hành',p:[['a','AB',4],['b','AD',3],['g','Góc A (độ)',60]],f:q=>[[0,0],[q.a,0],[q.a+q.b*Math.cos(q.g*D2R),q.b*Math.sin(q.g*D2R)],[q.b*Math.cos(q.g*D2R),q.b*Math.sin(q.g*D2R)]]},
 'rhomb':{n:'Hình thoi',p:[['a','Cạnh a',4],['g','Góc A (độ)',60]],f:q=>[[0,0],[q.a,0],[q.a+q.a*Math.cos(q.g*D2R),q.a*Math.sin(q.g*D2R)],[q.a*Math.cos(q.g*D2R),q.a*Math.sin(q.g*D2R)]]},
 'trap-right':{n:'Hình thang vuông (AB ∥ CD)',p:[['a','AB',5],['c','CD',3],['h','AD',3]],f:q=>[[0,0],[q.a,0],[q.c,q.h],[0,q.h]]},
 'trap-iso':{n:'Hình thang cân (AB ∥ CD)',p:[['a','AB',5],['c','CD',3],['h','Chiều cao',3]],f:q=>[[0,0],[q.a,0],[q.a-(q.a-q.c)/2,q.h],[(q.a-q.c)/2,q.h]]}
};
const SP_NAMES=['A','B','C','D','E','F'];
const spApex={center:'Tâm đáy',A:'Đỉnh A (SA ⟂ đáy)',B:'Đỉnh B',C:'Đỉnh C',D:'Đỉnh D',mid:'Trung điểm AB'};
function spBase2(kind,q){const b=SP_BASES[kind]||SP_BASES.sq,P=b.f(q);return P}
function spFinish(verts,order,faces,label){// hướng mặt ra ngoài (so với tâm khối), tạo cạnh duy nhất
 const c=v3.cen(order.map(n=>verts[n])),F=faces.map(f=>{const p=f.map(n=>verts[n]);let nr=[0,0,0];for(let i=1;i+1<p.length;i++)nr=v3.add(nr,v3.cross(v3.sub(p[i],p[0]),v3.sub(p[i+1],p[0])));return v3.dot(nr,v3.sub(v3.cen(p),c))<0?f.slice().reverse():f});
 const seen=new Set(),E=[];for(const f of F)for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length],k=[a,b].sort().join('|');if(!seen.has(k)){seen.add(k);E.push([a,b])}}
 return{verts,order,faces:F,edges:E,label}}
function spPyramid(q){const P=spBase2(q.base,q),n=P.length,names=SP_NAMES.slice(0,n),v={};
 names.forEach((m,i)=>v[m]=[P[i][0],P[i][1],0]);
 const ct=[P.reduce((s,p)=>s+p[0],0)/n,P.reduce((s,p)=>s+p[1],0)/n],foot=q.apex=='center'?ct:q.apex=='mid'?[(P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2]:(i=>i>=0&&i<n?P[i]:ct)(names.indexOf(q.apex));
 v.S=[foot[0],foot[1],q.h];const faces=[names.slice()];for(let i=0;i<n;i++)faces.push(['S',names[i],names[(i+1)%n]]);
 return spFinish(v,['S',...names],faces,'Hình chóp S.'+names.join(''))}
function spPrism(q){const P=spBase2(q.base,q),n=P.length,names=SP_NAMES.slice(0,n),v={},ox=q.oblique?+q.ox:0,oy=q.oblique?+q.oy:0;
 names.forEach((m,i)=>{v[m]=[P[i][0],P[i][1],0];v[m+"'"]=[P[i][0]+ox,P[i][1]+oy,q.h]});
 const faces=[names.slice(),names.map(m=>m+"'")];for(let i=0;i<n;i++){const a=names[i],b=names[(i+1)%n];faces.push([a,b,b+"'",a+"'"])}
 return spFinish(v,[...names,...names.map(m=>m+"'")],faces,(n==3?'Lăng trụ ':n==4&&q.base=='sq'&&!q.oblique&&q.h==q.a?'Hình lập phương ':n==4?'Hình hộp/lăng trụ ':'Lăng trụ ')+names.join('')+'.'+names.map(m=>m+"'").join(''))}
function spFrustum(q){const P=spBase2(q.base,q),n=P.length,names=SP_NAMES.slice(0,n),ct=[P.reduce((s,p)=>s+p[0],0)/n,P.reduce((s,p)=>s+p[1],0)/n],v={};
 names.forEach((m,i)=>{v[m]=[P[i][0],P[i][1],0];v[m+"'"]=[ct[0]+(P[i][0]-ct[0])*q.r,ct[1]+(P[i][1]-ct[1])*q.r,q.h]});
 const faces=[names.slice(),names.map(m=>m+"'")];for(let i=0;i<n;i++){const a=names[i],b=names[(i+1)%n];faces.push([a,b,b+"'",a+"'"])}
 return spFinish(v,[...names,...names.map(m=>m+"'")],faces,'Chóp cụt '+names.join('')+'.'+names.map(m=>m+"'").join(''))}
function spTetraOrt(q){const v={O:[0,0,0],A:[q.a,0,0],B:[0,q.b,0],C:[0,0,q.c]};return spFinish(v,['O','A','B','C'],[['O','A','B'],['O','A','C'],['O','B','C'],['A','B','C']],'Tứ diện vuông OABC')}
function spTetra(q){const a=q.a,h=a*Math.sqrt(2/3),v={A:[0,0,0],B:[a,0,0],C:[a/2,a*Math.sqrt(3)/2,0],D:[a/2,a*Math.sqrt(3)/6,h]};return spFinish(v,['A','B','C','D'],[['A','B','C'],['A','B','D'],['B','C','D'],['A','C','D']],'Tứ diện đều ABCD')}
// Khối tuỳ ý: q.pts = [{n,x,y,z}…]; mặt lấy từ bao lồi. Chưa đủ 4 điểm không đồng phẳng thì chưa có mặt (chỉ hiện các điểm).
function spFree(q){const pts=(q.pts&&q.pts.length?q.pts:SP_FREE_DEFAULT).filter(p=>p.n),v={},order=[];for(const p of pts){if(v[p.n])continue;v[p.n]=[+p.x||0,+p.y||0,+p.z||0];order.push(p.n)}
 const P=order.map(n=>v[n]),H=order.length>=4?spHull(P):null;
 if(!H)return{verts:v,order,faces:[],edges:[],label:'Khối tuỳ ý (cần ít nhất 4 điểm không cùng một mặt phẳng)'};
 const faces=H.map(f=>f.map(i=>order[i])),used=new Set(faces.flat());
 const S=spFinish(v,order,faces,'Khối tuỳ ý '+order.filter(n=>used.has(n)).join(''));S.order=order;return S}
const SP_FREE_DEFAULT=[{n:'A',x:0,y:0,z:0},{n:'B',x:4,y:0,z:0},{n:'C',x:1,y:3,z:0},{n:'D',x:1,y:1,z:4}];
// Hệ trục toạ độ Oxyz: "khối rỗng" chỉ có gốc O. q: xr, yr, zr = ghi số đến; nl = nửa trục âm dài; nums, pl, gg = cờ (ghi số, tô mặt Oxy, màu như GeoGebra).
// S.axes mô tả lớp trục cho spGeom (dùng chung TikZ và SVG); S.box = khung để cắt mặt phẳng theo phương trình; S.nodot = đỉnh không vẽ chấm.
function spOxyz(q){const L=[q.xr,q.yr,q.zr].map(x=>Math.max(1,Math.round(+x||4))),nl=Math.max(0,+q.nl||0),AO=.6,m=Math.max(nl,1);
 return{verts:{O:[0,0,0]},order:['O'],faces:[],edges:[],label:'Hệ trục Oxyz',nodot:['O'],box:[[-m,-m,-m],L.map(x=>x+AO)],axes:{L,nl,ao:AO,nums:q.nums?1:0,plane:q.pl?1:0,gg:q.gg?1:0}}}
// Mẫu dựng sẵn: id → {n: tên, ps: [[khóa, nhãn, mặc định]…], build(q)}
const SP_PRESETS={
'blank':{n:'Trống (tự dựng từ điểm)',g:'tự do',ps:[],build:()=>({verts:{},order:[],faces:[],edges:[],label:'Hình tự dựng'})},
 'pyr':{n:'Hình chóp',g:'chóp',ps:[['base','Đáy','sq','base'],['h','Chiều cao SH',5],['apex','Chân đường cao','center','apex']],build:q=>spPyramid(q)},
 'prism':{n:'Lăng trụ / hình hộp',g:'trụ',ps:[['base','Đáy','tri-eq','base'],['h','Chiều cao',4],['oblique','Lăng trụ xiên (cạnh bên không ⟂ đáy)',0,'bool'],['ox','Dịch ngang x',1.5],['oy','Dịch sâu y',1]],build:q=>spPrism(q)},
 'frustum':{n:'Hình chóp cụt',g:'chóp',ps:[['base','Đáy','sq','base'],['h','Chiều cao',3],['r','Tỉ lệ đáy trên / đáy dưới',.5]],build:q=>spFrustum(q)},
 'tetra':{n:'Tứ diện đều',g:'chóp',ps:[['a','Cạnh a',4]],build:q=>spTetra(q)},
 'tetra-ort':{n:'Tứ diện vuông OABC',g:'chóp',ps:[['a','OA',4],['b','OB',3],['c','OC',5]],build:q=>spTetraOrt(q)},
 'free':{n:'Khối tuỳ ý (nhập toạ độ đỉnh)',g:'tự do',ps:[],build:q=>spFree(q)},
 'oxyz':{n:'Hệ trục Oxyz',g:'toạ độ',ps:[['xr','Ox: ghi số đến',4],['yr','Oy: ghi số đến',4],['zr','Oz: ghi số đến',4],['nl','Nửa trục âm dài',1.5],['nums','Ghi số trên trục',1,'flag'],['pl','Tô mặt phẳng Oxy',1,'flag'],['gg','Màu trục như GeoGebra',1,'flag']],build:q=>spOxyz(q)}
};
// tham số hiệu lực: mặc định của mẫu + của đáy, ghi đè bằng q
function spSpec(id,q){const pr=SP_PRESETS[id],o=Object.assign({},q);for(const[k,,d]of pr.ps)if(o[k]===undefined)o[k]=d;
 if(id=='pyr'||id=='prism'||id=='frustum'){const b=SP_BASES[o.base]||SP_BASES.sq;for(const[k,,d]of b.p)if(o[k]===undefined)o[k]=d}return o}
const spMake=(id,q)=>SP_PRESETS[id].build(spSpec(id,q));
// ===== Hình học không gian: mặt phẳng, nét khuất, thiết diện =====
const SP_EPS=1e-9;
// Mặt phẳng qua ba điểm: {n: pháp tuyến đơn vị, d: n·p = d}
function spPlane(p,q,r){const n=v3.norm(v3.cross(v3.sub(q,p),v3.sub(r,p)));return v3.len(n)<SP_EPS?null:{n,d:v3.dot(n,p)}}
const spSide=(pl,p)=>v3.dot(pl.n,p)-pl.d;
const spFoot=(p,pl)=>v3.sub(p,v3.mul(pl.n,spSide(pl,p)));
function spFootLine(p,a,b){const d=v3.sub(b,a),t=v3.dot(v3.sub(p,a),d)/v3.dot(d,d);return v3.add(a,v3.mul(d,t))}
function spLinePlane(a,b,pl){const d=v3.sub(b,a),den=v3.dot(pl.n,d);if(Math.abs(den)<SP_EPS)return null;const t=(pl.d-v3.dot(pl.n,a))/den;return v3.add(a,v3.mul(d,t))}
// Khối lồi: mặt phẳng (pháp tuyến ra ngoài) của từng mặt, để thử nhìn thấy / bị che
function spFacePlanes(S){return S.faces.map(f=>{const p=f.map(n=>S.verts[n]);let nr=[0,0,0];for(let i=1;i+1<p.length;i++)nr=v3.add(nr,v3.cross(v3.sub(p[i],p[0]),v3.sub(p[i+1],p[0])));nr=v3.norm(nr);return{n:nr,d:v3.dot(nr,p[0]),f}})}
// Tia xuất phát từ p theo hướng v (về phía người nhìn) cắt khối trên đoạn [lo, hi]
function spRay(FP,p,v){let lo=-Infinity,hi=Infinity;for(const{n,d}of FP){const f=v3.dot(n,p)-d,g=v3.dot(n,v);if(Math.abs(g)<1e-12){if(f>1e-7)return null;continue}const t=-f/g;if(g>0)hi=Math.min(hi,t);else lo=Math.max(lo,t)}return lo<hi-1e-9?[lo,hi]:null}
// Điểm p bị che bởi khối (hoặc nằm bên trong / trên mặt khuất)?
function spHidden(FP,p,v){const t=B=>{if(!B.length)return false;const r=spRay(B,p,v);return !!r&&r[1]>1e-7&&r[1]-r[0]>1e-7};return t(FP)||(FP.more||[]).some(t)}
// Đoạn ab → các đoạn con liền (hidden: true/false), cắt chính xác tại chỗ đổi trạng thái (chia đôi)
function spPieces(FP,a,b,v,N=64){const at=t=>v3.lerp(a,b,t),hid=t=>spHidden(FP,at(t),v);let out=[],t0=0,h0=hid(0);
 for(let i=1;i<=N;i++){const t1=i/N,h1=hid(t1);if(h1!=h0){let lo=t0,hi=t1;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(hid(m)==h0)lo=m;else hi=m}const tm=(lo+hi)/2;out.push({t0,t1:tm,hidden:h0});t0=tm;h0=h1}}
 out.push({t0,t1:1,hidden:h0});// nối các đoạn quá ngắn / cùng trạng thái
 const m=[];for(const s of out){if(s.t1-s.t0<1e-7)continue;const l=m[m.length-1];if(l&&l.hidden==s.hidden)l.t1=s.t1;else m.push({...s})}
 if(!m.length)m.push({t0:0,t1:1,hidden:h0});
 return m.map(s=>({a:at(s.t0),b:at(s.t1),hidden:s.hidden}))}
// Thiết diện: mặt phẳng pl cắt khối lồi → đa giác (các đỉnh 3D, xếp theo vòng) hoặc null
function spSection(S,pl){const pts=[],V=S.verts,key=p=>p.map(x=>x.toFixed(6)).join(',');const seen=new Set(),add=p=>{const k=key(p);if(!seen.has(k)){seen.add(k);pts.push(p)}};
 for(const n of S.order)if(Math.abs(spSide(pl,V[n]))<1e-8)add(V[n]);
 for(const[a,b]of S.edges){const sa=spSide(pl,V[a]),sb=spSide(pl,V[b]);if(sa*sb<-1e-12){const t=sa/(sa-sb);add(v3.lerp(V[a],V[b],t))}}
 if(pts.length<3)return null;const c=v3.cen(pts),e1=v3.norm(v3.sub(pts[0],c)),e2=v3.cross(pl.n,e1);
 return pts.map(p=>({p,a:Math.atan2(v3.dot(v3.sub(p,c),e2),v3.dot(v3.sub(p,c),e1))})).sort((x,y)=>x.a-y.a).map(x=>x.p)}
const spPolyArea=P=>{let s=[0,0,0];for(let i=1;i+1<P.length;i++)s=v3.add(s,v3.cross(v3.sub(P[i],P[0]),v3.sub(P[i+1],P[0])));return v3.len(s)/2};
const spVol=S=>{const c=v3.cen(S.order.map(n=>S.verts[n]));let s=0;for(const f of S.faces){const p=f.map(n=>S.verts[n]);for(let i=1;i+1<p.length;i++)s+=Math.abs(v3.dot(v3.sub(p[0],c),v3.cross(v3.sub(p[i],c),v3.sub(p[i+1],c))))/6}return s};
const spAngle=(p,q,r)=>{const a=v3.sub(p,q),b=v3.sub(r,q),c=v3.dot(a,b)/(v3.len(a)*v3.len(b));return Math.acos(Math.max(-1,Math.min(1,c)))/D2R};

// ===== Bao lồi: khối đa diện lồi bất kì từ tập điểm =====
// Duyệt mọi bộ ba điểm; mặt phẳng nào có mọi điểm còn lại nằm một phía là một mặt của bao lồi. Trả về mặt (chỉ số điểm, ngược chiều kim đồng hồ nhìn từ ngoài) hoặc null nếu mọi điểm đồng phẳng.
function spHull(P){const n=P.length,eps=1e-7,planes=[];let allFlat=true;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){let nr=v3.cross(v3.sub(P[j],P[i]),v3.sub(P[k],P[i]));if(v3.len(nr)<eps)continue;nr=v3.norm(nr);const d=v3.dot(nr,P[i]);let pos=0,neg=0;
  for(let m=0;m<n;m++){const s=v3.dot(nr,P[m])-d;if(s>eps)pos++;else if(s<-eps)neg++;if(pos&&neg)break}
  if(pos&&neg)continue;if(!pos&&!neg)continue;allFlat=false;
  let N=nr,D=d;if(pos){N=v3.mul(nr,-1);D=-d}
  if(planes.some(p=>v3.dot(p.n,N)>1-1e-9&&Math.abs(p.d-D)<1e-7))continue;
  const idx=[];for(let m=0;m<n;m++)if(Math.abs(v3.dot(N,P[m])-D)<eps)idx.push(m);planes.push({n:N,d:D,idx})}
 if(allFlat||planes.length<4)return null;
 return planes.map(({n:N,idx})=>{const c=v3.cen(idx.map(m=>P[m])),e1=v3.norm(v3.sub(P[idx[0]],c)),e2=v3.cross(N,e1);
  return idx.map(m=>({m,a:Math.atan2(v3.dot(v3.sub(P[m],c),e2),v3.dot(v3.sub(P[m],c),e1))})).sort((a,b)=>a.a-b.a).map(x=>x.m)})}
// ===== Phép dựng: hàm hỗ trợ cho Line, Plane, Perp, PerpLine, Skew, LPAngle, Dihedral =====
const spNear=(a,b,e=1e-7)=>Math.abs(a[0]-b[0])<e&&Math.abs(a[1]-b[1])<e&&Math.abs(a[2]-b[2])<e;
// Khung hộp để cắt mặt phẳng theo phương trình: khung của hệ trục, hoặc hộp bao các đỉnh nới 30%
function spBoxOf(S){if(S.box)return S.box;const P=S.order.length?S.order.map(n=>S.verts[n]):(S.cloud||[]);if(!P.length)return[[-1,-1,-1],[1,1,1]];const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of P)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}const m=.3*Math.max(1e-6,v3.dist(lo,hi));return[lo.map(x=>x-m),hi.map(x=>x+m)]}
// Hình hộp chữ nhật từ hai góc đối diện, dạng khối (để dùng spSection)
function spBoxSolid(B){const[l,h]=B,v={},nm=[];let k=0;for(const z of[l[2],h[2]])for(const y of[l[1],h[1]])for(const x of[l[0],h[0]]){const n='b'+(++k);v[n]=[x,y,z];nm.push(n)}
 return spFinish(v,nm,[['b1','b2','b4','b3'],['b5','b6','b8','b7'],['b1','b2','b6','b5'],['b3','b4','b8','b7'],['b1','b3','b7','b5'],['b2','b4','b8','b6']],'hộp')}
// Phương trình mặt phẳng ax+by+cz=d. Hệ số lấy bằng cách thay biến x, y, z bằng (1) rồi đọc phần còn lại như một số (nhân ngầm, phân số, √, π đều dùng được).
function spEq(src){const s=String(src).replace(/\s+/g,'').replace(/−/g,'-').toLowerCase(),parts=s.split('=');if(parts.length!=2||!parts[0]||!parts[1])throw new Error('Phương trình mặt phẳng có dạng 2x+y-z=3');
 const side=t=>{const co=[0,0,0],terms=[];let k=0,cur='',dep=0;for(const ch of t){if(ch=='(')dep++;if(ch==')')dep--;if((ch=='+'||ch=='-')&&dep==0&&cur&&!/[*/^(]$/.test(cur)){terms.push(cur);cur=ch}else cur+=ch}if(cur)terms.push(cur);
  for(const tm of terms){const vs=tm.match(/[xyz]/g)||[];if(vs.length>1)throw new Error('Mỗi số hạng chỉ chứa một biến x, y hoặc z (gặp "'+tm+'")');if(vs.length==1)co['xyz'.indexOf(vs[0])]+=spNum(tm.replace(vs[0],'(1)'));else k+=spNum(tm)}return{co,k}};
 const l=side(parts[0]),r=side(parts[1]);return{a:l.co[0]-r.co[0],b:l.co[1]-r.co[1],c:l.co[2]-r.co[2],d:r.k-l.k}}
// Dạng chữ của phương trình: 2x + y − z = 3
function spEqText(e){const t=[];[[e.a,'x'],[e.b,'y'],[e.c,'z']].forEach(([k,v])=>{if(Math.abs(k)<1e-12)return;const a=Math.abs(k),c=Math.abs(a-1)<1e-12?'':(+a.toFixed(4)).toString();t.push((k<0?(t.length?' − ':'−'):(t.length?' + ':''))+c+v)});return t.join('')+' = '+(+e.d.toFixed(4))}
// "Cỡ" của khối (đường chéo hộp bao các đỉnh): để kéo dài đường thẳng, vẽ mảnh mặt phẳng vừa đủ nhìn
function spDiam(S){if(S.box)return v3.dist(S.box[0],S.box[1]);const P=S.order.map(n=>S.verts[n]);if(!P.length)return 1;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of P)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}return Math.max(1e-6,v3.dist(lo,hi))}
// Đường thẳng PQ kéo dài hai phía, mỗi phía thêm 0,3 × max(|PQ|, nửa cỡ khối): trả [đầu, cuối]
function spExtendLine(S,P,Q){const d=v3.sub(Q,P),L=v3.len(d),e=.3*Math.max(L,.5*spDiam(S))/L;return[v3.sub(P,v3.mul(d,e)),v3.add(Q,v3.mul(d,e))]}
// Một mảnh mặt phẳng pl: hình chữ nhật (trong mặt phẳng, cạnh đầu song song P0P1) phủ các điểm pts và rộng thêm một lề
function spPatch(S,pts,pl){const o=pts[0],e1=v3.norm(v3.sub(pts[1],o)),e2=v3.cross(pl.n,e1),xy=pts.map(p=>{const r=v3.sub(p,o);return[v3.dot(r,e1),v3.dot(r,e2)]}),xs=xy.map(a=>a[0]),ys=xy.map(a=>a[1]);
 let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const m=.3*Math.max(x1-x0,y1-y0,.4*spDiam(S));x0-=m;x1+=m;y0-=m;y1+=m;
 return[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>v3.add(o,v3.add(v3.mul(e1,x),v3.mul(e2,y))))}
// Đoạn ab có phải đúng một cạnh của khối? (cạnh đó đã được vẽ rồi, không vẽ chồng lên)
const spIsEdge=(S,a,b)=>S.edges.some(([p,q])=>{const P=S.verts[p],Q=S.verts[q];return spNear(P,a)&&spNear(Q,b)||spNear(P,b)&&spNear(Q,a)});
// Đoạn cần vẽ thêm (mảng 0 hoặc 1 phần tử): bỏ nếu quá ngắn hoặc trùng cạnh khối; role riêng nếu có
const spNewSeg=(S,a,b,role)=>v3.dist(a,b)<1e-7||spIsEdge(S,a,b)?[]:[role?{a,b,role}:{a,b}];
// Điểm X nằm trên đường thẳng AB nhưng ngoài đoạn AB: nét kéo dài (mảnh, đứt) từ đầu gần nhất tới X
function spReach(S,A,B,X){const d=v3.sub(B,A),t=v3.dot(v3.sub(X,A),d)/v3.dot(d,d);return t>=-1e-9&&t<=1+1e-9?[]:spNewSeg(S,t<0?A:B,X,'them')}
// Điểm gần h nhất trong pts nhưng không trùng h (để dấu vuông góc quay về phía một nét có thật); null nếu không có
const spNearest=(h,pts)=>pts.reduce((m,x)=>v3.dist(h,x)>1e-7&&(!m||v3.dist(h,x)<v3.dist(h,m))?x:m,null);
// Hạ đường vuông góc từ P xuống chân H: {p:H, val:|PH|, segs, ras}; ref = các điểm xác định mặt/đường chứa H (để quay dấu vuông), extra = nét kéo dài
function spDrop(S,P,H,ref,extra){const val=v3.dist(P,H),r={p:H,val,segs:[...extra],ras:[]};if(val<1e-7)return r;
 r.segs.unshift(...spNewSeg(S,P,H));const nb=spNearest(H,ref);if(nb)r.ras.push({p:H,a:P,b:nb});return r}
// Góc giữa đường thẳng (hướng u) và mặt phẳng pl, độ, trong [0, 90]; dùng atan2 để chính xác cả khi gần 0° hoặc 90°
const spLineAngle=(u,pl)=>{const w=v3.norm(u);return Math.atan2(Math.abs(v3.dot(pl.n,w)),v3.len(v3.cross(pl.n,w)))/D2R};
// Góc giữa hai vectơ, độ, trong [0, 180], chính xác cả khi gần 0° hoặc 180°
const spVecAngle=(u,w)=>Math.atan2(v3.len(v3.cross(u,w)),v3.dot(u,w))/D2R;
// Điểm cắt nhau gần nhất của hai đường thẳng chéo nhau AB và CD: {m: trên AB, n: trên CD, d: khoảng cách} hoặc null nếu song song
function spSkew(A,B,C,D){const d1=v3.sub(B,A),d2=v3.sub(D,C),r=v3.sub(A,C),a=v3.dot(d1,d1),b=v3.dot(d1,d2),c=v3.dot(d2,d2),d=v3.dot(d1,r),e=v3.dot(d2,r),den=a*c-b*b;if(Math.abs(den)<1e-12*Math.max(1,a*c))return null;
 const s=(b*e-c*d)/den,t=(a*e-b*d)/den,m=v3.add(A,v3.mul(d1,s)),n=v3.add(C,v3.mul(d2,t));return{m,n,d:v3.dist(m,n)}}
// ===== Mô hình tài liệu hình không gian: khối + các đối tượng định nghĩa bằng lệnh =====
// Lệnh (không phân biệt hoa thường): A=(x,y,z) · Midpoint(P,Q) · Point(P,Q,t) · Centroid(P,Q,R…) · Foot(P,Q,R,S) mặt phẳng / Foot(P,Q,R) đường thẳng
//   Intersect(P,Q,R,S,T) đường PQ cắt mặt phẳng RST · Segment(P,Q) · Polygon(P,Q,R…) · Section(P,Q,R) thiết diện · RightAngle(P,Q,R) · Angle(P,Q,R)
//   Dist(P,Q) · Dist(P,Q,R) điểm tới đường thẳng · Dist(P,Q,R,S) điểm tới mặt phẳng
// Phép dựng (thêm ở phiên 5): Line(P,Q) đường thẳng · Plane(P,Q,R) mặt phẳng (một mảnh) · Translate(P,Q,R) điểm P+QR
//   Perp(P,Q,R,S) chân đường vuông góc từ P xuống (QRS) kèm đoạn và dấu ⟂ · PerpLine(P,Q,R) từ P xuống đường QR
//   Skew(A,B,C,D) đoạn vuông góc chung và khoảng cách của AB, CD · LPAngle(P,Q,R,S,T) góc giữa đường PQ và mặt (RST)
//   Dihedral(A,B,C,D) góc nhị diện cạnh AB giữa (ABC) và (ABD)
// Kết quả it.r của phép dựng có thể có: p (điểm tạo ra), val/deg (số đo), aux (điểm phụ, toạ độ), segs (đoạn vẽ thêm, role riêng nếu có),
//   ras (dấu vuông góc {p,a,b}), arc (cung góc {p,a,b,deg}). Điểm phụ được đặt tên ở spCompute → it.auxPts [{n,p,dup}], it.ns giữ tên qua các lần tính.
const SPD={preset:'pyr',q:{base:'sq',a:4,h:5,apex:'center'},view:{mode:'obl',alpha:45,k:.5,az:-32,el:24},items:[],nid:1,opt:{hidden:1,vlab:1,ulab:1,fill:1}};
// bộ đọc biểu thức số an toàn (không dùng eval): + - * / ^ ( ) π pi sqrt sin cos tan abs, nhân ngầm 2pi, 3sqrt(2)
function spNum(s){const t=String(s).replace(/√/g,'sqrt').replace(/π/g,'pi').replace(/\s+/g,'').toLowerCase().replace(',','.');let i=0;
 const peek=()=>t[i],isD=c=>c>='0'&&c<='9'||c=='.';
 function pr(){let v=un();while(i<t.length&&(peek()=='+'||peek()=='-')){const o=t[i++],r=un();v=o=='+'?v+r:v-r}return v}
 function un(){if(peek()=='-'){i++;return -un()}if(peek()=='+'){i++;return un()}return md()}
 function md(){let v=pw();while(i<t.length){const c=peek();if(c=='*'||c=='/'){i++;const r=pw();v=c=='*'?v*r:v/r}else if(c=='('||/[a-z]/.test(c)||isD(c)){v*=pw()}else break}return v}
 function pw(){let b=at();if(peek()=='^'){i++;let e=sg();return Math.pow(b,e)}return b}
 function sg(){if(peek()=='-'){i++;return -sg()}if(peek()=='+'){i++;return sg()}return pw()}
 function at(){const c=peek();if(c=='-'){i++;return -at()}if(c=='+'){i++;return at()}
  if(c=='('){i++;const v=pr();if(peek()!=')')throw new Error('Thiếu dấu )');i++;return v}
  if(isD(c)){let j=i;while(i<t.length&&isD(t[i]))i++;if(t[i]=='e'&&/[0-9+-]/.test(t[i+1]||'')){i++;if(t[i]=='+'||t[i]=='-')i++;while(i<t.length&&isD(t[i]))i++}const v=parseFloat(t.slice(j,i));if(isNaN(v))throw new Error('Số không hợp lệ');return v}
  if(/[a-z]/.test(c)){let j=i;while(i<t.length&&/[a-z]/.test(t[i]))i++;const w=t.slice(j,i);if(w=='pi')return Math.PI;const f={sqrt:Math.sqrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,abs:Math.abs}[w];if(!f)throw new Error('Không hiểu "'+w+'"');if(peek()!='(')throw new Error('Thiếu ( sau '+w);i++;const v=pr();if(peek()!=')')throw new Error('Thiếu dấu )');i++;return f(v)}
  throw new Error('Biểu thức không hợp lệ')}
 const v=pr();if(i<t.length)throw new Error('Thừa ký tự "'+t.slice(i)+'"');if(!Number.isFinite(v))throw new Error('Kết quả không hữu hạn');return v}
// tách đối số ở mức ngoài cùng
function spSplit(s){const o=[];let d=0,c='';for(const ch of s){if(ch=='(')d++;if(ch==')')d--;if(ch==','&&d==0){o.push(c.trim());c=''}else c+=ch}if(c.trim()||o.length)o.push(c.trim());return o}
const SP_CMDS={ // tên → [số điểm tối thiểu, tối đa, số tham số số, loại kết quả]
net:{pts:[0,0],kind:'curve',h:'Hình khai triển của khối vừa dựng'},
circumcenter:{pts:[3,3],kind:'pt',h:'Tâm đường tròn ngoại tiếp tam giác'},incenter:{pts:[3,3],kind:'pt',h:'Tâm đường tròn nội tiếp tam giác'},orthocenter:{pts:[3,3],kind:'pt',h:'Trực tâm tam giác'},reflectp:{pts:[4,4],kind:'pt',h:'Đối xứng của điểm qua mặt phẳng'},reflectl:{pts:[3,3],kind:'pt',h:'Đối xứng của điểm qua đường thẳng'},reflecto:{pts:[2,2],kind:'pt',h:'Đối xứng của điểm qua điểm'},rotate:{pts:[3,3],nums:1,kind:'pt',h:'Quay điểm quanh đường thẳng AB một góc (độ), theo quy tắc bàn tay phải'},dilate:{pts:[2,2],nums:1,kind:'pt',h:'Vị tự điểm, tâm O, tỉ số k'},intersectl:{pts:[4,4],kind:'pt',h:'Giao điểm của hai đường thẳng cắt nhau'},intersectpp:{pts:[6,6],kind:'line',h:'Giao tuyến của hai mặt phẳng'},linesphere:{pts:[3,3],nums:1,kind:'aux',h:'Giao điểm của đường thẳng và mặt cầu'},planesphere:{pts:[4,4],nums:1,kind:'curve',h:'Đường tròn giao của mặt phẳng và mặt cầu'},spheresphere:{pts:[2,2],nums:2,kind:'curve',h:'Đường tròn giao của hai mặt cầu'},ray:{pts:[2,2],kind:'line',h:'Tia'},vector:{pts:[2,2],kind:'vec',h:'Vectơ AB'},vecfrom:{pts:[3,3],kind:'vec',h:'Vectơ bằng AB đặt tại điểm P'},seglen:{pts:[2,2],nums:1,kind:'seg',h:'Đoạn thẳng có độ dài cho trước trên tia AB'},parallel:{pts:[3,3],kind:'line',h:'Đường thẳng qua P song song AB'},normal:{pts:[4,4],kind:'line',h:'Đường thẳng qua P vuông góc mặt phẳng'},bisector:{pts:[3,3],kind:'line',h:'Đường phân giác của góc AOB'},perpplane:{pts:[3,3],kind:'plane',h:'Mặt phẳng qua P vuông góc đường thẳng AB'},parplane:{pts:[4,4],kind:'plane',h:'Mặt phẳng qua P song song mặt phẳng'},midplane:{pts:[2,2],kind:'plane',h:'Mặt phẳng trung trực của đoạn AB'},regpoly:{pts:[3,3],nums:1,kind:'poly',h:'Đa giác đều có cạnh AB, nằm trong mặt phẳng ABC phía C'},circle3:{pts:[3,3],kind:'curve',h:'Đường tròn qua 3 điểm'},circleaxis:{pts:[3,3],kind:'curve',h:'Đường tròn quanh trục AB đi qua điểm P'},circledir:{pts:[3,3],nums:1,kind:'curve',h:'Đường tròn tâm O bán kính r, nằm trong mặt phẳng vuông góc AB'},arc:{pts:[3,3],kind:'curve',h:'Cung nhỏ AB của đường tròn tâm O'},arc3:{pts:[3,3],kind:'curve',h:'Cung đi qua 3 điểm, từ A tới C qua B'},sector:{pts:[3,3],kind:'curve',h:'Hình quạt tâm O, cung nhỏ AB'},sector3:{pts:[3,3],kind:'curve',h:'Hình quạt của cung đi qua 3 điểm'},ellipse:{pts:[3,3],kind:'curve',h:'Elip có hai tiêu điểm và đi qua một điểm'},hyperbola:{pts:[3,3],kind:'curve',h:'Hypebol có hai tiêu điểm và đi qua một điểm'},parabola:{pts:[3,3],kind:'curve',h:'Parabol có tiêu điểm F và đường chuẩn AB'},pyramidh:{pts:[3,12],nums:1,kind:'solid',h:'Hình chóp đều từ đa giác đáy và chiều cao'},prismh:{pts:[3,12],nums:1,kind:'solid',h:'Lăng trụ đứng từ đa giác đáy và chiều cao'},tetra:{pts:[3,3],kind:'solid',h:'Tứ diện đều cạnh AB, đáy trong mặt phẳng ABC'},cube:{pts:[3,3],kind:'solid',h:'Hình lập phương cạnh AB, đáy trong mặt phẳng ABC'},spherep:{pts:[2,2],kind:'round',h:'Mặt cầu tâm O đi qua điểm P'},surface:{pts:[0,0],kind:'val',h:'Diện tích toàn phần của khối vừa dựng'},
cylinder:{pts:[2,2],nums:1,kind:'round',h:'Hình trụ: tâm hai đáy, bán kính'},cone:{pts:[2,2],nums:1,kind:'round',h:'Hình nón: tâm đáy, đỉnh, bán kính'},sphere:{pts:[1,1],nums:1,kind:'round',h:'Mặt cầu: tâm, bán kính'},
pyramid:{pts:[4,12],kind:'solid',h:'Hình chóp: các điểm đáy theo thứ tự, điểm cuối là đỉnh'},prism:{pts:[4,12],kind:'solid',h:'Lăng trụ: các điểm đáy theo thứ tự, điểm cuối là ảnh của điểm đáy đầu; đỉnh còn lại tự dựng'},volume:{pts:[0,0],kind:'val',h:'Thể tích của khối vừa dựng'},area:{pts:[3,12],kind:'val',h:'Diện tích đa giác phẳng qua các điểm'},slider:{pts:[0,0],nums:3,kind:'par',h:'Tham số kéo được: t=Slider(nhỏ nhất, lớn nhất, giá trị); dùng như Point(A,B,t); bấm Chạy để tự động'},
 midpoint:{pts:[2,2],kind:'pt',h:'Trung điểm của hai điểm'},point:{pts:[2,2],nums:1,kind:'pt',h:'Điểm chia đoạn: P + t(Q−P)'},centroid:{pts:[2,6],kind:'pt',h:'Trọng tâm các điểm'},
 foot:{pts:[3,4],kind:'pt',h:'Hình chiếu vuông góc lên đường thẳng (3 điểm) hoặc mặt phẳng (4 điểm)'},intersect:{pts:[5,5],kind:'pt',h:'Giao điểm đường thẳng PQ và mặt phẳng RST'},
 segment:{pts:[2,2],kind:'seg',h:'Đoạn thẳng'},polygon:{pts:[3,8],kind:'poly',h:'Đường gấp khúc khép kín'},section:{pts:[3,3],kind:'sec',h:'Thiết diện của khối bởi mặt phẳng qua 3 điểm'},
 rightangle:{pts:[3,3],kind:'ra',nm:'RightAngle',h:'Đánh dấu góc vuông tại điểm giữa'},angle:{pts:[3,3],kind:'ang',h:'Góc PQR (độ), vẽ cung'},dist:{pts:[2,4],kind:'val',h:'Khoảng cách: 2 điểm, điểm–đường thẳng (3), điểm–mặt phẳng (4)'},
 line:{pts:[2,2],kind:'line',h:'Đường thẳng qua hai điểm, vẽ kéo dài hai phía'},plane:{pts:[3,3],kind:'plane',h:'Mặt phẳng qua ba điểm, vẽ một mảnh'},
 translate:{pts:[3,3],kind:'pt',h:'Điểm P + QR (dựng đỉnh hình bình hành)'},
 perp:{pts:[4,4],kind:'pt',h:'Chân đường vuông góc hạ từ P xuống mặt phẳng (QRS), kèm đoạn và dấu vuông góc'},
 perpline:{pts:[3,3],kind:'pt',nm:'PerpLine',h:'Chân đường vuông góc hạ từ P xuống đường thẳng QR, kèm đoạn và dấu vuông góc'},
 skew:{pts:[4,4],kind:'cons',h:'Đoạn vuông góc chung và khoảng cách của hai đường thẳng AB và CD (song song: khoảng cách điểm–đường)'},
 lpangle:{pts:[5,5],kind:'cons',nm:'LPAngle',h:'Góc giữa đường thẳng PQ và mặt phẳng (RST), kèm hình chiếu và cung góc'},
 dihedral:{pts:[4,4],kind:'cons',h:'Góc nhị diện cạnh AB giữa hai mặt (ABC) và (ABD)'}};
SP_CMDS.frustum={pts:[2,2],nums:2,kind:'round',nm:'Frustum',h:'Hình nón cụt: tâm đáy dưới A, tâm đáy trên B, hai bán kính r1 (dưới), r2 (trên)'};
SP_CMDS.onplane={pts:[3,3],nums:2,kind:'pt',nm:'OnPlane',h:'Điểm trên mặt phẳng (ABC): A + u·AB + v·AC'};
SP_CMDS.box={pts:[1,1],kind:'box',nm:'Box',h:'Hình hộp toạ độ: hình chiếu của điểm lên các trục và mặt phẳng toạ độ (nét đứt)'};
const SP_ALIAS={planeinter:'intersectpp'}; // tên gọi khác → tên lệnh chính (không hiện trong danh sách gợi ý)
const spCmdName=k=>SP_CMDS[k].nm||k[0].toUpperCase()+k.slice(1);
function spParse(src){src=String(src).trim();if(!src)throw new Error('Lệnh trống');let m,name=null,body=src;
 if(m=/^([A-Za-z][A-Za-z0-9_]*'*)\s*=\s*(.*)$/.exec(src)){name=m[1];body=m[2]}
 if(m=/^\(\s*([^()]*)\s*\)$/.exec(body)){const a=spSplit(m[1]);if(a.length!=3)throw new Error('Toạ độ cần đủ 3 số: (x,y,z)');return{kind:'pt',cmd:'free',name,num:a.map(spNum),pts:[]}}
 m=/^([A-Za-z][A-Za-z0-9]*)\s*\((.*)\)$/.exec(body);if(!m)throw new Error('Không hiểu lệnh. Thử Midpoint(S,A) hoặc Segment(S,C)');
 if(m[1].toLowerCase()=='plane'&&m[2].includes('=')){if(name)throw new Error('Plane không cần đặt tên');return{kind:'plane',cmd:'planeq',name:null,pts:[],num:[],eq:spEq(m[2])}}// Plane(2x+y-z=3): mặt phẳng theo phương trình
 const cmd0=m[1].toLowerCase(),cmd=SP_ALIAS[cmd0]||cmd0,d=SP_CMDS[cmd];if(!d)throw new Error('Chưa có lệnh '+m[1]+'. Có: '+Object.keys(SP_CMDS).map(spCmdName).join(', '));
 const a=m[2].trim()?spSplit(m[2]):[],np=d.nums||0,pts=a.slice(0,a.length-np),nums=a.slice(a.length-np);
 if(a.length<np||pts.length<d.pts[0]||pts.length>d.pts[1])throw new Error(m[1]+' cần '+(d.pts[0]==d.pts[1]?d.pts[0]:d.pts[0]+' đến '+d.pts[1])+' điểm'+(np?' và '+np+' số':''));
 for(const p of pts)if(!/^[A-Za-z][A-Za-z0-9_]*'*$/.test(p))throw new Error('"'+p+'" không phải tên điểm');
 if(d.kind=='par'&&!name)throw new Error('Cần đặt tên: t='+m[1]+'(0,1,0.5)');if(name&&!['pt','par'].includes(d.kind)&&d.kind!='val')throw new Error(m[1]+' không cần đặt tên');
 const raw=nums.map(x=>/^[A-Za-z][A-Za-z0-9_]*$/.test(x)&&!/^(pi|e)$/i.test(x)?{ref:x}:spNum(x));return{kind:d.kind,cmd,name,pts,num:raw.map(x=>x.ref!==undefined?0:x),raw:raw.some(x=>x.ref!==undefined)?raw:null}}
// Tính toàn bộ: dựng khối, rồi từng đối tượng theo thứ tự. Trả về {S, P (tên→điểm), items}
// ===== Bộ dựng hình bổ sung: mọi lệnh là một công cụ; toạ độ tính chính xác =====
const spN3=(a,b,c)=>v3.cross(v3.sub(b,a),v3.sub(c,a)),spUn=(a,b,c)=>v3.norm(spN3(a,b,c)),spCol=(a,b,c)=>v3.len(spN3(a,b,c))<1e-9;
const spBas=n=>{const t=Math.abs(n[2])<.9?[0,0,1]:[1,0,0],e=v3.norm(v3.cross(n,t));return[e,v3.cross(n,e)]};
const spCcen=(A,B,C)=>{const a=v3.sub(B,A),b=v3.sub(C,A),n=v3.cross(a,b),k=2*v3.dot(n,n);if(k<1e-12)return null;return v3.add(A,v3.mul(v3.sub(v3.mul(v3.cross(b,n),v3.dot(a,a)),v3.mul(v3.cross(a,n),v3.dot(b,b))),1/k))};
const spRot=(p,A,B,deg)=>{const k=v3.norm(v3.sub(B,A)),r=v3.sub(p,A),t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return v3.add(A,v3.add(v3.add(v3.mul(r,c),v3.mul(v3.cross(k,r),s)),v3.mul(k,v3.dot(k,r)*(1-c))))};
const spCP=(O,e1,e2,r,t0,t1,n)=>{const o=[];for(let i=0;i<=n;i++){const t=t0+(t1-t0)*i/n;o.push(v3.add(O,v3.add(v3.mul(e1,r*Math.cos(t)),v3.mul(e2,r*Math.sin(t)))))}return o};
const spCircPts=(O,n,A,ang)=>{const a=v3.sub(A,O),r=v3.len(a),e1=v3.mul(a,1/r);return spCP(O,e1,v3.cross(n,e1),r,0,ang,Math.max(8,Math.ceil(96*Math.abs(ang)/(Math.PI*2))))};
const spRegPoly=(A,B,C,n)=>{const e=v3.norm(v3.sub(B,A)),nr=spUn(A,B,C),f=v3.cross(nr,e),s=v3.dist(A,B),R=s/(2*Math.sin(Math.PI/n)),O=v3.add(v3.mid(A,B),v3.mul(f,R*Math.cos(Math.PI/n))),ax=v3.add(O,nr);let p=[A];for(let k=1;k<n;k++)p.push(spRot(A,O,ax,360*k/n));if(v3.dist(p[1],B)>1e-6){p=[A];for(let k=1;k<n;k++)p.push(spRot(A,O,ax,-360*k/n))}return p};
const spArea3=sol=>sol.faces.reduce((s,f)=>s+spPolyArea(f.map(n=>sol.verts[n])),0);
// khai triển đa diện lồi: trải các mặt kề nhau (duyệt theo chiều rộng) vào một mặt phẳng, giữ nguyên độ dài. Kết quả là toạ độ 2D thật, đặt vào mặt phẳng đứng ở spNetEmbed
function spNetPoly(B){const F=B.faces,V=B.verts,f0=F[0].map(n=>V[n]),e0=v3.norm(v3.sub(f0[1],f0[0])),g0=v3.cross(spUn(f0[0],f0[1],f0[2]),e0),loc=p=>{const r=v3.sub(p,f0[0]);return[v3.dot(r,e0),v3.dot(r,g0)]},pos={},done=new Set([0]),q=[0];
F[0].forEach(n=>pos['0:'+n]=loc(V[n]));const cen=i=>{const s=[0,0];F[i].forEach(n=>{s[0]+=pos[i+':'+n][0];s[1]+=pos[i+':'+n][1]});return[s[0]/F[i].length,s[1]/F[i].length]};
while(q.length){const i=q.shift();for(let j=0;j<F.length;j++){if(done.has(j))continue;const sh=F[i].filter(n=>F[j].includes(n));if(sh.length!=2)continue;const[u,v]=sh,U2=pos[i+':'+u],V2=pos[i+':'+v],L=Math.hypot(V2[0]-U2[0],V2[1]-U2[1]),e2=[(V2[0]-U2[0])/L,(V2[1]-U2[1])/L],ci=cen(i);let n2=[-e2[1],e2[0]];if((ci[0]-U2[0])*n2[0]+(ci[1]-U2[1])*n2[1]>0)n2=[-n2[0],-n2[1]];const ee=v3.norm(v3.sub(V[v],V[u]));for(const w of F[j]){const r=v3.sub(V[w],V[u]),t=v3.dot(r,ee),s=v3.len(v3.sub(r,v3.mul(ee,t)));pos[j+':'+w]=[U2[0]+e2[0]*t+n2[0]*s,U2[1]+e2[1]*t+n2[1]*s]}done.add(j);q.push(j)}}
const all=[];F.forEach((f,j)=>{if(done.has(j))all.push(f.map(n=>pos[j+':'+n]))});
return{polys:all,val:spArea3(B),lbl:'diện tích toàn phần',msg:'hình khai triển'+(done.size<F.length?' (chưa đủ mặt)':'')}}
function spNetRound(R){const{kind,r,h}=R,T=Math.PI*2,circ=(cx,cy)=>{const o=[];for(let i=0;i<=72;i++){const t=T*i/72;o.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return o};
if(kind=='cylinder'){const W=T*r;return{polys:[[[0,0],[W,0],[W,h],[0,h]]],curves:[circ(W/2,-r),circ(W/2,h+r)],val:T*r*(h+r),lbl:'diện tích toàn phần',msg:'hình khai triển hình trụ'}}
if(kind=='frustum'){const rb=Math.max(r,R.r2),rs=Math.min(r,R.r2),sl=Math.hypot(h,rb-rs),L2=sl*rb/(rb-rs),L1=L2-sl,th=T*rb/L2,ar=q=>{const o=[];for(let i=0;i<=72;i++){const a=Math.PI/2-th/2+th*i/72;o.push([q*Math.cos(a),q*Math.sin(a)])}return o},
  cc=(cx,cy,q)=>{const o=[];for(let i=0;i<=72;i++){const a=T*i/72;o.push([cx+q*Math.cos(a),cy+q*Math.sin(a)])}return o},ao=ar(L2),ai=ar(L1);
 return{curves:[ao,ai,cc(0,L2+rb,rb),cc(0,L1-rs,rs)],segs:[{a:ai[0],b:ao[0]},{a:ai[72],b:ao[72]}],fillpoly:[...ao,...ai.slice().reverse()],val:Math.PI*(r*r+R.r2*R.r2)+Math.PI*(r+R.r2)*sl,lbl:'diện tích toàn phần',msg:'hình khai triển hình nón cụt'}}
const l=Math.hypot(h,r),th=T*r/l,arc=[];for(let i=0;i<=72;i++){const a=Math.PI/2-th/2+th*i/72;arc.push([l*Math.cos(a),l*Math.sin(a)])}
return{curves:[arc,circ(0,l+r)],segs:[{a:[0,0],b:arc[0]},{a:[0,0],b:arc[72]}],fillpoly:[[0,0],...arc],val:Math.PI*r*(l+r),lbl:'diện tích toàn phần',msg:'hình khai triển hình nón'}}
// đặt hình khai triển vào mặt phẳng đứng y = y0 (mặt phẳng xOz): phép chiếu SGK giữ nguyên hình dạng và kích thước ở mặt phẳng này
function spNetEmbed(R,X0,y0,z0){const pts=[...(R.polys||[]).flat(),...(R.curves||[]).flat(),...(R.segs||[]).flatMap(s=>[s.a,s.b]),...(R.fillpoly||[])],mx=Math.min(...pts.map(p=>p[0])),my=Math.min(...pts.map(p=>p[1])),w=Math.max(...pts.map(p=>p[0]))-mx,E=p=>[X0+p[0]-mx,y0,z0+p[1]-my],o={val:R.val,lbl:R.lbl,msg:R.msg,w};
if(R.polys)o.polys=R.polys.map(pg=>pg.map(E));if(R.curves)o.curves=R.curves.map(pl=>pl.map(E));if(R.segs)o.segs=R.segs.map(s=>({a:E(s.a),b:E(s.b)}));if(R.fillpoly)o.fillpoly=R.fillpoly.map(E);return o}
function spCompute(D){D=D||SPD;const S=spMake(D.preset,D.q),P=Object.assign({},S.verts),FP=spFacePlanes(S),used=new Set(Object.keys(P)),bodies=[],N={},H=()=>S.order.length?S:{verts:P,order:Object.keys(P),edges:[],faces:[]};let lastV=S.faces.length?spVol(S):null,lastA=S.faces.length?spArea3(S):null,lastNet=S.faces.length?S:null,netX=-1e9;
 const get=n=>{const p=P[n];if(!p)throw new Error('Chưa có điểm '+n);return p},fmt=x=>(+x.toFixed(4)).toString();
 for(const it of D.items){it.err=null;it.r=null;it.auxPts=[];try{const c=it.c||(it.c=spParse(it.src));if(c.raw)c.num=c.raw.map(x=>x.ref!==undefined?(N[x.ref]!==undefined?N[x.ref]:(()=>{throw new Error('Chưa có tham số '+x.ref)})()):x);const pt=c.pts.map(get);
  switch(c.cmd){
   case'free':it.r={p:c.num.slice()};break;
   case'midpoint':it.r={p:v3.mid(pt[0],pt[1])};break;
   case'point':it.r={p:v3.lerp(pt[0],pt[1],c.num[0])};break;
   case'centroid':it.r={p:v3.cen(pt)};break;
   case'foot':{if(pt.length==4){const pl=spPlane(pt[1],pt[2],pt[3]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');it.r={p:spFoot(pt[0],pl)}}else{if(v3.len(v3.sub(pt[1],pt[2]))<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');it.r={p:spFootLine(pt[0],pt[1],pt[2])}}break}
   case'intersect':{const pl=spPlane(pt[2],pt[3],pt[4]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');const q=spLinePlane(pt[0],pt[1],pl);if(!q)throw new Error('Đường thẳng song song với mặt phẳng');it.r={p:q};break}
   case'segment':it.r={a:pt[0],b:pt[1],len:v3.dist(pt[0],pt[1])};break;
   case'polygon':it.r={pts:pt};break;
   case'section':{const pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm thẳng hàng, không xác định mặt phẳng');const poly=spSection(bodies.length?bodies[bodies.length-1]:S,pl);if(!poly)throw new Error('Mặt phẳng không cắt khối');it.r={poly,area:spPolyArea(poly)};break}
   case'rightangle':{const a=v3.sub(pt[0],pt[1]),b=v3.sub(pt[2],pt[1]);if(Math.abs(v3.dot(v3.norm(a),v3.norm(b)))>1e-6)throw new Error('Góc này không vuông ('+fmt(spAngle(pt[0],pt[1],pt[2]))+'°)');it.r={p:pt[1],a:pt[0],b:pt[2]};break}
   case'angle':it.r={p:pt[1],a:pt[0],b:pt[2],deg:spAngle(pt[0],pt[1],pt[2])};break;
   case'dist':{let d;if(pt.length==2)d=v3.dist(pt[0],pt[1]);else if(pt.length==3)d=v3.dist(pt[0],spFootLine(pt[0],pt[1],pt[2]));else{const pl=spPlane(pt[1],pt[2],pt[3]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');d=Math.abs(spSide(pl,pt[0]))}it.r={val:d};break}
   case'translate':it.r={p:v3.add(pt[0],v3.sub(pt[2],pt[1]))};break;
   case'line':{if(v3.dist(pt[0],pt[1])<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');const[e0,e1]=spExtendLine(H(),pt[0],pt[1]);it.r={a:e0,b:e1};break}
   case'plane':{const pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm thẳng hàng, không xác định mặt phẳng');it.r={poly:spPatch(H(),pt,pl)};break}
   case'perp':{const pl=spPlane(pt[1],pt[2],pt[3]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');it.r=spDrop(H(),pt[0],spFoot(pt[0],pl),[pt[1],pt[2],pt[3]],[]);break}
   case'perpline':{if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');const Hf=spFootLine(pt[0],pt[1],pt[2]);it.r=spDrop(H(),pt[0],Hf,[pt[1],pt[2]],spReach(H(),pt[1],pt[2],Hf));break}
   case'skew':{const[p0,p1,p2,p3]=pt;if(v3.dist(p0,p1)<1e-9||v3.dist(p2,p3)<1e-9)throw new Error('Mỗi đường thẳng cần 2 điểm khác nhau');const k=spSkew(p0,p1,p2,p3);
    if(k){if(k.d<1e-7)throw new Error('Hai đường thẳng cắt nhau, khoảng cách bằng 0');
     const ra=(h,a,b,o)=>{const nb=spNearest(h,[a,b]);return nb?[{p:h,a:o,b:nb}]:[]};
     it.r={val:k.d,aux:[k.m,k.n],segs:[...spNewSeg(H(),k.m,k.n),...spReach(H(),p0,p1,k.m),...spReach(H(),p2,p3,k.n)],ras:[...ra(k.m,p0,p1,k.n),...ra(k.n,p2,p3,k.m)]}}
    else{const f=spFootLine(p0,p2,p3),h=v3.dist(p0,f);if(h<1e-7)throw new Error('Hai đường thẳng trùng nhau');const nb=spNearest(f,[p2,p3]);
     it.r={val:h,par:1,aux:[f],segs:[...spNewSeg(H(),p0,f),...spReach(H(),p2,p3,f)],ras:nb?[{p:f,a:p0,b:nb}]:[]}}
    break}
   case'lpangle':{const[p0,p1,p2,p3,p4]=pt,pl=spPlane(p2,p3,p4);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');if(v3.dist(p0,p1)<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');
    const deg=spLineAngle(v3.sub(p1,p0),pl);
    if(deg<1e-7){it.r={deg:0,par:1};break}// song song hoặc nằm trong mặt phẳng: góc 0°, không có giao điểm để dựng
    const o=spLinePlane(p0,p1,pl),e=Math.abs(spSide(pl,p0))>=Math.abs(spSide(pl,p1))?p0:p1,h=spFoot(e,pl);// e: đầu xa mặt phẳng hơn của PQ; h: hình chiếu của e
    if(deg>90-1e-7){const nb=spNearest(o,[p2,p3,p4]);it.r={deg:90,perp:1,aux:[o],segs:[...spNewSeg(H(),o,e)],ras:nb?[{p:o,a:e,b:nb}]:[]};break}
    it.r={deg,aux:[o,h],segs:[...spNewSeg(H(),o,e),...spNewSeg(H(),o,h),...spNewSeg(H(),e,h)],ras:[{p:h,a:e,b:o}],arc:{p:o,a:e,b:h,deg}};break}
   case'slider':{const lo=c.num[0],hi=c.num[1],v0=c.num[2];if(!(hi>lo))throw new Error('Slider cần nhỏ nhất < lớn nhất');const v=it.v==null?v0:Math.min(hi,Math.max(lo,it.v));N[c.name]=v;it.n=c.name;it.r={val:v,lo,hi};break}
case'pyramid':case'prism':{const nm=c.pts,base=pt.slice(0,-1),pl=spPlane(base[0],base[1],base[2]);if(!pl)throw new Error('Ba điểm đầu của đáy thẳng hàng');
if(base.some(q=>Math.abs(spSide(pl,q))>1e-6))throw new Error('Các điểm đáy không cùng một mặt phẳng');
const top=pt[pt.length-1];if(Math.abs(spSide(pl,top))<1e-9)throw new Error('Đỉnh nằm trong mặt phẳng đáy');
const bn=nm.slice(0,-1),an=nm[nm.length-1];
if(c.cmd=='pyramid'){const verts={};nm.forEach((n,i)=>verts[n]=pt[i]);const sol=spFinish(verts,nm,[bn.slice(),...bn.map((n,i)=>[an,n,bn[(i+1)%bn.length]])],'Hình chóp '+an+'.'+bn.join(''));bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;it.r={solid:sol,verts,edges:sol.edges,val:spVol(sol)}}
else{const dv=v3.sub(top,base[0]);it.ns=it.ns||bn.slice(1).map(n=>n+"'");it.r={aux:base.slice(1).map(q=>v3.add(q,dv)),mk:()=>{const tn=[an,...it.auxPts.map(x=>x.n)],tp=[top,...it.auxPts.map(x=>x.p)],verts={};bn.forEach((n,i)=>verts[n]=base[i]);tn.forEach((n,i)=>verts[n]=tp[i]);const k=bn.length,faces=[bn.slice(),tn.slice(),...bn.map((n,i)=>[n,bn[(i+1)%k],tn[(i+1)%k],tn[i]])];const sol=spFinish(verts,[...bn,...tn],faces,'Lăng trụ '+bn.join('')+'.'+tn.join(''));bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;Object.assign(it.r,{solid:sol,verts,edges:sol.edges,val:spVol(sol)})}}}
break}
case'volume':{if(lastV==null)throw new Error('Chưa có khối nào để tính thể tích');it.r={val:lastV};break}
case'cylinder':case'cone':case'sphere':{const rr=c.num[0],isS=c.cmd=='sphere';if(!(rr>0))throw new Error('Bán kính phải dương');const A=pt[0],B=isS?null:pt[1];if(!isS&&v3.len(v3.sub(B,A))<1e-9)throw new Error('Hai điểm trùng nhau');const h=isS?0:v3.len(v3.sub(B,A)),val=isS?4/3*Math.PI*rr**3:Math.PI*rr*rr*h/(c.cmd=='cone'?3:1);lastV=val;lastA=isS?4*Math.PI*rr*rr:c.cmd=='cone'?Math.PI*rr*(Math.hypot(h,rr)+rr):2*Math.PI*rr*(h+rr);lastNet={round:{kind:c.cmd,r:rr,h,A}};it.r={kind:c.cmd,A,B,r:rr,val};break}
case'frustum':{const r1=c.num[0],r2=c.num[1];if(!(r1>0&&r2>0))throw new Error('Hai bán kính phải dương');const A=pt[0],B=pt[1];if(v3.len(v3.sub(B,A))<1e-9)throw new Error('Hai điểm trùng nhau');if(Math.abs(r1-r2)<1e-9)throw new Error('Hai bán kính bằng nhau: đó là hình trụ, hãy dùng Cylinder');
 const h=v3.dist(A,B),l=Math.hypot(h,r1-r2),val=Math.PI*h*(r1*r1+r1*r2+r2*r2)/3;lastV=val;lastA=Math.PI*(r1*r1+r2*r2)+Math.PI*(r1+r2)*l;lastNet={round:{kind:'frustum',r:r1,r2,h,A}};it.r={kind:'frustum',A,B,r:r1,r2,val};break}
case'planeq':{const e=c.eq,nn=[e.a,e.b,e.c],Ln=v3.len(nn);if(Ln<1e-12)throw new Error('Hệ số của x, y, z không được cùng bằng 0');const pl={n:v3.mul(nn,1/Ln),d:e.d/Ln},poly=spSection(spBoxSolid(spBoxOf(H())),pl);if(!poly)throw new Error('Mặt phẳng này nằm ngoài khung vẽ');it.r={poly,pl,eq:e};break}
case'box':{const p=pt[0],Ax=[p[0],0,0],Ay=[0,p[1],0],Az=[0,0,p[2]],Axy=[p[0],p[1],0],Axz=[p[0],0,p[2]],Ayz=[0,p[1],p[2]],segs=[],
      onAxis=(a,b)=>[0,1,2].some(i=>[0,1,2].filter(j=>j!=i).every(j=>Math.abs(a[j])<1e-9&&Math.abs(b[j])<1e-9));
     for(const[a,b]of[[Ax,Axy],[Ax,Axz],[Ay,Axy],[Ay,Ayz],[Az,Axz],[Az,Ayz],[p,Axy],[p,Axz],[p,Ayz]])if(v3.dist(a,b)>1e-7&&!onAxis(a,b)&&!segs.some(s=>spNear(s.a,a)&&spNear(s.b,b)||spNear(s.a,b)&&spNear(s.b,a)))segs.push({a,b,role:'them'});
     if(!segs.length)throw new Error('Điểm nằm trên một trục toạ độ, không có hình hộp để vẽ');it.r={segs,box:1};break}
case'onplane':{if(!spPlane(pt[0],pt[1],pt[2]))throw new Error('Ba điểm A, B, C thẳng hàng, không xác định mặt phẳng');it.r={p:v3.add(pt[0],v3.add(v3.mul(v3.sub(pt[1],pt[0]),c.num[0]),v3.mul(v3.sub(pt[2],pt[0]),c.num[1])))};break}
case'area':{const pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm đầu thẳng hàng');if(pt.some(q=>Math.abs(spSide(pl,q))>1e-6))throw new Error('Các điểm không cùng một mặt phẳng');it.r={val:spPolyArea(pt)};break}
case'circumcenter':{const o=spCcen(pt[0],pt[1],pt[2]);if(!o)throw new Error('Ba điểm thẳng hàng');it.r={p:o};break}
case'incenter':{const[A,B,C]=pt;if(spCol(A,B,C))throw new Error('Ba điểm thẳng hàng');const a=v3.dist(B,C),b=v3.dist(C,A),cc=v3.dist(A,B);it.r={p:v3.mul(v3.add(v3.add(v3.mul(A,a),v3.mul(B,b)),v3.mul(C,cc)),1/(a+b+cc))};break}
case'orthocenter':{const o=spCcen(pt[0],pt[1],pt[2]);if(!o)throw new Error('Ba điểm thẳng hàng');it.r={p:v3.sub(v3.add(v3.add(pt[0],pt[1]),pt[2]),v3.mul(o,2))};break}
case'reflectp':{const pl=spPlane(pt[1],pt[2],pt[3]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');it.r={p:v3.sub(v3.mul(spFoot(pt[0],pl),2),pt[0])};break}
case'reflectl':{if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');it.r={p:v3.sub(v3.mul(spFootLine(pt[0],pt[1],pt[2]),2),pt[0])};break}
case'reflecto':it.r={p:v3.sub(v3.mul(pt[1],2),pt[0])};break;
case'rotate':{if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Trục quay cần 2 điểm khác nhau');it.r={p:spRot(pt[0],pt[1],pt[2],c.num[0])};break}
case'dilate':it.r={p:v3.add(pt[1],v3.mul(v3.sub(pt[0],pt[1]),c.num[0]))};break;
case'intersectl':{const[a,b,cc,d]=pt;if(v3.dist(a,b)<1e-9||v3.dist(cc,d)<1e-9)throw new Error('Mỗi đường thẳng cần 2 điểm khác nhau');const k=spSkew(a,b,cc,d);if(!k)throw new Error('Hai đường thẳng song song');if(k.d>1e-6)throw new Error('Hai đường thẳng chéo nhau (khoảng cách '+fmt(k.d)+')');it.r={p:k.m};break}
case'intersectpp':{const p1=spPlane(pt[0],pt[1],pt[2]),p2=spPlane(pt[3],pt[4],pt[5]);if(!p1||!p2)throw new Error('3 điểm của mặt phẳng thẳng hàng');const dir=v3.cross(p1.n,p2.n),L2=v3.dot(dir,dir);if(L2<1e-12)throw new Error('Hai mặt phẳng song song hoặc trùng nhau');const d1=v3.dot(p1.n,pt[0]),d2=v3.dot(p2.n,pt[3]),x0=v3.mul(v3.add(v3.mul(v3.cross(p2.n,dir),d1),v3.mul(v3.cross(dir,p1.n),d2)),1/L2),[e0,e1]=spExtendLine(H(),x0,v3.add(x0,v3.norm(dir)));it.r={a:e0,b:e1};break}
case'linesphere':{const[a,b,O]=pt,rr=c.num[0];if(!(rr>0))throw new Error('Bán kính phải dương');if(v3.dist(a,b)<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');const d=v3.norm(v3.sub(b,a)),m=v3.sub(a,O),B2=v3.dot(m,d),disc=B2*B2-(v3.dot(m,m)-rr*rr);if(disc<-1e-9)throw new Error('Đường thẳng không cắt mặt cầu');const sq=Math.sqrt(Math.max(0,disc)),p1=v3.add(a,v3.mul(d,-B2-sq)),p2=v3.add(a,v3.mul(d,-B2+sq));it.r={aux:sq<1e-7?[p1]:[p1,p2],msg:sq<1e-7?'tiếp xúc':'cắt tại 2 điểm'};break}
case'planesphere':{const rr=c.num[0],pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');if(!(rr>0))throw new Error('Bán kính phải dương');const f=spFoot(pt[3],pl),d=v3.dist(pt[3],f);if(d>rr+1e-9)throw new Error('Mặt phẳng không cắt mặt cầu');const rc=Math.sqrt(Math.max(0,rr*rr-d*d)),[e1,e2]=spBas(pl.n);it.r={curves:[spCP(f,e1,e2,rc,0,Math.PI*2,96)],val:rc,msg:'đường tròn giao'};break}
case'spheresphere':{const r1=c.num[0],r2=c.num[1],D2=v3.dist(pt[0],pt[1]);if(!(r1>0&&r2>0))throw new Error('Bán kính phải dương');if(D2<1e-9)throw new Error('Hai tâm trùng nhau');if(D2>r1+r2+1e-9||D2<Math.abs(r1-r2)-1e-9)throw new Error('Hai mặt cầu không cắt nhau');const x=(D2*D2+r1*r1-r2*r2)/(2*D2),rc=Math.sqrt(Math.max(0,r1*r1-x*x)),ax=v3.norm(v3.sub(pt[1],pt[0])),[e1,e2]=spBas(ax);it.r={curves:[spCP(v3.add(pt[0],v3.mul(ax,x)),e1,e2,rc,0,Math.PI*2,96)],val:rc,msg:'đường tròn giao'};break}
case'ray':{if(v3.dist(pt[0],pt[1])<1e-9)throw new Error('Tia cần 2 điểm khác nhau');const[e0,e1]=spExtendLine(H(),pt[0],pt[1]);it.r={a:pt[0],b:v3.dot(v3.sub(e1,pt[0]),v3.sub(pt[1],pt[0]))>0?e1:e0};break}
case'vector':{if(v3.dist(pt[0],pt[1])<1e-9)throw new Error('Vectơ cần 2 điểm khác nhau');it.r={a:pt[0],b:pt[1],len:v3.dist(pt[0],pt[1])};break}
case'vecfrom':{const d=v3.sub(pt[2],pt[1]);if(v3.len(d)<1e-9)throw new Error('Vectơ cần 2 điểm khác nhau');it.r={a:pt[0],b:v3.add(pt[0],d),len:v3.len(d)};break}
case'seglen':{const d=c.num[0],u=v3.sub(pt[1],pt[0]);if(v3.len(u)<1e-9)throw new Error('Hai điểm trùng nhau');if(!(d>0))throw new Error('Độ dài phải dương');const Cn=v3.add(pt[0],v3.mul(v3.norm(u),d));it.r={aux:[Cn],a:pt[0],b:Cn,len:d};break}
case'parallel':{if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');const[e0,e1]=spExtendLine(H(),pt[0],v3.add(pt[0],v3.sub(pt[2],pt[1])));it.r={a:e0,b:e1};break}
case'normal':{const pl=spPlane(pt[1],pt[2],pt[3]);if(!pl)throw new Error('3 điểm của mặt phẳng thẳng hàng');const[e0,e1]=spExtendLine(H(),pt[0],v3.add(pt[0],pl.n));it.r={a:e0,b:e1};break}
case'bisector':{const u=v3.add(v3.norm(v3.sub(pt[0],pt[1])),v3.norm(v3.sub(pt[2],pt[1])));if(v3.len(u)<1e-9)throw new Error('Hai tia đối nhau, góc bẹt');const[e0,e1]=spExtendLine(H(),pt[1],v3.add(pt[1],v3.norm(u)));it.r={a:e0,b:e1};break}
case'perpplane':case'parplane':case'midplane':{let P0,n;if(c.cmd=='perpplane'){if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Đường thẳng cần 2 điểm khác nhau');P0=pt[0];n=v3.norm(v3.sub(pt[2],pt[1]))}else if(c.cmd=='parplane'){const p0=spPlane(pt[1],pt[2],pt[3]);if(!p0)throw new Error('3 điểm của mặt phẳng thẳng hàng');P0=pt[0];n=p0.n}else{if(v3.dist(pt[0],pt[1])<1e-9)throw new Error('Hai điểm trùng nhau');P0=v3.mid(pt[0],pt[1]);n=v3.norm(v3.sub(pt[1],pt[0]))}const[e1,e2]=spBas(n),pl=spPlane(P0,v3.add(P0,e1),v3.add(P0,e2));it.r={poly:spPatch(H(),[P0,v3.add(P0,e1)],pl)};break}
case'regpoly':{const n=Math.round(c.num[0]);if(!(n>=3&&n<=24))throw new Error('Số cạnh từ 3 đến 24');if(spCol(pt[0],pt[1],pt[2]))throw new Error('Ba điểm thẳng hàng');const ps=spRegPoly(pt[0],pt[1],pt[2],n);it.r={pts:ps,aux:ps.slice(2)};break}
case'circle3':{const O=spCcen(pt[0],pt[1],pt[2]);if(!O)throw new Error('Ba điểm thẳng hàng');const r=v3.dist(O,pt[0]);it.r={curves:[spCircPts(O,spUn(pt[0],pt[1],pt[2]),pt[0],Math.PI*2)],val:r,msg:'đường tròn'};break}
case'circleaxis':{if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Trục cần 2 điểm khác nhau');const f=spFootLine(pt[0],pt[1],pt[2]),r=v3.dist(pt[0],f);if(r<1e-9)throw new Error('Điểm nằm trên trục');it.r={curves:[spCircPts(f,v3.norm(v3.sub(pt[2],pt[1])),pt[0],Math.PI*2)],val:r,msg:'đường tròn'};break}
case'circledir':{const rr=c.num[0];if(!(rr>0))throw new Error('Bán kính phải dương');if(v3.dist(pt[1],pt[2])<1e-9)throw new Error('Phương cần 2 điểm khác nhau');const n=v3.norm(v3.sub(pt[2],pt[1])),[e1]=spBas(n);it.r={curves:[spCircPts(pt[0],n,v3.add(pt[0],v3.mul(e1,rr)),Math.PI*2)],val:rr,msg:'đường tròn'};break}
case'arc':case'sector':{const[O,A,B]=pt,a=v3.sub(A,O),b=v3.sub(B,O),n0=v3.cross(a,b);if(v3.len(n0)<1e-9||Math.abs(v3.len(a)-v3.len(b))>1e-6*Math.max(1,v3.len(a)))throw new Error('Cần O, A, B không thẳng hàng và OA = OB');const n=v3.norm(n0),ang=Math.atan2(v3.dot(v3.cross(a,b),n),v3.dot(a,b)),r=v3.len(a),ar=spCircPts(O,n,A,ang);it.r=c.cmd=='arc'?{curves:[ar],val:r*ang,lbl:'độ dài cung',msg:'cung nhỏ'}:{curves:[ar],segs:[{a:O,b:A},{a:O,b:B}],fillpoly:[O,...ar],val:r*r*ang/2,lbl:'diện tích',msg:'hình quạt'};break}
case'arc3':case'sector3':{const[A,B,C]=pt,O=spCcen(A,B,C);if(!O)throw new Error('Ba điểm thẳng hàng');const n=spUn(A,B,C),e1=v3.norm(v3.sub(A,O)),e2=v3.cross(n,e1),r=v3.dist(O,A),an=P=>{const q=v3.sub(P,O);let t=Math.atan2(v3.dot(q,e2),v3.dot(q,e1));return t<0?t+Math.PI*2:t},tb=an(B),tc=an(C);let nn=n,sw=tc;if(tb>tc){nn=v3.mul(n,-1);sw=Math.PI*2-tc}const ar=spCircPts(O,nn,A,sw);it.r=c.cmd=='arc3'?{curves:[ar],val:r*sw,lbl:'độ dài cung',msg:'cung'}:{curves:[ar],segs:[{a:O,b:A},{a:O,b:C}],fillpoly:[O,...ar],val:r*r*sw/2,lbl:'diện tích',msg:'hình quạt'};break}
case'ellipse':{const[F1,F2,P]=pt,a=(v3.dist(P,F1)+v3.dist(P,F2))/2,cc=v3.dist(F1,F2)/2;if(cc<1e-9)throw new Error('Hai tiêu điểm trùng nhau');if(spCol(F1,F2,P))throw new Error('Ba điểm thẳng hàng');const b=Math.sqrt(Math.max(0,a*a-cc*cc)),e1=v3.norm(v3.sub(F2,F1)),n=spUn(F1,F2,P),e2=v3.cross(n,e1),O=v3.mid(F1,F2),pts=[];for(let i=0;i<=120;i++){const t=Math.PI*2*i/120;pts.push(v3.add(O,v3.add(v3.mul(e1,a*Math.cos(t)),v3.mul(e2,b*Math.sin(t)))))}it.r={curves:[pts],val:a,lbl:'a',msg:'elip, b = '+fmt(b)};break}
case'hyperbola':{const[F1,F2,P]=pt,a=Math.abs(v3.dist(P,F1)-v3.dist(P,F2))/2,cc=v3.dist(F1,F2)/2;if(cc<1e-9)throw new Error('Hai tiêu điểm trùng nhau');if(spCol(F1,F2,P))throw new Error('Ba điểm thẳng hàng');if(a<1e-9||a>=cc-1e-9)throw new Error('Điểm phải thoả 0 < |PF1 − PF2| < F1F2');const b=Math.sqrt(cc*cc-a*a),e1=v3.norm(v3.sub(F2,F1)),n=spUn(F1,F2,P),e2=v3.cross(n,e1),O=v3.mid(F1,F2),T=Math.log(2*Math.max(3,2.2*cc/a)),br=[];for(const sg of[1,-1]){const pts=[];for(let i=0;i<=80;i++){const t=-T+2*T*i/80;pts.push(v3.add(O,v3.add(v3.mul(e1,sg*a*Math.cosh(t)),v3.mul(e2,b*Math.sinh(t)))))}br.push(pts)}it.r={curves:br,val:a,lbl:'a',msg:'hypebol, b = '+fmt(b)};break}
case'parabola':{const[F,A,B]=pt;if(v3.dist(A,B)<1e-9)throw new Error('Đường chuẩn cần 2 điểm khác nhau');const d=spFootLine(F,A,B),p=v3.dist(F,d);if(p<1e-9)throw new Error('Tiêu điểm nằm trên đường chuẩn');const w=v3.norm(v3.sub(F,d)),t=v3.norm(v3.sub(B,A)),V=v3.mid(F,d),X=Math.max(3*p,.25*spDiam(H())),pts=[];for(let i=0;i<=100;i++){const x=-X+2*X*i/100;pts.push(v3.add(V,v3.add(v3.mul(t,x),v3.mul(w,x*x/(2*p)))))}it.r={curves:[pts],val:p,lbl:'p',msg:'parabol'};break}
case'pyramidh':case'prismh':{const nm=c.pts,base=pt,h=c.num[0],pl=spPlane(base[0],base[1],base[2]);if(!pl)throw new Error('Ba điểm đầu của đáy thẳng hàng');if(base.some(q=>Math.abs(spSide(pl,q))>1e-6))throw new Error('Các điểm đáy không cùng một mặt phẳng');if(!h)throw new Error('Chiều cao phải khác 0');const nr=pl.n[2]<0?v3.mul(pl.n,-1):pl.n,hv=v3.mul(nr,h);
if(c.cmd=='pyramidh'){it.ns=it.ns||['S'];it.r={aux:[v3.add(v3.cen(base),hv)],what:'hình chóp đều',mk:()=>{const x=it.auxPts[0],verts={};nm.forEach((n,i)=>verts[n]=base[i]);verts[x.n]=x.p;const sol=spFinish(verts,[...nm,x.n],[nm.slice(),...nm.map((n,i)=>[x.n,n,nm[(i+1)%nm.length]])],'Hình chóp '+x.n+'.'+nm.join(''));bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;Object.assign(it.r,{solid:sol,verts,edges:sol.edges,val:lastV})}}}
else{it.ns=it.ns||nm.map(n=>n+"'");it.r={aux:base.map(q=>v3.add(q,hv)),what:'lăng trụ đứng',mk:()=>{const tn=it.auxPts.map(x=>x.n),verts={};nm.forEach((n,i)=>{verts[n]=base[i];verts[tn[i]]=it.auxPts[i].p});const k=nm.length,sol=spFinish(verts,[...nm,...tn],[nm.slice(),tn.slice(),...nm.map((n,i)=>[n,nm[(i+1)%k],tn[(i+1)%k],tn[i]])],'Lăng trụ '+nm.join('')+'.'+tn.join(''));bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;Object.assign(it.r,{solid:sol,verts,edges:sol.edges,val:lastV})}}}
break}
case'tetra':{const[A,B,C]=pt,nm=c.pts,L=v3.dist(A,B);if(L<1e-9||spCol(A,B,C))throw new Error('Cần A, B khác nhau và A, B, C không thẳng hàng');const e=v3.norm(v3.sub(B,A)),nr=spUn(A,B,C),T=v3.add(v3.mid(A,B),v3.mul(v3.cross(nr,e),L*Math.sqrt(3)/2)),S2=v3.add(v3.cen([A,B,T]),v3.mul(nr,L*Math.sqrt(2/3)));it.r={aux:[T,S2],what:'tứ diện đều',mk:()=>{const[tn,sn]=it.auxPts.map(x=>x.n),verts={[nm[0]]:A,[nm[1]]:B,[tn]:T,[sn]:S2},sol=spFinish(verts,[nm[0],nm[1],tn,sn],[[nm[0],nm[1],tn],[nm[0],nm[1],sn],[nm[1],tn,sn],[tn,nm[0],sn]],'Tứ diện '+sn+'.'+nm[0]+nm[1]+tn);bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;Object.assign(it.r,{solid:sol,verts,edges:sol.edges,val:lastV})}};break}
case'cube':{const[A,B,C]=pt,nm=c.pts,L=v3.dist(A,B);if(L<1e-9||spCol(A,B,C))throw new Error('Cần A, B khác nhau và A, B, C không thẳng hàng');const nr=spUn(A,B,C),f=v3.mul(v3.cross(nr,v3.norm(v3.sub(B,A))),L),hv=v3.mul(nr,L),Cc=v3.add(B,f),D=v3.add(A,f);it.ns=it.ns||['C','D',"A'","B'","C'","D'"];it.r={aux:[Cc,D,v3.add(A,hv),v3.add(B,hv),v3.add(Cc,hv),v3.add(D,hv)],what:'hình lập phương',mk:()=>{const q=it.auxPts,n=q.map(x=>x.n),verts={[nm[0]]:A,[nm[1]]:B,[n[0]]:q[0].p,[n[1]]:q[1].p,[n[2]]:q[2].p,[n[3]]:q[3].p,[n[4]]:q[4].p,[n[5]]:q[5].p},a=nm[0],b=nm[1],sol=spFinish(verts,[a,b,...n],[[a,b,n[0],n[1]],[n[2],n[3],n[4],n[5]],[a,b,n[3],n[2]],[b,n[0],n[4],n[3]],[n[0],n[1],n[5],n[4]],[n[1],a,n[2],n[5]]],'Hình lập phương');bodies.push(sol);lastV=spVol(sol);lastA=spArea3(sol);lastNet=sol;Object.assign(it.r,{solid:sol,verts,edges:sol.edges,val:lastV})}};break}
case'spherep':{const rr=v3.dist(pt[0],pt[1]);if(rr<1e-9)throw new Error('Hai điểm trùng nhau');lastV=4/3*Math.PI*rr**3;lastA=4*Math.PI*rr*rr;lastNet={round:{kind:'sphere'}};it.r={kind:'sphere',A:pt[0],B:null,r:rr,val:lastV};break}
case'net':{if(!lastNet)throw new Error('Chưa có khối nào để khai triển');if(lastNet.round&&lastNet.round.kind=='sphere')throw new Error('Mặt cầu không khai triển được ra mặt phẳng');const R0=lastNet.round?spNetRound(lastNet.round):spNetPoly(lastNet),vs=Object.values(P),X0=Math.max(netX,...vs.map(p=>p[0]))+2,y0=Math.min(...vs.map(p=>p[1])),z0=Math.min(...vs.map(p=>p[2]));it.r=spNetEmbed(R0,X0,y0,z0);netX=X0+it.r.w+1;break}
case'surface':{if(lastA==null)throw new Error('Chưa có khối nào');it.r={val:lastA};break}
case'dihedral':{const[p0,p1,p2,p3]=pt,nm=c.pts;if(v3.dist(p0,p1)<1e-9)throw new Error('Cạnh của nhị diện cần 2 điểm khác nhau');
    const n=spFootLine(p2,p0,p1),m=spFootLine(p3,p0,p1),u=v3.sub(p2,n),w=v3.sub(p3,m);
    if(v3.len(u)<1e-7)throw new Error('Điểm '+nm[2]+' nằm trên đường thẳng '+nm[0]+nm[1]+', không xác định mặt phẳng ('+nm[0]+nm[1]+nm[2]+')');
    if(v3.len(w)<1e-7)throw new Error('Điểm '+nm[3]+' nằm trên đường thẳng '+nm[0]+nm[1]+', không xác định mặt phẳng ('+nm[0]+nm[1]+nm[3]+')');
    // Đỉnh góc phẳng là m = chân đường vuông góc hạ từ điểm cuối (p3) xuống AB (hợp quy ước sách: điểm "đáng quan tâm" như S gõ sau cùng).
    // Tia thứ nhất m→p3 nằm trong (ABD) và vuông góc AB; tia thứ hai m→t với t = m + u (u = p2 trừ chân của nó) nằm trong (ABC), cũng vuông góc AB.
    const deg=spVecAngle(u,w),t=v3.add(m,u);
    it.r={deg,aux:[m,t],segs:[...spNewSeg(H(),m,p3),...spNewSeg(H(),m,t),...spReach(H(),p0,p1,m)]};
    if(Math.abs(deg-90)<1e-7)it.r.ras=[{p:m,a:p3,b:t}];else if(deg>1e-7&&deg<180-1e-7)it.r.arc={p:m,a:p3,b:t,deg};break}}
  if(c.kind=='pt'&&it.r){const nm=c.name||it.n||spAutoName(used);if(used.has(nm)&&!it.name_ok)throw new Error('Tên '+nm+' đã dùng');it.n=nm;it.name_ok=1;used.add(nm);P[nm]=it.r.p}
  if(it.r&&it.r.aux){it.ns=it.ns||[];// điểm phụ: trùng điểm có sẵn thì dùng lại tên, nếu không thì đặt tên tự động và nhớ trong it.ns
   it.auxPts=it.r.aux.map((p,i)=>{const dn=spFindPt(P,p);if(dn)return{n:dn,p,dup:true};let nm=it.ns[i];if(!nm||used.has(nm))nm=spAutoName(used);it.ns[i]=nm;used.add(nm);P[nm]=p;return{n:nm,p,dup:false}})}
  if(it.r&&it.r.mk)it.r.mk();}catch(e){it.err=e.message}}
 FP.more=bodies.map(spFacePlanes);return{S,P,FP}}
function spFindPt(P,p){for(const k in P)if(spNear(P[k],p))return k;return null}
function spAutoName(used){for(const c of 'MNPQRTUVWXYZEFGHIJKLO'){if(!used.has(c))return c}let i=1;while(used.has('M'+i))i++;return 'M'+i}
// Vai trò nét mặc định: Line, Plane là "dựng thêm"; đoạn, thiết diện, dấu góc, Perp, Skew, góc, nhị diện, khoảng cách là "kết quả"; còn lại "đề bài"
const spDefRole=c=>c.kind=='line'||c.kind=='plane'||c.kind=='box'?'them':['sec','ra','ang','seg','val','cons'].includes(c.kind)||c.cmd=='perp'||c.cmd=='perpline'?'kq':'de';
function spAdd(src){const c=spParse(src),it={id:SPD.nid++,src:String(src).trim(),c,sh:1,role:spDefRole(c),lab:1};
 if(c.name&&c.kind=='pt')it.n=c.name;SPD.items.push(it);const R=spCompute();if(it.err){SPD.items.pop();SPD.nid--;throw new Error(it.err)}return it}
function spRemove(id){const i=SPD.items.findIndex(x=>x.id==id);if(i>=0)SPD.items.splice(i,1)}
// lưu / nạp
const spSave=()=>JSON.stringify({v:1,preset:SPD.preset,q:SPD.q,view:SPD.view,opt:SPD.opt,items:SPD.items.map(i=>({src:i.src,sh:i.sh,role:i.role,lab:i.lab,n:i.n,ns:i.ns,v:i.v}))});
function spLoad(j){const o=typeof j=='string'?JSON.parse(j):j;if(!o||!SP_PRESETS[o.preset])throw new Error('Tệp hình không gian không hợp lệ');SPD.preset=o.preset;SPD.q=o.q||{};SPD.view=Object.assign({mode:'obl',alpha:45,k:.5,az:-32,el:24},o.view);SPD.opt=Object.assign({hidden:1,vlab:1,ulab:1,fill:1},o.opt);SPD.items=[];SPD.nid=1;
 for(const x of o.items||[]){const it={id:SPD.nid++,src:x.src,sh:x.sh??1,role:x.role||'de',lab:x.lab??1};if(x.n)it.n=x.n;if(Array.isArray(x.ns))it.ns=x.ns.slice();if(x.v!=null)it.v=x.v;SPD.items.push(it)}spCompute()}
// ---- hoàn tác cho hình không gian: bản chụp (không kèm góc nhìn) sau mỗi thao tác; xoay và thu phóng không phải là một bước ----
const SPH={stack:[],pos:-1,api:null};
const spSnap=()=>{const o=JSON.parse(spSave());delete o.view;return JSON.stringify(o)};
function spHistUI(){if(typeof GS_CUR!='undefined'&&GS_CUR!='space')return;const u=document.querySelector('#undo'),r=document.querySelector('#redo');if(u)u.disabled=SPH.pos<=0;if(r)r.disabled=SPH.pos>=SPH.stack.length-1}
function spHistInit(){if(SPH.pos<0){SPH.stack=[spSnap()];SPH.pos=0}spHistUI()}
function spHistPush(){if(SPH.pos<0){spHistInit();return}const s=spSnap();if(s===SPH.stack[SPH.pos])return;SPH.stack.length=SPH.pos+1;SPH.stack.push(s);if(SPH.stack.length>200)SPH.stack.shift();SPH.pos=SPH.stack.length-1;spHistUI()}
function spUndo(d){if(SPH.api)SPH.api.flush();spHistInit();const n=SPH.pos+d;if(n<0||n>=SPH.stack.length)return;SPH.pos=n;const v=Object.assign({},SPD.view);spLoad(SPH.stack[n]);SPD.view=v;SPH.stack[n]=spSnap();if(SPH.api){SPH.api.reset();SPH.api.refresh('all')}spHistUI()}
const $=s=>document.querySelector(s),cv=$('#cv'),esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const T={sel:{l:'Chọn',h:'Nhấp để chọn, Ctrl+nhấp để chọn thêm. Kéo nền để dịch hình; giữ chuột phải rồi kéo để chọn cả vùng; nhấp chuột phải để chỉnh.'},
P:{l:'Điểm',n:'',h:'Nhấp để đặt điểm (nhấp lên đường/đường tròn để tạo điểm thuộc nó).'},Seg:{l:'Đoạn',n:'PP'},Line:{l:'Đường thẳng',n:'PP'},Ray:{l:'Tia',n:'PP',h:'Chọn gốc rồi điểm tia đi qua.'},
Circ:{l:'Tròn (tâm, điểm)',n:'PP',h:'Chọn tâm rồi điểm trên đường tròn.'},Circ3:{l:'Tròn 3 điểm',n:'PPP'},Mid:{l:'Trung điểm',n:'PP'},PBis:{l:'Trung trực',n:'PP'},
ABis:{l:'Phân giác',n:'PPP',h:'Chọn điểm đầu, ĐỈNH, điểm cuối.'},Perp:{l:'Vuông góc',n:'PL',h:'Chọn điểm và đường (thứ tự tùy ý).'},Par:{l:'Song song',n:'PL',h:'Chọn điểm và đường (thứ tự tùy ý).'},
Foot:{l:'Chân đường ⟂',n:'PL'},Inter:{l:'Giao điểm',n:'OO',h:'Chọn hai đối tượng.'},On:{l:'Điểm trên ĐT',n:'O'},Poly:{l:'Đa giác',n:'P*',h:'Chọn các đỉnh; nhấp lại đỉnh đầu (hoặc Enter) để đóng.'},
Ang:{l:'Góc',n:'PPP',h:'Chọn điểm đầu, ĐỈNH, điểm cuối. Mặc định đo góc lồi 0–180°; đổi kiểu ở bảng Thuộc tính.'},Len:{l:'Độ dài',n:'PP'},Hide:{l:'Ẩn',n:'',h:'Nhấp đối tượng để ẩn (ẩn không xóa: đối tượng phụ thuộc vẫn sống). Phím H ẩn đối tượng đang chọn; Shift+H hiện lại tất cả.'},
RefL:{l:'Đối xứng qua đường',n:'PL',h:'Chọn điểm và đường thẳng (thứ tự tùy ý).'},RefP:{l:'Đối xứng qua điểm',n:'PP',h:'Chọn điểm cần đối xứng rồi tâm đối xứng.'},Rot:{l:'Quay',n:'PP',h:'Chọn điểm cần quay rồi tâm quay; nhập góc trong hộp thoại.'},Dil:{l:'Vị tự',n:'PP',h:'Chọn điểm rồi tâm vị tự; nhập hệ số trong hộp thoại.'},Tr:{l:'Tịnh tiến',n:'PPP',h:'Chọn điểm cần tịnh tiến, rồi điểm đầu và điểm cuối của vectơ.'},
RegPoly:{l:'Đa giác đều',n:'PP',h:'Chọn hai đỉnh liên tiếp (ngược chiều kim đồng hồ), rồi nhập số đỉnh.'},CTan:{l:'Tiếp tuyến chung',n:'CC',h:'Chọn hai đường tròn.'},Tang:{l:'Tiếp tuyến',n:'PC',h:'Chọn điểm ngoài và đường tròn (thứ tự tùy ý).'},CircR:{l:'Tròn (tâm, bán kính)',n:'P',h:'Nhấp tâm rồi nhập bán kính trong hộp thoại.'},Rel:{l:'Quan hệ',n:'AA',h:'Chọn hai đối tượng để kiểm tra song song, vuông góc, bằng nhau, tiếp xúc, thuộc…'},
Txt:{l:'Chữ',n:'',h:'Nhấp vào chỗ cần chèn chữ; sửa nội dung ở bảng Thuộc tính.'},Slider:{l:'Thanh trượt',n:'',h:'Nhấp để tạo thanh trượt (nằm trong bảng Đại số). Dùng tên nó trong biểu thức hoặc ở ô Góc/Bán kính/Hệ số.'},
Ctr:{l:'Tâm đường tròn',n:'C'},SegL:{l:'Đoạn có độ dài cho trước',n:'P',h:'Nhấp điểm đầu rồi nhập độ dài trong hộp thoại.'},Vec:{l:'Vectơ',n:'PP'},PLn:{l:'Đường gấp khúc',n:'P*',h:'Chọn lần lượt các đỉnh; Enter để kết thúc.'},
Polar:{l:'Đường đối cực',n:'PC'},Loc:{l:'Quỹ tích',n:'PP',h:'Chọn điểm tạo quỹ tích rồi điểm chạy (điểm chạy phải thuộc một đường: dùng “Điểm trên ĐT”).'},
CircC:{l:'Compa',n:'PPP',h:'Chọn hai điểm (độ dài bán kính) rồi tâm.'},Semi:{l:'Nửa đường tròn',n:'PP'},Arc3:{l:'Cung qua 3 điểm',n:'PPP'},ArcC:{l:'Cung (tâm, đầu, cuối)',n:'PPP'},Sect3:{l:'Quạt qua 3 điểm',n:'PPP'},SectC:{l:'Quạt (tâm, đầu, cuối)',n:'PPP'},
Ell:{l:'Elip',n:'PPP',h:'Chọn hai tiêu điểm rồi một điểm nằm trên elip.'},Hyp:{l:'Hypebol',n:'PPP',h:'Chọn hai tiêu điểm rồi một điểm nằm trên hypebol.'},Parab:{l:'Parabol',n:'PL',h:'Chọn tiêu điểm và đường chuẩn.'},
AngS:{l:'Góc cho trước',n:'PP',h:'Chọn điểm đầu rồi đỉnh; nhập số đo trong hộp thoại.'},Area:{l:'Diện tích',n:'G',h:'Chọn một đa giác.'},Slope:{l:'Hệ số góc',n:'L'},Mark:{l:'Đánh dấu bằng nhau',n:'',h:'Nhấp vào đoạn thẳng để đổi dấu: một, hai, ba vạch bằng nhau, rồi một, hai mũi tên song song, rồi bỏ. Nhấp vào góc để đổi số cung (1→2→3).'},Con5:{l:'Conic qua 5 điểm',n:'PPPPP',h:'Chọn 5 điểm.'},RefC:{l:'Đối xứng qua đường tròn',n:'PC',h:'Chọn điểm và đường tròn (nghịch đảo).'},Orth:{l:'Trực tâm',n:'PPP',h:'Chọn ba đỉnh của tam giác.'},Cen:{l:'Trọng tâm',n:'PPP',h:'Chọn ba đỉnh của tam giác.'},Inc:{l:'Tâm nội tiếp',n:'PPP',h:'Chọn ba đỉnh của tam giác.'},Cir:{l:'Tâm ngoại tiếp',n:'PPP',h:'Chọn ba đỉnh của tam giác.'},InCirc:{l:'Đường tròn nội tiếp',n:'PPP',h:'Chọn ba đỉnh của tam giác.'},
Check:{l:'Hộp kiểm',n:'',h:'Nhấp để tạo hộp kiểm; dùng tên nó ở ô “Hiển thị khi” của đối tượng khác.'}};
let G={grid:1,axes:1,nums:1,pi:0,snap:0,dec:2,fs:21,view:{ox:400,oy:300,s:50}},tool='sel',pend=[],sel=null,hist=[],hi=-1,down=null,drag=null,pan=false;
const NAMES={P:'ABCDEFGHIJKLMNOPQRSTUVWXYZ',o:'fghijklmnopqrstuvwxyzabcde'};
let rb=null,hov=[],mw=null,pv=null,rq=0,R=null,ls='',lastE={clientX:0,clientY:0};
const _g=cv.getBoundingClientRect.bind(cv);cv.getBoundingClientRect=()=>R||(R=_g());
// Bấm đúp / kéo trên trang vẽ không bao giờ "bôi đen" chữ (số trên trục, nhãn điểm) như GeoGebra
cv.addEventListener('selectstart',e=>e.preventDefault());
addEventListener('pointerdown',e=>{const tg=e.target;if(tg&&tg.closest&&!tg.closest('input,textarea,select,[contenteditable],dialog,pre,code,#toast,#aout')){const s=getSelection&&getSelection();if(s&&s.rangeCount&&!s.isCollapsed)s.removeAllRanges()}},true);
// SVGP = các phần tử cấp cao nhất của lần vẽ trước (chuỗi + nút DOM); DRGF/RFAST = khung hình này chỉ do kéo gây ra (xem algFast)
let SVGP={els:[],nodes:[]},DRGF=0,RFAST=0,ALGT=0,ALGTO=0;
// sched(1): yêu cầu vẽ lại do kéo (điểm, chữ, nhãn, nền): cấu trúc danh sách không đổi. sched() thường: dựng lại danh sách đầy đủ.
function sched(d){if(d===1){if(!rq)DRGF=1}else DRGF=0;if(!rq)rq=requestAnimationFrame(()=>{rq=0;RFAST=DRGF;DRGF=0;try{render()}finally{RFAST=0}})}
function dpx(o,m){const v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s];if(isL(o)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,box());return c?dseg(m,S(add(o.v.p,mul(o.v.d,c[0]))),S(add(o.v.p,mul(o.v.d,c[1])))):1e9}return Math.abs(len(sub(m,S(o.v.c)))-o.v.r*v.s)}
// Crossing of two path objects under the cursor (GeoGebra/Sketchpad: click a crossing to get its intersection point)
function xptOld(){const r=cv.getBoundingClientRect(),m=[lastE.clientX-r.left,lastE.clientY-r.top],v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s];
 const P=objs.filter(o=>o.v&&o.s.sh!==0&&(isL(o)||isC(o))&&dpx(o,m)<16);let best=null,bd=11;
 for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)for(const k of[0,1]){const q=inter(P[i].v,P[j].v,k);if(q){const d=len(sub(S(q),m));if(d<bd){bd=d;best={a:P[i],b:P[j],k,q}}}}
 return best}
function hover(e){const act=tool!='sel'&&tool!='Hide',x=act?xpt():null;mw=snw(W2(e));pv=null;hov=[];
 if(x){pv=x.q;mw=x.q;hov=[x.a.id,x.b.id];hint(xExists(x.a,x.b,x.k,x.q)?'Giao điểm này đã có.':'Giao điểm của '+x.a.n+' và '+x.b.n+': nhấp để tạo.')}
 else{const h=hit(e);if(h){hov=[h.id];if(act&&isP(h)&&h.v)mw=h.v;hint(h.n+' — '+TN[h.t])}else hint(T[tool].h||T[tool].l)}
 const sg=hov.join()+(pv?pv.join():'')+(pend.length&&act?mw.join():'');if(sg!==ls||(pend.length&&act)){ls=sg;sched(1)}}
// Label direction: the free direction with the largest angular gap from lines, segments, polygon edges and circles at the point
function ldir(o){if(o.s.lo)return Math.atan2(o.s.lo[1],o.s.lo[0])*180/Math.PI;if(o.s.ld!=null)return o.s.ld;const p=o.v,D=[],dg=a=>a*180/Math.PI,tol=1e-6*(1+len(p));
 for(const q of objs){if(!q.v||q.s.sh===0||q===o)continue;
  if(isL(q)){const d=q.v.d,l2=dot(d,d);if(l2<1e-24)continue;const t=dot(sub(p,q.v.p),d)/l2;if(len(sub(p,add(q.v.p,mul(d,t))))>tol)continue;const a=dg(Math.atan2(d[1],d[0]));
   if(q.t=='Seg'&&t<1e-9)D.push(a);else if(q.t=='Seg'&&t>1-1e-9)D.push(a+180);else if(q.t=='Ray'&&t<1e-9)D.push(a);else D.push(a,a+180)}
  else if(isC(q)){const dc=sub(p,q.v.c);if(Math.abs(len(dc)-q.v.r)<tol){const a=dg(Math.atan2(dc[1],dc[0]));D.push(a+180,a+90,a-90)}}
  else if(q.t=='Poly'){const i=q.v.findIndex(x=>len(sub(x,p))<tol);if(i>=0)for(const j of[i-1,i+1]){const n=q.v[(j+q.v.length)%q.v.length];D.push(dg(Math.atan2(n[1]-p[1],n[0]-p[0])))}}}
 let best=45,bs=-1;for(let k=0;k<24;k++){const c=k*15,m=D.length?Math.min(...D.map(a=>Math.abs(((c-a)%360+540)%360-180))):180,sc=m+(k==3?1e-3:0);if(sc>bs){bs=sc;best=c}}return best}
const anc=o=>['west','south west','south','south east','east','north east','north','north west'][Math.round((((ldir(o)%360)+360)%360)/45)%8];
const lp=(o,x,y)=>{if(PV)return pvLabel(o,x,y);const a=ldir(o)*Math.PI/180,c=Math.cos(a),lm=o.s.lm,nx=lm?lm[0]*G.fs:0,ny=lm?lm[1]*G.fs:0;return `x="${(x+15*c+nx).toFixed(2)}" y="${(y-15*Math.sin(a)-ny).toFixed(2)}" text-anchor="${c<-.35?'end':c>.35?'start':'middle'}" dominant-baseline="middle"`};
// Export region = bounding box of the visible content plus a margin (Sketchpad crops white space; GeoGebra exports the whole view)
function cboxObjs(){const pts=[],env=[];for(const o of objs){if(!o.v||o.s.sh===0)continue;if(o.v.pts){if(o.v.k=='ell')o.v.pts.forEach(r=>r.forEach(p=>pts.push(p)));else if(o.t=='Locus')o.v.pts.forEach(r=>r.forEach(p=>pts.push(p)));else if(o.t=='Env')env.push(o);continue}if(o.t=='Fam'){famBox(o,pts);continue}if(o.t=='PLine'){pts.push(...o.v);continue}if(isAr(o)){pts.push([o.v.c[0]-o.v.r,o.v.c[1]-o.v.r],[o.v.c[0]+o.v.r,o.v.c[1]+o.v.r]);continue}if(o.t=='RegOp'){const b=rgBox(o);if(b)pts.push([b[0],b[1]],[b[2],b[3]]);continue}if(o.t=='Txt'||o.t=='Area'||o.t=='Slope'||o.t=='Expr'||o.t=='Slider'||o.t=='Fn'||o.t=='Curve'||o.t=='IneqG'||o.t=='Impl'||o.t=='Check')continue;if(isAnn(o)){pts.push(...annPts(o));continue}if(isP(o))pts.push(o.v);else if(o.t=='Poly')pts.push(...o.v);else if(o.t=='Seg')pts.push(o.v.p,add(o.v.p,o.v.d));else if(isC(o))pts.push([o.v.c[0]-o.v.r,o.v.c[1]-o.v.r],[o.v.c[0]+o.v.r,o.v.c[1]+o.v.r]);else if(isL(o))o.a.map(i=>byId(i)).filter(x=>x&&isP(x)&&x.v).forEach(x=>pts.push(x.v))}
 if(env.length)envInclude(env,pts);if(!pts.length)return box();let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
 const mg=.14*Math.max(x1-x0,y1-y0,.5);return{x0:x0-mg,x1:x1+mg,y0:y0-mg,y1:y1+mg}}
const PREFN={Orth:'H',Cen:'G',Inc:'I',Cir:'O'};// tên quen thuộc: trực tâm H, trọng tâm G, tâm nội tiếp I, tâm ngoại tiếp O (nếu còn trống)
function nm(t){if(t=='FCalc'){const us=new Set(objs.map(o=>o.n)),LL='abcdghkmnpqrsuvw';for(let i=0;;i++){const n=LL[i%LL.length]+(i>=LL.length?Math.floor(i/LL.length):'');if(!us.has(n))return n}}const s=isP({t})?NAMES.P:NAMES.o,used=new Set(objs.map(o=>o.n));if(ANN_N[t]){for(let i=1;;i++){const n=ANN_N[t]+(i>1?i:'');if(!used.has(n))return n}}if(PREFN[t]&&!used.has(PREFN[t]))return PREFN[t];for(let i=0;;i++){const n=s[i%26]+(i>=26?Math.floor(i/26):'');if(!used.has(n))return n}}
function mk(t,a,s){const o={id:nid++,t,a,n:nm(t),s:s||{}};o.v=comp(o);if((t==='Inter'||t==='XPt'||t==='FPt')&&G.autoO!==0&&o.v&&Math.abs(o.v[0])<1e-9&&Math.abs(o.v[1])<1e-9&&!objs.some(p=>p.n==='O'))o.n='O';objs.push(o);return o}
function del(id){const k=new Set([id]);let ch=1;while(ch){ch=0;for(const o of objs)if(!k.has(o.id)&&refs(o).some(r=>k.has(r))){k.add(o.id);ch=1}}objs=objs.filter(o=>!k.has(o.id));if(k.has(sel))sel=null}
const snap=()=>JSON.stringify({nid,pst:G.pst,g:gSnapG(),objs:objs.map(({id,t,a,n,s})=>({id,t,a,n,s}))});
// Tệp lưu từ bản Trình chiếu v8 viết cờ pw/po/pe/pc/pk/pm; bản này viết qw/qo/qe/qc/qk/qm.
// pc, pk, pm trùng tên với màu viền chấm, viền chấm, dấu song song của bản chính nên chỉ đổi khi giá trị đúng kiểu của Trình chiếu.
function presOld(o){const s=o.s;if(!s)return;
 if(s.pf==='solid')s.pf='base';else if(s.pf==='hollow')s.pf='paper';else if(s.pf==='auto')delete s.pf;// tệp v9.3 ghi s.pf = solid/hollow/auto, bản chính ghi màu chấm
 for(const k of['pw','po','pe'])if(s[k]!==undefined){s['q'+k[1]]=s[k];delete s[k]}
 if(Array.isArray(s.pm)){s.qm=s.pm;delete s.pm}
 if(typeof s.pc==='string'&&!/^(base|paper|#[0-9a-fA-F]{6})$/.test(s.pc)){s.qc=s.pc;delete s.pc}
 if(s.pk!==undefined&&!PK.includes(o.t)){s.qk=s.pk;delete s.pk}}
function load(j){const d=JSON.parse(j);nid=d.nid;G.pst=d.pst;if(d.g)gLoadG(d.g);objs=d.objs;for(const o of objs){/* tệp lưu từ bản v9 cũ: bất phương trình tổng quát khi ấy tên Ineq (a=[vế trái, dấu, vế phải]) */if(o.t==='Ineq'&&o.a&&o.a.length===3&&typeof o.a[1]==='string')o.t='IneqG';presOld(o)}recompute();sel=null;pend=[];autoAxes()}
function commit(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}autoAxes();refresh()}
function undo(d){if(GS_CUR=='space')return spUndo(d);if(GS_CUR!='plane')return;const i=hi+d;if(i<0||i>=hist.length)return;hi=i;load(hist[i]);refresh()}
const W2=e=>{const r=cv.getBoundingClientRect(),v=G.view;return[(e.clientX-r.left-v.ox)/v.s,(v.oy-(e.clientY-r.top))/v.s]};
const snw=w=>G.snap?[Math.round(w[0]),Math.round(w[1])]:w;
// Góc vuông chỉ hiện dấu ô vuông; số đo 90° chỉ hiện khi người dùng bật nhãn rõ ràng (s.ls=1)
const isRightAng=o=>o.t=='Ang'&&!!o.v&&Math.abs(o.v.th*180/Math.PI-90)<1e-9;
const lab=o=>o.s.ls??(isP(o)||(o.t=='Ang'&&!isRightAng(o))||o.t=='Dim'?1:0);
function dseg(p,a,b){const d=sub(b,a),l=dot(d,d),t=l?Math.max(0,Math.min(1,dot(sub(p,a),d)/l)):0;return len(sub(p,add(a,mul(d,t))))}
// ===== Đợt 4: chọn nhiều đối tượng, chữ chọn được, dịch nhãn =====
// MS.s = tập đối tượng đang chọn; `sel` vẫn là đối tượng chính (bảng thuộc tính, phím tắt cũ). MS.p ghi nhớ `sel` đã đồng bộ.
const MS={s:new Set(),p:null};
function msSync(){if(MS.p!==sel){MS.s=new Set(sel!=null?[sel]:[]);MS.p=sel}for(const i of[...MS.s])if(!byId(i))MS.s.delete(i);if(!MS.s.size&&sel!=null&&byId(sel))MS.s.add(sel)}
function msObjs(){msSync();return[...MS.s].map(byId).filter(Boolean)}
function msN(){msSync();return MS.s.size}
function msSet(ids,pri){MS.s=new Set(ids);sel=pri!=null?pri:(ids.length?ids[ids.length-1]:null);MS.p=sel}
function msToggle(id){msSync();if(MS.s.has(id)){MS.s.delete(id);if(sel===id)sel=MS.s.size?[...MS.s][MS.s.size-1]:null}else{MS.s.add(id);sel=id}MS.p=sel}
function msDelete(){const ids=msObjs().map(o=>o.id);ids.forEach(i=>{if(byId(i))del(i)});sel=null;MS.s=new Set();MS.p=null;commit()}
// Hộp chữ trên màn hình (px, so với góc trên trái của trang vẽ): dùng để chọn, kéo và tô sáng chữ
const _mc=document.createElement('canvas').getContext('2d');
function txBox(o){const v=G.view,sz=G.fs-2;_mc.font=`${sz}px "Times New Roman",Times,"Liberation Serif",serif`;const w=_mc.measureText(String(o.a[2])).width,x=v.ox+o.a[0]*v.s,y=v.oy-o.a[1]*v.s;return{x0:x-4,x1:x+w+4,y0:y-sz*.9,y1:y+sz*.35}}
// Dịch nhãn: s.lm = [dx,dy] tính bằng "em" (cỡ chữ nhãn), trục y hướng lên. Cùng một số cho màn hình, bản xem trước và mã TikZ.
function lmShift(o,r,k){const m=o.s.lm;if(!m)return r;const dx=m[0]*k,dy=m[1]*k;return{x0:r.x0+dx,x1:r.x1+dx,y0:r.y0+dy,y1:r.y1+dy}}
function hit(e){const r=cv.getBoundingClientRect(),m=[e.clientX-r.left,e.clientY-r.top],v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s],bx=box(),vis=o=>o.v&&o.s.sh!==0&&condOk(o);
 for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(vis(o)&&isP(o)&&len(sub(m,S(o.v)))<11)return o}
 for(let i=objs.length-1;i>=0;i--){const o=objs[i];if((o.t=='Txt'||o.t=='Call')&&vis(o)){const bb=o.t=='Call'?callBox(o):txBox(o);if(m[0]>=bb.x0&&m[0]<=bb.x1&&m[1]>=bb.y0&&m[1]<=bb.y1)return o}}
 for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(!vis(o)||isP(o)||o.t=='Len')continue;let d=1e9;if(o.t=='Ang'){const O=S(o.v.o),dx=m[0]-O[0],dy=O[1]-m[1],rr=Math.hypot(dx,dy);if(rr<34&&rr>3){const rel=(((Math.atan2(dy,dx)-o.v.a1)%(2*Math.PI))+2*Math.PI)%(2*Math.PI);if(rel<=o.v.th)d=3}}
  if(isL(o)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,bx);if(c)d=dseg(m,S(add(o.v.p,mul(o.v.d,c[0]))),S(add(o.v.p,mul(o.v.d,c[1]))))}
  else if(isAnn(o))d=annDist(o,m,S,v.s);
   else if(o.t=='Fn'||o.t=='Curve'||o.t=='IneqG'||o.t=='Impl')d=gDist(o,m,v,bx);
  else if(isC(o))d=Math.abs(len(sub(m,S(o.v.c)))-o.v.r*v.s);
  else if(o.t=='Poly')o.v.forEach((p,j)=>d=Math.min(d,dseg(m,S(p),S(o.v[(j+1)%o.v.length]))));
  else if(isReg(o))o.v.rings.forEach(r=>{for(let j=0;j<r.length;j++)d=Math.min(d,dseg(m,S(r[j]),S(r[(j+1)%r.length])))});
  else if(o.t=='PLine'||(o.v&&o.v.pts))(o.v.pts||[o.v]).forEach(r=>{for(let j=0;j+1<r.length;j++)d=Math.min(d,dseg(m,S(r[j]),S(r[j+1])))});
  else if(isAr(o)){const c=S(o.v.c),dx=m[0]-c[0],dy=c[1]-m[1],rr=Math.hypot(dx,dy),T2=2*Math.PI,an=Math.atan2(dy,dx),rel=o.v.sw>=0?(((an-o.v.a0)%T2)+T2)%T2:(((o.v.a0-an)%T2)+T2)%T2;if(rel<=Math.abs(o.v.sw))d=Math.abs(rr-o.v.r*v.s)}
  if(d<7)return o}
 if(tool!=='sel'&&tool!=='Hide'&&G.axes!==0)for(const id of[-1,-2]){const ao=axObj(id);if(dpx(ao,m)<7)return ao}// khi dựng hình, bấm trúng trục toạ độ là chọn trục
 for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.t=='Fam'&&vis(o)&&famNear(o,m,S,v.s,bx)<7)return o}// họ đường: nhiều nét nên chỉ được chọn khi không trúng nét nào khác
 const w=[(m[0]-v.ox)/v.s,(v.oy-m[1])/v.s];for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(o.t=='RegOp'&&vis(o)&&rgInside(o,w))return o}// miền tô không có nét riêng: bấm vào bên trong để chọn (ưu tiên thấp nhất, sau mọi nét vẽ)
 return ineqHit(m,v,bx)||null}
function box(){const v=G.view,r=cv.getBoundingClientRect();return{x0:-v.ox/v.s,x1:(r.width-v.ox)/v.s,y0:(v.oy-r.height)/v.s,y1:v.oy/v.s}}
const par=(o,w)=>{if(o.t=='Fn')return w[0];if(o.t=='Curve')return curveNear(o,w);const l=o.v;return l.d?dot(sub(w,l.p),l.d)/dot(l.d,l.d):Math.atan2(w[1]-l.c[1],w[0]-l.c[0])};
function draw(ex){msSync();const v=G.view,r=cv.getBoundingClientRect(),W=r.width||800,H=r.height||600,ink=ex?'#'+themeOf().ink:'var(--ink)',pp=ex?'#fff':'var(--paper)',X=x=>v.ox+x*v.s,Y=y=>v.oy-y*v.s,bx=box();let h='',tx='';
 if(!ex)h+=pseudoHL([...hov,...pend],v,W,H);
 const f=n=>n.toFixed(2),fs=G.fs;let LC=null;const lcx=()=>PV?(PV.lp||(PV.lp=lpCtx(PV))):(LC||(LC=lpCtx(lpCanvas(v,bx,fs,PS))));
 if(G.grid&&!ex){const raw=70/v.s,p=Math.pow(10,Math.floor(Math.log10(raw))),st=[1,2,5,10].map(m=>m*p).find(x=>x>=raw);
  const sxg=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),syg=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st;for(let x=Math.ceil(bx.x0/sxg);x<=bx.x1/sxg;x++)h+=`<path d="M${f(X(x*sxg))} 0V${H}" stroke="var(--gr)"/>`;for(let y=Math.ceil(bx.y0/syg);y<=bx.y1/syg;y++)h+=`<path d="M0 ${f(Y(y*syg))}H${W}" stroke="var(--gr)"/>`}
 if(PV&&TZ.axes){const sa=svgAxes(X,Y,PV.b,TZ,{fs,K:PV.K},PV.u,PV.Z);PV.ax=sa.g+sa.a+sa.t}
  if(G.axes&&!ex){h+=`<path d="M0 ${f(v.oy)}H${W}M${f(v.ox)} 0V${H}" stroke="var(--mu)" stroke-width="1.2"/>`;
   // đánh số hai trục (như GeoGebra): số nằm sát trục, bám mép khung nhìn khi trục trượt ra ngoài; bước chia thích nghi theo độ phóng; G.nums tắt/bật số, G.pi chia trục x theo bội của π
   if(G.nums!==0){const raw=90/v.s,p=Math.pow(10,Math.floor(Math.log10(raw))),st=[1,2,5,10].map(m=>m*p).find(x=>x>=raw),sxp=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),syp=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st,kx=Math.max(1,Math.round(TZ.xl||1)),ky=Math.max(1,Math.round(TZ.yl||1)),PH=pjHide(),ds=TZ.dsep||',',nf=x=>{const s=String(+x.toFixed(10));return(ds==','?s.replace('.',','):s).replace('-','−')},/* định dạng số tại chỗ: canvas được vẽ ngay lúc nạp trang, trước khi 39-axes.js được nạp */nfs=Math.max(11,fs*.8),
    ty=Math.min(Math.max(v.oy+nfs+4,nfs+4),H-5),tx0=Math.min(Math.max(v.ox-7,30),W-5),
    nt=(s,x,y,an)=>`<text class="t tk" x="${f(x)}" y="${f(y)}" text-anchor="${an}" fill="var(--mu)" style="font-size:${nfs}px;font-style:normal;font-family:var(--f-serif)">${s}</text>`;
   let lx=-1e9;for(let k=Math.ceil(bx.x0/sxp-1e-9);k<=Math.floor(bx.x1/sxp+1e-9);k++)if(k&&k%kx==0&&!PH.X.has(+(k*sxp).toFixed(9))){const val=k*sxp,s=G.pi?tickTxt(val,true,ds):nf(val),px=X(val),w=s.length*nfs*.6;if(px-w/2<lx+4)continue;lx=px+w/2;tx+=nt(s,px,ty,'middle')}
   for(let k=Math.ceil(bx.y0/syp-1e-9);k<=Math.floor(bx.y1/syp+1e-9);k++)if(k&&k%ky==0&&!PH.Y.has(+(k*syp).toFixed(9)))tx+=nt(nf(k*syp),tx0,Y(k*syp)+nfs*.35,'end');
   if(bx.x0<=0&&0<=bx.x1&&bx.y0<=0&&0<=bx.y1&&!orgNamed())tx+=nt('O',v.ox-7,v.oy+nfs+4,'end')}}
 const col=(o,d)=>o.s.c||d||roleColor(o,!!ex),wd=(o,d)=>(o.s.w??d*ROLES[roleOf(o)].w)*LWS,da=o=>{const d=o.s.d!==undefined?o.s.d:ROLES[roleOf(o)].dash;return d?` stroke-dasharray="${d}"`:''},hl=o=>!ex&&(o.id==sel||MS.s.has(o.id)||pend.includes(o.id)||hov.includes(o.id)),G2=(o,d)=>hl(o)?`<path d="${d}" fill="none" stroke="var(--ac)" stroke-width="${wd(o,1.8)+7}" opacity=".25" stroke-linecap="round"/>`:'';
 const gh=ex?[]:addGhost();const ok=objs.filter(o=>o.v&&o.s.sh!==0&&condOk(o));
 for(const o of ok.filter(isReg))for(const r of o.v.rings){const d='M'+r.map(p=>f(X(p[0]))+' '+f(Y(p[1]))).join('L')+'Z';h+=G2(o,d)+`<path d="${d}" fill="${o.s.fc||col(o)}" fill-opacity="${o.s.fo??.2}" stroke="none"/>`}// miền tô nằm dưới mọi nét vẽ
 for(const o of ok.filter(o=>o.t=='Ineq'||o.t=='Sys')){const fo=o.s.fo??(o.t=='Ineq'?.12:.24),P0=fo>0&&regionPoly(bx,o.t=='Ineq'?[o.v]:o.v.half);// nửa mặt phẳng nghiệm / miền nghiệm của hệ, nằm dưới mọi nét
  if(P0)h+=`<path d="M${P0.map(p=>f(X(p[0]))+' '+f(Y(p[1]))).join('L')}Z" fill="${o.s.fc||col(o)}" fill-opacity="${fo}" stroke="none"/>`}
 for(const o of ok.filter(o=>o.t=='RegOp'))h+=rgSvg(o,{X,Y,f,k:v.s,id:'rg'+o.id,fill:o.s.fc||col(o),fo:o.s.fo??.25,hl:hl(o)});// miền tô theo phép toán nằm dưới mọi nét vẽ
 if(G.sol&&ok.some(isHalfLin)){const sp=solPoly(bx);if(sp.length>2)h+=`<path d="M${sp.map(q=>f(X(q[0]))+' '+f(Y(q[1]))).join('L')}Z" fill="${G.solc||'#15803d'}" fill-opacity="${G.solo??.16}" stroke="${G.sole?'var(--ink)':'none'}" stroke-width="1.6" stroke-linejoin="round"/>`}
 for(const o of ok.filter(o=>o.t=='IneqG'||o.t=='Impl'))h+=ineqSvg(o,bx,X,Y,f,col(o),wd(o,1.8),o.s.d!==undefined?da(o):(o.v.strict?' stroke-dasharray="7 5"':''),hl(o),ex);
 for(const o of ok.filter(o=>o.t=='Poly'||isC(o))){const fo=o.s.fo??(o.t=='Poly'?.1:0);
  if(o.t=='Poly'){const d='M'+o.v.map(p=>f(X(p[0]))+' '+f(Y(p[1]))).join('L')+'Z';h+=G2(o,d)+`<path d="${d}" fill="${o.s.fc||col(o)}" fill-opacity="${fo}" stroke="${col(o)}" stroke-width="${wd(o,1.8)}"${da(o)} stroke-linejoin="round"/>`}
  else{const c=o.v.c,rr=o.v.r*v.s;h+=(hl(o)?`<circle cx="${f(X(c[0]))}" cy="${f(Y(c[1]))}" r="${f(rr)}" fill="none" stroke="var(--ac)" stroke-width="${wd(o,1.8)+7}" opacity=".25"/>`:'')+`<circle cx="${f(X(c[0]))}" cy="${f(Y(c[1]))}" r="${f(rr)}" fill="${o.s.fc||col(o)}" fill-opacity="${fo}" stroke="${col(o)}" stroke-width="${wd(o,1.8)}"${da(o)}/>`}}
 for(const o of ok.filter(isL)){const c=edgeParam(o,clip(o.v.p,o.v.d,o.v.lo,o.v.hi,bx),bx);if(!c)continue;const a=add(o.v.p,mul(o.v.d,c[0])),b=add(o.v.p,mul(o.v.d,c[1])),d=`M${f(X(a[0]))} ${f(Y(a[1]))}L${f(X(b[0]))} ${f(Y(b[1]))}`;
  h+=G2(o,d)+`<path d="${d}" stroke="${col(o)}" stroke-width="${wd(o,1.8)}"${da(o)} stroke-linecap="round"/>`;
  if(o.t=='Seg'&&(o.s.tk||o.s.pm)){const u=unit([X(b[0])-X(a[0]),Y(b[1])-Y(a[1])]),both=+o.s.tk&&+o.s.pm,fm=t=>[X(a[0]+(b[0]-a[0])*t),Y(a[1]+(b[1]-a[1])*t)];
   if(u&&o.s.tk){const m0=fm(both?.4:.5);for(let k=0;k<o.s.tk;k++){const s=(k-(o.s.tk-1)/2)*5,c=[m0[0]+u[0]*s,m0[1]+u[1]*s];h+=`<path d="M${f(c[0]-u[1]*5)} ${f(c[1]+u[0]*5)}L${f(c[0]+u[1]*5)} ${f(c[1]-u[0]*5)}" stroke="${col(o)}" stroke-width="1.6"/>`}}
   if(u&&o.s.pm){const sgn=(b[0]-a[0]<-1e-9||(Math.abs(b[0]-a[0])<=1e-9&&b[1]-a[1]<0))?-1:1;for(const c of annChev(fm(both?.62:.5),[u[0]*sgn,u[1]*sgn],+o.s.pm,pt=>pt*1.5*PS))h+=`<path d="M${f(c[0][0])} ${f(c[0][1])}L${f(c[1][0])} ${f(c[1][1])}L${f(c[2][0])} ${f(c[2][1])}" fill="none" stroke="${col(o)}" stroke-width="1.6" stroke-linejoin="round"/>`}}
 if(o.t=='Vec'){const u=unit([X(b[0])-X(a[0]),Y(b[1])-Y(a[1])]);if(u){const E2=[X(b[0]),Y(b[1])];h+=`<path d="M${f(E2[0])} ${f(E2[1])}L${f(E2[0]-u[0]*12+u[1]*5)} ${f(E2[1]-u[1]*12-u[0]*5)}L${f(E2[0]-u[0]*12-u[1]*5)} ${f(E2[1]-u[1]*12+u[0]*5)}Z" fill="${col(o)}"/>`}}
 if(lab(o)){const m=mul(add(a,b),.5);tx+=`<text class="t" x="${f(X(m[0])+6)}" y="${f(Y(m[1])-6)}" fill="${col(o)}" style="font-size:${fs}px">${esc(o.s.lt||o.n)}</text>`}}
 for(const o of ok.filter(o=>o.t=='Ang')){const{o:O,a1,th}=o.v,deg=th*180/Math.PI,k=1/v.s,gp=PV?angGeo(PV.K):null,af=angFit(o,{R:gp?gp.R*PV.Z:24,sp:gp?gp.sp*PV.Z:5,rt:gp?gp.rt*PV.Z:15},v.s),rpx=af.R,spx=af.sp,q=a=>[X(O[0]+Math.cos(a)*rpx*k),Y(O[1]+Math.sin(a)*rpx*k)];let d;
  if(Math.abs(deg-90)<1e-9){const R=af.rt*k,u=[Math.cos(a1),Math.sin(a1)],w=[Math.cos(a1+th),Math.sin(a1+th)],p1=add(O,mul(u,R)),p2=add(p1,mul(w,R)),p3=add(O,mul(w,R));d=`M${f(X(p1[0]))} ${f(Y(p1[1]))}L${f(X(p2[0]))} ${f(Y(p2[1]))}L${f(X(p3[0]))} ${f(Y(p3[1]))}`}
  else{const s=q(a1),e=q(a1+th);d=`M${f(s[0])} ${f(s[1])}A${f(rpx)} ${f(rpx)} 0 ${th>Math.PI?1:0} 0 ${f(e[0])} ${f(e[1])}`}
  h+=G2(o,d)+`<path d="${d}" fill="none" stroke="${col(o)}" stroke-width="${wd(o,1.3)}"/>`;for(let j=1;j<(+o.s.ar||1);j++)if(Math.abs(deg-90)>1e-9){const R2=rpx+spx*j,A1=[X(O[0]+Math.cos(a1)*R2*k),Y(O[1]+Math.sin(a1)*R2*k)],B1=[X(O[0]+Math.cos(a1+th)*R2*k),Y(O[1]+Math.sin(a1+th)*R2*k)];h+=`<path d="M${f(A1[0])} ${f(A1[1])}A${R2} ${R2} 0 ${th>Math.PI?1:0} 0 ${f(B1[0])} ${f(B1[1])}" fill="none" stroke="${col(o)}" stroke-width="${wd(o,1.3)}"/>`}
  const lq=lab(o)?angLabelPos(o,lcx()):null,m=lq?[X(lq.x),Y(lq.y)]:[0,0];
   if(lq&&lq.leader)h+=`<path d="M${f(X(lq.leader.a[0]))} ${f(Y(lq.leader.a[1]))}L${f(X(lq.leader.b[0]))} ${f(Y(lq.leader.b[1]))}" fill="none" stroke="${col(o)}" stroke-width="${wd(o,.9)}"/>`;
  if(lab(o))tx+=`<text class="t" x="${f(m[0])}" y="${f(m[1])}" text-anchor="middle" dominant-baseline="middle" fill="${col(o)}" style="font-size:${PV?fs+'px;font-style:normal':(fs-1)+'px'}">${o.s.lt?esc(o.s.lt):deg.toFixed(G.dec)+'°'}</text>`}
 for(const o of ok.filter(o=>o.t=='Len')){const q=lcx().lenPos[o.id];if(!q)continue;tx+=`<text class="t" x="${f(X(q.x))}" y="${f(Y(q.y))}" text-anchor="middle" dominant-baseline="middle" fill="${col(o)}" style="font-size:${PV?fs+'px;font-style:normal':(fs-1)+'px'}">${o.s.lt?esc(o.s.lt):o.v.d.toFixed(G.dec)}</text>`}
 for(const o of ok.filter(isAnn)){const r=annDraw(o,{X,Y,f,k:v.s,fs,col:col(o),w:wd(o,1.1),da:da(o),G2:d=>G2(o,d),hl:hl(o),PS});h+=r[0];tx+=r[1]}
 for(const o of ok){const v2=o.v,P2=p=>f(X(p[0]))+' '+f(Y(p[1])),sk=`stroke="${col(o)}" stroke-width="${wd(o,1.8)}"${da(o)} stroke-linecap="round"`;
 if(o.t=='PLine'){const d='M'+v2.map(P2).join('L');h+=G2(o,d)+`<path d="${d}" fill="none" ${sk}/>`}
 else if(isAr(o)){const c=v2.c,s0=[c[0]+v2.r*Math.cos(v2.a0),c[1]+v2.r*Math.sin(v2.a0)],e0=[c[0]+v2.r*Math.cos(v2.a0+v2.sw),c[1]+v2.r*Math.sin(v2.a0+v2.sw)],sec=o.t[0]=='S'&&o.t!='Semi',rr=f(v2.r*v.s),ar=`A${rr} ${rr} 0 ${Math.abs(v2.sw)>Math.PI?1:0} ${v2.sw>0?0:1} ${P2(e0)}`,d=sec?`M${P2(c)}L${P2(s0)}${ar}Z`:`M${P2(s0)}${ar}`;h+=G2(o,d)+`<path d="${d}" fill="${sec?(o.s.fc||col(o)):'none'}" fill-opacity="${sec?(o.s.fo??.12):0}" ${sk}/>`}
 else if(o.t=='Fam'&&v2.fam){let d='';for(const q of v2.fam){if(v2.kind=='L'){const c=clip(q.p,q.d,q.lo,q.hi,bx);if(c)d+='M'+P2(add(q.p,mul(q.d,c[0])))+'L'+P2(add(q.p,mul(q.d,c[1])))}
   else if(v2.kind=='C'){const cx=X(q.c[0]),cy=Y(q.c[1]),rr=q.r*v.s;d+=`M${f(cx-rr)} ${f(cy)}A${f(rr)} ${f(rr)} 0 1 0 ${f(cx+rr)} ${f(cy)}A${f(rr)} ${f(rr)} 0 1 0 ${f(cx-rr)} ${f(cy)}`}
   else d+='M'+q.map(P2).join('L')+'Z'}
  if(d)h+=G2(o,d)+`<path d="${d}" fill="none" ${sk}/>`}
 else if(v2&&v2.pts){const d=v2.pts.map(r=>'M'+r.map(P2).join('L')).join('');h+=G2(o,d)+`<path d="${d}" fill="none" ${sk}/>`}
 else if(o.t=='FCalc'){if(o.v&&o.v.polys){const d=o.v.polys.map(q=>'M'+q.map(P2).join('L')+'Z').join('');h+=`<path d="${d}" fill="${col(o)}" fill-opacity="${o.s.fo??.25}" stroke="none"/>`}}
  else if(o.t=='Curve'){const d=curveRuns(o,bx).map(r=>'M'+r.map(P2).join('L')).join('');h+=G2(o,d)+`<path d="${d}" fill="none" ${sk}/>`}
  else if(o.t=='Fn'){const runs=fnRuns(o,bx,fnN(cv.getBoundingClientRect())),d=runs.map(r=>'M'+r.map(P2).join('L')).join('');h+=G2(o,d)+`<path d="${d}" fill="none" ${sk}/>`;
  if(o.s.ls){const lp=fnLabelAt(runs,bx);if(lp)tx+=`<text class="t" x="${f(X(lp[0]))}" y="${f(Y(lp[1])-7)}" text-anchor="middle" fill="${col(o)}" style="font-size:${fs}px">${esc(o.s.lt||o.n)}</text>`}}
 else if(o.t=='Area'||o.t=='Slope'){tx+=`<text class="t" x="${f(X(v2.p[0]))}" y="${f(Y(v2.p[1]))}" text-anchor="middle" fill="${col(o)}" style="font-size:${fs-4}px">${o.s.lt?esc(o.s.lt):(o.t=='Area'?'S = ':'k = ')+v2.val.toFixed(G.dec)}</text>`}
 else if(o.t=='Txt'){if(hl(o)){const bb=txBox(o);tx+=`<rect x="${f(bb.x0)}" y="${f(bb.y0)}" width="${f(bb.x1-bb.x0)}" height="${f(bb.y1-bb.y0)}" rx="4" fill="var(--ac)" fill-opacity=".14" stroke="var(--ac)" stroke-opacity=".55"/>`}tx+=`<text class="t" data-tx="${o.id}" x="${f(X(o.a[0]))}" y="${f(Y(o.a[1]))}" fill="${col(o)}" style="font-size:${fs-2}px;font-style:normal;font-weight:400">${esc(String(o.a[2]))}</text>`}
 if(isP(o)&&(o.s.tr||(o.s.trp&&o.s.trp.length))){// vết: ghi lại khi đang bật (không ghi lúc xuất), lưu trong thuộc tính của điểm nên giữ được khi hoàn tác và xuất ra TikZ
  if(o.s.tr&&!ex){const T0=o.s.trp||(o.s.trp=[]),L2=T0[T0.length-1],q=[+v2[0].toFixed(4),+v2[1].toFixed(4)];if(!L2||Math.hypot(X(q[0])-X(L2[0]),Y(q[1])-Y(L2[1]))>=1.5)T0.push(q);if(T0.length>600)T0.shift()}
  h+=(o.s.trp||[]).map(p=>`<circle cx="${f(X(p[0]))}" cy="${f(Y(p[1]))}" r="${f(1.6*PS)}" fill="${col(o)}" opacity=".55"/>`).join('')}}
 for(const o of ok.filter(isP)){const p=o.v;if(PV&&PV.cb&&(p[0]<PV.cb.x0-1e-7||p[0]>PV.cb.x1+1e-7||p[1]<PV.cb.y0-1e-7||p[1]>PV.cb.y1+1e-7))continue;// bản xem trước: điểm ngoài khung nội dung không vẽ (khớp mã TikZ)
  const x=X(p[0]),y=Y(p[1]),R=(o.s.sz??3.8)*PS,ps=ptStyle(o),shp=o.s.psh||'circle',rc=t=>t=='base'?col(o):t=='paper'?pp:t;
  {const pq=pjSvg(o,p,X,Y,col(o),fs);h+=pq.h;tx+=pq.t}if(hl(o))h+=`<circle cx="${f(x)}" cy="${f(y)}" r="${R+6}" fill="var(--ac)" opacity=".25"/>`;
  {const ds=ptDS(o,ex);h+=ds?ptSvg(shp,f(x),f(y),R,ps.fill=='base'?ds.f:rc(ps.fill),ds.s,1.6*LWS,ds.s):ptSvg(shp,f(x),f(y),R,rc(ps.fill),ps.border?rc(ps.bc):'none',ps.border?1.6*LWS:0,ps.border?rc(ps.bc):rc(ps.fill))}
  if(lab(o))tx+=`<text class="t" data-l="${o.id}" ${lp(o,x,y)} fill="${rc(ps.lc)}" style="font-size:${fs}px">${esc(o.s.lt||o.n)}</text>`}
 if(rb&&rb.moved&&!ex){const r0=cv.getBoundingClientRect();h+=`<rect x="${f(Math.min(rb.x,rb.mx)-r0.left)}" y="${f(Math.min(rb.y,rb.my)-r0.top)}" width="${f(Math.abs(rb.mx-rb.x))}" height="${f(Math.abs(rb.my-rb.y))}" fill="var(--ac)" fill-opacity=".12" stroke="var(--ac)" stroke-dasharray="5 4"/>`}
 if(!ex&&mw&&tool!='sel'&&tool!='Hide'){const pp2=pend.map(id=>byId(id)).filter(x=>x&&isP(x)&&x.v),M=[X(mw[0]),Y(mw[1])],ps=' fill="none" stroke="var(--ac)" stroke-width="1.6" stroke-dasharray="6 4" opacity=".9"';
  if(pv)h+=`<circle cx="${f(M[0])}" cy="${f(M[1])}" r="6" fill="none" stroke="var(--ac)" stroke-width="2"/>`;else if(!hov.length)h+=`<circle cx="${f(M[0])}" cy="${f(M[1])}" r="3.5" fill="var(--ac)" opacity=".4"/>`;
  if(pp2.length&&!ghostDrawn){const L=pp2[pp2.length-1].v;
   if(tool=='Circ')h+=`<circle cx="${f(X(L[0]))}" cy="${f(Y(L[1]))}" r="${f(Math.hypot(M[0]-X(L[0]),M[1]-Y(L[1])))}"${ps}/>`;
   else if(['Seg','Line','Ray','Mid','PBis','Len','Poly','Circ3','ABis','Ang'].includes(tool))h+=`<path d="M${pp2.map(x=>f(X(x.v[0]))+' '+f(Y(x.v[1]))).join('L')}L${f(M[0])} ${f(M[1])}"${ps}/>`}}
 gh.forEach(g=>{const i=objs.indexOf(g);if(i>=0)objs.splice(i,1)});return ex==='pv'?[h,tx]:h+tx}
// ===== Vẽ lại theo khác biệt (hiệu năng khi kéo) =====
// tách chuỗi SVG thành các phần tử cấp cao nhất
function svgTop(s){const out=[],re=/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;let m,dp=0,st=0;
 while((m=re.exec(s))){if(m[1]!=='/'){if(dp===0)st=m.index;if(m[4]==='/'){if(dp===0)out.push(s.slice(st,re.lastIndex))}else dp++}else{dp--;if(dp===0)out.push(s.slice(st,re.lastIndex))}}return out}
// cập nhật #cv theo khác biệt: phần tử có chuỗi y hệt lần trước thì giữ nguyên nút DOM; nút nào không còn thì bỏ, nút mới chèn đúng chỗ.
// Bất cứ điều gì làm danh sách nút lệch DOM (trình chiếu, cắt ảnh, ghi thẳng innerHTML) hoặc đổi quá nửa số phần tử (kéo nền, thu phóng) => thay toàn bộ.
function setSvg(html){const els=svgTop(html),P0=SVGP,
  full=()=>{cv.innerHTML=html;SVGP=els.length===cv.childElementCount?{els,nodes:[...cv.children]}:{els:[],nodes:[]}};
 let ok=P0.nodes.length>0&&P0.nodes.length===cv.childElementCount;
 if(ok){let c=cv.firstElementChild;for(let i=0;i<P0.nodes.length;i++){if(c!==P0.nodes[i]){ok=false;break}c=c.nextElementSibling}}
 if(!ok)return full();
 let tot=0;for(const s of els)tot+=s.length;if(tot!==html.length)return full();
 const idx=new Map();P0.els.forEach((s,i)=>{let a=idx.get(s);if(!a)idx.set(s,a=[]);a.push(i)});
 const ptr=new Map(),match=new Array(els.length).fill(-1),used=new Uint8Array(P0.els.length);let last=-1,nm=0;
 for(let j=0;j<els.length;j++){const a=idx.get(els[j]);if(!a)continue;let p=ptr.get(els[j])||0;while(p<a.length&&a[p]<=last)p++;if(p<a.length){match[j]=a[p];used[a[p]]=1;last=a[p];ptr.set(els[j],p+1);nm++}else ptr.set(els[j],p)}
 if(nm<els.length*.4)return full();
 for(let i=0;i<P0.els.length;i++)if(!used[i])P0.nodes[i].remove();
 const nodes=new Array(els.length);let next=null;
 for(let j=els.length-1;j>=0;j--){if(match[j]>=0){nodes[j]=P0.nodes[match[j]];next=nodes[j]}
  else{let k=j;while(k>0&&match[k-1]<0)k--;const tp=document.createElementNS('http://www.w3.org/2000/svg','svg');tp.innerHTML=els.slice(k,j+1).join('');const kids=[...tp.children];
   if(kids.length!==j-k+1)return full();kids.forEach((c,q)=>{cv.insertBefore(c,next);nodes[k+q]=c});next=nodes[k];j=k}}
 SVGP={els,nodes}}
// Danh sách khi đang kéo: cấu trúc và việc chọn không đổi nên chỉ cập nhật chữ ở dòng có nội dung đổi, không dựng lại cả cột (KaTeX từng dòng rất tốn).
// Phải khớp với algDraw: dòng KaTeX (hàm, đường cong, bất phương trình, phương trình ẩn, thanh trượt, hộp kiểm) không phụ thuộc vị trí điểm nên bỏ qua;
// thiếu / thừa dòng so với đối tượng đang hiện thì dựng lại hẳn bằng algDraw.
function algFast(){if(slDrag)return;const L=document.getElementById('list');if(!L)return alg();
 const ae=document.activeElement;if(ED.id!=null&&ae&&ae.id=='aed')return;
 /* chữ trong danh sách chỉ cần cập nhật ~15 lần/giây khi kéo (mỗi lần tốn cỡ 2 ms); lần bị bỏ qua cuối cùng được bù sau 70 ms để dừng tay là đúng giá trị, thả chuột là dựng lại đầy đủ */
 const now=performance.now();if(now-ALGT<66){if(!ALGTO)ALGTO=setTimeout(()=>{ALGTO=0;ALGT=0;algFast()},70);return}ALGT=now;
 const rows=new Map();for(const r of L.children){const i=r.dataset&&r.dataset.i;if(i!==undefined)rows.set(+i,r)}
 let want=0;for(const o of objs){if(algCol.has(catOf(o)))continue;want++;if(!rows.has(o.id))return algDraw()}
 if(want!==rows.size)return algDraw();
 for(const o of objs){if(algCol.has(catOf(o))||o.id===ED.id)continue;
  const r=rows.get(o.id),d=r.querySelector('.ad');if(!d||d.children.length<2)continue;
  const u=!o.v;if(r.classList.contains('u')!==u)r.classList.toggle('u',u);
  const a=defn(o);if(d._a===undefined)d._a=d.children[0].innerHTML;if(a!==d._a){d.children[0].innerHTML=a;d._a=a}
  const k=o.t,av=d.children[1];
  if(k==='Expr'){const dv=av.lastElementChild;if(dv&&dv.tagName==='DIV'){const x=exprRes(o.v);if(dv.textContent!==x)dv.textContent=x}}
  else if(k==='Slider'||k==='Fn'||k==='Curve'||k==='IneqG'||k==='Impl'||k==='Check'||k==='P'||k==='Txt'||k==='Brace'||k==='Call'||k==='RegOp'){}
  else if(k==='FCalc'){const x=esc(o.v&&o.v.txt||'');if(av.innerHTML!==x)av.innerHTML=x}
  else{const s=valText(o);if(av._s!==s){av._s=s;av.innerHTML=vHTML(o)}}}}
function render(){const fast=RFAST;RFAST=0;setSvg(draw());fast?algFast():alg()}
function hint(m){$('#hint').textContent=m}
function assign(){const sp=tool=='Poly'?'':T[tool].n,used=new Set(),args=[],rem=[];for(const c of sp){const i=pend.findIndex(id=>!used.has(id)&&okt(byId(id),c));if(i<0)rem.push(c);else{used.add(pend[i]);args.push(pend[i])}}return{args,rem}}
const okt=(h,c)=>h&&(c=='P'?isP(h):c=='L'?isL(h):c=='C'?isC(h):c=='O'?isL(h)||isC(h)||h.t==='Fn'||h.t==='Curve'||h.t==='Impl'||h.t==='IneqG':c=='A'?isP(h)||isL(h)||isC(h):c=='G'?h.t=='Poly':c=='H'?rgHas(h):c=='F'?isL(h)||isC(h)||h.t=='Poly':c=='W'?h.t=='Fam':0);
function click(w,h){w=snw(w);if(tool=='Hide'){if(h){h.s.sh=0;sel=null;commit()}return}
 if(tool=='Txt'){ask('Chữ',[{k:'t',label:'Nội dung',v:'Văn bản'}],r=>{if(!r.t)throw new Error('Nhập nội dung');const tx=mk('Txt',[w[0],w[1],r.t]);setTool('sel');msSet([tx.id]);commit();hint('Đã chèn chữ. Kéo để dời, bấm đúp để sửa, Delete để xóa.')});return}
 if(tool=='Slider'){ask('Thanh trượt',[{k:'lo',label:'Nhỏ nhất',v:'0'},{k:'hi',label:'Lớn nhất',v:'10'},{k:'st',label:'Bước',v:'0.1'}],r=>{const lo=val1(r.lo),hi=val1(r.hi),st=val1(r.st);if(!(hi>lo&&st>0))throw new Error('Cần nhỏ nhất < lớn nhất và bước > 0');mk('Slider',[lo,lo,hi,st]);commit()});return}
 if(tool=='Mark'){if(h&&h.t=='Seg'){const c0=+h.s.tk?+h.s.tk:+h.s.pm?3+ +h.s.pm:0,n=(c0+1)%6;h.s.tk=n>=1&&n<=3?n:0;h.s.pm=n>3?n-3:0;return commit()}if(h&&h.t=='Ang'){h.s.ar=((+h.s.ar||1)%3)+1;return commit()}hint('Nhấp vào một đoạn thẳng hoặc một góc.');return}
 if(tool=='Check'){ask('Hộp kiểm',[{k:'t',label:'Tiêu đề',v:'Hiện'}],r=>{mk('Check',[1,r.t||'Hộp kiểm']);commit()});return}
 const sp0=tool=='sel'?[]:tool=='P'||tool=='Poly'?['P']:assign().rem,X=(tool=='Inter'||sp0.includes('P'))&&!(h&&isP(h))&&xpt();
 if(X){const q=xMake(X.a,X.b,X.k,X.q)||(hint('Giao điểm này đã có.'),null);if(!q){pend=[];return render()}if(tool=='P'||tool=='Inter'){pend=[];return commit()}pend.push(q.id);if(tool!='Poly'&&assign().rem.length==0)return fin();hint(T[tool].l+': chọn tiếp… ('+pend.length+')');return render()}
 if(tool=='P'){if(h&&isP(h)){hint('Đã có điểm '+h.n+' ở đây.');return render()}h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl'||h.t=='IneqG')?mk('On',h.t=='Impl'||h.t=='IneqG'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w);return commit()}
 const sp=tool=='Poly'?'P':T[tool].n;
 if(tool=='Poly'&&h&&pend.length>=3&&h.id==pend[0])return fin();
 const rem=tool=='Poly'?['P']:assign().rem;let id=null;
 if(h&&rem.some(c=>okt(h,c))&&!(tool=='Poly'&&pend.includes(h.id))&&!pend.includes(h.id))id=h.id;
 else if(rem.includes('P')){id=(h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl'||h.t=='IneqG')?mk('On',h.t=='Impl'||h.t=='IneqG'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w)).id}
 if(id==null)return;pend.push(id);if(tool!='Poly'&&assign().rem.length==0)fin();else{hint(T[tool].l+': chọn tiếp… ('+pend.length+')');render()}}
function fin(){const args=tool=='Poly'?pend.slice():assign().args;pend=[];if(tool=='Rel'){toast(relate(byId(args[0]),byId(args[1])));return render()}if(PARAMT.has(tool)){askParam(tool,args);return}
 if(tool=='Inter'){const A0=byId(args[0]),B0=byId(args[1]);if(!(A0&&B0&&A0.v&&B0.v&&xInterAll(A0,B0)))hint('Không có giao điểm.')}
 else if(tool=='On'){const o=byId(args[0]);mk('On',o.t==='Impl'?[o.id,lastW[0],lastW[1]]:[o.id,par(o,lastW)])}
 else if(tool=='Rot'||tool=='Dil'||tool=='CircR')mk(tool,[...args,tool=='Rot'?90:tool=='Dil'?2:1]);
 else if(tool=='RegPoly'){const n=Math.max(3,Math.min(24,+$('#rn').value||5)),ids=[args[0],args[1]];for(let k=2;k<n;k++)ids.push(mk('RV',[args[0],args[1],k,n]).id);mk('Poly',ids)}
 else if(tool=='Tang'){const P0=byId(args.find(i=>isP(byId(i)))),Cc=byId(args.find(i=>isC(byId(i))));let n=0;if(P0&&Cc)for(const k of[0,1]){const t=mk('TP',[P0.id,Cc.id,k]);if(t.v){mk('Line',[P0.id,t.id]);n++}else del(t.id)}if(!n)hint('Không kẻ được tiếp tuyến (điểm nằm trong hoặc trên đường tròn).')}
 else if(tool=='CTan'){let n=0;for(const k of[0,1,2,3]){const t=mk('CTan',[args[0],args[1],k]);if(t.v)n++;else del(t.id)}if(!n)hint('Hai đường tròn này không có tiếp tuyến chung (một đường nằm trong đường kia).')}  else if(tool=='AngS'){const r=mk('Rot',[args[0],args[1],60]);mk('Ang',[args[0],args[1],r.id])}
 else if(tool=='SegL'){const q=mk('SL',[args[0],5,0]);mk('Seg',[args[0],q.id])}
 else if(EXTRA[tool]){if(EXTRA[tool].build(args)===false){render();return}}
 else if(tool=='Loc'){const o=mk('Locus',args);if(!o.v){del(o.id);toast('Quỹ tích: điểm thứ nhất phải phụ thuộc vào điểm chạy (điểm nằm trên một đường hoặc đường tròn).');render();return}}
 else mk(plm?'PLine':tool,args);commit()}
let lastW=[0,0];
cv.onpointerdown=e=>{R=null;lastE={clientX:e.clientX,clientY:e.clientY};cv.setPointerCapture(e.pointerId);if(e.button==2){rb={x:e.clientX,y:e.clientY,mx:e.clientX,my:e.clientY,moved:0,h:hit(e)};return}const h=hit(e);lastW=W2(e);down={x:e.clientX,y:e.clientY,h,moved:0,v:{...G.view}};
 if(e.button==1){pan=true;return}if(tool=='sel'){sel=h?h.id:null;if(h&&(h.t=='P'||h.t=='On'))drag=h;else pan=true;refresh()}};
cv.onpointerleave=()=>{hov=[];pv=null;mw=null;sched()};cv.onpointermove=e=>{lastE={clientX:e.clientX,clientY:e.clientY};if(rb){rb.mx=e.clientX;rb.my=e.clientY;if(Math.hypot(rb.mx-rb.x,rb.my-rb.y)>5)rb.moved=1;sched();return}if(!down){hover(e);return}const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>3)down.moved=1;
 if(drag){const w=snw(W2(e));if(drag.t=='P')drag.a=w;else{const L0=byId(drag.a[0]);if(L0&&(L0.t=='Impl'||L0.t=='IneqG')){drag.a[1]=w[0];drag.a[2]=w[1]}else drag.a[1]=par(L0,w)}recompute();sched();upl()}
 else if(pan){G.view.ox=down.v.ox+dx;G.view.oy=down.v.oy+dy;sched()}};
cv.onpointerup=e=>{if(rb){const q=rb;rb=null;if(q.moved)clean(q);else $('#cm').style.display='none';sched();return}if(!down)return;if(drag&&down.moved)commit();else if(!down.moved&&tool!='sel'&&e.button==0)click(W2(e),down.h);else if(!down.moved&&down.h&&e.button==0){if(document.activeElement===$('#ain'))insTxt(down.h.n);else menu(e,down.h)}down=drag=null;pan=false};
cv.onwheel=e=>{e.preventDefault();const r=cv.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top,k=Math.exp(-e.deltaY*.0015),v=G.view,s=Math.min(5e4,Math.max(1,v.s*k));v.ox=mx-(mx-v.ox)*s/v.s;v.oy=my-(my-v.oy)*s/v.s;v.s=s;render()};
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;
 if((e.ctrlKey||e.metaKey)&&e.key=='z'){e.preventDefault();undo(-1)}else if((e.ctrlKey||e.metaKey)&&e.key=='y'){e.preventDefault();undo(1)}
 else if(e.key=='Escape'){pend=[];tool='sel';refresh()}else if(e.key=='Enter'&&tool=='Poly'&&pend.length>=3)fin();else if((e.key=='h'||e.key=='H')&&e.shiftKey){objs.forEach(o=>o.s.sh=1);commit()}else if((e.key=='h'||e.key=='H')&&sel){msObjs().forEach(o=>o.s.sh=0);sel=null;commit()}else if((e.key=='Delete'||e.key=='Backspace')&&sel){e.preventDefault();msDelete()}});
function setTool(t){plm=t=='PLn';tool=plm?'Poly':t;pend=[];hov=[];$('#rnw').style.display='none';$('#tcur').textContent='Công cụ: '+T[t].l;pv=null;mw=null;cv.style.cursor=t=='sel'?'default':'crosshair';hint(T[t].h||T[t].l+': '+(T[t].n||'').split('').map(c=>({P:'điểm',L:'đường',C:'đường tròn',O:'đối tượng',H:'hình','*':'…'}[c])).join(', '));refresh(1)}
const GR=[['Chung',['sel','Hide','Txt','Slider','Check']],['Điểm',['P','On','Mid','Ctr','Inter','Foot']],['Đường',['Seg','SegL','Line','Ray','Vec','PLn']],['Đường đặc biệt',['Perp','Par','PBis','ABis','Tang','CTan','Polar','Loc']],['Đường tròn và cung',['Circ','CircR','CircC','Circ3','Semi','Arc3','ArcC','Sect3','SectC']],['Conic',['Ell','Hyp','Parab','Con5']],['Đa giác',['Poly','RegPoly']],['Tam giác',['Orth','Cen','Inc','Cir','InCirc']],['Đo lường',['Ang','AngS','Len','Area','Slope','Rel','Mark']],['Phép biến hình',['RefL','RefP','RefC','Rot','Dil','Tr']]];
// Giao diện thanh công cụ, đổi sáng/tối: xem 37-shell.js
$('#undo').onclick=()=>undo(-1);$('#redo').onclick=()=>undo(1);
const TN={Fam:'Họ đường',Env:'Đường bao',RegOp:'Miền tô theo phép toán',Dim:'Đường kích thước',Brace:'Ngoặc nhọn',Call:'Chú thích',Foot3:'Chân đường vuông góc',BisF:'Chân đường phân giác',Ext:'Nét kéo dài',ExCen:'Tâm bàng tiếp',ExCirc:'Đường tròn bàng tiếp',Nine:'Đường tròn Euler',Rad:'Trục đẳng phương',Ineq:'Bất phương trình',Sys:'Miền nghiệm',CTan:'Tiếp tuyến chung',Integ:'Miền dưới đồ thị',IntegB:'Miền giữa hai đồ thị',TanF:'Tiếp tuyến đồ thị',TanFx:'Tiếp tuyến đồ thị',Orth:'Trực tâm',Cen:'Trọng tâm',Inc:'Tâm nội tiếp',Cir:'Tâm ngoại tiếp',InCirc:'Tròn nội tiếp',P:'Điểm',Mid:'Trung điểm',Inter:'Giao điểm',On:'Điểm trên ĐT',Foot:'Chân ⟂',Seg:'Đoạn',Line:'Đường thẳng',Ray:'Tia',Circ:'Tròn',Circ3:'Tròn 3 điểm',Perp:'Vuông góc',Par:'Song song',PBis:'Trung trực',ABis:'Phân giác',Poly:'Đa giác',Ang:'Góc',Len:'Độ dài',RefL:'Đối xứng trục',RefP:'Đối xứng tâm',Rot:'Quay',Dil:'Vị tự',Tr:'Tịnh tiến',TP:'Tiếp điểm',RV:'Đỉnh đa giác đều',CircR:'Tròn (tâm, r)',Expr:'Biểu thức',Slider:'Thanh trượt',Txt:'Chữ',Ctr:'Tâm',SL:'Điểm cách đều',CircC:'Tròn (compa)',Polar:'Đường đối cực',Vec:'Vectơ',PLine:'Đường gấp khúc',Semi:'Nửa đường tròn',ArcC:'Cung tròn',Arc3:'Cung qua 3 điểm',SectC:'Hình quạt',Sect3:'Hình quạt qua 3 điểm',Ell:'Elip',Hyp:'Hypebol',Parab:'Parabol',Locus:'Quỹ tích',Area:'Diện tích',Slope:'Hệ số góc',Con5:'Conic qua 5 điểm',RefC:'Đối xứng qua đường tròn',Fn:'Hàm số',Curve:'Đường cong',FCalc:'Tích phân / giới hạn',ALine:'Tiệm cận',IVert:'Đỉnh miền nghiệm',XPt:'Giao điểm',IneqG:'Bất phương trình',Impl:'Phương trình ẩn',FPt:'Điểm đặc biệt của hàm',Check:'Hộp kiểm'};
function upl(){if(msN()>1){hint('Đã chọn '+msN()+' đối tượng. Chuột phải để chỉnh chung, Delete để xóa.');return}const o=byId(sel);if(!o||!o.v)return;const m=o.v;let t='';if(isP(o))t=`(${m[0].toFixed(4)}, ${m[1].toFixed(4)})`;else if(o.t=='Ang')t=(m.th*180/Math.PI).toFixed(6)+'°';else if(o.t=='Len')t=m.d.toFixed(6);else if(isC(o))t='r = '+m.r.toFixed(6);else if(o.t=='Txt')t='“'+String(o.a[2])+'”';hint(o.n+': '+t)}
function refresh(light){document.querySelectorAll('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.t==(plm?'PLn':tool)));render();if(light&&0)return;
 const o=byId(sel);$('#props').innerHTML=o?propsHTML(o):'<i class="none">Chọn một đối tượng để chỉnh.</i>';
 upl();alg()}
$('#list').onclick=e=>{const el=e.target.closest('[data-i]');if(!el)return;const o=byId(+el.dataset.i);if(!o)return;if(e.target.closest('.aed,.aer'))return;
 const ax=e.target.closest('[data-ax]');if(ax){if(ax.dataset.ax=='del'){if(!MS.s.has(o.id))msSet([o.id]);msDelete()}else edDup(o.id);return}
 if(e.target.dataset.e){o.s.sh=o.s.sh===0?1:0;commit()}
 else{const multi=e.ctrlKey||e.metaKey||e.shiftKey,was=sel===o.id&&!MS.s.size;if(multi)msToggle(o.id);else sel=o.id;refresh();
  // một lần bấm vào chữ của dòng: chọn và mở ô sửa (kiểu GeoGebra); màn hình cảm ứng: bấm lần hai mới sửa để khỏi bật bàn phím mỗi lần chọn
  if(!multi&&!e.target.closest('input,button,label,select,textarea')){if(edInfo(o)){if(!COARSE.matches||was)edStart(o.id)}else if(was)edNo(o)}}};
// ---------- export ----------
const dlg=$('#dlg');let dl={n:'',mime:'text/plain',load:0};
function open(title,text,n,mime,ld){$('#dt').textContent=title;$('#ta').value=text;dl={n,mime,load:ld};$('#dload').style.display=ld?'':'none';dlg.showModal()}
$('#dclose').onclick=()=>dlg.close();$('#dcopy').onclick=()=>{$('#ta').select();try{navigator.clipboard.writeText($('#ta').value)}catch(e){document.execCommand('copy')}};
$('#ddl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#ta').value],{type:dl.mime}));a.download=dl.n;a.click()};
$('#dload').onclick=()=>{try{load($('#ta').value);commit();dlg.close()}catch(e){alert('JSON không hợp lệ')}};
const tn=n=>esc(n).replace(/^([A-Za-z])(\d+)$/,'$1_{$2}'),tesc=s=>s.replace(/[\\{}$&#_%~^]/g,c=>({'\\':'\\textbackslash{}','~':'\\textasciitilde{}','^':'\\textasciicircum{}'}[c]||'\\'+c));
function tikz(){const b=cbox(),u=Math.min(1.2,8/Math.max(b.x1-b.x0,b.y1-b.y0)),F=n=>{const s=n.toFixed(5).replace(/\.?0+$/,'');return s=='-0'||s==''?'0':s},P=p=>`(${F(p[0])},${F(p[1])})`,cs={},C=o=>{const h=(o.s.c||'#000000').slice(1).toUpperCase();cs['gs'+h]=h;return'gs'+h};
 const st=o=>`color=${C(o)}, line width=${F((o.s.w??1.8)*.5)}pt${o.s.d?', dash pattern=on 3pt off 2.5pt':''}`,A=[],B=[],ok=objs.filter(o=>o.v&&o.s.sh!==0),lb=o=>o.s.lt?tesc(o.s.lt):'$'+(o.n.replace(/^([A-Za-z])(\d+)$/,'$1_{$2}'))+'$';
 for(const o of ok){if(isL(o)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,b);if(c)A.push(`\\draw[${st(o)}] ${P(add(o.v.p,mul(o.v.d,c[0])))} -- ${P(add(o.v.p,mul(o.v.d,c[1])))};`)}
  else if(isC(o))A.push(`\\draw[${st(o)}${o.s.fo?`, fill=${C(o)}, fill opacity=${o.s.fo}`:''}] ${P(o.v.c)} circle[radius=${F(o.v.r)}];`);
  else if(o.t=='Poly')A.push(`\\draw[${st(o)}, fill=${C(o)}, fill opacity=${o.s.fo??.1}] ${o.v.map(P).join(' -- ')} -- cycle;`);
  else if(o.t=='Ang'){const{o:O,a1,th}=o.v,R=.6/u,dg=th*180/Math.PI;if(Math.abs(dg-90)<1e-9){const r=.3/u,e1=[Math.cos(a1),Math.sin(a1)],e2=[Math.cos(a1+th),Math.sin(a1+th)];B.push(`\\draw[${st(o)}] ${P(add(O,mul(e1,r)))} -- ${P(add(add(O,mul(e1,r)),mul(e2,r)))} -- ${P(add(O,mul(e2,r)))};`)}
   else B.push(`\\draw[${st(o)}] ${P(add(O,[R*Math.cos(a1),R*Math.sin(a1)]))} arc[start angle=${F(a1*180/Math.PI)}, end angle=${F(a1*180/Math.PI+dg)}, radius=${F(R)}];`);
   B.push(`\\node[inner sep=0pt, text=${C(o)}] at ${P(add(O,[(R+.35/u)*Math.cos(a1+th/2),(R+.35/u)*Math.sin(a1+th/2)]))} {${o.s.lt?tesc(o.s.lt):Math.abs(dg-90)<1e-9?'':`$${dg.toFixed(G.dec)}^\\circ$`}};`)}
  else if(o.t=='Len')B.push(`\\node[inner sep=2pt, text=${C(o)}] at ${P(mul(add(o.v.a,o.v.b),.5))} {$${o.v.d.toFixed(G.dec)}$};`);
  else if(isP(o)){const f=o.t=='P'||o.t=='On'||o.t=='IVert';B.push(f?`\\fill[color=${C(o)}] ${P(o.v)} circle[radius=${F((o.s.sz??3.8)*.42)}pt];`:`\\draw[color=${C(o)}, fill=white] ${P(o.v)} circle[radius=${F((o.s.sz??3.8)*.42)}pt];`);if(lab(o))B.push(`\\node[anchor=${anc(o)}, inner sep=2pt, text=${C(o)}] at ${P(o.v)} {${lb(o)}};`)}}
 return`% Geometry Studio — requires \\usepackage{tikz}\n\\begin{tikzpicture}[x=${F(u)}cm, y=${F(u)}cm, line cap=round, line join=round]\n${Object.entries(cs).map(([k,h])=>`  \\definecolor{${k}}{HTML}{${h}}`).join('\n')}\n  \\begin{scope}\n    \\clip ${P([b.x0,b.y0])} rectangle ${P([b.x1,b.y1])};\n${A.map(l=>'    '+l).join('\n')}\n  \\end{scope}\n${B.map(l=>'  '+l).join('\n')}\n\\end{tikzpicture}\n`}
function gg(){const used=new Set(),old=objs.map(o=>o.n);objs.forEach(o=>{let n=o.s.lt&&/^[A-Za-z][A-Za-z0-9_]*$/.test(o.s.lt)?o.s.lt:o.n;while(used.has(n))n+='_';used.add(n);o.n=n});const b=box();let s;
 try{s=gg0()+`ZoomIn(${[b.x0,b.y0,b.x1,b.y1].map(x=>+x.toFixed(4)).join(', ')})\n`;
  for(const o of objs){const n=o.n,t=o.s;if(t.c)s+=`SetColor(${n}, "${t.c}")\n`;if(t.w!=null&&!isP(o))s+=`SetLineThickness(${n}, ${Math.max(1,Math.min(13,Math.round(t.w*2)))})\n`;if(t.d)s+=`SetLineStyle(${n}, ${t.d=='7 5'?1:3})\n`;if(t.sz)s+=`SetPointSize(${n}, ${Math.max(1,Math.min(9,Math.round(t.sz*1.3)))})\n`;if(t.sh===0)s+=`SetVisibleInView(${n}, 1, false)\n`;if(o.t!='Ang'&&o.t!='Len')s+=`ShowLabel(${n}, ${lab(o)?'true':'false'})\n`}}finally{objs.forEach((o,i)=>o.n=old[i])}return s}
function gg0(){const N=i=>byId(i).n;return objs.map(o=>{const a=o.a,c={P:()=>`(${a[0]}, ${a[1]})`,Mid:()=>`Midpoint(${N(a[0])}, ${N(a[1])})`,Seg:()=>`Segment(${N(a[0])}, ${N(a[1])})`,Line:()=>`Line(${N(a[0])}, ${N(a[1])})`,Ray:()=>`Ray(${N(a[0])}, ${N(a[1])})`,Circ:()=>`Circle(${N(a[0])}, ${N(a[1])})`,Circ3:()=>`Circle(${N(a[0])}, ${N(a[1])}, ${N(a[2])})`,Ineq:()=>String(a[4]),Foot3:()=>`ClosestPoint(Line(${N(a[1])}, ${N(a[2])}), ${N(a[0])})`,BisF:()=>`Intersect(AngleBisector(${N(a[1])}, ${N(a[0])}, ${N(a[2])}), Line(${N(a[1])}, ${N(a[2])}))`,
 Nine:()=>`Circle(Midpoint(TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 3), TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 4)), Distance(TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 3), ${N(a[0])}) / 2)`,
 // các loại GeoGebra không có lệnh tương ứng: xuất dạng tĩnh theo toạ độ hiện tại
 ExCen:()=>o.v?`(${+o.v[0].toFixed(6)}, ${+o.v[1].toFixed(6)})`:'',ExCirc:()=>o.v?`Circle((${+o.v.c[0].toFixed(6)}, ${+o.v.c[1].toFixed(6)}), ${+o.v.r.toFixed(6)})`:'',
 Ext:()=>o.v?`Segment((${+o.v.p[0].toFixed(6)}, ${+o.v.p[1].toFixed(6)}), (${+(o.v.p[0]+o.v.d[0]).toFixed(6)}, ${+(o.v.p[1]+o.v.d[1]).toFixed(6)}))`:'',
 Rad:()=>o.v?`Line((${+o.v.p[0].toFixed(6)}, ${+o.v.p[1].toFixed(6)}), (${+(o.v.p[0]+o.v.d[0]).toFixed(6)}, ${+(o.v.p[1]+o.v.d[1]).toFixed(6)}))`:'',Sys:()=>'',RegOp:()=>'',Dim:()=>'',Brace:()=>'',Call:()=>'',CTan:()=>o.v?`Line((${+o.v.p[0].toFixed(6)}, ${+o.v.p[1].toFixed(6)}), (${+(o.v.p[0]+o.v.d[0]).toFixed(6)}, ${+(o.v.p[1]+o.v.d[1]).toFixed(6)}))`:'',Integ:()=>`Integral(${N(a[0])}, ${a[1]}, ${a[2]})`,IntegB:()=>`IntegralBetween(${N(a[0])}, ${N(a[1])}, ${a[2]}, ${a[3]})`,TanF:()=>`Tangent(${N(a[1])}, ${N(a[0])})`,TanFx:()=>`Tangent(${a[1]}, ${N(a[0])})`,Orth:()=>`TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 4)`,Cen:()=>`TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 2)`,Inc:()=>`TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 1)`,Cir:()=>`TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 3)`,InCirc:()=>`Circle(TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 1), Distance(TriangleCenter(${N(a[0])}, ${N(a[1])}, ${N(a[2])}, 1), Line(${N(a[0])}, ${N(a[1])})))`,Perp:()=>`PerpendicularLine(${N(a[0])}, ${N(a[1])})`,Par:()=>`Line(${N(a[0])}, ${N(a[1])})`,PBis:()=>`PerpendicularBisector(${N(a[0])}, ${N(a[1])})`,ABis:()=>`AngleBisector(${N(a[0])}, ${N(a[1])}, ${N(a[2])})`,Foot:()=>`ClosestPoint(${N(a[1])}, ${N(a[0])})`,Inter:()=>`Intersect(${N(a[0])}, ${N(a[1])}${byId(a[0]).v&&byId(a[0]).v.d&&byId(a[1]).v&&byId(a[1]).v.d?'':', ('+(o.v||[0,0]).join(', ')+')'})`,On:()=>`ClosestPoint(${N(a[0])}, (${(o.v||[0,0]).join(', ')}))`,Poly:()=>`Polygon(${a.map(N).join(', ')})`,Ang:()=>{const A=byId(a[0]).v||[0,0],B=byId(a[1]).v||[0,0],C=byId(a[2]).v||[0,0],ccw=crs(sub(A,B),sub(C,B))>=0,m=o.s.am||'int',sw=m=='int'?!ccw:m=='ref'?ccw:false;return sw?`Angle(${N(a[2])}, ${N(a[1])}, ${N(a[0])})`:`Angle(${N(a[0])}, ${N(a[1])}, ${N(a[2])})`},Len:()=>`Distance(${N(a[0])}, ${N(a[1])})`,RefL:()=>`Reflect(${N(a[0])}, ${N(a[1])})`,RefP:()=>`Reflect(${N(a[0])}, ${N(a[1])})`,Rot:()=>`Rotate(${N(a[0])}, ${a[2]}°, ${N(a[1])})`,Dil:()=>`Dilate(${N(a[0])}, ${a[2]}, ${N(a[1])})`,Tr:()=>`Translate(${N(a[0])}, Vector(${N(a[1])}, ${N(a[2])}))`,CircR:()=>`Circle(${N(a[0])}, ${a[1]})`,
Curve:()=>`Curve(${ggExpr(a[0])}, ${ggExpr(a[1])}, ${a[2]}, ${a[3]}, ${a[4]})`,
XPt:()=>`Intersect(${N(a[0])}, ${N(a[1])}, ${+a[2]+1})`,
IVert:()=>o.v?`(${+o.v[0].toFixed(6)}, ${+o.v[1].toFixed(6)})`:'(0, 0)',
FCalc:()=>fcDefn(o,N).replace(/\binf\b/,'Infinity'),
ALine:()=>`Line((${a[1]}, ${a[2]}), (${+a[1]+ +a[3]}, ${+a[2]+ +a[4]}))`,
Fn:()=>{const ex=ggExpr(a[0]);return o.s.dom?`If(${ggExpr(o.s.dom).replace(/,/g,' && ')}, ${ex})`:ex},
IneqG:()=>`${ggExpr(a[0])} ${a[1]} ${ggExpr(a[2])}`,
Impl:()=>`${ggExpr(a[0])} = ${ggExpr(a[2])}`,
Slider:()=>`Slider(${a[1]}, ${a[2]}, ${a[3]})\nSetValue(${o.n}, ${a[0]})`,
FPt:()=>{const f=N(a[0]),k=a[3]+1;return a[4]=='yint'?`Intersect(${f}, yAxis)`:a[4]=='root'?`Element(Roots(${f}, ${a[1]}, ${a[2]}), ${k})`:a[4]=='cross'?`Element(Intersect(${f}, ${N(a[5])}, ${a[1]}, ${a[2]}), ${k})`:a[4]=='infl'?`Element(InflectionPoint(${f}, ${a[1]}, ${a[2]}), ${k})`:`Element(Extremum(${f}, ${a[1]}, ${a[2]}), ${k})`}}[o.t];return c?(o.t=='IneqG'||o.t=='Impl'?o.n+': '+c():o.n+' = '+c()):'# '+o.n+': chưa hỗ trợ xuất sang GeoGebra ('+o.t+')'}).join('\n')+'\n'}
$('aside:last-of-type').onclick=e=>{const x=e.target.dataset.x;if(!x)return;
 if(x=='tikz')openTikz();
 else if(x=='svg'||x=='crop'){startCrop()}
 else if(x=='gg')open('Dán từng dòng vào ô Nhập của GeoGebra để đối chiếu',gg(),'geogebra.txt','text/plain');
 else if(x=='save')open('Lưu tài liệu (JSON)',snap(),'geometry.json','application/json');
 else if(x=='open')open('Dán JSON rồi bấm Nạp','', 'geometry.json','application/json',1);
 else if(x=='show'){objs.forEach(o=>o.s.sh=1);commit()}
 else if(x=='new'&&confirm('Xóa toàn bộ hình?')){objs=[];nid=1;sel=null;commit()}};
const PAR={Fn:[[0,'Biểu thức f(x) =']],Curve:[[0,'x(t) ='],[1,'y(t) ='],[3,'t từ'],[4,'đến']],Rot:[[2,'Góc (°)']],Dil:[[2,'Hệ số k']],CircR:[[1,'Bán kính']],SL:[[1,'Độ dài'],[2,'Góc (°)']],Slider:[[0,'Giá trị'],[1,'Nhỏ nhất'],[2,'Lớn nhất'],[3,'Bước']],Txt:[[2,'Nội dung']],Dim:[[2,'Khoảng cách (đổi dấu = đổi phía)']],Brace:[[2,'Độ sâu (đổi dấu = đổi phía)']],Call:[[1,'Dời ngang'],[2,'Dời dọc'],[3,'Nội dung']]};
let plm=false,slDrag=0;const anim=new Set();let animT=0;
function runAnim(){if(animT||!anim.size)return;const step=()=>{animT=0;if(!anim.size)return;for(const id of anim){const o=byId(id);if(!o){anim.delete(id);continue}
  if(o.t=='Slider'){const lo=+o.a[1],hi=+o.a[2],st=Math.max(+o.a[3]||0,(hi-lo)/240);o._d=o._d||1;let v=+o.a[0]+o._d*st;if(v>=hi){v=hi;o._d=-1}if(v<=lo){v=lo;o._d=1}o.a[0]=v}
  else if(o.t=='On'){const L=byId(o.a[0]).v;if(L&&L.d){o._d=o._d||1;const lo=isFinite(L.lo)?L.lo:-1,hi=isFinite(L.hi)?L.hi:1;let t=o.a[1]+o._d*(hi-lo)/200;if(t>hi){t=hi;o._d=-1}if(t<lo){t=lo;o._d=1}o.a[1]=t}else o.a[1]+=0.03}}
  recompute();render();animT=requestAnimationFrame(step)};animT=requestAnimationFrame(step)}
function conv(t,key,pre){let i;while((i=t.indexOf(key))>=0){let j=i+key.length,d=1;while(j<t.length&&d){if(t[j]=='(')d++;else if(t[j]==')')d--;j++}t=t.slice(0,i)+pre+'{'+t.slice(i+key.length,d?j:j-1)+'}'+t.slice(j)}return t}
function texOf(s){const B=String.fromCharCode(92);let t=conv(conv(s,'sqrt(',B+'sqrt'),'^(','^');t=t.replace(/\^(\d{2,}|\d+\.\d+)/g,'^{$1}');t=t.split('*').join(B+'cdot ').split('<=').join(B+'le ').split('>=').join(B+'ge ').split('pi').join(B+'pi ').replace(/(arcsin|arccos|arctan|asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|ln|lg|log|exp)/g,(m0)=>B+({asin:'arcsin',acos:'arccos',atan:'arctan'}[m0]||m0)+' ');return t}
function renderTex(s){try{if(typeof katex!='undefined')return katex.renderToString(texOf(s),{output:'htmlAndMathml',throwOnError:false,strict:'ignore'})}catch(e){}return esc(s)}
function exprRes(v){if(!v)return 'không xác định';if(v.err)return 'Lỗi: '+v.err;const f=x=>x.toFixed(Math.max(G.dec,2));if(v.cmp)return (v.ok?'✓ đúng':'✗ sai')+'  ('+f(v.l)+' '+v.cmp+' '+f(v.r)+', lệch '+Math.abs(v.l-v.r).toExponential(1)+')';return '= '+f(v.val)}
function valOf(o,val){const v=o.v,f=x=>(+x).toFixed(G.dec);
 if(o.t=='Slider'&&v)return `<input type="range" data-sl="${o.id}" min="${o.a[1]}" max="${o.a[2]}" step="${o.a[3]}" value="${o.a[0]}" style="width:55%"> ${f(o.a[0])} <button class="sm" data-pl="${o.id}">${anim.has(o.id)?'Dừng':'Chạy'}</button>`;
 if(o.t=='Curve')return renderTex('('+o.a[0]+', '+o.a[1]+')')+'<div>'+esc(o.a[2]+' từ '+o.a[3]+' đến '+o.a[4])+'</div>';if(o.t=='Fn')return renderTex(o.n+'('+(o.s.av||'x')+')='+o.a[0]+(o.s.dom?',\\;'+o.s.dom:''));if(o.t=='IneqG'||o.t=='Impl')return renderTex(o.a[0]+o.a[1]+o.a[2]);if(o.t=='Check')return `<label><input type="checkbox" data-ck="${o.id}"${+o.a[0]?' checked':''}> ${esc(o.a[1])}</label>`;
 if(o.t=='Expr')return renderTex(o.a[0])+'<div>'+esc(exprRes(v))+'</div>';
 if(v&&o.t=='FCalc')return esc(v.txt);if(v&&(o.t=='Area'||o.t=='Slope'))return esc(f(v.val));
 if(v&&(v.k=='ell'||v.k=='hyp'))return esc(`a = ${f(v.a)}; b = ${f(v.b)}`);
 if(v&&isAr(o))return esc(`r = ${f(v.r)}; cung = ${f(Math.abs(v.sw)*180/Math.PI)}°`);
 return esc(val)}
function aPrev(){const s=$('#ain').value.trim(),out=$('#aout');if(!s||isCmdInput(s)){out.innerHTML='';return}
 let sp=null,er='';try{sp=fnSplit(s)}catch(e){er=e.message}
 if(er){out.innerHTML='<div style="color:var(--mu)">'+esc(er)+'</div>';return}
 if(sp){let e0=fnErr({a:[sp.body],s:sp.dom?{dom:sp.dom}:{}});e0=/^Không hiểu “[a-df-wz]”$/.test(e0)?'':fnMsg(e0);
  out.innerHTML=renderTex((sp.n||'f')+'(x)='+sp.body)+'<div style="color:var(--mu)">'+(e0?'Lỗi: '+esc(e0):'Hàm số — nhấn Enter để vẽ')+(sp.dom?' · với '+esc(sp.dom):'')+'</div>';return}
 out.innerHTML=renderTex(s)+'<div style="color:var(--mu)">'+esc(exprRes(evalExpr(s)))+'</div>'}
$('#ain').addEventListener('input',aPrev);
$('#ain').addEventListener('keydown',e=>{if(1)return;const s=e.target.value.trim();if(!s)return;const m=s.match(/^([A-Za-z][A-Za-z0-9]*)=([^=<>]+)$/);let o;
 if(m&&!names()[m[1]]){o=mk('Expr',[m[2]]);o.n=m[1]}else o=mk('Expr',[s]);e.target.value='';$('#aout').innerHTML='';commit()});
$('#list').addEventListener('input',e=>{const id=+e.target.dataset.sl;if(!id)return;const o=byId(id);if(!o)return;o.a[0]=+e.target.value;slDrag=1;recompute();render()});
$('#list').addEventListener('change',e=>{if(e.target.dataset.sl){slDrag=0;commit()}});
$('#list').addEventListener('click',e=>{const id=+e.target.dataset.pl;if(!id)return;e.stopImmediatePropagation();anim.has(id)?anim.delete(id):anim.add(id);runAnim();alg()},true);
$('#cm').addEventListener('input',e=>{if(e.target.id=='cmc'){msObjs().forEach(o=>{o.s[isP(o)?'pf':'c']=e.target.value});render()}});
$('#cm').addEventListener('change',e=>{if(e.target.id=='cmc')commit()});
// ===== Cột Đại số kiểu GeoGebra: nhóm theo loại, ô nhập ở cuối cột, vẽ bằng lệnh, gợi ý lệnh, bàn phím ảo =====
const CATS=[['pt','Điểm'],['seg','Đoạn thẳng'],['vec','Vectơ'],['line','Đường thẳng'],['ray','Tia'],['conic','Đường tròn / Conic'],['arc','Cung và quạt'],['poly','Đa giác'],['ineq','Bất phương trình'],['reg','Miền tô'],['ang','Góc'],['fn','Hàm số'],['ineq','Bất phương trình'],['impl','Phương trình ẩn'],['num','Số'],['txt','Chữ'],['locus','Quỹ tích, họ đường'],['ann','Chú thích']];
const catOf=o=>isP(o)?'pt':o.t=='Seg'?'seg':o.t=='Vec'?'vec':o.t=='Ray'?'ray':o.t=='Ineq'?'ineq':isL(o)?'line':(isC(o)||o.t=='Ell'||o.t=='Hyp'||o.t=='Parab'||o.t=='Con5')?'conic':isAr(o)?'arc':(o.t=='Poly'||o.t=='PLine')?'poly':isReg(o)||o.t=='Sys'||o.t=='RegOp'?'reg':o.t=='Ang'?'ang':o.t=='Txt'?'txt':(o.t=='Locus'||o.t=='Fam'||o.t=='Env')?'locus':o.t=='Fn'||o.t=='Curve'?'fn':o.t=='IneqG'?'ineq':o.t=='Impl'?'impl':(o.t=='Dim'||o.t=='Brace'||o.t=='Call')?'ann':'num';
const GGN={Fam:'Family',Env:'Envelope',Dim:'Dimension',Brace:'Brace',Call:'Callout',Foot3:'FootOf',BisF:'BisectorFoot',Ext:'Extension',ExCen:'Excenter',ExCirc:'Excircle',Nine:'NinePointCircle',Rad:'RadicalAxis',Sys:'Region',CTan:'CommonTangent',Integ:'Integral',IntegB:'IntegralBetween',TanF:'Tangent',TanFx:'Tangent',Orth:'Orthocenter',Cen:'Centroid',Inc:'Incenter',Cir:'Circumcenter',InCirc:'Incircle',Mid:'Midpoint',Seg:'Segment',Line:'Line',Ray:'Ray',Circ:'Circle',Circ3:'Circle',Perp:'PerpendicularLine',Par:'Line',PBis:'PerpendicularBisector',ABis:'AngleBisector',Foot:'ClosestPoint',Inter:'Intersect',On:'Point',Poly:'Polygon',Ang:'Angle',Len:'Distance',RefL:'Reflect',RefP:'Reflect',Rot:'Rotate',Dil:'Dilate',Tr:'Translate',CircR:'Circle',CircC:'Compass',Polar:'Polar',Vec:'Vector',PLine:'Polyline',Semi:'Semicircle',Arc3:'CircumcircularArc',ArcC:'CircularArc',Sect3:'CircumcircularSector',SectC:'CircularSector',Ell:'Ellipse',Hyp:'Hyperbola',Parab:'Parabola',Locus:'Locus',Area:'Area',Slope:'Slope',Ctr:'Center',TP:'TangentPoint',RV:'RegularPolygonVertex',SL:'PointAtDistance',Con5:'Conic',RefC:'Reflect'};
const algCol=new Set();
function defn(o){const nm=n=>window.GSM?GSM.nm(n):`<b>${esc(n)}</b>`,nn=i=>{const x=byId(i);return x?x.n:'?'},a=o.a,f=x=>(+x).toFixed(G.dec),NB=`<b>${esc(o.n)}</b> = `;if(o.t=='TanF')return NB+'Tangent('+nn(a[1])+', '+nn(a[0])+')';if(o.t=='IVert')return NB+'Đỉnh '+(a[0]+1)+' của miền nghiệm';if(o.t=='XPt')return NB+'Intersect('+nn(a[0])+', '+nn(a[1])+(xIdxShow(o)?', '+(a[2]+1):'')+')';if(o.t=='FCalc')return NB+fcDefn(o,nn);if(o.t=='ALine')return NB+'Asymptote('+nn(a[0])+')';if(o.t=='FPt'&&a[4]=='yint')return NB+'Intersect('+nn(a[0])+', yAxis)';if(o.t=='FPt'&&a[4]=='cross')return NB+'Intersect('+nn(a[0])+', '+nn(a[5])+', '+(a[3]+1)+')';if(o.t=='FPt')return(a[4]=='root'?'Root':a[4]=='infl'?'InflectionPoint':'Extremum')+'('+nn(a[0])+', '+a[1]+', '+a[2]+', '+(a[3]+1)+')';
 if(o.t=='P')return (window.GSM&&GSM.row(o.n,`(${f(a[0])}; ${f(a[1])})`))||`${nm(o.n)} = (${f(a[0])}; ${f(a[1])})`;
 if(['Expr','Slider','Fn','Curve','IneqG','Impl','Check'].includes(o.t))return `${nm(o.n)}`;
 if(o.t=='Txt')return `${nm(o.n)} = “${esc(a[2])}”`;
 if(o.t=='RegOp')return `${nm(o.n)} = ${esc(rgLabel(o))}`;
 let s=(GGN[o.t]||o.t)+'('+refs(o).map(nn).join(', ')+')';
 if(o.t=='ExCen'||o.t=='ExCirc')s=`${GGN[o.t]}(${nn(a[0])}, ${nn(a[1])}, ${nn(a[2])}, ${a[3]+1})`;else if(o.t=='Ineq')s=String(a[4]).replace(/<=/g,'≤').replace(/>=/g,'≥');else if(o.t=='CTan')s=`CommonTangent(${nn(a[0])}, ${nn(a[1])}, ${a[2]+1})`;else if(o.t=='Integ')s=`Integral(${nn(a[0])}, ${a[1]}, ${a[2]})`;else if(o.t=='IntegB')s=`IntegralBetween(${nn(a[0])}, ${nn(a[1])}, ${a[2]}, ${a[3]})`;else if(o.t=='TanF')s=`Tangent(${nn(a[1])}, ${nn(a[0])})`;else if(o.t=='TanFx')s=`Tangent(${a[1]}, ${nn(a[0])})`;else if(o.t=='Rot')s=`Rotate(${nn(a[0])}, ${a[2]}°, ${nn(a[1])})`;else if(o.t=='Dil')s=`Dilate(${nn(a[0])}, ${a[2]}, ${nn(a[1])})`;else if(o.t=='Tr')s=`Translate(${nn(a[0])}, Vector(${nn(a[1])}, ${nn(a[2])}))`;else if(o.t=='CircR')s=`Circle(${nn(a[0])}, ${a[1]})`;
 return `${nm(o.n)} = ${esc(s)}`}
// Phương trình đường biên của bất phương trình theo hệ số gốc: x + y = 4, 2x − y = 1, x = 0
function ineqEq(v){const f=x=>String(+(+x).toFixed(Math.max(G.dec,2))),t=(k,n)=>(Math.abs(k)==1?'':f(Math.abs(k)))+n;let s='';if(v.A)s+=(v.A<0?'−':'')+t(v.A,'x');if(v.B){const b=t(v.B,'y');s+=s?(v.B<0?' − ':' + ')+b:(v.B<0?'−':'')+b}return s+' = '+f(-v.C).replace('-','−')}
function valText(o){const v=o.v;if(!v)return 'không xác định';const f=x=>(+x).toFixed(G.dec);
 if(isP(o))return `(${f(v[0])}; ${f(v[1])})`;if(o.t=='Seg'||o.t=='Vec')return f(len(v.d));
 if(o.t=='Ineq')return 'biên '+ineqEq(v);if(isL(o)){const n=nrm(v.d);return `${f(n[0])}x ${n[1]<0?'−':'+'} ${f(Math.abs(n[1]))}y = ${f(dot(n,v.p))}`}
 if(isC(o))return `(x ${v.c[0]<0?'+':'−'} ${f(Math.abs(v.c[0]))})² + (y ${v.c[1]<0?'+':'−'} ${f(Math.abs(v.c[1]))})² = ${f(v.r*v.r)}`;
 if(o.t=='Poly'){let s=0,p=0;v.forEach((q,i)=>{const w=v[(i+1)%v.length];s+=crs(q,w);p+=len(sub(w,q))});return `S = ${f(Math.abs(s)/2)}; chu vi = ${f(p)}`}
 if(o.t=='Fam')return v.fam.length+' vị trí';if((o.t=='Env'||o.t=='Locus')&&v.pts){const n=v.pts.reduce((a,r)=>a+r.length,0);return v.pts.length+' nhánh, '+n+' điểm'}if(o.t=='Ang')return f(v.th*180/Math.PI)+'°';if(o.t=='Len'||o.t=='Dim')return f(v.d);
 if(isReg(o))return (o.t=='Integ'?'∫ = ':'S = ')+(Number.isFinite(v.val)?f(v.val):'không xác định');if(o.t=='Area'||o.t=='Slope')return f(v.val);if(v.k=='ell'||v.k=='hyp')return `a = ${f(v.a)}; b = ${f(v.b)}`;if(isAr(o))return `r = ${f(v.r)}; cung = ${f(Math.abs(v.sw)*180/Math.PI)}°`;return ''}
function vHTML(o){const s=valText(o);return (o.v&&s&&window.GSM&&GSM.num(s))||'= '+esc(s)}
// Sửa tại chỗ trong cột Danh sách: ED = trạng thái ô sửa (id đối tượng, văn bản gốc, văn bản đang gõ, lỗi)
const ED={id:null,init:'',txt:'',err:'',pend:0,busy:0};
var RDN=null;// tên cũ của đối tượng đang được sửa: trong runInput, chữ này là TÊN (không phải tích của các đối tượng khác)
function alg(){if(slDrag)return;const ae=document.activeElement;if(ED.id!=null&&ae&&ae.id=='aed')return;algDraw()}
function edHTML(o){return `<input id="aed" class="aed" type="text" value="${esc(ED.txt)}" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="Sửa định nghĩa của ${esc(o.n)}"${ED.err?' aria-invalid="true" aria-describedby="aer"':''}>`+(ED.err?`<div id="aer" class="aer" role="alert">${esc(ED.err)}</div>`:'')}
function algDraw(){let h='';const seen=new Set();if(ALGTO){clearTimeout(ALGTO);ALGTO=0}
 if(ED.id!=null){const q=byId(ED.id);if(!q||!edInfo(q)){ED.id=null;ED.err=''}}
 for(const [k,name] of CATS){if(seen.has(k))continue;seen.add(k);const L=objs.filter(o=>catOf(o)==k);if(!L.length)continue;
  h+=`<div class="ac${algCol.has(k)?' col':''}" data-ac="${k}">${name}</div>`;if(algCol.has(k))continue;
  for(const o of L){const c=o.s.c||'var(--ink)',ed=o.id===ED.id;
   h+=`<div class="ar${o.id==sel||MS.s.has(o.id)?' s':''}${o.v?'':' u'}${ed?' ed':''}${o.id==sel&&!ed?' x':''}" data-i="${o.id}"><span class="dot" data-e="${o.id}" style="--c:${c};background:${o.s.sh===0?'transparent':c}"></span><div class="ad">${ed?edHTML(o):`<div>${defn(o)}</div><div class="av">${['Expr','Slider','Fn','Curve','IneqG','Impl','Check'].includes(o.t)?valOf(o,''):(o.t=='P'||o.t=='Txt'||o.t=='Brace'||o.t=='Call'||o.t=='RegOp'?'':o.t=='FCalc'?esc(o.v&&o.v.txt||''):vHTML(o))}</div>`}</div>${o.id==sel&&!ed?axHTML(o):''}</div>`}}
 $('#list').innerHTML=h}
$('#list').addEventListener('click',e=>{const k=e.target.closest('[data-ac]');if(k){const c=k.dataset.ac;algCol.has(c)?algCol.delete(c):algCol.add(c);alg()}});
// ===== Sửa tại chỗ (kiểu GeoGebra) =====
// Bấm vào một dòng của cột Danh sách: ô sửa hiện đúng văn bản định nghĩa (cú pháp như ô Nhập), Enter áp dụng, Esc huỷ, Tab / ↑ ↓ sang dòng khác.
// Áp dụng = chạy lại chính bộ phân tích của ô Nhập rồi đặt kết quả vào đối tượng cũ: giữ mã số, màu, nét, nhãn và mọi thứ đang dựa vào nó.
// Có lỗi thì hoàn lại nguyên trạng và báo ngay dưới ô sửa.
const COARSE=matchMedia('(pointer:coarse)');
const edNum=x=>{const v=+x;return Number.isFinite(v)?String(+v.toFixed(10)):String(x)};
const EDNAME=/^\s*([\p{L}][\p{L}\p{N}]*)\s*(?:\(\s*\p{L}\s*\))?\s*[=:]/u;
// Văn bản định nghĩa của một đối tượng: {t: chữ trong ô sửa, k: cách áp dụng}; null nếu không sửa bằng chữ được
//   k = 'p' qua bộ phân tích của ô Nhập | 'gen' lệnh dựng sẵn không có trong ô Nhập | 'txt' nội dung chữ | 'chk' nhãn hộp kiểm | 'lbl' nhãn
function edInfo(o){const a=o.a,n=o.n,F=edNum,nn=i=>{const x=byId(i);return x?x.n:'?'},T=(t,k)=>({t,k:k||'p'});
 switch(o.t){
  case'P':return T(n+' = ('+F(a[0])+', '+F(a[1])+')');
  case'Slider':return T(n+' = '+F(a[0]));
  case'Expr':{const r=evalExpr(a[0]);return T(r.cmp?String(a[0]):n+' = '+a[0])}
  case'Fn':return T(n+'('+(o.s.av||'x')+') = '+a[0]+(o.s.dom?' {'+o.s.dom+'}':''));
  case'Curve':return T(n+' = Curve('+a.join(', ')+')');
  case'Impl':case'IneqG':return T(a[0]+' '+a[1]+' '+a[2]+(o.s.dom?' {'+o.s.dom+'}':''));
  case'Ineq':return T(n+': '+a[4]);
  case'Txt':return T(String(a[2]==null?'':a[2]).replace(/\n/g,'\\n'),'txt');
  case'Check':return T(String(a[1]==null?'':a[1]),'chk');
  case'Call':return T(String(a[3]==null?'':a[3]),'lbl');
  case'Dim':case'Brace':return T(String(o.s.lt==null?'':o.s.lt),'lbl');
  case'FCalc':return T(n+' = '+fcDefn(o,nn));
  case'ALine':case'RegOp':case'IVert':return null;
  case'XPt':return T(n+' = Intersect('+nn(a[0])+', '+nn(a[1])+', '+(a[2]+1)+')','xpt');
  case'FPt':if(a[4]=='yint')return T(n+' = Intersect('+nn(a[0])+', yAxis)');if(a[4]=='cross')return T(n+' = Intersect('+nn(a[0])+', '+nn(a[5])+', '+(a[3]+1)+')');return T(n+' = '+(a[4]=='root'?'Root':a[4]=='infl'?'InflectionPoint':'Extremum')+'('+nn(a[0])+', '+F(a[1])+', '+F(a[2])+', '+(a[3]+1)+')','fpt');
  case'ExCen':case'ExCirc':return T(n+' = '+GGN[o.t]+'('+nn(a[0])+', '+nn(a[1])+', '+nn(a[2])+', '+(a[3]+1)+')');
  case'CTan':return T(n+' = CommonTangent('+nn(a[0])+', '+nn(a[1])+', '+(a[2]+1)+')');
  case'Integ':return T(n+' = Integral('+nn(a[0])+', '+a[1]+', '+a[2]+')');
  case'IntegB':return T(n+' = IntegralBetween('+nn(a[0])+', '+nn(a[1])+', '+a[2]+', '+a[3]+')');
  case'TanF':return T(n+' = Tangent('+nn(a[1])+', '+nn(a[0])+')');
  case'TanFx':return T(n+' = Tangent('+a[1]+', '+nn(a[0])+')');
  case'Rot':return T(n+' = Rotate('+nn(a[0])+', '+F(a[2])+'°, '+nn(a[1])+')');
  case'Dil':return T(n+' = Dilate('+nn(a[0])+', '+F(a[2])+', '+nn(a[1])+')');
  case'Tr':return T(n+' = Translate('+nn(a[0])+', Vector('+nn(a[1])+', '+nn(a[2])+'))');
  case'CircR':return T(n+' = Circle('+nn(a[0])+', '+F(a[1])+')');
  case'Inter':return T(n+' = Intersect('+nn(a[0])+', '+nn(a[1])+', '+(a[2]+1)+')');
  case'RefC':return T(n+' = Reflect('+nn(a[0])+', '+nn(a[1])+')');
  case'Foot3':case'BisF':case'Foot':case'Ext':case'TP':case'RV':case'SL':{const nr=NR[o.t]!=null?NR[o.t]:a.length;return T(n+' = '+GGN[o.t]+'('+a.map((v,i)=>i<nr?nn(v):F(v)).join(', ')+')','gen')}
  }
 return T(n+' = '+(GGN[o.t]||o.t)+'('+refs(o).map(nn).join(', ')+')')}
// Các trường biểu thức (viết bằng tên đối tượng) của một đối tượng: [chỗ chứa, khoá, tên biến]
function edFields(d){const r=[],add=(c,k,v)=>{if(c&&typeof c[k]=='string')r.push([c,k,v||'x'])},lv=d.t=='Fn'?(d.s.av||'x'):'x';
 if(d.t=='Expr'||d.t=='Fn')add(d.a,0,lv);else if(d.t=='Impl'||d.t=='IneqG'){add(d.a,0);add(d.a,2)}
 else if(d.t=='Curve'){const v=String(d.a[2]||'t');for(const i of[0,1,3,4])add(d.a,i,v)}
 add(d.s,'dom',lv);add(d.s,'cond');return r}
// Vị trí các tên đối tượng trong chuỗi đã chuẩn hoá của lex (cùng cách cắt chữ với lex): {s: chuỗi chuẩn hoá, R: [{s, e, d, o}]}
function lexSpans(src,N,lv,ks){const s=lexNorm(src),R=[];ks=ks||Object.keys(N).sort((a,b)=>b.length-a.length);let i=0;
 while(i<s.length){const c=s[i];
  if('0123456789.'.includes(c)){while(i<s.length&&'0123456789.'.includes(s[i]))i++}
  else if(c.toLowerCase()!=c.toUpperCase()){const rest=s.slice(i);let hit='';for(const f in FN)if(rest.startsWith(f)&&f.length>hit.length)hit=f;const k=ks.find(x=>rest.startsWith(x))||'';
   if(rest.startsWith('pi')&&k.length<2&&hit.length<2&&lv!='p')i+=2;
   else if(hit&&hit.length>=k.length)i+=hit.length;
   else if(lv!='x'&&c==lv)i++;
   else if(k){let d=0;const e=i+k.length;while(s[e+d]=="'")d++;R.push({s:i,e,d,o:N[k]});i=e+d}
   else i++}
  else if(c=='&'&&s[i+1]=='&')i+=2;
  else i+=((c=='<'||c=='>')&&s[i+1]=='=')?2:1}
 return{s,R}}
// Chữ ký các ký hiệu của một biểu thức (để kiểm tra đổi tên không làm biểu thức đổi nghĩa)
function edSig(src,lv,N,noMul){const z=[CX,CY,LEXTOL,LEXVAR];CX=0;CY=0;LEXTOL=true;LEXVAR=lv||'x';
 try{let T=lex(src,N);if(noMul)T=T.filter(t=>!(t.t=='p'&&t.v=='*'));return JSON.stringify(T.map(t=>t.t=='o'?'o'+t.v.id+"'".repeat(t.d||0):t.t+(t.v===undefined?'':String(t.v))))}catch(e){return'ERR:'+e.message}finally{CX=z[0];CY=z[1];LEXTOL=z[2];LEXVAR=z[3]}}
// Xếp lại objs sao cho đối tượng nào cũng đứng sau những đối tượng nó dựa vào (theo mã số và theo tên trong biểu thức); giữ thứ tự cũ khi không cần đổi; vòng lặp thì báo lỗi
function fixOrder(){const N=names(),ks=Object.keys(N).sort((a,b)=>b.length-a.length),by=new Map(objs.map(o=>[o.id,o])),st=new Map(),out=[];
 const deps=o=>{const s=new Set(refs(o).filter(i=>by.has(i)));for(const[c,k,lv]of edFields(o))for(const r of lexSpans(c[k],N,lv,ks).R)if(r.o)s.add(r.o.id);return[...s]};
 const vis=o=>{const z=st.get(o);if(z==2)return;if(z==1)throw new Error('Vòng lặp: “'+o.n+'” phụ thuộc vào chính nó (trực tiếp hoặc qua đối tượng khác)');st.set(o,1);for(const i of deps(o)){const x=by.get(i);if(x)vis(x)}st.set(o,2);out.push(o)};
 for(const o of objs)vis(o);objs=out}
function edDone(){fixOrder();recompute()}
// Đổi tên đối tượng và sửa lại tên trong các biểu thức đang dùng nó (có kiểm tra: biểu thức phải đọc ra đúng như cũ)
function edRename(o,nw){const old=o.n;if(nw===old)return;
 if(!idnF(nw)||FN[nw]!==undefined||nw=='x'||nw=='y'||nw=='pi')throw new Error('Tên “'+nw+'” không dùng được (trùng tên hàm hoặc biến x, y)');
 const N=names();if(N[nw]&&N[nw]!==o)throw new Error('Tên “'+nw+'” đã được dùng');
 const ks=Object.keys(N).sort((a,b)=>b.length-a.length),pl=[];
 for(const d of objs){if(d===o)continue;for(const[c,k,lv]of edFields(d))if(lexSpans(c[k],N,lv,ks).R.some(r=>r.o===o))pl.push([d,c,k,lv,edSig(c[k],lv,N)])}
 o.n=nw;const N2=names();
 for(const[d,c,k,lv,sg]of pl){const sp=lexSpans(c[k],N,lv,ks),mk2=mul=>{let s=sp.s;for(const r of sp.R.slice().reverse())if(r.o===o){const nx=s[r.e];s=s.slice(0,r.s)+nw+(mul&&nx&&/[\p{L}\p{N}(]/u.test(nx)?'*':'')+s.slice(r.e)}return s};
  // lần 1: thay thẳng tên (ax² → kx²); nếu tên mới dính với chữ kế bên thành tên khác thì lần 2 chèn dấu nhân; cả hai đều phải đọc ra đúng như cũ
  let s=mk2(0);if(edSig(s,lv,N2)!==sg){s=mk2(1);if(edSig(s,lv,N2,1)!==edSig(c[k],lv,N,1))throw new Error('Không đổi tên được: biểu thức của “'+d.n+'” sẽ bị hiểu khác đi. Hãy sửa biểu thức đó trước.')}
  c[k]=s;for(const q of Object.keys(d))if(q[0]=='_')delete d[q]}}
// Thanh trượt: "a = 2" đổi giá trị (giữ khoảng và bước, nới khoảng nếu cần); "a = Slider(min, max, bước)" đổi khoảng; có tên đối tượng khác thì thành biểu thức (đi đường phân tích chung)
function edSlider(o,text,px){const m=/^\s*(?:[\p{L}][\p{L}\p{N}]*\s*=\s*)?([\s\S]+)$/u.exec(text);if(!m)return false;const body=m[1].trim(),sm=/^Slider\s*\(([\s\S]*)\)$/i.exec(body);let args=null;
 if(sm){args=splitTop(sm[1]);if(args.length<2||args.length>3)throw new Error('Slider(min, max, bước)')}
 else{const N=names();if(lexSpans(body,N,'x').R.some(r=>r.o))return false}
 if(px&&px!==o.n)edRename(o,px);
 if(args){const v=args.map(val1);if(v.some(x=>!Number.isFinite(x)))throw new Error('Slider(min, max, bước) cần các số');const lo=v[0],hi=v[1],st=v.length>2?v[2]:((hi-lo)/100||0.1);if(!(hi>lo))throw new Error('Cần min < max');if(!(st>0))throw new Error('Bước phải lớn hơn 0');o.a=[Math.min(Math.max(+o.a[0],lo),hi),lo,hi,st]}
 else{const x=val1(body);if(!Number.isFinite(x))throw new Error('Cần một số');o.a[0]=x;if(x<+o.a[1])o.a[1]=x;if(x>+o.a[2])o.a[2]=x}
 return true}
// Các lệnh dựng sẵn không có trong ô Nhập (chân đường vuông góc, nét kéo dài…): sửa tên đối tượng và tham số theo vị trí
function edGen(o,text,px){const m=/^\s*(?:([\p{L}][\p{L}\p{N}]*)\s*=\s*)?(\p{L}+)\s*\(([\s\S]*)\)\s*$/u.exec(text),cmd=GGN[o.t];
 if(!m||m[2]!==cmd)throw new Error('Viết dạng '+cmd+'(…), ví dụ '+edInfo(o).t);
 const args=splitTop(m[3]),nr=NR[o.t]!=null?NR[o.t]:o.a.length,N=names();
 if(args.length!=o.a.length)throw new Error(cmd+' cần '+o.a.length+' đối số');
 const na=o.a.map((v,i)=>{const s=args[i].trim();
  if(i<nr){const x=N[s];if(!x||x===o)throw new Error('Không có đối tượng “'+s+'”');const old=byId(v);if(old&&catOf(old)!=catOf(x))throw new Error('Đối số '+(i+1)+' phải cùng loại với “'+old.n+'”');return x.id}
  const r=evalExpr(s);if(r.err||r.cmp||!Number.isFinite(r.val))throw new Error('Đối số '+(i+1)+' phải là một số');
  return typeof v=='string'&&!/^-?\d+(\.\d+)?$/.test(s)?s:r.val});
 if(px&&px!==o.n)edRename(o,px);o.a=na}
// Điểm trên đồ thị hàm số: Root(f, từ, đến, thứ tự) | Extremum(…) | InflectionPoint(…): điểm thứ k trong khoảng; đổi tên lệnh là đổi loại điểm
function edFpt(o,text,px){const m=/^\s*(?:([\p{L}][\p{L}\p{N}]*)\s*=\s*)?(Root|Extremum|InflectionPoint)\s*\(([\s\S]*)\)\s*$/u.exec(text);
 if(!m)throw new Error('Viết dạng Root(f, từ, đến, thứ tự), Extremum(…) hoặc InflectionPoint(…)');
 const args=splitTop(m[3]);if(args.length<3||args.length>4)throw new Error(m[2]+'(hàm số, từ, đến, thứ tự)');
 const f=names()[args[0].trim()];if(!f||f.t!='Fn')throw new Error('“'+args[0].trim()+'” không phải là hàm số');
 const lo=val1(args[1]),hi=val1(args[2]),k=args.length>3?Math.round(val1(args[3])):1;
 if(!Number.isFinite(lo)||!Number.isFinite(hi))throw new Error('“từ” và “đến” phải là số');if(!(hi>lo))throw new Error('Cần từ < đến');if(!(k>=1))throw new Error('Thứ tự điểm tính từ 1');
 o.t='FPt';o.a=[f.id,lo,hi,k-1,{Root:'root',Extremum:'ext',InflectionPoint:'infl'}[m[2]]];if(px&&px!==o.n)edRename(o,px)}
// Giao điểm tổng quát: Intersect(A, B [, thứ tự]): đổi đối tượng hay thứ tự là đổi giao điểm được bám theo
function edXPt(o,text,px){const m=/^\s*(?:([\p{L}][\p{L}\p{N}]*)\s*=\s*)?Intersect\s*\(([\s\S]*)\)\s*$/u.exec(text);
 if(!m)throw new Error('Viết dạng Intersect(A, B) hoặc Intersect(A, B, thứ tự)');
 const args=splitTop(m[2]);if(args.length<2||args.length>3)throw new Error('Intersect(đối tượng 1, đối tượng 2, thứ tự)');
 const A=argObj(args[0]),B=argObj(args[1]);
 if(!A||!B||A.num!==undefined||B.num!==undefined||A===o||B===o||!pathKind(A)||!pathKind(B))throw new Error('Intersect cần hai đối tượng là đường: hàm số, đường cong, đường thẳng, đường tròn, trục toạ độ…');
 const k=args.length>2?Math.round(val1(args[2])):1;if(!(k>=1))throw new Error('Thứ tự giao điểm tính từ 1');
 if((isL(A)||isC(A))&&(isL(B)||isC(B))){if(k>2||!A.v||!B.v||!inter(A.v,B.v,k-1))throw new Error('Không có giao điểm thứ '+k);o.t='Inter';o.a=[A.id,B.id,k-1];if(px&&px!==o.n)edRename(o,px);return}// đường thẳng / đường tròn: giao điểm chính xác như lệnh Intersect thường
 const all=xAll(A,B);if(k>all.length)throw new Error(all.length?'Trong khung nhìn hiện tại chỉ có '+all.length+' giao điểm':'Không có giao điểm trong khung nhìn hiện tại (hãy thu nhỏ để thấy rộng hơn)');
 const q=all[k-1];o.t='XPt';o.a=[A.id,B.id,k-1,q[0],q[1]];o.v=null;/* bỏ vị trí cũ: bộ bám theo xuất phát từ giao điểm mới chọn */if(px&&px!==o.n)edRename(o,px)}
// Áp dụng văn bản đã sửa cho một đối tượng; trả về đối tượng, hoặc ném Error (khi đó mọi thay đổi đã được hoàn lại)
function edApply(o,text){const id=o.id,s0=sel,bak=snap();
 try{edApply0(o,String(text).trim())}catch(x){load(bak);sel=byId(s0)?s0:null;throw x}
 return byId(id)}
function edApply0(o,text){const inf=edInfo(o);if(!inf)throw new Error('Đối tượng này chưa sửa được bằng chữ');
 if(!text&&inf.k!='lbl')throw new Error('Chưa nhập gì. Nhập định nghĩa mới, hoặc nhấn Esc để huỷ.');
 if(inf.k=='txt'){o.a[2]=text.replace(/\\n/g,'\n');return edDone()}
 if(inf.k=='chk'){o.a[1]=text;return edDone()}
 if(inf.k=='lbl'){if(o.t=='Call')o.a[3]=text;else if(text)o.s.lt=text;else delete o.s.lt;return edDone()}
 const pm=EDNAME.exec(text),px=pm?pm[1]:null;
 if(inf.k=='gen'){edGen(o,text,px);return edDone()}
 if(inf.k=='fpt'){edFpt(o,text,px);return edDone()}
 if(inf.k=='xpt'){edXPt(o,text,px);return edDone()}
 if(o.t=='Slider'&&edSlider(o,text,px))return edDone();
 // đường chung: gỡ tên cũ khỏi bảng tên rồi chạy bộ phân tích của ô Nhập, sau đó chép kết quả vào chính đối tượng này
 const n0=nid,oldN=o.n,lt=o.s.lt;o.n='\u0001';if(lt!==undefined)delete o.s.lt;
 let nw;RDN=oldN;try{nw=runInput(text)}finally{RDN=null;o.n=oldN;if(lt!==undefined)o.s.lt=lt}
 if(!nw)throw new Error('Chưa hiểu định nghĩa này');
 if(nw.id<n0)throw new Error('Tên “'+(px||nw.n)+'” đã được dùng');
 const newN=px&&nw.n===px?px:oldN,keep={};
 for(const k in o.s)if(k!='dom'&&k!='av'&&k!='inv')keep[k]=o.s[k];
 o.t=nw.t;o.a=nw.a;o.s=Object.assign(keep,nw.s);
 objs=objs.filter(x=>x!==nw);if(nid==nw.id+1)nid=nw.id;
 for(const k of Object.keys(o))if(k[0]=='_')delete o[k];
 // Translate(A, Vector(B, C)) dựng kèm một vectơ phụ không ai dùng: bỏ đi
 if(o.t=='Tr')objs=objs.filter(x=>!(x.id>=n0&&x.t=='Vec'&&!objs.some(y=>y!==x&&refs(y).includes(x.id))));
 if(newN!==oldN)edRename(o,newN);
 return edDone()}
// ----- ô sửa trên giao diện -----
function edStart(id){const o=byId(id);if(!o||!edInfo(o))return false;
 if(ED.id===id){const j=$('#aed');if(j)j.focus();return true}
 if(ED.id!=null)edClose(true,'quiet');
 const inf=edInfo(o);ED.id=id;ED.init=inf.t;ED.txt=inf.t;ED.err='';ED.pend=0;algDraw();
 const i=$('#aed');if(i){i.focus();const p=i.value.length;i.setSelectionRange(p,p);if(i.scrollIntoView)i.scrollIntoView({block:'nearest'})}return true}
// Đóng ô sửa. apply=false: huỷ. mode: không có = Enter (lỗi thì giữ con trỏ trong ô), 'blur' = rời ô (lỗi thì vẫn hiện lỗi), 'quiet' = sang dòng khác (lỗi thì bỏ và báo)
function edClose(apply,mode){if(ED.id==null||ED.busy)return true;ED.busy=1;
 try{const i=$('#aed'),o=byId(ED.id),pos=i?[i.selectionStart,i.selectionEnd]:null;if(i)ED.txt=i.value;const t=ED.txt.trim();
  if(!o||!apply||t===ED.init.trim()){ED.id=null;ED.err='';algDraw();return true}
  try{edApply(o,t)}catch(x){const msg=String(x&&x.message||x);
   if(mode=='quiet'){ED.id=null;ED.err='';toast('Không áp dụng được cho “'+o.n+'”: '+msg);algDraw();return false}
   ED.err=msg;algDraw();if(mode!='blur'){const j=$('#aed');if(j){j.focus();if(pos)j.setSelectionRange(pos[0],pos[1])}}return false}
  ED.id=null;ED.err='';commit();return true}
 finally{ED.busy=0}}
// Sang dòng kế (dir=1) hoặc dòng trước (dir=-1): áp dụng dòng đang sửa rồi mở ô sửa của dòng đó
function edMove(dir){const rows=[...document.querySelectorAll('#list .ar[data-i]')].map(r=>+r.dataset.i).filter(i=>{const q=byId(i);return q&&(i===ED.id||edInfo(q))}),nx=rows[rows.indexOf(ED.id)+dir];
 if(!edClose(true))return;if(nx==null||!byId(nx)){if(dir>0&&$('#ain'))$('#ain').focus();return}
 sel=nx;refresh();edStart(nx)}
// Dòng do một lệnh tạo ra (tiệm cận, miền tô…) không có văn bản để sửa: nói rõ lý do
function edNo(o){toast('“'+o.n+'” do một lệnh tạo ra nên chưa sửa được bằng chữ. Hãy sửa các đối tượng mà nó dựa vào.')}
// Hai nút trên dòng đang chọn
function axHTML(o){return`<span class="ax"><button type="button" class="ib" data-ax="dup" title="Nhân đôi" aria-label="Nhân đôi ${esc(o.n)}">${icon('copy')}</button><button type="button" class="ib" data-ax="del" title="Xoá (Delete)" aria-label="Xoá ${esc(o.n)}">${icon('close')}</button></span>`}
// Nhân đôi: bản sao cùng định nghĩa, cùng kiểu dáng (trừ nhãn), tên mới; điểm tự do lệch đi một chút; rồi mở ô sửa của bản sao
function edDup(id){const o=byId(id);if(!o)return;const a=JSON.parse(JSON.stringify(o.a)),s=JSON.parse(JSON.stringify(o.s));
 if(o.t=='P'&&a.length>1){a[0]=+(a[0]+0.5).toFixed(6);a[1]=+(a[1]-0.5).toFixed(6)}
 delete s.lt;const c=mk(o.t,a,s);recompute();msSet([c.id]);commit();if(edInfo(c))edStart(c.id)}
// F2: sửa đối tượng đang chọn
addEventListener('keydown',e=>{if(e.key!='F2'||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;
 if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable]'))return;if(sel==null||!byId(sel))return;e.preventDefault();if(!edStart(sel))edNo(byId(sel))});
$('#list').addEventListener('keydown',e=>{const t=e.target;if(!t||t.id!='aed')return;
 if(e.key=='Enter'){e.preventDefault();if(!e.isComposing)edClose(true)}
 else if(e.key=='Escape'){e.preventDefault();e.stopPropagation();edClose(false)}
 else if(e.key=='Tab'||((e.key=='ArrowDown'||e.key=='ArrowUp')&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey)){e.preventDefault();edMove(e.key=='ArrowUp'||(e.key=='Tab'&&e.shiftKey)?-1:1)}});
$('#list').addEventListener('input',e=>{const t=e.target;if(!t||t.id!='aed')return;ED.txt=t.value;if(ED.err){ED.err='';const r=$('#aer');if(r)r.remove();t.removeAttribute('aria-invalid');t.removeAttribute('aria-describedby')}});
// Rời ô sửa: nếu là bấm chuột / chạm thì đợi bấm xong (để cú bấm vào dòng khác, nút tròn hay tiêu đề nhóm không bị nuốt) rồi mới áp dụng
let edDown=0;
const edUp=()=>{edDown=0;if(ED.id!=null&&ED.pend)setTimeout(()=>{if(ED.id!=null&&ED.pend){ED.pend=0;edClose(true,'blur')}},0)};
addEventListener('pointerdown',()=>{edDown=1},true);addEventListener('pointerup',edUp,true);addEventListener('pointercancel',edUp,true);
$('#list').addEventListener('focusout',e=>{const t=e.target;if(!t||t.id!='aed'||ED.id==null||ED.busy)return;ED.txt=t.value;
 const r=e.relatedTarget;if(r&&r.closest&&r.closest('.ar.ed'))return;
 if(edDown){ED.pend=1;return}
 edClose(true,'blur')});
$('#algt').onclick=()=>{$('main').classList.toggle('noalg');R=null;render()};
// --- lệnh (cú pháp GeoGebra) ---
const CMDS={Excenter:'( <A>, <B>, <C>, <k> )  tâm bàng tiếp đối diện đỉnh thứ k (1..3, mặc định 1)',Excircle:'( <A>, <B>, <C>, <k> )  đường tròn bàng tiếp đối diện đỉnh thứ k (1..3, mặc định 1)',NinePointCircle:'( <A>, <B>, <C> )  đường tròn Euler (chín điểm)',RadicalAxis:'( <Đường tròn>, <Đường tròn> )  trục đẳng phương',Region:'( <BPT1>, <BPT2>, … )  tô riêng miền nghiệm của hệ bất phương trình (tự tắt tô từng bất phương trình)',CommonTangent:'( <Đường tròn>, <Đường tròn> )  các tiếp tuyến chung  |  thêm số k = 1..4 để chọn một đường',Integral:'( <f>, <a>, <b> )  tô miền giữa đồ thị và trục hoành, giá trị tích phân',IntegralBetween:'( <f>, <g>, <a>, <b> )  tô miền giữa hai đồ thị, giá trị là diện tích',Orthocenter:'( <A>, <B>, <C> )  trực tâm tam giác',Centroid:'( <A>, <B>, <C> )  trọng tâm tam giác',Incenter:'( <A>, <B>, <C> )  tâm nội tiếp',Circumcenter:'( <A>, <B>, <C> )  tâm ngoại tiếp',Incircle:'( <A>, <B>, <C> )  đường tròn nội tiếp',TriangleCenter:'( <A>, <B>, <C>, <n> )  n = 1 nội tiếp, 2 trọng tâm, 3 ngoại tiếp, 4 trực tâm',Derivative:'( <Hàm số> )',InflectionPoint:'( <Hàm số>, <a>, <b> )  điểm uốn',Segment:'( <Điểm>, <Điểm> )',Line:'( <Điểm>, <Điểm> )  hoặc ( <Điểm>, <Đường> ) song song',Ray:'( <Gốc>, <Điểm> )',Vector:'( <Điểm>, <Điểm> )',Polyline:'( <Điểm>, … )',Polygon:'( <Điểm>, … )  hoặc ( <A>, <B>, <n> ) đa giác đều',Circle:'( <Tâm>, <Điểm> )  |  ( <Tâm>, <r> )  |  ( A, B, C )',Midpoint:'( <A>, <B> )',Center:'( <Đường tròn> )',Intersect:'( <Đối tượng>, <Đối tượng> [, n] )',Point:'( <Đường> )',PerpendicularLine:'( <Điểm>, <Đường> )',PerpendicularBisector:'( <A>, <B> )',AngleBisector:'( <A>, <Đỉnh>, <B> )',Tangent:'( <Điểm>, <Đường tròn> )  |  ( <Điểm hoặc x₀>, <Hàm số> ) tiếp tuyến đồ thị',Polar:'( <Điểm>, <Đường tròn> )',Semicircle:'( <A>, <B> )',CircularArc:'( <Tâm>, <Đầu>, <Cuối> )',CircumcircularArc:'( <A>, <B>, <C> )',CircularSector:'( <Tâm>, <Đầu>, <Cuối> )',CircumcircularSector:'( <A>, <B>, <C> )',Compass:'( <A>, <B>, <Tâm> )',Ellipse:'( <F1>, <F2>, <Điểm> )',Hyperbola:'( <F1>, <F2>, <Điểm> )',Parabola:'( <Tiêu điểm>, <Đường chuẩn> )',Angle:'( <A>, <Đỉnh>, <B> )',Distance:'( <A>, <B> )',Area:'( <Đa giác> )',Slope:'( <Đường> )',Reflect:'( <Điểm>, <Đường | Điểm> )',Rotate:'( <Điểm>, <Góc, vd 60°>, <Tâm> )',Dilate:'( <Điểm>, <k>, <Tâm> )',Translate:'( <Điểm>, <Vectơ> )',Locus:'( <Điểm>, <Điểm chạy> )',Family:'( <Hình>, <Điểm chạy> )  nhiều vị trí của hình (đường, đường tròn, đa giác) khi điểm chạy di chuyển',Envelope:'( <Họ đường> )  đường bao của họ đường thẳng hoặc họ đường tròn',Slider:'( <min>, <max>, <bước> )',Conic:'( <5 điểm> )',Roots:'( <f>, <a>, <b> )  nghiệm của hàm',Extremum:'( <f>, <a>, <b> )  cực trị',Vertices:'( )  các đỉnh của miền nghiệm hệ bất phương trình bậc nhất, đặt tên O, A, B, C…',Maximize:'( <hàm mục tiêu>, <nhãn> )  giá trị lớn nhất của hàm mục tiêu trên miền nghiệm, vẽ đường mức qua đỉnh tối ưu',Minimize:'( <hàm mục tiêu>, <nhãn> )  giá trị nhỏ nhất của hàm mục tiêu trên miền nghiệm, vẽ đường mức qua đỉnh tối ưu'};
function splitTop(s){const r=[];let d=0,c='';for(const ch of s){if(ch=='('||ch=='[')d++;if(ch==')'||ch==']')d--;if(ch==','&&!d){r.push(c);c=''}else c+=ch}if(c.trim()!==''||r.length)r.push(c);return r.map(x=>x.trim())}
const isPtLit=s=>s[0]=='('&&s.endsWith(')')&&splitTop(s.slice(1,-1)).length==2;
function callOf(s){const i=s.indexOf('(');if(i<1||!s.endsWith(')'))return null;const nm=s.slice(0,i);if(![...nm].every(c=>c.toLowerCase()!=c.toUpperCase()))return null;return[nm,splitTop(s.slice(i+1,-1))]}
const isCmdInput=s=>{const r=s.split('=').pop().trim();return(CMDS[r.split('(')[0]]!==undefined&&r.includes('('))||(r[0]=='('&&r.includes(','))};
function val1(s){const r=evalExpr(s);if(r.err)throw new Error(r.err);if(r.cmp)throw new Error('Cần một số, không phải phép so sánh');return r.val}
function argObj(s){s=s.trim();if(/^(xAxis|Ox|truc_?x)$/i.test(s))return axObj(-1);if(/^(yAxis|Oy|truc_?y)$/i.test(s))return axObj(-2);if(isPtLit(s)){const [x,y]=splitTop(s.slice(1,-1));return mk('P',[val1(x),val1(y)])}
 const N=names();if(N[s])return N[s];const c=callOf(s);if(c&&CMDS[c[0]])return build(s);return{num:val1(s)}}
function build(s){const c=callOf(s);if(!c||!CMDS[c[0]])throw new Error('Lệnh không hợp lệ: '+s.slice(0,30));const cm=c[0],A=c[1].map(argObj),ids=A.map(x=>x.id),isN=x=>x&&x.num!==undefined;
 const need=(n,t)=>{if(A.length!=n)throw new Error(cm+' cần '+n+' đối số');A.forEach((x,i)=>{const k=t&&t[i];if(k=='P'&&!isP(x))throw new Error('Đối số '+(i+1)+' phải là điểm');if(k=='L'&&!isL(x))throw new Error('Đối số '+(i+1)+' phải là đường thẳng');if(k=='C'&&!isC(x))throw new Error('Đối số '+(i+1)+' phải là đường tròn')})};
 const M=(t,a)=>mk(t,a),cur=x=>x&&(isL(x)||isC(x));
 if(['Reflect','Rotate','Dilate','Translate'].includes(cm)&&A[0]&&!isP(A[0])){const s=A[0],pt=pid=>{
  if(cm=='Reflect'){const m=A[1];if(isC(m))throw new Error('Đối xứng qua đường tròn chỉ áp dụng cho điểm');if(isL(m))return M('RefL',[pid,m.id]);if(isP(m))return M('RefP',[pid,m.id]);throw new Error('Đối xứng qua đường hoặc điểm')}
  if(cm=='Rotate'){if(!isN(A[1])||!isP(A[2]))throw new Error('Rotate(Hình, Góc, Tâm)');return M('Rot',[pid,A[2].id,+(A[1].num*180/Math.PI).toFixed(9)])}
  if(cm=='Dilate'){if(!isN(A[1])||!isP(A[2]))throw new Error('Dilate(Hình, k, Tâm)');return M('Dil',[pid,A[2].id,A[1].num])}
  const vv=A[1];if(!vv||vv.t!='Vec')throw new Error('Translate(Hình, Vectơ)');return M('Tr',[pid,vv.a[0],vv.a[1]])};
  if(['Poly','PLine','Seg','Line','Ray','Vec','Circ','Circ3'].includes(s.t))return M(s.t,s.a.map(i=>pt(i).id));
  throw new Error('Không biến đổi được loại đối tượng này')}
 switch(cm){
 case'Segment':need(2,'PP');return M('Seg',ids);case'Ray':need(2,'PP');return M('Ray',ids);case'Vector':need(2,'PP');return M('Vec',ids);
 case'Line':if(A.length==2&&isP(A[0])&&isL(A[1]))return M('Par',ids);need(2,'PP');return M('Line',ids);
 case'Polyline':if(A.length<2||!A.every(isP))throw new Error('Cần từ 2 điểm');return M('PLine',ids);
 case'Polygon':if(A.length==3&&isN(A[2])){const n=Math.round(A[2].num);if(n<3||n>24)throw new Error('n từ 3 đến 24');const v=[ids[0],ids[1]];for(let k=2;k<n;k++)v.push(M('RV',[ids[0],ids[1],k,n]).id);return M('Poly',v)}if(A.length<3||!A.every(isP))throw new Error('Cần từ 3 điểm');return M('Poly',ids);
 case'Circle':if(A.length==3){need(3,'PPP');return M('Circ3',ids)}if(A.length==2&&isP(A[0])&&isN(A[1]))return M('CircR',[ids[0],A[1].num]);need(2,'PP');return M('Circ',ids);
 case'Midpoint':need(2,'PP');return M('Mid',ids);case'Center':need(1,'C');return M('Ctr',ids);case'Compass':need(3,'PPP');return M('CircC',ids);
 case'PerpendicularLine':need(2,'PL');return M('Perp',ids);case'PerpendicularBisector':need(2,'PP');return M('PBis',ids);case'AngleBisector':need(3,'PPP');return M('ABis',ids);
 case'Polar':need(2,'PC');return M('Polar',ids);case'Semicircle':need(2,'PP');return M('Semi',ids);
 case'CircularArc':need(3,'PPP');return M('ArcC',ids);case'CircumcircularArc':need(3,'PPP');return M('Arc3',ids);
 case'CircularSector':need(3,'PPP');return M('SectC',ids);case'CircumcircularSector':need(3,'PPP');return M('Sect3',ids);
 case'Conic':need(5,'PPPPP');return M('Con5',ids);
 case'CommonTangent':{if(A.length<2||A.length>3||!isC(A[0])||!isC(A[1])||(A.length==3&&!isN(A[2])))throw new Error('CommonTangent(Đường tròn, Đường tròn) hoặc CommonTangent(c, d, k) với k = 1..4');
  if(A.length==3){const k=Math.round(A[2].num);if(k<1||k>4)throw new Error('CommonTangent: k phải từ 1 đến 4 (1, 2 ngoài; 3, 4 trong)');return M('CTan',[ids[0],ids[1],k-1])}
  let r=null;for(const k of[0,1,2,3]){const t=M('CTan',[ids[0],ids[1],k]);if(t.v)r=t;else del(t.id)}if(!r)throw new Error('Hai đường tròn này không có tiếp tuyến chung');return r}
 case'Excenter':case'Excircle':{if((A.length!=3&&A.length!=4)||!A.slice(0,3).every(isP)||(A.length==4&&!isN(A[3])))throw new Error(cm+'(A, B, C, k): ba điểm và k = 1, 2 hoặc 3 (đỉnh đối diện)');const k=A.length==4?Math.round(A[3].num):1;if(k<1||k>3)throw new Error(cm+': k phải là 1, 2 hoặc 3');return M(cm=='Excenter'?'ExCen':'ExCirc',[ids[0],ids[1],ids[2],k-1])}
 case'NinePointCircle':need(3,'PPP');return M('Nine',ids);
 case'RadicalAxis':if(A.length!=2||!isC(A[0])||!isC(A[1]))throw new Error('RadicalAxis(Đường tròn, Đường tròn)');return M('Rad',ids);
 case'Region':{if(!A.length||A.some(x=>!x||x.t!='Ineq'))throw new Error('Region(bất phương trình, bất phương trình, …): chỉ nhận các bất phương trình');for(const q of A)q.s.fo=0;return M('Sys',ids)}
 case'Integral':if(A.length!=3||!A[0]||A[0].t!='Fn'||!isN(A[1])||!isN(A[2]))throw new Error('Integral(f, a, b)');return M('Integ',[ids[0],A[1].num,A[2].num]);
 case'IntegralBetween':if(A.length!=4||!A[0]||A[0].t!='Fn'||!A[1]||A[1].t!='Fn'||!isN(A[2])||!isN(A[3]))throw new Error('IntegralBetween(f, g, a, b)');return M('IntegB',[ids[0],ids[1],A[2].num,A[3].num]);
 case'Orthocenter':case'Centroid':case'Incenter':case'Circumcenter':case'Incircle':case'TriangleCenter':{// nhận ba điểm, hoặc một đa giác 3 đỉnh
  let t3;if(cm=='TriangleCenter'){if(A.length!=4||!isN(A[3]))throw new Error('TriangleCenter(A, B, C, n)');if(!A.slice(0,3).every(isP))throw new Error('Ba đối số đầu phải là điểm');t3=ids.slice(0,3)}
  else if(A.length==1&&A[0].t=='Poly'){if(A[0].a.length!=3)throw new Error('Chỉ dùng cho tam giác (đa giác 3 đỉnh)');t3=A[0].a.slice()}else{need(3,'PPP');t3=ids}
  const ty=cm=='TriangleCenter'?{1:'Inc',2:'Cen',3:'Cir',4:'Orth'}[Math.round(A[3].num)]:{Orthocenter:'Orth',Centroid:'Cen',Incenter:'Inc',Circumcenter:'Cir',Incircle:'InCirc'}[cm];
  if(!ty)throw new Error('TriangleCenter: n = 1 (nội tiếp), 2 (trọng tâm), 3 (ngoại tiếp) hoặc 4 (trực tâm)');return M(ty,t3)}
 case'Ellipse':need(3,'PPP');return M('Ell',ids);case'Hyperbola':need(3,'PPP');return M('Hyp',ids);case'Parabola':need(2,'PL');return M('Parab',ids);
 case'Angle':need(3,'PPP');return M('Ang',ids);case'Distance':need(2,'PP');return M('Len',ids);
 case'Area':need(1);if(A[0].t!='Poly')throw new Error('Cần một đa giác');return M('Area',ids);case'Slope':need(1,'L');return M('Slope',ids);case'Locus':need(2,'PP');return M('Locus',ids);case'Family':need(2);return famMake(ids[0],ids[1]);case'Envelope':need(1);return envMake(ids[0]);
 case'Slider':{if(A.length<2||!A.every(isN))throw new Error('Slider(min, max, bước)');const lo=A[0].num;return M('Slider',[lo,lo,A[1].num,A[2]?A[2].num:((A[1].num-lo)/100||0.1)])}
 case'Point':{need(1);const o=A[0];if(o&&o.t=='Curve'){const r=curveRange(o);return M('On',[o.id,+((r[0]+r[1])/3+r[0]/3).toFixed(6)])}if(o&&o.t=='Impl'){const rc=cv.getBoundingClientRect(),L0=regionOf(o,box(),rc.width,rc.height).lines[0];if(!L0)throw new Error('Không thấy đường cong trong khung nhìn');const q0=L0[Math.floor(L0.length/3)];return M('On',[o.id,q0[0],q0[1]])}if(o&&o.t=='Fn'){const b=box(),x0=[0,(b.x0+b.x1)/2].find(x=>Number.isFinite(fnVal(o,x)));return M('On',[o.id,x0===undefined?0:+x0.toFixed(6)])}if(!cur(o))throw new Error('Cần một đường hoặc đường tròn');return M('On',[o.id,isC(o)?0:o.t=='Seg'?0.5:o.id<0?2:0])}
 case'Intersect':{{const xr=xCmd(A);if(xr)return xr}if(A.length<2||!cur(A[0])||!cur(A[1]))throw new Error('Intersect cần hai đường hoặc đường tròn');const a=A[0],b=A[1];if(!a.v||!b.v)throw new Error('Đối tượng chưa xác định');
  if(A.length>2&&isN(A[2]))return M('Inter',[a.id,b.id,Math.round(A[2].num)-1]);let r=null;for(const k of[0,1])if(inter(a.v,b.v,k))r=M('Inter',[a.id,b.id,k]);if(!r)throw new Error('Không có giao điểm');return r}
 case'Roots':case'InflectionPoint':case'Extremum':{if(A.length!=3||!A[0]||A[0].t!='Fn'||!isN(A[1])||!isN(A[2]))throw new Error(cm+'(f, a, b) với f là hàm số');const kind=cm=='Roots'?'root':cm=='InflectionPoint'?'infl':'ext',xs=kind=='root'?fnRoots(A[0],A[1].num,A[2].num):kind=='infl'?inflX(A[0],A[1].num,A[2].num):fnExt(A[0],A[1].num,A[2].num);if(!xs.length)throw new Error('Không có '+(kind=='root'?'nghiệm':'cực trị')+' trong khoảng');let r=null;xs.slice(0,20).forEach((_,k)=>{r=M('FPt',[A[0].id,A[1].num,A[2].num,k,kind])});return r}
 case'Derivative':{need(1);const f=A[0];if(!f||f.t!='Fn')throw new Error('Derivative(f) với f là hàm số');return mk('Fn',[f.n+"'(x)"])}
 case'Tangent':{if(A.length==2&&A[1]&&A[1].t=='Fn'){if(isP(A[0]))return M('TanF',[A[1].id,A[0].id]);if(isN(A[0]))return M('TanFx',[A[1].id,A[0].num]);throw new Error('Tangent(Điểm hoặc x₀, Hàm số)')}need(2,'PC');let r=null;for(const k of[0,1]){const t=M('TP',[ids[0],ids[1],k]);if(t.v)r=M('Line',[ids[0],t.id]);else del(t.id)}if(!r)throw new Error('Không kẻ được tiếp tuyến');return r}
 case'Reflect':{need(2);if(!isP(A[0]))throw new Error('Đối số 1 phải là điểm');if(isL(A[1]))return M('RefL',ids);if(isP(A[1]))return M('RefP',ids);if(isC(A[1]))return M('RefC',ids);throw new Error('Đối xứng qua đường, điểm hoặc đường tròn')}
 case'Rotate':{need(3);if(!isP(A[0])||!isN(A[1])||!isP(A[2]))throw new Error('Rotate(Điểm, Góc, Tâm)');return M('Rot',[ids[0],ids[2],+(A[1].num*180/Math.PI).toFixed(9)])}
 case'Dilate':{need(3);if(!isP(A[0])||!isN(A[1])||!isP(A[2]))throw new Error('Dilate(Điểm, k, Tâm)');return M('Dil',[ids[0],ids[2],A[1].num])}
 case'Translate':{need(2);const v=A[1];if(!isP(A[0])||v.t!='Vec')throw new Error('Translate(Điểm, Vectơ)');return M('Tr',[ids[0],v.a[0],v.a[1]])}
 }throw new Error('Chưa hỗ trợ: '+cm)}
// ===== Bất phương trình bậc nhất hai ẩn: ax + by + c  <  ≤  >  ≥  a′x + b′y + c′  (gõ ở Sổ tay, ví dụ 2x+3y>12, y>=2x-1, x/2+y<3, 0,5x+y>=1) =====
// linForm: biến vế thành dạng tuyến tính {x, y, c}; có hệ số số thực, phân số, dấu ngoặc, nhân ngầm (2x, 3(y+1)); phi tuyến (x·y, 1/x, x^2) → null
function linForm(str){const T=str.replace(/,/g,'.');let i=0;
 const cst=c=>({x:0,y:0,c}),isC0=f=>!f.x&&!f.y,mulF=(a,b)=>isC0(a)?{x:b.x*a.c,y:b.y*a.c,c:b.c*a.c}:isC0(b)?{x:a.x*b.c,y:a.y*b.c,c:a.c*b.c}:null;
 const num=()=>{const m=/^(\d+\.?\d*|\.\d+)/.exec(T.slice(i));if(!m)return null;i+=m[0].length;return parseFloat(m[0])};
 const factor=()=>{const ch=T[i];if(ch=='+'){i++;return factor()}if(ch=='-'){i++;const f=factor();return f&&{x:-f.x,y:-f.y,c:-f.c}}
  if(ch=='('){i++;const e=expr();if(!e||T[i]!=')')return null;i++;return e}if(ch=='x'){i++;return{x:1,y:0,c:0}}if(ch=='y'){i++;return{x:0,y:1,c:0}}const n=num();return n==null?null:cst(n)};
 const term=()=>{let a=factor();while(a){const ch=T[i];if(ch=='*'){i++;const b=factor();a=b&&mulF(a,b)}
   else if(ch=='/'){i++;const b=factor();if(!b||!isC0(b)||Math.abs(b.c)<1e-300)return null;a={x:a.x/b.c,y:a.y/b.c,c:a.c/b.c}}
   else if(ch&&'xy(0123456789.'.includes(ch)){const b=factor();a=b&&mulF(a,b)}else break}return a};
 const expr=()=>{let a=term();while(a&&(T[i]=='+'||T[i]=='-')){const sg=T[i++]=='+'?1:-1,b=term();a=b&&{x:a.x+sg*b.x,y:a.y+sg*b.y,c:a.c+sg*b.c}}return a};
 const r=expr();return r&&i==T.length?r:null}
// parseIneq: {A,B,C,op} với A·x + B·y + C (op) 0, op: 0 '<', 1 '≤', 2 '>', 3 '≥'. Không phải bất phương trình bậc nhất hai ẩn → null (để các nhánh khác xử lý như cũ)
function parseIneq(s0){const s=s0.replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/\s+/g,''),m=/^(.*?)(<=|>=|<|>)(.*)$/.exec(s);
 if(!m||/[<>=]/.test(m[1])||/[<>=]/.test(m[3])||!/^[0-9xy+\-*/().,]+$/.test(m[1]+m[3])||!/[xy]/.test(m[1]+m[3]))return null;
 const L=linForm(m[1]),R=linForm(m[3]);if(!L||!R)return null;const A=L.x-R.x,B=L.y-R.y,C=L.c-R.c;if(Math.abs(A)<1e-12&&Math.abs(B)<1e-12)return null;
 return{A,B,C,op:{'<':0,'<=':1,'>':2,'>=':3}[m[2]]}}
// ineqFrom: tạo đối tượng bất phương trình nếu dòng gõ vào là bất phương trình (có thể đặt tên: d1: x+y<=4); bất phương trình ngặt tự vẽ nét đứt
function ineqFrom(s){const mm=/^([A-Za-z][A-Za-z0-9]*)\s*[=:]\s*(.+)$/.exec(s),body=mm?mm[2]:s,q=parseIneq(body);if(!q)return null;if(mm&&names()[mm[1]])throw new Error('Tên “'+mm[1]+'” đã được dùng');
 const o=mk('Ineq',[q.A,q.B,q.C,q.op,body.replace(/\s+/g,' ').trim()]);if(q.op%2==0)o.s.d='7 5';if(mm)o.n=mm[1];return o}
function runInput(s){s=s.trim();if(!s)return null;{const iq=ineqFrom(s);if(iq)return iq}
 const idn=t=>t&&[...t].every((c,i)=>(c.toLowerCase()!=c.toUpperCase())||(i>0&&'0123456789'.includes(c)));
 const lp1=lpInput(s);if(lp1)return lp1;const lo1=lpOpt(s);if(lo1)return lo1;const ca1=calcInput(s);if(ca1)return ca1;const cv1=curveInput(s);if(cv1)return cv1;const fn1=fnInput(s);if(fn1)return fn1;const pl1=polarInput(s);if(pl1)return pl1;const im1=implInput(s);if(im1)return im1;const iq1=ineqInput(s);if(iq1)return iq1;
const eq=s.indexOf('=');let nm=null,rhs=s;
 if(eq==0)throw new Error('Thiếu vế trái');
 if(eq>0){const L=s.slice(0,eq).trim();if(L&&[...L].every((c,i)=>(c.toLowerCase()!=c.toUpperCase())||(i>0&&'0123456789'.includes(c)))&&s[eq+1]!='='){nm=L;rhs=s.slice(eq+1).trim();try{if(!names()[L]&&L!==RDN&&lex(L,names()).length){nm=null;rhs=s}}catch(e){}}}
 const ex=nm?names()[nm]:null;let o;
 if(isPtLit(rhs)){const [x,y]=splitTop(rhs.slice(1,-1)),X=val1(x),Y=val1(y);if(ex){if(ex.t!='P')throw new Error('“'+nm+'” đã tồn tại và không phải điểm tự do');ex.a=[X,Y];return ex}o=mk('P',[X,Y])}
 else{const c=callOf(rhs);
  if(c&&CMDS[c[0]]){if(ex)throw new Error('Tên “'+nm+'” đã được dùng');o=build(rhs)}
  else{const r=evalExpr(rhs);if(r.err)throw new Error(r.err);
   if(ex&&ex.t=='Slider'){ex.a[0]=val1(rhs);return ex}if(ex&&ex.t=='Expr'){ex.a[0]=rhs;return ex}
   if(ex)return mk('Expr',[s]);
   o=mk('Expr',[nm&&!r.cmp?rhs:s]);if(!(nm&&!r.cmp))nm=null}}
 if(nm&&!ex&&!names()[nm])o.n=nm;return o}
// --- gợi ý lệnh, lịch sử, chèn tên, bàn phím ảo ---
let sug=[],sugI=0,hist2=[],hi2=0;
const tokenAt=v=>{let i=v.length;while(i>0&&v[i-1].toLowerCase()!=v[i-1].toUpperCase())i--;return v.slice(i)};
function showSug(){const t=tokenAt($('#ain').value);sug=t.length>=2?Object.keys(CMDS).filter(k=>k.toLowerCase().startsWith(t.toLowerCase())).slice(0,8):[];sugI=0;$('#asug').innerHTML=sug.map((k,i)=>`<div class="sg${i==sugI?' on':''}" data-k="${k}">${k}<span>${esc(CMDS[k])}</span></div>`).join('')}
function applySug(){const k=sug[sugI],i=$('#ain'),v=i.value,t=tokenAt(v);i.value=v.slice(0,v.length-t.length)+k+'(';sug=[];$('#asug').innerHTML='';i.focus()}
function insTxt(t){const i=$('#ain'),p=i.selectionStart??i.value.length,e=i.selectionEnd??p;i.value=i.value.slice(0,p)+t+i.value.slice(e);i.focus();i.setSelectionRange(p+t.length,p+t.length);aPrev();showSug()}
$('#ain').addEventListener('input',showSug);
$('#asug').addEventListener('mousedown',e=>{const k=e.target.closest('[data-k]');if(k){e.preventDefault();sugI=sug.indexOf(k.dataset.k);applySug()}});
$('#ain').addEventListener('keydown',e=>{const i=e.target;
 if(sug.length&&(e.key=='ArrowDown'||e.key=='ArrowUp')){sugI=(sugI+(e.key=='ArrowDown'?1:sug.length-1))%sug.length;$('#asug').innerHTML=sug.map((k,j)=>`<div class="sg${j==sugI?' on':''}" data-k="${k}">${k}<span>${esc(CMDS[k])}</span></div>`).join('');e.preventDefault();return}
 if(e.key=='ArrowUp'||e.key=='ArrowDown'){if(hist2.length){hi2=Math.max(0,Math.min(hist2.length,hi2+(e.key=='ArrowUp'?-1:1)));i.value=hist2[hi2]||'';e.preventDefault()}return}
 if(e.key=='Tab'&&sug.length){applySug();e.preventDefault();return}
 if(e.key=='Escape'){cmdLeave();return}
 if(e.key!='Enter')return;e.preventDefault();if(sug.length){applySug();return}
 const n0=nid,txt=i.value;if(!txt.trim())return;
 try{runInput(txt);recompute();hist2.push(txt);hi2=hist2.length;i.value='';$('#aout').innerHTML='';commit()}
 catch(x){objs=objs.filter(o=>o.id<n0);nid=n0;recompute();
  if(/đã được dùng/.test(x.message)){const pm=EDNAME.exec(txt),ex=pm&&names()[pm[1]];if(ex&&edInfo(ex)){try{edApply(ex,txt);hist2.push(txt);hi2=hist2.length;i.value='';$('#aout').innerHTML='';commit();return}catch(y){x=y}}}
  $('#aout').innerHTML='<div class="err" role="alert"><svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5 22 20.5H2z"/><path d="M12 10v4.5M12 17.6v.01"/></svg>'+esc(x.message)+'</div>'}});
// Đang gõ lệnh mà bấm vào một ĐỐI TƯỢNG trên hình thì chèn tên nó vào lệnh (giữ nguyên focus).
// Bấm vào chỗ trống thì để trình duyệt tự bỏ focus: ô lệnh thu lại, bàn phím toán đóng.
cv.addEventListener('mousedown',e=>{if(document.activeElement===$('#ain')&&tool=='sel'&&hit(e))e.preventDefault()});
function cmdKbClose(){if($('#kb').classList.contains('o'))$('#akb').click()}
function cmdLeave(){cmdKbClose();sug=[];$('#asug').innerHTML='';if(document.activeElement===$('#ain'))$('#ain').blur()}
document.addEventListener('pointerdown',e=>{const t=e.target;if(t.closest&&t.closest('#cmd'))return;if(cv.contains(t)&&document.activeElement===$('#ain')&&tool=='sel'&&hit(e))return;cmdKbClose()},true);
$('#ain').addEventListener('blur',e=>{const r=e.relatedTarget;if(!(r&&r.closest&&r.closest('#cmd'))){sug=[];$('#asug').innerHTML=''}});
$('#ago').addEventListener('mousedown',e=>e.preventDefault());
$('#ago').onclick=()=>{const i=$('#ain');i.focus();i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))};
document.addEventListener('keydown',e=>{if(e.key!='/'||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;const t=e.target;if(t.closest&&t.closest('input,textarea,select,[contenteditable],dialog'))return;if(document.querySelector('dialog[open]')||!$('#cmd').offsetParent)return;e.preventDefault();$('#ain').focus()});
const KB={'123':[['7','8','9','/','*'],['4','5','6','-','+'],['1','2','3','^','='],['0','.',',','(',')'],['<','>','≤','≥','π'],['√','²','°','⌫','↵']],'f(x)':[['sin(','cos(','tan('],['asin(','acos(','atan('],['ln(','log(','exp('],['sqrt(','abs(','π'],['⌫','↵']],'ABC':[[...'qwertyuiop'],[...'asdfghjkl'],[...'zxcvbnm'],['α','β','γ','δ','θ','φ','ω'],['⇧','_','(',')',',','⌫','↵']]};
let kbTab='123',kbUp=false;
function drawKb(){const kb=$('#kb');kb.innerHTML='<div class="kt">'+Object.keys(KB).map(t=>`<button data-kt="${t}"${t==kbTab?' class="on"':''}>${t}</button>`).join('')+'</div>'+KB[kbTab].map(r=>'<div class="kr">'+r.map(k=>`<button data-kk="${k}">${kbUp&&k.length==1&&k.toLowerCase()!=k.toUpperCase()?k.toUpperCase():k}</button>`).join('')+'</div>').join('')}
$('#akb').onclick=()=>{const kb=$('#kb'),on=kb.classList.toggle('o');$('#akb').setAttribute('aria-pressed',String(on));if(on){drawKb();if(matchMedia('(pointer:fine)').matches)$('#ain').focus()}};
$('#kb').addEventListener('mousedown',e=>e.preventDefault());
$('#kb').addEventListener('click',e=>{const t=e.target.dataset.kt,k=e.target.dataset.kk;if(t){kbTab=t;drawKb();return}if(k==null)return;const i=$('#ain');
 if(k=='⌫'){const p=i.selectionStart,q=i.selectionEnd;if(p!==q)i.setRangeText('');else if(p>0){i.setSelectionRange(p-1,p);i.setRangeText('')}i.focus();aPrev();showSug()}
 else if(k=='↵'){i.focus();i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}
 else if(k=='⇧'){kbUp=!kbUp;drawKb()}
 else insTxt(kbUp&&k.length==1?k.toUpperCase():k)});
// ===== Hộp thoại nhập tham số (như GeoGebra) và xem trước cho hầu hết công cụ =====
let lastN=5,ghostDrawn=false;
function ask(title,fields,cb){const dl=$('#md');$('#mdt').textContent=title;
 $('#mdf').innerHTML=fields.map(f=>f.opts?`<div class="row">${f.opts.map(([v,l],i)=>`<label style="display:flex;gap:4px"><input type="radio" name="${f.k}" value="${v}"${i==0?' checked':''}> ${l}</label>`).join(' ')}</div>`:`<div class="row"><label style="min-width:88px">${f.label}</label><input type="text" data-f="${f.k}" value="${esc(f.v??'')}" style="flex:1"></div>`).join('');
 const go=()=>{const r={};dl.querySelectorAll('[data-f]').forEach(i=>r[i.dataset.f]=i.value.trim());dl.querySelectorAll('input[type=radio]:checked').forEach(i=>r[i.name]=i.value);try{cb(r);dl.close()}catch(x){toast(x.message)}};
 $('#mdo').onclick=go;$('#mdc').onclick=()=>{dl.close();pend=[];refresh()};dl.onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();go()}};
 dl.showModal();const i=dl.querySelector('[data-f]');if(i){i.focus();i.select()}}
const hasName=s=>lex(s,names()).some(t=>t.t=='o');
function numParam(s){const r=evalExpr(s);if(r.err)throw new Error(r.err);if(r.cmp)throw new Error('Cần một số');return hasName(s)?s:r.val}
function degParam(s){const r=evalExpr(s);if(r.err)throw new Error(r.err);if(r.cmp)throw new Error('Cần một số');if(hasName(s))return s;return /[°π]|pi/.test(s)?r.val*180/Math.PI:r.val}
const PARAMT=new Set(['SegL','AngS','Rot','Dil','CircR','RegPoly']);
function askParam(t,A){const sgn=(a,s)=>typeof a=='number'?a*s:(s<0?'-('+a+')':a),dirF={k:'dir',opts:[['1','Ngược chiều kim đồng hồ'],['-1','Cùng chiều kim đồng hồ']]};
 if(t=='SegL')ask('Đoạn thẳng có độ dài cho trước',[{k:'L',label:'Độ dài',v:'5'}],r=>{const q=mk('SL',[A[0],numParam(r.L),0]);mk('Seg',[A[0],q.id]);commit()});
 else if(t=='AngS')ask('Góc với số đo cho trước',[{k:'a',label:'Góc',v:'60°'},dirF],r=>{const rot=mk('Rot',[A[0],A[1],sgn(degParam(r.a),+r.dir)]);mk('Ang',[A[0],A[1],rot.id]);commit()});
 else if(t=='Rot')ask('Quay quanh điểm một góc',[{k:'a',label:'Góc',v:'90°'},dirF],r=>{mk('Rot',[A[0],A[1],sgn(degParam(r.a),+r.dir)]);commit()});
 else if(t=='Dil')ask('Vị tự từ điểm',[{k:'k',label:'Hệ số',v:'2'}],r=>{mk('Dil',[A[0],A[1],numParam(r.k)]);commit()});
 else if(t=='CircR')ask('Đường tròn biết tâm và bán kính',[{k:'r',label:'Bán kính',v:'3'}],r=>{mk('CircR',[A[0],numParam(r.r)]);commit()});
 else if(t=='RegPoly')ask('Đa giác đều',[{k:'n',label:'Số đỉnh',v:String(lastN)}],r=>{const n=Math.round(val1(r.n));if(n<3||n>24)throw new Error('Số đỉnh từ 3 đến 24');lastN=n;const ids=[A[0],A[1]];for(let k=2;k<n;k++)ids.push(mk('RV',[A[0],A[1],k,n]).id);mk('Poly',ids);commit()})}
// Xem trước: dựng đối tượng tạm với điểm ảo tại con trỏ (id < 0), vẽ bằng đúng mã vẽ thật, rồi gỡ bỏ
const GH={Orth:'Orth',Cen:'Cen',Inc:'Inc',Cir:'Cir',InCirc:'InCirc',Seg:'Seg',Line:'Line',Ray:'Ray',Vec:'Vec',Circ:'Circ',Circ3:'Circ3',CircC:'CircC',Mid:'Mid',PBis:'PBis',ABis:'ABis',Perp:'Perp',Par:'Par',Foot:'Foot',Semi:'Semi',Arc3:'Arc3',ArcC:'ArcC',Sect3:'Sect3',SectC:'SectC',Ell:'Ell',Hyp:'Hyp',Parab:'Parab',Ang:'Ang',Len:'Len',RefL:'RefL',RefP:'RefP',Tr:'Tr',Polar:'Polar',Con5:'Con5',RefC:'RefC'};
function addGhost(){ghostDrawn=false;for(let i=objs.length-1;i>=0;i--)if(objs[i].id<=-1e9)objs.splice(i,1);
 if(!mw||tool=='sel'||tool=='Hide'||(!GH[tool]&&tool!='RegPoly'))return[];
 // Xem trước = làm đúng như một cú bấm tại con trỏ: đối tượng đang trỏ vào (nếu hợp với ô còn thiếu) được chọn;
 // nếu chỉ còn thiếu một điểm thì điểm ảo nằm ngay con trỏ. Mã ảo ≤ -1e9 để không trùng trục toạ độ (-1, -2).
 const GP=-1e9,GR=-1e9-1,keep=pend,out=[];let as=null;
 try{const hv=hov.length===1?byId(hov[0]):null,ids=[...pend];
  if(hv&&!ids.includes(hv.id)&&assign().rem.some(c=>okt(hv,c)))ids.push(hv.id);
  pend=ids;let rm=assign().rem;
  if(rm.length===1&&rm[0]==='P'){const gp={id:GP,t:'P',a:[mw[0],mw[1]],s:{sh:0,ls:0},n:'',v:[mw[0],mw[1]]};objs.push(gp);out.push(gp);pend=[...ids,GP];rm=assign().rem}
  if(!rm.length)as=assign()}finally{pend=keep}
 if(!as){for(const g of out){const i=objs.indexOf(g);if(i>=0)objs.splice(i,1)}return[]}
 const mkg=(t,a,id)=>{const o={id,t,a,s:{c:'#2563eb',d:'7 5',w:1.8,ls:0,sz:3,fo:0.08},n:''};try{o.v=comp(o)}catch(e){o.v=null}objs.push(o);out.push(o);return o};
 if(tool=='RegPoly'){const n=lastN,ids=[as.args[0],as.args[1]];for(let k=2;k<n;k++)ids.push(mkg('RV',[as.args[0],as.args[1],k,n],GR-10-k).id);mkg('Poly',ids,GR)}else mkg(GH[tool],as.args,GR);
 ghostDrawn=true;return out}
$('#list').addEventListener('change',e=>{const id=+e.target.dataset.ck;if(!id)return;const o=byId(id);if(!o)return;o.a[0]=e.target.checked?1:0;recompute();commit()});
// ===== Chú thích kiểu sách giáo khoa =====
// Dấu song song (s.pm của đoạn thẳng), đường ghi kích thước (Dim), ngoặc nhọn (Brace), chú thích có mũi tên (Call).
// Hình học tính ở đơn vị toán. Các nét nhỏ (khe hở, đoạn thò ra, mũi tên) đo bằng pt rồi đổi sang đơn vị toán bằng hàm q(pt):
// bản vẽ trên màn hình (px) và mã TikZ (pt) dùng chung một công thức nên hình xuất ra giống hình đang vẽ.
const ANN_N={Dim:'kt',Brace:'ng',Call:'cc',RegOp:'mt',Fam:'hd',Env:'bh'},isAnn=o=>!!o&&(o.t=='Dim'||o.t=='Brace'||o.t=='Call');
const ANN_ANCH=['right','above right','above','above left','left','below left','below','below right'],annDir8=d=>Math.round((((Math.atan2(d[1],d[0])*180/Math.PI)%360)+360)%360/45)%8;
const callT=o=>{const p=o.v?o.v.p:[0,0];return[p[0]+(+o.a[1]||0),p[1]+(+o.a[2]||0)]};
// Chữ của chú thích: s = chữ hiện trên khung vẽ, tex = chữ trong mã TikZ (te: hàm thoát ký tự), ital = nghiêng (người dùng bọc trong $…$)
function annTxt(o,te){const s=o.t=='Call'?String(o.a[3]??''):o.s.lt?String(o.s.lt):o.t=='Dim'&&o.v?o.v.d.toFixed(G.dec):'',m=/^\$(.+)\$$/.exec(s);
 if(m)return{s:m[1],ital:true,tex:s};if(o.t=='Dim'&&!o.s.lt)return{s,ital:false,tex:'$'+s+'$'};return{s,ital:false,tex:te?te(s):s}}
// k dấu ">" song song quanh điểm m, hướng d (vectơ đơn vị): mỗi dấu là đường gấp ba điểm
function annChev(m,d,k,q){const n=[-d[1],d[0]],gp=q(4.6),a=q(3.6),h=q(3.2),out=[];for(let i=0;i<k;i++){const t=add(m,mul(d,(i-(k-1)/2)*gp+a/2));out.push([add(sub(t,mul(d,a)),mul(n,h)),t,sub(sub(t,mul(d,a)),mul(n,h))])}return out}
function annBez(p0,c1,c2,p3,n){const o=[];for(let i=1;i<=n;i++){const t=i/n,s=1-t,w0=s*s*s,w1=3*s*s*t,w2=3*s*t*t,w3=t*t*t;o.push([w0*p0[0]+w1*c1[0]+w2*c2[0]+w3*p3[0],w0*p0[1]+w1*c1[1]+w2*c2[1]+w3*p3[1]])}return o}
// Hình học một chú thích (đơn vị toán). q: pt → đơn vị toán; hw, hh: nửa rộng, nửa cao hộp chữ của Call; Tx: vị trí chữ ghi đè (Call)
function annGeom(o,q,hw,hh,Tx){const v=o.v;if(!v)return null;
 if(o.t=='Dim'){const sg=v.off<0?-1:1,n=v.n,A1=add(v.a,mul(n,v.off)),B1=add(v.b,mul(n,v.off)),g=q(1.6),x=q(3.2),ex=Math.abs(v.off)>g+q(1.5);
  return{A1,B1,ex:ex?[[add(v.a,mul(n,sg*g)),add(v.a,mul(n,v.off+sg*x))],[add(v.b,mul(n,sg*g)),add(v.b,mul(n,v.off+sg*x))]]:[],mid:mul(add(A1,B1),.5),out:mul(n,sg),u:v.u}}
 if(o.t=='Brace'){const sg=v.off<0?-1:1,ny=mul(v.n,sg),L=v.d,r=Math.min(Math.abs(v.off)/2,L/4),k=.5523,hf=L/2,W=(x,y)=>add(add(v.a,mul(v.u,x)),mul(ny,y));
  return{path:[['M',W(0,0)],['C',W(0,k*r),W(r-k*r,r),W(r,r)],['L',W(hf-r,r)],['C',W(hf-r+k*r,r),W(hf,2*r-k*r),W(hf,2*r)],['C',W(hf,2*r-k*r),W(hf+r-k*r,r),W(hf+r,r)],['L',W(L-r,r)],['C',W(L-r+k*r,r),W(L,k*r),W(L,0)]],tip:W(hf,2*r),out:ny}}
 const p=v.p,T=Tx||[p[0]+(+o.a[1]||0),p[1]+(+o.a[2]||0)],dv=sub(p,T),L=len(dv);let lead=null;
 if(L>1e-9){const w=[dv[0]/L,dv[1]/L],t0=Math.min(Math.abs(w[0])>1e-9?hw/Math.abs(w[0]):1e9,Math.abs(w[1])>1e-9?hh/Math.abs(w[1]):1e9)+q(1.5),t1=L-q(3.2);if(t1-t0>q(2))lead={a:add(T,mul(w,t0)),b:add(T,mul(w,t1)),w}}
 return{T,lead}}
function annPts(o){const g=annGeom(o,()=>0,0,0);if(!g)return[];return o.t=='Dim'?[g.A1,g.B1]:o.t=='Brace'?[o.v.a,o.v.b,g.tip]:[o.v.p,g.T]}
function annPolys(o,q,hw,hh){const g=annGeom(o,q,hw,hh);if(!g)return[];
 if(o.t=='Dim')return[[g.A1,g.B1],...g.ex];
 if(o.t=='Brace'){let cur=[],last=null;for(const it of g.path){if(it[0]=='M'){cur=[it[1]];last=it[1]}else if(it[0]=='L'){cur.push(it[1]);last=it[1]}else{cur.push(...annBez(last,it[1],it[2],it[3],10));last=it[3]}}return[cur]}
 return g.lead?[[g.lead.a,g.lead.b]]:[]}
const annDist=(o,m,S,k)=>{let d=1e9;for(const pl of annPolys(o,pt=>pt*1.5/k,0,0))for(let j=0;j+1<pl.length;j++)d=Math.min(d,dseg(m,S(pl[j]),S(pl[j+1])));return d};
function callBox(o){const v=G.view,T=callT(o),sz=G.fs-2;_mc.font=`${sz}px "Times New Roman",Times,"Liberation Serif",serif`;const w=_mc.measureText(annTxt(o).s).width,x=v.ox+T[0]*v.s,y=v.oy-T[1]*v.s;return{x0:x-w/2-5,x1:x+w/2+5,y0:y-sz*.7,y1:y+sz*.7}}
// Vẽ SVG một chú thích. c: X, Y (đổi toạ độ), f (làm tròn), k (px / đơn vị toán), fs, col, w (độ dày), da (nét đứt), G2 (vầng sáng khi chọn), hl, PS. Trả về [nét, chữ]
function annDraw(o,c){const{X,Y,f,k,col}=c,q=pt=>pt*1.5*c.PS/k,P2=p=>f(X(p[0]))+' '+f(Y(p[1])),sz=o.t=='Call'?c.fs-2:c.fs-1,tt=annTxt(o);
 const sk=`stroke="${col}" stroke-width="${f(c.w)}"${c.da} stroke-linecap="round" stroke-linejoin="round"`,
  head=(tp,u)=>{const nn=[-u[1],u[0]],bs=sub(tp,mul(u,q(5)));return`<path d="M${P2(tp)}L${P2(add(bs,mul(nn,q(1.8))))}L${P2(sub(bs,mul(nn,q(1.8))))}Z" fill="${col}" stroke="none"/>`},
  txt=(x,y,anc,base)=>`<text class="t" x="${f(x)}" y="${f(y)}" text-anchor="${anc}" dominant-baseline="${base}" fill="${col}" style="font-size:${sz}px;font-style:${tt.ital?'italic':'normal'}">${esc(tt.s)}</text>`,
  side=(b,dir)=>{const a=annDir8(dir),cx=[1,1,0,-1,-1,-1,0,1][a],cy=[0,1,1,1,0,-1,-1,-1][a];return txt(X(b[0])+cx*3,Y(b[1])-cy*3,cx>0?'start':cx<0?'end':'middle',cy>0?'text-after-edge':cy<0?'text-before-edge':'central')};
 let h='',tx='';
 if(o.t=='Dim'){const g=annGeom(o,q);if(!g)return['',''];const d=`M${P2(g.A1)}L${P2(g.B1)}`;h+=c.G2(d)+`<path d="${d}" fill="none" ${sk}/>`;
  for(const e of g.ex)h+=`<path d="M${P2(e[0])}L${P2(e[1])}" fill="none" ${sk}/>`;
  if(len(sub(g.B1,g.A1))>q(12))h+=head(g.B1,g.u)+head(g.A1,mul(g.u,-1));
  if(lab(o)&&tt.s)tx+=side(g.mid,g.out)}
 else if(o.t=='Brace'){const g=annGeom(o,q);if(!g)return['',''];const d=g.path.map(it=>it[0]=='M'?'M'+P2(it[1]):it[0]=='L'?'L'+P2(it[1]):'C'+P2(it[1])+' '+P2(it[2])+' '+P2(it[3])).join('');
  h+=c.G2(d)+`<path d="${d}" fill="none" ${sk}/>`;if(tt.s)tx+=side(g.tip,g.out)}
 else{_mc.font=`${sz}px "Times New Roman",Times,"Liberation Serif",serif`;const w=_mc.measureText(tt.s).width,g=annGeom(o,q,(w/2+4)/k,sz*.7/k);if(!g)return['',''];
  if(g.lead){const d=`M${P2(g.lead.a)}L${P2(g.lead.b)}`;h+=c.G2(d)+`<path d="${d}" fill="none" ${sk}/>`+head(g.lead.b,g.lead.w)}
  if(c.hl){const bb=callBox(o);tx+=`<rect x="${f(bb.x0)}" y="${f(bb.y0)}" width="${f(bb.x1-bb.x0)}" height="${f(bb.y1-bb.y0)}" rx="4" fill="var(--ac)" fill-opacity=".14" stroke="var(--ac)" stroke-opacity=".55"/>`}
  if(tt.s)tx+=txt(X(g.T[0]),Y(g.T[1]),'middle','central')}
 return[h,tx]}
let LWS=1,PS=1,PV=null;
/*TZ-START*/
const TZ=Object.assign({tbstyle:'plain',mf:0,mfn:4,mfc:4,mfl:'abc',theme:'mau',axes:0,grid:'none',quad:'all',nums:1,gs:0,win:'auto',x0:-5,x1:5,y0:-5,y1:5,xs:0,ys:0,xl:1,yl:1,tkd:'both',tkl:2.6,arr:'->',xn:'x',yn:'y',onm:'O',pi:0,anm:1,dsep:',',size:5.5,mode:'auto',fit:false,pv:'fit',font:'normalsize',tfont:'cm',lw:1,pt:1,prec:4,wrap:'tikz',engine:'pdflatex',cap:'Hình minh họa',lab:'fig:hinh1',auto:false},(()=>{try{return JSON.parse(localStorage.getItem('gs_tz')||'{}')}catch(e){return{}}})());
// Cài đặt khuyên dùng (đợt 8): cỡ hình tự chọn, không co giãn, chữ nhãn bằng chữ văn bản (normalsize). Người dùng cũ được chuyển một lần.
if(TZ.v!==5){const ov=TZ.v||0;TZ.v=5;if(ov<4){TZ.mode='auto';TZ.fit=false;TZ.font='normalsize'}else if(TZ.font==='small')TZ.font='normalsize';if(!TZ.tfont)TZ.tfont='cm';try{localStorage.setItem('gs_tz',JSON.stringify(TZ))}catch(e){}}
// Gói mã tikzpicture theo dạng cần nhúng: dán vào văn bản, center, figure, file độc lập, hoặc bài hoàn chỉnh
function wrapTikz(code,op){const BS=String.fromCharCode(92),NL=String.fromCharCode(10),L=t=>BS+t,e2=t=>[...String(t)].map(c=>'{}$&#_%'.includes(c)?BS+c:(c==BS||c=='~'||c=='^')?'':c).join('');
 code=code.split(BS+'small').join(BS+(op.fontName||op.font));
 // pdfLaTeX không đọc được chữ Việt có dấu nếu thiếu T5: chỉ thêm khi mã (không tính dòng chú thích) hoặc chú thích hình có ký tự ngoài Latin-1.
  // (T5 cần gói vietnam/t5enc.def của TeX Live đầy đủ hoặc Overleaf; XeLaTeX + fontspec thì không cần.)
  const nonL1=/[^\u0000-\u00ff]/.test(code.split(NL).filter(l=>l.trimStart()[0]!='%').join(NL)+(op.wrap=='article'?String(op.cap||''):''));
  const pre=(op.engine=='pdflatex'?[L('usepackage[utf8]{inputenc}'),...(nonL1?[L('usepackage[T5]{fontenc}')]:[])]:[L('usepackage{fontspec}')]).concat(op.tfont=='times'?(op.engine=='pdflatex'?[L('usepackage{mathptmx}')]:[L('setmainfont{Times New Roman}')]):[]);
 const fig=[L('begin{figure}[htbp]'),L('centering'),code.trimEnd(),L('caption{')+e2(op.cap||'')+'}',L('label{')+(String(op.lab||'fig:hinh').split('').filter(c=>c.trim()&&!'{}\\%#&'.includes(c)).join(''))+'}',L('end{figure}')].join(NL)+NL;
 if(op.wrap=='center')return L('begin{center}')+NL+code+L('end{center}')+NL;
 if(op.wrap=='figure')return fig;
 const tk=op.needTkz?[L('usepackage{tkz-tab}')]:[];
 if(op.wrap=='standalone')return [L('documentclass['+([11,12].includes(+op.docpt)?op.docpt+'pt,':'')+'tikz,border=4pt]{standalone}'),...pre,...tk,L('begin{document}'),code.trimEnd(),L('end{document}')].join(NL)+NL;
 if(op.wrap=='article')return [L('documentclass[a4paper,12pt]{article}'),...pre,L('usepackage{tikz}'),...tk,L('begin{document}'),fig.trimEnd(),L('end{document}')].join(NL)+NL;
 return code}
// Vị trí nhãn trong bản xem trước: bắt chước node[above right, inner sep=1.5pt] của TikZ, hoặc đúng chỗ đã kéo (đơn vị cm)
function pvLabel(o,x,y){const k=PV.Z/28.45274;if(o.s.lo)return `x="${(x+o.s.lo[0]*PV.u*PV.Z).toFixed(2)}" y="${(y-o.s.lo[1]*PV.u*PV.Z).toFixed(2)}" text-anchor="middle" dominant-baseline="central"`;
 const a=Math.round((((ldir(o)%360)+360)%360)/45)%8,cx=[1,1,0,-1,-1,-1,0,1][a],cy=[0,1,1,1,0,-1,-1,-1][a],pad=1.5*k;
 const lm=o.s.lm,nx=lm?lm[0]*G.fs:0,ny=lm?lm[1]*G.fs:0;return `x="${(x+cx*pad+nx).toFixed(2)}" y="${(y-cy*pad-ny).toFixed(2)}" text-anchor="${cx>0?'start':cx<0?'end':'middle'}" dominant-baseline="${cy>0?'text-after-edge':cy<0?'text-before-edge':'central'}"`}
const tzLo=(mx,my,px,py,uZ)=>[(mx-px)/uZ,(py-my)/uZ];
// Cỡ hình: theo chiều lớn nhất / rộng / cao / hoặc 1 đơn vị = x cm. Nét, điểm, chữ co giãn theo cỡ hình để hình nhỏ không bị "phình".
const TZ_REF=5.5,TZ_NAMED={tiny:5,scriptsize:7,footnotesize:8,small:9,normalsize:10,large:12,Large:14.4},TZ_PT={footnotesize:8,small:9,normalsize:10,large:12};
function tzUnit(op,b){const w=(b.x1-b.x0)||1,h=(b.y1-b.y0)||1;return op.mode=='auto'?tzAutoUnit(op,b):op.mode=='unit'?op.size:op.mode=='width'?op.size/w:op.mode=='height'?op.size/h:op.size/Math.max(w,h)}
function tzK(op,b,u){if(!op.fit)return 1;const d=Math.max(b.x1-b.x0,b.y1-b.y0)*u;return Math.max(.6,Math.min(1.8,d/TZ_REF))}
function tzFont(op,K){const t=(TZ_PT[op.font]||9)*K;let best='small',bd=1e9;for(const k in TZ_NAMED){const d=Math.abs(TZ_NAMED[k]-t);if(d<bd){bd=d;best=k}}return best}
/*TZ-END*/
let tzDrag=null,tzGeo=null,tzRaf=0;
const PTS={footnotesize:8,small:9,normalsize:10,large:12};
function tzRender(){if(GS_CUR=='space')return spTzRender();if(GS_CUR=='table')return dgTzRender();const op=TZ,b=cbox(),Z=40,u=tzUnit(op,b),K=tzK(op,b,u),fn=tzFont(op,K),fpt=TZ_NAMED[fn],M=Math.round(0.7*Z),W=Math.max(20,(b.x1-b.x0)*u*Z),H=Math.max(20,(b.y1-b.y0)*u*Z),sv={...G.view},sR=R,sg=G.grid,sa=G.axes,sf=G.fs;let gx='',tx='',axs='';
 try{G.view={ox:-b.x0*u*Z,oy:b.y1*u*Z,s:u*Z};R={left:0,top:0,width:W,height:H};G.grid=0;G.axes=0;G.fs=fpt*Z/28.45274;LWS=op.lw*K*.35;PS=op.pt*K*.47;PV={Z,u,K,fpt,pt:op.pt,b,cb:{x0:b.cx0??b.x0,x1:b.cx1??b.x1,y0:b.cy0??b.y0,y1:b.cy1??b.y1}};[gx,tx]=draw('pv');axs=PV.ax||''}
 finally{G.view=sv;R=sR;G.grid=sg;G.axes=sa;G.fs=sf;LWS=1;PS=1;PV=null}
 tzGeo={b,u,Z,W,H,K};const VW=W+2*M,VH=H+2*M,real=op.pv=='real'?`width:${(VW*37.795/Z).toFixed(0)}px;max-width:none`:'width:100%;max-width:640px';
 $('#tzpv').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${VW.toFixed(1)} ${VH.toFixed(1)}" style="${real};height:auto;overflow:visible"><defs><clipPath id="tzc"><rect x="${(((b.cx0??b.x0)-b.x0)*u*Z).toFixed(1)}" y="${((b.y1-(b.cy1??b.y1))*u*Z).toFixed(1)}" width="${(((b.cx1??b.x1)-(b.cx0??b.x0))*u*Z).toFixed(1)}" height="${(((b.cy1??b.y1)-(b.cy0??b.y0))*u*Z).toFixed(1)}"/></clipPath></defs><rect x="${-M}" y="${-M}" width="${VW.toFixed(1)}" height="${VH.toFixed(1)}" fill="#fff"/>${axs}<g clip-path="url(#tzc)">${gx}</g>${tx.split('class="t"').join('class="tp"')}</svg>`;
 $('#tzinfo').textContent=`Hình: ${(W/Z).toFixed(1)} × ${(H/Z).toFixed(1)} cm · 1 đơn vị = ${u.toFixed(3)} cm · chữ \\${fn} (${fpt}pt)`;
 if(op.mode=='auto'&&GS_CUR!='table')$('#tzinfo').textContent+=' (cỡ hình tự chọn)';
 $('#tzta').value=tzGenerate(op);if(TZ.auto)tzAuto(false)}
const TZ_OPEN={theme:1,size:1};
function tzBuild(){const sel2=(k,arr)=>`<select data-z="${k}" aria-label="${k}">${arr.map(([v,l])=>`<option value="${v}"${TZ[k]==v?' selected':''}>${l}</option>`).join('')}</select>`,
 num=(k,o={})=>`<input type="number" data-z="${k}" value="${TZ[k]}"${o.min!=null?` min="${o.min}"`:''}${o.max!=null?` max="${o.max}"`:''} step="${o.step||'any'}" style="width:${o.w||80}px" aria-label="${o.al||k}">`,
 chk=(k,l)=>`<label class="chk"><input type="checkbox" data-z="${k}"${TZ[k]?' checked':''}>${l}</label>`,
 rng=(k,min,max,step)=>`<input type="range" data-z="${k}" min="${min}" max="${max}" step="${step}" value="${TZ[k]}"><span class="val">${(+TZ[k]).toFixed(1)}</span>`,
 grp=(id,title,sub,body)=>`<details class="grp" data-grp="${id}"${TZ_OPEN[id]?' open':''}><summary>${title}<small>${sub}</small></summary><div class="gb">${body}</div></details>`,
 card=k=>{const t=THEMES[k];return`<button type="button" class="theme" data-theme="${k}" aria-pressed="${TZ.theme==k}"><svg viewBox="0 0 120 34" aria-hidden="true"><path d="M4 28H116" stroke="#${t.ink}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M4 16H78" stroke="#${t.pen}" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M4 6H116" stroke="#${t.mu}" stroke-width="2" stroke-dasharray="6 5" fill="none" stroke-linecap="round"/></svg><b>${t.n}</b><small>${t.d}</small></button>`},
 custom=TZ.win=='custom';
 $('#tzset').innerHTML=
  grp('theme','Giao diện hình','màu và kiểu nét',`<div class="fld lone"><span class="lb">Chọn giao diện${I('tz.theme')}</span></div><div class="themes">${Object.keys(THEMES).map(card).join('')}</div>`)+
  (GS_CUR=='table'?'':grp('size','Cỡ hình và nét','cm, chữ, điểm',pgsub(
   `<div class="recbar"><span>${tzIsRec()?'Đang dùng cài đặt khuyên dùng.':'Khuyên dùng: cỡ hình tự chọn, không co giãn, nhãn bằng chữ văn bản.'}</span><button type="button" class="sm" data-rec="1"${tzIsRec()?' disabled':''}>Dùng khuyên dùng</button></div>`+
   fld('Cỡ hình','tz.size',sel2('mode',[['auto','Tự chọn (khuyên dùng)'],['max','chiều lớn nhất'],['width','chiều rộng'],['height','chiều cao'],['unit','1 đơn vị =']])+(TZ.mode=='auto'?'<span class="val">'+(TZ._auto?TZ._auto.toFixed(1)+' cm':'')+'</span>':num('size',{min:.2,max:40,step:.1,w:70,al:'Cỡ hình (cm)'})+'<span class="val">cm</span>'))+
   fld('Co giãn theo cỡ','tz.fit',chk('fit','nét, điểm, chữ theo cỡ hình (không khuyến khích)'))+
   fld('Cỡ chữ nhãn','tz.font',sel2('font',[['footnotesize','Nhỏ (footnotesize)'],['small','Vừa (small)'],['normalsize','Bằng chữ văn bản (normalsize), khuyên dùng'],['large','Lớn (large)']]))+
   fld('Độ dày nét','tz.lw',rng('lw',.5,2.5,.1))+fld('Cỡ điểm','tz.pt',rng('pt',.5,2.5,.1)),PG_TZ_SIZE)))+
  (GS_CUR!='plane'?'':grp('axes','Hệ trục và lưới','đồ thị, Oxy',pgsub(
   fld('Vẽ hệ trục','tz.axes',chk('axes','có trục, vạch chia, nhãn số'))+tzAxNote()+
   fld('Lưới','tz.grid',sel2('grid',[['none','Không'],['li','Ô li'],['dot','Chấm']]))+fld('Góc phần tư','tz.quad',sel2('quad',[['all','Cả bốn góc'],['q1','Góc I'],['q2','Góc II'],['q3','Góc III'],['q4','Góc IV'],['up','Nửa trên (I và II)'],['down','Nửa dưới (III và IV)'],['right','Nửa phải (I và IV)'],['left','Nửa trái (II và III)']]))+fld('Đánh số trục','tz.nums',chk('nums','ghi số ở các vạch chia'))+
   fld('Cửa sổ nhìn','tz.win',sel2('win',[['auto','Tự động'],['view','Như đang nhìn'],['custom','Tự đặt']]))+
   (custom?fld('x từ … đến','tz.win',num('x0',{w:68,al:'x nhỏ nhất'})+'<span class="val">đến</span>'+num('x1',{w:68,al:'x lớn nhất'}))+fld('y từ … đến','tz.win',num('y0',{w:68,al:'y nhỏ nhất'})+'<span class="val">đến</span>'+num('y1',{w:68,al:'y lớn nhất'})):'')+
   fld('Vạch chia','tz.ticks',`<span class="val">x</span>${num('xs',{min:0,w:62,al:'Bước vạch chia trục x (0 = tự động)'})}<span class="val">y</span>${num('ys',{min:0,w:62,al:'Bước vạch chia trục y (0 = tự động)'})}`)+
   fld('Chọn nhanh bước','tz.ticks',['0','0.5','1','2','5','10'].map(v=>`<button type="button" class="sm${TZ.xs==v&&TZ.ys==v?' on':''}" data-tzstep="${v}">${v==='0'?'Tự động':v.replace('.',',')}</button>`).join(''))+
   fld('Ghi số mỗi','tz.ticks',`<span class="val">x</span>${num('xl',{min:1,max:20,step:1,w:50,al:'Ghi số mỗi bao nhiêu vạch (trục x)'})}<span class="val">y</span>${num('yl',{min:1,max:20,step:1,w:50,al:'Ghi số mỗi bao nhiêu vạch (trục y)'})}<span class="val">vạch</span>`)+
   fld('Kiểu vạch chia','tz.ticks',sel2('tkd',[['both','Cắt trục (hai phía)'],['out','Ra ngoài'],['in','Vào trong'],['none','Không vạch']])+num('tkl',{min:.5,max:8,step:.1,w:54,al:'Độ dài vạch (pt)'})+'<span class="val">pt</span>')+
   fld('Mũi tên trục','tz.axes',sel2('arr',[['->','Mũi tên thường'],['-stealth','Nhọn (stealth)'],['-latex','Đặc (latex)'],['-to','Cong (to)'],['-','Không mũi tên']]))+
   fld('Tên trục, gốc','tz.axes',`<input type="text" data-z="xn" value="${esc(TZ.xn)}" size="3" aria-label="Tên trục hoành"><input type="text" data-z="yn" value="${esc(TZ.yn)}" size="3" aria-label="Tên trục tung"><input type="text" data-z="onm" value="${esc(TZ.onm)}" size="3" aria-label="Tên gốc toạ độ (để trống: không ghi)">`)+
   fld('Bước ô li','tz.gs',num('gs',{min:0,w:62,al:'Bước ô li (0 = tự chọn)'}))+fld('Nhãn theo π','tz.ticks',chk('pi','ghi π/2, π, 3π/2… trên trục x'))+
   fld('Ghi x, y, O','tz.axes',chk('anm','tên trục và gốc tọa độ'))+
   fld('Dấu thập phân','tz.prec',sel2('dsep',[[',','phẩy: 0,5'],['.','chấm: 0.5']])),PG_TZ_AXES)))+
  (GS_CUR!='plane'?'':grp('mf','Nhiều khung hình','một hình thành dãy hình',(c=>fld('Xuất dãy hình','tz.mf',chk('mf','nhiều khung hình theo thanh trượt hoặc điểm chạy'))+(TZ.mf?(c.length?fld('Biến đổi theo','tz.mfd',sel2('mfd',c.map(o=>[o.id,(o.t=='Slider'?'thanh trượt ':'điểm chạy ')+o.n])))+
   fld('Số khung','tz.mfn',num('mfn',{min:2,max:12,step:1,w:60,al:'Số khung hình'}))+fld('Từ … đến','tz.mfr',num('mf0',{w:68,al:'Giá trị đầu'})+'<span class="val">đến</span>'+num('mf1',{w:68,al:'Giá trị cuối'}))+
   fld('Số cột','tz.mfc',num('mfc',{min:1,max:6,step:1,w:60,al:'Số khung mỗi hàng'}))+fld('Nhãn khung','tz.mfl',sel2('mfl',[['none','Không ghi'],['abc','(a), (b), (c)'],['val','Giá trị của thanh trượt']]))+'<p class="tznote">Bản xem trước chỉ hiện trạng thái đang vẽ; mã gồm đủ các khung.</p>':'<p class="tznote">Chưa có thanh trượt hoặc điểm chạy (điểm nằm trên một đường) để tạo dãy hình.</p>'):''))(mfCands())))+
  grp('out','Định dạng xuất','mã, trình biên dịch',pgsub(
   fld('Dạng xuất','tz.wrap',sel2('wrap',[['tikz','Chỉ tikzpicture (dán vào văn bản)'],['center','Trong center'],['figure','Trong figure (có chú thích)'],['standalone','File .tex độc lập'],['article','Bài hoàn chỉnh (article)']]))+
   (GS_CUR=='table'?fld('Kiểu mã bảng','tb.style',sel2('tbstyle',[['plain','TikZ thuần'],['tkz','tkz-tab']])):'')+
   fld('Phông nhãn','tz.tfont',sel2('tfont',[['cm','Computer Modern (mặc định LaTeX)'],['times','Times (giống trên màn hình)']]))+
   fld('Chú thích hình','tz.cap',`<input type="text" data-z="cap" value="${esc(TZ.cap)}">`)+
   fld('Nhãn tham chiếu','tz.lab',`<input type="text" data-z="lab" value="${esc(TZ.lab)}">`)+
   (['tikz','center','figure','standalone'].includes(TZ.wrap)?fld('Cỡ chữ bài của bạn','tz.docpt',sel2('docpt',[['10','10 pt'],['11','11 pt'],['12','12 pt (mặc định)']])):'')+
   fld('Trình biên dịch','tz.engine',sel2('engine',[['pdflatex','pdflatex'],['xelatex','xelatex (chữ Việt, phông)'],['lualatex','lualatex']]))+
   fld('Số thập phân (mã)','tz.prec',num('prec',{min:2,max:6,step:1,w:60,al:'Chữ số thập phân trong mã'}))+
   fld('Xem trước','tz.pv',sel2('pv',[['fit','vừa khung'],['real','đúng kích thước in']])),PG_TZ_OUT))}
function tzSave(){try{localStorage.setItem('gs_tz',JSON.stringify(TZ))}catch(e){}}
function tzSched(){if(!tzRaf)tzRaf=requestAnimationFrame(()=>{tzRaf=0;tzRender()})}
function openTikz(){$('#tzmsg').textContent='';$('#tzcomp').style.display='none';$('#tz').showModal();tzBuild();tzRender()}
$('#tzx').onclick=()=>$('#tz').close();
$('#tzset').addEventListener('input',e=>{const k=e.target.dataset.z;if(!k)return;let v=e.target.value;if(e.target.type=='checkbox')v=e.target.checked?1:0;else if(e.target.type=='number'||e.target.type=='range'){if(v==='')return;v=+v;if(!Number.isFinite(v))return;if((k=='size'||k=='lw'||k=='pt'||k=='prec')&&!(v>0))return;if((k=='xs'||k=='ys')&&v<0)return}
 const _pm=TZ.mode;TZ[k]=v;if(k=='axes')TZ._axSet=1;if(k=='mode'&&_pm=='auto'&&v!='auto'&&v!='unit'&&TZ._auto)TZ.size=Math.round(TZ._auto*10)/10;if(k=='mode'&&v!='unit'&&TZ.size<1)TZ.size=5.5;
 if(k=='win'&&v=='custom'){const w=tzWindow({...TZ,win:'auto'});TZ.x0=+w.x0.toFixed(1);TZ.x1=+w.x1.toFixed(1);TZ.y0=+w.y0.toFixed(1);TZ.y1=+w.y1.toFixed(1)}
 if(k=='mf'||k=='mfd')mfInit();if(k=='win'||k=='axes'||k=='mode'||k=='fit'||k=='font'||k=='wrap'||k=='mf'||k=='mfd')tzBuild();
 const vl=e.target.type=='range'&&e.target.parentNode.querySelector('.val');if(vl)vl.textContent=(+v).toFixed(1);
 tzSave();tzSched()});
$('#tzset').addEventListener('click',e=>{const b=e.target.closest('#tzset [data-theme]');if(b){TZ.theme=b.dataset.theme;tzSave();tzBuild();tzSched();return}
  if(e.target.closest('[data-axauto]')){delete TZ._axSet;autoAxes();tzSave();tzBuild();tzSched()}});
$('#tzset').addEventListener('toggle',e=>{const d=e.target;if(d.dataset&&d.dataset.grp)TZ_OPEN[d.dataset.grp]=d.open},true);
$('#tzpv').addEventListener('pointerdown',e=>{const t=e.target.closest('[data-l]');if(!t||!tzGeo)return;const o=byId(+t.dataset.l);if(!o)return;e.preventDefault();tzDrag={o,x:e.clientX,y:e.clientY,lm0:o.s.lm?[...o.s.lm]:[0,0],moved:0};$('#tzpv').setPointerCapture(e.pointerId)});
$('#tzpv').addEventListener('pointermove',e=>{if(!tzDrag||!tzGeo)return;const{o}=tzDrag,svg=$('#tzpv svg');if(!svg)return;const r=svg.getBoundingClientRect();if(!(r.width>0))return;const vb=svg.viewBox.baseVal,sc=vb.width/r.width,em=tzGeo.Z/28.45274*TZ_NAMED[tzFont(TZ,tzGeo.K)],dx=(e.clientX-tzDrag.x)*sc,dy=(e.clientY-tzDrag.y)*sc;
 if(!tzDrag.moved&&Math.hypot(dx,dy)<2)return;tzDrag.moved=1;delete o.s.lo;o.s.lm=[Math.round((tzDrag.lm0[0]+dx/em)*100)/100,Math.round((tzDrag.lm0[1]-dy/em)*100)/100];tzSched()});
let tzTap=null;
$('#tzpv').addEventListener('pointerup',e=>{if(!tzDrag)return;const d=tzDrag;tzDrag=null;if(d.moved){tzTap=null;commit();tzRender();return}
 const now=performance.now(),k=d.o.id;if(tzTap&&tzTap.k===k&&now-tzTap.t<450&&Math.hypot(e.clientX-tzTap.x,e.clientY-tzTap.y)<6){tzTap=null;delete d.o.s.lo;delete d.o.s.lm;commit();tzRender();return}
 tzTap={k,t:now,x:e.clientX,y:e.clientY}});
$('#tzcp').onclick=()=>{$('#tzta').select();try{navigator.clipboard.writeText($('#tzta').value);$('#tzmsg').textContent='Đã sao chép'}catch(e){document.execCommand('copy')}};
$('#tzdl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#tzta').value],{type:'text/plain'}));a.download=(TZ.wrap=='standalone'||TZ.wrap=='article'?'hinh-doc-lap':'hinh')+'.tex';a.click()};
$('#tzov').onclick=()=>{const f=document.createElement('form');f.method='POST';f.action='https://www.overleaf.com/docs';f.target='_blank';
 for(const [k,v] of [['snip',tzGenerate({...TZ,wrap:'standalone'})],['engine',TZ.engine],['snip_name','hinh-tikz.tex']]){const i=document.createElement('input');i.type='hidden';i.name=k;i.value=v;f.appendChild(i)}
 document.body.appendChild(f);f.submit();f.remove();$('#tzmsg').textContent='Đang mở Overleaf ở tab mới…'};
// Biên dịch bằng LaTeX thật ngay trong trình duyệt (TikZJax, GPLv3+). Chỉ nạp khi cần; nếu trang chặn script ngoài thì báo rõ và dùng Overleaf/.tex
let jaxBusy=false,jaxNext=null,jt=0;
function tzExtract(t){const BS=String.fromCharCode(92),a=t.indexOf(BS+'begin{tikzpicture}'),z=BS+'end{tikzpicture}',e=t.lastIndexOf(z);return a>=0&&e>a?t.slice(a,e+z.length):t}
function tzAuto(fromText){clearTimeout(jt);jt=setTimeout(()=>tzJax(fromText?tzExtract($('#tzta').value):null),800)}
function tzJax(code){const m=$('#tzmsg'),host=$('#tzcomp');code=code||tzGenerate({...TZ,wrap:'tikz'});host.style.display='block';
 if(jaxBusy){jaxNext=code;return}
 const done=msg=>{jaxBusy=false;m.textContent=msg;if(jaxNext){const c=jaxNext;jaxNext=null;tzJax(c)}};
 const run=()=>{jaxBusy=true;host.innerHTML='';const sc=document.createElement('script');sc.type='text/tikz';sc.textContent=code;host.appendChild(sc);m.textContent='Đang biên dịch bằng LaTeX thật…';
  const on=()=>{clearTimeout(t);document.removeEventListener('tikzjax-load-finished',on);done('✓ Đã biên dịch bằng LaTeX thật (TikZJax)')},t=setTimeout(()=>{document.removeEventListener('tikzjax-load-finished',on);done('Quá thời gian. Dùng “Mở trong Overleaf” hoặc tải .tex rồi biên dịch trên máy bạn.')},60000);document.addEventListener('tikzjax-load-finished',on)};
 if(window.__tzjLoaded){run();return}
 if(window.__tzjFail){m.textContent=window.__tzjFail;return}
 m.textContent='Đang nạp bộ biên dịch LaTeX (lần đầu tải vài MB)…';window.TikzJaxOptions={renderTimeout:60000};
 const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdn.jsdelivr.net/npm/@rod2ik/tikzjax@1.6.0/dist/fonts.min.css';document.head.appendChild(l);
 const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/@rod2ik/tikzjax@1.6.0/dist/tikzjax.min.js';sc.onload=()=>{window.__tzjLoaded=1;run()};
 sc.onerror=()=>{window.__tzjFail='Không tải được TikZJax (mạng hoặc trang chặn script ngoài). Dùng “Mở trong Overleaf” hoặc tải .tex.';m.textContent=window.__tzjFail};document.head.appendChild(sc)}
$('#tzta').addEventListener('input',()=>{if(TZ.auto)tzAuto(true)});
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',6000)}
cv.oncontextmenu=e=>e.preventDefault();
addEventListener('pointerdown',e=>{if(!e.target.closest('#cm'))$('#cm').style.display='none'});
// Menu đối tượng (nhấp trái hoặc phải vào đối tượng): ẩn/hiện, nhãn, cỡ điểm, nét, màu, xóa
function menu(e,h){const m=$('#cm');if(!h||e.button!==0){m.style.display='none';return}sel=h.id;refresh();const P=isP(h),it=(a,t,c)=>`<div data-a="${a}" role="${c===undefined?'menuitem':'menuitemcheckbox'}"${c===undefined?'':` aria-checked="${!!c}"`}${c?' class="on"':''}>${t}</div>`;
 m.innerHTML=`<b>${esc(TN[h.t])} ${esc(h.n)}</b>`+it('vis','Hiện đối tượng',h.s.sh!==0)+it('lab','Hiện nhãn',lab(h))+it('ren','Đổi tên nhãn…')+(P?it('s1','Chấm',h.s.sz==2.2)+it('s2','Nhỏ',h.s.sz==3)+it('s3','Vừa',h.s.sz==null||h.s.sz==3.8)+it('s4','Lớn',h.s.sz==5.5)+it('sol','Điểm đặc',!ptStyle(h).border&&ptStyle(h).fill=='base')+it('hol','Điểm rỗng, có viền',ptStyle(h).border&&ptStyle(h).fill=='paper'):it('w1','Nét mảnh')+it('w2','Nét vừa')+it('w3','Nét đậm')+it('d1','Nét liền')+it('d2','Nét đứt')+it('d3','Nét chấm'))+'<div class="sw">'+['#111827','#dc2626','#2563eb','#16a34a','#ea580c','#9333ea','#0891b2'].map(c=>`<i data-a="c" data-c="${c}" style="background:${c}"></i>`).join('')+'</div><label style="padding:4px 10px;display:flex;gap:6px;align-items:center">'+(P?'Màu lõi khác':'Màu khác')+' <input type="color" id="cmc" value="'+((v=>/^#[0-9a-f]{6}$/i.test(v)?v:'#111827')(P?h.s.pf:h.s.c))+'"></label>'+(P?it('tr','Ghi vết khi kéo',h.s.tr)+(h.s.trp&&h.s.trp.length?it('trx','Xóa vết ('+h.s.trp.length+' điểm)'):'')+(h.t=='On'?it('an','Hoạt náo',anim.has(h.id)):'')+(h.t!='P'?it('det','Tách khỏi đối tượng cha'):''):'')+(h.t=='Seg'?it('tk1','Đánh dấu 1 vạch',h.s.tk==1)+it('tk2','Đánh dấu 2 vạch',h.s.tk==2)+it('tk3','Đánh dấu 3 vạch',h.s.tk==3)+it('tk0','Bỏ đánh dấu',!h.s.tk):'')+(h.t=='Ang'?it('ar1','Đánh dấu góc: 1 cung',(h.s.ar||1)==1)+it('ar2','Đánh dấu góc: 2 cung',h.s.ar==2)+it('ar3','Đánh dấu góc: 3 cung',h.s.ar==3):'')+it('del','Xóa');
 m.style.display='block';m.style.left=Math.max(4,Math.min(e.clientX,innerWidth-190))+'px';m.style.top=Math.max(4,Math.min(e.clientY,innerHeight-m.offsetHeight-8))+'px'}
$('#cm').onclick=e=>{if(e.target.tagName=='INPUT'||e.target.tagName=='LABEL')return;const a=e.target.dataset.a,o=byId(sel);$('#cm').style.display='none';if(!a||!o)return;const S=o.s;
 if(a=='ren'){refresh();const i=document.querySelector('#props [data-k=lt]');if(i){if(typeof pgReveal==='function')pgReveal(i);i.focus();i.select()}return}
 ({vis:()=>S.sh=S.sh===0?1:0,lab:()=>S.ls=lab(o)?0:1,s1:()=>S.sz=2.2,s2:()=>S.sz=3,s3:()=>S.sz=3.8,s4:()=>S.sz=5.5,w1:()=>S.w=1,w2:()=>S.w=1.8,w3:()=>S.w=3,d1:()=>S.d='',d2:()=>S.d='7 5',d3:()=>S.d='1.5 5',tk0:()=>S.tk=0,tk1:()=>S.tk=1,tk2:()=>S.tk=2,tk3:()=>S.tk=3,ar1:()=>S.ar=1,ar2:()=>S.ar=2,ar3:()=>S.ar=3,c:()=>{S[isP(o)?'pf':'c']=e.target.dataset.c},sol:()=>{S.pf='base';S.pk=0;delete S.pc},hol:()=>{S.pf='paper';S.pk=1;delete S.pc},tr:()=>{S.tr=S.tr?0:1},trx:()=>{delete S.trp},an:()=>{anim.has(o.id)?anim.delete(o.id):anim.add(o.id);runAnim()},det:()=>{o.a=[o.v[0],o.v[1]];o.t='P'},del:()=>del(o.id)})[a]();commit()};
// Kéo chuột phải: khung chữ nhật dọn hình (xóa các điểm trong khung và mọi đối tượng phụ thuộc)
function clean(q){const r=cv.getBoundingClientRect(),v=G.view,x0=Math.min(q.x,q.mx)-r.left,x1=Math.max(q.x,q.mx)-r.left,y0=Math.min(q.y,q.my)-r.top,y1=Math.max(q.y,q.my)-r.top;
 const ids=objs.filter(o=>o.v&&isP(o)&&(p=>p[0]>=x0&&p[0]<=x1&&p[1]>=y0&&p[1]<=y1)([v.ox+o.v[0]*v.s,v.oy-o.v[1]*v.s])).map(o=>o.id);
 if(!ids.length){hint('Không có điểm nào trong khung.');return}ids.forEach(id=>{if(byId(id))del(id)});commit();toast('Đã dọn '+ids.length+' điểm cùng các đối tượng phụ thuộc. Ctrl+Z để hoàn tác.')}
// Bảng Đại số: định nghĩa và giá trị của từng đối tượng
function algOld(){const dc=G.dec,f=x=>x.toFixed(dc),nn=i=>{const x=byId(i);return x?x.n:'?'};
 $('#list').innerHTML=objs.map(o=>{const v=o.v;let val=v?'':'không xác định';
  if(v){if(isP(o))val=`(${f(v[0])}; ${f(v[1])})`;else if(o.t=='Seg')val='độ dài = '+f(len(v.d));else if(isL(o)){const n=nrm(v.d);val=`${f(n[0])}x ${n[1]<0?'−':'+'} ${f(Math.abs(n[1]))}y = ${f(dot(n,v.p))}`}
   else if(isC(o))val=`(x ${v.c[0]<0?'+':'−'} ${f(Math.abs(v.c[0]))})² + (y ${v.c[1]<0?'+':'−'} ${f(Math.abs(v.c[1]))})² = ${f(v.r*v.r)}; r = ${f(v.r)}`;
   else if(o.t=='Poly'){let s=0,p=0;v.forEach((q,i)=>{const w=v[(i+1)%v.length];s+=crs(q,w);p+=len(sub(w,q))});val=`S = ${f(Math.abs(s)/2)}; chu vi = ${f(p)}`}
   else if(o.t=='Ang')val=f(v.th*180/Math.PI)+'°';else if(o.t=='Len')val=f(v.d)}
  const df=o.t=='P'||o.t=='Expr'||o.t=='Slider'||o.t=='Txt'?'':(TN[o.t]||o.t)+'('+refs(o).map(nn).join(', ')+')';
  return `<div class="li${o.id==sel?' s':''}${v?'':' u'}" data-i="${o.id}" style="flex-wrap:wrap"><b>${esc(o.n)}</b><i>${esc(df)}</i><span data-e="${o.id}">${o.s.sh===0?'○':'●'}</span><div style="width:100%">${valOf(o,val)}</div></div>`}).join('')||'<i style="color:var(--mu)">Chưa có đối tượng.</i>'}
// Công cụ Quan hệ (như lệnh Relation của GeoGebra)
function relate(a,b){const g=(x,y)=>Math.abs(x-y)<1e-9*(1+Math.abs(x)+Math.abs(y)),F=x=>x.toFixed(Math.max(G.dec,4));
 if(!a||!b||!a.v||!b.v)return 'Đối tượng không xác định.';const N=a.n+' và '+b.n;
 if(isP(a)&&isP(b)){const d=len(sub(a.v,b.v));return `${a.n} ${g(d,0)?'TRÙNG':'không trùng'} ${b.n}; khoảng cách = ${F(d)}`}
 if(isP(b)&&!isP(a))[a,b]=[b,a];
 if(isP(a)){const d=isL(b)?Math.abs(crs(sub(a.v,b.v.p),b.v.d))/len(b.v.d):Math.abs(len(sub(a.v,b.v.c))-b.v.r);return `${a.n} ${g(d,0)?'THUỘC':'KHÔNG thuộc'} ${b.n} (độ lệch ${d.toExponential(2)})`}
 if(isL(a)&&isL(b)){const ln=len(a.v.d)*len(b.v.d),c=crs(a.v.d,b.v.d)/ln,d=dot(a.v.d,b.v.d)/ln;let s=g(c,0)?(g(Math.abs(crs(sub(b.v.p,a.v.p),a.v.d))/len(a.v.d),0)?'TRÙNG nhau':'SONG SONG'):g(d,0)?'VUÔNG GÓC':'cắt nhau, góc '+F(Math.acos(Math.min(1,Math.abs(d)))*180/Math.PI)+'°';
  if(a.t=='Seg'&&b.t=='Seg')s+=`; độ dài ${F(len(a.v.d))} và ${F(len(b.v.d))} → ${g(len(a.v.d),len(b.v.d))?'BẰNG nhau':'KHÁC nhau'}`;return `${N}: ${s}`}
 if(isL(b)&&isC(a))[a,b]=[b,a];
 if(isL(a)&&isC(b)){const d=Math.abs(crs(sub(b.v.c,a.v.p),a.v.d))/len(a.v.d);return `${N}: ${g(d,b.v.r)?'TIẾP XÚC':d<b.v.r?'CẮT nhau tại 2 điểm':'KHÔNG cắt'} (d=${F(d)}, r=${F(b.v.r)})`}
 const d=len(sub(a.v.c,b.v.c)),r1=a.v.r,r2=b.v.r;return `${N}: ${g(d,r1+r2)||g(d,Math.abs(r1-r2))?'TIẾP XÚC':d<r1+r2&&d>Math.abs(r1-r2)?'CẮT nhau':'KHÔNG cắt'}`}
// ===== Đặt nhãn số đo góc và nhãn độ dài: không đè lên điểm, nhãn điểm, nét vẽ, nhãn khác =====
// Dùng chung cho mã TikZ (tikz2), bản xem trước (draw('pv')) và canvas đang vẽ, để cả ba khớp nhau.
// Mọi tính toán theo "cm" với trục y hướng lên (như TikZ). Canvas coi 1 cm = 96/2.54 px.
const PTCM=1/28.45274,PXCM=96/2.54;
// Hình học dấu góc co giãn theo cỡ hình K: bán kính cung, khoảng cách giữa các cung, cạnh ô vuông (cm)
const angGeo=K=>({R:.55*K,sp:3.5*PTCM*K,rt:.28*K});
// Cung/ô vuông không dài hơn cạnh góc: co về tối đa 45% cạnh ngắn hơn (g và u cùng đơn vị, cm hoặc px).
function angFit(o,g,u){const O=o.v.o,right=Math.abs(o.v.th*180/Math.PI-90)<1e-9,n=+o.s.ar||1,
 m=Math.min(...[o.a[0],o.a[2]].map(i=>{const x=byId(i);return x&&Array.isArray(x.v)?len(sub(x.v,O))*u:1e9})),
 ext=Math.max(right?g.rt:g.R+(n-1)*g.sp,1e-9),k=Math.min(1,.45*m/ext);return{R:g.R*k,sp:g.sp*k,rt:g.rt*k,k}}
// Phông cỡ nhỏ (cmr5, cmr7) rộng hơn so với tỉ lệ tuyến tính: hệ số đo thật bằng pdflatex (xem tests/tikz-compile.test.mjs, mục hiệu chuẩn)
const lpSizeK=fpt=>fpt<=5.5?1.48:fpt<=7.5?1.19:fpt<=8.5?1.07:1;
// Ước lượng độ rộng chữ (đơn vị cm) trong chế độ toán, theo cỡ chữ fpt (pt)
function lpTextW(s,fpt){let w=0;for(const ch of String(s))w+=/[0-9]/.test(ch)?.5:(ch=='.'||ch==',')?.28:ch=='-'?.33:ch=='°'?.42:/[A-Z]/.test(ch)?.75:/[a-z]/.test(ch)?.55:.5;return w*fpt*PTCM*lpSizeK(fpt)}
const lpTextH=fpt=>fpt*.95*PTCM;
// Nhãn điểm: chữ cái nghiêng, chỉ số dưới (A_1) cộng thêm bề rộng
const LPW={M:1.1,W:1.05,I:.5,J:.65};
function lpPtW(o,fpt){if(o.s.lt)return lpTextW(o.s.lt,fpt);const m=/^([A-Za-z])(\d+)$/.exec(o.n),c=(m?m[1]:o.n[0]||'A').toUpperCase(),w=LPW[c]??.78;return(m?w+.4*m[2].length:w)*fpt*PTCM*lpSizeK(fpt)}
const lpR=(cx,cy,hw,hh)=>({x0:cx-hw,x1:cx+hw,y0:cy-hh,y1:cy+hh});
const lpRR=(a,b,m=0)=>a.x0<b.x1+m&&a.x1>b.x0-m&&a.y0<b.y1+m&&a.y1>b.y0-m;
const lpNear=(r,f)=>[Math.max(r.x0,Math.min(f[0],r.x1)),Math.max(r.y0,Math.min(f[1],r.y1))];
// Đoạn pq có cắt hình chữ nhật r không (Liang–Barsky)
function lpSegR(p,q,r){let t0=0,t1=1;const d=[q[0]-p[0],q[1]-p[1]];
 for(const[i,lo,hi]of[[0,r.x0,r.x1],[1,r.y0,r.y1]]){if(Math.abs(d[i])<1e-12){if(p[i]<lo||p[i]>hi)return false;continue}let u=(lo-p[i])/d[i],w=(hi-p[i])/d[i];if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return false}return true}
// Hai đoạn pq và ab cắt nhau thật sự (không tính chạm đầu mút)
function lpSegSeg(p,q,a,b){const d=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);return d(a,b,p)*d(a,b,q)<0&&d(p,q,a)*d(p,q,b)<0}
function lpDiscR(c,rad,r){const x=Math.max(r.x0,Math.min(c[0],r.x1)),y=Math.max(r.y0,Math.min(c[1],r.y1));return Math.hypot(x-c[0],y-c[1])<rad}
// Chi phí của một hộp r: đè điểm/nhãn khác = 1000, chạm nét = 60, ra ngoài khung = 25
function lpHit(c,r){let k=0;
 for(const s of c.discs)if(lpDiscR(s.c,s.r,r))k+=1000;
 for(const q of c.rects)if(lpRR(r,q))k+=1000;
 for(const q of c.placed)if(lpRR(r,q,.05))k+=1000;
 for(const[a,b]of c.lines)if(lpSegR(a,b,r))k+=60;
 if(r.x0<c.bx.x0||r.x1>c.bx.x1||r.y0<c.bx.y0||r.y1>c.bx.y1)k+=25;return k}
// Ngữ cảnh: thu chướng ngại một lần cho mỗi lần xuất/vẽ.
// p={u,K,fpt,pt,b} cho TikZ (u = cm trên 1 đơn vị toán, b = khung hình theo đơn vị toán);
// canvas thêm {g,step,sep,discR,ptRect} (xem lpCanvas).
function lpCtx(p){const u=p.u,S=q=>[q[0]*u,q[1]*u],h=lpTextH(p.fpt),sep=p.sep??1.5*PTCM,
  c={u,K:p.K,fpt:p.fpt,b:p.b,g:p.g||angGeo(p.K),step:p.step||1,bx:{x0:p.b.x0*u,x1:p.b.x1*u,y0:p.b.y0*u,y1:p.b.y1*u},discs:[],rects:[],lines:[],placed:[],lenPos:{},pl:[]},
  ok=objs.filter(o=>o.v&&o.s.sh!==0&&condOk(o)),g=c.g,
  discR=p.discR||(o=>((o.s.sz??3.8)*.34*(p.pt??1)*p.K+1)*PTCM),
  // hộp nhãn điểm (mặc định như node[above right, inner sep=1.5pt] của TikZ): q = vị trí điểm, w,hh = cỡ hộp gồm cả inner sep
  ptRect=p.ptRect||((o,q,w,hh)=>tlRect(o,q,w,hh,ptRect0(o,q,w,hh))),ptRect0=((o,q,w,hh)=>{if(o.s.lo){const m=[q[0]+o.s.lo[0]*u,q[1]+o.s.lo[1]*u];return lpR(m[0],m[1],w/2,hh/2)}
   const a=Math.round((((ldir(o)%360)+360)%360)/45)%8,cx=[1,1,0,-1,-1,-1,0,1][a],cy=[0,1,1,1,0,-1,-1,-1][a],x0=cx>0?q[0]:cx<0?q[0]-w:q[0]-w/2,y0=cy>0?q[1]:cy<0?q[1]-hh:q[1]-hh/2;return{x0,x1:x0+w,y0,y1:y0+hh}});
 const L=(a,b)=>c.lines.push([S(a),S(b)]),poly=(v,closed)=>{for(let i=0;i+1<v.length;i++)L(v[i],v[i+1]);if(closed&&v.length>2)L(v[v.length-1],v[0])},
  arc=(O,r,a0,sw)=>{const n=Math.max(8,Math.ceil(Math.abs(sw)/(Math.PI/36)));return Array.from({length:n+1},(_,i)=>[O[0]+r*Math.cos(a0+sw*i/n),O[1]+r*Math.sin(a0+sw*i/n)])};
 for(const o of ok){
  if(isP(o)){const q=S(o.v);c.discs.push({c:q,r:discR(o)});
   if(lab(o)){const w=lpPtW(o,p.fpt)+2*sep,hh=h+2*sep,rr=ptRect(o,q,w,hh);c.rects.push(rr);c.pl.push({i:c.discs.length-1,r:rr})}}
  else if(o.t=='Seg'||o.t=='Vec')L(o.v.p,add(o.v.p,o.v.d));
  else if(isL(o)){const k=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,p.b);if(k)L(add(o.v.p,mul(o.v.d,k[0])),add(o.v.p,mul(o.v.d,k[1])))}
  else if(isC(o))poly(arc(o.v.c,o.v.r,0,2*Math.PI),false);
  else if(o.t=='Poly')poly(o.v,true);
  else if(o.t=='PLine')poly(o.v,false);
  else if(isAr(o))poly(arc(o.v.c,o.v.r,o.v.a0,o.v.sw),false);
  else if(o.t=='Ang'){const{o:O,a1,th}=o.v,ga=angFit(o,g,u);if(Math.abs(th*180/Math.PI-90)<1e-9){const r=ga.rt/u,e1=[Math.cos(a1),Math.sin(a1)],e2=[Math.cos(a1+th),Math.sin(a1+th)],p1=add(O,mul(e1,r));poly([p1,add(p1,mul(e2,r)),add(O,mul(e2,r))],false)}
   else for(let j=0;j<(+o.s.ar||1);j++)poly(arc(O,(ga.R+j*ga.sp)/u,a1,th),false)}
  else if(o.t=='Area'||o.t=='Slope'){const m=S(o.v.p);c.rects.push(lpR(m[0],m[1],lpTextW('S=00.00',p.fpt)/2,h/2))}
  else if(isAnn(o)){const tt=annTxt(o),tw=lpTextW(tt.s,p.fpt),qq=pt=>pt*PTCM/u,hw=tw/2/u+1.5*PTCM/u,hh=h/2/u+1.5*PTCM/u,g=annGeom(o,qq,hw,hh);
    for(const pl of annPolys(o,qq,hw,hh))poly(pl,false);
    if(g&&tt.s&&(o.t=='Call'||o.t=='Brace'||lab(o))){const bs=o.t=='Call'?g.T:o.t=='Brace'?g.tip:g.mid,m=S(bs),dd=g.out||[0,0];c.rects.push(lpR(m[0]+dd[0]*(tw/2+sep),m[1]+dd[1]*(h/2+sep),tw/2+sep,h/2+sep))}}
   else if(o.t=='Txt'){const m=S([o.a[0],o.a[1]]),w=lpTextW(o.a[2],p.fpt);c.rects.push({x0:m[0],x1:m[0]+w,y0:m[1]-h/2,y1:m[1]+h/2})}
  if(o.v&&o.v.pts&&!isAr(o))o.v.pts.forEach(r=>poly(r,false))}
 // Nhãn độ dài: đặt sau khi đã có điểm, nhãn điểm và nét, để tránh chúng
 for(const o of ok.filter(o=>o.t=='Len')){const q=lpLenPlace(o,c);if(q)c.lenPos[o.id]=q}
 return c}
// Canvas: 1 cm = PXCM px, chữ cỡ fs px, cung góc 24 px, ô vuông 15 px; nhãn điểm cách điểm 15 px như lp() trong 13-labels.js
function lpCanvas(v,b,fs,ps){const fpt=fs*.75*1.15;return{u:v.s/PXCM,K:24/(.55*PXCM),fpt,b,g:{R:24/PXCM,sp:5/PXCM,rt:15/PXCM},step:2,sep:0,
 discR:o=>((o.s.sz??3.8)*ps+1)/PXCM,
 ptRect:(o,q,w,hh)=>lmShift(o,(()=>{const a=ldir(o)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),ax=q[0]+15*c/PXCM,ay=q[1]+15*s/PXCM,x0=c<-.35?ax-w:c>.35?ax:ax-w/2;return{x0,x1:x0+w,y0:ay-hh/2,y1:ay+hh/2}})(),fs/PXCM)}}
// Vị trí nhãn độ dài (đơn vị toán): cạnh đoạn nối hai điểm, không đè lên nét; thử hai phía và vài vị trí dọc theo đoạn
function lpLenPlace(o,c){const u=c.u,A=[o.v.a[0]*u,o.v.a[1]*u],B=[o.v.b[0]*u,o.v.b[1]*u],m=[(A[0]+B[0])/2,(A[1]+B[1])/2],Ln=Math.hypot(B[0]-A[0],B[1]-A[1]);if(Ln<1e-9)return null;
 const txt=o.s.lt?String(o.s.lt):o.v.d.toFixed(G.dec),t=[(B[0]-A[0])/Ln,(B[1]-A[1])/Ln],hw=lpTextW(txt,c.fpt)/2+1*PTCM,hh=lpTextH(c.fpt)/2+1*PTCM;let best=null;
 for(const side of[1,-1])for(const sh of[0,.15,-.15,.3,-.3])for(const ex of[0,.08,.16,.3]){const n=[-t[1]*side,t[0]*side],s=hw*Math.abs(n[0])+hh*Math.abs(n[1])+1.5*PTCM+ex*Math.max(.6,c.K),
   cx=m[0]+t[0]*sh*Ln+n[0]*s,cy=m[1]+t[1]*sh*Ln+n[1]*s,r=lpR(cx,cy,hw,hh),cost=(side<0?6:0)+Math.abs(sh)*10+ex*40+lpHit(c,r);
   if(!best||cost<best.cost)best={cost,cx,cy,r}}
 c.placed.push(best.r);return{x:best.cx/u,y:best.cy/u,cost:best.cost}}
// Tâm nhãn số đo góc (đơn vị toán). Kiểu GeoGebra: nhãn luôn gần cung, trên phân giác trong nêm góc, KHÔNG có đường dẫn thò ra ngoài.
// Thứ tự: (1) chỗ trống trong nêm (dọc phân giác, lệch nhẹ được); (2) nêm quá hẹp để chứa chữ thì đặt sát cung trên phân giác và để
// chữ đè lên cạnh như GeoGebra; (3) chỉ khi chỗ đó đè điểm/nhãn khác mới thử các hướng khác quanh đỉnh (vẫn sát cung, không đường dẫn).
function angLabelPos(o,ctx){const u=ctx.u,{o:O,a1,th}=o.v,dg=th*180/Math.PI,txt=o.s.lt?String(o.s.lt):dg.toFixed(G.dec)+'°',g=angFit(o,ctx.g,u),right=Math.abs(dg-90)<1e-9,
  hw=lpTextW(txt,ctx.fpt)/2+.8*PTCM,hh=lpTextH(ctx.fpt)/2+.8*PTCM,Rarc=right?g.rt*Math.SQRT2:g.R+((+o.s.ar||1)-1)*g.sp,Oc=[O[0]*u,O[1]*u],mid=a1+th/2,
  smin=Math.min(...[byId(o.a[0]),byId(o.a[2])].map(x=>x&&x.v?len(sub(x.v,O))*u:1e9));
 const step=.05*Math.max(.6,ctx.K)*ctx.step,scan=(offs,reach,cap)=>{let best=null;
  for(const[dl,pen]of offs){const ph=mid+dl,e=[Math.cos(ph),Math.sin(ph)],d0=Rarc+2.2*PTCM+hw*Math.abs(e[0])+hh*Math.abs(e[1]),dmax=Math.max(d0,Math.min(d0+reach*ctx.K,cap*smin));
   for(let d=d0;d<=dmax+1e-9;d+=step){const cx=Oc[0]+e[0]*d,cy=Oc[1]+e[1]*d,r=lpR(cx,cy,hw,hh),cost=pen+(d-d0)*30+lpHit(ctx,r);
    if(!best||cost<best.cost)best={cost,cx,cy,r}}}
  return best};
 let best=scan([0,.2,-.2,.35,-.35].map(q=>[q*th,Math.abs(q)*18]),.9,.8);
 if(best.cost>=45){const b0=scan([[0,0]],0,0);if(b0.cost<1000)best=b0}
 if(best.cost>=1000){const offs=[[0,0]];for(let i=1;i<=9;i++)offs.push([i*Math.PI/9,i*5],[-i*Math.PI/9,i*5]);const b3=scan(offs,1.4,.95);if(b3.cost<best.cost)best=b3}
 ctx.placed.push(best.r);
 return{x:best.cx/u,y:best.cy/u,cost:best.cost,leader:null}}
// Xuất TikZ kiểu tọa độ: \coordinate cho mỗi điểm, đường nét mảnh, nhãn nhỏ gắn vào điểm
function tikz2(op){op=Object.assign({},TZ,op||{});const BS=String.fromCharCode(92),NL=String.fromCharCode(10),bw=cbox(op),u=tzUnit(op,bw),K=tzK(op,bw,u),b={x0:bw.cx0??bw.x0,x1:bw.cx1??bw.x1,y0:bw.cy0??bw.y0,y1:bw.cy1??bw.y1},/* bw: cửa sổ đầy đủ (có đoạn nhô của trục); b: khung nội dung, nét và điểm bị cắt theo b */PR=Math.pow(10,op.prec),F=n=>String(Math.round(n*PR)/PR),P=p=>`(${F(p[0])},${F(p[1])})`,cs={};
 const hx=c=>c.slice(1).toUpperCase(),RC={ink:'gsInk',mu:'gsMu',pen:'gsPen'},C=o=>{if(o.s.c){const h=hx(o.s.c);cs['gs'+h]=h;return'gs'+h}return RC[ROLES[roleOf(o)].col]},CF=o=>{const c=o.s.fc||o.s.c;if(c){const h=hx(c);cs['gs'+h]=h;return'gs'+h}return C(o)},inW=p=>p[0]>=b.x0-1e-7&&p[0]<=b.x1+1e-7&&p[1]>=b.y0-1e-7&&p[1]<=b.y1+1e-7,// điểm nằm ngoài cửa sổ thì không vẽ (nét thì đã bị cắt theo khung)
  PC=(o,t)=>t=='base'?C(o):(t=='paper'||t.toLowerCase()=='#ffffff')?'white':(h=>{cs['gs'+h]=h;return'gs'+h})(hx(t)),ok=objs.filter(o=>o.v&&o.s.sh!==0&&condOk(o));
 const nP=i=>{const x=byId(i);return x&&isP(x)&&x.v&&x.s.sh!==0?`(${x.n})`:null},st=o=>{let x='gs-'+roleOf(o);if(o.s.c)x+=', color='+C(o);if(o.s.w!==undefined)x+=', line width='+F(o.s.w*.25*op.lw*K)+'pt';if(o.s.d!==undefined)x+=o.s.d?', dash pattern=on 2.5pt off 2pt':', solid';return x},ptU=p=>p/(u*28.45274);
 const te=s=>[...s].map(c=>'{}$&#_%'.includes(c)?BS+c:(c==BS||c=='~'||c=='^')?'':c).join(''),lbt=o=>o.s.lt?te(o.s.lt):'$'+o.n.replace(/^([A-Za-z])([0-9]+)$/,'$1_{$2}')+'$';
 const nsh=o=>'',R2=x=>String(Math.round(x*100)/100),UPT=u*28.45274,TL=(o,anc)=>`([shift={(${R2(o.s.tl[0])}pt,${R2(o.s.tl[1])}pt)}]${anc})`,ancP=(id,fb)=>{const x=byId(id);return x&&isP(x)&&x.v&&x.s.sh!==0?x.n:fb},mkp=(o,k,a,s)=>{B.push(s);LM.push({s,p:{id:o.id,k,a:[a[0]*UPT,a[1]*UPT]}})};
 const pl=o=>['right','above right','above','above left','left','below left','below','below right'][Math.round((((ldir(o)%360)+360)%360)/45)%8];
 let _lc=null;const lc=()=>_lc||(_lc=lpCtx({u,K,fpt:TZ_NAMED[tzFont(op,K)],pt:op.pt,b})),co=[],A=[],B=[],LM=[],RG=[];for(const o of ok.filter(isP))co.push(`  ${BS}coordinate (${o.n}) at ${P(o.v)};`);
  const annT=o=>{const tt=annTxt(o,te),fp=lc().fpt,sep=ptU(1.5),tw=lpTextW(tt.s,fp)/u/2+sep,th=lpTextH(fp)/u/2+sep,tl=o.s.tl,T0=o.t=='Call'?callT(o):null,g=annGeom(o,ptU,tw,th,T0&&tl?add(T0,[tl[0]/UPT,tl[1]/UPT]):T0);if(!g)return;
   const nodeAt=(base,dir,tex)=>{const b0=F(base[0])+','+F(base[1]);mkp(o,'l',base,tl?`${BS}node[font=${BS}small, inner sep=0pt, text=${C(o)}] at ${TL(o,b0)} {${tex}};`:`${BS}node[${dir?ANN_ANCH[annDir8(dir)]+', ':''}font=${BS}small, inner sep=1.5pt, text=${C(o)}] at (${b0}) {${tex}};`)};
   if(o.t=='Dim'){A.push(`${BS}draw[${st(o)}, <->] ${P(g.A1)} -- ${P(g.B1)};`);for(const e of g.ex)A.push(`${BS}draw[${st(o)}] ${P(e[0])} -- ${P(e[1])};`);if(lab(o)&&tt.s)nodeAt(g.mid,g.out,tt.tex)}
   else if(o.t=='Brace'){A.push(`${BS}draw[${st(o)}] ${g.path.map(it=>it[0]=='M'?P(it[1]):it[0]=='L'?' -- '+P(it[1]):' .. controls '+P(it[1])+' and '+P(it[2])+' .. '+P(it[3])).join('')};`);if(tt.s)nodeAt(g.tip,g.out,tt.tex)}
   else{if(g.lead)A.push(`${BS}draw[${st(o)}, ->] ${P(g.lead.a)} -- ${P(g.lead.b)};`);if(tt.s)nodeAt(T0,null,tt.tex)}};
 for(const o of ok.filter(o=>o.t=='Ineq'||o.t=='Sys')){const fo=o.s.fo??(o.t=='Ineq'?.12:.24),P0=fo>0&&regionPoly(b,o.t=='Ineq'?[o.v]:o.v.half);if(P0)A.push(`${BS}fill[fill=${CF(o)}, fill opacity=${fo}] ${P0.map(p=>P(p)).join(' -- ')} -- cycle;`)}// miền nghiệm cắt theo khung hình
 for(const o of ok.filter(isReg))for(const r of o.v.rings)A.push(`${BS}fill[fill=${CF(o)}, fill opacity=${o.s.fo??.2}] ${r.map(p=>P(p)).join(' -- ')} -- cycle;`);// miền tô vẽ trước để nằm dưới đồ thị
 for(const o of ok.filter(o=>o.t=='RegOp'))rgTk(o,{P,F,BS,fill:CF(o),fo:o.s.fo??.25,pad:2/PR}).forEach(l=>A.push(l));// miền tô theo phép toán: một lệnh fill (hợp, hiệu đối xứng) hoặc scope có clip (giao, hiệu)
 for(const o of ok){
  if(o.t=='Seg'||o.t=='Vec'){A.push(`${BS}draw[${st(o)}${o.t=='Vec'?', ->':''}] ${nP(o.a[0])||P(o.v.p)} -- ${nP(o.a[1])||P(add(o.v.p,o.v.d))};`);const tk=+o.s.tk||0,pm=+o.s.pm||0,d=unit(o.v.d);if(pm&&d&&o.t=='Seg'){for(const cc of annChev(add(o.v.p,mul(o.v.d,tk?.62:.5)),(o.v.d[0]<-1e-9||(Math.abs(o.v.d[0])<=1e-9&&o.v.d[1]<0))?mul(d,-1):d,pm,ptU))A.push(`${BS}draw[color=${C(o)}, line width=0.4pt] ${P(cc[0])} -- ${P(cc[1])} -- ${P(cc[2])};`)}if(tk&&d){const n=[-d[1],d[0]],m=add(o.v.p,mul(o.v.d,pm?.4:.5)),hl=ptU(3),gp=ptU(2.6);for(let k=0;k<tk;k++){const c=add(m,mul(d,(k-(tk-1)/2)*gp));A.push(`${BS}draw[color=${C(o)}, line width=0.4pt] ${P(sub(c,mul(n,hl)))} -- ${P(add(c,mul(n,hl)))};`)}}}
  else if(isL(o)){const c=edgeParam(o,clip(o.v.p,o.v.d,o.v.lo,o.v.hi,b),b);if(c)A.push(`${BS}draw[${st(o)}] ${P(add(o.v.p,mul(o.v.d,c[0])))} -- ${P(add(o.v.p,mul(o.v.d,c[1])))};`)}
  else if(isC(o)){const ce=(o.t=='Circ'||o.t=='CircR')&&nP(o.a[0])||P(o.v.c);A.push(`${BS}draw[${st(o)}${o.s.fo>0?`, fill=${CF(o)}, fill opacity=${o.s.fo}`:''}] ${ce} circle (${F(o.v.r)});`)}
  else if(o.t=='Poly')A.push(`${BS}draw[${st(o)}, fill=${CF(o)}, fill opacity=${o.s.fo??.1}] ${o.a.map((i,k)=>nP(i)||P(o.v[k])).join(' -- ')} -- cycle;`);
  else if(o.t=='Ang'){const{o:O,a1,th}=o.v,g=angFit(o,angGeo(K),u),R=g.R/u,dg=th*180/Math.PI,s1=`${BS}draw[color=${C(o)}, line width=0.4pt]`;
   if(Math.abs(dg-90)<1e-9){const r=g.rt/u,e1=[Math.cos(a1),Math.sin(a1)],e2=[Math.cos(a1+th),Math.sin(a1+th)];B.push(`${s1} ${P(add(O,mul(e1,r)))} -- ${P(add(add(O,mul(e1,r)),mul(e2,r)))} -- ${P(add(O,mul(e2,r)))};`)}
   else{for(let j=1;j<(+o.s.ar||1);j++){const R2=R+j*g.sp/u;B.push(`${s1} ${P(add(O,[R2*Math.cos(a1),R2*Math.sin(a1)]))} arc[start angle=${F(a1*180/Math.PI)}, end angle=${F(a1*180/Math.PI+dg)}, radius=${F(R2)}];`)}B.push(`${s1} ${P(add(O,[R*Math.cos(a1),R*Math.sin(a1)]))} arc[start angle=${F(a1*180/Math.PI)}, end angle=${F(a1*180/Math.PI+dg)}, radius=${F(R)}];`)}if(lab(o)){const q=angLabelPos(o,lc());if(q.leader)B.push(`${BS}draw[color=${C(o)}, line width=0.3pt] ${P(q.leader.a)} -- ${P(q.leader.b)};`);mkp(o,'a',O,`${BS}node[font=${BS}small, inner sep=0pt, text=${C(o)}] at ${o.s.tl?TL(o,ancP(o.a[1],F(O[0])+','+F(O[1]))):P([q.x,q.y])} {${o.s.lt?te(o.s.lt):'$'+dg.toFixed(G.dec)+'^{'+BS+'circ}$'}};`)}}
  else if(o.t=='Len'){const q=lc().lenPos[o.id];if(q){const mid=mul(add(o.v.a,o.v.b),.5);mkp(o,'l',mid,`${BS}node[font=${BS}small, inner sep=0pt, text=${C(o)}] at ${o.s.tl?TL(o,F(mid[0])+','+F(mid[1])):P([q.x,q.y])} {${o.s.lt?te(o.s.lt):'$'+o.v.d.toFixed(G.dec)+'$'}};`)}}
  else if(isAnn(o))annT(o);
   else if(o.t=='FCalc'){if(o.v&&o.v.polys){const pa=o.v.polys.map(q=>(q.length>30?rdp(q,u,u,.003):q).map(P).join(' -- ')+' -- cycle').join(' ');RG.push(`${BS}fill[color=${C(o)}, fill opacity=${o.s.fo??.25}] ${pa};`)}}
  else if(o.t=='Curve')curveTikz(o,b,u,A,P,st,BS,NL);
  else if(o.t=='Fn'){const lp=fnTikz(o,b,u,A,P,st,BS,NL,op.ftol);if(lab(o)&&lp)B.push(`${BS}node[above, inner sep=2pt, font=${BS}small, text=${C(o)}] at ${P(lp)} {${o.s.lt?te(o.s.lt):'$'+o.n+'$'}};`)}
  else if(o.t=='IneqG'||o.t=='Impl')ineqTikz(o,b,u,op,RG,A,P,F,st,C,BS,NL);
  else if(o.t=='PLine')A.push(`${BS}draw[${st(o)}] ${o.a.map((i,k)=>nP(i)||P(o.v[k])).join(' -- ')};`);
  else if(isAr(o)){const c=o.v.c,a0=o.v.a0*180/Math.PI,s0=[c[0]+o.v.r*Math.cos(o.v.a0),c[1]+o.v.r*Math.sin(o.v.a0)],sec=o.t[0]=='S'&&o.t!='Semi';A.push(`${BS}draw[${st(o)}${sec?`, fill=${CF(o)}, fill opacity=${o.s.fo??.12}`:''}] ${sec?P(c)+' -- ':''}${P(s0)} arc[start angle=${F(a0)}, end angle=${F(a0+o.v.sw*180/Math.PI)}, radius=${F(o.v.r)}]${sec?' -- cycle':''};`)}
  else if(o.t=='Fam'&&o.v.fam){const k=o.v.kind,ms=o.v.fam,sy=st(o);
   if(k=='L'){const R=[];for(const q of ms){const c=clip(q.p,q.d,q.lo,q.hi,b);if(c){const a=add(q.p,mul(q.d,c[0])),e=add(q.p,mul(q.d,c[1]));R.push(F(a[0])+'/'+F(a[1])+'/'+F(e[0])+'/'+F(e[1]))}}
    if(R.length)tkFor(A,['fa','fb','fc','fd'],R,`${BS}draw[${sy}] (${BS}fa,${BS}fb) -- (${BS}fc,${BS}fd);`,`họ ${R.length} đường (${o.n})`,4)}
   else if(k=='C')tkFor(A,['fa','fb','fc'],ms.map(q=>F(q.c[0])+'/'+F(q.c[1])+'/'+F(q.r)),`${BS}draw[${sy}] (${BS}fa,${BS}fb) circle (${BS}fc);`,`họ ${ms.length} đường tròn (${o.n})`,5);
   else ms.forEach(g=>A.push(`${BS}draw[${sy}] ${g.map(P).join(' -- ')} -- cycle;`))}
  else if(o.t=='Env'&&o.v.pts){const wx=.25*(b.x1-b.x0),wy=.25*(b.y1-b.y0);// đường bao: cắt bỏ phần chạy ra xa khung hình (khung hình sẽ cắt phần còn lại)
   for(const r of o.v.pts){let cur=[];const fl=()=>{if(cur.length>1)A.push(`${BS}draw[${st(o)}] plot[smooth] coordinates {${cur.map(P).join(' ')}};`);cur=[]};for(const p of r){if(p[0]>=b.x0-wx&&p[0]<=b.x1+wx&&p[1]>=b.y0-wy&&p[1]<=b.y1+wy)cur.push(p);else fl()}fl()}}
  else if(o.v&&o.v.pts)o.v.pts.forEach(r=>A.push(`${BS}draw[${st(o)}] plot[smooth] coordinates {${r.map(P).join(' ')}};`));
  else if(o.t=='Area'||o.t=='Slope')B.push(`${BS}node[font=${BS}small, text=${C(o)}] at ${P(o.v.p)} {$${o.t=='Area'?'S=':'k='}${o.v.val.toFixed(G.dec)}$};`);
  else if(o.t=='Txt')B.push(`${BS}node[anchor=west, font=${BS}small, text=${C(o)}] at ${P([o.a[0],o.a[1]])} {${te(String(o.a[2]))}};`);
  else if(isP(o)&&!(o.v&&(o.v[0]<b.x0-1e-9||o.v[0]>b.x1+1e-9||o.v[1]<b.y0-1e-9||o.v[1]>b.y1+1e-9))&&inW(o.v)){pjTikz(o,B,P,F,BS,b);const lo=o.s.lo,tl=o.s.tl,att=lab(o)&&!lo&&!tl,ps=ptStyle(o),fc=PC(o,ps.fill),bn=PC(o,ps.bc),ln=PC(o,ps.lc),
   cmd=!ps.border?`filldraw[color=${fc}, fill=${fc}]`:(ps.fill=='paper'&&ps.bc=='base')?`draw[color=${bn}, fill=white]`:`filldraw[draw=${bn}, fill=${fc}]`,// mặc định giữ đúng mã cũ; chỉ khác khi thầy đổi màu chấm / viền / nhãn
   sP=`${BS}${cmd} (${o.n})${ptTikz(o,F((o.s.sz??3.8)*.34*op.pt*K))}${att?` node[${pl(o)}, font=${BS}small, inner sep=1.5pt, text=${ln}] {${lbt(o)}}`:''};`;
  if(att)mkp(o,'p',o.v,sP);else B.push(sP);
  if(lab(o)&&tl)mkp(o,'p',o.v,`${BS}node[font=${BS}small, inner sep=0pt, text=${ln}] at ${TL(o,o.n)} {${lbt(o)}};`);
  else if(lab(o)&&lo)B.push(`${BS}node[font=${BS}small, inner sep=0pt, text=${ln}] at ${P([o.v[0]+lo[0],o.v[1]+lo[1]])} {${lbt(o)}};`)}}
  for(const o of ok.filter(o=>isP(o)&&o.s.trp&&o.s.trp.length>1)){const R=o.s.trp.filter(inW).map(p=>F(p[0])+'/'+F(p[1]));if(R.length)tkFor(A,['fa','fb'],R,`${BS}fill[fill=${C(o)}, fill opacity=0.55] (${BS}fa,${BS}fb) circle (${F(1.6*.34*op.pt*K)}pt);`,`vết của ${o.n}`,8)}
 const sb=tzStyleBlock(op,K,F);const _w=wrapTikz([`% Geometry Studio — cần ${BS}usepackage{tikz}${op.tfont=='times'?` và ${BS}usepackage{mathptmx} (nhãn dùng chữ Times)`:''}`,`% Giao diện: ${themeOf(op).n}. Đổi màu: sửa các dòng ${BS}definecolor. Đổi nét: sửa các kiểu gs-… ở đầu hình.`,`${BS}begin{tikzpicture}[x=${F(u)}cm, y=${F(u)}cm, line cap=round, line join=round,`,...sb.styles.map((s,i)=>`  ${s}${i<sb.styles.length-1?',':']'}`),...sb.colors.map(([k,h])=>`  ${BS}definecolor{${k}}{HTML}{${h}}`),...Object.entries(cs).map(([k,h])=>`  ${BS}definecolor{${k}}{HTML}{${h}}`),...co,...((G.sol&&ok.some(isHalfLin)&&(()=>{const sp=solPoly(b);if(sp.length>2)RG.unshift(`${BS}${G.sole?'filldraw':'fill'}[color=${solTikz()}, fill opacity=${G.solo??.16}${G.sole?', draw=gsInk, line width=0.45pt':''}] ${sp.map(P).join(' -- ')} -- cycle;`);return 0})()),RG.map(l=>'  '+l)),...(op.axes?(op.numBg=RG.length>0,tikzAxes(bw,op,F,ptU).map(l=>'  '+l)):[]),`  ${BS}begin{scope}`,`    ${BS}clip ${P([b.x0,b.y0])} rectangle ${P([b.x1,b.y1])};`,...A.map(l=>'    '+l),`  ${BS}end{scope}`,...B.map(l=>'  '+l),`${BS}end{tikzpicture}`].join(NL)+NL,Object.assign(op,{fontName:tzFont(op,K)}));window.__TZ_LM=tzLmMap(_w,LM,op.fontName||op.font);return _w}
function tzLmMap(code,LM,fn){const BS=String.fromCharCode(92),lines=code.split('\n'),out={},used={};for(const it of LM){const t=it.s.split(BS+'small').join(BS+fn);let k=-1;for(let i=0;i<lines.length;i++){if(!used[i]&&lines[i].endsWith(t)){k=i;break}}if(k>=0){used[k]=1;out[k+1]=it.p}}return out}
// Hộp nhãn điểm trong hệ TikZ khi đã có vị trí riêng s.tl (pt, so với điểm): đúng chỗ đó, không còn hướng above/below
function tlRect(o,q,w,hh,r){const t=o.s.tl;if(!t)return r;return lpR(q[0]+t[0]*PTCM,q[1]+t[1]*PTCM,Math.max(w/2-1.5*PTCM,.1*PTCM),Math.max(hh/2-1.5*PTCM,.1*PTCM))}
// ===== Vai trò của nét và giao diện hình =====
// Mỗi đối tượng có một VAI TRÒ (đề bài / dựng thêm / kết quả / nhấn mạnh) quyết định màu, độ dày, nét đứt mặc định,
// giống cách thầy cô vẽ trên bảng. Giao diện (THEMES) cho biết mỗi vai trò dùng màu nào khi xuất.
// Màu/độ dày/nét riêng của từng đối tượng (o.s.c, o.s.w, o.s.d) vẫn được ưu tiên hơn vai trò.
const ROLES={
 de:{n:'Đề bài',w:1,dash:null,col:'ink'},
 them:{n:'Dựng thêm',w:.7,dash:'6 4',col:'mu'},
 kq:{n:'Kết quả',w:1.4,dash:null,col:'pen'},
 nhan:{n:'Nhấn mạnh',w:1.9,dash:null,col:'ink'}
};
// Các nét dựng phụ mặc định là "dựng thêm" (mảnh, đứt); mọi thứ khác mặc định "đề bài".
const ROLE_DEFAULT={Perp:'them',Par:'them',PBis:'them',ABis:'them',Fam:'them',Env:'kq'};
const THEMES={
 mau:{n:'Mực xanh, bút đỏ',d:'Đề bài nét xanh đậm, kết quả nét đỏ, đường dựng thêm xám đứt.',ink:'16275E',mu:'6F7C99',pen:'C8281E',gr:'C9D2E3',sw:['16275E','C8281E','6F7C99']},
 den:{n:'Đen trắng (in)',d:'Chỉ đen và xám. Phân biệt bằng độ đậm và nét đứt, hợp phiếu in đen trắng.',ink:'000000',mu:'5E5E5E',pen:'000000',gr:'BEBEBE',sw:['000000','000000','8A8A8A']},
 sgk:{n:'Sách giáo khoa',d:'Nét đen, nhấn mạnh bằng xanh dương.',ink:'000000',mu:'4D4D4D',pen:'0B5CAD',gr:'C4C4C4',sw:['000000','0B5CAD','4D4D4D']}
};
const roleOf=o=>o.s.role&&ROLES[o.s.role]?o.s.role:(ROLE_DEFAULT[o.t]||'de');
// ===== Kiểu điểm: màu chấm, viền, màu viền, màu nhãn là bốn thuộc tính riêng =====
// s.pf = màu chấm · s.pk = viền (1 có, 0 không) · s.pc = màu viền · s.lc = màu nhãn · mọi điểm mặc định có viền, lõi trắng, lõi đổi màu được (s.pf).
// G.pst chỉ còn để mở tệp cũ ('solid': điểm tự do đặc; 'hollow': mọi điểm rỗng), giao diện không còn lựa chọn này.
// Chưa đặt gì: mọi điểm có viền, lõi trắng. Điểm đã đặt riêng (s.pf, s.pk, s.pc) giữ nguyên; màu chung s.c (cũ) vẫn có tác dụng.
// Chấm màu rất nhạt (như trắng) tự có viền, để không biến mất trên nền trắng; muốn bỏ viền thì tắt rõ ràng (pk = 0).
// ptStyle trả về {fill, bc, lc}: 'base' (màu chung của đối tượng) | 'paper' (nền trắng) | '#rrggbb', và border: true/false.
const hexLum=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return 0;const c=[0,2,4].map(i=>parseInt(m[1].substr(i,2),16)/255).map(x=>x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
function ptStyle(o){const s=o.s,free=o.t=='P'||o.t=='On'||o.t=='IVert',old=free&&s.c!=null&&!s.pf&&G.pst!='hollow',hollow=!old&&(G.pst!='solid'||!free),fill=s.pf||(hollow?'paper':'base');
 return{fill,border:s.pk!==undefined?!!s.pk:(hollow||fill=='paper'||hexLum(fill)>.8),bc:s.pc||'base',lc:s.lc||'base'}}
const themeOf=op=>THEMES[(op||TZ).theme]||THEMES.mau;
// Màu theo vai trò: hex theo giao diện xuất (hex=true) hoặc biến CSS của giao diện đang dùng
const roleColor=(o,hex)=>{const c=ROLES[roleOf(o)].col;return hex?'#'+themeOf()[c]:'var(--'+c+')'};
// Khối kiểu TikZ cho cả hình: sửa đúng chỗ này để đổi màu/nét cả loạt
function tzStyleBlock(op,K,F){const th=themeOf(op),w=r=>F(1.8*ROLES[r].w*.25*op.lw*K)+'pt',BS=String.fromCharCode(92);
 const dash=r=>ROLES[r].dash?', dash pattern=on 2.5pt off 2pt':'',colr={ink:'gsInk',mu:'gsMu',pen:'gsPen'};
 const ax=op.axes?[`gs-axis/.style={color=gsInk, line width=${F(.38*op.lw*K)}pt}`,`gs-grid/.style={color=gsGrid, line width=${F(.18*op.lw*K)}pt}`,`gs-gridpt/.style={color=gsGrid}`]:[];
 const extra=[`gs-khuat/.style={dash pattern=on 2.5pt off 2pt}`,...Object.keys(ROLES).map(r=>`gs-f-${r}/.style={fill=${colr[ROLES[r].col]}, fill opacity=.12, draw=none}`)];
 return{colors:[['gsInk',th.ink],['gsMu',th.mu],['gsPen',th.pen],...(op.axes&&op.grid!='none'?[['gsGrid',th.gr]]:[])],
  styles:[...Object.keys(ROLES).map(r=>`gs-${r}/.style={color=${colr[ROLES[r].col]}, line width=${w(r)}${dash(r)}}`),...extra,...ax]}}
// ===== Chú giải "i": một nơi khai báo (HELP), một popover dùng chung =====
// Dùng: I('tz.theme') trả về nút "i" để chèn vào HTML; hoặc <button class="i-btn" data-help="khoá">i</button>.
// Bàn phím: Tab tới nút, Enter/Space mở, Esc đóng. Chuột: rê (trễ 300ms) hoặc bấm để ghim.
const HELP={
 'sec.props':{t:'Đối tượng',b:['Bấm vào một điểm, đoạn, đường tròn… trên trang để chỉnh nhãn, màu, độ dày, nét đứt, tô màu và vai trò của nó.','Chưa chọn gì thì mục này để trống.']},
 'sec.page':{t:'Trang vẽ',b:['Cài đặt cho cả trang giấy, không phải cho một đối tượng: lưới ô li, trục tọa độ, bắt vào lưới và số chữ số thập phân hiển thị.']},
 'sec.export':{t:'Xuất và lưu',b:['<b>Xuất TikZ</b> mở phòng xuất: chọn giao diện, cỡ hình rồi sao chép mã dán vào phiếu LaTeX.','<b>SVG</b> là ảnh vector để chèn vào Word hoặc slide. <b>Lệnh GeoGebra</b> để dựng lại hình trong GeoGebra.','<b>Lưu JSON / Mở JSON</b> lưu hình ra file để làm tiếp lần sau (mở lại đúng như cũ, vẫn kéo được).','<b>Xuất tkz-euclide</b> viết hình thành lệnh của gói tkz-euclide: điểm tự do khai báo bằng toạ độ, các điểm khác dựng từ chúng; mục nào không có lệnh tương ứng được liệt kê ngay trong hộp. <b>Nhập .ggb</b> đọc tệp GeoGebra, dựng lại hình và liệt kê mục phải bỏ qua.']},
 'p.label':{t:'Nhãn',b:['Chữ hiện cạnh đối tượng, ví dụ <i>A</i>, <i>d</i>, <i>α</i>.','Để trống để dùng tên tự động. Gõ <code>A_1</code> được chỉ số dưới.']},
 'p.showlabel':{t:'Hiện nhãn',b:['Bật hoặc tắt chữ cạnh đối tượng.','Số đo góc vuông mặc định không hiện (chỉ có ô vuông nhỏ), bật ở đây nếu muốn ghi 90°.']},
 'p.role':{t:'Vai trò của nét',b:['Vai trò quyết định màu và kiểu nét mặc định, giống cách thầy cô vẽ trên bảng:','<b>Đề bài</b>: hình gốc, giả thiết (nét xanh đậm vừa).','<b>Dựng thêm</b>: đường phụ kẻ thêm (nét mảnh, đứt, xám).','<b>Kết quả</b>: đáp số, điều cần tìm (nét đỏ, đậm).','<b>Nhấn mạnh</b>: nét xanh rất đậm.'],tip:'Khi xuất TikZ, vai trò thành tên kiểu (ví dụ gs-kq) nên đổi màu cả loạt chỉ bằng sửa một dòng.'},
 'tz.quad':{t:'Góc phần tư',b:['Chọn phần mặt phẳng toạ độ cần vẽ: cả bốn góc, từng góc I, II, III, IV, hoặc nửa trên (I và II), nửa dưới (III và IV), nửa phải (I và IV), nửa trái (II và III).','Mũi tên luôn ở đầu dương của mỗi trục; nét và điểm nằm ngoài phần được chọn tự bị cắt bỏ.']},
 'tz.nums':{t:'Đánh số trục',b:['Ghi số ở các vạch chia trên hai trục. Tắt đi thì trục chỉ mang tính tượng trưng.']},
 'tz.gs':{t:'Bước ô li',b:['Khoảng cách giữa hai đường lưới. Để 0 thì tự chọn: ô vuông đơn vị khi bước vạch chia là 2 hoặc 5.']},
 'p.pfill':{t:'Màu chấm',b:['Chỉ đổi màu của chấm tròn, không đổi nhãn.','Chọn trắng thì chấm tự có viền để vẫn thấy rõ; muốn bỏ viền thì tắt ô Có ở dòng Viền.']},
 'p.pborder':{t:'Viền chấm',b:['Bật để chấm có viền, kiểu chấm trắng bọc đen. Giao điểm, trung điểm… vốn có viền; điểm tự do vốn không.','Màu viền mặc định theo vai trò; chọn màu khác ở ô bên cạnh.']},
 'p.plabel':{t:'Màu nhãn',b:['Màu chữ tên điểm, độc lập với màu chấm.']},
 'p.color':{t:'Màu riêng',b:['Chọn màu riêng cho đối tượng này, ghi đè màu theo vai trò.','Muốn quay lại màu theo vai trò: bấm "Theo vai trò".']},
 'p.width':{t:'Độ dày',b:['Độ dày nét. Số lớn hơn là nét đậm hơn.','Khi xuất TikZ, độ dày này còn nhân với hệ số của cả hình (xem "Độ dày nét" trong phòng xuất).']},
 'p.dash':{t:'Kiểu nét',b:['Nét liền, nét đứt hoặc nét chấm.','Trong hình không gian, nét đứt dùng cho cạnh bị che khuất.']},
 'p.psize':{t:'Cỡ điểm',b:['Kích thước dấu chấm của điểm. Khi xuất TikZ, điểm luôn nhỏ hơn chữ cùng hình để không che nhãn.']},
 'p.pdep':{t:'Màu điểm theo loại',b:['Trên màn hình, điểm tự do (kéo được) có viền tím và điểm phụ thuộc (giao điểm, trung điểm, …) có viền xám, như GeoGebra.','Chỉ là màu hiển thị: ảnh xuất ra, xem trước TikZ và mã TikZ vẫn theo màu và kiểu điểm bạn đã chọn.']},
 'p.pdrop':{t:'Đường gióng',b:['Vẽ nét đứt từ điểm xuống trục Ox và/hoặc sang trục Oy. Bật “Ghi trên trục” để ghi giá trị của điểm lên trục; có thể gõ nhãn riêng như x₀, y₀, 3.']},
 'p.pshape':{t:'Hình dạng điểm',b:['Chọn dấu của điểm: tròn, vuông, thoi, dấu × hoặc dấu +. Dấu × và + chỉ có nét, không có phần tô.']},
 'p.fill':{t:'Tô màu',b:['Tô kín miền bên trong đa giác, đường tròn, hình quạt.','Màu tô nhạt giúp nét viền vẫn rõ khi in.']},
 'p.fcolor':{t:'Màu tô',b:['Màu dùng để tô. Mặc định lấy theo vai trò, nhạt đi để không che nét.']},
 'p.tick':{t:'Vạch bằng nhau',b:['Thêm 1, 2 hoặc 3 vạch nhỏ lên đoạn thẳng để đánh dấu các đoạn bằng nhau trong hình.']},
 'p.angstyle':{t:'Kiểu góc',b:['Cung tròn thường cho góc nhọn/tù. Góc vuông tự dùng ô vuông nhỏ.','Có thể đánh dấu thêm bằng nhiều cung (xem "Số cung") để chỉ các góc bằng nhau.']},
 'p.arcs':{t:'Số cung',b:['Vẽ 1, 2 hoặc 3 cung đồng tâm. Hai góc có cùng số cung là hai góc bằng nhau.']},
 'p.when':{t:'Hiển thị khi',b:['Đặt điều kiện để đối tượng chỉ hiện khi đúng. Ví dụ <code>a>0</code> với thanh trượt <i>a</i>.']},
 'g.grid':{t:'Lưới',b:['Lưới ô li trên trang vẽ để dễ canh. Lưới chỉ hiện trong ứng dụng; có xuất vào hình hay không do mục "Hệ trục và lưới" trong phòng xuất quyết định.']},
 'g.axes':{t:'Trục tọa độ',b:['Hiện hai trục Ox, Oy trên trang vẽ. Để xuất trục vào hình LaTeX, bật "Vẽ hệ trục" trong phòng xuất.']},
 'g.nums':{t:'Số trên trục',b:['Hiện số (và vạch chia) trên hai trục toạ độ ngay trên trang vẽ. Hình xuất TikZ có số trục hay không do mục "Hệ trục và lưới" trong phòng xuất quyết định.']},'g.pi':{t:'Trục x theo π',b:['Ghi số trên trục hoành theo bội của π (π/2, π, 3π/2…) và kẻ lưới đúng các vạch này. Hợp để vẽ đồ thị lượng giác.']},'fn.dom':{t:'Miền xác định',b:['Chỉ vẽ hàm số khi điều kiện đúng, ví dụ <code>x>0</code>, <code>-1<=x<=2</code>; nhiều điều kiện cách nhau bằng dấu phẩy. Để trống là vẽ trên toàn bộ miền xác định.']},
 'g.sol':{t:'Tô tương giao của hệ',b:['Với nhiều bất phương trình bậc nhất hai ẩn, tô xanh phần chung của tất cả (miền nghiệm của hệ).']},'iq.fm':{t:'Kiểu tô',b:['Chọn cách tô miền: gạch chéo, gạch ngang/dọc, lưới, bàn cờ, chấm, tổ ong, gạch xây, ký hiệu, hoặc tô màu nhạt như GeoGebra.']},'iq.inv':{t:'Tô phần không thoả',b:['Bật: gạch bỏ phần KHÔNG thoả mãn, phần để trắng là miền nghiệm (cách trình bày trong sách giáo khoa). Tắt: tô chính phần thoả mãn.']},'iq.xa':{t:'Hiện trên trục x',b:['Vẽ đậm tập nghiệm của bất phương trình một biến ngay trên trục hoành.']},
 'g.snap':{t:'Bắt lưới',b:['Khi kéo hoặc đặt điểm, điểm nhảy vào giao điểm lưới gần nhất. Hợp để dựng điểm có tọa độ nguyên.']},
 'g.dec':{t:'Chữ số thập phân',b:['Số chữ số sau dấu phẩy khi hiển thị độ dài, góc, diện tích. Ví dụ 2 cho kết quả <code>5.00</code>.']},
 'tz.theme':{t:'Giao diện hình',b:['Bộ màu và kiểu nét của cả hình khi xuất.','<b>Mực xanh, bút đỏ</b>: đề bài xanh, kết quả đỏ. Đẹp trên màn hình và khi in màu.','<b>Đen trắng</b>: chỉ đen và xám, phân biệt bằng độ đậm và nét đứt. Dùng cho phiếu in đen trắng.','<b>Sách giáo khoa</b>: nét đen, nhấn mạnh bằng xanh dương.'],tip:'Mã TikZ có sẵn khối "gs-…" ở đầu: sửa khối đó để đổi màu theo ý riêng hoặc theo thư viện của bạn.'},
 'tz.size':{t:'Cỡ hình',b:['Hình được thu hoặc phóng để một kích thước đạt đúng số cm bạn nhập.','<b>chiều lớn nhất</b>: cạnh dài hơn của hình bằng số cm này (thường dùng).','<b>chiều rộng / chiều cao</b>: cố định một chiều.','<b>1 đơn vị =</b>: mỗi đơn vị trên hệ trục bằng số cm này (dùng cho đồ thị cần đúng tỉ lệ).'],eg:'chiều lớn nhất = 5.5 cm\n→ hình rộng vừa nửa dòng A4'},
 'tz.fit':{t:'Co giãn theo cỡ hình',b:['Bật: hình nhỏ thì nét, điểm, chữ nhỏ theo; hình lớn thì lớn theo. Hình trông đồng dạng ở mọi cỡ.','Tắt: nét, điểm, chữ giữ nguyên cỡ như chữ trong văn bản (hình nhỏ dễ chật nhãn).']},
 'tz.font':{t:'Cỡ chữ nhãn',b:['Cỡ chữ của tên điểm, số đo, nhãn. Đây là cỡ ở hình 5,5 cm; nếu bật co giãn thì chữ đổi theo cỡ hình.']},
 'tz.lw':{t:'Độ dày nét',b:['Hệ số nhân độ dày mọi nét trong hình. 1 là chuẩn; 1,5 nét đậm hơn khi in nhỏ.']},
 'tz.pt':{t:'Cỡ điểm',b:['Hệ số nhân kích thước mọi dấu chấm điểm. 1 là chuẩn.']},
 'tz.pv':{t:'Xem trước',b:['<b>vừa khung</b>: thu phóng cho hình vừa khung bên cạnh.','<b>đúng kích thước in</b>: hiện đúng số cm thật (theo 96 dpi) để ước lượng hình trên giấy.']},
 'tz.wrap':{t:'Dạng xuất',b:['<b>Chỉ tikzpicture</b>: chỉ phần hình, dán vào phiếu của bạn (thường dùng).','<b>Trong center</b>: hình căn giữa.','<b>Trong figure</b>: có chú thích và nhãn tham chiếu để trích dẫn.','<b>File .tex độc lập</b>: biên dịch riêng ra PDF ảnh.','<b>Bài hoàn chỉnh</b>: một tài liệu mẫu có đủ gói cần dùng.']},
 'tz.cap':{t:'Chú thích hình',b:['Dòng chữ dưới hình khi chọn dạng "figure" hoặc "bài hoàn chỉnh". Các dạng khác bỏ qua.']},
 'tz.lab':{t:'Nhãn tham chiếu',b:['Tên để trích dẫn hình trong văn bản bằng <code>\\ref{…}</code>. Chỉ dùng cho dạng "figure".'],eg:'\\ref{fig:hinh1}'},
 'tz.engine':{t:'Trình biên dịch',b:['Chương trình dịch LaTeX của bạn. Phiếu dùng XeLaTeX thì chọn <b>xelatex</b>.','Với <b>pdflatex</b>, chữ Việt có dấu trong hình cần gói T5 (có trong TeX Live đầy đủ và Overleaf).']},
 'tz.prec':{t:'Chữ số thập phân',b:['Số chữ số sau dấu phẩy của tọa độ trong mã. 4 là đủ chính xác; số nhỏ hơn cho mã ngắn gọn hơn.']},
 'tz.auto':{t:'LaTeX thật',b:['Tự dịch mã bằng LaTeX thật (qua TikZJax, cần mạng) mỗi khi bạn đổi gì, để thấy đúng hình sẽ in. Hơi chậm nên mặc định tắt.']},
 'tz.axes':{t:'Vẽ hệ trục',b:['Thêm hệ trục tọa độ vào hình: trục có mũi tên, nhãn <i>x</i>, <i>y</i>, gốc <i>O</i> và các vạch chia có số.','Dùng cho đồ thị hàm số, miền nghiệm, Oxy.','Đây là tuỳ chọn của <b>hình xuất</b>, độc lập với hệ trục trên trang vẽ. Khi bạn chưa tự chọn, nó tự theo hình: có đồ thị thì bật, không có thì tắt. Engine “Thế hình đẹp” chỉ dùng được khi hình xuất không có hệ trục.']},
 'tz.grid':{t:'Lưới trong hình',b:['<b>Không</b>: không lưới. <b>Ô li</b>: lưới ô vuông mảnh. <b>Chấm</b>: lưới chấm ở các nút. Chỉ vẽ khi bật hệ trục.']},
 'tz.win':{t:'Cửa sổ nhìn',b:['Khoảng của hệ trục được vẽ: từ x nhỏ nhất đến x lớn nhất và từ y nhỏ nhất đến y lớn nhất.','Để <b>tự động</b>, khung vừa các đối tượng. Chọn <b>tự đặt</b> để vẽ đúng khoảng mong muốn, kể cả cắt đồ thị ở rìa.']},
 'tz.ticks':{t:'Vạch chia',b:['Khoảng cách giữa hai vạch chia số trên mỗi trục. Ví dụ 1 là ghi 1, 2, 3…; 0.5 ghi 0.5, 1, 1.5….','Bật "theo π" cho đồ thị lượng giác để ghi π/2, π, 3π/2….']}
};
HELP['al.cmd']={t:'Thanh lệnh',b:['Gõ lệnh rồi nhấn <b>Enter</b> để thêm vào hình. Gõ hai chữ đầu của một lệnh để xem gợi ý, <b>Tab</b> để chọn.','<code>A=(1,2)</code> điểm','<code>Segment(A,B)</code> đoạn thẳng','<code>Circle(A,3)</code> đường tròn tâm A, bán kính 3','<code>f(x)=x^2</code> đồ thị hàm số','Đang gõ lệnh mà bấm vào một điểm trên hình thì tên điểm đó được chèn vào lệnh.'],tip:'Nhấn <b>/</b> để nhảy xuống thanh lệnh, <b>Esc</b> để thoát ra.'};
function I(k){return`<button type="button" class="i-btn" data-help="${k}" aria-label="Giải thích" aria-expanded="false">i</button>`}
(function(){let pop=null,btn=null,pinned=false,timer=0;
 const place=(b,p)=>{const r=b.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight,vw=innerWidth,vh=innerHeight,cx=r.left+r.width/2;let x=Math.min(Math.max(8,cx-28),vw-w-8),y=r.bottom+10,up=false;if(y+h>vh-8){y=Math.max(8,r.top-h-10);up=true}p.style.left=x+'px';p.style.top=y+'px';p.style.setProperty('--ax',Math.min(w-18,Math.max(18,cx-x))+'px');p.dataset.side=up?'up':'down'};
 function close(){clearTimeout(timer);if(pop){pop.remove();pop=null}if(btn){btn.setAttribute('aria-expanded','false');btn.removeAttribute('aria-describedby');btn=null}pinned=false}
 function open(b,pin){const h=HELP[b.dataset.help];if(!h)return;if(btn===b){if(pin)pinned=true;return}close();btn=b;pinned=!!pin;
  const p=document.createElement('div');p.className='i-pop';p.id='ipop';p.setAttribute('role','tooltip');
  p.innerHTML=`<h5>${h.t}</h5>${(h.b||[]).map(x=>`<p>${x}</p>`).join('')}${h.eg?`<code class="eg">${h.eg.replace(/</g,'&lt;')}</code>`:''}${h.tip?`<p class="tip">${h.tip}</p>`:''}`;
  (b.closest('dialog')||document.body).appendChild(p);pop=p;b.setAttribute('aria-expanded','true');b.setAttribute('aria-describedby','ipop');place(b,p)}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-help]');if(b){e.preventDefault();e.stopPropagation();if(btn===b&&pinned)close();else{close();open(b,true)}return}if(pop&&!pop.contains(e.target))close()},true);
 document.addEventListener('keydown',e=>{if(e.key=='Escape'&&pop){const b=btn;close();if(b)b.focus()}});
 document.addEventListener('mouseover',e=>{const b=e.target.closest&&e.target.closest('[data-help]');if(!b||pinned)return;clearTimeout(timer);timer=setTimeout(()=>open(b,false),300)});
 document.addEventListener('mouseout',e=>{const b=e.target.closest&&e.target.closest('[data-help]');if(!b)return;clearTimeout(timer);if(!pinned&&btn===b)close()});
 document.addEventListener('focusin',e=>{const b=e.target.closest&&e.target.closest('[data-help]');if(b&&!pinned&&btn!==b)open(b,false)});
 document.addEventListener('focusout',e=>{if(!pinned&&btn&&e.target===btn)close()});
 addEventListener('resize',close);addEventListener('scroll',()=>{if(!pinned)close()},true);
})();
// ===== Bộ biểu tượng do người dùng thiết kế trên Figma (62 icon, lưới 24×24, nét 1,75) =====
// Mực xanh (currentColor) = cái đề bài đã cho; bút đỏ (.pen/.pf/.tint) = cái vừa dựng, đáp số.
// Mã khoá = mã công cụ trong app. Màu và độ dày nét do lớp .ic trong CSS quyết định.
const ICONS={
Xmore:'<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8.2v7.6M8.2 12h7.6"/>',
Orth:'<polygon points="4,19 20,19 9,5"/><path class="pen dash" d="M9 5L9 19"/><path class="pen dash" d="M4 19L13.89 11.23"/><circle class="pf" cx="9" cy="15.07" r="2.2"/>',
Cen:'<polygon points="4,19 20,19 9,5"/><path class="pen dash" d="M4 19L14.5 12"/><path class="pen dash" d="M9 5L12 19"/><circle class="pf" cx="11" cy="14.33" r="2.2"/>',
Inc:'<polygon points="4,19 20,19 9,5"/><path class="pen dash" d="M4 19L10.53 14.4"/><path class="pen dash" d="M20 19L10.53 14.4"/><path class="pen dash" d="M9 5L10.53 14.4"/><circle class="pf" cx="10.53" cy="14.4" r="2.2"/>',
Cir:'<polygon points="4,19 20,19 9,5"/><path class="pen dash" d="M12 19L12 13.96"/><path class="pen dash" d="M6.5 12L12 13.96"/><circle class="pf" cx="12" cy="13.96" r="2.2"/>',
InCirc:'<polygon points="4,19 20,19 9,5"/><circle class="pen" cx="10.53" cy="14.4" r="4.6"/><circle class="pf" cx="10.53" cy="14.4" r="2.2"/>',
CTan:'<circle cx="7" cy="16" r="5"/><circle cx="17" cy="8" r="3.5"/><path class="pen" d="M2 13.2L22 0.8"/><circle class="pf" cx="4.36" cy="11.76" r="2.2"/><circle class="pf" cx="15.15" cy="5.03" r="2.2"/>',
  sel:'<path d="M6.2 3.2L6.2 19.4L10.2 15.5L12.8 21L15.7 19.8L13 14.4L18.3 14.2Z"/>',
  Hide:'<path d="M2.5 12C5 7.6 8.2 5.8 12 5.8s7 1.8 9.5 6.2c-2.5 4.4-5.7 6.2-9.5 6.2S5 16.4 2.5 12Z"/><circle cx="12" cy="12" r="2.9"/><path class="pen" d="M4.2 19.8L19.8 4.2"/>',
  Txt:'<path d="M5 6L19 6"/><path d="M12 6L12 19"/><path d="M9 19L15 19"/>',
  Slider:'<path d="M3.5 12L20.5 12"/><path d="M3.5 8.8L3.5 15.2"/><path d="M20.5 8.8L20.5 15.2"/><circle class="pf" cx="14" cy="12" r="3.1"/>',
  Check:'<path d="M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Z"/><path class="pen" d="M8 12.3L11 15.4L16.4 8.6"/>',
  P:'<path d="M12 3L12 7"/><path d="M12 17L12 21"/><path d="M3 12L7 12"/><path d="M17 12L21 12"/><circle class="pf" cx="12" cy="12" r="2.7"/>',
  On:'<circle cx="12" cy="12" r="8.2"/><circle class="pf" cx="17.8" cy="6.2" r="2.7"/>',
  Mid:'<path d="M4 17L20 7"/><circle class="df" cx="4" cy="17" r="2"/><circle class="df" cx="20" cy="7" r="2"/><circle class="pf" cx="12" cy="12" r="2.7"/>',
  Ctr:'<circle cx="12" cy="12" r="8.5"/><circle class="pf" cx="12" cy="12" r="2.7"/>',
  Inter:'<path d="M4 5.5L20 18.5"/><path d="M4 18.5L20 5.5"/><circle class="pf" cx="12" cy="12" r="2.7"/>',
  Foot:'<path class="pen" d="M8.5 8.9L8.5 14.9" stroke-dasharray="0.01 2.98"/><path d="M3.5 18.5L20.5 18.5"/><path class="pen" d="M12.7 18.5L12.7 14.3L8.5 14.3"/><circle class="df" cx="8.5" cy="5.5" r="2"/><circle class="pf" cx="8.5" cy="18.5" r="2.4"/>',
  Seg:'<path class="pen" d="M4.5 18.5L19.5 5.5"/><circle class="df" cx="4.5" cy="18.5" r="2"/><circle class="df" cx="19.5" cy="5.5" r="2"/>',
  SegL:'<path d="M3.5 17L20.5 17"/><path d="M3.5 14.2L3.5 19.8"/><path d="M20.5 14.2L20.5 19.8"/><path class="pen" d="M3.5 8.2L20.5 8.2"/><circle class="df" cx="3.5" cy="8.2" r="2"/><circle class="pf" cx="20.5" cy="8.2" r="2.4"/>',
  Line:'<path class="pen" d="M3 21L21 3"/><circle class="df" cx="8.5" cy="15.5" r="2"/><circle class="df" cx="15.5" cy="8.5" r="2"/>',
  Ray:'<path class="pen" d="M5 18.5L20.5 3"/><circle class="df" cx="5" cy="18.5" r="2"/><circle class="df" cx="12.5" cy="11" r="2"/>',
  Vec:'<path class="pen" d="M4.5 18.5L19.5 4.5"/><path class="pen" d="M14.11 4.78L19.5 4.5L18.84 9.86"/><circle class="df" cx="4.5" cy="18.5" r="2"/>',
  PLn:'<path class="pen" d="M3.5 17.5L8.5 7L15.5 16L20.5 5.5"/><circle class="df" cx="3.5" cy="17.5" r="2"/><circle class="df" cx="8.5" cy="7" r="2"/><circle class="df" cx="15.5" cy="16" r="2"/><circle class="df" cx="20.5" cy="5.5" r="2"/>',
  Perp:'<path d="M3 18L21 18"/><path class="pen" d="M9 3L9 21"/><path class="pen" d="M13.2 18L13.2 13.8L9 13.8"/><circle class="df" cx="9" cy="6" r="2"/>',
  Par:'<path d="M3 20.24L21 13.76"/><path class="pen" d="M3 9.62L21 3.14"/><circle class="df" cx="7.5" cy="8" r="2"/>',
  PBis:'<path d="M4 15L20 15"/><path class="pen" d="M12 3L12 21"/><path class="pen" d="M16.2 15L16.2 10.8L12 10.8"/><circle class="df" cx="4" cy="15" r="2"/><circle class="df" cx="20" cy="15" r="2"/><circle class="pf" cx="12" cy="15" r="2.4"/>',
  ABis:'<path class="tint" d="M4.5 19L13 19A8.5 8.5 0 0 0 12.01 15.01Z"/><path class="tint" d="M4.5 19L12.01 15.01A8.5 8.5 0 0 0 9.25 11.95Z"/><path d="M4.5 19L21 19"/><path d="M4.5 19L14.29 4.49"/><path class="pen" d="M4.5 19L19.95 10.78"/><circle class="df" cx="4.5" cy="19" r="2"/>',
  Tang:'<circle cx="10.2" cy="13.8" r="7.2"/><path class="pen" d="M7.93 2.5L21.5 13.88"/><circle class="pf" cx="14.83" cy="8.28" r="2.4"/>',
  Polar:'<circle cx="8.5" cy="12" r="6.6"/><path class="pen" d="M12.13 3L12.13 21"/><circle class="df" cx="20.5" cy="12" r="2"/>',
  Loc:'<ellipse class="pen" cx="12" cy="12" rx="9.6" ry="5.8" transform="rotate(-28 12 12)"/><circle class="df" cx="17.38" cy="5.37" r="2"/><circle class="pf" cx="6.62" cy="18.63" r="2.4"/>',
  Circ:'<circle class="pen" cx="12" cy="12" r="8.3"/><circle class="df" cx="12" cy="12" r="2"/><circle class="df" cx="20.3" cy="12" r="2"/>',
  CircR:'<circle class="pen" cx="12" cy="12" r="8.3"/><path d="M12 12L18.8 7.24"/><circle class="df" cx="12" cy="12" r="2"/>',
  CircC:'<circle class="pen" cx="14.2" cy="9.6" r="7.4"/><path d="M2.8 20.4L10.2 20.4"/><circle class="df" cx="2.8" cy="20.4" r="2"/><circle class="df" cx="10.2" cy="20.4" r="2"/><circle class="df" cx="14.2" cy="9.6" r="2"/>',
  Circ3:'<circle class="pen" cx="12" cy="12" r="8.5"/><circle class="df" cx="12" cy="3.5" r="2"/><circle class="df" cx="4.64" cy="16.25" r="2"/><circle class="df" cx="19.36" cy="16.25" r="2"/>',
  Semi:'<path class="pen" d="M20.5 15.5A8.5 8.5 0 0 0 3.5 15.5"/><path d="M3.5 15.5L20.5 15.5"/><circle class="df" cx="3.5" cy="15.5" r="2"/><circle class="df" cx="20.5" cy="15.5" r="2"/>',
  Arc3:'<path class="pen" d="M3.07 11.75A9.5 9.5 0 0 1 20.93 11.75"/><circle class="df" cx="3.07" cy="11.75" r="2"/><circle class="df" cx="12" cy="5.5" r="2"/><circle class="df" cx="20.93" cy="11.75" r="2"/>',
  ArcC:'<path d="M10.03 15.98L6.58 11.57" stroke-dasharray="0.01 2.79"/><path d="M13.97 15.98L19.39 9.04" stroke-dasharray="0.01 2.92"/><path class="pen" d="M4.61 9.04A12 12 0 0 1 19.39 9.04"/><circle class="df" cx="12" cy="18.5" r="2"/><circle class="df" cx="4.61" cy="9.04" r="2"/>',
  Sect3:'<path class="tint" d="M12 18.5L4.61 9.04A12 12 0 0 1 19.39 9.04Z"/><path class="pen" d="M12 18.5L4.61 9.04A12 12 0 0 1 19.39 9.04Z"/><circle class="df" cx="4.61" cy="9.04" r="2"/><circle class="df" cx="19.39" cy="9.04" r="2"/><circle class="df" cx="12" cy="6.5" r="2"/>',
  SectC:'<path class="tint" d="M12 18.5L4.61 9.04A12 12 0 0 1 19.39 9.04Z"/><path class="pen" d="M12 18.5L4.61 9.04A12 12 0 0 1 19.39 9.04Z"/><circle class="df" cx="12" cy="18.5" r="2"/><circle class="df" cx="4.61" cy="9.04" r="2"/>',
  Ell:'<ellipse class="pen" cx="12" cy="12" rx="10" ry="7.7" transform="rotate(-22 12 12)"/><circle class="df" cx="6.08" cy="14.39" r="2"/><circle class="df" cx="17.92" cy="9.61" r="2"/><circle class="df" cx="13.81" cy="3.94" r="2"/>',
  Hyp:'<path d="M12 12L4.17 3" stroke-dasharray="0.01 3.96"/><path d="M12 12L19.83 21" stroke-dasharray="0.01 3.96"/><path d="M12 12L4.17 21" stroke-dasharray="0.01 3.96"/><path d="M12 12L19.83 3" stroke-dasharray="0.01 3.96"/><path class="pen" d="M18.97 5.13C16.43 8.55 15.6 10.23 15.6 12C15.6 13.77 16.43 15.45 18.97 18.87"/><path class="pen" d="M5.03 5.13C7.57 8.55 8.4 10.23 8.4 12C8.4 13.77 7.57 15.45 5.03 18.87"/>',
  Parab:'<path class="pen" d="M5.4 4.5Q12 26.5 18.6 4.5"/><path d="M3.5 20.5L20.5 20.5"/><circle class="df" cx="12" cy="11.2" r="2"/>',
  Con5:'<ellipse class="pen" cx="12" cy="12" rx="9.8" ry="6" transform="rotate(-30 12 12)"/><circle class="df" cx="20.82" cy="7.87" r="2"/><circle class="df" cx="16.7" cy="16.06" r="2"/><circle class="df" cx="6.15" cy="18.84" r="2"/><circle class="df" cx="3.29" cy="13.16" r="2"/><circle class="df" cx="12.4" cy="5.35" r="2"/>',
  Poly:'<path class="pen" d="M3.8 10.2L10.6 3.8L19.6 7.6L18.4 18.4L6.4 19.4Z"/><circle class="df" cx="3.8" cy="10.2" r="2"/><circle class="df" cx="10.6" cy="3.8" r="2"/><circle class="df" cx="19.6" cy="7.6" r="2"/><circle class="df" cx="18.4" cy="18.4" r="2"/><circle class="df" cx="6.4" cy="19.4" r="2"/>',
  RegPoly:'<path class="pen" d="M20.8 12L16.4 4.38L7.6 4.38L3.2 12L7.6 19.62L16.4 19.62Z"/><circle class="df" cx="20.8" cy="12" r="2"/><circle class="df" cx="16.4" cy="19.62" r="2"/>',
  Ang:'<path class="tint" d="M4.5 19.5L12 19.5A7.5 7.5 0 0 0 8.58 13.21Z"/><path d="M4.5 19.5L21 19.5"/><path d="M4.5 19.5L14.58 3.98"/><path class="pen" d="M12 19.5A7.5 7.5 0 0 0 8.58 13.21"/>',
  AngS:'<path class="tint" d="M4.5 19.5L12 19.5A7.5 7.5 0 0 0 9.61 14.01Z"/><path d="M4.5 19.5L21 19.5"/><path class="pen" d="M4.5 19.5L16.43 6.7"/><path class="pen" d="M12 19.5A7.5 7.5 0 0 0 9.61 14.01"/><circle class="df" cx="4.5" cy="19.5" r="2"/>',
  Len:'<path d="M4 7L4 17"/><path d="M20 7L20 17"/><path class="pen" d="M4 12L20 12"/><path class="pen" d="M6.76 14.31L4 12L6.76 9.69"/><path class="pen" d="M17.24 9.69L20 12L17.24 14.31"/>',
  Area:'<path class="tint" d="M4.5 17.5L8.5 5.5L19.5 9.5L17 19Z"/><path d="M4.5 17.5L8.5 5.5L19.5 9.5L17 19Z"/>',
  Slope:'<path d="M3.5 19.5L20.5 6.5"/><path class="pen" d="M3.5 19.5L14.5 19.5L14.5 11.09"/>',
  Rel:'<path d="M3.5 4.5L14.5 4.5"/><path d="M9.5 19.5L20.5 19.5"/><path class="pen" d="M12 8.2L12 15.8"/><path class="pen" d="M9.74 10.26L12 8L14.26 10.26"/><path class="pen" d="M14.26 13.74L12 16L9.74 13.74"/>',
  Mark:'<path d="M3.5 16.5L20.5 7.5"/><path class="pen" d="M11.76 15.18L9.23 10.41"/><path class="pen" d="M14.77 13.59L12.24 8.82"/><circle class="df" cx="3.5" cy="16.5" r="2"/><circle class="df" cx="20.5" cy="7.5" r="2"/>',
  RefL:'<path d="M12 2.5L12 21.5" stroke-dasharray="0.01 3.79"/><path d="M8.9 8.5L14.9 8.5" stroke-dasharray="0.01 2.98"/><circle class="df" cx="5.5" cy="8.5" r="2"/><circle class="pf" cx="18.5" cy="8.5" r="2.4"/>',
  RefP:'<path d="M7.52 8.48L9.17 9.78" stroke-dasharray="0.01 2.08"/><path d="M14.83 14.22L16.01 15.15" stroke-dasharray="0.01 1.48"/><circle class="df" cx="5" cy="6.5" r="2"/><circle class="df" cx="12" cy="12" r="2.5"/><circle class="pf" cx="19" cy="17.5" r="2.4"/>',
  RefC:'<path d="M13.85 12L17.3 12" stroke-dasharray="0.01 3.43"/><circle cx="7.8" cy="12" r="5.8"/><circle class="df" cx="20.5" cy="12" r="2"/><circle class="pf" cx="10.45" cy="12" r="2.2"/>',
  Rot:'<path d="M7.56 16.05L12.18 10.53" stroke-dasharray="0.01 3.58"/><path d="M5.5 18.5L19.5 18.5"/><path class="pen" d="M19.5 18.5A14 14 0 0 0 14.5 7.78"/><circle class="df" cx="5.5" cy="18.5" r="2"/><circle class="df" cx="19.5" cy="18.5" r="2"/><circle class="pf" cx="14.5" cy="7.78" r="2.4"/>',
  Dil:'<path d="M5.25 16.54L17.6 6.2" stroke-dasharray="0.01 3.21"/><path class="pen" d="M13.6 13.8L21.6 13.8L17.6 6.2Z"/><path d="M8.2 16.2L12.2 16.2L10.2 12.4Z"/><circle class="df" cx="2.8" cy="18.6" r="2"/>',
  Tr:'<path d="M8.33 9.88L15.83 12.38" stroke-dasharray="0.01 3.94"/><path d="M13.27 8.8L15.83 12.38L11.64 13.71"/><path class="pen" d="M15.6 17.8L21 17.8L18.3 13.2Z"/><path d="M2.4 13.4L7.8 13.4L5.1 8.8Z"/>',
  undo:'<path d="M9 4.5L4.5 9 9 13.5M4.5 9H15a5 5 0 0 1 0 10h-3"/>',
  redo:'<path d="M15 4.5L19.5 9 15 13.5M19.5 9H9a5 5 0 0 0 0 10h3"/>',
  theme:'<path class="df" d="M12 4a8 8 0 0 1 0 16Z"/><circle cx="12" cy="12" r="8"/>',
  code:'<path d="M8.5 7L4 12l4.5 5M15.5 7l4.5 5-4.5 5M13.5 5l-3 14"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  copy:'<path d="M7.5 8.5h5a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3Z"/><path d="M9 5.5A2 2 0 0 1 11 3.5h5.5a3 3 0 0 1 3 3V12a2 2 0 0 1-2 2"/>',
  down:'<path d="M6 9l6 6 6-6"/>',
  book:'<path d="M8 3.5h8a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3Z"/><path d="M9.5 3.5v17"/><path d="M13 8.5h3.2M13 12h3.2"/>',
  box:'<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9Z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'
};
function icon(k,cls){return`<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[k]||''}</svg>`}
const GRP_ICON={'Chung':'sel','Điểm':'P','Đường':'Seg','Đường đặc biệt':'Perp','Đường tròn và cung':'Circ','Conic':'Ell','Đa giác':'Poly','Tam giác':'Orth','Đo lường':'Ang','Phép biến hình':'RefL'};
const GRP_SHORT={'Chung':'Chung','Điểm':'Điểm','Đường':'Đường','Đường đặc biệt':'Đặc biệt','Đường tròn và cung':'Tròn và cung','Conic':'Conic','Đa giác':'Đa giác','Tam giác':'Tam giác','Đo lường':'Đo lường','Phép biến hình':'Biến hình'};
// ===== Công cụ bổ sung =====
// Mỗi công cụ là một "macro dựng hình": chọn vài điểm (hoặc đường tròn), bấm MỘT lần là dựng luôn cả bộ (đường phụ, điểm đặc biệt, đường tròn…).
// Mọi đối tượng dựng ra đều PHỤ THUỘC vào đầu vào: kéo điểm thì cả bộ chạy theo; Hoàn tác gỡ cả bộ một lần.
// Thêm công cụ mới: một lệnh addExtra(id, mục, tên, đầu vào, mô tả, hàm dựng) — đầu vào dùng mã như các công cụ khác (P điểm, C đường tròn);
// hàm dựng nhận mảng mã đầu vào theo đúng thứ tự mẫu. Nét phụ dùng vai trò "dựng thêm" (mảnh, đứt) để hình sạch và dễ đọc.
const EXTRA={},EXTRA_SECTIONS=[],GSEC={};
const XT={role:'them'};
const xo=(t,a,s)=>{const o=mk(t,a);if(s)Object.assign(o.s,s);return o};
function addExtra(id,cat,l,n,h,build){
 EXTRA[id]={id,cat,l,n,h,build};T[id]={l,n,h};
 let s=EXTRA_SECTIONS.find(x=>x[0]==cat);if(!s)EXTRA_SECTIONS.push(s=[cat,[]]);s[1].push(id)}
const sides=(A,B,C)=>[[B,C],[C,A],[A,B]];// cạnh đối diện lần lượt với A, B, C

// ---------- Tam giác ----------
addExtra('XAlt','Tam giác','Ba đường cao và trực tâm','PPP','Chọn ba đỉnh: dựng ba đường cao (có nét kéo dài khi chân nằm ngoài cạnh) và trực tâm H.',
 ([A,B,C])=>{sides(A,B,C).forEach(([s1,s2],i)=>{const V=[A,B,C][i],f=xo('Foot3',[V,s1,s2]);xo('Seg',[V,f.id],XT);xo('Ext',[s1,s2,f.id],XT)});xo('Orth',[A,B,C])});
addExtra('XMed','Tam giác','Ba đường trung tuyến và trọng tâm','PPP','Chọn ba đỉnh: dựng ba trung tuyến và trọng tâm G.',
 ([A,B,C])=>{const M=sides(A,B,C).map(([s1,s2])=>xo('Mid',[s1,s2]));[A,B,C].forEach((V,i)=>xo('Seg',[V,M[i].id],XT));xo('Cen',[A,B,C])});
addExtra('XBis','Tam giác','Ba đường phân giác và tâm nội tiếp','PPP','Chọn ba đỉnh: dựng ba đường phân giác trong và tâm nội tiếp I.',
 ([A,B,C])=>{sides(A,B,C).forEach(([s1,s2],i)=>{const V=[A,B,C][i],f=xo('BisF',[V,s1,s2]);xo('Seg',[V,f.id],XT)});xo('Inc',[A,B,C])});
addExtra('XPBis','Tam giác','Ba đường trung trực và tâm ngoại tiếp','PPP','Chọn ba đỉnh: dựng ba đường trung trực (từ trung điểm các cạnh) và tâm ngoại tiếp O.',
 ([A,B,C])=>{const O=xo('Cir',[A,B,C]);sides(A,B,C).forEach(([s1,s2])=>{const m=xo('Mid',[s1,s2]);xo('Seg',[m.id,O.id],XT)})});
addExtra('XIncircle','Tam giác','Đường tròn nội tiếp (kèm tiếp điểm)','PPP','Chọn ba đỉnh: dựng tâm I, đường tròn nội tiếp và ba tiếp điểm với các cạnh.',
 ([A,B,C])=>{const I=xo('Inc',[A,B,C]);xo('InCirc',[A,B,C]);sides(A,B,C).forEach(([s1,s2])=>xo('Foot3',[I.id,s1,s2]))});
addExtra('XExcircle','Tam giác','Đường tròn bàng tiếp (đối diện đỉnh đầu tiên)','PPP','Chọn ba đỉnh, đỉnh chọn ĐẦU TIÊN là đỉnh đối diện với đường tròn bàng tiếp: dựng tâm bàng tiếp, đường tròn và các tiếp điểm (kèm phần kéo dài hai cạnh).',
 ([A,B,C])=>{const J=xo('ExCen',[A,B,C,0]);xo('ExCirc',[A,B,C,0]);xo('Foot3',[J.id,B,C]);const t1=xo('Foot3',[J.id,A,B]),t2=xo('Foot3',[J.id,A,C]);xo('Ext',[A,B,t1.id],XT);xo('Ext',[A,C,t2.id],XT)});
addExtra('XNine','Tam giác','Đường tròn Euler (chín điểm)','PPP','Chọn ba đỉnh: dựng đường tròn đi qua ba trung điểm, ba chân đường cao (và trung điểm các đoạn nối trực tâm với đỉnh), kèm tâm N.',
 ([A,B,C])=>{const c=xo('Nine',[A,B,C]);xo('Ctr',[c.id]);sides(A,B,C).forEach(([s1,s2])=>xo('Mid',[s1,s2]));sides(A,B,C).forEach(([s1,s2],i)=>xo('Foot3',[[A,B,C][i],s1,s2]))});
addExtra('XEuler','Tam giác','Đường thẳng Euler (O, G, H)','PPP','Chọn ba đỉnh: dựng tâm ngoại tiếp O, trọng tâm G, trực tâm H và đường thẳng Euler đi qua cả ba.',
 ([A,B,C])=>{const H=xo('Orth',[A,B,C]);xo('Cen',[A,B,C]);const O=xo('Cir',[A,B,C]);xo('Line',[O.id,H.id],XT)});
addExtra('XMedTri','Tam giác','Tam giác trung điểm','PPP','Chọn ba đỉnh: dựng ba trung điểm các cạnh và tam giác tạo bởi chúng.',
 ([A,B,C])=>{const M=sides(A,B,C).map(([s1,s2])=>xo('Mid',[s1,s2]));xo('Poly',M.map(m=>m.id))});
addExtra('XOrthTri','Tam giác','Tam giác chân đường cao','PPP','Chọn ba đỉnh: dựng ba chân đường cao và tam giác tạo bởi chúng.',
 ([A,B,C])=>{const F=sides(A,B,C).map(([s1,s2],i)=>xo('Foot3',[[A,B,C][i],s1,s2]));xo('Poly',[F[0].id,F[1].id,F[2].id])});

// ---------- Dựng hình ----------
addExtra('XPara','Dựng hình','Hình bình hành ABCD (từ ba đỉnh A, B, C)','PPP','Chọn ba đỉnh liên tiếp A, B, C: dựng đỉnh D = A + C − B và hình bình hành ABCD.',
 ([A,B,C])=>{const D=xo('Tr',[A,B,C]);xo('Poly',[A,B,C,D.id])});
addExtra('XSquare','Dựng hình','Hình vuông ABCD (từ cạnh AB)','PP','Chọn hai đỉnh liên tiếp A, B: dựng hai đỉnh C, D còn lại và hình vuông ABCD (nằm bên trái hướng từ A đến B).',
 ([A,B])=>{const C=xo('Rot',[A,B,-90]),D=xo('Rot',[B,A,90]);xo('Poly',[A,B,C.id,D.id])});
addExtra('XEquil','Dựng hình','Tam giác đều (trên cạnh AB)','PP','Chọn hai đỉnh A, B: dựng đỉnh C và tam giác đều ABC.',
 ([A,B])=>{const C=xo('Rot',[B,A,60]);xo('Poly',[A,B,C.id])});
addExtra('XIsoRight','Dựng hình','Tam giác vuông cân tại A','PP','Chọn hai đỉnh A, B: dựng đỉnh C sao cho tam giác ABC vuông cân tại A.',
 ([A,B])=>{const C=xo('Rot',[B,A,90]);xo('Poly',[A,B,C.id])});

// ---------- Đường tròn ----------
addExtra('XDiamCirc','Đường tròn','Đường tròn đường kính AB','PP','Chọn hai đầu mút A, B của đường kính: dựng tâm là trung điểm và đường tròn.',
 ([A,B])=>{const M=xo('Mid',[A,B]);xo('Circ',[M.id,A])});
addExtra('XTanAt','Đường tròn','Tiếp tuyến tại một điểm của đường tròn','PC','Chọn một điểm nằm trên đường tròn rồi chọn đường tròn: dựng tiếp tuyến tại điểm đó (vuông góc với bán kính).',
 ([P,C])=>{const O=xo('Ctr',[C]),l=xo('Line',[O.id,P],{sh:0});xo('Perp',[P,l.id])});
addExtra('XRadAx','Đường tròn','Trục đẳng phương của hai đường tròn','CC','Chọn hai đường tròn: dựng trục đẳng phương (tập các điểm có phương tích bằng nhau).',
 ([c1,c2])=>{xo('Rad',[c1,c2])});

// ---------- Điểm đặc biệt và dựng nâng cao ----------
// Trợ giúp cho nhóm này: nét/điểm trung gian được ẩn và đặt tên riêng h<số> để KHÔNG chiếm chữ cái dành cho các điểm của hình
const xHide=o=>{if(o){o.s.sh=0;o.n='h'+o.id}return o};
// đặt tên quen thuộc cho kết quả chính nếu tên đó còn trống (không thì giữ tên tự đặt)
const xName=(o,n)=>{if(o&&n&&!objs.some(q=>q!==o&&q.n==n))o.n=n;return o};
// chỉ dựng nếu có giá trị; không để lại đối tượng rỗng
const xValid=(t,a,s)=>{const o=xo(t,a,s);if(!o.v){del(o.id);return null}return o};
// chiều tam giác ABC lúc dựng: +1 ngược chiều kim đồng hồ, −1 cùng chiều
const xOri=(A,B,C)=>{const p=byId(A).v,q=byId(B).v,r=byId(C).v;return p&&q&&r&&crs(sub(q,p),sub(r,p))<0?-1:1};
// chân đường vuông góc hạ từ điểm P (mã) xuống ba cạnh, kèm đoạn vuông góc và nét kéo dài (nếu chân nằm ngoài cạnh)
const xFeet=(P,A,B,C)=>sides(A,B,C).map(([s1,s2])=>{const f=xo('Foot3',[P,s1,s2]);xo('Seg',[P,f.id],XT);xo('Ext',[s1,s2,f.id],XT);return f});

addExtra('XSimson','Tam giác','Đường thẳng Simson','PPP','Chọn ba đỉnh: dựng đường tròn ngoại tiếp, điểm P trên đường tròn (kéo P để thử), chân ba đường vuông góc hạ từ P xuống ba cạnh và đường thẳng Simson đi qua cả ba chân.',
 ([A,B,C])=>{const cc=xo('Circ3',[A,B,C]),v=cc.v;if(!v)return;
  // P đặt ở điểm giữa cung BC không chứa A (khác phía A đối với BC)
  const pa=byId(A).v,pb=byId(B).v,pc=byId(C).v,m=mul(add(pb,pc),.5),d=sub(pc,pb),nn=unit([-d[1],d[0]]),sg=nn&&dot(sub(pa,m),nn)>0?-1:1,
   p0=nn?add(v.c,mul(nn,sg*v.r)):add(v.c,[v.r,0]),P=xName(xo('On',[cc.id,Math.atan2(p0[1]-v.c[1],p0[0]-v.c[0])]),'P'),F=xFeet(P.id,A,B,C);
  xo('Line',[F[0].id,F[1].id])});
addExtra('XPedal','Tam giác','Tam giác bàn đạp của một điểm','PPPP','Chọn ba đỉnh A, B, C rồi một điểm P bất kỳ: dựng chân ba đường vuông góc hạ từ P xuống ba cạnh và tam giác bàn đạp tạo bởi ba chân đó.',
 ([A,B,C,P])=>{const F=xFeet(P,A,B,C);xo('Poly',F.map(f=>f.id))});
addExtra('XIntouch','Tam giác','Tam giác tiếp điểm','PPP','Chọn ba đỉnh: dựng đường tròn nội tiếp, ba tiếp điểm với các cạnh và tam giác tạo bởi ba tiếp điểm.',
 ([A,B,C])=>{const I=xHide(xo('Inc',[A,B,C]));xo('InCirc',[A,B,C]);const T=sides(A,B,C).map(([s1,s2])=>xo('Foot3',[I.id,s1,s2]));xo('Poly',T.map(t=>t.id))});

addExtra('XGerg','Điểm đặc biệt','Điểm Gergonne','PPP','Chọn ba đỉnh: dựng đường tròn nội tiếp, ba tiếp điểm và ba đoạn nối mỗi đỉnh với tiếp điểm trên cạnh đối diện; ba đoạn đó đồng quy tại điểm Gergonne J.',
 ([A,B,C])=>{const I=xHide(xo('Inc',[A,B,C]));xo('InCirc',[A,B,C]);const V=[A,B,C],
  cv=sides(A,B,C).map(([s1,s2],i)=>xo('Seg',[V[i],xo('Foot3',[I.id,s1,s2]).id],XT));
  xName(xo('Inter',[cv[0].id,cv[1].id,0]),'J')});
addExtra('XNagel','Điểm đặc biệt','Điểm Nagel','PPP','Chọn ba đỉnh: dựng ba tiếp điểm của các đường tròn bàng tiếp với cạnh đối diện và ba đoạn nối mỗi đỉnh với tiếp điểm đó; ba đoạn đồng quy tại điểm Nagel N.',
 ([A,B,C])=>{const V=[A,B,C],cv=sides(A,B,C).map(([s1,s2],i)=>{const J=xHide(xo('ExCen',[V[i],s1,s2,0]));return xo('Seg',[V[i],xo('Foot3',[J.id,s1,s2]).id],XT)});
  xName(xo('Inter',[cv[0].id,cv[1].id,0]),'N')});
addExtra('XLem','Điểm đặc biệt','Điểm Lemoine (giao ba đường đối trung)','PPP','Chọn ba đỉnh: dựng ba đường đối trung (đối xứng của trung tuyến qua phân giác) cắt nhau tại điểm Lemoine K; mỗi đoạn kéo tới cạnh đối diện.',
 ([A,B,C])=>{const V=[A,B,C],S=sides(A,B,C);
  // K nằm trên đường nối trung điểm mỗi cạnh với trung điểm đường cao tương ứng: lấy giao của hai đường như thế
  const L=[0,1].map(i=>{const [s1,s2]=S[i],H=xHide(xo('Foot3',[V[i],s1,s2])),Q=xHide(xo('Mid',[V[i],H.id])),M=xHide(xo('Mid',[s1,s2]));return xHide(xo('Line',[M.id,Q.id]))}),
   K=xName(xo('Inter',[L[0].id,L[1].id,0]),'K');if(!K.v)return;
  S.forEach(([s1,s2],i)=>{const l1=xHide(xo('Line',[V[i],K.id])),l2=xHide(xo('Line',[s1,s2])),X=xo('Inter',[l1.id,l2.id,0]);xo('Seg',[V[i],X.id],XT)})});
addExtra('XFermat','Điểm đặc biệt','Điểm Fermat (Torricelli)','PPP','Chọn ba đỉnh: dựng ba tam giác đều ra phía ngoài trên ba cạnh, nối mỗi đỉnh với đỉnh đối diện của tam giác đều; ba đoạn cắt nhau tại điểm Fermat F (nhìn ba cạnh dưới góc 120° khi mọi góc của tam giác nhỏ hơn 120°).',
 ([A,B,C])=>{const V=[A,B,C],g=xOri(A,B,C)>0?-60:60,S=sides(A,B,C),
  // đỉnh tam giác đều ngoài cạnh (s1, s2): quay s2 quanh s1 góc ∓60°; chiều chọn theo chiều của tam giác lúc dựng
  Q=S.map(([s1,s2],i)=>{const q=xName(xo('Rot',[s2,s1,g]),byId(V[i]).n+"'");xo('Seg',[s1,q.id],XT);xo('Seg',[s2,q.id],XT);return q}),
  cv=V.map((v,i)=>xo('Seg',[v,Q[i].id]));
  xName(xo('Inter',[cv[0].id,cv[1].id,0]),'F')});
addExtra('XFeuer','Điểm đặc biệt','Điểm Feuerbach','PPP','Chọn ba đỉnh: dựng đường tròn nội tiếp, đường tròn Euler (chín điểm) và tiếp điểm T của hai đường tròn đó (tiếp xúc trong).',
 ([A,B,C])=>{const I=xHide(xo('Inc',[A,B,C])),ic=xo('InCirc',[A,B,C]),nc=xo('Nine',[A,B,C]),N=xHide(xo('Ctr',[nc.id])),l=xHide(xo('Line',[N.id,I.id]));
  // tiếp điểm nằm trên đường nối hai tâm, phía xa N: giao điểm thứ nhất của đường thẳng NI với đường tròn nội tiếp
  xName(xo('Inter',[l.id,ic.id,0]),'T')});

addExtra('XHarm','Dựng hình','Liên hợp điều hòa','PPP','Chọn hai điểm A, B và điểm C nằm trên đường thẳng AB: dựng điểm D sao cho (A, B; C, D) = −1, tức D là điểm đối xứng của C qua đường tròn đường kính AB.',
 ([A,B,C])=>{const M=xHide(xo('Mid',[A,B])),k=xHide(xo('Circ',[M.id,A]));xo('RefC',[C,k.id])});

addExtra('XRadCen','Đường tròn','Tâm đẳng phương của ba đường tròn','CCC','Chọn ba đường tròn: dựng ba trục đẳng phương và giao điểm của chúng (tâm đẳng phương), có cùng phương tích với cả ba đường tròn.',
 ([c1,c2,c3])=>{const r=[[c1,c2],[c2,c3],[c1,c3]].map(([p,q])=>xo('Rad',[p,q],XT));xName(xo('Inter',[r[0].id,r[1].id,0]),'R')});
addExtra('XHomCen','Đường tròn','Tâm vị tự của hai đường tròn','CC','Chọn hai đường tròn: dựng các tiếp tuyến chung, đường nối hai tâm và hai tâm vị tự (ngoài và trong). Hai đường tròn bằng nhau thì không có tâm vị tự ngoài.',
 ([c1,c2])=>{const t=[0,1,2,3].map(k=>xValid('CTan',[c1,c2,k],XT)),O1=xHide(xo('Ctr',[c1])),O2=xHide(xo('Ctr',[c2]));
  xo('Line',[O1.id,O2.id],XT);if(t[0]&&t[1])xValid('Inter',[t[0].id,t[1].id,0]);if(t[2]&&t[3])xValid('Inter',[t[2].id,t[3].id,0])});
addExtra('XApol','Đường tròn','Đường tròn Apollonius','PPP','Chọn hai điểm A, B và điểm C nằm trên đường thẳng AB: dựng đường tròn Apollonius, tập hợp các điểm M có MA/MB = CA/CB (đường tròn đường kính CD, D là liên hợp điều hòa của C).',
 ([A,B,C])=>{const M=xHide(xo('Mid',[A,B])),k=xHide(xo('Circ',[M.id,A])),D=xo('RefC',[C,k.id]);if(!D.v)return;const N=xHide(xo('Mid',[C,D.id]));xo('Circ',[N.id,C])});

// ---------- Tô miền theo phép toán ----------
// Hai toán hạng bằng công cụ; nhiều hơn hai: chọn các hình rồi bấm chuột phải. Mã nhập 'H' = hình khép kín (đường tròn, đa giác, quạt tròn, nửa hình tròn).
addExtra('XRegI','Tô miền','Tô phần chung (giao)','HH','Bấm vào nét của hai hình (đường tròn, đa giác, quạt tròn, nửa hình tròn): tô phần nằm trong cả hai hình. Giao của ba hình trở lên: chọn các hình rồi bấm chuột phải.',
 ([p,q])=>xValid('RegOp',[p,q],{op:'i'}));
addExtra('XRegU','Tô miền','Tô phần hợp','HH','Bấm vào nét của hai hình: tô phần nằm trong ít nhất một hình, không tô chồng hai lần.',
 ([p,q])=>xValid('RegOp',[p,q],{op:'u'}));
addExtra('XRegD','Tô miền','Tô phần hiệu','HH','Bấm hình thứ nhất rồi hình thứ hai: tô phần của hình thứ nhất nằm ngoài hình thứ hai. Đổi chiều phép trừ trong bảng thuộc tính.',
 ([p,q])=>xValid('RegOp',[p,q],{op:'d'}));
addExtra('XRegX','Tô miền','Tô phần hiệu đối xứng','HH','Bấm vào nét của hai hình: tô phần chỉ thuộc đúng một trong hai hình (bỏ phần chung).',
 ([p,q])=>xValid('RegOp',[p,q],{op:'x'}));
HELP['p.regop']={t:'Phép toán trên miền',b:['<b>Giao</b>: phần nằm trong mọi hình.','<b>Hợp</b>: phần nằm trong ít nhất một hình.','<b>Hiệu</b>: hình đầu trừ các hình còn lại; <b>hiệu ngược</b>: hình cuối trừ các hình còn lại.','<b>Hiệu đối xứng</b>: phần thuộc số lẻ hình.','Miền chỉ được tô màu, không có nét riêng; các hình gốc vẫn giữ nét của mình. Ẩn hình gốc nếu chỉ muốn thấy phần tô.']};


// ---------- Quỹ tích: họ đường và đường bao (mục 47) ----------
// Họ đường: một hình phụ thuộc điểm chạy, vẽ ở nhiều vị trí; đường bao: nét mà mọi vị trí của họ đều tiếp xúc. Mã nhập 'F' = đường, đường tròn hoặc đa giác; 'W' = họ đường.
addExtra('XFam','Quỹ tích','Họ đường','FP','Bấm vào một hình (đường thẳng, đoạn, tia, đường tròn hoặc đa giác) rồi bấm vào điểm chạy (điểm nằm trên một đường mà hình đó phụ thuộc vào): vẽ nhiều vị trí của hình khi điểm chạy di chuyển.',
 ([X,P])=>{try{famMake(X,P)}catch(e){toast(e.message)}});
addExtra('XEnv','Quỹ tích','Đường bao của họ','W','Bấm vào một nét của họ đường: vẽ đường bao, tức là nét mà mọi vị trí của họ đều tiếp xúc (nối giao điểm của hai vị trí liền nhau).',
 ([F0])=>{try{envMake(F0)}catch(e){toast(e.message)}});
HELP['p.fam']={t:'Số vị trí của họ đường',b:['Số hình được vẽ, chia đều trong khoảng chạy của điểm chạy.','Xuất TikZ: các vị trí gói trong một lệnh <b>\\foreach</b> ngắn gọn, dễ sửa tay.']};
HELP['p.famr']={t:'Khoảng chạy',b:['Tham số của điểm chạy. Trên đường tròn: góc theo radian (mặc định 0 đến 2π, trọn một vòng). Trên đường thẳng: 0 là điểm đầu, 1 là điểm sau, tính theo vectơ chỉ phương.','Đường bao dùng cùng khoảng chạy này.']};
HELP['p.env']={t:'Đường bao',b:['Nối giao điểm của hai vị trí liền nhau của họ. Càng nhiều điểm vẽ càng mịn, nhưng mã TikZ càng dài.','Phần đường bao chạy ra rất xa khung hình bị cắt bỏ.']};
HELP['tz.mf']={t:'Xuất nhiều khung hình',b:['Mã gồm nhiều khung của cùng một hình, mỗi khung ứng với một giá trị của thanh trượt hoặc điểm chạy, xếp thành lưới trong <b>một</b> tikzpicture (mỗi khung nằm trong một scope có dịch chuyển).','Mọi khung dùng chung cửa sổ và cỡ hình, nên đặt cạnh nhau là khớp.']};
HELP['tz.mfd']={t:'Biến đổi theo',b:['Chọn thanh trượt hoặc điểm chạy (điểm nằm trên đường) làm biến.']};
HELP['tz.mfn']={t:'Số khung',b:['Từ 2 đến 12 khung, chia đều giữa giá trị đầu và giá trị cuối (thanh trượt làm tròn theo bước của nó).']};
HELP['tz.mfr']={t:'Từ … đến',b:['Giá trị đầu và cuối của biến. Điểm chạy trên đường tròn: góc theo radian, một vòng trọn là 0 đến 2π (không lặp lại khung cuối).']};
HELP['tz.mfc']={t:'Số cột',b:['Số khung trên một hàng; hết hàng thì xuống hàng.']};
HELP['tz.mfl']={t:'Nhãn khung',b:['Ghi (a), (b), (c)… hoặc giá trị của thanh trượt dưới mỗi khung.']};

// thứ tự các mục trong thư viện
{const ORD=['Tam giác','Điểm đặc biệt','Dựng hình','Đường tròn','Quỹ tích','Tô miền','Chú thích'];EXTRA_SECTIONS.sort((x,y)=>ORD.indexOf(x[0])-ORD.indexOf(y[0]))}

// ---------- Chú thích ----------
// Ba chú thích kiểu sách giáo khoa; đều phụ thuộc vào điểm đầu vào nên chạy theo khi kéo điểm. Dấu song song nằm ở công cụ "Đánh dấu" (Mark).
// phía mặc định: ra ngoài hình (xa trọng tâm các điểm); không có hình thì đặt phía dưới (đoạn đứng: bên phải)
const annSide=(A,B)=>{const a=byId(A).v,b=byId(B).v,L=len(sub(b,a)),nx=L>1e-12?-(b[1]-a[1])/L:0,ny=L>1e-12?(b[0]-a[0])/L:1,ps=objs.filter(o=>isP(o)&&o.v&&o.s.sh!==0);
 if(ps.length>2){const c=[ps.reduce((s,o)=>s+o.v[0],0)/ps.length,ps.reduce((s,o)=>s+o.v[1],0)/ps.length],s=nx*(c[0]-(a[0]+b[0])/2)+ny*(c[1]-(a[1]+b[1])/2);if(Math.abs(s)>1e-6*(L||1))return s>0?-1:1}
 return ny<-1e-9?1:ny>1e-9?-1:(nx>0?1:-1)};
const annPx=px=>+(px/(G.view.s||40)).toPrecision(1)||.5;
addExtra('XDim','Chú thích','Đường ghi kích thước','PP','Chọn hai điểm: dựng đường ghi kích thước (hai mũi tên, hai vạch dóng và số đo độ dài, tự cập nhật khi kéo điểm). Sửa số ghi trong bảng thuộc tính; đổi dấu khoảng cách để sang phía bên kia.',
 ([A,B])=>{mk('Dim',[A,B,annSide(A,B)*annPx(34)])});
addExtra('XBrace','Chú thích','Ngoặc nhọn ôm một đoạn','PP','Chọn hai điểm: dựng ngoặc nhọn ôm đoạn nối hai điểm, có chỗ ghi chữ ở đỉnh (ví dụ tổng độ dài). Độ sâu và phía đặt sửa trong bảng thuộc tính.',
 ([A,B])=>{mk('Brace',[A,B,annSide(A,B)*annPx(24)])});
addExtra('XCall','Chú thích','Chú thích có mũi tên','P','Chọn một điểm rồi nhập chữ: dựng khung chữ nối bằng mũi tên tới điểm đó. Kéo chữ để dời, bấm đúp để sửa nội dung.',
 ([A])=>{ask('Chú thích',[{k:'t',label:'Nội dung',v:'Chú thích'}],r=>{if(!r.t)throw new Error('Nhập nội dung');const s=G.view.s||40;mk('Call',[A,+(46/s).toFixed(3),+(36/s).toFixed(3),r.t]);commit()})});

// ---------- gắn vào thanh công cụ: một nhóm riêng "Bổ sung" có chia mục ----------
{const G0='Công cụ bổ sung';GR.push([G0,EXTRA_SECTIONS.flatMap(s=>s[1])]);GRP_ICON[G0]='Xmore';GRP_SHORT[G0]='Bổ sung';GSEC[G0]=EXTRA_SECTIONS}
// ===== Vỏ ứng dụng: thanh công cụ nhóm có biểu tượng, chuyển phần (module), giao diện sáng/tối =====
const GS_MODULES=[];
function registerModule(m){GS_MODULES.push(m);if(typeof shellNav=='function')shellNav();if((location.hash||'').slice(1)==m.id&&typeof showModule=='function')showModule(m.id,false)}
GS_MODULES.push({id:'plane',n:'Phẳng và đồ thị',ws:'plane',show(){$('#undo').disabled=$('#redo').disabled=false;R=null;render()}});
let GS_CUR='plane';
function showModule(id,push){const m=GS_MODULES.find(x=>x.id==id)||GS_MODULES[0];GS_CUR=m.id;
 for(const x of GS_MODULES){const el=document.getElementById(x.ws);if(el)el.hidden=x.id!=m.id}
 document.querySelectorAll('#modules .mod').forEach(b=>b.setAttribute('aria-current',b.dataset.mod==m.id?'page':'false'));
 if(push!==false){try{history.replaceState(null,'','#'+m.id)}catch(e){}}
 if(m.show)m.show();document.documentElement.dataset.mod=m.id}
function shellNav(){$('#modules').innerHTML=GS_MODULES.map(m=>`<button class="mod" data-mod="${m.id}" aria-current="${m.id==GS_CUR?'page':'false'}">${m.n}</button>`).join('');
 $('#modules').style.display=GS_MODULES.length>1?'':'none'}
$('#modules').onclick=e=>{const b=e.target.closest('.mod');if(b)showModule(b.dataset.mod)};
// ---- biểu tượng cho các nút tĩnh ----
$('#undo').innerHTML=icon('undo');$('#redo').innerHTML=icon('redo');$('#thm').innerHTML=icon('theme');
$('#exportBtn').innerHTML=icon('code')+'<span>Xuất TikZ</span>';$('#exportBtn').onclick=()=>openTikz();
$('#algt').innerHTML=icon('book')+'<span>Danh sách</span>';
$('#algt').addEventListener('click',()=>{const on=!$('main').classList.contains('noalg'),b=$('#algt');b.setAttribute('aria-pressed',String(on));b.title=on?'Ẩn danh sách đối tượng':'Hiện danh sách đối tượng'});
// ---- giao diện sáng/tối, nhớ lựa chọn ----
function curTheme(){return document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}
function applyTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('gs_theme',t)}catch(e){}$('#thm').setAttribute('aria-label','Đổi sang giao diện '+(t=='dark'?'sáng':'tối'));R=null;render()}
$('#thm').onclick=()=>applyTheme(curTheme()=='dark'?'light':'dark');
$('#thm').setAttribute('aria-label','Đổi sang giao diện '+(curTheme()=='dark'?'sáng':'tối'));
// ---- thanh công cụ: nhóm + popover ----
const GRP_ID=n=>'tp-'+GR.findIndex(g=>g[0]==n);
$('#tools').innerHTML=GR.map(([n,ks])=>{const id=GRP_ID(n);return`<div class="tgw" data-g="${n}"><button class="tg" aria-haspopup="true" aria-expanded="false" aria-controls="${id}" title="${n}"><span class="tgi">${icon(GRP_ICON[n])}</span><span class="tgn">${GRP_SHORT[n]}</span>${icon('down','caret')}</button><div class="tpop" id="${id}" hidden><div class="tph">${n}</div>${(GSEC[n]||[[null,ks]]).map(([ti,kk])=>`${ti?`<div class="tps">${ti}</div>`:''}<div class="tgrid">${kk.map(k=>`<button class="tool" data-t="${k}" title="${(T[k].h||T[k].l).replace(/"/g,'&quot;')}">${ICONS[k]?icon(k):''}<span class="tn">${T[k].l}</span></button>`).join('')}</div>`).join('')}</div></div>`}).join('');
function closeTools(except){document.querySelectorAll('#tools .tg[aria-expanded=true]').forEach(b=>{if(b===except)return;b.setAttribute('aria-expanded','false');b.parentNode.querySelector('.tpop').hidden=true})}
function toggleTools(b,force){const open=force??b.getAttribute('aria-expanded')!='true';closeTools(open?b:null);b.setAttribute('aria-expanded',String(open));const p=b.parentNode.querySelector('.tpop');p.hidden=!open;
 if(open){const r=p.getBoundingClientRect();if(r.right>innerWidth-8)p.style.left=Math.min(0,innerWidth-8-r.right)+'px';else p.style.left=''}}
$('#tools').addEventListener('click',e=>{const t=e.target.closest('.tool');if(t){setTool(t.dataset.t);closeTools();const g=t.closest('.tgw').querySelector('.tg');g.focus();return}const g=e.target.closest('.tg');if(g)toggleTools(g)});
$('#tools').addEventListener('mouseover',e=>{const g=e.target.closest('.tg');if(g&&document.querySelector('#tools .tg[aria-expanded=true]')&&g.getAttribute('aria-expanded')!='true')toggleTools(g,true)});
document.addEventListener('click',e=>{if(!e.target.closest('#tools'))closeTools()});
document.addEventListener('keydown',e=>{if(e.key=='Escape'){const o=document.querySelector('#tools .tg[aria-expanded=true]');if(o){closeTools();o.focus()}}});
// ---- nhãn công cụ đang chọn và nhóm đang dùng ----
function shellSync(){const k=plm?'PLn':tool,g=GR.find(([n,ks])=>ks.includes(k)),ik=ICONS[k]?k:(g&&GRP_ICON[g[0]])||k;// công cụ bổ sung không có biểu tượng riêng: dùng biểu tượng của nhóm
 document.querySelectorAll('#tools .tgw').forEach(w=>{const on=g&&w.dataset.g==g[0],b=w.querySelector('.tg');b.classList.toggle('has-on',!!on);w.querySelectorAll('.tool').forEach(t=>t.classList.toggle('on',t.dataset.t==k));
  w.querySelector('.tgi').innerHTML=icon(on?ik:GRP_ICON[w.dataset.g])});
 $('#ribic').innerHTML=icon(ik);$('#tcur').innerHTML='<b>'+T[k].l+'</b>'}
{const r0=refresh;refresh=function(){const v=r0.apply(this,arguments);shellSync();return v}}
// ---- khởi động ----
shellNav();
{const h=(location.hash||'').slice(1);if(h&&GS_MODULES.some(m=>m.id==h))showModule(h,false);else showModule('plane',false)}
shellSync();
// ===== Bảng "Đối tượng" và "Trang vẽ" (có chú giải "i" cho từng cài đặt) =====
const fld=(label,help,ctl)=>`<div class="fld"><span class="lb">${label}${help?I(help):''}</span><div class="ctl">${ctl}</div></div>`;
// mở nhóm (details.pg) chứa một ô để đưa con trỏ vào đó
function pgReveal(el){const d=el&&el.closest&&el.closest('details');if(d&&!d.open)d.open=true}

// ===== Nhóm cài đặt có nhãn =====
// Mọi bảng nhiều tuỳ chọn (Đối tượng, Trang vẽ, hộp Xuất TikZ) chia thành nhóm có tên theo chức năng, thay vì một cột dài các dòng na ná nhau.
// Mỗi dòng (.fld) tự xếp vào nhóm theo tên điều khiển của nó (data-k, data-g, data-z…) hoặc khoá trợ giúp; dòng lạ không bị mất (nằm cuối, ngoài nhóm).
// Nhóm gập được (details.pg); trạng thái gập nhớ trong localStorage (gs_pg). Nhóm đang có thiết lập khác mặc định thì tự mở, hoặc hiện chấm khi người dùng đã gập.
const PGS=(()=>{try{const j=JSON.parse(localStorage.getItem('gs_pg')||'{}');return j&&typeof j==='object'?j:{}}catch(e){return{}}})();
function pgSave(){try{localStorage.setItem('gs_pg',JSON.stringify(PGS))}catch(e){}}
const PG_ATTR=[['k',1],['g',1],['z',1],['act',1],['lm',0],['ai',0],['fnact',0],['tzs',0],['tzstep',0]];
const PG_SEL=PG_ATTR.map(a=>'[data-'+a[0]+']').join(',');
// [khoá điều khiển, khoá trợ giúp] của một dòng
function pgTok(el){const c=el.querySelector(PG_SEL);let key='';if(c)for(const[a,v]of PG_ATTR)if(c.dataset[a]!==undefined){key=a+(v?':'+c.dataset[a]:'');break}
 const ib=el.querySelector('.lb [data-help]');return[key,ib?ib.getAttribute('data-help'):'']}
// tách chuỗi HTML các dòng thành: đầu (.pn, .recbar), các nhóm, phần còn lại, đuôi (hàng nút Xoá)
function pgSplit(html,R){const T=document.createElement('template');T.innerHTML=html;
 const B={},head=[],tail=[],rest=[];let last=null;for(const g of R.groups)B[g.id]=[];
 for(const n of [...T.content.childNodes]){
  if(n.nodeType!==1){if(n.nodeType===3&&!n.textContent.trim())continue;(last?B[last]:rest).push(n);continue}
  const cl=n.classList;
  if(cl.contains('pn')||cl.contains('recbar')){head.push(n);continue}
  if(cl.contains('row')&&!n.querySelector('.fld')){tail.push(n);continue}
  if(cl.contains('fld')){const[k,hp]=pgTok(n),id=R.map[k]||R.map[hp]||null;if(id&&B[id]){B[id].push(n);last=id}else{rest.push(n);last=null}continue}
  (last?B[last]:rest).push(n)}   // chú thích, ô thông báo đi cùng dòng đứng trước nó
 return{B,head,tail,rest}}
const pgSer=a=>a.map(n=>n.nodeType===1?n.outerHTML:esc(n.textContent)).join('');
// nhóm gập được (bảng bên phải)
function pgroup(scope,html,R){const{B,head,tail,rest}=pgSplit(html,R);let out=pgSer(head);
 for(const g of R.groups){const a=B[g.id];if(!a.length)continue;
  const key=scope+'.'+g.id,has=!!(g.auto&&g.auto(a)),st=PGS[key],open=st===undefined?!!(g.open||has):!!st;
  out+=`<details class="pg" data-pg="${key}"${has?' data-has="1"':''}${open?' open':''}><summary><span class="pgw"><span class="pgt">${g.t}</span>${has?'<i class="pgdot" title="Có thiết lập trong nhóm này" aria-label="có thiết lập"></i>':''}<small>${g.n||''}</small></span></summary><div class="pgb">${pgSer(a)}</div></details>`}
 return out+pgSer(rest)+pgSer(tail)}
// mục nhỏ có tên, không gập (trong các nhóm đã gập được ở hộp Xuất TikZ)
function pgsub(html,R){const{B,head,tail,rest}=pgSplit(html,R);let out=pgSer(head);
 for(const g of R.groups){const a=B[g.id];if(a.length)out+=`<section class="pgs" aria-label="${g.t}"><h5 class="pgsh">${g.t}</h5>${pgSer(a)}</section>`}
 return out+pgSer(rest)+pgSer(tail)}
// ghi nhớ trạng thái gập (bấm vào tiêu đề: trạng thái mới = ngược với hiện tại vì trình duyệt đổi sau khi xử lý xong)
addEventListener('click',e=>{const s=e.target&&e.target.closest&&e.target.closest('details.pg>summary');if(!s)return;const d=s.parentNode;PGS[d.dataset.pg]=d.open?0:1;pgSave()},true);
const PG_OBJ={groups:[
 {id:'par',t:'Thông số',n:'giá trị tạo nên đối tượng',open:1},
 {id:'lab',t:'Nhãn',n:'tên, vị trí, màu chữ',open:1},
 {id:'sty',t:'Nét và màu',n:'vai trò, màu, độ dày',open:1},
 {id:'pt',t:'Chấm điểm',n:'hình, cỡ, màu, viền',open:1},
 {id:'fil',t:'Tô màu',n:'độ đậm, màu tô, mẫu gạch',open:1},
 {id:'mk',t:'Ký hiệu',n:'bằng nhau, song song',open:1},
 {id:'drop',t:'Đường gióng',n:'xuống trục toạ độ',open:0,auto:a=>a.some(n=>{const s=n.querySelector('[data-k=pj]');return s&&s.value&&s.value!=='none'})},
 {id:'cond',t:'Điều kiện hiển thị',n:'theo tham số',open:0,auto:a=>a.some(n=>{const i=n.querySelector('[data-k=cond]');return i&&i.value.trim()})}],
 map:{'k:op':'par','k:n':'par','k:t0':'par','k:t1':'par',ai:'par','k:am':'par','k:ar':'par','k:dom':'par',fnact:'par','k:xa':'par',
  'k:lt':'lab','k:ls':'lab',lm:'lab','k:lc':'lab','k:lp':'lab','k:lo':'lab',
  'k:role':'sty','k:c':'sty','k:w':'sty','k:d':'sty',
  'k:pf':'pt','k:pk':'pt','k:pc':'pt','k:sz':'pt','k:psh':'pt',
  'k:fo':'fil','k:fc':'fil','k:fm':'fil','k:inv':'fil','k:hs':'fil','k:ha':'fil','k:hw':'fil','k:sy':'fil','iq.fm':'fil','iq.inv':'fil',
  'k:tk':'mk','k:pm':'mk','k:pj':'drop','k:pjl':'drop','k:pjx':'drop','k:cond':'cond','p.label':'lab'}};
const PG_SET={groups:[
 {id:'ax',t:'Hệ trục và lưới',n:'hiện trên trang vẽ',open:1},
 {id:'pt',t:'Điểm và số',n:'màu, bắt lưới, làm tròn',open:1},
 {id:'lp',t:'Miền nghiệm',n:'quy hoạch tuyến tính',open:0,auto:()=>!!G.sol}],
 map:{'g:grid':'ax','g:axes':'ax','g:nums':'ax','g:pi':'ax',tzs:'ax','g:ptdep':'pt','g:snap':'pt','g:dec':'pt','g:sol':'lp','g:solc':'lp','g:solo':'lp','g:sole':'lp','g:sold':'lp','act:lppreset':'lp'}};
const PG_TZ_SIZE={groups:[{id:'sz',t:'Cỡ hình'},{id:'tx',t:'Chữ, nét, điểm'}],
 map:{'z:mode':'sz','z:size':'sz','z:fit':'sz','z:font':'tx','z:lw':'tx','z:pt':'tx'}};
const PG_TZ_AXES={groups:[{id:'ax',t:'Hệ trục'},{id:'gr',t:'Lưới'},{id:'tk',t:'Vạch chia và số'},{id:'win',t:'Cửa sổ nhìn'}],
 map:{'z:axes':'ax','z:arr':'ax','z:xn':'ax','z:anm':'ax','z:grid':'gr','z:gs':'gr','z:nums':'tk','z:xs':'tk',tzstep:'tk','z:xl':'tk','z:tkd':'tk','z:pi':'tk','z:dsep':'tk',
  'z:quad':'win','z:win':'win','z:x0':'win','z:x1':'win','z:y0':'win','z:y1':'win'}};
const PG_TZ_OUT={groups:[{id:'file',t:'Tệp xuất'},{id:'comp',t:'Biên dịch và mã'},{id:'view',t:'Xem trước'}],
 map:{'z:wrap':'file','z:tbstyle':'file','z:docpt':'file','z:cap':'file','z:lab':'file','z:tfont':'comp','z:engine':'comp','z:prec':'comp','z:pv':'view'}};
// ghi chú dưới "Vẽ hệ trục" của hình xuất: nói rõ độc lập với trục trên trang vẽ, và đang tự theo hình hay do người dùng chọn
function tzAxNote(){return`<p class="tznote">${TZ._axSet?'Bạn đã tự chọn. ':'Tự theo hình: có đồ thị thì bật, không có thì tắt. '}Chỉ áp dụng cho hình xuất, độc lập với hệ trục trên trang vẽ.${TZ._axSet?' <button type="button" class="sm" data-axauto="1">Theo hình</button>':''}</p>`}

const roleHex=o=>'#'+themeOf()[ROLES[roleOf(o)].col];
function propsHTML(o){if(msN()>1)return multiHTML(o);const s=o.s,sel=(k,opts,cur)=>`<select data-k="${k}">${opts.map(([v,l])=>`<option value="${v}"${String(cur)==String(v)?' selected':''}>${l}</option>`).join('')}</select>`;
 const rst=(k,on,t='Theo vai trò')=>on?`<button type="button" class="sm" data-reset="${k}" title="Bỏ giá trị riêng${t=='Theo vai trò'?', theo vai trò':''}">${t}</button>`:'';
 const wEff=s.w??+(1.8*ROLES[roleOf(o)].w).toFixed(1);
 let h=`<div class="pn">${esc(o.n)}<span>${TN[o.t]||o.t}${o.v?'':' — không xác định'}</span></div>`;
 if(o.t=='RegOp')h+=fld('Phép toán','p.regop',sel('op',['i','u','d','e','x'].map(k=>[k,rgOpText(o,k)]),s.op||'i'));
 if(o.t!='Call'&&o.t!='RegOp')h+=fld(o.t=='Brace'?'Chữ ghi':o.t=='Dim'?'Số ghi':'Nhãn','p.label',`<input type="text" data-k="lt" value="${esc(s.lt||'')}" placeholder="${esc(o.t=='Dim'?'đo tự động':o.t=='Brace'?'không có':o.n)}" size="8">${o.t=='Brace'?'':`<label class="chk"><input type="checkbox" data-k="ls" ${lab(o)?'checked':''}>Hiện</label>`}`);
 if(isP(o)&&lab(o))h+=lmRow(o);
 if(o.t!='RegOp')h+=fld('Vai trò','p.role',sel('role',Object.entries(ROLES).map(([k,r])=>[k,r.n]),roleOf(o)));
 const PT=isP(o),ps=PT?ptStyle(o):null,hx2=t=>t=='base'?(s.c||roleHex(o)):t=='paper'?'#ffffff':t;
 if(PT){// điểm: màu chấm, viền, màu nhãn là ba thuộc tính riêng (đổi chấm không kéo theo nhãn)
  h+=fld('Màu chấm','p.pfill',`<input type="color" data-k="pf" value="${hx2(ps.fill)}">${rst('pf',s.pf,'Mặc định')}`);
  h+=fld('Viền','p.pborder',`<label class="chk"><input type="checkbox" data-k="pk" ${ps.border?'checked':''}>Có</label><input type="color" data-k="pc" value="${hx2(ps.bc)}" aria-label="Màu viền">${rst('pc',s.pc,'Mặc định')}`);
  h+=fld('Màu nhãn','p.plabel',`<input type="color" data-k="lc" value="${hx2(ps.lc)}">${rst('lc',s.lc,'Mặc định')}`)}
 else if(o.t!='RegOp')h+=fld('Màu','p.color',`<input type="color" data-k="c" value="${s.c||roleHex(o)}">${rst('c',s.c)}`);
 if(o.t!='RegOp')h+=fld('Độ dày','p.width',`<input type="range" data-k="w" min=".5" max="7" step=".1" value="${wEff}"><span class="val">${(+wEff).toFixed(1)}</span>${rst('w',s.w!==undefined)}`);
 if(o.t!='RegOp')h+=fld('Kiểu nét','p.dash',sel('d',[['auto','Theo vai trò'],['','Liền'],['12 6','Đứt dài'],['6 4','Đứt ngắn'],['1.5 5','Chấm'],['10 4 1.5 4','Gạch chấm']],s.d===undefined?'auto':s.d));
 if(isP(o))h+=fld('Cỡ điểm','p.psize',`<input type="range" data-k="sz" min="2" max="9" step=".5" value="${s.sz??3.8}"><span class="val">${(s.sz??3.8).toFixed(1)}</span>`);
 if(isP(o))h+=fld('Đường gióng','p.pdrop',`<select data-k="pj" aria-label="Đường gióng xuống trục">${[['none','Không'],['x','Xuống trục Ox'],['y','Sang trục Oy'],['xy','Cả hai trục']].map(([v,l])=>`<option value="${v}"${(s.pj||'none')==v?' selected':''}>${l}</option>`).join('')}</select>`)+((s.pj&&s.pj!=='none')?fld('Ghi trên trục','',`<label class="chk"><input type="checkbox" data-k="pjl" ${s.pjl?'checked':''}>Có</label>`):'')+((s.pj&&s.pj!=='none'&&s.pjl)?fld('Nhãn trên trục','',`<input type="text" data-k="pjx" value="${esc(s.pjx||'')}" placeholder="x₀" size="4" aria-label="Nhãn trên trục Ox"><input type="text" data-k="pjy" value="${esc(s.pjy||'')}" placeholder="y₀" size="4" aria-label="Nhãn trên trục Oy">`):'');
 if(isP(o))h+=fld('Hình dạng','p.pshape',sel('psh',[['circle','Tròn'],['square','Vuông'],['diamond','Thoi'],['cross','Dấu ×'],['plus','Dấu +']],s.psh||'circle'));
 if(hasFill(o)){const fo0=fillDef(o);h+=fld('Tô màu','p.fill',`<input type="range" data-k="fo" min="0" max=".8" step=".02" value="${s.fo??fo0}"><span class="val">${Math.round((s.fo??fo0)*100)}%</span>`);
  h+=fld('Màu tô','p.fcolor',`<input type="color" data-k="fc" value="${s.fc||s.c||roleHex(o)}">${rst('fc',s.fc)}`)}
 if(o.t=='Fam'){const rg=famRange(byId(o.a[1]),o)||[0,1],g=x=>+(+x).toFixed(4);h+=fld('Số vị trí','p.fam',`<input type="number" data-k="n" min="2" max="200" step="1" value="${s.n||20}" style="width:70px">`)+
   fld('Khoảng chạy','p.famr',`<input type="number" data-k="t0" step="any" value="${g(rg[0])}" style="width:72px" aria-label="Tham số đầu"><span class="val">đến</span><input type="number" data-k="t1" step="any" value="${g(rg[1])}" style="width:72px" aria-label="Tham số cuối">`)}
  if(o.t=='Env')h+=fld('Số điểm vẽ','p.env',sel('n',[[80,'80 (thô)'],[160,'160 (vừa)'],[320,'320 (mịn)']],s.n||160));
  if(o.t=='Seg')h+=fld('Vạch bằng nhau','p.tick',sel('tk',[0,1,2,3].map(n=>[n,n||'không']),s.tk||0))+fld('Mũi tên song song','p.para',sel('pm',[0,1,2].map(n=>[n,n||'không']),s.pm||0));
 for(const[i,l]of(PAR[o.t]||[]))h+=fld(l,'',`<input type="text" data-ai="${i}" value="${esc(o.a[i])}">`);
if(o.t=='Fn')h+=fnPropsHTML(o);if(o.t=='IneqG'||o.t=='Impl')h+=ineqPropsHTML(o);
 if(o.t=='Ang'){h+=fld('Kiểu góc','p.angstyle',sel('am',[['int','Lồi 0–180°'],['ccw','Ngược chiều 0–360°'],['ref','Phản xạ 180–360°']],s.am||'int'));
  h+=fld('Số cung','p.arcs',sel('ar',[1,2,3].map(n=>[n,n]),s.ar||1))}
 h+=fld('Hiển thị khi','p.when',`<input type="text" data-k="cond" value="${esc(s.cond||'')}" placeholder="vd: c hoặc a>2">`);
 return pgroup('o',h,PG_OBJ)+`<div class="row"><button class="danger" data-del="1">Xóa ${esc(o.n)}</button></div>`}
function setHTML(){return pgroup('s',fld('Lưới','g.grid',`<input type="checkbox" data-g="grid" ${G.grid?'checked':''} aria-label="Lưới">`)+fld('Trục tọa độ','g.axes',`<input type="checkbox" data-g="axes" ${G.axes?'checked':''} aria-label="Trục tọa độ">`)
 +fld('Số trên trục','g.nums',`<input type="checkbox" data-g="nums" ${G.nums!==0?'checked':''} aria-label="Số trên trục">`)+fld('Trục x theo π','g.pi',`<input type="checkbox" data-g="pi" ${G.pi?'checked':''} aria-label="Trục x theo π">`)
 +fld('Màu điểm tự do / phụ thuộc','',`<input type="checkbox" data-g="ptdep" ${G.ptdep===0?'':'checked'} aria-label="Điểm tự do màu tím, điểm phụ thuộc màu xám">`)
 +fld('Bước chia x, y','',`<input type="text" inputmode="decimal" data-tzs="xs" value="${TZ.xs>0?TZ.xs:''}" placeholder="tự động" list="tzsteps" style="width:76px;padding-inline:4px" aria-label="Bước chia trục x"><input type="text" inputmode="decimal" data-tzs="ys" value="${TZ.ys>0?TZ.ys:''}" placeholder="tự động" list="tzsteps" style="width:76px;padding-inline:4px" aria-label="Bước chia trục y"><datalist id="tzsteps"><option value="0.5"><option value="1"><option value="2"><option value="5"><option value="10"></datalist>`)
 +fld('Tô miền nghiệm của hệ','g.sol',`<input type="checkbox" data-g="sol" ${G.sol?'checked':''} aria-label="Tô miền nghiệm của hệ">`)
 +fld('Màu, độ đậm miền nghiệm','',`<span style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><input type="color" data-g="solc" value="${G.solc||'#15803d'}" aria-label="Màu miền nghiệm"><input type="range" data-g="solo" min="0.05" max="0.9" step="0.01" value="${G.solo??.16}" aria-label="Độ đậm miền nghiệm" style="width:72px;min-width:0"></span>`)
 +fld('Viền miền nghiệm','',`<input type="checkbox" data-g="sole" ${G.sole?'checked':''} aria-label="Viền miền nghiệm">`)
 +fld('Chỉ vẽ cạnh miền nghiệm','',`<input type="checkbox" data-g="sold" ${G.sold?'checked':''} aria-label="Chỉ vẽ cạnh miền nghiệm">`)
 +fld('Kiểu quy hoạch tuyến tính','',`<button class="sm" type="button" data-act="lppreset" style="white-space:nowrap" title="Tô xám miền nghiệm, chỉ vẽ cạnh, bỏ gạch, thêm đỉnh O, A, B…">Áp dụng kiểu sách</button>`)
 +`<div id="vmsg" style="color:var(--mu);font-size:12px;margin:-2px 0 8px"></div>`
 +fld('Bắt lưới','g.snap',`<input type="checkbox" data-g="snap" ${G.snap?'checked':''} aria-label="Bắt lưới">`)
 +fld('Số thập phân','g.dec',`<select data-g="dec">${[0,1,2,3,4,5,6,8].map(n=>`<option${n==G.dec?' selected':''}>${n}</option>`).join('')}</select>`),PG_SET)}
$('#set').innerHTML=setHTML();
$('#set').oninput=e=>{const k=e.target.dataset.g,t=e.target;if(k){G[k]=t.type=='checkbox'?+t.checked:(t.type=='color'?t.value:+t.value);if(k=='pi'){TZ.pi=G.pi;try{tzSave()}catch(_){}}render()}};
$('#props').oninput=e=>{const t=e.target,k=t.dataset.k;if(!k)return;const os=msObjs();if(!os.length)return;const multi=os.length>1;
 for(const o of os){if(multi&&(k=='lt'||k=='cond'||k=='am'))continue;if(k=='sz'&&!isP(o))continue;if((k=='fo'||k=='fc')&&!hasFill(o)||o.t=='IneqG')continue;
  if(k=='d'&&t.value=='auto')delete o.s.d;else o.s[k]=t.type=='checkbox'?+t.checked:t.type=='range'?+t.value:t.value;
  if(k=='op'&&!RGN[t.value])continue;if(k=='lt'&&!t.value)delete o.s.lt;if(k=='cond'&&!t.value)delete o.s.cond;if(k=='dom'&&!t.value)delete o.s.dom}
 if(k=='am'||k=='n'||k=='t0'||k=='t1')recompute();
 const v=t.parentNode.querySelector('.val');if(v)v.textContent=k=='fo'?Math.round(+t.value*100)+'%':(+t.value).toFixed(1);render()};
$('#props').onchange=e=>{if(e.target.dataset.k){const k=e.target.dataset.k;if(k=='role'||k=='d'||k=='ls'||k=='pj'||k=='pjl'){refresh();commit()}else commitKeep()}else if(e.target.dataset.ai!=null)commitKeep()};
$('#props').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.del){msDelete()}else if(b.dataset.reset){const k=b.dataset.reset;msObjs().forEach(o=>delete o.s[k]);commit()}else if(b.dataset.lm){lmNudge(b.dataset.lm)}};
// ===== Hệ trục, lưới và cửa sổ nhìn cho đồ thị (dùng chung cho mã TikZ và bản xem trước) =====
// Tùy chọn trong TZ: axes (0/1), grid ('none'|'li'|'dot'), win ('auto'|'view'|'custom' + x0,x1,y0,y1),
// xs/ys (bước vạch chia, 0 = tự chọn), gs (bước ô lưới, 0 = tự chọn), pi (nhãn trục x theo π), anm (ghi x, y, O), dsep (',' hoặc '.'),
// quad (góc phần tư: all | q1 | q2 | q3 | q4 | up = I+II | down = III+IV | right = I+IV | left = II+III), nums (ghi số ở vạch chia, mặc định có).
// Số hiển thị: dấu thập phân phẩy theo thói quen sách Việt Nam: 0{,}5.
function niceStep(span,target=8){const raw=span/target,p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p;return(m<=1?1:m<=2?2:m<=5?5:10)*p}
const trimNum=v=>{let s=(+v.toFixed(6)).toString();return s=='-0'?'0':s};
const texNum=(v,ds)=>{const s=trimNum(v);return(ds==','?s.replace('.','{,}'):s)};
const txtNum=(v,ds)=>{const s=trimNum(v);return ds==','?s.replace('.',','):s};
// phân số của v/π với mẫu số ≤ 12, hoặc null
function piFrac(v){const r=v/Math.PI;for(let d=1;d<=12;d++){const n=Math.round(r*d);if(Math.abs(r*d-n)<1e-6){let a=Math.abs(n),b=d;const g=(x,y)=>y?g(y,x%y):x,k=g(a,b)||1;return[Math.sign(n)*(a/k),b/k]}}return null}
function tickTeX(v,pi,ds){if(pi){const f=piFrac(v);if(f){const[n,d]=f,a=Math.abs(n),s=n<0?'-':'';return d==1?(a==1?s+'\\pi':s+a+'\\pi'):(a==1?`${s}\\frac{\\pi}{${d}}`:`${s}\\frac{${a}\\pi}{${d}}`)}}return texNum(v,ds)}
function tickTxt(v,pi,ds){if(pi){const f=piFrac(v);if(f){const[n,d]=f,a=Math.abs(n),s=n<0?'−':'';return d==1?(a==1?s+'π':s+a+'π'):(a==1?`${s}π/${d}`:`${s}${a}π/${d}`)}}return txtNum(v,ds).replace('-','−')}
// ===== Góc phần tư =====
// all: cả bốn góc · q1..q4: một góc phần tư · up: I+II (nửa trên) · down: III+IV (nửa dưới) · right: I+IV (nửa phải) · left: II+III (nửa trái)
// Mũi tên luôn ở đầu DƯƠNG của mỗi trục (x sang phải, y lên trên); phía không thuộc phần hiển thị chỉ còn một đoạn nhô nhỏ qua gốc O.
function quadFlags(q){const F={all:[1,1,1,1],q1:[1,0,1,0],q2:[0,1,1,0],q3:[0,1,0,1],q4:[1,0,0,1],up:[1,1,1,0],down:[1,1,0,1],right:[1,0,1,1],left:[0,1,1,1]}[q]||[1,1,1,1];
 return{xp:F[0],xn:F[1],yp:F[2],yn:F[3],all:F.every(Boolean),q:F.every(Boolean)?'all':q}}
// Cắt cửa sổ b theo phần hiển thị: nửa trục có nội dung giữ phần có thật (không có thì lấy nửa cỡ hình), nửa trục bị loại chỉ chừa đoạn nhô 0,55 bước chia
function quadClamp(b,op){const q=quadFlags(op.quad);if(q.all)return b;
 const sp=Math.max(b.x1-b.x0,b.y1-b.y0,1),pe=hi=>hi>1e-9?hi:Math.max(sp/2,1),ne=lo=>lo<-1e-9?lo:-Math.max(sp/2,1);
 let lx=q.xn?ne(b.x0):0,hx=q.xp?pe(b.x1):0,ly=q.yn?ne(b.y0):0,hy=q.yp?pe(b.y1):0;
 const sx=op.xs>0?op.xs:op.pi?Math.PI/2:niceStep(hx-lx),sy=op.ys>0?op.ys:niceStep(hy-ly);
 const cx0=lx,cx1=hx,cy0=ly,cy1=hy;// khung NỘI DUNG: đúng phần góc phần tư được chọn (đoạn nhô của trục không chứa nội dung)
 if(!q.xn)lx=-.55*sx;if(!q.xp)hx=.55*sx;if(!q.yn)ly=-.55*sy;if(!q.yp)hy=.55*sy;
 return{x0:lx,x1:hx,y0:ly,y1:hy,sx,sy,cx0,cx1,cy0,cy1}}
// ===== Cửa sổ thông minh cho đồ thị hàm số (như GeoGebra / Desmos tự căn khung) =====
// Không phụ thuộc độ phóng của canvas: lấy các điểm đặc trưng gần gốc (nghiệm, cực trị, giao trục Oy), nới ra một khoảng, làm tròn "đẹp".
// Trục x: gồm gốc và tối đa 8 điểm đặc trưng gần gốc nhất (sin x → khoảng [−2π; 2π]); trục y: theo giá trị tại các điểm đặc trưng, nếu không có thì theo phân vị của đồ thị.
function smartWindow(fns,fx){const F=[],pts=[[0,0]];
 for(const f of fns){const y0=fnVal(f,0);if(Number.isFinite(y0)&&Math.abs(y0)<1e4)F.push([0,y0]);
  for(const x of fnRoots(f,-30,30))F.push([x,0]);// nghiệm: y = 0 (một điểm gián đoạn như 1/x đổi dấu nhưng KHÔNG phải nghiệm)
  for(const x of fnExt(f,-30,30)){const y=fnVal(f,x),d=1e-3*Math.max(1,Math.abs(x)),a=fnVal(f,x-d),b=fnVal(f,x+d);// cực trị THẬT: lớn (hoặc nhỏ) hơn cả hai lân cận; loại điểm giả sát tiệm cận
   if(Number.isFinite(y)&&Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(y)<1e4&&((y>=a&&y>=b)||(y<=a&&y<=b)))F.push([x,y])}}
 const near=F.slice().sort((a,b)=>Math.abs(a[0])-Math.abs(b[0])).slice(0,8),xs=[0,...near.map(p=>p[0])];
 let lo=Math.min(...xs),hi=Math.max(...xs);if(hi-lo<2.5){const c=(lo+hi)/2;lo=Math.min(lo,c-1.5);hi=Math.max(hi,c+1.5)}
 const pad=Math.max(.35*(hi-lo),1);let x0=lo-pad,x1=hi+pad;const sxn=x1-x0<=16?1:x1-x0<=40?2:niceStep((x1-x0)/8);x0=Math.floor(x0/sxn+1e-9)*sxn;x1=Math.ceil(x1/sxn-1e-9)*sxn;if(fx){x0=fx[0];x1=fx[1]}
 // trục y
 const ys=[];for(let i=0;i<=300;i++){const x=x0+(x1-x0)*i/300;for(const f of fns){const y=fnVal(f,x);if(Number.isFinite(y)&&Math.abs(y)<1e6)ys.push(y)}}ys.sort((a,b)=>a-b);
 const pc=q=>ys.length?ys[Math.min(ys.length-1,Math.max(0,Math.floor(q*(ys.length-1))))]:0,L=2*Math.max(1,Math.abs(pc(.9)),Math.abs(pc(.1)))+1,fy=[0,...near.map(p=>p[1]).filter(v=>Math.abs(v)<=L)],fy0=Math.min(...fy),fy1=Math.max(...fy);let y0=fy0,y1=fy1;// điểm đặc trưng quá cao so với phần lớn đồ thị (sát tiệm cận) không kéo khung y
 if(fy1-fy0>=1e-9){const sp=fy1-fy0;y0=fy0-.45*sp;y1=fy1+.45*sp}else{/* phân vị hẹp: hàm có tiệm cận (1/x) không kéo khung ra xa */const a=Math.min(pc(.12),0),b=Math.max(pc(.88),0);const sp=Math.max(b-a,1);y0=a-.08*sp;y1=b+.08*sp}
 if(y1-y0<2){const c=(y0+y1)/2;y0=c-1;y1=c+1}
 // tỉ lệ khung hợp lý: không quá cao hoặc quá bẹt so với trục x
 let w=x1-x0,h=y1-y0;if(h/w>1.8){const t=(h/1.8-w)/2;x0-=t;x1+=t}else if(h/w<.4){const t=(w*.4-h)/2;y0-=t;y1+=t}
 const syn=y1-y0<=14?1:y1-y0<=40?2:niceStep((y1-y0)/8);y0=Math.floor(y0/syn+1e-9)*syn;y1=Math.ceil(y1/syn-1e-9)*syn;if(!fx){x0=Math.floor(x0+1e-9);x1=Math.ceil(x1-1e-9)}
 return{x0,x1,y0,y1}}
// Cửa sổ nhìn để xuất
function tzWindow(op){op=op||TZ;const w=op.win;let b;
 if(w=='custom'&&[op.x0,op.x1,op.y0,op.y1].every(Number.isFinite)&&op.x1>op.x0&&op.y1>op.y0)b={x0:op.x0,x1:op.x1,y0:op.y0,y1:op.y1};
 else if(w=='view'){const v=box();b={x0:v.x0,x1:v.x1,y0:v.y0,y1:v.y1}}
 else{b=cboxObjs();const vis=o=>o.v&&o.s.sh!==0,un=(a,c)=>({x0:Math.min(a.x0,c.x0),x1:Math.max(a.x1,c.x1),y0:Math.min(a.y0,c.y0),y1:Math.max(a.y1,c.y1)}),
   fns=objs.filter(o=>o.t=='Fn'&&vis(o)),hasFn=objs.some(o=>(o.t=='Fn'||o.t=='Ineq'||o.t=='Sys'||o.t=='Curve'||o.t=='IneqG'||o.t=='Impl')&&vis(o)),
   special=objs.some(o=>['Ineq','Sys','IneqG','Impl','Curve','FCalc','Fam','Env','Locus','RegOp'].includes(o.t)&&vis(o));
  // chỉ có hàm số (cùng điểm, đường tròn, đa giác): khung tự căn theo đồ thị, không theo độ phóng của khung vẽ; có vùng, đường cong, tích phân… thì như cũ: gộp thêm vùng nhìn
  if(fns.length&&!special){const sw=smartWindow(fns,op.pi?[-2*Math.PI,2*Math.PI]:null),hasPts=objs.some(o=>o.t!='Fn'&&vis(o)&&(isP(o)||isC(o)||o.t=='Poly'));b=hasPts?un(b,sw):sw}
  else if(hasFn)b=un(b,box());
  if(op.axes){const mx=.06*(b.x1-b.x0),my=.06*(b.y1-b.y0);b={x0:Math.min(b.x0,-mx),x1:Math.max(b.x1,mx),y0:Math.min(b.y0,-my),y1:Math.max(b.y1,my)}}}
 return op.axes?quadClamp(b,op):b}
const cbox=op=>tzWindow(op);
// Hình học của hệ trục (dùng chung cho TikZ và bản xem trước): vạch chia, vị trí hai trục, lưới ô vuông, vị trí chữ O
// Lưới "ô li": vạch lưới mịn hơn vạch nhãn khi bước nhãn là 2 hoặc 5 (ô vuông đơn vị), và chỉ phủ phần góc phần tư được chọn
// sc = số đơn vị trên mỗi cm giấy (nếu biết): bước nhãn luôn đủ lớn để số không chen nhau (≥ 0,95 cm theo trục x, ≥ 0,6 cm theo trục y), trừ khi thầy tự đặt bước
const stepUp=m=>{const p=Math.pow(10,Math.floor(Math.log10(m))),r=m/p;return(r<=1+1e-9?1:r<=2?2:r<=5?5:10)*p};
/* nhãn π: bước tự nới (π/2, π, 2π…) để hai nhãn liền nhau cách ≥ 1,15 cm; trục không bao giờ trống số */
const piStepSc=sc=>{const P=Math.PI;if(!sc)return P/2;for(const m of [.5,1,2,4,5,10])if(m*P/sc>=1.15)return m*P;return 10*P};
/* chữ O ở gốc: chọn góc không có đường cong của hàm số đi xuyên qua (ưu tiên góc dưới-trái như cũ) */
const oCorner=sc=>{const D='north east';if(!sc)return D;const fs=objs.filter(o=>o.t=='Fn'&&o.v&&o.s.sh!==0);if(!fs.length)return D;
 const d=.34*sc,hit=(sx,sy)=>fs.some(f=>{for(let i=3;i<=12;i++){const x=sx*d*i/12,y=fnVal(f,x);if(Number.isFinite(y)&&y*sy>=-.05*d&&y*sy<=1.15*d)return true}return false});
 for(const[a,sx,sy]of[['north east',-1,-1],['north west',1,-1],['south east',-1,1],['south west',1,1]])if(!hit(sx,sy))return a;return D};
const hasTick=(lo,hi,st)=>Math.floor(hi/st+1e-9)>=1||Math.ceil(lo/st-1e-9)<=-1;
function tzAxes(b,op,sc){const q=quadFlags(op.quad),fit=(st,min)=>sc&&!(op.xs>0||op.ys>0)&&st<min?stepUp(min):st,
  sx=op.pi?piStepSc(sc):fit(b.sx||(op.xs>0&&(b.x1-b.x0)/op.xs<=250?op.xs:niceStep(b.x1-b.x0)),.95*(sc||0)),sy0=fit(b.sy||(op.ys>0&&(b.y1-b.y0)/op.ys<=250?op.ys:niceStep(b.y1-b.y0)),.6*(sc||0)),sy=hasTick(b.y0,b.y1,sy0)?sy0:niceStep(b.y1-b.y0,4),
  ticks=(lo,hi,st)=>{const o=[];for(let k=Math.ceil(lo/st-1e-9);k<=Math.floor(hi/st+1e-9);k++)if(k!=0)o.push(k*st);return o},
  fine=st=>{if(op.gs>0)return op.gs;if(st<1-1e-9)return st;const p=Math.pow(10,Math.floor(Math.log10(st))),m=Math.round(st/p);return m==2?st/2:m==5?st/5:st},
  lines=(lo,hi,st)=>{const o=[];for(let k=Math.ceil(lo/st-1e-9);k<=Math.floor(hi/st+1e-9);k++)o.push(+(k*st).toFixed(10));return o},
  ax=Math.min(Math.max(0,b.y0),b.y1),ay=Math.min(Math.max(0,b.x0),b.x1),
  gx0=q.xn?b.x0:0,gx1=q.xp?b.x1:0,gy0=q.yn?b.y0:0,gy1=q.yp?b.y1:0,
  oa=q.all?oCorner(sc):({q1:'north east',q2:'north west',q3:'south west',q4:'south east'}[q.q]||'north east');
 const tx=ticks(b.x0,b.x1,sx),ty=ticks(b.y0,b.y1,sy),kx=Math.max(1,Math.round(op.xl||1)),ky=Math.max(1,Math.round(op.yl||1)),lk=(arr,st,k)=>k<=1?arr:arr.filter(v=>Math.abs(Math.round(v/st))%k===0);
 return{sx,sy,tx,ty,lx:lk(tx,sx,kx).filter(v=>!pjHide().X.has(+v.toFixed(9))),ly:lk(ty,sy,ky).filter(v=>!pjHide().Y.has(+v.toFixed(9))),ax,ay,org:ax==0&&ay==0,q,oa,nums:op.nums!==0&&op.nums!==false,
  gxs:lines(gx0,gx1,fine(sx)),gys:lines(gy0,gy1,fine(sy)),gx0,gx1,gy0,gy1}}
// ---- TikZ ----
function tikzAxes(b,op,F,ptU){const BS=String.fromCharCode(92),A=tzAxes(b,op,ptU(28.45274)),P=(x,y)=>`(${F(x)},${F(y)})`,tl=ptU(op.tkl>0?op.tkl:2.6),ex=ptU(9),ds=op.dsep,out=[],AR=op.arr||'->',aro=AR==='-'?'':', '+AR,tkd=op.tkd||'both';
 out.push('% Hệ trục');
 if(op.grid=='li'&&(A.gxs.length||A.gys.length))out.push(`${BS}draw[gs-grid] ${A.gxs.map(x=>`${P(x,A.gy0)} -- ${P(x,A.gy1)}`).join(' ')} ${A.gys.map(y=>`${P(A.gx0,y)} -- ${P(A.gx1,y)}`).join(' ')};`);
 else if(op.grid=='dot'&&A.gxs.length&&A.gys.length)out.push(`${BS}foreach ${BS}gx in {${A.gxs.map(F).join(',')}} {${BS}foreach ${BS}gy in {${A.gys.map(F).join(',')}} {${BS}fill[gs-gridpt] (${BS}gx,${BS}gy) circle (0.6pt);}}`);
 // hai trục: mũi tên ở đầu dương; tên trục x, y đặt ngay sau mũi tên, trên đúng đường trục (không phải tại điểm (1; 0) hay (0; 1))
 out.push(`${BS}draw[gs-axis${aro}] ${P(b.x0,A.ax)} -- ${P(b.x1+ex,A.ax)}${op.anm?` node[anchor=west, inner sep=2pt, font=${BS}small] {${lblMath(op.xn||'x')}}`:''};`);
 out.push(`${BS}draw[gs-axis${aro}] ${P(A.ay,b.y0)} -- ${P(A.ay,b.y1+ex)}${op.anm?` node[anchor=south, inner sep=2pt, font=${BS}small] {${lblMath(op.yn||'y')}}`:''};`);
 if(A.tx.length&&tkd!=='none')out.push(`${BS}draw[gs-axis] ${A.tx.map(v=>`${P(v,A.ax-(tkd==='in'?0:tl))} -- ${P(v,A.ax+(tkd==='out'?0:tl))}`).join(' ')};`);
 if(A.ty.length&&tkd!=='none')out.push(`${BS}draw[gs-axis] ${A.ty.map(v=>`${P(A.ay-(tkd==='in'?0:tl),v)} -- ${P(A.ay+(tkd==='out'?0:tl),v)}`).join(' ')};`);
 if(A.nums){A.lx.forEach(v=>out.push(`${BS}node[anchor=north, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(v,A.ax-tl)} {$${tickTeX(v,op.pi,ds)}$};`));
  A.ly.forEach(v=>out.push(`${BS}node[anchor=east, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(A.ay-tl,v)} {$${tickTeX(v,false,ds)}$};`))}
 if(op.anm&&A.org&&!orgNamed()&&(op.onm??'O')!=='')out.push(`${BS}node[anchor=${A.oa}, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(0,0)} {${lblMath(op.onm??'O')}};`);
 return out}
// ---- SVG xem trước (màu theo giao diện xuất, nền trắng) ----
function svgAxes(X,Y,b,op,sz,u,Z){const A=tzAxes(b,op,1/u),th=themeOf(op),ink='#'+th.ink,gr='#'+th.gr,f=n=>n.toFixed(2),ds=op.dsep,pt=Z/28.45274,tl=(op.tkl>0?op.tkl:2.6)*pt,ex=9*pt,fs=sz.fs;let g='',a='',t='';const tkd=op.tkd||'both';
 if(op.grid=='li')g+=`<path d="${A.gxs.map(x=>`M${f(X(x))} ${f(Y(A.gy0))}V${f(Y(A.gy1))}`).join('')}${A.gys.map(y=>`M${f(X(A.gx0))} ${f(Y(y))}H${f(X(A.gx1))}`).join('')}" stroke="${gr}" stroke-width="${f(.18*op.lw*sz.K*pt)}" fill="none"/>`;
 else if(op.grid=='dot')for(const x of A.gxs)for(const y of A.gys)g+=`<circle cx="${f(X(x))}" cy="${f(Y(y))}" r="${f(.6*pt)}" fill="${gr}"/>`;
 const sw=f(.38*op.lw*sz.K*pt),ar=(x1,y1,x2,y2)=>{const an=Math.atan2(y2-y1,x2-x1),L=5.5*pt*sz.K,W=2.2*pt*sz.K;return`<path d="M${f(x2)} ${f(y2)}L${f(x2-L*Math.cos(an)+W*Math.sin(an))} ${f(y2-L*Math.sin(an)-W*Math.cos(an))}L${f(x2-L*Math.cos(an)-W*Math.sin(an))} ${f(y2-L*Math.sin(an)+W*Math.cos(an))}Z" fill="${ink}"/>`};
 const xa=[X(b.x0),Y(A.ax),X(b.x1)+ex,Y(A.ax)],ya=[X(A.ay),Y(b.y0),X(A.ay),Y(b.y1)-ex];
 a+=`<path d="M${f(xa[0])} ${f(xa[1])}L${f(xa[2])} ${f(xa[3])}M${f(ya[0])} ${f(ya[1])}L${f(ya[2])} ${f(ya[3])}${tkd==='none'?'':A.tx.map(v=>`M${f(X(v))} ${f(Y(A.ax)-(tkd==='out'?0:tl))}V${f(Y(A.ax)+(tkd==='in'?0:tl))}`).join('')}${tkd==='none'?'':A.ty.map(v=>`M${f(X(A.ay)-(tkd==='in'?0:tl))} ${f(Y(v))}H${f(X(A.ay)+(tkd==='out'?0:tl))}`).join('')}" stroke="${ink}" stroke-width="${sw}" fill="none"/>`+((op.arr||'->')==='-'?'':ar(xa[0],xa[1],xa[2],xa[3])+ar(ya[0],ya[1],ya[2],ya[3]));
 const tx=(s,x,y,an,bl)=>`<text class="t tk" x="${f(x)}" y="${f(y)}" text-anchor="${an}" dominant-baseline="${bl}" fill="${ink}" style="font-size:${fs}px;font-style:normal;font-family:var(--f-serif)">${s}</text>`;
 if(A.nums){for(const v of A.lx)t+=tx(tickTxt(v,op.pi,ds),X(v),Y(A.ax)+tl+2*pt,'middle','hanging');for(const v of A.ly)t+=tx(tickTxt(v,false,ds),X(A.ay)-tl-2*pt,Y(v),'end','central')}
 if(op.anm){t+=tx(lblSvg(op.xn||'x'),xa[2]+2*pt,xa[3],'start','central')+tx(lblSvg(op.yn||'y'),ya[2],ya[3]-2*pt,'middle','auto');
  if(A.org&&!orgNamed()&&(op.onm??'O')!==''){const oa=A.oa,dx=oa.includes('east')?-1:1,dy=oa.includes('north')?1:-1;t+=tx(esc(op.onm??'O'),X(0)+dx*(tl+2*pt),Y(0)+dy*(tl+2*pt),dx<0?'end':'start',dy>0?'hanging':'auto')}}
 return{g,a,t}}
// ===== Dựng cảnh 2D từ mô hình 3D: nét liền/đứt đã tách, tô thiết diện, dấu góc, nhãn =====
// spGeom(D) → {S,F,FP,pts,segs,fills,marks,b}: chỉ hình học (đơn vị mô hình); spPlaceLabels(G,ctx) đặt nhãn theo cm.
function spGeom(D){D=D||SPD;const C=spCompute(D),S=C.S,FP=C.FP,F=spFrame(D.view,D.preset),v=F.v,Q=p=>spProj(F,p),G={S,F,FP,pts:[],segs:[],fills:[],marks:[],items:D.items};
 G.arcs=[];G.cur=[];const cs=S.order.length?v3.cen(S.order.map(n=>S.verts[n])):[0,0,0],c2=Q(cs);G.c2=c2;
 const pcs=(a,b)=>spPieces(FP,a,b,v).map(p=>({a:Q(p.a),b:Q(p.b),hidden:p.hidden}));
 const addSeg=(a,b,role,kind,ref)=>G.segs.push({pieces:pcs(a,b),role,kind,ref});
 // dấu góc vuông tại r.p giữa hai tia r.p→r.a và r.p→r.b; cung góc r.deg độ giữa hai tia đó
 const raMark=(r,it)=>{const a=v3.sub(r.a,r.p),b=v3.sub(r.b,r.p),s=.14*Math.min(v3.len(a),v3.len(b)),ea=v3.mul(v3.norm(a),s),eb=v3.mul(v3.norm(b),s),p1=v3.add(r.p,ea),p2=v3.add(p1,eb),p3=v3.add(r.p,eb);
  G.marks.push({pieces:[...pcs(p1,p2),...pcs(p2,p3)],role:it.role,item:it.id})};
 const arcMark=(r,it)=>{const a=v3.sub(r.a,r.p),b=v3.sub(r.b,r.p),rad=.2*Math.min(v3.len(a),v3.len(b)),ea=v3.norm(a);let eb=v3.sub(v3.norm(b),v3.mul(ea,v3.dot(v3.norm(b),ea)));eb=v3.norm(eb);const th=r.deg*D2R,N=Math.max(6,Math.ceil(r.deg/6)),pp=[];
  for(let i=0;i<=N;i++){const t=th*i/N;pp.push(v3.add(r.p,v3.add(v3.mul(ea,rad*Math.cos(t)),v3.mul(eb,rad*Math.sin(t)))))}
  const ps=[];for(let i=0;i<N;i++)ps.push(...pcs(pp[i],pp[i+1]));G.marks.push({pieces:ps,role:it.role,item:it.id,arc:1})};
 for(const n of S.order)G.pts.push({n,p:S.verts[n],q:Q(S.verts[n]),vertex:1,lab:D.opt.vlab?1:0,hid:spHidden(FP,S.verts[n],v),nodot:S.nodot&&S.nodot.includes(n)?1:0});
 for(const[a,b]of S.edges)addSeg(S.verts[a],S.verts[b],'de','edge',[a,b]);
 for(const it of D.items){if(it.err||!it.sh||!it.r)continue;const c=it.c,r=it.r;
  switch(c.kind){
   case'pt':G.pts.push({n:it.n,p:r.p,q:Q(r.p),vertex:0,lab:D.opt.ulab&&it.lab?1:0,hid:spHidden(FP,r.p,v),item:it.id});break;
   case'seg':addSeg(r.a,r.b,it.role,'seg',it.id);break;
   case'poly':for(let i=0;i<r.pts.length;i++)addSeg(r.pts[i],r.pts[(i+1)%r.pts.length],it.role,'seg',it.id);break;
   case'sec':{const P=r.poly;if(D.opt.fill)G.fills.push({poly:P.map(Q),role:it.role,item:it.id});for(let i=0;i<P.length;i++)addSeg(P[i],P[(i+1)%P.length],it.role,'sec',it.id);break}
   case'line':addSeg(r.a,r.b,it.role,'seg',it.id);break;
   case'plane':{const P=r.poly;if(D.opt.fill)G.fills.push({poly:P.map(Q),role:it.role,item:it.id});for(let i=0;i<P.length;i++)addSeg(P[i],P[(i+1)%P.length],it.role,'seg',it.id);break}
   case'curve':{for(const pl of r.curves||[]){const ps=[];for(let i=0;i+1<pl.length;i++)ps.push(...pcs(pl[i],pl[i+1]));const runs=[];for(const q of ps){const L=runs[runs.length-1];if(L&&L.hidden==q.hidden)L.pts.push(q.b);else runs.push({hidden:q.hidden,pts:[q.a,q.b]})}G.cur.push({runs,role:it.role,item:it.id});}if(D.opt.fill&&r.fillpoly)G.fills.push({poly:r.fillpoly.map(Q),role:it.role,item:it.id});for(const pg of r.polys||[])for(let i=0;i<pg.length;i++)addSeg(pg[i],pg[(i+1)%pg.length],it.role,'seg',it.id);break}
case'vec':{addSeg(r.a,r.b,it.role,'seg',it.id);const A2=Q(r.a),B2=Q(r.b),dx=B2[0]-A2[0],dy=B2[1]-A2[1],L=Math.hypot(dx,dy);if(L>1e-9){const ux=dx/L,uy=dy/L,h=Math.min(.35,L*.4),bb=s=>[B2[0]-h*(ux*Math.cos(s)-uy*Math.sin(s)),B2[1]-h*(ux*Math.sin(s)+uy*Math.cos(s))];G.marks.push({pieces:[{a:B2,b:bb(.4),hidden:false},{a:B2,b:bb(-.4),hidden:false}],role:it.role,item:it.id})}break}
case'round':spRound(G,r,it);break;case'solid':for(const[a,b]of r.edges)addSeg(r.verts[a],r.verts[b],it.role,'edge',it.id);break;case'ra':raMark(r,it);break;
   case'ang':arcMark(r,it);break;
  }
  // phần vẽ thêm của phép dựng: đoạn (có thể có role riêng), dấu vuông góc, cung góc, điểm phụ chưa có sẵn trên hình
  for(const s of r.segs||[])addSeg(s.a,s.b,s.role||it.role,'seg',it.id);
  for(const m of r.ras||[])raMark(m,it);
  if(r.arc)arcMark(r.arc,it);
  for(const x of it.auxPts||[])if(!x.dup)G.pts.push({n:x.n,p:x.p,q:Q(x.p),vertex:0,lab:D.opt.ulab&&it.lab?1:0,hid:spHidden(FP,x.p,v),item:it.id})}
 if(S.axes)spAxes(G,S.axes,Q);
 // khung bao
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;const up=q=>{x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])};
 for(const p of G.pts)up(p.q);for(const s of G.segs)for(const pc of s.pieces){up(pc.a);up(pc.b)}for(const m of G.marks)for(const pc of m.pieces){up(pc.a);up(pc.b)}for(const a of G.arcs)for(const z of a.bz)for(const q of z)up(q);for(const k of G.cur)for(const rn of k.runs)for(const q of rn.pts)up(q);if(G.axes)for(const l of G.axes.lines){up(l.a2);up(l.b2)}
 G.b=x0>x1?{x0:-1,x1:1,y0:-1,y1:1}:{x0,x1,y0,y1};return G}
// đặt nhãn điểm; ctx={u: cm trên 1 đơn vị mô hình, fpt: cỡ chữ pt, discR: bán kính chấm (cm)}; lưu vào pt.lbl={x,y,w,h} (đơn vị mô hình)
function spPlaceLabels(G,ctx){if(G.axes)spPlaceAxes(G,ctx);const u=ctx.u,fpt=ctx.fpt,h=lpTextH(fpt),sep=(ctx.sep??1.5)*PTCM,dr=ctx.discR,S=q=>[q[0]*u,q[1]*u];
 const c={discs:[],rects:[],placed:[],lines:[],bx:{x0:(G.b.x0-.3)*u,x1:(G.b.x1+.3)*u,y0:(G.b.y0-.3)*u,y1:(G.b.y1+.3)*u}};
 for(const p of G.pts)c.discs.push({c:S(p.q),r:dr});
 for(const sgs of [G.segs,G.marks])for(const s of sgs)for(const pc of s.pieces)c.lines.push([S(pc.a),S(pc.b)]);for(const a of G.arcs)for(const z of a.bz)c.lines.push([S(z[0]),S(z[3])]);for(const k of G.cur)for(const rn of k.runs)for(let i=0;i+1<rn.pts.length;i++)c.lines.push([S(rn.pts[i]),S(rn.pts[i+1])]);
 if(G.axes){for(const r of G.axes.rects)c.placed.push(r);for(const l of G.axes.lines)c.lines.push([S(l.a2),S(l.b2)])}
 const cc=S(G.c2),ANG=[0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6,7,-7,8];
 const order=G.pts.map((p,i)=>i).filter(i=>G.pts[i].lab);
 for(const i of order){const p=G.pts[i],q=S(p.q),nm=p.n,wTxt=lpPtW({s:{},n:nm.replace(/'/g,'')},fpt)+(nm.match(/'/g)||[]).length*.28*fpt*PTCM*lpSizeK(fpt),hw=wTxt/2+sep,hh=h/2+sep;
  const base=Math.atan2(q[1]-cc[1],q[0]-cc[0]),isNaNb=!isFinite(base);let best=null;
  for(const k of ANG){const a=(isNaNb?Math.PI/4:base)+k*Math.PI/8,e=[Math.cos(a),Math.sin(a)],sup=hw*Math.abs(e[0])+hh*Math.abs(e[1]);
   for(const extra of[0,.12*u*0+.1]){const d=dr+1.2*PTCM+sup+extra,cx=q[0]+e[0]*d,cy=q[1]+e[1]*d,r=lpR(cx,cy,hw,hh),cost=Math.abs(k)*1.6+extra*20+lpHit(c,r);if(!best||cost<best.cost)best={cost,cx,cy,r}}}
  // cảnh có hệ trục: quanh gốc có 6 tia nên coi đè nét là hết chỗ, tìm xa hơn
  if(G.axes&&best.cost>=60)for(const k of ANG)for(const extra of[.2,.35,.5,.8]){const a=(isNaNb?Math.PI/4:base)+k*Math.PI/8,e=[Math.cos(a),Math.sin(a)],sup=hw*Math.abs(e[0])+hh*Math.abs(e[1]),d=dr+1.2*PTCM+sup+extra,cx=q[0]+e[0]*d,cy=q[1]+e[1]*d,r=lpR(cx,cy,hw,hh),cost=Math.abs(k)*1.6+extra*20+lpHit(c,r);if(cost<best.cost)best={cost,cx,cy,r}}
  c.placed.push(best.r);p.lbl={x:best.cx/u,y:best.cy/u,w:(best.r.x1-best.r.x0)/u,h:(best.r.y1-best.r.y0)/u};
  // mở rộng khung bao để nhãn nằm trong hình
  G.b.x0=Math.min(G.b.x0,p.lbl.x-p.lbl.w/2);G.b.x1=Math.max(G.b.x1,p.lbl.x+p.lbl.w/2);G.b.y0=Math.min(G.b.y0,p.lbl.y-p.lbl.h/2);G.b.y1=Math.max(G.b.y1,p.lbl.y+p.lbl.h/2)}
 return G}
const spTexName=n=>n.replace(/(\d+)$/,'_{$1}');
// ===== Lớp trục Oxyz (dùng chung TikZ và SVG) =====
// spAxes: ba trục (đầu âm → đầu dương có mũi tên, vượt vạch cuối ao đơn vị) và mặt phẳng Oxy. spPlaceAxes: vạch chia, số, tên trục, làm khi đã biết cỡ hình (u cm mỗi đơn vị).
// Số đặt cạnh vạch, về phía ít bị đè nhất; bước ghi số 1, 2, 5, 10: lấy bước nhỏ nhất mà các số không chạm nhau và không chạm trục nào.
const SP_AXC=['#dc2626','#16a34a','#2563eb'];
function spAxes(G,a,Q){const lines=['x','y','z'].map((k,i)=>{const e=[0,0,0];e[i]=1;const a3=v3.mul(e,-a.nl),b3=v3.mul(e,a.L[i]+a.ao);return{k,i,ue:Q(e),a3,b3,a2:Q(a3),b2:Q(b3)}});
 G.axes={spec:a,lines,ticks:[],nums:[],names:[],rects:[]};
 if(a.plane)G.fills.push({poly:[[-a.nl,-a.nl,0],[a.L[0],-a.nl,0],[a.L[0],a.L[1],0],[-a.nl,a.L[1],0]].map(Q),role:'them',item:0,plane:1})}
function spPlaceAxes(G,ctx){const A=G.axes,sp=A.spec,u=ctx.u,fpt=ctx.fpt,hh=lpTextH(fpt)/2,tl=2.6*PTCM,gap=1.6*PTCM,S=q=>[q[0]*u,q[1]*u],pref=[[.4,-1],[0,-1],[-1,0]],segs=A.lines.map(l=>[S(l.a2),S(l.b2)]),placed=[];
 A.ticks=[];A.nums=[];A.names=[];A.rects=[];
 // mỗi số thử 4 vị trí: sát vạch; trượt dọc trục ra xa gốc 1,2 mm; ra xa vạch 1 mm; cả hai. Số chạm số khác CÙNG trục → bước ghi số quá nhỏ, thử bước lớn hơn; số chạm trục hay chữ của trục khác → chỉ bỏ riêng số đó. Vạch chia chỉ đặt ở chỗ có số.
 const hitOther=r=>placed.some(q=>lpRR(r,q,.05))||segs.some(([a,b])=>lpSegR(a,b,r));
 A.lines.forEach((l,i)=>{const[p,q]=segs[i],dl=Math.hypot(q[0]-p[0],q[1]-p[1])||1,dn=[(q[0]-p[0])/dl,(q[1]-p[1])/dl];
  if(sp.nums){const vals=[];for(let v=1;v<=sp.L[i];v++)vals.push(v);for(let v=-1;v>=-Math.floor(sp.nl+1e-9);v--)vals.push(v);
   const nm=[[-dn[1],dn[0]],[dn[1],-dn[0]]],pf=pref[i],score=n=>n[0]*pf[0]+n[1]*pf[1];nm.sort((x,y)=>score(y)-score(x));
   const tryN=(n,pen)=>{let best=null;for(const st of[1,2,5,10]){const its=[],mine=[];let bad=0,dropP=0,dropN=0;
     for(const v of vals){if(v%st)continue;const t=S([v*l.ue[0],v*l.ue[1]]),hw=lpTextW(String(v),fpt)/2,sup=hw*Math.abs(n[0])+hh*Math.abs(n[1]);let r=null,same=false;
      for(const[ex,sl]of[[0,0],[0,.12],[.1,0],[.1,.12]]){const sg=v>0?1:-1,rr=lpR(t[0]+n[0]*(tl+gap+sup+ex)+dn[0]*sl*sg,t[1]+n[1]*(tl+gap+sup+ex)+dn[1]*sl*sg,hw,hh);if(mine.some(z=>lpRR(rr,z,.05))){same=true;continue}if(hitOther(rr))continue;r=rr;break}
      if(!r){if(same)bad++;else if(v>0)dropP++;else dropN++;continue}mine.push(r);its.push({v,r,t})}
     const c0=bad*1000+dropP*25+dropN*5+pen;if(!best||c0<best.c0)best={c0,st,its,n};if(!bad)break}return best};
   const A1=tryN(nm[0],0),A2=tryN(nm[1],12),pick=A2.c0<A1.c0?A2:A1,n=pick.n;
   for(const{v,r,t}of pick.its){A.ticks.push({i,a:[(t[0]-n[0]*tl)/u,(t[1]-n[1]*tl)/u],b:[(t[0]+n[0]*tl)/u,(t[1]+n[1]*tl)/u]});placed.push(r);A.rects.push(r);A.nums.push({i,t:String(v),c:[(r.x0+r.x1)/2/u,(r.y0+r.y1)/2/u]})}}
  const hw=lpTextW(l.k,fpt)/2,sup=hw*Math.abs(dn[0])+hh*Math.abs(dn[1]),d=gap+.04+sup,r=lpR(q[0]+dn[0]*d,q[1]+dn[1]*d,hw,hh);placed.push(r);A.rects.push(r);A.names.push({i,t:l.k,name:1,c:[(r.x0+r.x1)/2/u,(r.y0+r.y1)/2/u]})});
 for(const r of A.rects){G.b.x0=Math.min(G.b.x0,r.x0/u);G.b.x1=Math.max(G.b.x1,r.x1/u);G.b.y0=Math.min(G.b.y0,r.y0/u);G.b.y1=Math.max(G.b.y1,r.y1/u)}
 return G}
// ===== Xuất TikZ cho hình không gian =====
// Nét thấy: gs-<vai trò>; nét khuất: gs-<vai trò>, gs-khuat (chỉ thêm nét đứt, sửa một chỗ là đổi hết nét khuất).
const spId=n=>n.replace(/'/g,'p');
function spArcBz(c,u,v,t0,t1){const out=[],n=Math.max(1,Math.ceil(Math.abs(t1-t0)/(Math.PI/2)-1e-9)),dt=(t1-t0)/n,k=4/3*Math.tan(dt/4),P=t=>[c[0]+u[0]*Math.cos(t)+v[0]*Math.sin(t),c[1]+u[1]*Math.cos(t)+v[1]*Math.sin(t)],D=t=>[-u[0]*Math.sin(t)+v[0]*Math.cos(t),-u[1]*Math.sin(t)+v[1]*Math.cos(t)];
for(let i=0;i<n;i++){const a=t0+i*dt,b=a+dt,p0=P(a),p1=P(b),d0=D(a),d1=D(b);out.push([p0,[p0[0]+k*d0[0],p0[1]+k*d0[1]],[p1[0]-k*d1[0],p1[1]-k*d1[1]],p1])}return out}
// khối tròn xoay: nét thấy hay khuất lấy từ pháp tuyến của mặt xung quanh so với hướng nhìn; đường sinh biên là nơi pháp tuyến vuông góc hướng nhìn
function spRound(G,r,it){const F=G.F,w=F.v,pr=p=>spProj(F,p),T=Math.PI*2,A=r.A,rad=r.r;
const arcs=(C,e1,e2,cuts,vis,rr)=>{const c=pr(C),u=pr(e1).map(x=>x*(rr||rad)),v=pr(e2).map(x=>x*(rr||rad)),cs=[...new Set(cuts.map(t=>((t%T)+T)%T))].sort((a,b)=>a-b),iv=cs.length?cs.map((t,i)=>[t,i+1<cs.length?cs[i+1]:cs[0]+T]):[[0,T]];for(const[a,b]of iv)G.arcs.push({bz:spArcBz(c,u,v,a,b),hidden:!vis((a+b)/2),role:it.role,item:it.id})};
const seg=(p,q)=>G.segs.push({pieces:[{a:pr(p),b:pr(q),hidden:false}],role:it.role,kind:'edge',ref:it.id});
if(r.kind=='sphere'){const t=Math.abs(w[2])>.98?[1,0,0]:[0,0,1],p=v3.norm(v3.cross(w,t)),q=v3.norm(v3.cross(w,p));arcs(A,p,q,[],()=>true);
const a=w[0],b=w[1];if(Math.hypot(a,b)>1e-6){const t0=Math.atan2(a,-b);arcs(A,[1,0,0],[0,1,0],[t0,t0+Math.PI],th=>Math.cos(th)*a+Math.sin(th)*b>0)}return}
const d=v3.sub(r.B,A),h=v3.len(d),ax=v3.mul(d,1/h),t=Math.abs(ax[2])<.9?[0,0,1]:[1,0,0],e1=v3.norm(v3.cross(ax,t)),e2=v3.cross(ax,e1),a=v3.dot(e1,w),b=v3.dot(e2,w),R=Math.hypot(a,b),rd=th=>Math.cos(th)*a+Math.sin(th)*b,R3=th=>v3.add(A,v3.mul(v3.add(v3.mul(e1,Math.cos(th)),v3.mul(e2,Math.sin(th))),rad)),aw=v3.dot(ax,w);
if(r.kind=='cylinder'){const t0=Math.atan2(a,-b),cuts=R>1e-6?[t0,t0+Math.PI]:[];arcs(A,e1,e2,cuts,th=>aw<-1e-9||rd(th)>0);arcs(r.B,e1,e2,cuts,th=>aw>1e-9||rd(th)>0);for(const th of cuts)seg(R3(th),v3.add(R3(th),d))}
else if(r.kind=='frustum'){// hai đường tròn đáy bán kính r1 (tại A), r2 (tại B); đường sinh biên tại góc có pháp tuyến vuông hướng nhìn: h·rd(θ) + (r1−r2)·aw = 0
 const r1=rad,r2=r.r2,k=-((r1-r2)/h)*aw,ph=Math.atan2(b,a),cuts=R>1e-6&&Math.abs(k)<R?[ph+Math.acos(k/R),ph-Math.acos(k/R)]:[];
 arcs(A,e1,e2,cuts,th=>aw<-1e-9||rd(th)>k,r1);arcs(r.B,e1,e2,cuts,th=>aw>1e-9||rd(th)>k,r2);
 for(const th of cuts){const u=v3.add(v3.mul(e1,Math.cos(th)),v3.mul(e2,Math.sin(th)));seg(v3.add(A,v3.mul(u,r1)),v3.add(r.B,v3.mul(u,r2)))}}
else{const k=-(rad/h)*aw,ph=Math.atan2(b,a),cuts=R>1e-6&&Math.abs(k)<R?[ph+Math.acos(k/R),ph-Math.acos(k/R)]:[];arcs(A,e1,e2,cuts,th=>aw<-1e-9||rd(th)>k);for(const th of cuts)seg(R3(th),r.B)}}
function spTikz(op){op=Object.assign({},TZ,op||{});const BS=String.fromCharCode(92),NL=String.fromCharCode(10),G=spGeom(SPD),b0=Object.assign({},G.b),u=tzUnit(op,b0),K=tzK(op,b0,u),fn=tzFont(op,K),fpt=TZ_NAMED[fn],
  PR=Math.pow(10,op.prec),F=n=>String(Math.round(n*PR)/PR),P=q=>`(${F(q[0])},${F(q[1])})`,RC={ink:'gsInk',mu:'gsMu',pen:'gsPen'},rc=r=>RC[ROLES[r].col],rad=(3.8*.34*(op.pt??1)*K);
 spPlaceLabels(G,{u,fpt,discR:(rad+1)*PTCM});
 const co=[],fi=[],hid=[],vis=[],mk=[],pt=[],lb=[],sb=tzStyleBlock(op,K,F),show=SPD.opt.hidden,ax=[];
 if(G.axes){const A=G.axes,th=themeOf(op),cl=A.spec.gg&&op.theme!='den'?['DC2626','16A34A','2563EB']:[th.ink,th.ink,th.ink],tag=['X','Y','Z'];
  tag.forEach((t,i)=>{sb.colors.push(['gsAx'+t,cl[i]]);sb.styles.push(`gs-ax${'xyz'[i]}/.style={color=gsAx${t}, line width=${F(.38*op.lw*K)}pt}`)});
  ax.push('  % hệ trục Oxyz');
  A.lines.forEach(l=>ax.push(`  ${BS}draw[gs-ax${l.k}, ->] ${P(l.a2)} -- ${P(l.b2)};`));
  A.lines.forEach((l,i)=>{const tk=A.ticks.filter(t=>t.i==i);if(tk.length)ax.push(`  ${BS}draw[gs-ax${l.k}] ${tk.map(t=>`${P(t.a)} -- ${P(t.b)}`).join(' ')};`)});
  const hl=op.halo===0?'':', fill=white, fill opacity=0.85, text opacity=1';
  for(const n of A.nums)ax.push(`  ${BS}node[font=${BS}small, inner sep=1pt, text=gsAx${tag[n.i]}${hl}] at ${P(n.c)} {$${n.t}$};`);
  for(const n of A.names)ax.push(`  ${BS}node[font=${BS}small, inner sep=0pt, text=gsAx${tag[n.i]}] at ${P(n.c)} {$${n.t}$};`)}
 for(const p of G.pts)co.push(`  ${BS}coordinate (${spId(p.n)}) at ${P(p.q)};`);
 for(const f of G.fills)fi.push(`  ${BS}fill[gs-f-${f.role}] ${f.poly.map(P).join(' -- ')} -- cycle;`);
 const emit=(pcs,role,into,thin)=>{for(const pc of pcs){if(pc.hidden){if(show)hid.push(`  ${BS}draw[gs-${role}, gs-khuat] ${P(pc.a)} -- ${P(pc.b)};`)}else into.push(`  ${BS}draw[gs-${role}] ${P(pc.a)} -- ${P(pc.b)};`)}};
 for(const s of G.segs)emit(s.pieces,s.role,vis);
 for(const m of G.marks)emit(m.pieces,m.role,mk);for(const a of G.arcs){if(a.hidden&&!show)continue;let s=` ${BS}draw[gs-${a.role}${a.hidden?', gs-khuat':''}] ${P(a.bz[0][0])}`;for(const z of a.bz)s+=` .. controls ${P(z[1])} and ${P(z[2])} .. ${P(z[3])}`;(a.hidden?hid:vis).push(s+';')}for(const k of G.cur)for(const rn of k.runs){if(rn.hidden&&!show)continue;const ps=rn.pts,cl=ps.length>3&&Math.hypot(ps[0][0]-ps[ps.length-1][0],ps[0][1]-ps[ps.length-1][1])<1e-6,L2=cl?ps.slice(0,-1):ps;(rn.hidden?hid:vis).push(` ${BS}draw[gs-${k.role}${rn.hidden?', gs-khuat':''}] plot[smooth${cl?' cycle':''}] coordinates {${L2.map(P).join(' ')}};`)}
 for(const p of G.pts){const it=p.item?SPD.items.find(x=>x.id==p.item):null,role=it?it.role:'de';if(!p.nodot)pt.push(`  ${BS}draw[color=${rc(role)}, fill=white] ${P(p.q)} circle (${F(rad)}pt);`);
  if(p.lbl)lb.push(`  ${BS}node[font=${BS}small, inner sep=0pt, text=${rc(role)}] at ${P([p.lbl.x,p.lbl.y])} {$${spTexName(p.n)}$};`)}
 const out=[`% Geometry Studio, hình không gian — cần ${BS}usepackage{tikz}`,`% ${spLabelOf()}. Giao diện: ${themeOf(op).n}. Nét khuất: sửa kiểu gs-khuat ở đầu hình.`,
  `${BS}begin{tikzpicture}[x=${F(u)}cm, y=${F(u)}cm, line cap=round, line join=round,`,...sb.styles.map((s,i)=>`  ${s}${i<sb.styles.length-1?',':']'}`),...sb.colors.map(([k,h])=>`  ${BS}definecolor{${k}}{HTML}{${h}}`),
  ...co,...(fi.length?['  % thiết diện (tô nhạt)',...fi]:[]),...ax,...(hid.length?['  % nét khuất',...hid]:[]),'  % nét thấy',...vis,...(mk.length?['  % góc vuông, cung góc',...mk]:[]),'  % điểm và nhãn',...pt,...lb,`${BS}end{tikzpicture}`];
 return wrapTikz(out.join(NL)+NL,Object.assign({},op,{fontName:fn}))}
const spLabelOf=()=>{try{return spMake(SPD.preset,SPD.q).label}catch(e){return 'Hình không gian'}};
// ===== Vẽ SVG hình không gian (canvas và bản xem trước dùng chung) =====
// o={s: px mỗi đơn vị, ox, oy: gốc, col(role): màu, lw: px, dash: 'a b', pr: bán kính chấm px, fs: cỡ chữ px, paper: màu nền (ruột chấm, viền chữ), pt: px mỗi pt (cỡ mũi tên trục), mono: trục một màu}
function spSvg(G,o){const X=x=>o.ox+x*o.s,Y=y=>o.oy-y*o.s,f=n=>n.toFixed(2),L=(a,b)=>`M${f(X(a[0]))} ${f(Y(a[1]))}L${f(X(b[0]))} ${f(Y(b[1]))}`,show=SPD.opt.hidden;let fills='',hid='',vis='',mk='',pts='',lab='';
 for(const fl of G.fills)fills+=`<path d="M${fl.poly.map(q=>f(X(q[0]))+' '+f(Y(q[1]))).join('L')}Z" fill="${o.col(fl.role)}" fill-opacity=".14" stroke="none"/>`;
 const paths=(pcs,role,wm)=>{let h='',v='';for(const pc of pcs){const d=L(pc.a,pc.b);if(pc.hidden){if(show)h+=d}else v+=d}return[h&&`<path d="${h}" fill="none" stroke="${o.col(role)}" stroke-width="${f(o.lw*(ROLES[role].w)*wm)}" stroke-dasharray="${o.dash}" stroke-linecap="round"/>`,v&&`<path d="${v}" fill="none" stroke="${o.col(role)}" stroke-width="${f(o.lw*(ROLES[role].w)*wm)}"${ROLES[role].dash?` stroke-dasharray="${o.dash}"`:''} stroke-linecap="round" stroke-linejoin="round"/>`]};
 let ax='';if(G.axes){const A=G.axes,cl=A.spec.gg&&!o.mono?SP_AXC:[o.col('de'),o.col('de'),o.col('de')],pt=o.pt||96/72,sw=f(o.lw*.84),
   arr=(x1,y1,x2,y2,c)=>{const an=Math.atan2(y2-y1,x2-x1),Lh=5.5*pt,W=2.2*pt;return`<path d="M${f(x2)} ${f(y2)}L${f(x2-Lh*Math.cos(an)+W*Math.sin(an))} ${f(y2-Lh*Math.sin(an)-W*Math.cos(an))}L${f(x2-Lh*Math.cos(an)-W*Math.sin(an))} ${f(y2-Lh*Math.sin(an)+W*Math.cos(an))}Z" fill="${c}"/>`};
  A.lines.forEach((l,i)=>{const x1=X(l.a2[0]),y1=Y(l.a2[1]),x2=X(l.b2[0]),y2=Y(l.b2[1]);
   ax+=`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}${A.ticks.filter(t=>t.i==i).map(t=>`M${f(X(t.a[0]))} ${f(Y(t.a[1]))}L${f(X(t.b[0]))} ${f(Y(t.b[1]))}`).join('')}" stroke="${cl[i]}" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`+arr(x1,y1,x2,y2,cl[i])});
  for(const n of[...A.nums,...A.names])ax+=`<text class="t tk" x="${f(X(n.c[0]))}" y="${f(Y(n.c[1]))}" text-anchor="middle" dominant-baseline="central" fill="${cl[n.i]}" style="font-size:${o.fs}px;font-style:${n.name?'italic':'normal'};font-family:var(--f-serif)">${n.t.replace('-','−')}</text>`}
 for(const s of G.segs){const[h,v]=paths(s.pieces,s.role,1);hid+=h||'';vis+=v||''}
 for(const m of G.marks){const[h,v]=paths(m.pieces,m.role,.8);hid+=h||'';mk+=v||''}for(const a of G.arcs){if(a.hidden&&!show)continue;const d=a.bz.map((q,i)=>(i?'':`M${f(X(q[0][0]))} ${f(Y(q[0][1]))}`)+`C${f(X(q[1][0]))} ${f(Y(q[1][1]))} ${f(X(q[2][0]))} ${f(Y(q[2][1]))} ${f(X(q[3][0]))} ${f(Y(q[3][1]))}`).join(''),sv=`<path d="${d}" fill="none" stroke="${o.col(a.role)}" stroke-width="${f(o.lw*ROLES[a.role].w)}"${a.hidden||ROLES[a.role].dash?` stroke-dasharray="${o.dash}"`:''} stroke-linecap="round"/>`;if(a.hidden)hid+=sv;else vis+=sv}for(const k of G.cur)for(const rn of k.runs){if(rn.hidden&&!show)continue;const d=rn.pts.map((q,i)=>(i?'L':'M')+f(X(q[0]))+' '+f(Y(q[1]))).join(''),sv=`<path d="${d}" fill="none" stroke="${o.col(k.role)}" stroke-width="${f(o.lw*ROLES[k.role].w)}"${rn.hidden||ROLES[k.role].dash?` stroke-dasharray="${o.dash}"`:''} stroke-linecap="round" stroke-linejoin="round"/>`;if(rn.hidden)hid+=sv;else vis+=sv}
 for(const p of G.pts){const it=p.item?SPD.items.find(x=>x.id==p.item):null,role=it?it.role:'de',sl=o.sel&&o.sel.includes(p.n);if(!p.nodot||sl)pts+=`<circle cx="${f(X(p.q[0]))}" cy="${f(Y(p.q[1]))}" r="${f(o.pr)}" fill="${p.nodot?'none':(o.paper||'#fff')}" stroke="${sl?'var(--accent)':o.col(role)}" stroke-width="${sl?3:f(o.lw*ROLES[role].w)}"/>`;pts+=(o.pick?`<circle cx="${f(X(p.q[0]))}" cy="${f(Y(p.q[1]))}" r="11" fill="transparent" data-pn="${esc(p.n)}" style="cursor:pointer"/>`:'');
  if(p.lbl)lab+=`<text class="t" x="${f(X(p.lbl.x))}" y="${f(Y(p.lbl.y))}" text-anchor="middle" dominant-baseline="central" fill="${o.col(role)}" style="font-size:${o.fs}px">${esc(p.n)}</text>`}
 return fills+ax+hid+vis+mk+pts+lab}
// ===== Giao diện "Hình không gian" =====
Object.assign(HELP,{
 'sp.preset':{t:'Loại hình',b:['Chọn khối để vẽ: <b>hình chóp</b> (đáy tuỳ chọn), <b>lăng trụ / hình hộp</b>, <b>chóp cụt</b>, <b>tứ diện đều</b>, <b>tứ diện vuông</b>.','Đổi loại hình thì các điểm, đoạn bạn đã thêm bằng lệnh vẫn giữ nếu tên điểm còn tồn tại.']},
 'sp.base':{t:'Đáy',b:['Hình dạng của mặt đáy. Đỉnh đặt tên A, B, C, D theo chiều ngược kim đồng hồ khi nhìn từ trên xuống, cạnh AB nằm phía trước.','Ví dụ chọn <b>hình vuông</b> để có hình chóp S.ABCD đáy vuông.']},
 'sp.h':{t:'Chiều cao',b:['Khoảng cách từ đỉnh S (hoặc mặt đáy trên) xuống mặt đáy dưới, tính bằng đơn vị tuỳ ý.']},
 'sp.apex':{t:'Chân đường cao',b:['Hình chiếu của đỉnh S lên mặt đáy.','<b>Tâm đáy</b>: hình chóp đều (khi đáy đều).','<b>Đỉnh A</b>: cạnh SA vuông góc với đáy, kiểu đề bài "SA ⟂ (ABCD)".','<b>Trung điểm AB</b>: mặt bên SAB vuông góc với đáy.']},
 'sp.obl':{t:'Lăng trụ xiên',b:['Bật: cạnh bên không vuông góc với đáy, dịch đỉnh trên theo hai số "dịch ngang" và "dịch sâu". Tắt: lăng trụ đứng.']},
 'sp.view':{t:'Kiểu nhìn',b:['<b>Kiểu SGK</b>: phép chiếu song song kiểu sách giáo khoa; mặt đáy nằm ngang thành hình bình hành. Kéo chuột đổi góc trục sâu và độ rút ngắn.','<b>Xoay tự do</b>: kéo chuột xoay hình như trong GeoGebra 3D.'],tip:'Nét liền là cạnh nhìn thấy, nét đứt là cạnh bị che, tự tính theo góc nhìn.'},
 'sp.alpha':{t:'Góc trục sâu',b:['Góc mà cạnh đi vào trong (trục y) nghiêng so với phương ngang trên hình vẽ. Sách giáo khoa Việt Nam thường dùng 45° hoặc 30°.']},
 'sp.k':{t:'Độ rút ngắn',b:['Tỉ lệ vẽ của các đoạn đi vào trong so với độ dài thật. 0,5 nghĩa là vẽ ngắn một nửa; 1 là giữ nguyên.']},
 'sp.az':{t:'Góc quay ngang',b:['Xoay hình quanh trục thẳng đứng. 0° nhìn thẳng mặt trước.']},
 'sp.el':{t:'Góc nhìn từ trên',b:['Nâng hay hạ mắt nhìn. 0° nhìn ngang, 90° nhìn thẳng từ trên xuống, số âm nhìn từ dưới lên.']},
 'sp.hidden':{t:'Nét khuất',b:['Bật: các cạnh bị mặt khác che được vẽ bằng nét đứt, đúng quy ước sách giáo khoa. Tắt: ẩn hẳn các cạnh khuất.']},
 'sp.vlab':{t:'Tên đỉnh',b:['Ghi chữ cái cạnh các đỉnh của khối (S, A, B, C, D…).']},
 'sp.ulab':{t:'Tên điểm thêm',b:['Ghi chữ cái cạnh các điểm do bạn thêm bằng lệnh (M, N, O…).']},
 'sp.fill':{t:'Tô thiết diện',b:['Tô nhạt phần thiết diện để dễ nhìn. Nét viền của thiết diện luôn vẽ.']},
 'sp.cmd':{t:'Thanh lệnh',b:['Gõ lệnh rồi Enter. Tên điểm viết hoa, ví dụ:','<code>M=Midpoint(S,A)</code> trung điểm','<code>N=Point(S,B,1/3)</code> điểm trên SB sao cho SN = SB/3','<code>O=Centroid(A,B,C,D)</code> tâm','<code>H=Foot(S,A,B,C)</code> hình chiếu của S lên (ABC)','<code>H=Perp(S,A,B,C)</code> chân đường vuông góc từ S xuống (ABC), kèm đoạn SH và dấu vuông','<code>H=PerpLine(S,A,B)</code> chân đường vuông góc từ S xuống đường AB','<code>D2=Translate(A,B,C)</code> điểm A + BC (đỉnh hình bình hành)','<code>Line(M,N)</code> đường thẳng, vẽ kéo dài','<code>Plane(M,N,P)</code> mặt phẳng, vẽ một mảnh','<code>Segment(S,O)</code> đoạn thẳng','<code>Section(M,N,P)</code> thiết diện bởi mặt phẳng (MNP)','<code>RightAngle(S,O,A)</code> dấu góc vuông tại O','<code>Angle(S,A,C)</code> góc và cung góc','<code>Dist(S,A,B,C)</code> khoảng cách từ S đến (ABC)','<code>Skew(A,B,C,D)</code> đoạn vuông góc chung và khoảng cách của AB, CD','<code>LPAngle(S,A,A,B,C)</code> góc giữa đường SA và (ABC), kèm hình chiếu','<code>Dihedral(A,B,C,S)</code> góc nhị diện cạnh AB giữa (ABC) và (ABS)']}
});
HELP['sp.cmd'].b.push('<code>Pyramid(A,B,C,D,S)</code> hình chóp: các điểm đáy theo thứ tự, điểm cuối là đỉnh','<code>Prism(A,B,C,A\')</code> lăng trụ: đáy ABC, A\' là ảnh của A, các đỉnh còn lại tự dựng','<code>t=Slider(0,1,0.5)</code> tham số kéo được, rồi dùng <code>N=Point(S,B,t)</code>; bấm Chạy để điểm trượt tự động','<code>Volume()</code> thể tích khối vừa dựng, <code>Area(A,B,C)</code> diện tích');
HELP['sp.cmd'].b.push('<b>Điểm</b>: <code>Circumcenter</code>, <code>Incenter</code>, <code>Orthocenter</code> (3 đỉnh), <code>ReflectP(P,A,B,C)</code>, <code>ReflectL(P,A,B)</code>, <code>ReflectO(P,O)</code>, <code>Rotate(P,A,B,90)</code>, <code>Dilate(P,O,2)</code>, <code>IntersectL</code>, <code>LineSphere(A,B,O,r)</code>','<b>Đường, mặt phẳng</b>: <code>Ray</code>, <code>Vector</code>, <code>VecFrom</code>, <code>SegLen(A,B,d)</code>, <code>Parallel(P,A,B)</code>, <code>Normal(P,A,B,C)</code>, <code>Bisector(A,O,B)</code>, <code>PerpPlane(P,A,B)</code>, <code>ParPlane(P,A,B,C)</code>, <code>MidPlane(A,B)</code>, <code>IntersectPP(A,B,C,D,E,F)</code>','<b>Đường tròn, conic</b>: <code>Circle3</code>, <code>CircleAxis(P,A,B)</code>, <code>CircleDir(O,A,B,r)</code>, <code>Arc(O,A,B)</code>, <code>Arc3</code>, <code>Sector(O,A,B)</code>, <code>Sector3</code>, <code>Ellipse(F1,F2,P)</code>, <code>Hyperbola(F1,F2,P)</code>, <code>Parabola(F,A,B)</code>, <code>PlaneSphere(A,B,C,O,r)</code>, <code>SphereSphere(O1,O2,r1,r2)</code>','<b>Khối</b>: <code>PyramidH(A,B,C,D,h)</code>, <code>PrismH(A,B,C,h)</code>, <code>Tetra(A,B,C)</code>, <code>Cube(A,B,C)</code>, <code>Cone(A,B,r)</code>, <code>Cylinder(A,B,r)</code>, <code>Sphere(O,r)</code>, <code>SphereP(O,P)</code>, <code>RegPoly(A,B,C,n)</code>; đo: <code>Volume()</code>, <code>Surface()</code>');
HELP['sp.preset'].b.push('<b>Trống</b>: không có khối sẵn. Đặt điểm bằng công cụ "Điểm tự do" hoặc lệnh <code>A=(x,y,z)</code>, rồi dựng Hình chóp, Lăng trụ, mặt phẳng, thiết diện từ chính các điểm đó.');
HELP['sp.preset'].b.push('<b>Hệ trục Oxyz</b>: ba trục có mũi tên, vạch chia, số và tên trục; có thể tô mặt phẳng Oxy và tô màu trục như GeoGebra. Kéo chuột đổi góc và độ rút ngắn của trục Ox. Đặt điểm bằng <code>A=(2,3,4)</code>.');
HELP['sp.cmd'].b.push('<b>Toạ độ</b>: <code>Box(A)</code> hình hộp toạ độ của điểm A (hình chiếu lên các trục và mặt phẳng toạ độ, nét đứt), <code>Plane(2x+y-z=3)</code> mặt phẳng theo phương trình, <code>OnPlane(A,B,C,u,v)</code> điểm A + u·AB + v·AC, <code>Frustum(A,B,r1,r2)</code> hình nón cụt');
(function(){
 const ws=document.createElement('div');ws.id='space';ws.className='ws';ws.hidden=true;
 ws.innerHTML=`<div id="stoolbar" role="toolbar" aria-label="Công cụ hình không gian"><label class="tl" for="sp-preset">Hình</label><select id="sp-preset" aria-label="Loại hình">${Object.entries(SP_PRESETS).map(([k,p])=>`<option value="${k}">${p.n}</option>`).join('')}</select>
  <div class="segctl" role="group" aria-label="Kiểu nhìn"><button type="button" data-vm="obl">Kiểu SGK</button><button type="button" data-vm="orb">Xoay tự do</button></div>
  <button type="button" id="sp-reset" class="ghost">Đặt lại góc nhìn</button><span class="grow"></span><div id="stools" role="toolbar" aria-label="Công cụ dựng hình"></div></div>
 <main id="smain"><aside id="sleft" aria-label="Danh sách hình không gian"><div class="ph"><h3>Danh sách</h3><span class="sub">điểm, đoạn, thiết diện</span></div>
   <div id="slist"></div><div id="schips"></div></aside>
  <div id="sstage"><svg id="scv" role="img" aria-label="Hình không gian"></svg>
   <div id="scmd"><div class="inrow"><div id="sribbon"></div><span id="saplus" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" focusable="false"><path d="M12 5v14M5 12h14"/></svg></span><input type="text" id="sin" placeholder="Ví dụ: M=Midpoint(S,A)" autocomplete="off" aria-label="Nhập lệnh hình không gian"><kbd class="slash" aria-hidden="true">/</kbd>${I('sp.cmd')}<button type="button" id="sgo" class="primary">Thêm</button></div><div id="sout" role="status"></div></div></div>
  <aside id="sright" aria-label="Khối và cách nhìn"></aside></main>
 <footer id="shint" role="status"></footer>`;
 ws.querySelector('#sstage').prepend(ws.querySelector('#stoolbar'));document.getElementById('plane').after(ws);
 const q$=s=>ws.querySelector(s),fmt=x=>(+x.toFixed(2)).toString();
 let zm=1,drag=null,saveT=0,hpT=0;
 try{const j=localStorage.getItem('gs_space');if(j){spLoad(j)}}catch(e){}
 const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('gs_space',spSave())}catch(e){}},300);clearTimeout(hpT);hpT=setTimeout(spHistPush,400)};
 // ---- bảng bên phải ----
 function paramsHTML(){const pr=SP_PRESETS[SPD.preset],q=spSpec(SPD.preset,SPD.q),inp=(k,v,min)=>`<input type="number" data-sq="${k}" value="${v}" step="any"${min!=null?` min="${min}"`:''} aria-label="${k}">`;
  let h=fld('Loại hình','sp.preset',`<select data-sp="preset">${Object.entries(SP_PRESETS).map(([k,p])=>`<option value="${k}"${k==SPD.preset?' selected':''}>${p.n}</option>`).join('')}</select>`);
  for(const[k,l,d,t]of pr.ps){
   if(t=='base'){h+=fld('Đáy','sp.base',`<select data-sq="base">${Object.entries(SP_BASES).map(([b,o])=>`<option value="${b}"${q.base==b?' selected':''}>${o.n}</option>`).join('')}</select>`);
    for(const[bk,bl]of(SP_BASES[q.base]||SP_BASES.sq).p)h+=fld(bl,'',inp(bk,q[bk],.01));continue}
   if(t=='apex'){const n=spBase2(q.base,q).length,opts=Object.entries(spApex).filter(([a])=>a=='center'||a=='mid'||SP_NAMES.indexOf(a)<n);h+=fld(l,'sp.apex',`<select data-sq="apex">${opts.map(([a,t2])=>`<option value="${a}"${q.apex==a?' selected':''}>${t2}</option>`).join('')}</select>`);continue}
   if(t=='flag'){h+=fld(l,'',`<input type="checkbox" data-sq="${k}"${q[k]?' checked':''} aria-label="${l}">`);continue}
   if(t=='bool'){h+=fld('Lăng trụ xiên','sp.obl',`<label class="chk"><input type="checkbox" data-sq="oblique"${q.oblique?' checked':''}>cạnh bên không ⟂ đáy</label>`);continue}
   if((k=='ox'||k=='oy')&&!q.oblique)continue;
   h+=fld(l,k=='h'?'sp.h':'',inp(k,q[k],k=='ox'||k=='oy'?null:k=='nl'?0:/^[xyz]r$/.test(k)?1:.01))}
  return h}
 function viewHTML(){const v=SPD.view,sl=(k,min,max,st,l,help,val)=>fld(l,help,`<input type="range" data-sv="${k}" min="${min}" max="${max}" step="${st}" value="${val}"><span class="val">${+(+val).toFixed(2)}</span>`);
  const ox=SPD.preset=='oxyz';return v.mode=='obl'?sl('alpha',10,80,1,ox?'Góc trục Ox':'Góc trục sâu','sp.alpha',v.alpha)+sl('k',.2,1,.05,ox?'Độ rút ngắn Ox':'Độ rút ngắn','sp.k',v.k):sl('az',-180,180,1,'Quay ngang','sp.az',v.az)+sl('el',-89,89,1,'Nhìn từ trên','sp.el',v.el)}
 function optHTML(){const o=SPD.opt,c=(k,l,h)=>fld(l,h,`<input type="checkbox" data-so="${k}"${o[k]?' checked':''} aria-label="${l}">`);return c('hidden','Nét khuất (đứt)','sp.hidden')+c('vlab','Tên đỉnh','sp.vlab')+c('ulab','Tên điểm thêm','sp.ulab')+c('fill','Tô thiết diện','sp.fill')}
 function rightHTML(){return`<h4>Khối<button class="i-btn" data-help="sp.preset" aria-label="Giải thích">i</button></h4><div id="sp-params">${paramsHTML()}</div><h4>Cách nhìn<button class="i-btn" data-help="sp.view" aria-label="Giải thích">i</button></h4><div id="sp-view">${viewHTML()}</div><h4>Hiển thị</h4><div id="sp-opt">${optHTML()}</div>
  <h4>Xuất và lưu<button class="i-btn" data-help="sec.export" aria-label="Giải thích">i</button></h4><div class="row"><button data-sx="tikz" class="primary" style="flex:1 1 100%">Xuất TikZ…</button><button data-sx="save">Lưu JSON</button><button data-sx="open">Mở JSON</button><button data-sx="reset">Làm mới</button></div>`}
 // ---- sổ tay ----
 function rowVal(it){const c=it.c||{},r=it.r;if(it.err)return`<span class="err">${esc(it.err)}</span>`;if(!r)return'';
  const aux=(it.auxPts||[]).filter(x=>!x.dup).map(x=>esc(x.n)+'('+x.p.map(fmt).join('; ')+')'),ax=aux.length?', điểm phụ '+aux.join(', '):'';
  switch(c.kind){case'pt':return'('+r.p.map(fmt).join('; ')+')'+(r.val!=null?', '+esc(c.pts[0]+it.n)+' = '+fmt(r.val):'');case'line':return'đường thẳng';case'plane':return c.cmd=='planeq'?'mặt phẳng '+spEqText(r.eq):'mặt phẳng';case'box':return'hình hộp toạ độ';
   case'cons':return c.cmd=='skew'?'d = '+fmt(r.val)+(r.par?' (hai đường song song)':'')+ax:'= '+fmt(r.deg)+'°'+(r.par?' (song song)':r.perp?' (vuông góc)':'')+ax;
   case'round':return({cylinder:'hình trụ',cone:'hình nón',frustum:'hình nón cụt',sphere:'mặt cầu',spherep:'mặt cầu'}[c.cmd])+', V = '+fmt(r.val);case'curve':return(r.msg||'đường cong')+(r.val!=null?', '+(r.lbl||'bán kính')+' = '+fmt(r.val):'')+ax;case'vec':return'độ dài '+fmt(r.len);case'aux':return(r.msg||'điểm dựng thêm')+ax;case'solid':return(r.what||(c.cmd=='pyramid'?'hình chóp':'lăng trụ'))+', V = '+fmt(r.val)+ax;case'par':return`<span class="slr"><input type="range" data-sl="${it.id}" min="${r.lo}" max="${r.hi}" step="${(r.hi-r.lo)/200}" value="${r.val}" aria-label="${esc(it.n)}"><button type="button" class="sm" data-play="${it.id}" aria-pressed="${playing.has(it.id)}">${playing.has(it.id)?'Dừng':'Chạy'}</button><b data-sv="${it.id}">${fmt(r.val)}</b></span>`;case'seg':return'dài '+fmt(r.len);case'poly':return r.pts.length+' đỉnh';case'sec':return`thiết diện ${r.poly.length} cạnh, S = ${fmt(r.area)}`;case'ra':return'góc vuông';case'ang':return'= '+fmt(r.deg)+'°';case'val':return'= '+fmt(r.val)}return''}
 function listHTML(){const S=spMake(SPD.preset,SPD.q);let h=!S.order.length?'':`<div class="ac">${SPD.preset=='oxyz'?'Gốc toạ độ':'Đỉnh của khối'}</div><div class="vtx">${S.order.map(n=>`<span>${(window.GSM&&GSM.row(n,`(${S.verts[n].map(fmt).join('; ')})`,''))||`<b>${esc(n)}</b>(${S.verts[n].map(fmt).join('; ')})`}</span>`).join('')}</div>`;
  if(SPD.items.length)h+=`<div class="ac">Đã thêm</div>`;
  for(const it of SPD.items)h+=`<div class="ar sp${it.err?' u':''}" data-id="${it.id}"><span class="dot" data-eye="${it.id}" role="button" tabindex="0" aria-label="Hiện hoặc ẩn" style="--c:var(--${ROLES[it.role].col});background:${it.sh?'var(--'+ROLES[it.role].col+')':'transparent'}"></span><div class="ad"><div>${it.n?'<b>'+esc(it.n)+'</b> = ':''}${esc(it.src.replace(/^[A-Za-z][A-Za-z0-9_]*'*\s*=\s*/,''))}</div><div class="av" data-rv="${it.id}">${rowVal(it)}</div></div><select data-role="${it.id}" aria-label="Vai trò">${Object.entries(ROLES).map(([k,r])=>`<option value="${k}"${it.role==k?' selected':''}>${r.n}</option>`).join('')}</select><button class="ib" data-del="${it.id}" aria-label="Xóa">${icon('close','sm')}</button></div>`;
  return h}
 function chipsHTML(){const o=spMake(SPD.preset,SPD.q).order,n=o.length,ex=SPD.preset=='oxyz'?['A=(2,3,4)','Box(A)','Plane(2x+y-z=3)']:n<2?['A=(0,0,0)','B=(4,0,0)','C=(2,3,0)','S=(1,1,4)','Pyramid(A,B,C,S)']:[`M=Midpoint(${o[0]},${o[1]})`,`Segment(${o[0]},${o[Math.min(2,n-1)]})`,`Section(${o[1]},${o[Math.min(2,n-1)]},${o[Math.min(3,n-1)]})`];
  return`<div class="chips" aria-label="Ví dụ lệnh">${ex.map(x=>`<button type="button" class="chip" data-chip="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}
 // ---- vẽ ----
 function render(){const svg=q$('#scv'),r=svg.getBoundingClientRect(),W=r.width||800,H=r.height||600,G=spGeom(SPD),PXCM=96/2.54;
  const bw=Math.max(1e-6,G.b.x1-G.b.x0),bh=Math.max(1e-6,G.b.y1-G.b.y0),
  rt=(()=>{const e=q$('#stoolbar');return e&&e.offsetParent?Math.max(0,e.getBoundingClientRect().bottom-r.top):0})(),
  rb=(()=>{const e=q$('#scmd');return e&&e.offsetParent?Math.max(0,r.bottom-e.getBoundingClientRect().top):0})(),
  Hu=Math.max(120,H-rt-rb),pad=Math.min(40,Math.min(W,Hu)*.12),s=Math.min((W-2*pad)/bw,(Hu-2*pad)/bh)*zm,fs=19;
  spPlaceLabels(G,{u:s/PXCM,fpt:fs*.75*1.15,discR:4.4/PXCM,sep:0});
  const cx=(G.b.x0+G.b.x1)/2,cy=(G.b.y0+G.b.y1)/2;
  LV={M:G.F.M,s,ox:W/2-cx*s,oy:rt+Hu/2+cy*s,r};svg.innerHTML=spSvg(G,{pick:1,sel:pk,s,ox:W/2-cx*s,oy:rt+Hu/2+cy*s,col:r2=>`var(--${ROLES[r2].col})`,lw:2,dash:'7 5',pr:3.8,fs,paper:'var(--paper)'});
  q$('#sribbon').innerHTML=`${icon('box')}<span><b>${esc(spMake(SPD.preset,SPD.q).label)}</b></span>`;
  q$('#shint').textContent=tl?toolHint():SPD.view.mode=='obl'?(SPD.preset=='oxyz'?'Kéo chuột để đổi góc và độ rút ngắn của trục Ox (kiểu SGK). ':'Kéo chuột để đổi góc trục sâu và độ rút ngắn (kiểu SGK). ')+'Cuộn chuột để phóng to hoặc thu nhỏ.':'Kéo chuột để xoay hình. Cuộn chuột để phóng to hoặc thu nhỏ.'}
 function refresh(parts){spCompute();if(parts!='view'&&parts!='opt'){q$('#slist').innerHTML=listHTML();q$('#schips').innerHTML=chipsHTML()}
  if(!parts||parts=='all'){q$('#sright').innerHTML=rightHTML()}else if(parts=='view'){q$('#sp-view').innerHTML=viewHTML()}else if(parts=='params'){q$('#sp-params').innerHTML=paramsHTML()}
  q$('#sp-preset').value=SPD.preset;q$('#sin').placeholder='Ví dụ: '+(SPD.preset=='blank'?'A=(0,0,0)   B=(0,0,4)   Cylinder(A,B,2)':SPD.preset=='oxyz'?'A=(1,2,3)   Box(A)   Plane(2x+y-z=3)':'M=Midpoint(S,A)');ws.querySelectorAll('.segctl button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vm==SPD.view.mode)));render();save();spHistPush()}

 // ---- sự kiện ----
 q$('#sp-preset').onchange=e=>changePreset(e.target.value);
 function changePreset(id){const base=SPD.q.base;SPD.preset=id;SPD.q=(SP_PRESETS[id].ps.some(p=>p[0]=='base')&&base)?{base}:{};refresh('all')}
 ws.querySelector('.segctl').onclick=e=>{const b=e.target.closest('button');if(!b)return;SPD.view.mode=b.dataset.vm;refresh('all')};
 q$('#sp-reset').onclick=()=>{SPD.view=Object.assign(SPD.view,{alpha:45,k:.5,az:-32,el:24});zm=1;refresh('all')};
 q$('#sright').addEventListener('input',e=>{const t=e.target;
  if(t.dataset.sq){const k=t.dataset.sq;if(t.type=='checkbox')SPD.q[k]=t.checked?1:0;else if(t.type=='number'){const v=+t.value;if(t.value===''||!Number.isFinite(v)||(k=='nl'?v<0:k!='ox'&&k!='oy'&&!(v>0)))return;SPD.q[k]=v}else SPD.q[k]=t.value;render();save()}
  else if(t.dataset.sv){SPD.view[t.dataset.sv]=+t.value;const v=t.parentNode.querySelector('.val');if(v)v.textContent=+(+t.value).toFixed(2);render();save()}
  else if(t.dataset.so){SPD.opt[t.dataset.so]=t.checked?1:0;render();save()}});
 q$('#sright').addEventListener('change',e=>{const t=e.target;if(t.dataset.sp=='preset')changePreset(t.value);else if(t.dataset.sq){
  if(t.type=='number'&&+t.value===+SPD.q[t.dataset.sq])return;// số đã nhận ở sự kiện input: không dựng lại bảng, giữ chuột/bàn phím đang ở ô nào thì ở đó
  const k=t.dataset.sq;refresh('all');const n=q$('#sp-params [data-sq="'+k+'"]');if(n&&t.type!='number')n.focus()}});
 q$('#sright').addEventListener('click',e=>{const b=e.target.closest('[data-sx]');if(!b)return;const a=b.dataset.sx;
  if(a=='tikz')openTikz();else if(a=='save'){const blob=new Blob([spSave()],{type:'application/json'}),l=document.createElement('a');l.href=URL.createObjectURL(blob);l.download='hinh-khong-gian.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1000)}
  else if(a=='open'){const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=()=>f.files[0]&&f.files[0].text().then(t=>{try{spLoad(t);refresh('all')}catch(x){toast('Không mở được: '+x.message)}});f.click()}
  else if(a=='reset'){SPD.items=[];SPD.nid=1;SPD.q={};SPD.preset='pyr';SPD.q={base:'sq',a:4,h:5,apex:'center'};SPD.view=Object.assign(SPD.view,{mode:'obl',alpha:45,k:.5,az:-32,el:24});zm=1;refresh('all')}});
 q$('#slist').addEventListener('click',e=>{const d=e.target.closest('[data-del]');if(d){spRemove(+d.dataset.del);refresh();return}const ey=e.target.closest('[data-eye]');if(ey){const it=SPD.items.find(x=>x.id==ey.dataset.eye);if(it){it.sh=it.sh?0:1;refresh()}}});
 q$('#slist').addEventListener('keydown',e=>{if((e.key=='Enter'||e.key==' ')&&e.target.dataset.eye){e.preventDefault();e.target.click()}});
 q$('#slist').addEventListener('change',e=>{const r=e.target.dataset.role;if(r){const it=SPD.items.find(x=>x.id==r);if(it){it.role=e.target.value;refresh()}}});
 const add=()=>{const i=q$('#sin'),v=i.value.trim();if(!v)return;try{spAdd(v);i.value='';q$('#sout').textContent='';refresh()}catch(x){const o=q$('#sout');o.innerHTML='<span class="err">'+esc(x.message)+'</span>'}};
 q$('#sgo').onclick=add;q$('#sin').addEventListener('keydown',e=>{if(e.key=='Enter')add();else if(e.key=='Escape')e.target.blur()});
 document.addEventListener('keydown',e=>{if(e.key!='/'||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||ws.hidden)return;const t=e.target;if(t.closest&&t.closest('input,textarea,select,[contenteditable],dialog'))return;if(document.querySelector('dialog[open]'))return;e.preventDefault();q$('#sin').focus()});
 q$('#schips').onclick=e=>{const c=e.target.closest('[data-chip]');if(c){q$('#sin').value=c.dataset.chip;q$('#sin').focus()}};
 // kéo chuột đổi góc nhìn; cuộn chuột phóng/thu
 const sv=q$('#scv');
 sv.addEventListener('pointerdown',e=>{{const pn=e.target.dataset&&e.target.dataset.pn||null,fi=!tl&&pn?SPD.items.find(i=>i.n==pn&&i.c&&i.c.cmd=='free'):null;drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,pn,pd:fi||null}};sv.setPointerCapture(e.pointerId)});
 sv.addEventListener('pointermove',e=>{if(!drag)return;if(drag.pd){dragPt(e,drag.pd);return}const dx=e.clientX-drag.x,dy=e.clientY-drag.y,v=SPD.view;Object.assign(drag,{x:e.clientX,y:e.clientY});
  if(v.mode=='orb'){v.az=((v.az+dx*.45+540)%360)-180;v.el=Math.max(-89,Math.min(89,v.el+dy*.35))}else{v.alpha=Math.max(10,Math.min(80,v.alpha+dx*.3));v.k=Math.max(.2,Math.min(1,v.k-dy*.003))}render()});
 const end=e=>{if(drag){const d=drag;drag=null;if(d.pd){refresh();return}if(tl&&e&&e.type=='pointerup'&&Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<4){pickAt(e,d.pn);return}refresh('view')}};sv.addEventListener('pointerup',end);sv.addEventListener('pointercancel',end);
 sv.addEventListener('wheel',e=>{e.preventDefault();zm=Math.max(.3,Math.min(5,zm*(e.deltaY<0?1.1:1/1.1)));render()},{passive:false});
 sv.addEventListener('dblclick',()=>{zm=1;render()});
 // ---- bộ công cụ dựng hình: chọn công cụ rồi bấm các điểm trên hình (như GeoGebra 3D); mọi công cụ chỉ sinh ra lệnh ----
let LV=null,tl=null,pk=[],ph=0;const playing=new Map();
const STOOLS=[
['Điểm',[['free','Điểm tự do: bấm lên hình (đặt ở cao độ z)'],['Midpoint','Trung điểm: bấm 2 điểm',2],['Point','Điểm trượt trên đoạn thẳng, có nút Chạy: bấm 2 đầu đoạn',2],['Centroid','Trọng tâm: bấm các điểm, xong bấm Enter',[2,6]],['Circumcenter','Tâm đường tròn ngoại tiếp: bấm 3 đỉnh',3],['Incenter','Tâm đường tròn nội tiếp: bấm 3 đỉnh',3],['Orthocenter','Trực tâm: bấm 3 đỉnh',3],['Intersect','Giao điểm đường thẳng và mặt phẳng: 2 điểm của đường, rồi 3 điểm của mặt phẳng',5],['IntersectL','Giao điểm hai đường thẳng: 2 điểm đường thứ nhất, 2 điểm đường thứ hai',4],['LineSphere','Giao của đường thẳng và mặt cầu: 2 điểm của đường, tâm; nhập bán kính',3,2,null,'Bán kính'],['OnPlane','Điểm trên mặt phẳng: bấm 3 điểm A, B, C; nhập u rồi v (điểm = A + u·AB + v·AC)',3,0.5,null,'u',0.5,'v']]],
['Đường',[['Segment','Đoạn thẳng: bấm 2 điểm',2],['Line','Đường thẳng: bấm 2 điểm',2],['Ray','Tia: bấm gốc rồi một điểm trên tia',2],['Vector','Vectơ: bấm gốc rồi ngọn',2],['VecFrom','Vectơ bằng AB đặt tại P: bấm P, A, B',3],['SegLen','Đoạn có độ dài cho trước: bấm gốc và điểm chỉ hướng; nhập độ dài',2,3,null,'Độ dài'],['Parallel','Đường thẳng song song: bấm điểm P, rồi 2 điểm của đường đã cho',3],['Normal','Đường thẳng vuông góc mặt phẳng: bấm điểm P, rồi 3 điểm của mặt phẳng',4],['Bisector','Phân giác của góc: bấm điểm trên cạnh 1, đỉnh góc, điểm trên cạnh 2',3],['Perp','Hình chiếu xuống mặt phẳng: bấm điểm, rồi 3 điểm của mặt phẳng',4],['PerpLine','Hình chiếu xuống đường thẳng: bấm điểm, rồi 2 điểm của đường',3]]],
['Mặt phẳng',[['Plane','Mặt phẳng qua 3 điểm',3],['PerpPlane','Mặt phẳng vuông góc đường thẳng: bấm điểm P, rồi 2 điểm của đường',3],['ParPlane','Mặt phẳng song song: bấm điểm P, rồi 3 điểm của mặt phẳng đã cho',4],['MidPlane','Mặt phẳng trung trực của đoạn: bấm 2 đầu đoạn',2],['IntersectPP','Giao tuyến hai mặt phẳng: bấm 3 điểm mỗi mặt phẳng',6],['Section','Thiết diện của khối vừa dựng: bấm 3 điểm',3]]],
['Đa giác',[['Polygon','Đa giác: bấm các đỉnh theo thứ tự, xong bấm Enter',[3,8]],['RegPoly','Đa giác đều: bấm 2 đỉnh kề, điểm chỉ phía; nhập số cạnh',3,6,null,'Số cạnh']]],
['Đường tròn, conic',[['Circle3','Đường tròn qua 3 điểm',3],['CircleAxis','Đường tròn quanh trục: bấm điểm trên đường tròn, rồi 2 điểm của trục',3],['CircleDir','Đường tròn tâm O vuông góc đường AB: bấm O, A, B; nhập bán kính',3,2,null,'Bán kính'],['Arc','Cung nhỏ: bấm tâm, rồi 2 đầu cung',3],['Arc3','Cung qua 3 điểm: bấm đầu, điểm giữa, cuối',3],['Sector','Hình quạt: bấm tâm, rồi 2 đầu cung',3],['Sector3','Hình quạt qua 3 điểm: bấm đầu, giữa, cuối',3],['Ellipse','Elip: bấm 2 tiêu điểm, rồi một điểm trên elip',3],['Hyperbola','Hypebol: bấm 2 tiêu điểm, rồi một điểm trên hypebol',3],['Parabola','Parabol: bấm tiêu điểm, rồi 2 điểm của đường chuẩn',3],['PlaneSphere','Giao mặt phẳng và mặt cầu: 3 điểm mặt phẳng, tâm; nhập bán kính',4,3,null,'Bán kính']]],
['Khối',[['Pyramid','Hình chóp: bấm các điểm đáy rồi đỉnh',[4,12],null,['Bấm các điểm của đáy theo thứ tự, xong bấm Enter','Bấm điểm đỉnh (hoặc bấm vào chỗ trống: đỉnh nằm ở cao độ z đã nhập)']],['Prism','Lăng trụ: bấm các điểm đáy rồi đỉnh trên',[4,12],null,['Bấm các điểm của đáy theo thứ tự, xong bấm Enter','Bấm điểm A\' là ảnh của điểm đáy đầu tiên (hoặc bấm vào chỗ trống: nằm ở cao độ z đã nhập)']],['PyramidH','Hình chóp đều: bấm các điểm đáy, xong bấm Enter; nhập chiều cao',[3,12],3,null,'Chiều cao'],['PrismH','Lăng trụ đứng: bấm các điểm đáy, xong bấm Enter; nhập chiều cao',[3,12],3,null,'Chiều cao'],['Tetra','Tứ diện đều: bấm 2 đỉnh của cạnh, rồi điểm chỉ phía đáy',3],['Cube','Hình lập phương: bấm 2 đỉnh của cạnh, rồi điểm chỉ phía mặt đáy',3],['Box','Hình hộp toạ độ: bấm một điểm, vẽ nét đứt hình chiếu lên các trục và mặt phẳng toạ độ',1],['Net','Khai triển: hình khai triển của khối vừa dựng, không cần bấm điểm',0]]],
['Khối tròn',[['Cylinder','Hình trụ: bấm tâm đáy dưới rồi tâm đáy trên; nhập bán kính',2,2,null,'Bán kính'],['Cone','Hình nón: bấm tâm đáy rồi đỉnh; nhập bán kính',2,2,null,'Bán kính'],['Frustum','Hình nón cụt: bấm tâm đáy dưới rồi tâm đáy trên; nhập hai bán kính',2,2,null,'Bán kính dưới',1,'Bán kính trên'],['Sphere','Mặt cầu: bấm tâm; nhập bán kính',1,2,null,'Bán kính'],['SphereP','Mặt cầu: bấm tâm rồi một điểm trên mặt cầu',2]]],
['Biến hình',[['ReflectP','Đối xứng qua mặt phẳng: bấm điểm, rồi 3 điểm của mặt phẳng',4],['ReflectL','Đối xứng qua đường thẳng: bấm điểm, rồi 2 điểm của đường',3],['ReflectO','Đối xứng qua điểm: bấm điểm, rồi tâm',2],['Rotate','Quay quanh đường thẳng: bấm điểm, rồi 2 điểm của trục; nhập góc',3,90,null,'Góc (độ)'],['Dilate','Vị tự: bấm điểm, rồi tâm; nhập tỉ số',2,2,null,'Tỉ số k'],['Translate','Tịnh tiến: bấm điểm P, rồi gốc và ngọn của vectơ',3]]],
['Đo',[['Dist','Khoảng cách: 2 điểm, hoặc điểm và đường thẳng, hoặc điểm và mặt phẳng; xong bấm Enter',[2,4]],['Angle','Góc: bấm điểm trên cạnh 1, đỉnh, điểm trên cạnh 2',3],['LPAngle','Góc đường thẳng và mặt phẳng: 2 điểm đường, rồi 3 điểm mặt phẳng',5],['Dihedral','Góc nhị diện: 2 điểm của cạnh, rồi 1 điểm mỗi mặt',4],['Skew','Đường vuông góc chung của hai đường chéo nhau',4],['Area','Diện tích đa giác phẳng: bấm các đỉnh, xong bấm Enter',[3,8]],['Volume','Thể tích khối vừa dựng',0],['Surface','Diện tích toàn phần khối vừa dựng',0]]]];
const need=t=>Array.isArray(t[2])?t[2]:[t[2]||0,t[2]||0],stools=q$('#stools');
stools.innerHTML=STOOLS.map(([g,ts],gi)=>`<div class="tgw"><button type="button" class="tg" aria-haspopup="true" aria-expanded="false"><span class="stn">${g}</span></button><div class="tpop" hidden><div class="tgrid">${ts.map(([k,l],ti)=>`<button type="button" class="tool" data-t="${gi}.${ti}"><span class="tn">${l.includes(': ')?`<b>${l.split(': ')[0]}</b><small>${l.split(': ').slice(1).join(': ')}</small>`:`<b>${l}</b>`}</span></button>`).join('')}</div></div></div>`).join('')+'<label id="stzw" hidden>Cao độ z <input id="stz" type="number" step="0.5" value="0"></label><label id="stnw" hidden>Bán kính <input id="stnum" type="number" step="0.5" min="0.1" value="2"></label><label id="stnw2" hidden>Bán kính trên <input id="stnum2" type="number" step="0.5" min="0.1" value="1"></label>';
const planeDummy=0;
const planePt=(e,z)=>{const r=LV.r,m=LV.M,qx=(e.clientX-r.left-LV.ox)/LV.s-m[0][2]*z,qy=(LV.oy-(e.clientY-r.top))/LV.s-m[1][2]*z,d=m[0][0]*m[1][1]-m[0][1]*m[1][0];if(Math.abs(d)<1e-3)return null;return[(qx*m[1][1]-m[0][1]*qy)/d,(m[0][0]*qy-m[1][0]*qx)/d,z]};
const rnd=v=>Math.round(v*10)/10;
function addFree(e){const z=+q$('#stz').value||0,p=planePt(e,z);if(!p){toast('Góc nhìn này gần song song mặt phẳng nằm ngang. Hãy đổi góc nhìn hoặc gõ toạ độ.');return null}try{const it=spAdd('('+rnd(p[0])+','+rnd(p[1])+','+z+')');return it.n}catch(x){toast(x.message);return null}}
function dragPt(e,it){const z=it.c.num[2],p=planePt(e,z);if(!p)return;it.src=it.n+'=('+rnd(p[0])+','+rnd(p[1])+','+z+')';it.c=null;spCompute();updRows();render()}
const closeSt=ex=>stools.querySelectorAll('.tg[aria-expanded=true]').forEach(b=>{if(b!==ex){b.setAttribute('aria-expanded','false');b.parentNode.querySelector('.tpop').hidden=true}});
const toolHint=()=>{const[mn,mx]=need(tl),n=pk.length;if(tl[4])return tl[4][ph]+' ('+(ph==0?n+' điểm':'bước 2/2')+'). Esc để thôi.';return tl[0]=='free'?'Bấm lên hình để đặt điểm (nằm trên mặt phẳng Oxy). Muốn độ cao khác, gõ A=(x,y,z) ở thanh lệnh. Esc để thôi.':tl[1]+': chọn điểm thứ '+(n+1)+(mn<mx&&n>=mn?', hoặc bấm Enter để xong':'')+'. Esc để thôi.'};
function setTool(t,gi){tl=t;pk=[];ph=0;q$('#stzw').hidden=!t||need(t)[1]==0;q$('#stnw').hidden=!(t&&t[3]!=null);if(t&&t[3]!=null){q$('#stnum').value=t[3];q$('#stnw').firstChild.textContent=(t[5]||'Giá trị')+' '}q$('#stnw2').hidden=!(t&&t[6]!=null);if(t&&t[6]!=null){q$('#stnum2').value=t[6];q$('#stnw2').firstChild.textContent=(t[7]||'Giá trị')+' '}stools.querySelectorAll('.tgw').forEach((w,i)=>w.querySelector('.tg').classList.toggle('has-on',!!t&&i==gi));if(t&&need(t)[1]==0){runTool();return}render()}
const autoParam=()=>{const u=new Set(SPD.items.filter(i=>i.c&&i.c.kind=='par').map(i=>i.n));for(const c of 'tuwkmsrv')if(!u.has(c))return c;let i=1;while(u.has('t'+i))i++;return 't'+i};
function runTool(){ph=0;const k=tl[0],n=pk.slice();pk=[];let sid=null;try{if(k=='Point'){const nm=autoParam();sid=SPD.nid;spAdd(nm+'=Slider(0,1,0.5)');spAdd('Point('+n.join(',')+','+nm+')')}else spAdd(k+'('+n.join(',')+(tl[3]!=null?','+(+q$('#stnum').value||tl[3]):'')+(tl[6]!=null?','+(+q$('#stnum2').value||tl[6]):'')+')')}catch(x){if(sid!=null)spRemove(sid);toast(x.message)}refresh()}
function pickAt(e,pn){if(!tl)return;if(!pn&&tl[0]!='free'&&need(tl)[1]>0){const nm=addFree(e);if(nm){refresh();pn=nm}else return}if(tl[0]=='free'){if(pn)return;addFree(e);refresh();return}
if(!pn||pk.includes(pn))return;pk.push(pn);const ph2=tl[4]?(ph==0?-1:0):0;if(tl[4]&&ph==0){q$('#shint').textContent=toolHint();render();return}if(tl[4]&&ph==1||pk.length>=need(tl)[1])runTool();else{q$('#shint').textContent=toolHint();render()}}
stools.addEventListener('click',e=>{const t=e.target.closest('.tool'),g=e.target.closest('.tg');if(t){const[gi,ti]=t.dataset.t.split('.').map(Number);setTool(STOOLS[gi][1][ti],gi);closeSt();return}if(g){const o=g.getAttribute('aria-expanded')!='true';closeSt(o?g:null);g.setAttribute('aria-expanded',String(o));g.parentNode.querySelector('.tpop').hidden=!o}});
document.addEventListener('click',e=>{if(!e.target.closest('#stools'))closeSt()});
document.addEventListener('keydown',e=>{if(!tl||ws.hidden||e.target.closest&&e.target.closest('input,textarea,select'))return;if(e.key=='Escape'){setTool(null)}else if(e.key=='Enter'&&tl[4]&&ph==0){if(pk.length>=3){ph=1;q$('#shint').textContent=toolHint();render()}else toast('Đáy cần ít nhất 3 điểm')}else if(e.key=='Enter'&&!tl[4]&&need(tl)[0]<need(tl)[1]&&pk.length>=need(tl)[0])runTool()});
// tham số kéo được và nút Chạy
const updRows=()=>{for(const it of SPD.items){const el=q$('#slist [data-rv="'+it.id+'"]');if(el&&it.c&&it.c.kind!='par')el.innerHTML=rowVal(it);const sv2=q$('#slist [data-sv="'+it.id+'"]');if(sv2&&it.r)sv2.textContent=fmt(it.r.val)}};
q$('#slist').addEventListener('input',e=>{const id=e.target.dataset.sl;if(!id)return;const it=SPD.items.find(x=>x.id==id);if(!it)return;it.v=+e.target.value;spCompute();updRows();render();save()});
function playStep(id){const it=SPD.items.find(x=>x.id==id),st=playing.get(id);if(!it||!it.r||!st||ws.hidden){playing.delete(id);refresh();return}
const now=performance.now(),dt=(now-st.t)/1000,lo=it.r.lo,hi=it.r.hi;st.t=now;let v=(it.v==null?it.r.val:it.v)+st.dir*(hi-lo)*dt/4;if(v>=hi){v=hi;st.dir=-1}else if(v<=lo){v=lo;st.dir=1}it.v=v;spCompute();updRows();const sl=q$('#slist [data-sl="'+id+'"]');if(sl)sl.value=v;render();st.raf=requestAnimationFrame(()=>playStep(id))}
q$('#slist').addEventListener('click',e=>{const b=e.target.closest('[data-play]');if(!b)return;const id=+b.dataset.play;if(playing.has(id)){cancelAnimationFrame(playing.get(id).raf);playing.delete(id);refresh()}else{playing.set(id,{t:performance.now(),dir:1});playStep(id);refresh()}});
new ResizeObserver(()=>{if(!ws.hidden)render()}).observe(q$('#sstage'));
 SPH.api={refresh,flush:()=>{clearTimeout(hpT);spHistPush()},reset:()=>{pk=[];ph=0;for(const s of playing.values())cancelAnimationFrame(s.raf);playing.clear();q$('#sout').textContent=''}};
 registerModule({id:'space',n:'Hình không gian',ws:'space',show(){spHistInit();refresh('all')}});
})();
// bộ sinh mã theo phần đang mở: Hình phẳng dùng tikz2, Hình không gian dùng spTikz
function tzGenerate(op){return GS_CUR=='space'?spTikz(op):GS_CUR=='table'?dgCode(op):GS_CUR=='plane'&&(op||TZ).mf?tzFrames(op):tikz2(op)}
// ---------- Xuất nhiều khung hình (mục 47): cùng một hình ở nhiều giá trị của thanh trượt hoặc điểm chạy, xếp thành lưới trong một tikzpicture ----------
const mfCands=()=>objs.filter(o=>o.t=='Slider'||(o.t=='On'&&o.v));
const mfRange=d=>d.t=='Slider'?[+d.a[1],+d.a[2]]:famDefRange(d);
function mfInit(){const C=mfCands(),d=C.find(o=>o.id==+TZ.mfd)||C[0];if(d){TZ.mfd=d.id;const r=mfRange(d);TZ.mf0=+(+r[0]).toFixed(3);TZ.mf1=+(+r[1]).toFixed(3)}}
function tzFrames(op){op=Object.assign({},TZ,op||{});const BS=String.fromCharCode(92),NL=String.fromCharCode(10),d=byId(+op.mfd),one=()=>tikz2(Object.assign({},op,{mf:0}));
 if(!d||!(d.t=='Slider'||(d.t=='On'&&d.v)))return one();
 const sl=d.t=='Slider',n=Math.max(2,Math.min(12,Math.round(+op.mfn)||4)),cols=Math.max(1,Math.min(n,Math.round(+op.mfc)||4)),r0=mfRange(d),
  a0=op.mf0!==''&&op.mf0!=null&&Number.isFinite(+op.mf0)?+op.mf0:r0[0],a1=op.mf1!==''&&op.mf1!=null&&Number.isFinite(+op.mf1)?+op.mf1:r0[1];
 let ts=sl?Array.from({length:n},(_,k)=>a0+(a1-a0)*k/(n-1)):famTs([a0,a1],n,hostCirc(d));
 if(sl&&+d.a[3]>0)ts=ts.map(t=>+Math.min(+d.a[2],Math.max(+d.a[1],Math.round((t-d.a[1])/d.a[3])*d.a[3]+ +d.a[1])).toFixed(6));
 const get=()=>sl?d.a[0]:d.a[1],put=t=>{if(sl)d.a[0]=t;else d.a[1]=t},save=get(),outs=[];let win=null,u0=1;
 try{
  for(const t of ts){put(t);recompute();const w=tzWindow(op);win=win?{x0:Math.min(win.x0,w.x0),x1:Math.max(win.x1,w.x1),y0:Math.min(win.y0,w.y0),y1:Math.max(win.y1,w.y1)}:{x0:w.x0,x1:w.x1,y0:w.y0,y1:w.y1}}
  put(ts[0]);recompute();
  const op1=Object.assign({},op,{win:'custom',x0:win.x0,x1:win.x1,y0:win.y0,y1:win.y1,wrap:'tikz',mf:0});
  u0=tzUnit(op1,tzWindow(op1));const op2=Object.assign({},op1,{mode:'unit',size:u0});
  for(const t of ts){put(t);recompute();outs.push(tikz2(op2))}
 }finally{put(save);recompute()}
 const L=s=>s.replace(/\n$/,'').split(NL),hdEnd=a=>{let e=a.findIndex(l=>l.startsWith(BS+'begin{tikzpicture}'));while(e>=0&&e<a.length&&!/\]\s*$/.test(a[e]))e++;return e},
  F0=L(outs[0]),ie=hdEnd(F0);if(ie<0||ie>=F0.length)return outs[0];
 const colors=[],body=outs.map(s=>{const a=L(s),e=hdEnd(a),z=a.lastIndexOf(BS+'end{tikzpicture}');let c=e;for(let i=e+1;i<z;i++)if(a[i].trim().startsWith(BS+'definecolor{')){const t=a[i].trim();if(!colors.includes(t))colors.push(t);c=i}return a.slice(c+1,z)});
 const PRc=Math.pow(10,op.prec),FN=x=>String(Math.round(x*PRc)/PRc),fw=(win.x1-win.x0)*u0,fh=(win.y1-win.y0)*u0,gx=.8,labs=op.mfl=='abc'||(op.mfl=='val'&&sl),gy=labs?1.4:.8,
  fmt=t=>{let s=String(+(+t).toFixed(3));if(op.dsep==','&&s.includes('.'))s=s.replace('.','{,}');return s},
  lab=(k,t)=>op.mfl=='val'&&sl?'$'+d.n+'='+fmt(t)+'$':'('+String.fromCharCode(97+k)+')';
 const out=[...F0.slice(0,ie+1),...colors.map(c=>'  '+c),'  % '+outs.length+' khung hình theo '+(sl?'thanh trượt ':'điểm chạy ')+d.n+', xếp '+cols+' khung mỗi hàng'];
 outs.forEach((s,k)=>{const i=Math.floor(k/cols),j=k%cols;out.push('  '+BS+'begin{scope}[xshift='+FN(j*(fw+gx))+'cm, yshift='+FN(-i*(fh+gy))+'cm]',...body[k].map(l=>'  '+l));
  if(labs)out.push('    '+BS+'node[anchor=north, inner sep=3pt] at ('+FN((win.x0+win.x1)/2)+','+FN(win.y0)+') {'+lab(k,ts[k])+'};');out.push('  '+BS+'end{scope}')});
 out.push(BS+'end{tikzpicture}');window.__TZ_LM={};return wrapTikz(out.join(NL)+NL,Object.assign({},op,{fontName:op.font}))}

function spTzRender(){const op=TZ,G=spGeom(SPD),b0=Object.assign({},G.b),Z=40,u=tzUnit(op,b0),K=tzK(op,b0,u),fn=tzFont(op,K),fpt=TZ_NAMED[fn],pt=Z/28.45274,rad=3.8*.34*(op.pt??1)*K;
 spPlaceLabels(G,{u,fpt,discR:(rad+1)*PTCM});
 const b=G.b,s=u*Z,M=Math.round(.7*Z),W=Math.max(20,(b.x1-b.x0)*s),H=Math.max(20,(b.y1-b.y0)*s),th=themeOf(op),col=r=>'#'+th[ROLES[r].col],
  body=spSvg(G,{s,ox:-b.x0*s,oy:b.y1*s,col,lw:.45*op.lw*K*pt,dash:`${(2.5*pt).toFixed(2)} ${(2*pt).toFixed(2)}`,pr:rad*pt,fs:fpt*pt,pt,mono:op.theme=='den',paper:'#fff'}),VW=W+2*M,VH=H+2*M,
  real=op.pv=='real'?`width:${(VW*37.795/Z).toFixed(0)}px;max-width:none`:'width:100%;max-width:640px';
 tzGeo=null;$('#tzpv').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${VW.toFixed(1)} ${VH.toFixed(1)}" style="${real};height:auto;overflow:visible"><rect x="${-M}" y="${-M}" width="${VW.toFixed(1)}" height="${VH.toFixed(1)}" fill="#fff"/>${body}</svg>`;
 $('#tzinfo').textContent=`Hình: ${(W/Z).toFixed(1)} × ${(H/Z).toFixed(1)} cm · 1 đơn vị = ${u.toFixed(3)} cm · chữ \\${fn} (${fpt}pt)`;
 $('#tzta').value=spTikz(op);if(TZ.auto)tzAuto(false)}
// ===== Bảng biến thiên và bảng xét dấu: phân tích số học + bố cục + ghi TikZ / tkz-tab / SVG =====
// Mô tả bảng (tbl): {cols:[{x:'TeX', k:'e'|'p'|'z'|'d'}], rows:[{lb:'TeX', t:'sg'|'var', sg:[±1 mỗi khoảng], mk:['z'|'d'|'' mỗi cột], pos:[+1|-1|0], v:[[trái,phải?] mỗi cột]}]}
//   cột k: 'e' đầu mút, 'p' điểm thường, 'z' đạo hàm/biểu thức bằng 0, 'd' không xác định (gạch đôi).
const dgF=expr=>{const o={a:[String(expr)]};return x=>fnVal(o,x)};
// ---- định dạng số: ưu tiên phân số, bội của π, căn; dấu thập phân phẩy ----
function dgTex(v,ds=','){if(!Number.isFinite(v))return v>0?'+\\infty':'-\\infty';if(Math.abs(v)<1e-6)return'0';const s=v<0?'-':'',a=Math.abs(v);
 for(let q=1;q<=30;q++){const p=Math.round(a*q);if(p>0&&Math.abs(a-p/q)<1e-8*Math.max(1,a)){const g=(x,y)=>y?g(y,x%y):x,d=g(p,q);return q/d==1?s+(p/d):s+'\\frac{'+(p/d)+'}{'+(q/d)+'}'}}
 const pf=piFrac(a);if(pf&&pf[0]!=0&&Math.abs(pf[0])<=24)return tickTeX(v,true,ds);
 const a2=a*a;for(let k=1;k<=12;k++)for(let q=1;q<=9;q++){const m=a2*q*q/(k*k);if(m>1.5&&m<400&&Math.abs(m-Math.round(m))<1e-7){const mm=Math.round(m);let sq=false;for(let r=2;r*r<=mm;r++)if(mm%(r*r)==0)sq=true;if(sq)continue;const num=(k==1?'':k)+'\\sqrt{'+mm+'}';return s+(q==1?num:'\\frac{'+num+'}{'+q+'}')}}
 const t=(+a.toFixed(3)).toString();return s+(ds==','?t.replace('.','{,}'):t)}
const dgTxt=t=>String(t).replace(/\\infty/g,'∞').replace(/\\pi/g,'π').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g,'$1/$2').replace(/\\sqrt\{([^{}]*)\}/g,'√$1').replace(/\\cdot/g,'·').replace(/[{}]/g,'').replace(/\\/g,'').replace(/-/g,'−');
// giới hạn một phía của f tại x (dir=+1 từ phải, -1 từ trái): số hữu hạn hoặc ±Infinity, NaN nếu không tồn tại
function dgLim(f,x,dir){const ys=[1e-5,1e-8,1e-11,1e-14].map(e=>f(x+dir*e));if(ys.some(y=>!Number.isFinite(y)))return NaN;const y=ys[3];if(Math.abs(y)>1e4&&Math.abs(y)>Math.abs(ys[2]))return y>0?Infinity:-Infinity;
 if(Math.abs(ys[3])>Math.abs(ys[2])+.5&&Math.abs(ys[2])>Math.abs(ys[1])+.5&&Math.abs(ys[1])>Math.abs(ys[0])+.5)return y>0?Infinity:-Infinity;
 return Math.abs(ys[3]-ys[2])<1e-4*Math.max(1,Math.abs(y))?y:NaN}
function dgLimInf(f,s){const a=f(s*1e5),b=f(s*1e8);if(!Number.isFinite(b))return NaN;if(Math.abs(b)>1e4&&Math.abs(b)>Math.abs(a))return b>0?Infinity:-Infinity;if(Math.abs(b)>5&&Math.abs(b)>Math.abs(a)&&Math.abs(b-a)>1)return b>0?Infinity:-Infinity;return Math.abs(b-a)<1e-3*Math.max(1,Math.abs(b))?b:NaN}
// ---- phân tích hàm số: dom={a,b} khoảng khảo sát (bỏ trống = toàn trục), W = cửa sổ quét khi không giới hạn ----
function dgAnalyze(f,W=30,dom={}){const A0=Number.isFinite(dom.a)?dom.a:-W,B0=Number.isFinite(dom.b)?dom.b:W,N=12000,xs=[],ys=[];for(let i=0;i<=N;i++){const x=A0+(B0-A0)*i/N;xs.push(x);ys.push(f(x))}
 const fin=i=>Number.isFinite(ys[i]),h=1e-5,d=x=>(f(x+h)-f(x-h))/(2*h),bis=(a,b,g,n=70)=>{let ga=g(a);for(let k=0;k<n;k++){const m=(a+b)/2,gm=g(m);if(ga*gm<=0)b=m;else{a=m;ga=gm}}return(a+b)/2},isF=x=>Number.isFinite(f(x))?1:-1;
 let poles=[],gaps=[];
 for(let i=0;i<N;i++){const a=ys[i],b=ys[i+1];
  if(!Number.isFinite(a)&&Number.isFinite(b))gaps.push({x:bis(xs[i],xs[i+1],isF,50),side:'r'});
  else if(Number.isFinite(a)&&!Number.isFinite(b))gaps.push({x:bis(xs[i],xs[i+1],isF,50),side:'l'});
  else if(Number.isFinite(a)&&Number.isFinite(b)&&a*b<0&&Math.abs(a)>20&&Math.abs(b)>20){const p=bis(xs[i],xs[i+1],f);if(!Number.isFinite(f(p))||Math.abs(f(p))>5)poles.push(p)}}
 for(let i=1;i<N;i++){const a=Math.abs(ys[i-1]),b=Math.abs(ys[i]),c=Math.abs(ys[i+1]);if(b>200&&b>=a&&b>c&&ys[i-1]*ys[i+1]>0){let lo=xs[i-1],hi=xs[i+1];for(let k=0;k<80;k++){const m1=lo+(hi-lo)/3,m2=hi-(hi-lo)/3;if(Math.abs(f(m1))<Math.abs(f(m2)))lo=m1;else hi=m2}poles.push((lo+hi)/2)}}
 // điểm kì dị cô lập (lưới lấy mẫu rơi đúng vào nó): cặp mép trái–phải rất gần nhau
 gaps.sort((p,q)=>p.x-q.x);const used=new Set();
 for(let i=0;i+1<gaps.length;i++)if(gaps[i].side=='l'&&gaps[i+1].side=='r'&&gaps[i+1].x-gaps[i].x<.02){const s0=(gaps[i].x+gaps[i+1].x)/2,big=v=>!Number.isFinite(v)||Math.abs(v)>1e3;if(big(f(s0-1e-6))||big(f(s0+1e-6)))poles.push(s0);used.add(gaps[i]);used.add(gaps[i+1])}
 gaps=gaps.filter(g=>!used.has(g));
 const P=[...new Set(poles.map(p=>+p.toFixed(6)))].sort((a,b)=>a-b).filter((p,i,arr)=>i==0||Math.abs(p-arr[i-1])>1e-3);
 const bad=[...P,...gaps.map(g=>g.x)];
 // đầu mút của tập xác định / khoảng khảo sát
 const startFin=dom.a!==undefined&&Number.isFinite(dom.a),endFin=dom.b!==undefined&&Number.isFinite(dom.b);
 let first,last;
 if(startFin)first={x:A0,k:'e'};else if(!fin(0)){const g=gaps.find(g=>g.side=='r');first=g?{x:g.x,k:'e',edge:1}:{x:-Infinity,k:'e'};if(g)gaps=gaps.filter(q=>q!==g)}else first={x:-Infinity,k:'e'};
 if(endFin)last={x:B0,k:'e'};else if(!fin(N)){const g=[...gaps].reverse().find(g=>g.side=='l');last=g?{x:g.x,k:'e',edge:1}:{x:Infinity,k:'e'};if(g)gaps=gaps.filter(q=>q!==g)}else last={x:Infinity,k:'e'};
 // điểm tới hạn
 const crit=[];let pd=NaN,px=NaN;
 for(let i=0;i<=N;i++){const x=xs[i],near=bad.some(b=>Math.abs(b-x)<.02),dv=near||!fin(i)?NaN:d(x);
  if(Number.isFinite(pd)&&Number.isFinite(dv)&&pd*dv<0){const xc=bis(px,x,d),e=1e-4,l=d(xc-e),r=d(xc+e),zero=Math.abs(l)<2e-2&&Math.abs(r)<2e-2;if(Number.isFinite(f(xc)))crit.push({x:xc,k:zero?'z':'d'})}
  else if(Number.isFinite(dv)&&Math.abs(dv)<2e-6&&(!Number.isFinite(pd)||Math.abs(pd)>2e-6)&&Number.isFinite(f(x)))crit.push({x,k:'z'});
  pd=dv;px=x}
 const lo0=first.x,hi0=last.x,inR=x=>x>lo0+1e-6&&x<hi0-1e-6;
 const all=[...crit.filter(c=>inR(c.x)).map(c=>({x:+c.x.toFixed(7),k:c.k})),...P.filter(inR).map(x=>({x,k:'d',pole:1})),...gaps.filter(g=>inR(g.x)).map(g=>({x:+g.x.toFixed(6),k:'e',gap:g.side}))].sort((a,b)=>a.x-b.x);
 const uniq=[];for(const c of all){const l=uniq[uniq.length-1];if(l&&Math.abs(l.x-c.x)<1e-3){if(c.pole){l.pole=1;l.k='d'}else if(c.k=='d'&&l.k=='z')l.k='d'}else uniq.push(c)}
 const cols=[first,...uniq,last],n=cols.length;
 const rep=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?(a+b)/2:Number.isFinite(a)?a+Math.max(1,Math.abs(a)*.5):Number.isFinite(b)?b-Math.max(1,Math.abs(b)*.5):0,seg=[];
 for(let j=0;j+1<n;j++){let a=cols[j].x,b=cols[j+1].x,x=rep(a,b),v=d(x),k=0;while(!Number.isFinite(v)&&k++<4){x=(x+(Number.isFinite(b)?b:x+3))/2;v=d(x)}seg.push(v>0?1:v<0?-1:0)}
 const vals=cols.map((c,j)=>{const x=c.x;if(x===Infinity||x===-Infinity)return[dgLimInf(f,x>0?1:-1)];
  if(c.pole||c.k=='d'&&!Number.isFinite(f(x)))return[dgLim(f,x,-1),dgLim(f,x,1)];
  if(c.edge){const L=dgLim(f,x,j==0?1:-1);if(!Number.isNaN(L))return[L]}
  if(Number.isFinite(f(x)))return[f(x)];return[dgLim(f,x,j==0?1:j==n-1?-1:1)]});
 return{cols,seg,vals,poles:P,multi:gaps.some(g=>inR(g.x)&&g.side=='l')}}
// ---- dựng mô tả bảng biến thiên từ kết quả phân tích ----
function dgBBT(A,o={}){const n=A.cols.length,ds=o.ds||',',pos=[],cols=A.cols.map(c=>({x:dgTex(c.x,ds),k:c.k})),mk=A.cols.map(c=>c.k=='z'?'z':c.k=='d'?'d':'');
 for(let j=0;j<n;j++){const l=j>0?A.seg[j-1]:0,r=j<n-1?A.seg[j]:0;let p=0;
  if(mk[j]=='d'&&A.cols[j].pole)p=[l>0?1:-1,r>0?-1:1];
  else if(j==0)p=r>0?-1:1;else if(j==n-1)p=l>0?1:-1;else if(l>0&&r<0)p=1;else if(l<0&&r>0)p=-1;else p=0;
  pos.push(p)}
 const v=A.vals.map(vv=>vv.map(x=>Number.isNaN(x)?'':dgTex(x,ds)));
 const rows=[{lb:"y'",t:'sg',sg:A.seg.map(s=>s||1),mk},{lb:'y',t:'var',pos,v}];return{cols,rows}}
// ---- bảng xét dấu: nhiều thừa số + tích/thương ----
function dgSignTable(items,o={}){// items: [{expr, den:bool, lb}]
 const fs=items.map(it=>({...it,f:dgF(it.expr)})),roots=[],poles=[];
 for(const it of fs){const A=dgAnalyze(it.f,o.W||30);// nghiệm: đổi dấu / bằng 0
  const N=6000,W=o.W||30;let px=-W,py=it.f(px);for(let i=1;i<=N;i++){const x=-W+2*W*i/N,y=it.f(x);if(Number.isFinite(py)&&Number.isFinite(y)){if(py==0)roots.push({x:px,src:it});else if(py*y<0&&Math.abs(py)<1e4&&Math.abs(y)<1e4){let lo=px,hi=x,fl=py;for(let k=0;k<70;k++){const m=(lo+hi)/2,fm=it.f(m);if(fl*fm<=0)hi=m;else{lo=m;fl=fm}}roots.push({x:(lo+hi)/2,src:it})}else if(Math.abs(y)<1e-9&&Math.abs(py)>1e-9)roots.push({x,src:it})}px=x;py=y}
  for(const p of A.poles)poles.push({x:p,src:it})}
 const xs=[...roots.map(r=>r.x),...poles.map(p=>p.x)].sort((a,b)=>a-b),X=[];for(const x of xs)if(!X.length||Math.abs(x-X[X.length-1])>1e-4)X.push(+x.toFixed(7));
 const cols=[{x:'-\\infty',k:'e'},...X.map(x=>({x:dgTex(x,o.ds||','),k:'p'})),{x:'+\\infty',k:'e'}],n=cols.length,reps=[];
 for(let j=0;j+1<n;j++){const a=j==0?-Infinity:X[j-1],b=j==n-2?Infinity:X[j];reps.push(rep2(a,b))}
 function rep2(a,b){return Number.isFinite(a)&&Number.isFinite(b)?(a+b)/2:Number.isFinite(a)?a+Math.max(1,Math.abs(a)*.5):Number.isFinite(b)?b-Math.max(1,Math.abs(b)*.5):0}
 const rowOf=it=>{const sg=reps.map(x=>{const v=it.f(x);return v>0?1:-1}),mk=['',...X.map(x=>{const v=it.f(x),near=Math.abs(v)<1e-6;if(!Number.isFinite(v)||Math.abs(v)>1e6)return'd';return near?'z':''}),''];return{lb:it.lb||it.expr,t:'sg',sg,mk}};
 const rows=fs.map(rowOf);
 if(fs.length>1||fs.some(f=>f.den)){const sg=reps.map((x,j)=>rows.reduce((s,r,i)=>s*r.sg[j],1)),mk=['',...X.map((x,j)=>{const m=rows.map(r=>r.mk[j+1]);const dz=fs.some((it,i)=>it.den&&m[i]=='z'),dd=m.includes('d');return dd||dz?'d':m.includes('z')?'z':''}),''];rows.push({lb:o.res||'f(x)',t:'sg',sg,mk})}
 // cột x trùng nghiệm mẫu: đánh dấu 'd' ở hàng của thừa số mẫu
 fs.forEach((it,i)=>{if(it.den)rows[i].mk=rows[i].mk.map(m=>m=='z'?'d':m)});
 return{cols,rows}}
// ---- bố cục (cm) ----
function dgLayout(T,o={}){const n=T.cols.length,lgt=o.lgt||1.8,esp=o.esp||2.4,dl=o.dl||.6,rh=o.rh||.85,vh=o.vh||2.2,Wd=lgt+2*dl+(n-1)*esp,X=j=>lgt+dl+j*esp,rows=[{h:rh,t:'x'}],y0=[0];
 let y=rh;for(const r of T.rows){const h=r.t=='var'?vh:rh;rows.push({h,t:r.t,r});y0.push(y);y+=h}
 return{W:Wd,H:y,lgt,esp,dl,rh,vh,X,y0:y0.concat([y]),rows}}
// ---- nguyên thủy hình học của bảng: đoạn thẳng, mũi tên, chữ (toạ độ cm, y hướng lên, gốc ở góc trên trái) ----
function dgPrims(T,o={}){const L=dgLayout(T,o),P={lines:[],arrows:[],texts:[]},n=T.cols.length,gap=.1,Y=y=>-y,mid=(a,b)=>(a+b)/2,dbl=(r,j)=>(r.mk&&r.mk[j]=='d')||(r.t=='var'&&Array.isArray(r.pos[j]));
 P.lines.push([0,0,L.W,0],[0,0,0,Y(L.H)],[L.W,0,L.W,Y(L.H)],[0,Y(L.H),L.W,Y(L.H)],[L.lgt,0,L.lgt,Y(L.H)]);
 for(let i=1;i<L.y0.length-1;i++)P.lines.push([0,Y(L.y0[i]),L.W,Y(L.y0[i])]);
 P.texts.push({x:L.lgt/2,y:Y(L.rh/2),s:'x'});T.cols.forEach((c,j)=>P.texts.push({x:L.X(j),y:Y(L.rh/2),s:c.x}));
 T.rows.forEach((r,i)=>{const top=L.y0[i+1],bot=L.y0[i+2],cy=mid(top,bot);P.texts.push({x:L.lgt/2,y:Y(cy),s:r.lb});
  if(r.t=='sg'){for(let j=0;j+1<n;j++)P.texts.push({x:mid(L.X(j),L.X(j+1)),y:Y(cy),s:r.sg[j]>0?'+':'-'});r.mk.forEach((m,j)=>{if(m=='z')P.texts.push({x:L.X(j),y:Y(cy),s:'0'})})}});
 // gạch đôi: liên tục qua các hàng liền nhau cùng không xác định tại cột j
 for(let j=0;j<n;j++){let start=null;T.rows.forEach((r,i)=>{const top=L.y0[i+1],bot=L.y0[i+2],d=dbl(r,j);if(d&&start===null)start=top;const nextD=i+1<T.rows.length&&dbl(T.rows[i+1],j);if(start!==null&&!nextD){P.lines.push([L.X(j)-.04,Y(start),L.X(j)-.04,Y(bot)],[L.X(j)+.04,Y(start),L.X(j)+.04,Y(bot)]);start=null}})}
 // hàng biến thiên: nút chữ ở vị trí trên/dưới, mũi tên nối hai nút liên tiếp
 T.rows.forEach((r,i)=>{if(r.t!='var')return;const top=L.y0[i+1],bot=L.y0[i+2],yt=top+.5,yb=bot-.5,py=p=>p>0?yt:yb,w=s=>s?lpTextW(dgTxt(s),10)+.05:0,H=.34,nodes=[];
  for(let j=0;j<n;j++){const p=r.pos[j],v=r.v[j]||[];
   if(Array.isArray(p)){const a=v[0]??'',b=v[1]??'',wa=w(a),wb=w(b),L1={x:L.X(j)-.1-wa/2,y:py(p[0]),s:a,w:wa},R1={x:L.X(j)+.1+wb/2,y:py(p[1]),s:b,w:wb};nodes.push({L:L1,R:R1});for(const t of[L1,R1])if(t.s!=='')P.texts.push({x:t.x,y:Y(t.y),s:t.s})}
   else if(p!==0){const s=v[0]??'',t={x:L.X(j),y:py(p),s,w:w(s)};nodes.push({L:t,R:t});if(s!=='')P.texts.push({x:t.x,y:Y(t.y),s})}
   else nodes.push(null)}
  const real=nodes.map((nd,j)=>nd?j:-1).filter(j=>j>=0);
  for(let q=0;q+1<real.length;q++){const A=nodes[real[q]].R,B=nodes[real[q+1]].L;let dx=B.x-A.x,dy=B.y-A.y;const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,
    cut=(wd,hh)=>Math.min(Math.abs(ux)>1e-6?(wd/2+gap)/Math.abs(ux):1e9,Math.abs(uy)>1e-6?(hh/2+gap)/Math.abs(uy):1e9),t1=A.s?cut(A.w,H):0,t2=B.s?cut(B.w,H):0;
   if(t1+t2<len-.05)P.arrows.push([A.x+ux*t1,Y(A.y+uy*t1),B.x-ux*t2,Y(B.y-uy*t2)])}});
 return{P,L}}
// ---- ghi TikZ thuần (không cần gói ngoài) ----
function dgTikzPlain(T,op,o={}){const BS=String.fromCharCode(92),NL=String.fromCharCode(10),{P,L}=dgPrims(T,o),sb=tzStyleBlock(op,1,n=>String(+n.toFixed(3))),F=n=>String(+n.toFixed(3)),pt=(x,y)=>`(${F(x)},${F(y)})`;
 const out=[`% Geometry Studio, bảng — cần ${BS}usepackage{tikz}`,`${BS}begin{tikzpicture}[x=1cm, y=1cm, line cap=round, line join=round,`,...sb.styles.map((s,i)=>`  ${s}${i<sb.styles.length-1?',':']'}`),...sb.colors.map(([k,h])=>`  ${BS}definecolor{${k}}{HTML}{${h}}`)];
 for(const l of P.lines)out.push(`  ${BS}draw[gs-de] ${pt(l[0],l[1])} -- ${pt(l[2],l[3])};`);
 for(const a of P.arrows)out.push(`  ${BS}draw[gs-de, ->] ${pt(a[0],a[1])} -- ${pt(a[2],a[3])};`);
 for(const t of P.texts)if(t.s!=='')out.push(`  ${BS}node[font=${BS}small, inner sep=0pt, text=gsInk] at ${pt(t.x,t.y)} {$${t.s}$};`);
 out.push(`${BS}end{tikzpicture}`);return wrapTikz(out.join(NL)+NL,Object.assign({},op,{fontName:op.font||'small'}))}
// ---- ghi tkz-tab ----
function dgTikzTkz(T,op,o={}){const BS=String.fromCharCode(92),NL=String.fromCharCode(10),n=T.cols.length,esp=o.esp||2.4,rows=T.rows,lab=r=>`$${r.lb}$/${r.t=='var'?(o.vh||2.2)*0.9+.1:.8}`;
 const lines=[`% Geometry Studio, bảng — cần ${BS}usepackage{tkz-tab}`,`${BS}begin{tikzpicture}`,`  ${BS}tkzTabInit[lgt=${o.lgt||1.8},espcl=${esp},deltacl=${o.dl||.6}]{$x$/.8,${rows.map(lab).join(',')}}{${T.cols.map(c=>`$${c.x}$`).join(',')}}`];
 for(const r of rows){if(r.t=='sg'){const s=[];for(let j=0;j<n;j++){s.push(j==0?'':r.mk[j]=='d'?'d':r.mk[j]=='z'?'z':'');if(j<n-1)s.push(r.sg[j]>0?'+':'-')}
   // tkz-tab: đầu và cuối dòng để trống; xen kẽ [mốc, dấu] → {,+,z,-,z,+,}
   const seq=[''];for(let j=0;j<n-1;j++){seq.push(r.sg[j]>0?'+':'-');seq.push(j<n-2?(r.mk[j+1]=='d'?'d':r.mk[j+1]=='z'?'z':'t'):'')}
   lines.push(`  ${BS}tkzTabLine{${seq.join(',')}}`)}
  else{const it=[];for(let j=0;j<n;j++){const p=r.pos[j],v=r.v[j]||[];if(p instanceof Array)it.push(`${p[0]>0?'+':'-'}D${p[1]>0?'+':'-'}/$${v[0]??''}$/$${v[1]??''}$`);else if(p===0)it.push('R/');else it.push(`${p>0?'+':'-'}/$${v[0]??''}$`)}
   lines.push(`  ${BS}tkzTabVar{${it.join(', ')}}`)}}
 lines.push(`${BS}end{tikzpicture}`);return wrapTikz(lines.join(NL)+NL,Object.assign({},op,{fontName:op.font||'small',needTkz:1}))}
// ---- SVG xem trước ----
function dgSvg(T,o={},sc=40,col){const{P,L}=dgPrims(T,o),f=n=>n.toFixed(2),ink=col||'#16275E',X=x=>x*sc,Y=y=>y*sc;let s='';
 for(const l of P.lines)s+=`M${f(X(l[0]))} ${f(Y(-l[1]))}L${f(X(l[2]))} ${f(Y(-l[3]))}`;
 let out=`<path d="${s}" stroke="${ink}" stroke-width="1.2" fill="none"/>`;
 for(const a of P.arrows){const x1=X(a[0]),y1=Y(-a[1]),x2=X(a[2]),y2=Y(-a[3]),an=Math.atan2(y2-y1,x2-x1),hl=8,hw=3.2;out+=`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="${ink}" stroke-width="1.2" fill="none"/><path d="M${f(x2)} ${f(y2)}L${f(x2-hl*Math.cos(an)+hw*Math.sin(an))} ${f(y2-hl*Math.sin(an)-hw*Math.cos(an))}L${f(x2-hl*Math.cos(an)-hw*Math.sin(an))} ${f(y2-hl*Math.sin(an)+hw*Math.cos(an))}Z" fill="${ink}"/>`}
 for(const t of P.texts)if(t.s!=='')out+=`<text x="${f(X(t.x))}" y="${f(Y(-t.y))}" text-anchor="middle" dominant-baseline="central" fill="${ink}" style="font:italic 400 ${sc*.42}px 'Crimson Pro',Georgia,serif;${/^[+\-0-9]/.test(t.s)||t.s=='0'?'font-style:normal':''}">${esc(dgTxt(t.s))}</text>`;
 return{svg:out,W:X(L.W),H:Y(L.H)}}
// ===== Giao diện "Bảng và sơ đồ": bảng biến thiên, bảng xét dấu =====
Object.assign(HELP,{
 'tb.expr':{t:'Hàm số',b:['Gõ biểu thức theo <i>x</i>, ví dụ <code>x^3-3x</code>, <code>(2x+1)/(x-1)</code>, <code>sqrt(x)</code>, <code>abs(x)</code>, <code>sin(x)</code>.','Ứng dụng tự tìm cực trị, tiệm cận đứng, giới hạn ở vô cực và dấu của y\', rồi điền sẵn vào bảng. Bạn sửa được từng ô sau đó.'],tip:'Nếu kết quả chưa đúng ý, sửa trực tiếp các ô bên dưới: bảng cập nhật ngay.'},
 'tb.dom':{t:'Khoảng khảo sát',b:['Để trống là khảo sát trên toàn bộ tập xác định (từ −∞ đến +∞). Điền hai đầu mút để chỉ xét một đoạn, ví dụ <code>0</code> đến <code>2pi</code> cho hàm lượng giác.','Có thể gõ <code>pi</code>, <code>sqrt(2)</code>, <code>1/2</code>.']},
 'tb.cols':{t:'Các cột của bảng',b:['Mỗi cột là một giá trị của <i>x</i>. <b>Loại</b>:','<b>Đầu mút</b>: −∞, +∞ hoặc biên của tập xác định.','<b>y\' = 0</b>: điểm có đạo hàm bằng 0 (ghi số 0 trong dòng y\').','<b>Không xác định</b>: gạch đôi, thường là tiệm cận đứng.','<b>Thường</b>: chỉ ghi giá trị x, không ghi gì ở dòng y\'.']},
 'tb.pos':{t:'Vị trí giá trị y',b:['Giá trị y của cột nằm ở <b>trên</b> (cực đại, +∞) hay <b>dưới</b> (cực tiểu, −∞) của dòng biến thiên. Chọn "không ghi" cho điểm mà hàm chỉ đi qua (ví dụ điểm có y\'=0 nhưng không đổi dấu).']},
 'tb.style':{t:'Kiểu mã bảng',b:['<b>TikZ thuần</b>: chỉ cần gói <code>tikz</code>; bảng vẽ bằng đường và mũi tên, bạn sửa được từng phần.','<b>tkz-tab</b>: dùng gói <code>tkz-tab</code> (có trong TeX Live đầy đủ) với lệnh <code>\\tkzTabInit</code>, <code>\\tkzTabLine</code>, <code>\\tkzTabVar</code>, ngắn gọn và quen thuộc.']},
 'tb.size':{t:'Kích thước bảng',b:['<b>Khoảng cách cột</b>: chiều rộng mỗi khoảng giữa hai giá trị x.','<b>Cột nhãn</b>: bề rộng cột ghi x, y\', y.','<b>Cao hàng y</b>: chiều cao của dòng biến thiên.']},
 'tb.sign':{t:'Các thừa số',b:['Mỗi dòng một biểu thức theo <i>x</i>, ví dụ <code>x-1</code>, <code>x^2-4</code>, <code>2x+3</code>.','Dòng bắt đầu bằng <code>/</code> là thừa số ở <b>mẫu</b>; nghiệm của nó được ghi bằng gạch đôi.','Có từ hai thừa số trở lên thì thêm dòng cuối là dấu của tích hoặc thương.']}
});
const DGS={kind:'bbt',expr:'x^3-3x',da:'',db:'',res:'f(x)',signText:'x-1\nx+2\n/x-3',dl:"y'",yl:'y',T:null,esp:2.4,lgt:1.8,vh:2.2,note:''};
try{const j=localStorage.getItem('gs_table');if(j)Object.assign(DGS,JSON.parse(j))}catch(e){}
function dgOpts(){return{esp:DGS.esp,lgt:DGS.lgt,vh:DGS.vh,ds:TZ.dsep||','}}
const dgBound=t=>{t=String(t||'').trim();return t?spNum(t):undefined};
function dgCompute(){try{DGS.note='';if(DGS.kind=='bbt'){const A=dgAnalyze(dgF(DGS.expr),30,{a:dgBound(DGS.da),b:dgBound(DGS.db)});if(A.multi)DGS.note='Tập xác định gồm nhiều khoảng: hãy kiểm tra lại bảng và chỉnh tay nếu cần.';DGS.T=dgBBT(A,{ds:TZ.dsep||','});DGS.T.rows[0].lb=DGS.dl;DGS.T.rows[1].lb=DGS.yl}
 else{const items=DGS.signText.split(/\n/).map(x=>x.trim()).filter(Boolean).map(l=>({expr:l.replace(/^\//,''),den:l[0]=='/',lb:l.replace(/^\//,'')}));if(!items.length)throw new Error('Chưa có thừa số nào');DGS.T=dgSignTable(items,{ds:TZ.dsep||',',res:DGS.res})}}catch(e){DGS.note='Không phân tích được: '+e.message}}
function dgCode(op){const T=DGS.T;if(!T)return'% Chưa có bảng';op=Object.assign({},TZ,op||{});return op.tbstyle=='tkz'?dgTikzTkz(T,op,dgOpts()):dgTikzPlain(T,op,dgOpts())}
function dgTzRender(){const T=DGS.T,op=TZ;if(!T){$('#tzpv').innerHTML='';$('#tzta').value='% Chưa có bảng';return}
 const r=dgSvg(T,dgOpts(),40,'#'+themeOf(op).ink),M=20;tzGeo=null;
 $('#tzpv').innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${(r.W+2*M).toFixed(1)} ${(r.H+2*M).toFixed(1)}" style="width:100%;max-width:${Math.round(r.W+2*M)}px;height:auto;overflow:visible"><rect x="${-M}" y="${-M}" width="${(r.W+2*M).toFixed(1)}" height="${(r.H+2*M).toFixed(1)}" fill="#fff"/>${r.svg}</svg>`;
 $('#tzinfo').textContent=`Bảng: ${(r.W/40).toFixed(1)} × ${(r.H/40).toFixed(1)} cm · ${T.cols.length} cột`;$('#tzta').value=dgCode(op);if(TZ.auto)tzAuto(false)}
(function(){
 const ws=document.createElement('div');ws.id='table';ws.className='ws';ws.hidden=true;
 ws.innerHTML=`<div id="dtoolbar" role="toolbar" aria-label="Loại bảng"><div class="segctl" role="group" aria-label="Loại bảng"><button type="button" data-k="bbt">Bảng biến thiên</button><button type="button" data-k="sign">Bảng xét dấu</button></div><span class="grow"></span></div>
 <main id="dmain"><aside id="dleft" aria-label="Nhập dữ liệu bảng"></aside><div id="dstage"><div id="dpaper" class="tzpv"></div><div id="dnote" role="status"></div></div><aside id="dright" aria-label="Bảng và xuất"></aside></main>`;
 ws.querySelector('#dstage').prepend(ws.querySelector('#dtoolbar'));document.getElementById('space').after(ws);
 const q$=s=>ws.querySelector(s),sv=()=>{try{localStorage.setItem('gs_table',JSON.stringify({kind:DGS.kind,expr:DGS.expr,da:DGS.da,db:DGS.db,res:DGS.res,signText:DGS.signText,dl:DGS.dl,yl:DGS.yl,esp:DGS.esp,lgt:DGS.lgt,vh:DGS.vh}))}catch(e){}};
 const sel=(a,opts,cur)=>`<select ${a}>${opts.map(([v,l])=>`<option value="${v}"${String(cur)==String(v)?' selected':''}>${l}</option>`).join('')}</select>`;
 function colsHTML(){const T=DGS.T;if(!T)return'';const n=T.cols.length,sg=T.rows[0].sg,v=T.rows[1]&&T.rows[1].t=='var'?T.rows[1]:null;let h='';
  T.cols.forEach((c,j)=>{const m=T.rows[0].mk[j],kind=m=='z'?'z':m=='d'?'d':c.k=='e'?'e':'p',p=v?v.pos[j]:0;
   h+=`<div class="dcol" data-j="${j}"><div class="dch"><b>Cột ${j+1}</b>${j>0&&j<n-1?`<button type="button" class="sm" data-del="${j}">Xóa cột</button>`:''}</div>
   <div class="fld"><label>x =</label><div class="ctl"><input type="text" data-f="x" value="${esc(c.x)}" aria-label="giá trị x cột ${j+1}"></div><span></span></div>
   <div class="fld"><span class="lb">Loại${I('tb.cols')}</span><div class="ctl">${sel('data-f="k"',[['e','Đầu mút'],['p','Thường'],['z',"y'=0"],['d','Không xác định']],kind)}</div></div>
   ${j<n-1?`<div class="fld"><label>Dấu y' sau</label><div class="ctl">${sel('data-f="sg"',[[1,'+ (tăng)'],[-1,'− (giảm)']],sg[j])}</div><span></span></div>`:''}
   ${v?(Array.isArray(p)?`<div class="fld"><span class="lb">Giá trị trái${I('tb.pos')}</span><div class="ctl">${sel('data-f="p0"',[[1,'trên'],[-1,'dưới']],p[0])}<input type="text" data-f="v0" value="${esc((v.v[j]||[])[0]??'')}"></div></div><div class="fld"><label>Giá trị phải</label><div class="ctl">${sel('data-f="p1"',[[1,'trên'],[-1,'dưới']],p[1])}<input type="text" data-f="v1" value="${esc((v.v[j]||[])[1]??'')}"></div><span></span></div>`:`<div class="fld"><span class="lb">Giá trị y${I('tb.pos')}</span><div class="ctl">${sel('data-f="p"',[[1,'trên'],[-1,'dưới'],[0,'không ghi']],p)}<input type="text" data-f="v0" value="${esc((v.v[j]||[])[0]??'')}"></div></div>`):''}</div>`});
  return h+`<div class="row"><button type="button" id="dadd">+ Thêm cột</button></div>`}
 function leftHTML(){const d=DGS;if(d.kind=='bbt')return`<div class="ph"><h3>Hàm số</h3></div><div style="padding:0 16px">${fld('y =','tb.expr',`<input type="text" id="dexpr" value="${esc(d.expr)}" spellcheck="false" autocomplete="off" aria-label="Biểu thức hàm số">`)}${fld('Khoảng khảo sát','tb.dom',`<input type="text" data-d="da" value="${esc(d.da)}" placeholder="−∞" aria-label="Từ" style="width:70px"><span class="val">đến</span><input type="text" data-d="db" value="${esc(d.db)}" placeholder="+∞" aria-label="Đến" style="width:70px">`)}${fld('Nhãn dòng y\'','',`<input type="text" data-d="dl" value="${esc(d.dl)}">`)}${fld('Nhãn dòng y','',`<input type="text" data-d="yl" value="${esc(d.yl)}">`)}<div class="row"><button type="button" id="dauto" class="primary">Phân tích lại</button></div></div><div class="ph"><h3>Các cột</h3>${I('tb.cols')}</div><div id="dcols" style="padding:0 16px 16px">${colsHTML()}</div>`;
  return`<div class="ph"><h3>Thừa số</h3>${I('tb.sign')}</div><div style="padding:0 16px">${fld('Nhãn dòng cuối','',`<input type="text" data-d="res" value="${esc(d.res)}">`)}<textarea id="dsign" rows="6" spellcheck="false" aria-label="Các thừa số, mỗi dòng một biểu thức">${esc(d.signText)}</textarea><div class="row"><button type="button" id="dauto" class="primary">Phân tích lại</button></div></div>`}
 function rightHTML(){return`<h4>Kích thước${I('tb.size')}</h4><div>${fld('Khoảng cột','',`<input type="range" data-s="esp" min="1.4" max="4" step=".1" value="${DGS.esp}"><span class="val">${DGS.esp}</span>`)}${fld('Cột nhãn','',`<input type="range" data-s="lgt" min="1" max="3" step=".1" value="${DGS.lgt}"><span class="val">${DGS.lgt}</span>`)}${DGS.kind=='bbt'?fld('Cao hàng y','',`<input type="range" data-s="vh" min="1.4" max="3.6" step=".1" value="${DGS.vh}"><span class="val">${DGS.vh}</span>`):''}</div>
  <h4>Kiểu mã${I('tb.style')}</h4><div>${fld('Kiểu bảng','tb.style',sel('data-t="tbstyle"',[['plain','TikZ thuần'],['tkz','tkz-tab']],TZ.tbstyle))}</div><h4>Xuất</h4><div class="row"><button class="primary" id="dexp" style="flex:1 1 100%">Xuất TikZ…</button></div>`}
 function render(){const T=DGS.T,paper=q$('#dpaper');if(!T){paper.innerHTML='';q$('#dnote').textContent=DGS.note;return}
  const r=dgSvg(T,dgOpts(),48,'#'+themeOf(TZ).ink),M=24;paper.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${(r.W+2*M).toFixed(1)} ${(r.H+2*M).toFixed(1)}" style="width:${Math.round(r.W+2*M)}px;max-width:100%;height:auto;overflow:visible"><rect x="${-M}" y="${-M}" width="${(r.W+2*M).toFixed(1)}" height="${(r.H+2*M).toFixed(1)}" fill="#fff"/>${r.svg}</svg>`;q$('#dnote').textContent=DGS.note}
 function build(){q$('#dleft').innerHTML=leftHTML();q$('#dright').innerHTML=rightHTML();ws.querySelectorAll('.segctl button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k==DGS.kind)));render()}
 let t0=0;const redo=()=>{clearTimeout(t0);t0=setTimeout(()=>{dgCompute();q$('#dcols')&&(q$('#dcols').innerHTML=colsHTML());render();sv()},250)};
 // ---- sửa cột trực tiếp ----
 function editCol(e){const el=e.target,f=el.dataset.f,box=el.closest('.dcol');if(!f||!box)return;const j=+box.dataset.j,T=DGS.T,n=T.cols.length,r0=T.rows[0],r1=T.rows[1];
  if(f=='x')T.cols[j].x=el.value;
  else if(f=='k'){const k=el.value;r0.mk[j]=k=='z'?'z':k=='d'?'d':'';T.cols[j].k=k=='e'?'e':k;if(r1&&r1.t=='var'){r1.pos[j]=k=='d'?[1,-1]:(Array.isArray(r1.pos[j])?1:r1.pos[j]);if(k!='d'&&Array.isArray(r1.v[j])&&r1.v[j].length>1)r1.v[j]=[r1.v[j][0]]}}
  else if(f=='sg')r0.sg[j]=+el.value;
  else if(f=='p')r1.pos[j]=+el.value;else if(f=='p0'){r1.pos[j][0]=+el.value}else if(f=='p1'){r1.pos[j][1]=+el.value}
  else if(f=='v0'){(r1.v[j]=r1.v[j]||[])[0]=el.value}else if(f=='v1'){(r1.v[j]=r1.v[j]||[])[1]=el.value}
  render();if(e.type=='change'&&(f=='k'||f=='p'))q$('#dcols').innerHTML=colsHTML()}
 ws.addEventListener('input',e=>{const t=e.target;
  if(t.id=='dexpr'){DGS.expr=t.value;redo()}else if(t.id=='dsign'){DGS.signText=t.value;redo()}
  else if(t.dataset.d&&(t.dataset.d=='da'||t.dataset.d=='db')){DGS[t.dataset.d]=t.value;redo()}
  else if(t.dataset.d){DGS[t.dataset.d]=t.value;if(DGS.T){DGS.T.rows[0].lb=DGS.kind=='bbt'?DGS.dl:DGS.T.rows[0].lb;if(DGS.kind=='bbt')DGS.T.rows[1].lb=DGS.yl;else DGS.T.rows[DGS.T.rows.length-1].lb=DGS.res}render();sv()}
  else if(t.dataset.s){DGS[t.dataset.s]=+t.value;const v=t.parentNode.querySelector('.val');if(v)v.textContent=t.value;render();sv()}
  else if(t.dataset.f)editCol(e)});
 ws.addEventListener('change',e=>{const t=e.target;if(t.dataset.f)editCol(e);else if(t.dataset.t){TZ[t.dataset.t]=t.value;tzSave&&tzSave()}});
 ws.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id=='dauto'){dgCompute();build();sv()}
  else if(b.id=='dexp')openTikz();
  else if(b.id=='dadd'&&DGS.T){const T=DGS.T,n=T.cols.length,at=n-1,p=T.cols[at-1];T.cols.splice(at,0,{x:'0',k:'p'});T.rows.forEach(r=>{if(r.t=='sg'){r.sg.splice(at,0,r.sg[at-1]||1);r.mk.splice(at,0,'')}else{r.pos.splice(at,0,0);r.v.splice(at,0,[''])}});q$('#dcols').innerHTML=colsHTML();render()}
  else if(b.dataset.del!=null&&DGS.T){const j=+b.dataset.del,T=DGS.T;T.cols.splice(j,1);T.rows.forEach(r=>{if(r.t=='sg'){r.sg.splice(j,1);r.mk.splice(j,1)}else{r.pos.splice(j,1);r.v.splice(j,1)}});q$('#dcols').innerHTML=colsHTML();render()}});
 ws.querySelector('.segctl').onclick=e=>{const b=e.target.closest('button');if(!b)return;DGS.kind=b.dataset.k;dgCompute();build();sv()};
 registerModule({id:'table',n:'Bảng và sơ đồ',ws:'table',show(){$('#undo').disabled=$('#redo').disabled=true;if(!DGS.T)dgCompute();build()}});
})();
function init(){const r=cv.getBoundingClientRect();G.view.ox=(r.width||800)/2;G.view.oy=(r.height||600)/2;let s=null;try{s=localStorage.getItem('gs')}catch(e){}
 if(s){try{load(s)}catch(e){s=null}}
 if(!s){const A=mk('P',[-3,-1.5]),B=mk('P',[3,-1.5]),C=mk('P',[0.8,2.8]);mk('Poly',[A.id,B.id,C.id]);mk('Ang',[B.id,A.id,C.id]);mk('Ang',[C.id,B.id,A.id]);mk('Ang',[A.id,C.id,B.id])}
 hist=[snap()];hi=0;setTool('sel');addEventListener('resize',render)}
$('#props').addEventListener('input',e=>{const i=e.target.dataset.ai,o=byId(sel);if(i==null||!o)return;const v=e.target.value;o.a[+i]=v.trim()!==''&&!isNaN(+v)?+v:v;recompute();render()});
$('#props').addEventListener('change',e=>{});
// Chuyển từ 11-state.js: khi tách file, observer này có thể chạy trước khi render() được nạp.
new ResizeObserver(()=>{R=null;render()}).observe(cv);
init();
// ===== API nhúng: iframe + postMessage =====
// Trang chủ gửi {gs:1, id, op, ...}; Geometry Studio trả {gs:1, id, ok, value|error}.
// Sự kiện từ Geometry Studio: {gs:1, event:'ready'|'change'}.
// op: ping | getTikz{options} | getJson | load{json} | run{input} | clear
// Chỉ nhận thư từ cửa sổ cha, và chỉ từ origin được phép (GS_CONFIG.allowedOrigins, hoặc origin của trang đang nhúng).
(function(){
 if(window.parent===window)return;
 const allowed=new Set((window.GS_CONFIG&&GS_CONFIG.allowedOrigins)||[]);
 let ref=null;try{ref=document.referrer?new URL(document.referrer).origin:null}catch(e){}
 const targets=allowed.size?[...allowed]:ref?[ref]:[];
 const okOrigin=o=>allowed.size?allowed.has(o):(o===ref||o===location.origin);
 const post=(m,o)=>{try{parent.postMessage(Object.assign({gs:1},m),o)}catch(e){}};
 const TIKZ_KEYS=['size','mode','fit','font','lw','pt','prec','wrap','cap','lab','engine'];
 const ops={
  ping:()=>true,
  getTikz:a=>{const o={};for(const k of TIKZ_KEYS)if(a.options&&k in a.options)o[k]=a.options[k];return tzGenerate(o)},
  getJson:()=>snap(),
  load:a=>{if(typeof a.json!=='string')throw new Error('Thiếu json');load(a.json);commit();return true},
  run:a=>{const n0=nid;try{runInput(String(a.input));recompute();commit();return true}catch(x){objs=objs.filter(o=>o.id<n0);nid=n0;recompute();throw x}},
  clear:()=>{objs=[];nid=1;sel=null;pend=[];recompute();commit();return true}
 };
 addEventListener('message',e=>{const d=e.data;if(!d||d.gs!==1||e.source!==parent||!okOrigin(e.origin))return;
  try{if(!ops[d.op])throw new Error('Lệnh không hỗ trợ: '+d.op);post({id:d.id,ok:true,value:ops[d.op](d)},e.origin)}
  catch(x){post({id:d.id,ok:false,error:String(x&&x.message||x)},e.origin)}});
 // Báo cho trang chủ mỗi khi hình thay đổi (commit gọi sau mọi thao tác của người dùng)
 const c0=commit;let t=0;
 commit=function(){const r=c0.apply(this,arguments);clearTimeout(t);t=setTimeout(()=>targets.forEach(o=>post({event:'change'},o)),150);return r};
 targets.forEach(o=>post({event:'ready'},o));
})();

/*GRAPH-V9-INIT*/
$('#props').addEventListener('click',e=>{const pb=e.target.closest('[data-patk]');if(pb){const o=byId(sel);if(o){o.s.fm=pb.dataset.patk;commitKeep();refresh()}return}
 const b=e.target.closest('[data-fnact],[data-ineqact]');if(!b)return;const o=byId(sel);if(!o)return;
 if(b.dataset.fnact=='axes'&&o.t=='Fn'){const n=fnAxisPoints(o);commit();const m=$('#fnmsg');if(m)m.textContent=n?'Đã thêm '+n+' điểm.':'Không có giao điểm mới trong khung nhìn.'}
 else if(b.dataset.ineqact=='verts'){const vs=ineqVerts();let n=0;for(const[x,y]of vs)if(!objs.some(p=>p.t=='P'&&p.v&&Math.hypot(p.v[0]-x,p.v[1]-y)<1e-7)){mk('P',[+x.toFixed(10),+y.toFixed(10)]);n++}
  commit();const m=$('#iqmsg');if(m)m.textContent=vs.length?'Miền nghiệm có '+vs.length+' đỉnh'+(n?'; đã thêm '+n+' điểm.':' (đã có sẵn).'):'Không có đỉnh (miền rỗng hoặc không bị chặn).'}});
