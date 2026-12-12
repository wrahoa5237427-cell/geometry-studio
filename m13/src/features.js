/* Geometry Studio, đợt 4–6.
   Chuột (như GeoGebra): trái = chọn, kéo nền = dịch hình. Phải = tùy chỉnh; giữ chuột phải rồi kéo = chọn cả vùng (thả ra chỉ chọn, không xóa).
   Ctrl hoặc Shift + nhấp = chọn thêm. Menu chuột phải của trình duyệt bị tắt hẳn (chỉ chừa ô nhập chữ để dán).
   Chữ chọn được, kéo được, sửa được. Nhãn điểm dịch được (cùng số liệu cho màn hình, bản xem trước và mã TikZ).
   Cỡ hình TikZ tự chọn. Chế độ toàn màn hình. Cắt hình nét (PNG theo cm và dpi, hoặc SVG vector). */
(function(){
'use strict';
const NS='http://www.w3.org/2000/svg';
const r2=x=>Math.round(x*100)/100;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- biểu tượng mới, cùng ngôn ngữ nét 1,75 với bộ icon Figma ---------- */
Object.assign(ICONS,{
  crop:'<path d="M7 3.5v10a3 3 0 0 0 3 3h10.5"/><path d="M3.5 7h10a3 3 0 0 1 3 3v10.5"/><circle class="pf" cx="11.8" cy="11.8" r="1.9"/>',
  full:'<path d="M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9"/><path d="M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9"/><path d="M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15"/><path d="M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15"/>',
  unfull:'<path d="M9 4v2.5A2.5 2.5 0 0 1 6.5 9H4"/><path d="M20 9h-2.5A2.5 2.5 0 0 1 15 6.5V4"/><path d="M15 20v-2.5a2.5 2.5 0 0 1 2.5-2.5H20"/><path d="M4 15h2.5A2.5 2.5 0 0 1 9 17.5V20"/>',
  fit:'<path d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8"/><path d="M16 4h1.5A2.5 2.5 0 0 1 20 6.5V8"/><path d="M20 16v1.5a2.5 2.5 0 0 1-2.5 2.5H16"/><path d="M8 20H6.5A2.5 2.5 0 0 1 4 17.5V16"/><rect x="9" y="9" width="6" height="6" rx="1.2"/>',
  nl:'<path d="M14.5 6l-6 6 6 6"/>', nr:'<path d="M9.5 6l6 6-6 6"/>', nu:'<path d="M6 14.5l6-6 6 6"/>', nd:'<path d="M6 9.5l6 6 6-6"/>'
});

/* ====================================================================
   0. TẮT MENU CHUỘT PHẢI CỦA TRÌNH DUYỆT (Quay lại, Tải lại, Hỏi Gemini, Lưu thành...)
   Trên Windows, sự kiện "contextmenu" đến SAU khi nhả chuột, lúc menu của web đã mở ngay dưới con trỏ;
   nên nó rơi vào menu web chứ không phải trang vẽ, và chặn riêng trên trang vẽ là chưa đủ.
   Vì vậy chặn ở cấp cửa sổ, ở pha bắt (capture), cho mọi nơi. Chỉ chừa ô nhập chữ để còn dán bằng chuột phải.
   ==================================================================== */
const TXT_IN=/^(text|search|number|url|email|tel|password)$/;
const isTextField=t=>{const n=t&&t.closest&&t.closest('input,textarea,[contenteditable]');return !!n&&(n.tagName==='TEXTAREA'||n.isContentEditable||(n.tagName==='INPUT'&&TXT_IN.test(n.type||'text')))};
addEventListener('contextmenu',e=>{if(!isTextField(e.target))e.preventDefault()},true);

/* ====================================================================
   1. CHUỘT TRÊN TRANG VẼ
   ==================================================================== */
let spaceDown=false,lpT=0,cropOn=false,lastTap=null;
const TH=4;
const baseCursor=()=>spaceDown?'grab':(tool==='sel'?'default':'crosshair');
/* Con trỏ khi rê lên thứ kéo được (điểm tự do, điểm trên đối tượng, nhãn điểm, chữ): ngón tay trỏ như GeoGebra.
   Không dùng mũi tên 4 hướng (move): nó nằm chính giữa con trỏ nên che mất nhãn điểm; đầu ngón tay là điểm nóng nên nhãn vẫn đọc được. */
const grabbable=t=>!!t&&(t.t==='Txt'||t.t==='Call'||t.t==='P'||t.t==='On');
const curFor=(e,t)=>(tool==='sel'&&!spaceDown&&(labelAt(e)||grabbable(t)))?'pointer':baseCursor();
/* Dropdown tùy biến (select kiểu base-select trong refine.css) nằm ngay trong trang: khi mở, phím gõ vào <option> bay lên cả trang.
   Mọi phím tắt phải nhường cho nó (Esc đóng dropdown, Enter chọn mục, chữ cái nhảy tới mục), không được xóa/ẩn đối tượng hay hủy Cắt hình. */
const inSelect=e=>{const t=e.target;if(t&&t.tagName==='OPTION')return true;try{return !!document.querySelector('select:open')}catch(_){return false}};
function labelAt(e){let found=null;for(const t of cv.querySelectorAll('text[data-l]')){const b=t.getBoundingClientRect();if(e.clientX>=b.left-3&&e.clientX<=b.right+3&&e.clientY>=b.top-3&&e.clientY<=b.bottom+3)found=t}return found?byId(+found.dataset.l):null}
function nearPt(e,o){const r=cv.getBoundingClientRect(),v=G.view;return Math.hypot(e.clientX-r.left-(v.ox+o.v[0]*v.s),e.clientY-r.top-(v.oy-o.v[1]*v.s))}
// đối tượng nằm trọn trong khung chọn (toạ độ so với góc trên trái của trang vẽ)
function objIn(o,x0,y0,x1,y1){const v=G.view,S=p=>[v.ox+p[0]*v.s,v.oy-p[1]*v.s],In=p=>{const q=S(p);return q[0]>=x0&&q[0]<=x1&&q[1]>=y0&&q[1]<=y1};
 if(isP(o))return In(o.v);
 if(o.t==='Txt')return In([o.a[0],o.a[1]]);
 if(isAnn(o))return annPts(o).every(In);
 if(o.t==='Seg'||o.t==='Vec')return In(o.v.p)&&In(add(o.v.p,o.v.d));
 if(o.t==='Poly'||o.t==='PLine')return o.v.every(In);
 if(o.t==='RegOp'){const b=rgBox(o);return!!b&&In([b[0],b[1]])&&In([b[2],b[3]])}
 if(isL(o)){const P=o.a.map(i=>byId(i)).filter(x=>x&&isP(x)&&x.v);return P.length>0&&P.every(x=>In(x.v))}
 if(isC(o)){const c=o.v.c,r=o.v.r,a=S([c[0]-r,c[1]-r]),b=S([c[0]+r,c[1]+r]);return Math.min(a[0],b[0])>=x0&&Math.max(a[0],b[0])<=x1&&Math.min(a[1],b[1])>=y0&&Math.max(a[1],b[1])<=y1}
 if(isAr(o)){const c=o.v.c,pts=[];for(let i=0;i<=12;i++){const a=o.v.a0+o.v.sw*i/12;pts.push([c[0]+o.v.r*Math.cos(a),c[1]+o.v.r*Math.sin(a)])}if(o.t[0]==='S'&&o.t!=='Semi')pts.push(c);return pts.every(In)}
 if(o.t==='Ang'){const{o:O,a1,th}=o.v,R=(24+5*((+o.s.ar||1)-1))/v.s,P=[O];for(let i=0;i<=4;i++){const a=a1+th*i/4;P.push([O[0]+R*Math.cos(a),O[1]+R*Math.sin(a)])}return P.every(In)}
 if(o.t==='Len')return In(o.v.a)&&In(o.v.b);
 if(o.t==='Area'||o.t==='Slope')return In(o.v.p);
 if(o.v&&o.v.pts)return o.v.pts.every(r=>r.every(In));
 return false}
function bandSelect(q,add){const r=cv.getBoundingClientRect(),x0=Math.min(q.x,q.mx)-r.left,x1=Math.max(q.x,q.mx)-r.left,y0=Math.min(q.y,q.my)-r.top,y1=Math.max(q.y,q.my)-r.top;
 const ids=objs.filter(o=>o.v&&o.s.sh!==0&&condOk(o)&&objIn(o,x0,y0,x1,y1)).map(o=>o.id),cur=add?msObjs().map(o=>o.id):[],all=[...new Set([...cur,...ids])];
 msSet(all,all.length?all[all.length-1]:null);refresh();
 if(!ids.length)hint(add&&all.length?'Không có đối tượng mới trong vùng.':'Không có đối tượng nào nằm trọn trong vùng.')}
function editTxt(o){const k=o.t==='Call'?3:2;ask(o.t==='Call'?'Sửa chú thích':'Sửa chữ',[{k:'t',label:'Nội dung',v:String(o.a[k])}],r=>{if(!r.t)throw new Error('Nhập nội dung');o.a[k]=r.t;commit()})}

cv.onpointerdown=e=>{
 R=null;lastE={clientX:e.clientX,clientY:e.clientY};
 const touch=e.pointerType!=='mouse';
 if(!touch&&e.button>2)return;
 if(down)return;
 try{cv.setPointerCapture(e.pointerId)}catch(_){}
 $('#cm').style.display='none';
 const h=hit(e),lo=labelAt(e),ctrl=e.ctrlKey||e.metaKey||e.shiftKey,onLabel=lo&&!(h&&isP(h)&&nearPt(e,h)<9);
 lastW=W2(e);
 down={x:e.clientX,y:e.clientY,h:onLabel?lo:h,moved:0,v:{...G.view},btn:e.button,ctrl,touch,mode:'',pid:e.pointerId};
 // chuột phải (như GeoGebra): nhấp = menu tùy chọn, giữ rồi kéo = khung chọn vùng
 if(!touch&&e.button===2){down.mode='rband';return}
 // dịch hình: chuột giữa, hoặc giữ Space rồi kéo bằng chuột trái (kéo nền bằng chuột trái cũng dịch hình, xem 'blank')
 if(!touch&&(e.button===1||(spaceDown&&e.button===0))){down.mode='pan';if(e.button===1)e.preventDefault();return}
 if(tool!=='sel'){down.mode='tool';down.h=h;return}
 if(onLabel){down.mode='lbl';down.o=lo;down.lm0=lo.s.lm?[...lo.s.lm]:[0,0];armLP(e);return}
 if(h&&(h.t==='Txt'||h.t==='Call')){if(!ctrl)msSet([h.id]);down.mode='txt';down.t0=h.t==='Call'?[h.a[1],h.a[2]]:[h.a[0],h.a[1]];down.w0=W2(e);refresh();armLP(e);return}
 if(h&&(h.t==='P'||h.t==='On')){if(!ctrl)msSet([h.id]);down.mode='drag';drag=h;refresh();armLP(e);return}
 // nền hoặc đường, đa giác...: nhấp = chọn, kéo = dịch hình
 down.mode='blank';armLP(e)
};
// Cảm ứng: nhấn giữ 0,5 giây lên một đối tượng (điểm, nhãn, chữ, đường…) để mở menu tùy chọn thay cho chuột phải
function armLP(e){if(!down||!down.touch)return;clearTimeout(lpT);const d=down;lpT=setTimeout(()=>{if(down===d&&!d.moved&&d.h&&(d.mode==='blank'||d.mode==='drag'||d.mode==='txt'||d.mode==='lbl')){d.mode='long';drag=null;ctxMenu({clientX:e.clientX+14,clientY:e.clientY+14},d.h)}},520)}
cv.onpointermove=e=>{
 lastE={clientX:e.clientX,clientY:e.clientY};
 if(!down){hover(e);if(tool==='sel'&&!e.buttons&&!spaceDown){const t=hov.length?byId(hov[0]):null,c=curFor(e,t);if(cv.style.cursor!==c)cv.style.cursor=c}return}
 if(e.pointerId!==down.pid)return;
 const dx=e.clientX-down.x,dy=e.clientY-down.y;
 if(!down.moved){if(Math.hypot(dx,dy)<=TH)return;down.moved=1;clearTimeout(lpT);
  if(down.mode==='rband'){rb={x:down.x,y:down.y,mx:e.clientX,my:e.clientY,moved:1,add:down.ctrl};cv.style.cursor='crosshair'}
  else if(down.mode==='blank'){down.mode='pan';cv.style.cursor='grabbing'}
  else if(down.mode==='pan')cv.style.cursor='grabbing';
  else if(down.mode==='lbl'||down.mode==='txt')cv.style.cursor='pointer'}
 switch(down.mode){
  case'pan':G.view.ox=down.v.ox+dx;G.view.oy=down.v.oy+dy;sched(1);break;
  case'rband':rb.mx=e.clientX;rb.my=e.clientY;sched(1);break;
  case'drag':{const o=down.h,w=snw(W2(e));if(o.t==='P')o.a=w;else{const L0=byId(o.a[0]);if(L0&&L0.t==='Impl'){o.a[1]=w[0];o.a[2]=w[1]}else o.a[1]=par(L0,w)}recompute();sched(1);upl();break}
  case'txt':{const o=down.h,w=W2(e);let nx=down.t0[0]+(w[0]-down.w0[0]),ny=down.t0[1]+(w[1]-down.w0[1]);if(o.t==='Call'){o.a[1]=+nx.toFixed(3);o.a[2]=+ny.toFixed(3)}else{if(G.snap){nx=Math.round(nx);ny=Math.round(ny)}o.a[0]=nx;o.a[1]=ny}sched(1);break}
  case'lbl':{const o=down.o,m=[r2(down.lm0[0]+dx/G.fs),r2(down.lm0[1]-dy/G.fs)];delete o.s.lo;o.s.lm=m;sched(1);break}
 }
};
cv.onpointerup=e=>{
 if(!down||e.pointerId!==down.pid)return;
 const d=down;down=null;drag=null;pan=false;clearTimeout(lpT);R=null;cv.style.cursor=e.pointerType==='mouse'?curFor(e,hit(e)):baseCursor();
 try{cv.releasePointerCapture(e.pointerId)}catch(_){}
 lastE={clientX:e.clientX,clientY:e.clientY};
 if(d.mode==='pan'){sched();return}
 // chuột phải: kéo = chọn vùng (chỉ chọn, không xóa); nhấp không kéo = menu tùy chọn
 if(d.mode==='rband'){if(d.moved){const q=rb;rb=null;if(q)bandSelect(q,d.ctrl);sched();return}ctxMenu(e,d.h);return}
 if(d.mode==='long'){cmGuard=performance.now()+600;return}
 if(d.mode==='tool'){if(!d.moved&&(d.touch||e.button===0))click(W2(e),d.h);return}
 if(d.mode==='blank'){
  const h=d.h;
  if(document.activeElement===$('#ain')&&h&&!d.ctrl){msSet([h.id]);refresh();insTxt(h.n);return}
  if(h){if(d.ctrl)msToggle(h.id);else msSet([h.id])}else if(!d.ctrl)msSet([]);
  refresh();return}
 if(d.mode==='drag'){
  if(d.moved){commit();return}
  if(d.ctrl){msToggle(d.h.id);refresh();return}
  if(document.activeElement===$('#ain'))insTxt(d.h.n);
  return}
 if(d.mode==='txt'){if(d.moved){commit();return}if(tapTwice(d,e))return;if(d.ctrl){msToggle(d.h.id);refresh()}return}
 if(d.mode==='lbl'){if(d.moved){commit();return}if(tapTwice(d,e))return;if(d.ctrl)msToggle(d.o.id);else msSet([d.o.id]);refresh();return}
};
// Bấm đúp tự nhận: nhấn lần đầu đã vẽ lại hình nên trình duyệt không gửi sự kiện dblclick
function tapTwice(d,e){const key=d.mode+':'+(d.mode==='txt'?d.h.id:d.o.id),now=performance.now(),p=lastTap;
 if(p&&p.key===key&&now-p.t<450&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6){lastTap=null;if(d.mode==='lbl'){const o=d.o;if(o.s.lm){delete o.s.lm;commit()}}else editTxt(d.h);return true}
 lastTap={key,t:now,x:e.clientX,y:e.clientY};return false}
cv.onpointercancel=()=>{if(down&&down.mode==='drag'&&down.moved)commit();down=null;rb=null;drag=null;pan=false;clearTimeout(lpT);cv.style.cursor=baseCursor();sched()};

/* ====================================================================
   2. MENU CHUỘT PHẢI (một đối tượng hoặc cả nhóm đang chọn)
   ==================================================================== */
function ctxMenu(e,h){const m=$('#cm');if(!h){m.style.display='none';return}
 msSync();if(MS.s.has(h.id)){sel=h.id;MS.p=sel}else msSet([h.id]);
 refresh();menuAt(e.clientX,e.clientY,h)}
function menuAt(x,y,h){const m=$('#cm'),os=msObjs(),multi=os.length>1,
 it=(a,t,c)=>`<div data-a="${a}" role="${c===undefined?'menuitem':'menuitemcheckbox'}"${c===undefined?'':` aria-checked="${!!c}"`}${c?' class="on"':''}>${t}</div>`,
 // cùng một chức năng → một hàng nút chọn một (Cỡ điểm: Chấm | Nhỏ | Vừa | Lớn); chữ ngắn thì nghĩa đầy đủ nằm ở aria-label và gợi ý khi rê chuột
 sg=(a,t,c,full)=>`<div data-a="${a}" role="menuitemradio" aria-checked="${!!c}" class="cmb${c?' on':''}"${full?` aria-label="${full}" title="${full}"`:''}>${t}</div>`,
 row=(l,bt)=>`<div class="cmr" role="group" aria-label="${l}"><span class="cml" aria-hidden="true">${l}</span><div class="cmg">${bt}</div></div>`,
 grp=(l,bt)=>bt?`<div class="cmp" role="group"${l?` aria-label="${l}"`:''}>${l?`<div class="cmh" aria-hidden="true">${l}</div>`:''}${bt}</div>`:'',
 same=(arr,fn)=>{const v=arr.map(fn);return v.length&&v.every(z=>z===v[0])?v[0]:undefined},
 pts=os.filter(isP),lines=os.filter(o=>!isP(o)&&o.t!=='Txt'),allT=os.every(o=>o.t==='Txt'),onlyReg=os.every(o=>o.t==='RegOp');
 let html=`<b>${multi?os.length+' đối tượng':esc(TN[h.t])+' '+esc(h.n)}</b>`,g=it('vis','Hiện đối tượng',os.every(o=>o.s.sh!==0));
 // 1. Hiển thị và nhãn
 if(allT){if(!multi)g+=it('edit','Sửa chữ…')}
 else if(!onlyReg){
  g+=it('lab','Hiện nhãn',os.every(o=>lab(o)));
  if(!multi)g+=it('ren','Đổi tên nhãn…');
  if(!multi&&isP(h)&&h.s.lm)g+=it('lmr','Đặt lại vị trí nhãn')}
 html+=grp(allT?'Chữ':onlyReg?'Hiển thị':'Hiển thị và nhãn',g);
 // 1b. chức năng riêng của miền: phép toán của một miền, hoặc tô giao/hợp/hiệu từ nhiều hình (đứng ngay sau nhóm đầu vì là việc chính)
 if(!multi&&h.t==='RegOp')html+=grp('Phép toán',['i','u','d','e','x'].map(k=>it('rs_'+k,rgOpText(h,k),(h.s.op||'i')===k)).join(''));
 if(multi&&os.length>=2&&os.every(rgHas))html+=grp('Tô miền',it('rg_i','Tô phần chung (giao)')+it('rg_u','Tô phần hợp')+it('rg_d','Tô hiệu: hình đầu trừ các hình còn lại')+it('rg_x','Tô hiệu đối xứng'));
 // 2. Điểm / Nét
 if(!allT&&!onlyReg){
  if(pts.length){const z=pts[0].s.sz;
   html+=grp('Điểm',row('Cỡ điểm',sg('s1','Chấm',z==2.2)+sg('s2','Nhỏ',z==3)+sg('s3','Vừa',z==null||z==3.8)+sg('s4','Lớn',z==5.5)))}
  if(lines.length){const w=same(lines,o=>o.s.w),d=same(lines,o=>o.s.d);
   html+=grp('Nét',row('Độ dày',sg('w1','Mảnh',w===1,'Nét mảnh')+sg('w2','Vừa',w===1.8,'Nét vừa')+sg('w3','Đậm',w===3,'Nét đậm'))
    +row('Kiểu nét',sg('d1','Liền',d==='','Nét liền')+sg('d2','Đứt',d==='7 5','Nét đứt')+sg('d3','Chấm',d==='1.5 5','Nét chấm')))}}
 // 3. Màu
 const c0=h.s.c||'#111827',cur=same(os,o=>o.s.c),SW=[['#111827','Đen'],['#dc2626','Đỏ'],['#2563eb','Xanh dương'],['#16a34a','Xanh lá'],['#ea580c','Cam'],['#9333ea','Tím'],['#0891b2','Xanh ngọc']];
 html+=grp('Màu','<div class="sw">'+SW.map(([k,n])=>`<i data-a="c" data-c="${k}" role="menuitemradio" aria-checked="${cur===k}" aria-label="${n}" title="${n}"${cur===k?' class="cur"':''} style="background:${k}"></i>`).join('')+'</div><label class="cmc">Màu khác <input type="color" id="cmc" value="'+c0+'"></label>');
 // 4. Ký hiệu / Họ đường (tuỳ loại đối tượng)
 if(!multi){
  if(h.t==='Seg')html+=grp('Ký hiệu',row('Bằng nhau',sg('tk1','1',h.s.tk==1,'Đánh dấu 1 vạch')+sg('tk2','2',h.s.tk==2,'Đánh dấu 2 vạch')+sg('tk3','3',h.s.tk==3,'Đánh dấu 3 vạch')+sg('tk0','Bỏ',!h.s.tk,'Bỏ đánh dấu'))
   +row('Song song',sg('pm1','1',h.s.pm==1,'Mũi tên song song: 1')+sg('pm2','2',h.s.pm==2,'Mũi tên song song: 2')+sg('pm0','Bỏ',!h.s.pm,'Bỏ mũi tên song song')));
  if(h.t==='Ang')html+=grp('Ký hiệu',row('Cung góc',sg('ar1','1',(h.s.ar||1)==1,'Đánh dấu góc: 1 cung')+sg('ar2','2',h.s.ar==2,'Đánh dấu góc: 2 cung')+sg('ar3','3',h.s.ar==3,'Đánh dấu góc: 3 cung')));
  if(h.t==='Fam')html+=grp('Họ đường',row('Số vị trí',[10,20,40,80].map(n=>sg('fn'+n,n,(+h.s.n||20)===n,'Số vị trí: '+n)).join(''))+it('ft','Đặt lại khoảng chạy'))}
 // 5. Chuyển động (điểm)
 if(!multi&&isP(h))html+=grp('Chuyển động',it('tr','Ghi vết khi kéo',h.s.tr)+(h.s.trp&&h.s.trp.length?it('trx','Xóa vết ('+h.s.trp.length+' điểm)'):'')+(h.t==='On'?it('an','Hoạt náo',anim.has(h.id)):''));
 // 6. Thao tác
 html+=grp((!multi&&isP(h)&&h.t!=='P')?'Thao tác':'',((!multi&&isP(h)&&h.t!=='P')?it('det','Tách khỏi đối tượng cha'):'')+it('del',multi?'Xóa '+os.length+' đối tượng':'Xóa'));
 m.innerHTML=html;m.style.display='block';
 m.style.left=Math.max(4,Math.min(x,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(4,Math.min(y,innerHeight-m.offsetHeight-8))+'px'}
let cmGuard=0; // cảm ứng: bỏ qua cú "click" giả mà trình duyệt gửi ngay sau khi nhấc ngón tay khỏi lần nhấn giữ
$('#cm').onclick=e=>{if(performance.now()<cmGuard)return;if(e.target.tagName==='INPUT'||e.target.tagName==='LABEL')return;const a=e.target.dataset.a,os=msObjs();$('#cm').style.display='none';if(!a||!os.length)return;
 if(a==='ren'){refresh();const i=document.querySelector('#props [data-k=lt]');if(i){if(typeof pgReveal==='function')pgReveal(i);i.focus();i.select()}return}
 if(a==='edit'){const o=byId(sel);if(o)editTxt(o);return}
 if(a==='del'){msDelete();return}
 if(a==='vis'){const on=os.every(o=>o.s.sh!==0);os.forEach(o=>o.s.sh=on?0:1);commit();return}
 if(a==='lab'){const on=os.every(o=>lab(o));os.forEach(o=>o.s.ls=on?0:1);commit();return}
 if(/^rg_[iudx]$/.test(a)){const sh=os.filter(rgHas);if(sh.length>=2){const r=mk('RegOp',sh.map(x=>x.id),{op:a[3]});msSet([r.id]);commit()}return}
 if(/^rs_[iudex]$/.test(a)){os.forEach(o=>{if(o.t==='RegOp')o.s.op=a[3]});commit();return}
 const SZ={s1:2.2,s2:3,s3:3.8,s4:5.5},WD={w1:1,w2:1.8,w3:3},DS={d1:'',d2:'7 5',d3:'1.5 5'};
 for(const o of os){const S=o.s;
  if(a in SZ){if(isP(o))S.sz=SZ[a]}
  else if(a in WD){if(!isP(o))S.w=WD[a]}
  else if(a in DS){if(!isP(o))S.d=DS[a]}
  else if(a==='c'){S.c=e.target.dataset.c;if(o.t==='RegOp')delete S.fc}
  else if(a==='lmr')delete S.lm;
  else if(/^tk\d$/.test(a))S.tk=+a[2];
  else if(/^pm\d$/.test(a)){if(o.t==='Seg')S.pm=+a[2]}
  else if(/^ar\d$/.test(a))S.ar=+a[2];
  else if(a==='tr')S.tr=S.tr?0:1;
   else if(a==='trx')delete S.trp;
   else if(/^fn\d+$/.test(a)){if(o.t==='Fam'){S.n=+a.slice(2);recompute()}}
   else if(a==='ft'){if(o.t==='Fam'){const p=byId(o.a[1]),r=p&&famDefRange(p);if(r){S.t0=+r[0].toFixed(6);S.t1=+r[1].toFixed(6);recompute()}}}
  else if(a==='an'){anim.has(o.id)?anim.delete(o.id):anim.add(o.id);runAnim()}
  else if(a==='det'){o.a=[o.v[0],o.v[1]];o.t='P'}}
 commit()};

/* ====================================================================
   3. BẢNG THUỘC TÍNH: nhiều đối tượng, vị trí nhãn
   ==================================================================== */
window.multiHTML=function(p){const os=msObjs(),s=p.s,anyP=os.some(isP),anyFill=os.some(hasFill),anyNP=os.some(o=>!isP(o)&&o.t!=='Txt'),
 sel2=(k,opts,cur)=>`<select data-k="${k}">${opts.map(([v,l])=>`<option value="${v}"${String(cur)==String(v)?' selected':''}>${l}</option>`).join('')}</select>`,
 rst=(k,on)=>on?`<button type="button" class="sm" data-reset="${k}" title="Bỏ giá trị riêng, theo vai trò">Theo vai trò</button>`:'',
 wEff=s.w??+(1.8*ROLES[roleOf(p)].w).toFixed(1),cnt={};
 os.forEach(o=>{const n=TN[o.t]||o.t;cnt[n]=(cnt[n]||0)+1});
 let h=`<div class="pn">${os.length} đối tượng<span>${Object.entries(cnt).map(([n,c])=>c+' '+n.toLowerCase()).join(', ')}</span></div>`;
 h+=fld('Nhãn','p.showlabel',`<label class="chk"><input type="checkbox" data-k="ls" ${os.every(o=>lab(o))?'checked':''}>Hiện nhãn</label>`);
 h+=fld('Vai trò','p.role',sel2('role',Object.entries(ROLES).map(([k,r])=>[k,r.n]),roleOf(p)));
 h+=fld('Màu','p.color',`<input type="color" data-k="c" value="${s.c||roleHex(p)}">${rst('c',os.some(o=>o.s.c))}`);
 if(anyNP){h+=fld('Độ dày','p.width',`<input type="range" data-k="w" min=".5" max="7" step=".1" value="${wEff}"><span class="val">${(+wEff).toFixed(1)}</span>${rst('w',os.some(o=>o.s.w!==undefined))}`);
  h+=fld('Kiểu nét','p.dash',sel2('d',[['auto','Theo vai trò'],['','Liền'],['7 5','Đứt'],['1.5 5','Chấm']],s.d===undefined?'auto':s.d))}
 if(anyP)h+=fld('Cỡ điểm','p.psize',`<input type="range" data-k="sz" min="2" max="9" step=".5" value="${s.sz??3.8}"><span class="val">${(s.sz??3.8).toFixed(1)}</span>`);
 if(anyFill){h+=fld('Tô màu','p.fill',`<input type="range" data-k="fo" min="0" max=".8" step=".02" value="${s.fo??(p.t==='Poly'?.1:0)}"><span class="val">${Math.round((s.fo??(p.t==='Poly'?.1:0))*100)}%</span>`);
  h+=fld('Màu tô','p.fcolor',`<input type="color" data-k="fc" value="${s.fc||s.c||roleHex(p)}">${rst('fc',os.some(o=>o.s.fc))}`)}
 return pgroup('o',h,PG_OBJ)+`<div class="row"><button class="danger" data-del="1">Xóa ${os.length} đối tượng</button></div>`};
window.lmRow=function(o){const m=o.s.lm,on=!!(m&&(m[0]||m[1])),b=(d,ic,t)=>`<button type="button" class="ib sq" data-lm="${d}" title="${t}" aria-label="${t}">${icon(ic)}</button>`;
 return fld('Vị trí nhãn','p.lpos',`<span class="nwrap"><span class="nudge" role="group" aria-label="Dịch chuyển nhãn">${b('l','nl','Dịch nhãn sang trái')}${b('d','nd','Dịch nhãn xuống')}${b('u','nu','Dịch nhãn lên')}${b('r','nr','Dịch nhãn sang phải')}</span><button type="button" class="sm" data-lm="0"${on?'':' disabled'}>Tự động</button></span>`)};
window.lmNudge=function(d){const os=msObjs().filter(isP);if(!os.length)return;
 for(const o of os){if(d==='0'){delete o.s.lm;continue}
  const m=o.s.lm?[...o.s.lm]:[0,0],st=.25;if(d==='l')m[0]-=st;else if(d==='r')m[0]+=st;else if(d==='u')m[1]+=st;else if(d==='d')m[1]-=st;
  o.s.lm=[r2(m[0]),r2(m[1])];if(!o.s.lm[0]&&!o.s.lm[1])delete o.s.lm;delete o.s.lo}
 commit();const b=document.querySelector(`#props [data-lm="${d}"]`);if(b&&!b.disabled)b.focus()};

/* ====================================================================
   4. TIKZ: CỠ HÌNH TỰ CHỌN VÀ CÀI ĐẶT KHUYÊN DÙNG
   ==================================================================== */
window.tzIsRec=()=>TZ.mode==='auto'&&!TZ.fit&&TZ.font==='normalsize';
let auc=null;
// Thử các cỡ 5–14 cm, lấy cỡ nhỏ nhất mà không nhãn nào đè lên điểm hay nhãn khác và hai điểm bất kỳ cách nhau >= 0,8 cm
function autoPick(op,b,m){const pts=objs.filter(o=>isP(o)&&o.v&&o.s.sh!==0&&condOk(o)).map(o=>o.v);let md=Infinity;
 for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const d=len(sub(pts[i],pts[j]));if(d>1e-9)md=Math.min(md,d)}
 let pick=null;
 for(let s=5;s<=14.001;s+=.5){const u=s/m,K=tzK(op,b,u),fpt=TZ_NAMED[tzFont(op,K)],c=lpCtx({u,K,fpt,pt:op.pt,b});let bad=0;
  for(const q of c.pl){let x=false;
   for(let i=0;i<c.discs.length&&!x;i++)if(i!==q.i&&lpDiscR(c.discs[i].c,c.discs[i].r,q.r))x=true;
   for(let j=0;j<c.pl.length&&!x;j++)if(c.pl[j]!==q&&lpRR(q.r,c.pl[j].r))x=true;
   if(x)bad++}
  const sc=bad*100+((isFinite(md)&&md*u<.8)?1:0);
  if(!pick||sc<pick.sc)pick={s,sc};
  if(sc===0)break}
 return pick?pick.s:6}
window.tzAutoUnit=function(op,b){const m=Math.max((b.x1-b.x0)||1,(b.y1-b.y0)||1);let size=6;
 if(GS_CUR==='plane'){const key=snap()+'|'+op.font+'|'+op.pt+'|'+(op.fit?1:0)+'|'+[b.x0,b.x1,b.y0,b.y1].map(x=>x.toFixed(3)).join(',');
  if(auc&&auc.k===key)size=auc.s;else{size=autoPick(op,b,m);auc={k:key,s:size}}}
 TZ._auto=size;const el=document.querySelector('#tzset [data-auto]');if(el)el.textContent=size.toFixed(1)+' cm';
 return size/m};
$('#tzset').addEventListener('click',e=>{if(!e.target.closest('[data-rec]'))return;TZ.mode='auto';TZ.fit=false;TZ.font='normalsize';tzSave();tzBuild();tzSched()});

/* ====================================================================
   5. TOÀN MÀN HÌNH: chỉ còn hình, thanh công cụ nổi và nút cắt hình
   ==================================================================== */
const ta=document.querySelector('.top-actions'),thm=$('#thm');
function hb(id,ic,title){const b=document.createElement('button');b.id=id;b.className='ib';b.title=title;b.setAttribute('aria-label',title);b.innerHTML=icon(ic);return b}
const cropBtn=hb('cropBtn','crop','Cắt hình: chụp vùng cần dùng, ảnh nét để dán vào Word'),fullBtn=hb('fullBtn','full','Toàn màn hình: chỉ còn hình');
ta.insertBefore(cropBtn,thm);ta.insertBefore(fullBtn,thm);
// Thanh trên: nút xếp theo chức năng, ngăn bằng vạch: Lịch sử | Hình và trình chiếu | Engine | Soi fact và Kết nối Claude | Giao diện | Xuất.
// Các nút do present.js và engine thêm sau nên tự sắp lại khi thanh đổi (vạch chỉ chèn giữa hai nút đang hiện thuộc hai cụm khác nhau).
(function(){const CL={undo:0,redo:0,cropBtn:1,presentBtn:1,fullBtn:1,gsbBtn:2,gsbEval:2,gsfBtn:3,gscBtn:3,thm:4},OPT={childList:true,subtree:true,attributes:true,attributeFilter:['hidden']};
 const obs=new MutationObserver(()=>org());
 function org(){obs.disconnect();try{ta.querySelectorAll('.sep.auto').forEach(s=>s.remove());
  const bs=[...ta.children].filter(e=>e.tagName==='BUTTON'&&!e.hidden&&e.id!=='exportBtn');
  for(let i=1;i<bs.length;i++){const a=CL[bs[i-1].id],b=CL[bs[i].id];if(a===undefined||b===undefined||a!==b){const s=document.createElement('span');s.className='sep auto';s.setAttribute('aria-hidden','true');ta.insertBefore(s,bs[i])}}}finally{obs.observe(ta,OPT)}}
 org();addEventListener('load',org)})();
const fsbar=document.createElement('div');fsbar.id='fsbar';
fsbar.innerHTML=`<button type="button" id="fsFit">${icon('fit')}<span>Vừa khung</span></button><button type="button" id="fsCrop">${icon('crop')}<span>Cắt hình</span></button><button type="button" id="fsExit">${icon('unfull')}<span>Thoát toàn màn hình</span></button>`;
document.body.appendChild(fsbar);
const isFull=()=>document.documentElement.classList.contains('full');
// Phóng/thu hình cho vừa trang vẽ (chừa chỗ cho thanh công cụ nổi khi đang toàn màn hình)
function fitView(){if(GS_CUR!=='plane')return;R=null;const r=cv.getBoundingClientRect();if(r.width<50||r.height<50)return;
 const b=cboxObjs(),w=b.x1-b.x0,h=b.y1-b.y0;if(!(w>0&&h>0))return;
 const top=isFull()?76:16,bot=isFull()?68:16,side=16,aw=Math.max(40,r.width-2*side),ah=Math.max(40,r.height-top-bot),s=clamp(Math.min(aw/w,ah/h),1,5e4),v=G.view;
 v.s=s;v.ox=side+aw/2-(b.x0+b.x1)/2*s;v.oy=top+ah/2+(b.y0+b.y1)/2*s;R=null;render()}
// Khi trang vẽ đổi cỡ vì vào hoặc ra toàn màn hình, giữ nguyên điểm giữa của hình (không để hình dồn vào góc trên trái)
let szLast=null,szAdj=0;
if(window.ResizeObserver)new ResizeObserver(()=>{if(GS_CUR!=='plane')return;R=null;const r=cv.getBoundingClientRect();if(r.width<50||r.height<50)return;
 if(szLast&&szAdj>performance.now()){G.view.ox+=(r.width-szLast.w)/2;G.view.oy+=(r.height-szLast.h)/2;R=null;sched()}
 szLast={w:r.width,h:r.height}}).observe(cv);
function setFull(on){const root=document.documentElement;if(on===isFull())return;
 if(GS_CUR==='plane'){const r=cv.getBoundingClientRect();if(r.width>=50)szLast={w:r.width,h:r.height};szAdj=performance.now()+900}
 root.classList.toggle('full',on);fullBtn.setAttribute('aria-pressed',String(on));$('#fsFit').hidden=GS_CUR!=='plane';
 if(on){try{const p=root.requestFullscreen&&root.requestFullscreen({navigationUI:'hide'});if(p&&p.catch)p.catch(()=>{})}catch(_){}}
 else if(document.fullscreenElement){try{document.exitFullscreen()}catch(_){}}
 $('#cm').style.display='none';R=null;requestAnimationFrame(()=>{R=null;render()});setTimeout(()=>{R=null;render()},250)}
fullBtn.onclick=()=>setFull(!isFull());$('#fsExit').onclick=()=>setFull(false);$('#fsCrop').onclick=()=>startCrop();$('#fsFit').onclick=()=>fitView();cropBtn.onclick=()=>startCrop();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&isFull())setFull(false)});

