@@@SW@@@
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
@@@AX@@@
/* nhãn π: bước tự nới (π/2, π, 2π…) để hai nhãn liền nhau cách ≥ 1,15 cm; trục không bao giờ trống số */
const piStep=sc=>{const P=Math.PI;if(!sc)return P/2;for(const m of [.5,1,2,4,5,10])if(m*P/sc>=1.15)return m*P;return 10*P};
/* chữ O ở gốc: chọn góc không có đường cong của hàm số đi xuyên qua (ưu tiên góc dưới-trái như cũ) */
const oCorner=sc=>{const D='north east';if(!sc)return D;const fs=objs.filter(o=>o.t=='Fn'&&o.v&&o.s.sh!==0);if(!fs.length)return D;
 const d=.34*sc,hit=(sx,sy)=>fs.some(f=>{for(let i=3;i<=12;i++){const x=sx*d*i/12,y=fnVal(f,x);if(Number.isFinite(y)&&y*sy>=-.05*d&&y*sy<=1.15*d)return true}return false});
 for(const[a,sx,sy]of[['north east',-1,-1],['north west',1,-1],['south east',-1,1],['south west',1,1]])if(!hit(sx,sy))return a;return D};
const hasTick=(lo,hi,st)=>Math.floor(hi/st+1e-9)>=1||Math.ceil(lo/st-1e-9)<=-1;
