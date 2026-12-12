# ===== Phần 13 (v9): giao điểm TỔNG QUÁT — mọi cặp đối tượng (hàm số, đường ẩn, đường cong, bất phương trình, đường thẳng, đường tròn, trục Ox/Oy) =====
XPT_BLOCK = r'''
// Trục toạ độ là hai "đường thẳng" thật (id -1, -2): dùng được cho giao điểm, điểm trên trục, vuông góc, song song… như mọi đường thẳng
function axObj(id){axObj.c=axObj.c||{};if(!axObj.c[id])axObj.c[id]=id===-1?{id:-1,t:'Line',n:'xAxis',axis:'x',a:[],s:{},v:{p:[0,0],d:[1,0],lo:-Infinity,hi:Infinity}}:{id:-2,t:'Line',n:'yAxis',axis:'y',a:[],s:{},v:{p:[0,0],d:[0,1],lo:-Infinity,hi:Infinity}};return axObj.c[id]}
const edgeId=(pid,k)=>-(1000+pid*100+k);
function edgeObj(id){const n=-id-1000,pid=Math.floor(n/100),k=n%100,P=objs.find(o=>o.id===pid);if(!P||!(P.t==='Poly'||P.t==='PLine')||!Array.isArray(P.v))return null;const V=P.v,m=V.length,A=V[k],B=V[(k+1)%m];if(!A||!B||(P.t==='PLine'&&k>=m-1))return null;return{id,t:'Seg',n:P.n+'_'+(k+1),a:[],s:{},v:{p:A,d:[B[0]-A[0],B[1]-A[1]],lo:0,hi:1},poly:pid}}
function pseudoObj(id){return id>-1000?axObj(id):edgeObj(id)}
const pathKind=o=>!!(o&&o.v&&(isL(o)||isC(o)||isAr(o)||o.t==='Fn'||o.t==='Curve'||o.t==='Impl'||o.t==='Ineq'||o.t==='Ell'||o.t==='Hyp'||o.t==='Parab'||o.t==='Con5'));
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
 if(o.t==='Impl'||o.t==='Ineq')return ineqH(o,x,y);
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
 if(o.t==='Impl'||o.t==='Ineq')return regionOf(o,bx,W,H).lines;return[]}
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
function xMake(A,B,k,q){if((isL(A)||isL(B)||isC(A)||isC(B))&&(isL(A)||isC(A))&&(isL(B)||isC(B))){if(objs.some(o=>o.t==='Inter'&&o.a[0]===A.id&&o.a[1]===B.id&&o.a[2]===k))return null;return mk('Inter',[A.id,B.id,k])}
 const all=xAll(A,B);let kk=0,bd=1e18;all.forEach((p,i)=>{const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<bd){bd=d;kk=i}});
 if(objs.some(o=>o.t==='XPt'&&o.a[0]===A.id&&o.a[1]===B.id&&o.v&&Math.hypot(o.v[0]-q[0],o.v[1]-q[1])<1e-6*(1+Math.hypot(q[0],q[1]))))return null;
 return mk('XPt',[A.id,B.id,kk,q[0],q[1]])}
function xInterAll(A,B,only){let n=0,last=null;if((isL(A)||isC(A))&&(isL(B)||isC(B))){for(const k of[0,1]){if(only!=null&&only!==k)continue;if(A.v&&B.v&&inter(A.v,B.v,k)){const q=xMake(A,B,k,inter(A.v,B.v,k));if(q){n++;last=q}}}return last}
 const all=xAll(A,B);all.slice(0,40).forEach((p,k)=>{if(only!=null&&only!==k)return;const q=xMake(A,B,k,p);if(q){n++;last=q}});return last}
// lệnh Intersect(A, B [, k]) khi có đường không phải thẳng/tròn (hoặc có trục): trả về điểm vừa tạo, hoặc undefined nếu để mã cũ xử lý
function xCmd(A){const a=A[0],b=A[1];if(!a||!b||!pathKind(a)||!pathKind(b))return;if((isL(a)||isC(a))&&(isL(b)||isC(b)))return;
 const idx=A[2]&&A[2].num!==undefined?Math.round(A[2].num)-1:null,r=xInterAll(a,b,idx);if(!r)throw new Error('Không có giao điểm trong khung nhìn hiện tại (hãy thu nhỏ để thấy rộng hơn)');return r}
function pseudoHL(ids,v,W,H){let h='';const st=' fill="none" stroke="var(--ac)" stroke-width="9" opacity=".25" stroke-linecap="round"/>';for(const id of new Set(ids)){if(!(id<0))continue;if(id===-1)h+=`<path d="M0 ${v.oy.toFixed(2)}H${W}"`+st;else if(id===-2)h+=`<path d="M${v.ox.toFixed(2)} 0V${H}"`+st;else{const e=edgeObj(id);if(e){const a=e.v.p,b=[a[0]+e.v.d[0],a[1]+e.v.d[1]];h+=`<path d="M${(v.ox+a[0]*v.s).toFixed(2)} ${(v.oy-a[1]*v.s).toFixed(2)}L${(v.ox+b[0]*v.s).toFixed(2)} ${(v.oy-b[1]*v.s).toFixed(2)}"`+st}}}return h}
function fnAxisPoints(o){let n=0;for(const ax of[axObj(-1),axObj(-2)]){const before=objs.length;xInterAll(o,ax);n+=objs.length-before}return n}
// màu điểm trên màn hình: điểm tự do (tím) và điểm phụ thuộc (xám); không áp dụng cho TikZ / xem trước
function ptDS(o,ex){if(ex||G.ptdep===0||o.s.c!==undefined||(o.s.role&&o.s.role!=='de'))return null;return(o.t==='P'||o.t==='On')?{f:'#8b7cff',s:'#5b47e6'}:{f:'#707782',s:'#454b53'}}
'''