/* ====================================================================
   6. CẮT HÌNH NÉT
   Vùng chọn được dựng lại từ chính hình vector (không chụp điểm ảnh màn hình), nên ảnh nét ở mọi cỡ.
   Màu được "đóng băng" theo giao diện sáng, nền trắng hoặc trong suốt, đúng tỉ lệ vùng chọn.
   ==================================================================== */
const CK='gs_crop';
let opt=(()=>{try{return Object.assign({bg:'white',dpi:600,grid:1},JSON.parse(localStorage.getItem(CK)||'{}'))}catch(e){return{bg:'white',dpi:600,grid:1}}})();
const optSave=()=>{try{localStorage.setItem(CK,JSON.stringify(opt))}catch(e){}};
let cr=null,crd=null,crCm=null,crUI=null;
const cropSvg=()=>GS_CUR==='space'?document.querySelector('#scv'):GS_CUR==='table'?document.querySelector('#dpaper svg'):cv;
function cropBounds(){R=null;return cropSvg().getBoundingClientRect()}
// khung bao sát các đối tượng (bỏ phần lề 14% mà cboxObjs cộng thêm để căn khung nhìn)
function tightBox(){const b=cboxObjs(),W=Math.max(b.x1-b.x0,b.y1-b.y0);let M=W/1.28;if(M<.5)M=.5;const g=.14*M,t={x0:b.x0+g,x1:b.x1-g,y0:b.y0+g,y1:b.y1-g};return(t.x1>=t.x0&&t.y1>=t.y0)?t:b}
function cropAuto(svg,r){let x0=r.left,y0=r.top,x1=r.right,y1=r.bottom;
 try{
  if(svg===cv){const v=G.view,b=tightBox();x0=r.left+v.ox+b.x0*v.s;x1=r.left+v.ox+b.x1*v.s;y0=r.top+v.oy-b.y1*v.s;y1=r.top+v.oy-b.y0*v.s;
   for(const t of cv.querySelectorAll('text.t,circle')){const q=t.getBoundingClientRect();if(q.width>0&&q.height>0){x0=Math.min(x0,q.left);x1=Math.max(x1,q.right);y0=Math.min(y0,q.top);y1=Math.max(y1,q.bottom)}}}
  else if(svg.getBBox){const bb=svg.getBBox(),m=svg.getScreenCTM();if(m&&bb.width>0&&bb.height>0){const p=[[bb.x,bb.y],[bb.x+bb.width,bb.y+bb.height]].map(q=>[m.a*q[0]+m.c*q[1]+m.e,m.b*q[0]+m.d*q[1]+m.f]);x0=Math.min(p[0][0],p[1][0]);x1=Math.max(p[0][0],p[1][0]);y0=Math.min(p[0][1],p[1][1]);y1=Math.max(p[0][1],p[1][1])}}
 }catch(_){}
 const pad=14;x0=clamp(x0-pad,r.left,r.right);x1=clamp(x1+pad,r.left,r.right);y0=clamp(y0-pad,r.top,r.bottom);y1=clamp(y1+pad,r.top,r.bottom);
 if(x1-x0<60||y1-y0<60)return{x:r.left,y:r.top,w:r.width,h:r.height};
 return{x:x0,y:y0,w:x1-x0,h:y1-y0}}
function cropCm(){return crCm!=null?crCm:clamp(r2(cr.w/96*2.54),2,16)}
function cropPx(){let cm=cropCm(),w=Math.round(cm/2.54*opt.dpi),capped=false;const asp=cr.h/cr.w;
 if(w>16000){w=16000;capped=true}if(w*w*asp>1e8){w=Math.floor(Math.sqrt(1e8/asp));capped=true}
 return{w:Math.max(8,w),h:Math.max(8,Math.round(Math.max(8,w)*asp)),capped}}
function startCrop(){if(cropOn||document.querySelector('dialog[open]'))return;
 R=null;const svg=cropSvg();if(!svg){toast('Chưa có hình để cắt.');return}
 const r=svg.getBoundingClientRect();if(r.width<60||r.height<60){toast('Khung vẽ quá nhỏ để cắt.');return}
 cropOn=true;crCm=null;$('#cm').style.display='none';cr=cropAuto(svg,r);buildCropUI();cropPlace();$('#ccopy').focus()}
window.startCrop=startCrop;
function closeCrop(){if(!cropOn)return;cropOn=false;crd=null;if(crUI){crUI.remove();crUI=null}document.removeEventListener('keydown',cropKey,true);removeEventListener('resize',closeCrop)}
function buildCropUI(){const d=document.createElement('div');d.id='crop';d.setAttribute('role','dialog');d.setAttribute('aria-label','Cắt hình');
 const showGrid=GS_CUR==='plane'&&(G.grid||G.axes);
 d.innerHTML=`<div id="cropbox">${['nw','n','ne','e','se','s','sw','w'].map(h=>`<i data-h="${h}"></i>`).join('')}</div>
<div id="croptool">
 <div class="ct-h"><div class="ct-t"><b>Cắt hình</b><button type="button" class="sm" id="call">Chọn cả hình</button></div><span>Kéo để chọn lại vùng, kéo khung để dời. Enter: sao chép. Esc: hủy.</span></div>
 <div class="ct-row"><div class="segctl" role="group" aria-label="Nền ảnh"><button type="button" data-bg="white" aria-pressed="${opt.bg==='white'}">Nền trắng</button><button type="button" data-bg="none" aria-pressed="${opt.bg==='none'}">Nền trong suốt</button></div>${showGrid?`<label class="chk"><input type="checkbox" id="cgrid"${opt.grid?' checked':''}>Giữ lưới và trục</label>`:''}</div>
 <div class="ct-row"><label>Rộng khi chèn <input type="number" id="cw" min="1" max="60" step="0.5" aria-label="Chiều rộng khi chèn (cm)"> cm</label><label>Độ nét <select id="cdpi" aria-label="Độ nét">${[[300,'300 dpi (in thường)'],[600,'600 dpi (nét)'],[1200,'1200 dpi (rất nét)']].map(([v,l])=>`<option value="${v}"${opt.dpi==v?' selected':''}>${l}</option>`).join('')}</select></label></div>
 <div class="ct-info" id="cpx" role="status"></div>
 <div class="ct-act"><button type="button" id="ccancel">Hủy</button><button type="button" id="csvg">Tải SVG</button><button type="button" id="cpng">Tải PNG</button><button type="button" class="primary" id="ccopy">${icon('copy')}<span>Sao chép ảnh</span></button></div>
</div>`;
 document.body.appendChild(d);crUI=d;
 d.addEventListener('pointerdown',cropDown);d.addEventListener('pointermove',cropMove);d.addEventListener('pointerup',cropUp);d.addEventListener('pointercancel',cropUp);
 d.querySelectorAll('[data-bg]').forEach(b=>b.onclick=()=>{opt.bg=b.dataset.bg;optSave();d.querySelectorAll('[data-bg]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.bg===opt.bg)))});
 const cg=d.querySelector('#cgrid');if(cg)cg.onchange=()=>{opt.grid=cg.checked?1:0;optSave()};
 $('#cw').oninput=e=>{const v=+e.target.value;crCm=v>0?clamp(v,1,60):null;cropInfo()};
 $('#cdpi').onchange=e=>{opt.dpi=+e.target.value;optSave();cropInfo()};
 $('#call').onclick=()=>{cr=cropAuto(cropSvg(),cropBounds());crCm=null;cropPlace()};
 $('#ccancel').onclick=closeCrop;
 $('#ccopy').onclick=()=>cropGo('copy');$('#cpng').onclick=()=>cropGo('png');$('#csvg').onclick=()=>cropGo('svg');
 document.addEventListener('keydown',cropKey,true);addEventListener('resize',closeCrop)}
function cropKey(e){if(!cropOn)return;
 if(inSelect(e))return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeCrop();return}
 if(e.key==='Enter'&&!/^(BUTTON|SELECT)$/.test(e.target.tagName)){e.preventDefault();e.stopImmediatePropagation();cropGo('copy')}
 else if(e.key==='Tab'&&crUI){const f=[...crUI.querySelectorAll('button,input,select')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!f.length)return;const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}}
function cropInfo(){const p=cropPx(),w=$('#cw');if(w&&document.activeElement!==w)w.value=cropCm();
 const el=$('#cpx');if(el)el.textContent=`Ảnh ${p.w} × ${p.h} px, rộng ${cropCm()} cm, ${opt.dpi} dpi${p.capped?' (đã giới hạn cho vừa bộ nhớ)':''}`}
function cropPlace(){const b=$('#cropbox');b.style.left=cr.x+'px';b.style.top=cr.y+'px';b.style.width=cr.w+'px';b.style.height=cr.h+'px';
 const t=$('#croptool'),tw=Math.min(520,innerWidth-16);t.style.width=tw+'px';cropInfo();const th=t.offsetHeight;
 let ty=cr.y+cr.h+12;if(ty+th>innerHeight-8){ty=cr.y-th-12;if(ty<8)ty=Math.max(8,innerHeight-th-8)}
 t.style.left=clamp(cr.x,8,Math.max(8,innerWidth-tw-8))+'px';t.style.top=ty+'px'}
function cropDown(e){if(e.target.closest('#croptool'))return;e.preventDefault();const S=cropBounds(),hnd=e.target.dataset&&e.target.dataset.h,inBox=e.target.id==='cropbox';
 crd={mode:hnd?'resize':inBox?'move':'new',h:hnd,x:e.clientX,y:e.clientY,r:{...cr},x0:clamp(e.clientX,S.left,S.right),y0:clamp(e.clientY,S.top,S.bottom),keep:{...cr}};
 try{crUI.setPointerCapture(e.pointerId)}catch(_){}}
function cropMove(e){if(!crd)return;const S=cropBounds(),dx=e.clientX-crd.x,dy=e.clientY-crd.y;let{x,y,w,h}=crd.r;
 if(crd.mode==='move'){x=clamp(x+dx,S.left,S.right-w);y=clamp(y+dy,S.top,S.bottom-h)}
 else if(crd.mode==='new'){const x1=clamp(e.clientX,S.left,S.right),y1=clamp(e.clientY,S.top,S.bottom);x=Math.min(crd.x0,x1);y=Math.min(crd.y0,y1);w=Math.abs(x1-crd.x0);h=Math.abs(y1-crd.y0);if(w<2||h<2)return}
 else{let L=x,T=y,Rr=x+w,B=y+h;const k=crd.h,M=24;
  if(k.includes('w'))L=clamp(L+dx,S.left,Rr-M);if(k.includes('e'))Rr=clamp(Rr+dx,L+M,S.right);
  if(k.includes('n'))T=clamp(T+dy,S.top,B-M);if(k.includes('s'))B=clamp(B+dy,T+M,S.bottom);
  x=L;y=T;w=Rr-L;h=B-T}
 cr={x,y,w,h};crCm=crCm;cropPlace()}
function cropUp(){if(!crd)return;const c=crd;crd=null;if(c.mode==='new'&&(cr.w<24||cr.h<24)){cr={...c.keep};cropPlace()}}

// đóng băng kiểu chữ và màu đang tính từ CSS để SVG đứng một mình (không cần bảng kiểu của trang)
const FZ=['fill','fill-opacity','stroke','stroke-opacity','stroke-width','stroke-dasharray','stroke-dashoffset','stroke-linecap','stroke-linejoin','opacity','font-family','font-size','font-style','font-weight','text-anchor','dominant-baseline','paint-order','display','visibility'];
function freeze(svg){const clone=svg.cloneNode(true),A=[svg,...svg.querySelectorAll('*')],B=[clone,...clone.querySelectorAll('*')];
 for(let i=0;i<A.length;i++){if(!(A[i] instanceof SVGElement))continue;const cs=getComputedStyle(A[i]);let s='';for(const p of FZ){const v=cs.getPropertyValue(p);if(v)s+=p+':'+v+';'}B[i].setAttribute('style',s);for(const p of FZ)B[i].removeAttribute(p)}
 return clone}
function cropBuild(){const svg=cropSvg(),R0=svg.getBoundingClientRect(),root=document.documentElement,prev=root.getAttribute('data-theme'),plane=svg===cv;
 const st=plane?{sel,p:MS.p,s:MS.s,hov,pend,mw,pv,rb,grid:G.grid,axes:G.axes}:null;let clone;
 try{root.setAttribute('data-theme','light');
  if(plane){sel=null;MS.s=new Set();MS.p=null;hov=[];pend=[];mw=null;pv=null;rb=null;if(!opt.grid){G.grid=0;G.axes=0}R=null;cv.innerHTML=draw()}
  clone=freeze(svg)}
 finally{if(prev===null)root.removeAttribute('data-theme');else root.setAttribute('data-theme',prev);
  if(plane){sel=st.sel;MS.p=st.p;MS.s=st.s;hov=st.hov;pend=st.pend;mw=st.mw;pv=st.pv;rb=st.rb;G.grid=st.grid;G.axes=st.axes;R=null;cv.innerHTML=draw()}}
 const m=svg.getScreenCTM().inverse(),pt=svg.createSVGPoint();pt.x=cr.x;pt.y=cr.y;const p0=pt.matrixTransform(m);pt.x=cr.x+cr.w;pt.y=cr.y+cr.h;const p1=pt.matrixTransform(m);
 const vx=Math.min(p0.x,p1.x),vy=Math.min(p0.y,p1.y),vw=Math.abs(p1.x-p0.x),vh=Math.abs(p1.y-p0.y);
 ['class','role','aria-label','width','height','style'].forEach(a=>clone.removeAttribute(a));
 clone.setAttribute('xmlns',NS);clone.setAttribute('viewBox',`${r2(vx)} ${r2(vy)} ${r2(vw)} ${r2(vh)}`);clone.setAttribute('style','overflow:hidden');
 if(opt.bg==='white'){const bg=document.createElementNS(NS,'rect');['x','y','width','height'].forEach((a,i)=>bg.setAttribute(a,r2([vx,vy,vw,vh][i])));bg.setAttribute('fill','#ffffff');clone.insertBefore(bg,clone.firstChild)}
 return clone}
const ser=el=>new XMLSerializer().serializeToString(el);
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
// ghi mật độ điểm ảnh (pHYs) để Word, PowerPoint chèn đúng kích thước cm
function pngDpi(u,dpi){const dv=new DataView(u.buffer,u.byteOffset,u.byteLength);if(u.length<33||dv.getUint32(0)!==0x89504E47)return u;
 const ppm=Math.round(dpi/0.0254),phys=(()=>{const c=new Uint8Array(21),d=new DataView(c.buffer);d.setUint32(0,9);c.set([0x70,0x48,0x59,0x73],4);d.setUint32(8,ppm);d.setUint32(12,ppm);c[16]=1;d.setUint32(17,crc32(c.subarray(4,17)));return c})();
 const parts=[u.subarray(0,8)];let p=8,ins=false;
 while(p+12<=u.length){const n=dv.getUint32(p),type=String.fromCharCode(u[p+4],u[p+5],u[p+6],u[p+7]),end=p+12+n;if(type!=='pHYs')parts.push(u.subarray(p,end));if(type==='IHDR'&&!ins){parts.push(phys);ins=true}p=end}
 const out=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let o=0;for(const b of parts){out.set(b,o);o+=b.length}return out}
function rasterize(str,w,h){return new Promise((res,rej)=>{const img=new Image();
 img.onload=()=>{try{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(img,0,0,w,h);c.toBlob(b=>b?res(b):rej(new Error('Không tạo được ảnh PNG')),'image/png')}catch(x){rej(x)}};
 img.onerror=()=>rej(new Error('Không dựng được ảnh từ hình vẽ'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(str)})}
async function cropPNG(){const clone=cropBuild(),p=cropPx();clone.setAttribute('width',p.w);clone.setAttribute('height',p.h);
 const blob=await rasterize(ser(clone),p.w,p.h),u=new Uint8Array(await blob.arrayBuffer());return new Blob([pngDpi(u,p.w/(cropCm()/2.54))],{type:'image/png'})}
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2500)}
async function cropGo(kind){const btns=[...crUI.querySelectorAll('.ct-act button')];btns.forEach(b=>b.disabled=true);crUI.setAttribute('aria-busy','true');
 try{
  if(kind==='svg'){const clone=cropBuild(),cm=cropCm();clone.setAttribute('width',cm+'cm');clone.setAttribute('height',r2(cm*cr.h/cr.w)+'cm');
   dl(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n'+ser(clone)],{type:'image/svg+xml'}),'hinh.svg');closeCrop();toast('Đã tải hinh.svg (vector, nét ở mọi cỡ).');return}
  if(kind==='png'){const blob=await cropPNG();dl(blob,'hinh.png');const p=cropPx();closeCrop();toast(`Đã tải hinh.png (${p.w} × ${p.h} px).`);return}
  const p=cropPx();
  try{await navigator.clipboard.write([new ClipboardItem({'image/png':cropPNG()})]);closeCrop();toast(`Đã sao chép ảnh ${p.w} × ${p.h} px. Dán vào Word bằng Ctrl+V; nếu ảnh to quá, kéo một góc để thu nhỏ.`)}
  catch(x){const blob=await cropPNG();dl(blob,'hinh.png');closeCrop();toast('Trình duyệt không cho sao chép ảnh, nên đã tải hinh.png về máy.')}
 }catch(x){toast('Không cắt được hình: '+(x&&x.message||x));btns.forEach(b=>b.disabled=false);if(crUI)crUI.removeAttribute('aria-busy')}}

/* ====================================================================
   7. PHÍM TẮT BỔ SUNG, TRỢ GIÚP
   ==================================================================== */
addEventListener('keydown',e=>{if(cropOn)return;
 const typing=e.target.closest&&e.target.closest('input,textarea,select,[contenteditable],dialog');
 if(e.code==='Space'&&!e.repeat&&!typing&&!/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){spaceDown=true;cv.style.cursor='grab';e.preventDefault()}
 else if((e.ctrlKey||e.metaKey)&&(e.key==='a'||e.key==='A')&&!typing&&GS_CUR==='plane'){e.preventDefault();msSet(objs.filter(o=>o.v&&o.s.sh!==0&&condOk(o)).map(o=>o.id));refresh()}
 else if(e.key==='Escape'&&!typing&&!document.querySelector('dialog[open]')){if(rb){rb=null;down=null;sched()}else if(msN()){msSet([]);refresh()}else if(isFull())setFull(false)}});
addEventListener('keyup',e=>{if(e.code==='Space'){spaceDown=false;cv.style.cursor=baseCursor()}});
addEventListener('blur',()=>{spaceDown=false});
Object.assign(HELP,{
 'sec.props':{t:'Đối tượng',b:['Nhấp vào một điểm, đoạn, đường tròn… trên trang để chọn; mục này hiện nhãn, màu, độ dày, nét đứt, tô màu và vai trò của nó.','<b>Nhấp chuột phải</b> (trên điện thoại: nhấn giữ nửa giây) mở menu nhanh: hiện hoặc ẩn, cỡ điểm, màu, xóa.','<b>Ctrl hoặc Shift + nhấp</b> để chọn thêm nhiều đối tượng rồi chỉnh chung một lần. <b>Giữ chuột phải rồi kéo</b> để chọn cả vùng (thả ra chỉ chọn, không xóa gì); Ctrl+A chọn tất cả.','Chưa chọn gì thì mục này để trống.'],tip:'Dịch hình: kéo nền bằng chuột trái, hoặc kéo chuột giữa, hoặc giữ phím Space rồi kéo.'},
 'tz.size':{t:'Cỡ hình',b:['<b>Tự chọn (khuyên dùng)</b>: web thử các cỡ từ 5 đến 14 cm và lấy cỡ nhỏ nhất mà các điểm và nhãn không dính vào nhau.','Muốn tự đặt: chọn <b>chiều lớn nhất</b>, <b>chiều rộng</b>, <b>chiều cao</b> hoặc <b>1 đơn vị =</b> rồi nhập số cm.','Hình có nhiều điểm sát nhau thì cỡ tự chọn sẽ lớn hơn; chữ nhãn vẫn giữ cỡ chuẩn nên hình trông thoáng.']},
 'tz.fit':{t:'Co giãn theo cỡ hình',b:['Không khuyến khích. Tắt (khuyên dùng): nét, điểm, chữ giữ đúng cỡ như chữ trong văn bản, hình to ra thì có thêm chỗ cho nhãn.','Bật: hình nhỏ thì nét, điểm, chữ nhỏ theo; hình trông đồng dạng ở mọi cỡ nhưng dễ chật nhãn.']},
 'tz.font':{t:'Cỡ chữ nhãn',b:['Cỡ chữ của tên điểm, số đo, nhãn. <b>Bằng chữ văn bản (normalsize)</b> là cỡ khuyên dùng: nhãn cùng cỡ với chữ trong bài, đọc đồng nhất khi in.','Nếu bật co giãn theo cỡ hình thì chữ đổi theo cỡ hình.']},
 'tz.tfont':{t:'Phông nhãn',b:['<b>Computer Modern</b> là chữ mặc định của LaTeX.','<b>Times</b> cho nhãn điểm giống chữ Times New Roman nghiêng trên màn hình. Mã tự thêm <code>\\usepackage{mathptmx}</code> khi xuất file .tex hoặc bài hoàn chỉnh; nếu chỉ dán tikzpicture, hãy thêm dòng này vào phần đầu tài liệu.']},
 'p.lpos':{t:'Vị trí nhãn',b:['Dịch nhãn khi nó vướng nét khác: kéo thẳng chữ trên hình, hoặc bấm các mũi tên (mỗi lần 1/4 chiều cao chữ).','Vị trí nhãn trong hình TikZ chỉnh riêng ở cửa sổ Xuất TikZ (kéo nhãn trong Xem trước). Bấm "Tự động" hoặc bấm đúp vào nhãn để trả về vị trí tự chọn.']}
});
/* ====================================================================
   8. TIKZ: XEM TRƯỚC DỰNG TỪ CHÍNH MÃ + KÉO NHÃN ĐỘC LẬP
   Bộ dựng TZX đọc đúng mã TikZ (cùng mã trong ô bên phải) và vẽ lại như LaTeX: cùng hộp bao, cùng cỡ chữ, cùng vị trí nhãn.
   Nhãn kéo được: vị trí ghi vào o.s.tl (pt, so với điểm neo) rồi mã được sinh lại. KHÔNG đổi nhãn trên khung vẽ (o.s.lm).
   Thẻ "Dựng từ mã" dựng lại đúng chữ trong ô mã (kể cả khi bạn sửa tay), có báo dòng lỗi.
   ==================================================================== */
const TV={tab:'pv',res:null,drag:null,tap:null,code:'',lm:null,dp:10,focus:null,tm:0};
const PTCM=28.4527559;
const oldTzRender=window.tzRender;
TZ.auto=false;if(![10,11,12].includes(+TZ.docpt))TZ.docpt='12';
/* Cỡ chữ bài mặc định là 12 pt (A4). Người dùng cũ chưa chọn gì (hoặc còn để 10 pt mặc định cũ) được chuyển một lần; ai đã chọn 11 pt giữ nguyên. */
if(TZ.dpv!==1){TZ.dpv=1;if(String(TZ.docpt)==='10')TZ.docpt='12';try{localStorage.setItem('gs_tz',JSON.stringify(TZ))}catch(e){}}window.tzAuto=function(){};window.tzJax=function(){};
{const h=document.getElementById('tzpv');if(h){const n=h.cloneNode(false);h.replaceWith(n)}}   // bỏ trình nghe kéo nhãn cũ (hệ khung vẽ)
const tvHost=()=>document.getElementById('tzpv'),rdHost=()=>document.getElementById('tzcomp');
const dpOf=op=>op.wrap==='article'?12:([10,11,12].includes(+op.docpt)?+op.docpt:12);
const jparse=t=>{try{return JSON.parse(t)}catch(e){return null}};

function tvSize(host,res){
 const sv=host.querySelector('svg');if(!sv)return;
 if(TZ.pv==='real'){const cs=getComputedStyle(host),ex=cs.boxSizing==='border-box'?(parseFloat(cs.borderLeftWidth)||0)+(parseFloat(cs.borderRightWidth)||0)+(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0):0;
  host.style.width=(res.w*96/72.27+ex).toFixed(2)+'px';host.style.maxWidth='none'}else{host.style.width='';host.style.maxWidth=''}
 sv.style.width='100%';sv.style.height='auto'}
function errBox(r,box,ta){
 return `<div class="tzerr" role="alert"><b>Chưa dựng được hình</b>${esc(r.error)}${r.line?` <span>(dòng ${r.line})</span>`:''}${ta&&r.line?`<br><button type="button" class="sm" data-goline="${r.line}">Đến dòng ${r.line}</button>`:''}</div>`}

function tvDraw(){
 const host=tvHost(),d=TV.drag;
 const res=TZX.render(TV.code,{lm:TV.lm,docpt:TV.dp,border:4,view:d&&d.moved?d.view:null});
 TV.res=res;
 if(!res.ok){host.innerHTML=errBox(res,host,false);host.style.width='';host.classList.add('iserr');return res}
 host.classList.remove('iserr');host.innerHTML=res.svg;tvSize(host,res);
 host.querySelectorAll('.tzn[data-lm]').forEach(g=>{
  const p=jparse(g.getAttribute('data-lm'));if(!p)return;
  g.setAttribute('tabindex','0');g.setAttribute('role','button');
  const nd=res.nodes.find(n=>n.id===+g.getAttribute('data-n'));
  g.setAttribute('aria-label','Nhãn '+(nd?nd.text.replace(/\$/g,''):'')+': kéo hoặc dùng phím mũi tên để dời');
  if(d&&d.p.id===p.id&&d.p.k===p.k&&d.nid===+g.getAttribute('data-n'))g.classList.add('drag');
  if(TV.focus&&TV.focus.id===p.id&&TV.focus.k===p.k&&TV.focus.n===+g.getAttribute('data-n')){TV.focus=null;g.focus({preventScroll:true})}});
 return res}

function tvInfo(res){
 const info=document.getElementById('tzinfo'),bb=res.bbox,n=(typeof objs!=='undefined'?objs:[]).filter(o=>o.s&&o.s.tl&&o.v).length;
 const u=/\bx=([\d.]+)cm/.exec(TV.code),fz=/font=\\([A-Za-z]+)/.exec(TV.code);
 let t=`Hình: ${((bb.x1-bb.x0)/PTCM).toFixed(1)} × ${((bb.y1-bb.y0)/PTCM).toFixed(1)} cm`;
 if(u)t+=` · 1 đơn vị = ${(+u[1]).toFixed(3)} cm`;
 if(fz)t+=` · chữ \\${fz[1]}`;
 if(TZ.mode==='auto'&&GS_CUR!=='table')t+=' (cỡ hình tự chọn)';
 info.textContent=t;
 const w=document.getElementById('tzwarn');
 if(res.warnings&&res.warnings.length){w.textContent='Chú ý: '+res.warnings.join('; ')+'.';w.style.display=''}else w.style.display='none';
 const b=document.getElementById('tzreset');if(b)b.style.display=n&&TV.tab==='pv'&&GS_CUR==='plane'?'':'none'}

function rdDraw(){
 const host=rdHost(),ta=document.getElementById('tzta'),code=ta.value;
 let dp=TV.dp,border=4;const dc=/\\documentclass\[([^\]]*)\]/.exec(code);
 if(dc){const o=dc[1],b=/border\s*=\s*([\d.]+)\s*pt/.exec(o),m=/(^|,)\s*(10|11|12)pt\b/.exec(o);border=b?+b[1]:(/\{standalone\}/.test(code)?0:4);dp=m?+m[2]:10}
 else if(/\\documentclass/.test(code))dp=10;
 const res=TZX.render(code,{docpt:dp,border});
 TV.rd=res;
 if(!res.ok){host.innerHTML=errBox(res,host,true);host.style.width='';host.classList.add('iserr')}
 else{host.classList.remove('iserr');host.innerHTML=res.svg;tvSize(host,res)}
 const w=document.getElementById('tzwarn'),info=document.getElementById('tzinfo');
 if(res.ok){
  const bb=res.bbox;info.textContent=`Dựng từ mã: ${((bb.x1-bb.x0)/PTCM).toFixed(1)} × ${((bb.y1-bb.y0)/PTCM).toFixed(1)} cm · chữ ${dp} pt`;
  if(res.warnings&&res.warnings.length){w.textContent='Chú ý: '+res.warnings.join('; ')+'.';w.style.display=''}else w.style.display='none'}
 else{info.textContent='';w.style.display='none'}
 if(res.provisional)TZX.ready().then(()=>{if(TV.tab==='rd'&&document.getElementById('tz').open)rdDraw()})}

function tvNote(){
 const n=document.getElementById('tznote');if(!n)return;
 const ta=document.getElementById('tzta'),hand=TV.tab==='pv'&&GS_CUR==='plane'&&TV.code&&ta&&ta.value!==TV.code;
 n.textContent=TV.tab==='rd'?'Hình dựng lại từ chính mã ở ô bên phải, kể cả khi bạn sửa tay. Chỗ nào bộ dựng chưa hiểu sẽ được báo ra.'
  :GS_CUR==='plane'?(hand?'Mã bên phải đã được sửa tay nên khác hình này. Xem hình theo mã đã sửa ở thẻ “Dựng từ mã”.'
   :'Kéo nhãn để dời vị trí; bấm đúp vào nhãn để về vị trí tự động. Mã TikZ đổi theo ngay, nhãn trên khung vẽ không đổi.')
  :'Xem trước. Chữ kèm theo là mã LaTeX thật ở ô bên phải.'}

function tvPanes(){
 const v=TV.tab;
 document.querySelectorAll('#tzseg button').forEach(b=>{const on=b.dataset.v===v;b.setAttribute('aria-selected',on?'true':'false');b.tabIndex=on?0:-1});
 const st=document.getElementById('tzstage');if(st)st.setAttribute('aria-labelledby','tztab-'+v);
 tvHost().style.display=v==='pv'?'':'none';rdHost().style.display=v==='rd'?'':'none';
 tvNote()}
function tvSetTab(v,focus){
 TV.tab=v;tvPanes();
 const rb=document.getElementById('tzreset');
 if(v==='rd'){if(rb)rb.style.display='none';rdDraw()}
 else{const r=TV.code?tvDraw():null;if(r&&r.ok)tvInfo(r);else window.tzRender()}
 if(focus){const t=document.getElementById('tztab-'+v);if(t)t.focus()}}

/* Bộ dựng mới là bản chính; nếu gặp mã nó chưa hiểu thì hiện bản xem trước đơn giản cũ và nói rõ lý do. */
function tvFallback(res){
 TV.drag=null;tvHost().classList.remove('dragging','iserr');tvHost().style.width='';
 oldTzRender();
 const w=document.getElementById('tzwarn');
 w.textContent='Bộ dựng chưa hiểu '+(res.line?'dòng '+res.line+' của ':'')+'mã này ('+res.error+'), nên đang hiện bản xem trước đơn giản, chưa kéo nhãn được. Mã vẫn xuất bình thường.';w.style.display=''}

window.tzRender=function(){
 const plane=GS_CUR==='plane',seg=document.getElementById('tzseg');
 if(seg)seg.style.display=plane?'':'none';
 if(!plane){
  if(TV.tab!=='pv'){TV.tab='pv';tvPanes()}
  TV.code='';TV.res=null;
  const rb=document.getElementById('tzreset'),wn=document.getElementById('tzwarn');if(rb)rb.style.display='none';if(wn)wn.style.display='none';
  tvHost().classList.remove('iserr');oldTzRender();tvNote();return}
 const op=TZ,full=tzGenerate(op),ta=document.getElementById('tzta');
 ta.value=full;
 TV.code=full;TV.lm=window.__TZ_LM||null;TV.dp=dpOf(op);
 if(TV.tab==='pv'){
  const res=tvDraw();
  if(res&&res.ok)tvInfo(res);else tvFallback(res||{error:'không rõ'})}
 else rdDraw();
 tvNote();
 if(TV.res&&TV.res.provisional)TZX.ready().then(()=>{if(document.getElementById('tz').open)window.tzRender()})};

/* ---- kéo nhãn ---- */
function pvPt(e){const host=tvHost(),sv=host.querySelector('svg');if(!sv||!TV.res||!TV.res.ok)return null;
 const m=sv.getScreenCTM();if(!m)return null;const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return TV.res.toTikz(q.x,q.y)}
const rr=x=>Math.round(x*10)/10;
function pvNodeOf(g){const p=jparse(g.getAttribute('data-lm'));if(!p)return null;const n=TV.res.nodes.find(q=>q.id===+g.getAttribute('data-n'));const o=byId(p.id);if(!n||!o)return null;return{p,n,o,nid:n.id}}
tvHost().addEventListener('pointerdown',e=>{
 if(e.button!==0||GS_CUR!=='plane'||!TV.res||!TV.res.ok)return;
 const g=e.target.closest&&e.target.closest('.tzn[data-lm]');if(!g)return;
 const q=pvNodeOf(g);if(!q)return;const st=pvPt(e);if(!st)return;
 e.preventDefault();
 TV.drag={pid:e.pointerId,o:q.o,p:q.p,nid:q.nid,x:e.clientX,y:e.clientY,st,c0:[q.n.cx,q.n.cy],moved:false,view:TV.res.view,tl0:q.o.s.tl?[...q.o.s.tl]:null};
 try{tvHost().setPointerCapture(e.pointerId)}catch(_){}
 tvHost().classList.add('dragging');g.classList.add('drag')});
/* Chrome không áp touch-action cho phần tử con của SVG: chặn cuộn ngay từ touchstart, chỉ khi chạm trúng nhãn */
tvHost().addEventListener('touchstart',e=>{
 if(GS_CUR!=='plane'||!TV.res||!TV.res.ok||e.touches.length!==1)return;
 const g=e.target.closest&&e.target.closest('.tzn[data-lm]');if(g&&e.cancelable)e.preventDefault()},{passive:false});
tvHost().addEventListener('pointermove',e=>{
 const d=TV.drag;if(!d||e.pointerId!==d.pid)return;
 if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<3)return;
 const pt=pvPt(e);if(!pt)return;d.moved=true;
 let dx=pt.x-d.st.x,dy=pt.y-d.st.y;
 if(e.shiftKey){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0}
 d.o.s.tl=[rr(d.c0[0]+dx-d.p.a[0]),rr(d.c0[1]+dy-d.p.a[1])];
 tzSched()});
function pvEnd(e,cancel){
 const d=TV.drag;if(!d||(e&&e.pointerId!==d.pid))return;TV.drag=null;tvHost().classList.remove('dragging');
 try{tvHost().releasePointerCapture(d.pid)}catch(_){}
 if(cancel){if(d.tl0)d.o.s.tl=d.tl0;else delete d.o.s.tl;window.tzRender();return}
 if(d.moved){TV.tap=null;commit();window.tzRender();return}
 const now=performance.now(),k=d.p.id+':'+d.p.k;
 if(TV.tap&&TV.tap.k===k&&now-TV.tap.t<450&&Math.hypot(e.clientX-TV.tap.x,e.clientY-TV.tap.y)<6){TV.tap=null;if(d.o.s.tl){delete d.o.s.tl;commit()}window.tzRender();return}
 TV.tap={k,t:now,x:e.clientX,y:e.clientY};window.tzRender()}
tvHost().addEventListener('pointerup',e=>pvEnd(e,false));
tvHost().addEventListener('pointercancel',e=>pvEnd(e,true));
tvHost().addEventListener('keydown',e=>{
 const g=e.target.closest&&e.target.closest('.tzn[data-lm]');if(!g||GS_CUR!=='plane')return;
 const k=e.key,st=e.shiftKey?2:e.altKey?.1:.5;let dx=0,dy=0;
 if(k==='ArrowLeft')dx=-st;else if(k==='ArrowRight')dx=st;else if(k==='ArrowUp')dy=st;else if(k==='ArrowDown')dy=-st;
 else if(k==='Backspace'||k==='Delete'||k==='Home'){const q=pvNodeOf(g);if(!q)return;e.preventDefault();if(q.o.s.tl){delete q.o.s.tl;commit()}TV.focus={id:q.p.id,k:q.p.k,n:q.nid};window.tzRender();return}
 else return;
 const q=pvNodeOf(g);if(!q)return;e.preventDefault();
 const cur=q.o.s.tl?q.o.s.tl:[q.n.cx-q.p.a[0],q.n.cy-q.p.a[1]];
 q.o.s.tl=[Math.round((cur[0]+dx)*100)/100,Math.round((cur[1]+dy)*100)/100];
 const f={id:q.p.id,k:q.p.k,n:q.nid};TV.focus=f;
 clearTimeout(TV.tm);window.tzRender();TV.tm=setTimeout(()=>{TV.focus=f;commit();window.tzRender()},400)});

/* ---- thẻ, nút, ô mã ---- */
document.addEventListener('click',e=>{
 const t=e.target.closest&&e.target.closest('#tzseg button');if(t){tvSetTab(t.dataset.v);return}
 if(e.target.closest&&e.target.closest('#tzreset')){(typeof objs!=='undefined'?objs:[]).forEach(o=>{if(o.s&&o.s.tl)delete o.s.tl});commit();window.tzRender();return}
 const gl=e.target.closest&&e.target.closest('[data-goline]');
 if(gl){const ta=document.getElementById('tzta'),ln=+gl.dataset.goline,L=ta.value.split('\n');let a=0;for(let i=0;i<ln-1&&i<L.length;i++)a+=L[i].length+1;
  ta.focus();ta.setSelectionRange(a,a+((L[ln-1]||'').length));const lh=parseFloat(getComputedStyle(ta).lineHeight)||18;ta.scrollTop=Math.max(0,(ln-3)*lh)}});
{let tm=0;document.getElementById('tzta').addEventListener('input',()=>{tvNote();if(TV.tab!=='rd')return;clearTimeout(tm);tm=setTimeout(rdDraw,250)})}
document.getElementById('tzseg').addEventListener('keydown',e=>{
 const k=e.key;if(k!=='ArrowLeft'&&k!=='ArrowRight'&&k!=='Home'&&k!=='End')return;
 e.preventDefault();const v=k==='ArrowLeft'||k==='Home'?'pv':'rd';if(v!==TV.tab)tvSetTab(v,true);else document.getElementById('tztab-'+v).focus()});
document.getElementById('tz').addEventListener('close',()=>{TV.drag=null;clearTimeout(TV.tm);TV.tab='pv';tvPanes()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&TV.drag){e.preventDefault();e.stopPropagation();pvEnd(null,true)}},true);
tvNote();
Object.assign(HELP,{
 'tz.docpt':{t:'Cỡ chữ tài liệu',b:['Cỡ chữ gốc của bài LaTeX mà bạn dán hình vào. Mặc định là 12 pt (cỡ thông dụng của bài A4); chọn 10 hoặc 11 pt nếu lớp tài liệu của bạn dùng cỡ đó.','Cỡ <code>\\normalsize</code> của nhãn theo cỡ này nên bản xem trước dựng đúng chữ. File .tex độc lập dùng đúng cỡ đã chọn; bài article hoàn chỉnh luôn 12 pt.']}});
/* ====================================================================
   9. CÔNG THỨC: biểu thức gõ vào -> LaTeX cho KaTeX
   Phân số dùng \dfrac, ngoặc dùng \left( \right) để bao trọn, bỏ dấu nhân thừa (3*x -> 3x), sin^2, căn, trị tuyệt đối...
   Không hiểu được thì rơi về bộ đổi cũ (không bao giờ làm hỏng dòng hiển thị).
   ==================================================================== */
const texOld=window.texOf;
window.texOf=function(src){try{const t=texParse(src);if(t!=null)return t}catch(e){}return texOld(src)};
function texParse(src){
 const B='\\',s=String(src),T=[];let i=0,p=0;
 const GREEK={alpha:1,beta:1,gamma:1,delta:1,epsilon:1,theta:1,lambda:1,mu:1,sigma:1,phi:1,omega:1,rho:1,tau:1,pi:1,Delta:1,Omega:1,Sigma:1,Phi:1,Gamma:1,Theta:1,Lambda:1};
 const OPS={sin:'sin',cos:'cos',tan:'tan',cot:'cot',sec:'sec',csc:'csc',asin:'arcsin',acos:'arccos',atan:'arctan',sinh:'sinh',cosh:'cosh',tanh:'tanh',ln:'ln',log:'log'};
 const small=t=>t.split(B+'dfrac').join(B+'frac');
 while(i<s.length){
  const c=s[i];if(/\s/.test(c)){i++;continue}
  const r=s.slice(i);let m;
  if((m=/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(r))){T.push({k:'n',v:m[1][0]==='.'?'0'+m[1]:m[1],e:m[2]?m[2].slice(1).replace(/^\+/,''):null});i+=m[0].length;continue}
  if((m=/^[A-Za-z_Ͱ-Ͽ][A-Za-z0-9_Ͱ-Ͽ]*/.exec(r))){T.push({k:'i',v:m[0]});i+=m[0].length;continue}
  const two=s.substr(i,2);
  if(two==='<='||two==='>='||two==='!='||two==='=='){T.push({k:'o',v:two});i+=2;continue}
  if('+-*/^(),=<>'.includes(c)){T.push({k:'o',v:c});i++;continue}
  if(c==='°'){T.push({k:'o',v:'°'});i++;continue}
  if(c==='·'||c==='×'){T.push({k:'o',v:'*'});i++;continue}
  throw new Error('ký tự lạ '+c)}
 const peek=()=>T[p],isOp=v=>T[p]&&T[p].k==='o'&&T[p].v===v,next=()=>T[p++];
 const unwrap=n=>n.k==='paren'?n.inner:n.t;
 const varNode=name=>{
  if(GREEK[name])return{k:'var',t:B+name+' '};
  let m=/^([A-Za-z])(?:_?([A-Za-z0-9]+))$/.exec(name);
  if(m&&(/_/.test(name)||/\d/.test(m[2])))return{k:'var',t:m[1]+'_{'+m[2]+'}'};
  if(name.length===1)return{k:'var',t:name};
  m=/^([A-Za-z]+)_?(\d+)$/.exec(name);
  if(m)return{k:'mvar',t:B+'mathrm{'+m[1]+'}_{'+m[2]+'}'};
  return{k:'mvar',t:B+'mathrm{'+name.replace(/_/g,'\\_')+'}'}};
 const callNode=(name,args)=>{
  const n=name.toLowerCase(),a=args.map(x=>x.t),one=a.length===1;
  if(n==='sqrt'&&one)return{k:'call',t:B+'sqrt{'+a[0]+'}'};
  if(n==='cbrt'&&one)return{k:'call',t:B+'sqrt[3]{'+a[0]+'}'};
  if(n==='abs'&&one)return{k:'call',t:B+'left|'+a[0]+B+'right|'};
  if(n==='floor'&&one)return{k:'call',t:B+'left'+B+'lfloor '+a[0]+B+'right'+B+'rfloor '};
  if(n==='ceil'&&one)return{k:'call',t:B+'left'+B+'lceil '+a[0]+B+'right'+B+'rceil '};
  if(n==='exp'&&one)return{k:'call',fn:'exp',t:'e^{'+small(a[0])+'}'};
  const as=B+'left('+a.join(',\\,')+B+'right)';
  if(OPS[n])return{k:'call',fn:OPS[n],args:as,t:B+OPS[n]+as};
  if(name.length===1)return{k:'call',t:name+'{'+as+'}'};
  return{k:'call',t:B+'operatorname{'+name+'}'+as}};
 const frac=(n,d)=>({k:'frac',t:B+'dfrac{'+unwrap(n)+'}{'+unwrap(d)+'}'});
 const mul=(l,r)=>{
  if(/^\d/.test(r.t)||r.k==='neg'||l.k==='mvar'||r.k==='mvar')return{k:'mul',t:l.t+B+'cdot '+r.t};
  const sp=(l.k==='call'||l.k==='frac')&&r.k!=='paren'?B+',':'';
  return{k:'mul',t:l.t+sp+r.t}};
 function parsePrimary(){
  const t=next();if(!t)throw new Error('thiếu toán hạng');
  if(t.k==='n'){let o={k:'num',t:t.v};if(t.e!=null)o={k:'num',t:t.v+B+'cdot 10^{'+t.e+'}'};
   if(isOp('°')){next();o={k:'num',t:o.t+'^{'+B+'circ}'}}return o}
  if(t.k==='i'){
   if(isOp('(')){next();const args=[parseCmp()];while(isOp(',')){next();args.push(parseCmp())}
    if(!isOp(')'))throw new Error('thiếu )');next();return callNode(t.v,args)}
   return varNode(t.v)}
  if(t.k==='o'&&t.v==='('){
   const parts=[parseCmp()];while(isOp(',')){next();parts.push(parseCmp())}
   if(!isOp(')'))throw new Error('thiếu )');next();
   const inner=parts.map(x=>x.t).join(',\\,');return{k:'paren',inner,t:B+'left('+inner+B+'right)'}}
  throw new Error('không đọc được '+t.v)}
 function parsePow(){
  const b=parsePrimary();
  if(!isOp('^'))return b;
  next();let neg='';if(isOp('-')){next();neg='-'}else if(isOp('+'))next();
  const e=parsePow(),ex=small(neg+unwrap(e));
  if(b.k==='call'&&b.fn&&b.args)return{k:'pow',t:B+b.fn+'^{'+ex+'}'+b.args};
  const bt=b.k==='call'&&b.fn==='exp'?B+'left('+b.t+B+'right)':b.t;
  return{k:'pow',t:bt+'^{'+ex+'}'}}
 function parseOperand(){if(isOp('-')){next();const x=parsePow();return{k:'neg',t:'-'+x.t}}if(isOp('+'))next();return parsePow()}
 function parseTerm(){
  let neg=false;while(isOp('-')||isOp('+')){if(next().v==='-')neg=!neg}
  let acc=parsePow();
  for(;;){
   if(isOp('/')){next();acc=frac(acc,parseOperand())}
   else if(isOp('*')){next();acc=mul(acc,parseOperand())}
   else if(T[p]&&(T[p].k==='i'||(T[p].k==='o'&&T[p].v==='('))){acc=mul(acc,parsePow())}
   else break}
  return neg?{k:acc.k==='frac'?'frac':'neg',t:'-'+acc.t}:acc}
 function parseAdd(){
  let a=parseTerm();
  while(isOp('+')||isOp('-')){const o=next().v,b=parseTerm();a={k:'add',t:a.t+o+b.t}}
  return a}
 function parseCmp(){
  let a=parseAdd();
  const M={'=':'=','==':'=','<=':B+'le ','>=':B+'ge ','!=':B+'ne ','<':'<','>':'>'};
  while(T[p]&&T[p].k==='o'&&M[T[p].v]!==undefined){const o=next().v,b=parseAdd();a={k:'cmp',t:a.t+M[o]+b.t}}
  return a}
 const r=parseCmp();
 if(p<T.length)throw new Error('còn thừa '+T[p].v);
 return r.t}
refresh();

// ===== Chia cột kéo được: vạch giữa khung bên và trang vẽ (ba phần: vẽ, không gian, bảng) =====
// Bề rộng kẹp trong [LMIN, LMAX]; không bao giờ để trang vẽ hẹp hơn STAGE_MIN. Lựa chọn được nhớ trong localStorage.
(function(){
 const LMIN=240,LMAX=460,STAGE_MIN=496; /* 496 = 480 của trang vẽ + 16 px lề hai bên */
 const MODS=[['#plane main','left','right'],['#smain','sleft','sright'],['#dmain','dleft','dright']];
 const GRIP='<svg viewBox="0 0 6 24" aria-hidden="true" focusable="false"><circle cx="3" cy="5" r="1.4"/><circle cx="3" cy="12" r="1.4"/><circle cx="3" cy="19" r="1.4"/></svg>';
 const maxPx=()=>Math.max(LMIN,Math.min(LMAX,(innerWidth-STAGE_MIN)/2));
 const pref={l:null,r:null};
 try{const j=JSON.parse(localStorage.getItem('gs_split')||'null');if(j&&typeof j==='object')for(const s of ['l','r'])if(typeof j[s]==='number'&&isFinite(j[s]))pref[s]=j[s]}catch(e){}
 const hs=[];
 const save=()=>{try{localStorage.setItem('gs_split',JSON.stringify(pref))}catch(e){}};
 const width=h=>{const pn=document.getElementById(h._pn);return pn?pn.getBoundingClientRect().width:0};
 // áp bề rộng đã chọn cho mọi khung (CSS kẹp lại theo màn hình hiện tại); giữ điểm giữa của hình như khi đổi cỡ toàn màn hình
 function apply(keepCenter){
  if(keepCenter){const r=cv.getBoundingClientRect();if(r.width>=50){szLast={w:r.width,h:r.height};szAdj=performance.now()+1200}}
  for(const [sel] of MODS){const g=document.querySelector(sel);if(!g)continue;
   for(const s of ['l','r'])pref[s]==null?g.style.removeProperty('--pwe-'+s):g.style.setProperty('--pwe-'+s,'clamp('+LMIN+'px,'+Math.round(pref[s])+'px,var(--pw-max))')}
  const mx=Math.round(maxPx());
  for(const h of hs){h.setAttribute('aria-valuenow',String(Math.round(width(h))));h.setAttribute('aria-valuemax',String(mx))}
 }
 function setPref(side,v){pref[side]=Math.min(maxPx(),Math.max(LMIN,v));apply(true)}
 function resetPref(side){if(pref[side]==null)return;pref[side]=null;apply(true);save()}
 function bind(h){
  const side=h._side;let d=null;
  h.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;e.preventDefault();
   try{h.setPointerCapture(e.pointerId)}catch(_){}
   h.focus({preventScroll:true});
   d={id:e.pointerId,x:e.clientX,w:width(h),moved:false};
   h.classList.add('drag');document.documentElement.classList.add('splitting');
  });
  h.addEventListener('pointermove',e=>{
   if(!d||e.pointerId!==d.id)return;
   const dx=e.clientX-d.x;if(!d.moved&&Math.abs(dx)<2)return;d.moved=true;
   setPref(side,side==='l'?d.w+dx:d.w-dx);
  });
  const end=e=>{
   if(!d||e.pointerId!==d.id)return;
   const moved=d.moved;d=null;h.classList.remove('drag');document.documentElement.classList.remove('splitting');
   if(moved)save();
  };
  h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
  h.addEventListener('dblclick',()=>resetPref(side));
  h.addEventListener('keydown',e=>{
   const cw=width(h),st=e.shiftKey?48:16,grow=side==='l'?1:-1;let k=null;
   if(e.key==='ArrowLeft')k=cw-grow*st;else if(e.key==='ArrowRight')k=cw+grow*st;
   else if(e.key==='Home')k=LMIN;else if(e.key==='End')k=maxPx();
   else if(e.key==='Enter'){e.preventDefault();resetPref(side);return}
   if(k==null)return;
   e.preventDefault();e.stopPropagation();setPref(side,k);save();
  });
 }
 for(const [sel,pl,pr] of MODS){
  const g=document.querySelector(sel);if(!g)continue;
  for(const [s,pid] of [['l',pl],['r',pr]]){
   const h=document.createElement('div');
   h.className='gsplit';h.dataset.side=s;h._side=s;h._pn=pid;
   h.setAttribute('role','separator');h.setAttribute('aria-orientation','vertical');
   h.setAttribute('aria-controls',pid);h.setAttribute('aria-valuemin',String(LMIN));
   h.setAttribute('aria-label',s==='l'?'Đổi độ rộng khung bên trái':'Đổi độ rộng khung bên phải');
   h.title='Kéo để đổi độ rộng · nhấp đúp để về mặc định';
   h.tabIndex=0;h.innerHTML=GRIP;
   g.appendChild(h);hs.push(h);bind(h);
  }
 }
 apply(false);
 addEventListener('resize',()=>apply(false));
})();
// ===== Thư viện công cụ (đợt 13): kho mọi công cụ bổ sung. Khay "Bổ sung" chứa những công cụ đã ghim; chỉ chúng hiện trên thanh công cụ.
// Mặc định ghim đúng bộ 17 công cụ của bản trước, nên người dùng cũ không mất gì. Công cụ mới chỉ nằm trong thư viện cho đến khi bạn ghim.
(function(){
 const KEY='gs_pinned',G0='Công cụ bổ sung';
 const DEFAULT=['XAlt','XMed','XBis','XPBis','XIncircle','XExcircle','XNine','XEuler','XMedTri','XOrthTri','XPara','XSquare','XEquil','XIsoRight','XDiamCirc','XTanAt','XRadAx'];
 const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
 const INP={P:'điểm',C:'đường tròn',L:'đường thẳng',H:'hình',F:'hình',W:'họ đường'};
 const inputs=code=>{const c={};for(const ch of String(code))c[ch]=(c[ch]||0)+1;return Object.keys(c).filter(k=>INP[k]).map(k=>c[k]+' '+INP[k]).join(' + ')||'—'};
 const ICO={
  grip:'<svg class="lgs" viewBox="0 0 12 18" aria-hidden="true" focusable="false"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="9" r="1.5"/><circle cx="9" cy="9" r="1.5"/><circle cx="3" cy="15" r="1.5"/><circle cx="9" cy="15" r="1.5"/></svg>',
  up:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 14l6-6 6 6"/></svg>',
  down:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 10l6 6 6-6"/></svg>',
  x:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
 let pinned=null;
 try{const a=JSON.parse(localStorage.getItem(KEY)||'null');if(Array.isArray(a))pinned=[...new Set(a.filter(k=>EXTRA[k]))]}catch(e){}
 if(!pinned)pinned=DEFAULT.filter(k=>EXTRA[k]);
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(pinned))}catch(e){}};
 const grp=()=>document.querySelector('#tools .tgw[data-g="'+G0+'"]');
 const pop=()=>{const g=grp();return g&&g.querySelector('.tpop')};

 // ---- popover của nhóm "Bổ sung" trên thanh công cụ: dựng lại từ khay ----
 function renderPop(){
  const p=pop();if(!p)return;
  p.innerHTML='<div class="tph">'+G0+'</div>'+(pinned.length
   ?'<div class="tgrid">'+pinned.map(k=>'<button class="tool" data-t="'+k+'" title="'+esc(EXTRA[k].cat+': '+EXTRA[k].h)+'"><span class="tn">'+esc(EXTRA[k].l)+'</span></button>').join('')+'</div>'
   :'<p class="tpe">Chưa có công cụ nào trong khay. Mở thư viện để kéo công cụ vào đây.</p>')
   +'<div class="tpf"><button type="button" class="sm" data-lib>Thư viện công cụ…</button></div>';
  if(typeof shellSync==='function')shellSync();
 }

 // ---- cửa sổ thư viện ----
 const lib=document.createElement('dialog');
 lib.id='lib';lib.setAttribute('aria-labelledby','libt');
 lib.innerHTML='<div class="libh"><h2 id="libt">Thư viện công cụ</h2><span class="libc" id="libcount" aria-live="polite"></span><button type="button" class="ghost" id="libx">Đóng</button></div>'
  +'<div class="libb"><section class="libl" aria-label="Kho công cụ bổ sung"><div class="libq"><input type="search" id="libq" placeholder="Tìm công cụ, ví dụ: tiếp tuyến, Simson, trực tâm" aria-label="Tìm công cụ trong thư viện" autocomplete="off"></div><div id="libgrid"></div></section>'
  +'<section class="libr" aria-label="Khay Bổ sung"><h3>Khay Bổ sung</h3><p class="libhint">Công cụ trong khay hiện ở nhóm <b>Bổ sung</b> trên thanh công cụ. Kéo từ thư viện vào đây để ghim; kéo ra khỏi khay hoặc bấm Gỡ để bỏ; kéo lên xuống để đổi thứ tự.</p><ol id="libtray" class="libtray" aria-label="Công cụ đã ghim"></ol></section></div>';
 document.body.appendChild(lib);
 const qEl=lib.querySelector('#libq'),grid=lib.querySelector('#libgrid'),tray=lib.querySelector('#libtray'),libl=lib.querySelector('.libl'),count=lib.querySelector('#libcount');

 const card=(k,on)=>{const e=EXTRA[k];return '<li class="lcard'+(on?' on':'')+'" data-id="'+k+'">'+ICO.grip+'<span class="ltx"><b>'+esc(e.l)+'</b><small>'+esc(e.h)+'</small><em>'+esc(inputs(e.n))+'</em></span><button type="button" class="lpin" aria-pressed="'+on+'">'+(on?'Đã ghim':'Ghim')+'</button></li>'};
 const row=(k,i,n)=>{const e=EXTRA[k];return '<li class="trow" tabindex="0" data-id="'+k+'">'+ICO.grip+'<span class="ltx"><b>'+esc(e.l)+'</b><small>'+esc(e.cat)+'</small></span><span class="tacts"><button type="button" class="tup" aria-label="Chuyển lên: '+esc(e.l)+'"'+(i===0?' disabled':'')+'>'+ICO.up+'</button><button type="button" class="tdn" aria-label="Chuyển xuống: '+esc(e.l)+'"'+(i===n-1?' disabled':'')+'>'+ICO.down+'</button><button type="button" class="trm" aria-label="Gỡ khỏi Bổ sung: '+esc(e.l)+'">'+ICO.x+'</button></span></li>'};

 function renderLib(){
  const raw=qEl.value.trim(),q=norm(raw),set=new Set(pinned);let total=0,html='';
  for(const [cat,ids] of EXTRA_SECTIONS){
   total+=ids.length;
   const list=ids.filter(k=>!q||norm(EXTRA[k].l+' '+EXTRA[k].h+' '+cat+' '+k).includes(q));
   if(!list.length)continue;
   html+='<h4 class="lsec">'+esc(cat)+' <span>'+list.length+'</span></h4><ul class="lgrid">'+list.map(k=>card(k,set.has(k))).join('')+'</ul>';
  }
  grid.innerHTML=html||'<p class="lnone">Không có công cụ nào khớp với “'+esc(raw)+'”.</p>';
  tray.innerHTML=pinned.map((k,i)=>row(k,i,pinned.length)).join('')||'<li class="tempty">Khay trống. Kéo một công cụ từ thư viện vào đây, hoặc bấm Ghim.</li>';
  count.textContent=pinned.length+' đã ghim · '+total+' công cụ';
  renderPop();
 }
 function pin(k){if(pinned.includes(k))return;pinned.push(k);save();renderLib()}
 function unpin(k){const i=pinned.indexOf(k);if(i<0)return;pinned.splice(i,1);save();renderLib()}
 function move(k,d){const i=pinned.indexOf(k),j=i+d;if(i<0||j<0||j>=pinned.length)return;[pinned[i],pinned[j]]=[pinned[j],pinned[i]];save();renderLib();
  const b=tray.querySelector('.trow[data-id="'+k+'"] '+(d>0?'.tdn':'.tup'));if(b&&!b.disabled)b.focus();else{const t=tray.querySelector('.trow[data-id="'+k+'"] .trm');if(t)t.focus()}}
 function useNow(k){lib.close();setTool(k)}
 let suppressClick=false;

 // ---- kéo thả bằng con trỏ (chuột, bút, cảm ứng): từ thư viện vào khay = ghim; trong khay = đổi chỗ; từ khay ra thư viện = gỡ ----
 let drag=null,slot=null;
 lib.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const r=e.target.closest('.lcard,.trow');if(!r||e.target.closest('button,input'))return;
  if(e.pointerType==='touch'&&!e.target.closest('.lgrip'))return; // cảm ứng: chỉ kéo bằng tay nắm, còn lại để cuộn
  drag={r,from:r.classList.contains('trow')?'tray':'lib',k:r.dataset.id,x:e.clientX,y:e.clientY,pid:e.pointerId,on:false,rect:r.getBoundingClientRect(),at:null};
 });
 lib.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pid)return;
  if(!drag.on){if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;start()}
  drag.x=e.clientX;drag.y=e.clientY;moveDrag(e);
 });
 const endD=e=>{if(!drag||e.pointerId!==drag.pid)return;const d=drag;drag=null;if(!d.on)return;
  suppressClick=true;setTimeout(()=>{suppressClick=false},0);
  if(d.at!=null){
   const i=pinned.indexOf(d.k);
   if(d.from==='tray'&&i>=0){pinned.splice(i,1);pinned.splice(Math.min(d.at,pinned.length),0,d.k)}
   else if(d.from==='lib'&&i<0){pinned.splice(Math.min(d.at,pinned.length),0,d.k)}
   save();
  }else if(d.from==='tray'){const el=document.elementFromPoint(e.clientX,e.clientY);if(el&&el.closest&&el.closest('#libl,#libgrid,.libl'))unpin(d.k)}
  cleanup(d);renderLib();
 };
 lib.addEventListener('pointerup',endD);
 lib.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.pid){const d=drag;drag=null;if(d.on)cleanup(d);renderLib()}});
 function start(){
  const R=lib.getBoundingClientRect();
  drag.on=true;lib.classList.add('dragging');
  try{lib.setPointerCapture(drag.pid)}catch(_){}
  const g=drag.r.cloneNode(true);g.classList.add('lghost');g.removeAttribute('data-id');g.style.width=drag.rect.width+'px';
  drag.gx=drag.x-drag.rect.left;drag.gy=drag.y-drag.rect.top;drag.ghost=g;lib.appendChild(g);
  drag.r.classList.add(drag.from==='tray'?'gone':'src');
  drag.R=R;
  drag.timer=setInterval(autoScroll,30);
 }
 // đang kéo mà con trỏ nằm gần mép trên/dưới của cột (khay hoặc thư viện) thì cuộn cột đó, và tính lại khe chèn
 function autoScroll(){
  if(!drag||!drag.on)return;const zone=48;let moved=false;
  for(const el of [libl,tray.parentNode]){
   const r=el.getBoundingClientRect();if(drag.x<r.left||drag.x>r.right)continue;
   if(drag.y<r.top+zone&&el.scrollTop>0){el.scrollTop-=Math.max(6,Math.ceil((r.top+zone-drag.y)/3));moved=true}
   else if(drag.y>r.bottom-zone&&el.scrollTop<el.scrollHeight-el.clientHeight){el.scrollTop+=Math.max(6,Math.ceil((drag.y-(r.bottom-zone))/3));moved=true}
  }
  if(moved)moveDrag({clientX:drag.x,clientY:drag.y});
 }
 function moveDrag(e){
  const R=lib.getBoundingClientRect();
  drag.ghost.style.left=(e.clientX-R.left-drag.gx)+'px';drag.ghost.style.top=(e.clientY-R.top-drag.gy)+'px';
  const el=document.elementFromPoint(e.clientX,e.clientY)||null;
  const inTray=!!(el&&el.closest&&el.closest('.libr')); /* cả cột khay là vùng thả: trên đầu hay dưới cuối vẫn đúng vị trí */
  tray.classList.toggle('over',inTray);
  libl.classList.toggle('over',!inTray&&drag.from==='tray');
  if(inTray){
   const rows=[...tray.querySelectorAll('.trow:not(.gone)')];let at=rows.length;
   for(let i=0;i<rows.length;i++){const b=rows[i].getBoundingClientRect();if(e.clientY<b.top+b.height/2){at=i;break}}
   drag.at=at;
   if(!slot){slot=document.createElement('li');slot.className='tslot';slot.setAttribute('aria-hidden','true')}
   const before=rows[at]||null;
   if(slot.parentNode!==tray||slot.nextSibling!==before)tray.insertBefore(slot,before);
  }else{drag.at=null;if(slot&&slot.parentNode)slot.remove()}
 }
 function cleanup(d){
  if(d.timer)clearInterval(d.timer);
  try{lib.releasePointerCapture(d.pid)}catch(_){}
  if(d.ghost)d.ghost.remove();
  d.r.classList.remove('src','gone');
  if(slot){slot.remove();slot=null}
  lib.classList.remove('dragging');tray.classList.remove('over');libl.classList.remove('over');
 }

 // ---- bấm và bàn phím ----
 lib.addEventListener('click',e=>{
  if(suppressClick)return;
  const pb=e.target.closest('.lpin');
  if(pb){const k=pb.closest('.lcard').dataset.id;if(pinned.includes(k))unpin(k);else pin(k);const again=grid.querySelector('.lcard[data-id="'+k+'"] .lpin');if(again)again.focus();return}
  const up=e.target.closest('.tup'),dn=e.target.closest('.tdn'),rm=e.target.closest('.trm');
  if(up||dn){move(up?up.closest('.trow').dataset.id:dn.closest('.trow').dataset.id,up?-1:1);return}
  if(rm){const k=rm.closest('.trow').dataset.id;unpin(k);const b=grid.querySelector('.lcard[data-id="'+k+'"] .lpin');if(b)b.focus();else qEl.focus();return}
  const t=e.target.closest('.trow .ltx,.lcard .ltx,.lcard .lic,.trow .lic');
  if(t){const k=(t.closest('.trow')||t.closest('.lcard')).dataset.id;useNow(k)}
 });
 lib.addEventListener('keydown',e=>{
  e.stopPropagation(); // phím trong thư viện không kích hoạt phím tắt của trang vẽ (Delete, mũi tên…)
  const r=e.target.closest&&e.target.closest('.trow');if(!r)return;
  const k=r.dataset.id;
  if(e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();move(k,e.key==='ArrowDown'?1:-1)}
  else if(e.key==='Delete'&&e.target.classList.contains('trow')){e.preventDefault();unpin(k);qEl.focus()}
 });
 qEl.addEventListener('input',renderLib);
 lib.querySelector('#libx').addEventListener('click',()=>lib.close());
 lib.addEventListener('close',()=>{const g=grp();if(g){const b=g.querySelector('.tg');if(b)try{b.focus({preventScroll:true})}catch(_){}}});

 function openLib(){qEl.value='';renderLib();if(!lib.open)lib.showModal();qEl.focus()}
 // nút "Thư viện công cụ…" trong popover (gắn một lần lên .tpop, còn nội dung thay thế được)
 const p0=pop();
 if(p0)p0.addEventListener('click',e=>{const b=e.target.closest('[data-lib]');if(!b)return;e.preventDefault();if(typeof closeTools==='function')closeTools();openLib()});
 renderPop();
 window.GSLib={pinned:()=>pinned.slice(),open:openLib,render:renderLib,pin,unpin};
})();
})();