def apply(P, PF=None):
    P.rep('/*GRAPH-V9-END*/', XPT_BLOCK + '/*GRAPH-V9-END*/', 'chèn lõi giao điểm tổng quát')
    # trục là đối tượng thật id -1, -2
    P.rep("const byId=id=>objs.find(o=>o.id===id);", "const byId=id=>id<0?pseudoObj(id):objs.find(o=>o.id===id);", 'byId: trục toạ độ và cạnh đa giác')
    P.rep("if(/^(xAxis|Ox|truc_?x)$/i.test(s))return{axis:'x'};if(/^(yAxis|Oy|truc_?y)$/i.test(s))return{axis:'y'};", "if(/^(xAxis|Ox|truc_?x)$/i.test(s))return axObj(-1);if(/^(yAxis|Oy|truc_?y)$/i.test(s))return axObj(-2);", 'argObj: xAxis/yAxis là đối tượng')
    # công cụ Điểm / Giao điểm: xpt() mới
    P.rep("function xpt(){const r=cv.getBoundingClientRect(),m=", "function xptOld(){const r=cv.getBoundingClientRect(),m=", 'xpt cũ đổi tên')
    P.rep("if(X){const q=mk('Inter',[X.a.id,X.b.id,X.k]);", "if(X){const q=xMake(X.a,X.b,X.k,X.q)||(hint('Giao điểm này đã có.'),null);if(!q){pend=[];return render()}", 'click: tạo giao điểm tổng quát')
    P.rep("const okt=(h,c)=>h&&(c=='P'?isP(h):c=='L'?isL(h):c=='C'?isC(h):c=='O'?isL(h)||isC(h):", "const okt=(h,c)=>h&&(c=='P'?isP(h):c=='L'?isL(h):c=='C'?isC(h):c=='O'?isL(h)||isC(h)||h.t==='Fn'||h.t==='Curve'||h.t==='Impl'||h.t==='Ineq':", 'okt: đối tượng đường tổng quát')
    P.rep("if(tool=='Inter'){const a=byId(args[0]).v,b=byId(args[1]).v;let n=0;if(a&&b)for(const k of[0,1])if(inter(a,b,k)){mk('Inter',[...args,k]);n++}if(!n)hint('Không có giao điểm.')}", "if(tool=='Inter'){const A0=byId(args[0]),B0=byId(args[1]);if(!(A0&&B0&&A0.v&&B0.v&&xInterAll(A0,B0)))hint('Không có giao điểm.')}", 'công cụ Giao điểm: mọi cặp')
    P.rep("else if(tool=='On'){const o=byId(args[0]);mk('On',[o.id,par(o,lastW)])}", "else if(tool=='On'){const o=byId(args[0]);mk('On',o.t==='Impl'?[o.id,lastW[0],lastW[1]]:[o.id,par(o,lastW)])}", 'công cụ Điểm trên ĐT: đường ẩn')
    # trục toạ độ cũng chọn được khi dùng các công cụ dựng hình (không phải Chung/Ẩn)
    P.rep("if(d<7)return o}return ineqHit(m", "if(d<7)return o}if(tool!=='sel'&&tool!=='Hide'&&G.axes!==0)for(const id of[-1,-2]){const ao=axObj(id);if(dpx(ao,m)<7)return ao}return ineqHit(m", 'hit: trục toạ độ khi dựng hình')
    # kiểu mới của điểm giao
    P.rep("'SL','RefC','FPt','IVert'];", "'SL','RefC','FPt','IVert','XPt'];", 'PK: XPt')
    P.rep("case'IVert':{const q=ivertList()[A[0]];if(q)v=[q[0],q[1]];break}", "case'IVert':{const q=ivertList()[A[0]];if(q)v=[q[0],q[1]];break}\n case'XPt':{const a0=byId(A[0]),b0=byId(A[1]);if(a0&&b0&&a0.v&&b0.v){const q=xTrack(o,a0,b0);if(q){const zc=c=>Math.abs(c)<1e-11?0:c;v=[zc(q[0]),zc(q[1])];A[3]=v[0];A[4]=v[1]}}break}", 'comp0: XPt')
    P.rep("FCalc:1,ALine:1,IVert:0,Check:0}", "FCalc:1,ALine:1,IVert:0,XPt:2,Check:0}", 'NR: XPt')
    P.rep("IVert:'Đỉnh miền nghiệm',", "IVert:'Đỉnh miền nghiệm',XPt:'Giao điểm',", 'TN: XPt')
    P.rep("if(o.t=='IVert')return NB+'Đỉnh '+(a[0]+1)+' của miền nghiệm';", "if(o.t=='IVert')return NB+'Đỉnh '+(a[0]+1)+' của miền nghiệm';if(o.t=='XPt')return NB+'Intersect('+nn(a[0])+', '+nn(a[1])+')';", 'defn: XPt')
    P.rep("IVert:()=>o.v?`(${+o.v[0].toFixed(6)}, ${+o.v[1].toFixed(6)})`:'(0, 0)',", "XPt:()=>`Intersect(${N(a[0])}, ${N(a[1])}, ${+a[2]+1})`,\nIVert:()=>o.v?`(${+o.v[0].toFixed(6)}, ${+o.v[1].toFixed(6)})`:'(0, 0)',", 'GeoGebra: XPt')
    # lệnh Intersect tổng quát
    P.rep("case'Intersect':{if(A[0]&&A[0].t=='Fn')return fnIntersect(A);", "case'Intersect':{{const xr=xCmd(A);if(xr)return xr}", 'Intersect: mọi cặp đường')
    # điểm giao ở gốc toạ độ tự đặt tên O
    P.rep("function mk(t,a,s){const o={id:nid++,t,a,n:nm(t),s:s||{}};o.v=comp(o);objs.push(o);return o}", "function mk(t,a,s){const o={id:nid++,t,a,n:nm(t),s:s||{}};o.v=comp(o);if((t==='Inter'||t==='XPt'||t==='FPt')&&G.autoO!==0&&o.v&&Math.abs(o.v[0])<1e-9&&Math.abs(o.v[1])<1e-9&&!objs.some(p=>p.n==='O'))o.n='O';objs.push(o);return o}", 'mk: giao điểm ở gốc đặt tên O')
    # màu điểm tự do (tím) / phụ thuộc (xám) trên màn hình
    P.rep("h+=ptSvg(shp,f(x),f(y),R,free?col(o):pp,col(o),free?0:1.6*LWS);", "{const ds=ptDS(o,ex);h+=ds?ptSvg(shp,f(x),f(y),R,ds.f,ds.s,1.3*LWS):ptSvg(shp,f(x),f(y),R,free?col(o):pp,col(o),free?0:1.6*LWS)}", 'điểm: tím/xám theo loại')
    P.rep("function ptSolid(o){const p=o.s.pf;return p==='solid'?true:p==='hollow'?false:(o.t==='P'||o.t==='On'||o.t==='IVert')}", "function ptSolid(o){const p=o.s.pf;return p==='solid'?true:p==='hollow'?false:(o.t==='P'||o.t==='On'||o.t==='IVert'||o.t==='Inter'||o.t==='XPt'||o.t==='FPt')}", 'điểm giao tô đặc theo mặc định')
    P.rep('aria-label="Trục x theo π">`)', 'aria-label="Trục x theo π">`)\n +fld(\'Màu điểm tự do / phụ thuộc\',\'\',`<input type="checkbox" data-g="ptdep" ${G.ptdep===0?\'\':\'checked\'} aria-label="Điểm tự do màu tím, điểm phụ thuộc màu xám">`)', 'Trang vẽ: màu điểm theo loại')
    P.rep("sol:G.sol,solc:G.solc,solo:G.solo,sole:G.sole,sold:G.sold,vo:G.vo}", "sol:G.sol,solc:G.solc,solo:G.solo,sole:G.sole,sold:G.sold,vo:G.vo,ptdep:G.ptdep,autoO:G.autoO}", 'snap: màu điểm')
    P.rep("for(const k of['sol','solc','solo','sole','sold','vo']){", "for(const k of['sol','solc','solo','sole','sold','vo','ptdep','autoO']){", 'load: màu điểm')
    # bấm công cụ Điểm lên điểm có sẵn thì không tạo điểm trùng; bấm lên biên bất phương trình → điểm trên đường biên
    P.rep("if(tool=='P'){h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl')?mk('On',h.t=='Impl'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w);return commit()}", "if(tool=='P'){if(h&&isP(h)){hint('Đã có điểm '+h.n+' ở đây.');return render()}h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl'||h.t=='Ineq')?mk('On',h.t=='Impl'||h.t=='Ineq'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w);return commit()}", 'công cụ Điểm: không trùng, đường biên bpt')
    P.rep("else if(rem.includes('P')){id=(h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl')?mk('On',h.t=='Impl'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w)).id}", "else if(rem.includes('P')){id=(h&&(isL(h)||isC(h)||h.t=='Fn'||h.t=='Curve'||h.t=='Impl'||h.t=='Ineq')?mk('On',h.t=='Impl'||h.t=='Ineq'?[h.id,w[0],w[1]]:[h.id,par(h,w)]):mk('P',w)).id}", 'các công cụ dựng: điểm mới trên đường biên bpt')
    P.rep("if(q&&q.t=='Impl'){v=implProject(q,A[1],A[2]);break}", "if(q&&(q.t=='Impl'||q.t=='Ineq')){v=implProject(q,A[1],A[2]);break}", 'On: đường biên bpt')
    P.rep("if(L0&&L0.t=='Impl'){drag.a[1]=w[0];drag.a[2]=w[1]}", "if(L0&&(L0.t=='Impl'||L0.t=='Ineq')){drag.a[1]=w[0];drag.a[2]=w[1]}", 'kéo điểm trên biên bpt (app)')
    # đối tượng giả (trục, cạnh đa giác) sáng viền khi rê chuột hoặc đang được chọn làm đối tượng cha của giao điểm
    P.rep("bx=box();let h='',hb='',tx='';const PSG=PSIG();", "bx=box();let h='',hb='',tx='';const PSG=PSIG();\n if(!ex)h+=pseudoHL([...hov,...pend],v,W,H);", 'viền sáng cho đối tượng giả khi rê/chọn')
    P.rep("return M('On',[o.id,isC(o)?0:o.t=='Seg'?0.5:0])", "return M('On',[o.id,isC(o)?0:o.t=='Seg'?0.5:o.id<0?2:0])", 'Point(trục): đặt điểm cách gốc 2 đơn vị')
    # xoá đa giác thì các giao điểm với cạnh của nó cũng xoá theo
    P.rep("refs=o=>o.t=='P'?[]:(o.t=='FPt'&&o.a[5]!=null)?[o.a[0],o.a[5]]:NR[o.t]!=null?o.a.slice(0,NR[o.t]):o.a;", "refs=o=>(o.t=='P'?[]:(o.t=='FPt'&&o.a[5]!=null)?[o.a[0],o.a[5]]:NR[o.t]!=null?o.a.slice(0,NR[o.t]):o.a).map(r=>r<=-1000?Math.floor((-r-1000)/100):r);", 'refs: cạnh đa giác → đa giác')
