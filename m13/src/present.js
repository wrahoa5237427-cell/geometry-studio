/* =============================================================================
   TRÌNH CHIẾU: xem lại quy trình dựng hình, hiệu ứng kiểu Manim (Hình phẳng)
   Cờ trên đối tượng (o.s): qw cùng lúc · qo thứ tự · qe kiểu nhóm · qc thuyết minh · qk bỏ qua đường phụ · qm chuyển động
   (bản v8 viết pw/po/pe/pc/pk/pm; load() của app.js tự đổi khi mở tệp cũ)
   -----------------------------------------------------------------------------
   Nạp SAU app.js và features.js. Không sửa dữ liệu hình: chỉ đọc objs/G/draw()/refs(),
   tạm đổi o.s.sh (ẩn/hiện) và G.view khi trình chiếu rồi trả lại đúng như cũ.

   Ý tưởng
   1. Thứ tự dựng = thứ tự đối tượng trong objs (đã là thứ tự người dùng tạo), có thể chỉnh
      bằng s.qo (thứ tự), s.qw (cùng lúc với bước trước), s.qc (lời thuyết minh riêng).
   2. Đối tượng bị ẩn nhưng có đối tượng khác dựa vào ("đường phụ") được hiện tạm rồi mờ đi
      sau lần dùng cuối: đúng như quy trình dựng thật.
   3. Với mỗi bước: dựng ảnh SVG trước/sau bằng chính draw() của ứng dụng, so sánh để biết
      phần tử nào mới, rồi phát hiệu ứng theo thời gian t (tất định, tua được).
   4. Các điểm tựa thao tác (đầu vào của bước) nhấp nháy trước khi nét mới được vẽ.

   Phần duy nhất chạm vào ứng dụng nằm ở khối ADAPTER bên dưới. Nếu đổi tên hàm trong
   app.js, chỉ cần sửa khối này.
   ============================================================================= */
(()=>{
'use strict';
if(window.GSPresent)return;

const NS='http://www.w3.org/2000/svg';
const $=s=>document.querySelector(s);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,u)=>a+(b-a)*u;
const prog=(t,a,b)=>clamp((t-a)/Math.max(1e-6,b-a),0,1);
const EZ={
  io:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,
  out:u=>1-Math.pow(1-u,3),
  back:u=>{const c1=1.9,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)},
  sm:u=>u*u*(3-2*u)
};
const f2=x=>Math.round(x*100)/100;

/* ================================ ADAPTER ================================= */
const AD={
  objs:()=>objs,
  byId:id=>byId(id),
  refs:o=>refs(o),
  view:()=>G.view,
  cv:()=>cv,
  isP:o=>isP(o),isL:o=>isL(o),isC:o=>isC(o),
  visible:o=>!!(o.v&&condOk(o)),
  role:o=>{try{return roleOf(o)}catch(_){return(o.s&&o.s.role)||'de'}},
  draw:()=>{try{R=null}catch(_){}return draw()},
  box:()=>box(),
  clip:(p,d,lo,hi,b)=>clip(p,d,lo,hi,b),
  S:p=>[G.view.ox+p[0]*G.view.s,G.view.oy-p[1]*G.view.s],
  quiet(){try{mw=null;sel=null;pend=[];hov=[];tool='sel';if(typeof MS!=='undefined'&&MS.s)MS.s=new Set()}catch(_){}},
  snapshotUI(){try{return{sel,tool,pend:[...pend],hov:[...hov],mw,ms:(typeof MS!=='undefined'&&MS.s)?[...MS.s]:null}}catch(_){return{}}},
  restoreUI(u){try{sel=u.sel;tool=u.tool;pend=u.pend;hov=u.hov;mw=u.mw;if(u.ms&&MS.s)MS.s=new Set(u.ms)}catch(_){}},
  rerender(){try{R=null}catch(_){}render()},
  fullOn(){const b=$('#fullBtn');if(b&&!document.documentElement.classList.contains('full'))b.click()},
  fullOff(){const b=$('#fsExit');if(b&&document.documentElement.classList.contains('full'))b.click()},
  isFull:()=>document.documentElement.classList.contains('full'),
  plane:()=>typeof GS_CUR==='undefined'||GS_CUR==='plane',
  snapshot:()=>snap(),
  loadJSON(j){load(j);try{hist=[j];hi=0}catch(_){}},
  recompute(){recompute()}
};

/* ============================ TÊN GỌI & LỜI THUYẾT MINH ============================ */
const PV_IC={up:'<path d="M12 19V5M6 11l6-6 6 6"/>',dn:'<path d="M12 5v14M6 13l6 6 6-6"/>',with:'<path d="M4 7h9M4 17h9M13 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5M18 12h3"/>',cap:'<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20z"/><path d="M14.5 6l3 3"/>',split:'<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 17M8 15.5L20 7"/>',skip:'<circle cx="12" cy="12" r="8"/><path d="M6.5 6.5l11 11"/>',ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>'};
const PI=n=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+PV_IC[n]+'</svg>';
const nm=o=>o?((o.s&&o.s.lt)?String(o.s.lt):o.n):'?';
const pn=id=>nm(AD.byId(id));
const join=a=>a.join('');
const vnum=x=>{if(typeof x==='number'&&isFinite(x))return String(Math.round(x*100)/100).replace('.',',');return typeof x==='string'?x:''};
const angTxt=x=>{const v=vnum(x);return v&&typeof x==='number'?v+'°':v};
const ROLE_NAME={de:'Đề bài',them:'Dựng thêm',kq:'Kết quả',nhan:'Nhấn mạnh'};
Object.assign(ROLE_NAME,{mo:'Chuyển động'});
function objText(id){            // cách gọi một đối tượng khi nó là đầu vào của bước khác
  const o=AD.byId(id);if(!o)return'?';
  if(AD.isP(o))return nm(o);
  const pts=AD.refs(o).filter(i=>{const q=AD.byId(i);return q&&AD.isP(q)});
  if(o.t==='Seg'&&pts.length===2)return'đoạn '+join(pts.map(pn));
  if((o.t==='Line'||o.t==='Ray')&&pts.length===2)return(o.t==='Ray'?'tia ':'đường thẳng ')+join(pts.map(pn));
  if(o.t==='Vec'&&pts.length===2)return'vectơ '+join(pts.map(pn));
  if(o.t==='Circ3'&&pts.length===3)return'đường tròn ('+join(pts.map(pn))+')';
  if((o.t==='Circ'||o.t==='CircR')&&pts.length>=1)return'đường tròn tâm '+pn(pts[0]);
  if(o.t==='CircC'&&pts.length>=3)return'đường tròn tâm '+pn(pts[2]);
  if(AD.isC(o))return'đường tròn '+o.n;
  if(o.t==='Semi'&&pts.length===2)return'nửa đường tròn đường kính '+join(pts.map(pn));
  if(o.t==='Arc3'||o.t==='ArcC')return'cung tròn '+o.n;
  if(o.t==='Sect3'||o.t==='SectC')return'hình quạt tròn '+o.n;
  if(o.t==='Ell')return'elip '+o.n;
  if(o.t==='Hyp')return'hypebol '+o.n;
  if(o.t==='Parab')return'parabol '+o.n;
  if(o.t==='Con5')return'đường conic '+o.n;
  if(o.t==='Locus')return'quỹ tích '+o.n;
  if(o.t==='Polar')return'đường đối cực '+o.n;
  if(o.t==='Perp'||o.t==='Par'){const pt=(o.a||[]).map(AD.byId).find(x=>x&&AD.isP(x));if(pt)return(o.t==='Perp'?'đường vuông góc':'đường song song')+' qua '+nm(pt)}
  if(o.t==='PBis'){const q=(o.a||[]).filter(i=>{const z=AD.byId(i);return z&&AD.isP(z)});return'đường trung trực'+(q.length>=2?' của '+join(q.slice(0,2).map(pn)):'')}
  if(o.t==='ABis')return'đường phân giác';
  if(AD.isL(o))return'đường thẳng '+o.n;
  if(o.t==='Poly')return'đa giác '+join(pts.map(pn));
  if(o.t==='PLine')return'đường gấp khúc '+join(pts.map(pn));
  return o.n;
}
function describe(step){
  const o=AD.byId(step.ids[0]);
  if(o.s&&o.s.qc)return String(o.s.qc);
  const a=o.a||[],first=pn(step.ids[0]);
  let d;
  switch(o.t){
    case'P':d='Điểm '+first;break;
    case'On':d='Điểm '+first+' nằm trên '+objText(a[0]);break;
    case'Mid':d=first+' là trung điểm của '+join(a.slice(0,2).map(pn));break;
    case'Ctr':d=first+' là tâm của '+objText(a[0]);break;
    case'Inter':d=step.ids.map(pn).join(' và ')+(step.ids.length>1?' là các giao điểm':' là giao điểm')+' của '+objText(a[0])+' và '+objText(a[1]);break;
    case'Foot':d=first+' là hình chiếu vuông góc của '+objText(a[0])+' trên '+objText(a[1]);break;
    case'ClosestPoint':d=first+' là hình chiếu của '+objText(a[0])+' trên '+objText(a[1]);break;
    case'Seg':d='Đoạn thẳng '+join(a.slice(0,2).map(pn));break;
    case'Line':d='Đường thẳng '+join(a.slice(0,2).map(pn));break;
    case'Ray':d='Tia '+join(a.slice(0,2).map(pn));break;
    case'Perp':{const q=a.map(AD.byId),pt=q.find(x=>x&&AD.isP(x)),ln=q.find(x=>x&&!AD.isP(x));d='Đường thẳng qua '+nm(pt)+' vuông góc với '+(ln?objText(ln.id):'?');break}
    case'Par':{const q=a.map(AD.byId),pt=q.find(x=>x&&AD.isP(x)),ln=q.find(x=>x&&!AD.isP(x));d='Đường thẳng qua '+nm(pt)+' song song với '+(ln?objText(ln.id):'?');break}
    case'PBis':d='Đường trung trực của '+(a.length>=2&&AD.isP(AD.byId(a[0]))?join(a.slice(0,2).map(pn)):objText(a[0]));break;
    case'ABis':d='Đường phân giác của góc '+join(a.slice(0,3).map(pn));break;
    case'Circ':d='Đường tròn tâm '+pn(a[0])+', đi qua '+pn(a[1]);break;
    case'Circ3':d='Đường tròn đi qua '+a.slice(0,3).map(pn).join(', ');break;
    case'Poly':d='Đa giác '+join(a.map(pn));break;
    case'Ang':d='Góc '+join(a.slice(0,3).map(pn));break;
    case'Txt':d='Ghi chữ “'+String(a[2]||'').slice(0,24)+'”';break;
    case'Len':d='Độ dài '+join(a.slice(0,2).map(pn));break;
    case'RefL':d=first+' là điểm đối xứng của '+pn(a[0])+' qua '+objText(a[1]);break;
    case'RefP':d=first+' là điểm đối xứng của '+pn(a[0])+' qua điểm '+pn(a[1]);break;
    case'RefC':d=first+' là điểm nghịch đảo của '+pn(a[0])+' qua '+objText(a[1]);break;
    case'Rot':d=first+' là ảnh của '+pn(a[0])+' qua phép quay tâm '+pn(a[1])+(angTxt(a[2])?', góc quay '+angTxt(a[2]):'');break;
    case'Dil':d=first+' là ảnh của '+pn(a[0])+' qua phép vị tự tâm '+pn(a[1])+(vnum(a[2])?', tỉ số '+vnum(a[2]):'');break;
    case'Tr':d=first+' là ảnh của '+pn(a[0])+' qua phép tịnh tiến theo vectơ '+join(a.slice(1,3).map(pn));break;
    case'TP':d=first+' là tiếp điểm của tiếp tuyến kẻ từ '+pn(a[0])+' đến '+objText(a[1]);break;
    case'RV':d=first+' là đỉnh của đa giác đều '+(vnum(a[3])?vnum(a[3])+' cạnh ':'')+'dựng trên đoạn '+join(a.slice(0,2).map(pn));break;
    case'SL':d=first+' cách '+pn(a[0])+' một khoảng '+vnum(a[1]);break;
    case'Vec':d='Vectơ '+join(a.slice(0,2).map(pn));break;
    case'Polar':d='Đường đối cực của điểm '+pn(a[0])+' đối với '+objText(a[1]);break;
    case'PLine':d='Đường gấp khúc '+join(AD.refs(o).map(pn));break;
    case'CircR':d='Đường tròn tâm '+pn(a[0])+', bán kính '+vnum(a[1]);break;
    case'CircC':d='Đường tròn tâm '+pn(a[2])+', bán kính bằng độ dài đoạn '+join(a.slice(0,2).map(pn));break;
    case'Semi':d='Nửa đường tròn đường kính '+join(a.slice(0,2).map(pn));break;
    case'Arc3':d='Cung tròn đi qua ba điểm '+a.slice(0,3).map(pn).join(', ');break;
    case'ArcC':d='Cung tròn tâm '+pn(a[0])+', từ '+pn(a[1])+' đến '+pn(a[2]);break;
    case'Sect3':d='Hình quạt tròn có cung đi qua ba điểm '+a.slice(0,3).map(pn).join(', ');break;
    case'SectC':d='Hình quạt tròn tâm '+pn(a[0])+', giới hạn bởi các bán kính '+pn(a[0])+pn(a[1])+' và '+pn(a[0])+pn(a[2]);break;
    case'Ell':d='Elip có hai tiêu điểm '+pn(a[0])+', '+pn(a[1])+' và đi qua '+pn(a[2]);break;
    case'Hyp':d='Hypebol có hai tiêu điểm '+pn(a[0])+', '+pn(a[1])+' và đi qua '+pn(a[2]);break;
    case'Parab':d='Parabol có tiêu điểm '+pn(a[0])+' và đường chuẩn '+objText(a[1]);break;
    case'Con5':d='Đường conic đi qua năm điểm '+a.slice(0,5).map(pn).join(', ');break;
    case'Locus':{const dr=AD.byId(a[1]),on=dr&&dr.t==='On'?objText(dr.a[0]):'';d='Quỹ tích của điểm '+pn(a[0])+' khi điểm '+pn(a[1])+(on?' chạy trên '+on:' thay đổi');break}
    case'Area':d='Diện tích của '+objText(a[0]);break;
    case'Slope':d='Hệ số góc của '+objText(a[0]);break;
    default:d='Dựng '+o.n;
  }
  return step.ghost?d+' (đường phụ, sẽ ẩn sau khi dùng)':d;
}

/* =============================== XÂY DỰNG CÁC BƯỚC =============================== */
const DUR={P:.5,On:.55,Mid:.7,Ctr:.65,Inter:.7,Foot:.8,ClosestPoint:.8,Seg:.7,Line:1.0,Ray:.85,Perp:1.05,Par:1.05,PBis:1.05,ABis:1.05,Tang:1.0,
           Circ:1.15,Circ3:1.25,CircR:1.1,Poly:1.15,Ang:.8,AngS:.8,Len:.55,Area:.55,Txt:.6};
Object.assign(DUR,{RefL:.95,RefP:.95,RefC:.95,Rot:1.05,Dil:1.0,Tr:1.0,TP:.95,RV:.7,SL:.7,Vec:.85,Polar:1.05,PLine:1.1,CircC:1.2,Semi:1.1,Arc3:1.15,ArcC:1.1,Sect3:1.2,SectC:1.2,Ell:1.35,Hyp:1.4,Parab:1.4,Con5:1.5,Locus:1.6,Slope:.55});
const NOVIS=new Set(['Check','Slider','Expr']);        // đối tượng không vẽ gì lên hình: không tạo bước trình chiếu
/* ================================ CHUYỂN ĐỘNG (MORPH) ================================ */
const sm5=u=>u*u*u*(u*(6*u-15)+10);
const RATE={smooth:sm5,linear:u=>u,rush_into:u=>2*sm5(u/2),rush_from:u=>2*sm5(u/2+.5)-1,there_and_back:u=>sm5(1-Math.abs(2*u-1)),wiggle:u=>sm5(1-Math.abs(2*u-1))*Math.sin(2*Math.PI*u)};
const RATE_KEYS=Object.keys(RATE);
const RATE_NAME={smooth:'Mượt',linear:'Đều',rush_into:'Nhanh dần',rush_from:'Chậm dần',there_and_back:'Đi rồi về',wiggle:'Lắc'};
const MOT_DUR=[1,2,3,4,6];
function motionIds(m){return Object.keys((m&&m.t)||{}).map(Number).filter(i=>{const p=AD.byId(i);return p&&p.t==='P'&&Array.isArray(m.t[i])&&isFinite(m.t[i][0])&&isFinite(m.t[i][1])})}
function motionTitle(s){const ids=motionIds(s.motion);return(ids.length>1?'Dịch chuyển các điểm ':'Dịch chuyển điểm ')+ids.map(pn).join(', ')+' ('+vnum(+s.motion.d||2)+' s)'}
const unionBB=(a,b)=>!a?b:!b?a:{x0:Math.min(a.x0,b.x0),x1:Math.max(a.x1,b.x1),y0:Math.min(a.y0,b.y0),y1:Math.max(a.y1,b.y1)};
function applyPos(p){                    // đặt các điểm tự do về vị trí của một thời điểm trong chuyển động
  const S=ST;if(!S||!S.posAll||!S.posAll.size||!p)return;
  if(S.posApplied===p.id)return;
  for(const id of S.posAll){const o=AD.byId(id),xy=p.map.get(id)||S.P0.get(id);if(o&&xy)o.a=xy.slice()}
  AD.recompute();S.posApplied=p.id;
}
function motionBBox(s,setK,steps){        // hộp bao hợp của hình trong suốt chuyển động
  const ids=motionIds(s.motion),rate=RATE[s.motion.e]||RATE.smooth;let u=null;
  for(const f of[0,.2,.4,.6,.8,1]){
    const w=rate(f);
    for(const id of ids){const a=s.pos0.map.get(id)||ST.P0.get(id),b=s.motion.t[id];AD.byId(id).a=[a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w]}
    AD.recompute();u=unionBB(u,bboxOf(setK,true,steps));
  }
  ST.posApplied=-9;return u;
}
function motionOverlay(s,i){              // vết quỹ đạo và vị trí xuất phát của các điểm đang chuyển động
  const V=s.view,m=s.motion,out=[],X=p=>f2(V.ox+p[0]*V.s),Y=p=>f2(V.oy-p[1]*V.s);
  for(const id in s.paths){
    const P=s.paths[id],a=P[0],free=ST.posAll.has(+id);
    if(free)out.push('<circle cx="'+X(a)+'" cy="'+Y(a)+'" r="7" fill="none" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="2 3" opacity=".65"/>');
    if(m.tr&&i>0){let d='M'+X(P[0])+' '+Y(P[0]);for(let j=1;j<=i&&j<P.length;j++)d+='L'+X(P[j])+' '+Y(P[j]);out.push('<path d="'+d+'" fill="none" stroke="'+(free?'var(--ac)':'var(--pen)')+'" stroke-width="'+(free?2:2.4)+'" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>')}
  }
  return out.join('');
}
/* ================================ NHÓM HÌNH ================================ */
const GMODES=['auto','seq','trace','sync'];
const GMODE_NAME={auto:'Tự động',seq:'Lần lượt',trace:'Liền nét',sync:'Cùng lúc'};
const GLAG=.55;                     // độ so le giữa các thành viên khi dựng "lần lượt" (tỉ lệ theo thời lượng một nét)
function chainOf(pairs){            // các cạnh [đỉnh,đỉnh] có tạo thành một đường khép kín hoặc hở không phân nhánh?
  const adj=new Map(),add=(a,b)=>{if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b)};
  for(const[a,b]of pairs){add(a,b);add(b,a)}
  const vs=[...adj.keys()];
  if(vs.length<3||vs.some(v=>adj.get(v).length>2))return null;
  const ends=vs.filter(v=>adj.get(v).length===1),closed=ends.length===0;
  if(closed?vs.length!==pairs.length:(ends.length!==2||vs.length!==pairs.length+1))return null;
  const start=closed?pairs[0][0]:ends[0],walk=[start];let prev=null,cur=start;
  for(let i=0;i<pairs.length;i++){
    const nx=adj.get(cur).find(x=>x!==prev);
    if(nx==null||nx===start)break;
    walk.push(nx);prev=cur;cur=nx;
  }
  return walk.length===vs.length?{v:walk,closed}:null;
}
function groupTitle(ids){           // lời thuyết minh của một nhóm
  const os=ids.map(id=>AD.byId(id)).filter(Boolean);
  if(!os.length)return'';
  if(os.length===1)return describe({ids:[os[0].id],ghost:false,type:os[0].t});
  const ps=os.filter(o=>o.t==='P'),sgs=os.filter(o=>o.t==='Seg');
  if(ps.length&&sgs.length&&ps.length+sgs.length===os.length){const a=groupTitle(ps.map(o=>o.id)),b=groupTitle(sgs.map(o=>o.id));return a+' và '+b.charAt(0).toLowerCase()+b.slice(1)}
  const t=os[0].t,same=os.every(o=>o.t===t),strip=(x,p)=>x.replace(new RegExp('^'+p+' '),'');
  if(same&&t==='Seg'){
    const pairs=os.map(o=>AD.refs(o).filter(i=>{const q=AD.byId(i);return q&&AD.isP(q)}));
    if(pairs.every(p=>p.length===2)){
      const ch=chainOf(pairs),nmv=ch?ch.v.map(pn).join(''):'';
      if(ch&&ch.closed){const k=ch.v.length;return(k===3?'Tam giác ':k===4?'Tứ giác ':'Đa giác ')+nmv}
      if(ch)return'Đường gấp khúc '+nmv;
    }
    return'Các đoạn thẳng '+os.map(o=>strip(objText(o.id),'đoạn')).join(', ');
  }
  if(same&&t==='P')return'Các điểm '+os.map(o=>nm(o)).join(', ');
  if(same&&(t==='Line'||t==='Ray')){const w=t==='Ray'?'tia':'đường thẳng';return'Các '+w+' '+os.map(o=>strip(objText(o.id),w)).join(', ')}
  return os.map(o=>describe({ids:[o.id],ghost:false,type:o.t})).join('; ');
}
function buildSteps(){
  const os=AD.objs().slice();
  const idx=new Map(os.map((o,i)=>[o.id,i]));
  const finalVis=o=>!!(o.v&&o.s.sh!==0&&condOk(o));
  const need=new Set(os.filter(finalVis).map(o=>o.id));
  for(let ch=true;ch;){ch=false;for(const o of os){if(!need.has(o.id))continue;for(const r of AD.refs(o)){const d=AD.byId(r);if(d&&d.v&&!need.has(d.id)){need.add(d.id);ch=true}}}}
  let list=os.filter(o=>need.has(o.id)&&!NOVIS.has(o.t));
  const ghostAll=list.filter(o=>!finalVis(o)),skippedN=ghostAll.filter(o=>o.s&&o.s.qk).length;
  list=list.filter(o=>finalVis(o)||!(o.s&&o.s.qk));          // đường phụ đã đặt cờ "ẩn" thì không trình chiếu
  // thứ tự do người dùng sắp (s.qo), chỉ nhận khi không phá quan hệ phụ thuộc
  if(list.some(o=>o.s&&typeof o.s.qo==='number')){
    const key=o=>(o.s&&typeof o.s.qo==='number')?o.s.qo:1000+idx.get(o.id);
    const sorted=list.slice().sort((a,b)=>key(a)-key(b));
    const pos=new Map(sorted.map((o,i)=>[o.id,i]));
    if(sorted.every(o=>AD.refs(o).every(r=>!pos.has(r)||pos.get(r)<pos.get(o.id))))list=sorted;
  }
  const steps=[];
  for(const o of list){
    const ghost=!finalVis(o),prev=steps[steps.length-1];
    if(prev&&o.s&&o.s.qw&&prev.ghost===ghost){prev.ids.push(o.id);prev.multi=true;continue}                       // cùng lúc với bước trước
    if(o.t==='Inter'&&prev&&prev.type==='Inter'&&prev.ghost===ghost&&!prev.multi){
      const q=AD.byId(prev.ids[0]);if(q.a[0]===o.a[0]&&q.a[1]===o.a[1]){prev.ids.push(o.id);continue}
    }
    steps.push({ids:[o.id],type:o.t,ghost});
  }
  for(let i=0;i<steps.length;i++){                          // chuyển động (morph) gắn sau bước của đối tượng sở hữu
    const st=steps[i];if(st.motion)continue;const ms=[];
    for(const id of st.ids){const o=AD.byId(id);if(o&&o.s&&Array.isArray(o.s.qm))o.s.qm.forEach((m,mi)=>{if(m&&motionIds(m).length)ms.push({ids:[],type:'Motion',ghost:false,motion:m,owner:id,mi})})}
    if(ms.length){steps.splice(i+1,0,...ms);i+=ms.length}
  }
  const stepOf=new Map();steps.forEach((s,k)=>s.ids.forEach(id=>stepOf.set(id,k)));
  // đường phụ: hiện từ bước tạo ra nó đến bước dùng cuối cùng, rồi mờ đi ở bước kế tiếp
  const lastUse=new Map();
  for(const o of os){if(!stepOf.has(o.id))continue;for(const r of AD.refs(o)){if(stepOf.has(r))lastUse.set(r,Math.max(lastUse.get(r)||0,stepOf.get(o.id)))}}
  steps.forEach((s,k)=>{
    if(s.motion){s.removeAt=Infinity;s.inputs=[];s.role='mo';s.note=0;s.title=motionTitle(s);return}
    const o=AD.byId(s.ids[0]);
    let ra=s.ghost?Math.max(k,...s.ids.map(i=>lastUse.get(i)||k))+1:Infinity;
    while(ra<steps.length&&steps[ra].motion)ra++;
    s.removeAt=ra;
    s.inputs=[...new Set(s.ids.flatMap(i=>AD.refs(AD.byId(i))))].filter(i=>!s.ids.includes(i)&&stepOf.has(i));
    s.role=s.ghost?'them':AD.role(o);
    s.title=describe(s);
    s.note=(o.s&&o.s.qc)?1:0;
    if(s.multi&&!(o.s&&o.s.qc))s.title=groupTitle(s.ids);
  });
  // bước kết thúc: làm mờ nốt đường phụ còn lại, nhấn mạnh phần "kết quả"
  steps.push({ids:[],type:'End',ghost:false,removeAt:Infinity,inputs:[],role:'kq',title:'Hình hoàn chỉnh',end:true});
  steps.forEach(s=>{
    if(s.motion){s.pre=0;s.draw=clamp(+s.motion.d||2,.4,12);s.hold=.35;s.cam=0;return}
    const base=DUR[s.type]||.7,k=s.ghost?.8:1;
    s.pre=s.end?0:(s.inputs.length?.4:.12);
    s.draw=s.end?.9:base*k;
    s.hold=s.end?1.0:(s.role==='kq'?.95:.2);
    if(s.multi&&!s.end){                                   // nhóm: thời lượng theo kiểu hiệu ứng
      const lead=AD.byId(s.ids[0]),m=(lead&&lead.s&&lead.s.qe)||'auto',n=s.ids.length;
      const b=Math.max(.55,...s.ids.map(id=>DUR[AD.byId(id).t]||.7));
      s.mode=GMODES.includes(m)?m:'auto';
      s.draw=s.mode==='sync'?b*k:Math.min(3.6,(b+(n-1)*.42)*k);
      s.hold=s.role==='kq'?.95:.6;
    }
    s.cam=0;
  });
  return{steps,stepOf,ghostN:ghostAll.length,skippedN,ghostIds:ghostAll.map(o=>o.id)};
}

/* ===================================== TRẠNG THÁI ===================================== */
let ST=null;      // phiên trình chiếu đang mở
const setKey='gs_pv';
const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const settings=(()=>{const d={speed:RM?1.5:1,cam:!RM,list:true,grid:null};try{return Object.assign(d,JSON.parse(localStorage.getItem(setKey)||'{}'))}catch(_){return d}})();
const saveSettings=()=>{try{localStorage.setItem(setKey,JSON.stringify(settings))}catch(_){}};

function saveDoc(){
  return{sh:AD.objs().map(o=>[o,o.s.sh]),view:Object.assign({},AD.view()),ui:AD.snapshotUI(),grid:G.grid,axes:G.axes,pos:AD.objs().filter(o=>o.t==='P'&&Array.isArray(o.a)).map(o=>[o,o.a.slice()])};
}
function restoreDoc(d){
  for(const[o,sh]of d.sh){if(sh===undefined)delete o.s.sh;else o.s.sh=sh}
  if(d.pos){let ch=false;for(const[o,a]of d.pos){if(o.a[0]!==a[0]||o.a[1]!==a[1]){o.a=a.slice();ch=true}}if(ch)AD.recompute()}
  Object.assign(AD.view(),d.view);AD.restoreUI(d.ui);G.grid=d.grid;G.axes=d.axes;
}
const setVisible=set=>{for(const o of AD.objs())o.s.sh=set.has(o.id)?1:0};

/* ------------------------------ hộp bao & camera ------------------------------ */
function bboxOf(set,solidOnly,steps){
  const xs=[],ys=[],P=p=>{if(p&&isFinite(p[0])&&isFinite(p[1])){xs.push(p[0]);ys.push(p[1])}};
  for(const o of AD.objs()){
    if(!set.has(o.id)||!o.v)continue;
    if(solidOnly&&steps&&steps.ghostSet.has(o.id))continue;
    if(AD.isP(o))P(o.v);
    else if(AD.isC(o)){P([o.v.c[0]-o.v.r,o.v.c[1]-o.v.r]);P([o.v.c[0]+o.v.r,o.v.c[1]+o.v.r])}
    else if(AD.isL(o)){if(isFinite(o.v.lo)&&isFinite(o.v.hi)){P(add(o.v.p,mul(o.v.d,o.v.lo)));P(add(o.v.p,mul(o.v.d,o.v.hi)))}}
    else if(o.t==='Txt')P([o.a[0],o.a[1]]);
  }
  if(!xs.length)return null;
  return{x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
}
function fitView(bb,area,m,sCap){
  const w=Math.max(bb.x1-bb.x0,1e-6),h=Math.max(bb.y1-bb.y0,1e-6);
  let s=Math.min((area.x1-area.x0-2*m)/w,(area.y1-area.y0-2*m)/h);
  s=clamp(s,4,sCap||400);
  const cx=(bb.x0+bb.x1)/2,cy=(bb.y0+bb.y1)/2,ax=(area.x0+area.x1)/2,ay=(area.y0+area.y1)/2;
  return{s,ox:ax-cx*s,oy:ay+cy*s};
}
const viewEq=(a,b)=>a&&b&&Math.abs(a.s-b.s)<1e-6&&Math.abs(a.ox-b.ox)<.01&&Math.abs(a.oy-b.oy)<.01;
const insideView=(V,bb,area,pad)=>{
  const l=V.ox+bb.x0*V.s,r=V.ox+bb.x1*V.s,t=V.oy-bb.y1*V.s,b=V.oy-bb.y0*V.s;
  return l>=area.x0+pad&&r<=area.x1-pad&&t>=area.y0+pad&&b<=area.y1-pad;
};

/* ------------------------------ ảnh SVG từng bước ------------------------------ */
const scratch=document.createElementNS(NS,'svg');
function parseNodes(str){scratch.innerHTML=str;return[...scratch.children]}
let LAB=null;     // độ lệch nhãn điểm (px) theo bố cục cuối cùng, để nhãn không nhảy khi hình lớn dần
function fixLabels(nodes,V){
  if(!LAB)return;
  for(const n of nodes){
    if(n.tagName!=='text')continue;
    const id=+n.getAttribute('data-l');const L=LAB.get(id);if(!L)continue;
    const o=AD.byId(id);if(!o||!o.v||!AD.isP(o))continue;
    const X=V.ox+o.v[0]*V.s,Y=V.oy-o.v[1]*V.s;
    n.setAttribute('x',f2(X+L.dx));n.setAttribute('y',f2(Y+L.dy));
    for(const k of Object.keys(L.at))n.setAttribute(k,L.at[k]);
  }
}
function renderStrs(set,V){
  setVisible(set);Object.assign(AD.view(),V);
  const nodes=parseNodes(AD.draw());fixLabels(nodes,V);
  return nodes.map(n=>n.outerHTML);
}
function diffIdx(A,B){            // chỉ số các phần tử của B không có trong A
  const bag=new Map();for(const s of A)bag.set(s,(bag.get(s)||0)+1);
  const out=[];B.forEach((s,i)=>{const c=bag.get(s)||0;if(c>0)bag.set(s,c-1);else out.push(i)});
  return out;
}

function classify(el){
  const t=el.tagName;
  if(t==='text')return el.hasAttribute('data-l')?'label':'text';
  if(t==='circle')return el.hasAttribute('fill-opacity')?'circle':'dot';
  if(t==='path'||t==='line'||t==='polyline'||t==='ellipse'||t==='rect'){
    const f=el.getAttribute('fill');
    return(f&&f!=='none'&&parseFloat(el.getAttribute('fill-opacity')||'1')>0)?'poly':'stroke';
  }
  return'fade';
}

/* ================================== CHUẨN BỊ PHIÊN ================================== */
function prepare(){
  const prevForced=ST&&ST.listForced;
  const doc=saveDoc();ST={doc,ready:false};
  AD.quiet();
  if(settings.grid!==null){G.grid=settings.grid;G.axes=settings.grid}
  const{steps,ghostN,skippedN,ghostIds}=buildSteps();
  if(steps.length<=1){restoreDoc(doc);ST=null;return null}
  steps.ghostSet=new Set(steps.filter(s=>s.ghost).flatMap(s=>s.ids));
  const r=AD.cv().getBoundingClientRect();
  const W=r.width,H=r.height;
  const listW=settings.list&&W>900?330:24;
  const narrow=innerWidth<=640,short=innerHeight<=480&&!narrow;
  const area={x0:24,y0:short?72:64,x1:W-listW,y1:H-(narrow?216:short?96:176)};
  // tập đối tượng hiện ra sau mỗi bước
  const states=[];let cur=new Set();
  steps.forEach((s,k)=>{
    cur=new Set([...cur].filter(id=>{const st=steps.find(q=>q.ids.includes(id));return !(st&&st.removeAt<=k)}));
    s.ids.forEach(id=>cur.add(id));states.push(new Set(cur));
  });
  // vị trí các điểm tự do theo thời gian (bước "chuyển động")
  const moved=new Set(steps.filter(s=>s.motion).flatMap(s=>motionIds(s.motion)));
  Object.assign(ST,{posAll:moved,P0:new Map([...moved].map(id=>[id,AD.byId(id).a.slice()])),posApplied:-9});
  {let cumPos=new Map(),posId=0;
   steps.forEach(s=>{
     s.pos0={id:posId,map:new Map(cumPos)};
     if(s.motion){for(const id of motionIds(s.motion))cumPos.set(id,s.motion.t[id].slice());posId++}
     s.pos={id:posId,map:new Map(cumPos)};
   });}
  const mbbs=new Map();
  steps.forEach((s,k)=>{if(s.motion)mbbs.set(k,motionBBox(s,states[k],steps))});
  applyPos(steps[steps.length-1].pos);
  let bbF=bboxOf(new Set([...states[states.length-1]].filter(id=>!steps.ghostSet.has(id))))||{x0:-5,x1:5,y0:-4,y1:4};
  for(const mb of mbbs.values())bbF=unionBB(bbF,mb);
  const Vf=fitView(bbF,area,40,AD.view().s*3);
  steps.final=Vf;
  // camera: chỉ đổi khi hình mới vượt khung, luôn phóng nhỏ dần về khung cuối
  let camV=null;
  steps.forEach((s,k)=>{
    const bb=s.motion?mbbs.get(k):(applyPos(s.pos),bboxOf(states[k],true,steps));
    if(!settings.cam||!bb){s.view=Vf;s.cam=0;return}
    if(!camV||!insideView(camV,bb,area,22)){
      const w=bb.x1-bb.x0,h=bb.y1-bb.y0,gx=Math.max(w,h,2)*.22;
      const grown={x0:bb.x0-gx,x1:bb.x1+gx,y0:bb.y0-gx,y1:bb.y1+gx};
      const V=fitView(grown,area,30,Vf.s*2.4);V.s=clamp(V.s,Vf.s,Vf.s*2.4);
      const V2=fitView(grown,area,30,V.s);
      const nv=Object.assign({},V2,{s:V.s});
      // giữ tâm khung hợp lý theo s đã kẹp
      const cx=(bb.x0+bb.x1)/2,cy=(bb.y0+bb.y1)/2,ax=(area.x0+area.x1)/2,ay=(area.y0+area.y1)/2;
      nv.ox=ax-cx*nv.s;nv.oy=ay+cy*nv.s;
      camV=nv;s.cam=k===0?0:.75;
    }else s.cam=0;
    s.view=camV;
  });
  const last=steps[steps.length-1];
  if(settings.cam&&!viewEq(last.view,Vf)){last.view=Vf;last.cam=.9}
  else if(!settings.cam){last.view=Vf}
  // nhãn: bố cục cuối cùng của ứng dụng
  LAB=null;
  const finalSet=new Set([...states[states.length-1]].filter(id=>!steps.ghostSet.has(id)));
  applyPos(last.pos);setVisible(finalSet);Object.assign(AD.view(),Vf);
  const fn=parseNodes(AD.draw());LAB=new Map();
  for(const n of fn){
    if(n.tagName!=='text'||!n.hasAttribute('data-l'))continue;
    const id=+n.getAttribute('data-l'),o=AD.byId(id);if(!o||!o.v)continue;
    const X=Vf.ox+o.v[0]*Vf.s,Y=Vf.oy-o.v[1]*Vf.s;
    const at={};for(const k of['text-anchor','dominant-baseline'])if(n.hasAttribute(k))at[k]=n.getAttribute(k);
    LAB.set(id,{dx:(+n.getAttribute('x'))-X,dy:(+n.getAttribute('y'))-Y,at});
  }
  // ảnh từng bước
  const snaps=[];let prevB=null,prevV=null,prevPos=-1;
  steps.forEach((s,k)=>{
    if(s.motion){                            // bước chuyển động: dựng sẵn từng khung hình (các đối tượng phụ thuộc tính lại mỗi khung)
      const m=s.motion,ids=motionIds(m),n=Math.max(2,Math.round((+m.d||2)*30)+1),rate=RATE[m.e]||RATE.smooth;
      const tz=(m.tz||[]).filter(i=>{const o=AD.byId(i);return o&&AD.isP(o)}),paths={};
      [...ids,...tz].forEach(id=>{paths[id]=[]});
      const frames=[];
      for(let i=0;i<n;i++){
        const w=rate(i/(n-1));
        for(const id of ids){const a=s.pos0.map.get(id)||ST.P0.get(id),b=m.t[id];AD.byId(id).a=[a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w]}
        AD.recompute();
        for(const id in paths){const o=AD.byId(+id);if(o&&o.v&&isFinite(o.v[0]))paths[id].push([o.v[0],o.v[1]])}
        frames.push(renderStrs(states[k],s.view));
      }
      ST.posApplied=-9;applyPos(s.pos);
      s.frames=frames;s.paths=paths;
      snaps.push({B:frames[frames.length-1],fresh:[],goneHTML:[],A:frames[0],parts:null});
      prevB=null;prevV=null;return;
    }
    applyPos(s.pos);
    const prevSet=k?states[k-1]:new Set();
    const A=(prevB&&viewEq(prevV,s.view)&&prevPos===s.pos0.id)?prevB:renderStrs(prevSet,s.view);
    const B=renderStrs(states[k],s.view);
    const fresh=diffIdx(A,B),gone=diffIdx(B,A);
    let parts=null;
    if(s.multi&&s.ids.length>1&&fresh.length){
      try{                                   // tách phần tử mới theo từng thành viên của nhóm
        const cum=new Set(states[k]);s.ids.forEach(id=>cum.delete(id));
        let prev=renderStrs(cum,s.view);const used=new Set(),fs=new Set(fresh);parts=[];
        for(const id of s.ids){
          cum.add(id);const img=renderStrs(cum,s.view),idx=[];
          for(const i of diffIdx(prev,img)){for(let q=0;q<B.length;q++){if(!used.has(q)&&fs.has(q)&&B[q]===img[i]){used.add(q);idx.push(q);break}}}
          parts.push({id,fresh:idx});prev=img;
        }
        const left=fresh.filter(q=>!used.has(q));if(left.length)parts[parts.length-1].fresh.push(...left);
      }catch(_){parts=null}
    }
    snaps.push({B,fresh,goneHTML:gone.map(i=>A[i]),A,parts});
    prevB=B;prevV=s.view;prevPos=s.pos.id;
  });
  // thời gian
  let t=0;steps.forEach(s=>{s.t0=t;s.len=s.cam+s.pre+s.draw+s.hold;t+=s.len;s.t1=t});
  ST=Object.assign(ST,{steps,states,snaps,T:t,W,H,area,Vf,t:0,playing:false,speed:settings.speed,cur:null,stopAt:null,ready:true,done:false,listForced:!!(prevForced),ghostN,skippedN,ghostIds});
  ST.posApplied=-9;applyPos({id:-1,map:new Map()});
  return ST;
}

/* ===================================== HIỆU ỨNG ===================================== */
const lenCache=new WeakMap();
function pathLen(el){let L=lenCache.get(el);if(L==null){try{L=el.getTotalLength()}catch(_){L=0}lenCache.set(el,L)}return L}
function parseLine(d){
  const m=/M\s*(-?[\d.eE+-]+)[ ,]+(-?[\d.eE+-]+)\s*L\s*(-?[\d.eE+-]+)[ ,]+(-?[\d.eE+-]+)/.exec(d||'');
  return m?[+m[1],+m[2],+m[3],+m[4]]:null;
}
const px=p=>AD.S(p);
const ANCH_TYPES=new Set(['Line','Ray','Perp','Par','PBis','ABis','Tang']);
function anchorsOf(o,V){
  const S=p=>[V.ox+p[0]*V.s,V.oy-p[1]*V.s];
  const a=o.a||[],P=id=>{const q=AD.byId(id);return q&&AD.isP(q)&&q.v?S(q.v):null};
  if(o.t==='Line'||o.t==='Ray'){const A=P(a[0]),B=P(a[1]);return A&&B?[A,B]:null}
  if(o.t==='Perp'||o.t==='Par'||o.t==='Tang'){for(const id of a){const p=P(id);if(p)return[p]}return null}
  if(o.t==='PBis'){const A=P(a[0]),B=P(a[1]);return A&&B?[[(A[0]+B[0])/2,(A[1]+B[1])/2]]:null}
  if(o.t==='ABis'){const p=P(a[1]);return p?[p]:null}
  return null;
}

// phát hiệu ứng của một bước ở thời điểm cục bộ lt (giây, gốc = đầu bước)
function applyStep(k,lt){
  const S=ST,s=S.steps[k],sn=S.snaps[k],V=s.view;
  const cv=AD.cv();
  const t0=s.cam,tPre=t0+s.pre,tDraw=tPre+s.draw;
  const cvKids=[...cv.children].filter(e=>e.id!=='pvov');
  const fresh=sn.fresh.map(i=>cvKids[i]).filter(Boolean);
  const gone=cvKids.slice(sn.B.length);
  const ov=[];                             // mã SVG của lớp phủ tạm thời
  const touched=S.touched||(S.touched=[]);
  // đặt lại kiểu của các phần tử đã chạm ở khung trước
  for(const[e,st]of touched){if(st==null)e.removeAttribute('style');else e.setAttribute('style',st)}
  touched.length=0;
  const seenT=new Set(),touch=e=>{if(seenT.has(e))return;seenT.add(e);touched.push([e,e.getAttribute('style')])};

  const u=prog(lt,tPre,tDraw);                       // tiến độ vẽ 0..1
  const inPre=lt<tPre,drawing=lt>=tPre&&lt<tDraw,held=lt>=tDraw;
  const obj0=s.ids.length?AD.byId(s.ids[0]):null;
  const grouped=!!(sn.parts&&sn.parts.length>1&&!s.end);

  // 1) đầu vào nhấp nháy
  if(!s.end&&s.inputs.length){
    const a=lt<tPre?EZ.sm(prog(lt,t0,t0+s.pre*.45))*(1-.0):Math.max(0,1-prog(lt,tPre,tPre+s.draw*.55));
    const pulse=lt<tPre?(.55+.45*Math.sin(Math.PI*prog(lt,t0,tPre)))*EZ.sm(prog(lt,t0,t0+s.pre*.4)):a*.8;
    for(const id of s.inputs){const q=AD.byId(id);if(q)ov.push(halo(q,V,pulse))}
  }
  // 2) phần tử cũ mờ đi (đường phụ hết dùng)
  for(const e of gone){touch(e);e.style.opacity=1-EZ.io(prog(lt,tPre,tPre+Math.max(.35,s.draw*.5)))}
  // 3) phần tử mới
  if(grouped){animateGroup(S,s,sn,lt,tPre,tDraw,V,cvKids,touch,ov,held)}else{
  const shapes=[],dots=[],labels=[],others=[];
  for(const e of fresh){const c=classify(e);(c==='stroke'||c==='circle'||c==='poly'?shapes:c==='dot'?dots:c==='label'?labels:others).push([e,c])}
  const D=s.draw;
  const hasShape=shapes.length>0;
  const dotT0=hasShape?.66:0,dotT1=hasShape?1:.75;
  for(const[e,c]of shapes){
    touch(e);
    if(lt<tPre){e.style.opacity=0;continue}
    const p=EZ.io(prog(lt,tPre,tPre+D*.9));
    if(p>=1&&!held&&!drawing){continue}
    if(c==='poly'){e.style.fillOpacity=String(parseFloat(e.getAttribute('fill-opacity')||'1')*EZ.sm(prog(lt,tPre+D*.5,tPre+D)))}
    const L=pathLen(e);
    if(p<1){
      const anc=(c==='stroke'&&obj0&&ANCH_TYPES.has(obj0.t))?anchorsOf(obj0,V):null;
      const pl=e.tagName==='path'?parseLine(e.getAttribute('d')):null;
      if(anc&&pl){e.style.opacity=0;ov.push(anchoredLine(e,pl,anc,p,obj0));continue}
      if(L>0){
        e.style.strokeDasharray=L+' '+L;e.style.strokeDashoffset=String(L*(1-p));
        if(c==='circle'&&obj0){
          const cx=+e.getAttribute('cx'),cy=+e.getAttribute('cy'),ang=startAngle(obj0,V,cx,cy);
          e.style.transformOrigin=cx+'px '+cy+'px';e.style.transform='rotate('+ang+'deg)';
        }
      }else e.style.opacity=p;
    }
  }
  for(const[e,c]of dots){
    touch(e);
    const i=dots.findIndex(q=>q[0]===e),st=tPre+D*dotT0+i*.1,p=prog(lt,st,st+D*(dotT1-dotT0)*.7+.25);
    if(lt<st){e.style.opacity=0;continue}
    e.style.transformBox='fill-box';e.style.transformOrigin='center';e.style.transform='scale('+EZ.back(p)+')';
    const q=prog(lt,st+.05,st+.75);
    if(q>0&&q<1){const cx=+e.getAttribute('cx'),cy=+e.getAttribute('cy');
      ov.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+f2(5+20*EZ.out(q))+'" fill="none" stroke="var(--pen)" stroke-width="'+f2(2.4*(1-q)+.4)+'" opacity="'+f2(.95*(1-q))+'"/>');
    }
  }
  const lt0=tPre+D*(dotT1-.12);
  labels.forEach(([e],i)=>{touch(e);const p=EZ.out(prog(lt,lt0+i*.08,lt0+i*.08+.34));e.style.opacity=p;e.style.transformBox='fill-box';e.style.transformOrigin='center';e.style.transform='translateY('+f2((1-p)*7)+'px)'});
  others.forEach(([e,c],i)=>{touch(e);const p=EZ.sm(prog(lt,tPre+D*.55,tPre+D));e.style.opacity=p});
  // 4) lớp phủ đặc trưng theo loại
  if(obj0&&!s.end)ov.push(extras(obj0,s,V,lt,tPre,D));
  // 5) nhấn mạnh phần "kết quả"
  if(held&&(s.role==='kq'||s.end)){
    const q=prog(lt,tDraw,tDraw+(s.end?.9:.8));
    const targets=s.end?kqElements(S,k):fresh.filter(e=>{const c=classify(e);return c==='stroke'||c==='circle'});
    if(q>0&&q<1)for(const e of targets){
      touch(e);const w=parseFloat(e.getAttribute('stroke-width')||'2'),m=Math.sin(Math.PI*q);
      e.style.strokeWidth=String(f2(w*(1+1.5*m)));e.style.filter='drop-shadow(0 0 '+f2(5*m)+'px rgb(200 40 30 / .55))';
    }
  }
  }
  return ov.join('');
}
/* kế hoạch dựng của một nhóm: kiểu hiệu ứng, cửa sổ thời gian và hướng vẽ của từng thành viên */
function planOf(sn,s,parts){
  if(sn.plan)return sn.plan;
  const n=parts.length,lead=AD.byId(s.ids[0]),want=(lead&&lead.s&&lead.s.qe)||'auto';
  const seg=parts.map(p=>{                 // đầu mút (toạ độ màn hình) của các nét thẳng
    if(!p.o||p.o.t!=='Seg'||p.strokes.length!==1)return null;
    try{const e=p.strokes[0],L=e.getTotalLength();if(!(L>0))return null;const a=e.getPointAtLength(0),b=e.getPointAtLength(L);return{a:[a.x,a.y],b:[b.x,b.y]}}catch(_){return null}
  });
  const si=parts.map((p,i)=>p.strokes.length?i:-1).filter(i=>i>=0),oth=parts.map((_,i)=>i).filter(i=>si.indexOf(i)<0);
  const chain=si.length>=2&&si.every(i=>seg[i]);
  let mode=want==='auto'?(chain?'trace':'seq'):want;
  if(mode==='trace'&&!chain)mode='seq';
  const win=parts.map(()=>[0,1]),rev=parts.map(()=>false);
  if(mode==='trace'){                      // nối các nét thành một đường liên tục; các hình không có nét hiện trước
    const m=si.length,lead=oth.length?Math.min(.4,.14*oth.length+.12):0;
    const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),shared=(pt,skip)=>si.some(j=>j!==skip&&(near(pt,seg[j].a)<1.5||near(pt,seg[j].b)<1.5));
    const f0=si[0];rev[f0]=shared(seg[f0].a,f0)&&!shared(seg[f0].b,f0);
    const used=new Set([f0]),order=[f0];let end=rev[f0]?seg[f0].a:seg[f0].b;
    while(order.length<m){
      let best=-1,bd=Infinity,br=false;
      for(const j of si){if(used.has(j))continue;const da=near(end,seg[j].a),db=near(end,seg[j].b),d=Math.min(da,db);if(d<bd-1e-9){bd=d;best=j;br=db<da}}
      used.add(best);order.push(best);rev[best]=br;end=br?seg[best].a:seg[best].b;
    }
    const w=(1-lead)/m;order.forEach((j,r)=>{win[j]=[lead+r*w,w]});
    if(oth.length){const f=lead/(1+(oth.length-1)*GLAG);oth.forEach((j,r)=>{win[j]=[r*GLAG*f,f]})}
  }else if(mode==='seq'){
    const f=1/(1+(n-1)*GLAG);parts.forEach((_,i)=>{win[i]=[i*GLAG*f,f]});
  }
  return sn.plan={mode,win,rev};
}
function animateGroup(S,s,sn,lt,tPre,tDraw,V,cvKids,touch,ov,held){
  const D=s.draw,parts=sn.parts.map(p=>{
    const cl=p.fresh.map(i=>cvKids[i]).filter(Boolean).map(e=>[e,classify(e)]),pick=f=>cl.filter(([,c])=>f(c)).map(([e])=>e);
    return{o:AD.byId(p.id),strokes:pick(c=>c==='stroke'),shapes:cl.filter(([,c])=>c==='stroke'||c==='circle'||c==='poly'),dots:pick(c=>c==='dot'),labels:pick(c=>c==='label'),others:pick(c=>c==='fade'||c==='text')};
  });
  const plan=planOf(sn,s,parts),wl=prog(lt,tPre,tPre+D*.9);
  parts.forEach((pt,i)=>{
    const[a,f]=plan.win[i],tA=tPre+D*a,DD=D*f,rv=plan.rev[i];
    const p=plan.mode==='trace'?prog(EZ.io(wl),a,a+f):EZ.io(prog(wl,a,a+f));   // liền nét: giảm tốc theo cả đường; còn lại: theo từng nét
    const hasShape=pt.shapes.length>0,dotT0=hasShape?.66:0,dotT1=hasShape?1:.75;
    for(const[e,c]of pt.shapes){
      touch(e);
      if(lt<tPre){e.style.opacity=0;continue}
      if(c==='poly')e.style.fillOpacity=String(parseFloat(e.getAttribute('fill-opacity')||'1')*EZ.sm(prog(lt,tA+DD*.5,tA+DD)));
      if(p>=1)continue;
      const L=pathLen(e),anc=(c==='stroke'&&pt.o&&ANCH_TYPES.has(pt.o.t))?anchorsOf(pt.o,V):null,pl=e.tagName==='path'?parseLine(e.getAttribute('d')):null;
      if(anc&&pl){e.style.opacity=0;ov.push(anchoredLine(e,pl,anc,p,pt.o));continue}
      if(L>0){
        e.style.strokeDasharray=L+' '+L;e.style.strokeDashoffset=String(rv?-L*(1-p):L*(1-p));
        if(c==='circle'&&pt.o){const cx=+e.getAttribute('cx'),cy=+e.getAttribute('cy');e.style.transformOrigin=cx+'px '+cy+'px';e.style.transform='rotate('+startAngle(pt.o,V,cx,cy)+'deg)'}
      }else e.style.opacity=p;
    }
    pt.dots.forEach((e,j)=>{
      touch(e);const st=tA+DD*dotT0+j*.1,pp=prog(lt,st,st+DD*(dotT1-dotT0)*.7+.25);
      if(lt<st){e.style.opacity=0;return}
      e.style.transformBox='fill-box';e.style.transformOrigin='center';e.style.transform='scale('+EZ.back(pp)+')';
      const q=prog(lt,st+.05,st+.75);
      if(q>0&&q<1){const cx=+e.getAttribute('cx'),cy=+e.getAttribute('cy');ov.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+f2(5+20*EZ.out(q))+'" fill="none" stroke="var(--pen)" stroke-width="'+f2(2.4*(1-q)+.4)+'" opacity="'+f2(.95*(1-q))+'"/>')}
    });
    const lt0=tA+DD*(dotT1-.12);
    pt.labels.forEach((e,j)=>{touch(e);const q=EZ.out(prog(lt,lt0+j*.08,lt0+j*.08+.34));e.style.opacity=q;e.style.transformBox='fill-box';e.style.transformOrigin='center';e.style.transform='translateY('+f2((1-q)*7)+'px)'});
    pt.others.forEach(e=>{touch(e);e.style.opacity=EZ.sm(prog(lt,tA+DD*.55,tA+DD))});
    if(pt.o)ov.push(extras(pt.o,s,V,lt,tA,DD));
  });
  if(held){                                  // nhấn nhẹ toàn nhóm sau khi dựng xong (đỏ + sáng nếu là "kết quả")
    const q=prog(lt,tDraw,tDraw+.55),m=Math.sin(Math.PI*q);
    if(q>0&&q<1)for(const pt of parts){
      const kq=!!pt.o&&AD.role(pt.o)==='kq';
      for(const[e,c]of pt.shapes){
        if(c==='poly')continue;touch(e);
        const w=parseFloat(e.getAttribute('stroke-width')||'2');
        e.style.strokeWidth=String(f2(w*(1+(kq?1.5:.7)*m)));
        e.style.filter='drop-shadow(0 0 '+f2((kq?5:4)*m)+'px '+(kq?'rgb(200 40 30 / .55)':'var(--ac)')+')';
      }
    }
  }
}
function kqElements(S,k){
  // phần tử đỏ (vai trò kết quả) ở ảnh cuối
  return[...AD.cv().children].filter(e=>{
    if(e.id==='pvov')return false;
    const c=(e.getAttribute('stroke')||'').toLowerCase().split(' ').join('');
    return c.includes('c8281e')||c.includes('--pen');
  });
}
function startAngle(o,V,cx,cy){
  const S=p=>[V.ox+p[0]*V.s,V.oy-p[1]*V.s],a=o.a||[];
  const id=o.t==='Circ'?a[1]:a[0],q=AD.byId(id);
  if(q&&AD.isP(q)&&q.v){const p=S(q.v);return Math.atan2(p[1]-cy,p[0]-cx)*180/Math.PI}
  return 0;
}
function halo(o,V,a){
  if(a<=0.01)return'';
  const S=p=>[V.ox+p[0]*V.s,V.oy-p[1]*V.s];
  if(AD.isP(o)&&o.v){const p=S(o.v);return'<circle cx="'+f2(p[0])+'" cy="'+f2(p[1])+'" r="'+f2(8+7*a)+'" fill="var(--ac)" opacity="'+f2(.16*a)+'"/><circle cx="'+f2(p[0])+'" cy="'+f2(p[1])+'" r="'+f2(8+7*a)+'" fill="none" stroke="var(--ac)" stroke-width="2" opacity="'+f2(.85*a)+'"/>'}
  if(AD.isL(o)&&o.v){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,AD.box());if(!c)return'';const A=S(add(o.v.p,mul(o.v.d,c[0]))),B=S(add(o.v.p,mul(o.v.d,c[1])));
    return'<path d="M'+f2(A[0])+' '+f2(A[1])+'L'+f2(B[0])+' '+f2(B[1])+'" fill="none" stroke="var(--ac)" stroke-width="8" stroke-linecap="round" opacity="'+f2(.30*a)+'"/>'}
  if(AD.isC(o)&&o.v){const c=S(o.v.c);return'<circle cx="'+f2(c[0])+'" cy="'+f2(c[1])+'" r="'+f2(o.v.r*V.s)+'" fill="none" stroke="var(--ac)" stroke-width="8" opacity="'+f2(.30*a)+'"/>'}
  if(o.t==='Poly'&&Array.isArray(o.v)&&o.v.length>1){const q=o.v.map(S);return'<path d="M'+q.map(p=>f2(p[0])+' '+f2(p[1])).join('L')+'Z" fill="none" stroke="var(--ac)" stroke-width="8" stroke-linejoin="round" opacity="'+f2(.30*a)+'"/>'}
  if(o.v&&o.v.c&&isFinite(o.v.r)&&isFinite(o.v.a0)&&isFinite(o.v.sw)){const q=[];for(let i=0;i<=48;i++){const t=o.v.a0+o.v.sw*i/48;q.push(S([o.v.c[0]+o.v.r*Math.cos(t),o.v.c[1]+o.v.r*Math.sin(t)]))}
    return'<path d="M'+q.map(p=>f2(p[0])+' '+f2(p[1])).join('L')+'" fill="none" stroke="var(--ac)" stroke-width="8" stroke-linecap="round" opacity="'+f2(.30*a)+'"/>'}
  return'';
}
function anchoredLine(e,pl,anc,p,o){
  // vẽ từ điểm tựa ra hai phía: đoạn nối hai điểm trước, rồi kéo dài tới mép khung
  const[x1,y1,x2,y2]=pl,E1=[x1,y1],E2=[x2,y2],dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy||1;
  const tOf=q=>clamp(((q[0]-x1)*dx+(q[1]-y1)*dy)/L2,0,1);
  const at=t=>[x1+dx*t,y1+dy*t];
  const attrs=['stroke','stroke-width','stroke-linecap','stroke-opacity','stroke-dasharray'].map(k=>e.hasAttribute(k)?k+'="'+e.getAttribute(k)+'"':'').join(' ');
  const mk=(A,B,q)=>{const l=Math.hypot(B[0]-A[0],B[1]-A[1]);if(l<.5||q<=0)return'';const t=Math.min(1,q);return'<path d="M'+f2(A[0])+' '+f2(A[1])+'L'+f2(A[0]+(B[0]-A[0])*t)+' '+f2(A[1]+(B[1]-A[1])*t)+'" fill="none" '+attrs+'/>'};
  if(anc.length===2){
    const ta=tOf(anc[0]),tb=tOf(anc[1]),lo=Math.min(ta,tb),hi=Math.max(ta,tb),Pa=at(lo),Pb=at(hi);
    const p1=prog(p,0,.42),p2=prog(p,.42,1);
    return mk(Pa,Pb,p1)+(o.t==='Ray'?mk(ta<=tb?Pb:Pa,ta<=tb?E2:E1,p2):mk(Pa,E1,p2)+mk(Pb,E2,p2));
  }
  const t=tOf(anc[0]),P=at(t);
  return mk(P,E1,p)+mk(P,E2,p);
}
/* các hàm vẽ phụ cho lớp phủ minh họa phép dựng */
const OVD='stroke="var(--ac)" stroke-width="1.6" stroke-dasharray="5 5" fill="none" stroke-linecap="round"';
const unit2=(A,B)=>{const l=Math.hypot(B[0]-A[0],B[1]-A[1]);return l>1e-9?[(B[0]-A[0])/l,(B[1]-A[1])/l]:[1,0]};
const ovSeg=(A,B,q,op)=>{const t=clamp(q,0,1);if(!A||!B||t<=.001||op<=.01)return'';return'<path d="M'+f2(A[0])+' '+f2(A[1])+'L'+f2(A[0]+(B[0]-A[0])*t)+' '+f2(A[1]+(B[1]-A[1])*t)+'" '+OVD+' opacity="'+f2(.8*op)+'"/>'};
const ovTick=(A,B,t,op)=>{if(op<=.01)return'';const m=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,nx=-(B[1]-A[1])/l*6,ny=(B[0]-A[0])/l*6;return'<path d="M'+f2(m[0]-nx)+' '+f2(m[1]-ny)+'L'+f2(m[0]+nx)+' '+f2(m[1]+ny)+'" stroke="var(--pen)" stroke-width="2" stroke-linecap="round" opacity="'+f2(op)+'"/>'};
const ovRight=(F,u,v,sz,op)=>{if(op<=.01||sz<3)return'';const A=[F[0]+u[0]*sz,F[1]+u[1]*sz],B=[F[0]+(u[0]+v[0])*sz,F[1]+(u[1]+v[1])*sz],C=[F[0]+v[0]*sz,F[1]+v[1]*sz];return'<path d="M'+f2(A[0])+' '+f2(A[1])+'L'+f2(B[0])+' '+f2(B[1])+'L'+f2(C[0])+' '+f2(C[1])+'" fill="none" stroke="var(--pen)" stroke-width="1.8" opacity="'+f2(op)+'"/>'};
const ovArrow=(E,T,op)=>{if(op<=.01)return'';const n=[-T[1],T[0]],L=7,W=4;return'<path d="M'+f2(E[0]-T[0]*L+n[0]*W)+' '+f2(E[1]-T[1]*L+n[1]*W)+'L'+f2(E[0])+' '+f2(E[1])+'L'+f2(E[0]-T[0]*L-n[0]*W)+' '+f2(E[1]-T[1]*L-n[1]*W)+'" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="'+f2(op)+'"/>'};
function extras(o,s,V,lt,tPre,D){
  const S=p=>[V.ox+p[0]*V.s,V.oy-p[1]*V.s],a=o.a||[],out=[];
  const P=id=>{const q=AD.byId(id);return q&&AD.isP(q)&&q.v?S(q.v):null};
  const w=prog(lt,tPre,tPre+D);
  const fadeIn=prog(lt,tPre,tPre+D*.25),fadeOut=1-prog(lt,tPre+D*.75,tPre+D+.45);
  const op=Math.min(fadeIn,fadeOut);
  if(op<=0)return'';
  const dash='stroke="var(--ac)" stroke-width="1.6" stroke-dasharray="5 5" fill="none" stroke-linecap="round"';
  if(o.t==='Circ'){const c=P(a[0]),p=P(a[1]);if(c&&p)out.push('<path d="M'+f2(c[0])+' '+f2(c[1])+'L'+f2(p[0])+' '+f2(p[1])+'" '+dash+' opacity="'+f2(.8*op)+'"/>')}
  if(o.t==='Mid'){const A=P(a[0]),B=P(a[1]);if(A&&B){
    out.push('<path d="M'+f2(A[0])+' '+f2(A[1])+'L'+f2(B[0])+' '+f2(B[1])+'" '+dash+' opacity="'+f2(.8*op)+'"/>');
    const tk=(t)=>{const m=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,nx=-(B[1]-A[1])/l*6,ny=(B[0]-A[0])/l*6;return'<path d="M'+f2(m[0]-nx)+' '+f2(m[1]-ny)+'L'+f2(m[0]+nx)+' '+f2(m[1]+ny)+'" stroke="var(--pen)" stroke-width="2" stroke-linecap="round" opacity="'+f2(op*prog(lt,tPre+D*.45,tPre+D*.8))+'"/>'};
    out.push(tk(.25),tk(.75))}}
  if(o.t==='Foot'||o.t==='ClosestPoint'||o.t==='Perp'){
    const q=a.map(AD.byId),pt=q.find(x=>x&&AD.isP(x)),ln=q.find(x=>x&&x!==pt&&AD.isL(x));
    if(pt&&ln&&ln.v&&pt.v){
      const d=ln.v.d,dd=d[0]*d[0]+d[1]*d[1]||1,tt=((pt.v[0]-ln.v.p[0])*d[0]+(pt.v[1]-ln.v.p[1])*d[1])/dd;
      const ft=[ln.v.p[0]+d[0]*tt,ln.v.p[1]+d[1]*tt],F=S(ft),Q=S(pt.v);
      const l=Math.hypot(Q[0]-F[0],Q[1]-F[1]);
      if(l>2){
        if(o.t!=='Perp')out.push('<path d="M'+f2(Q[0])+' '+f2(Q[1])+'L'+f2(F[0])+' '+f2(F[1])+'" '+dash+' opacity="'+f2(.8*op)+'"/>');
        const ux=(Q[0]-F[0])/l,uy=(Q[1]-F[1])/l,vx=uy,vy=-ux,sq=Math.min(10,l*.35);
        const A1=[F[0]+ux*sq,F[1]+uy*sq],A2=[F[0]+(vx+ux)*sq,F[1]+(vy+uy)*sq],A3=[F[0]+vx*sq,F[1]+vy*sq];
        const sgn=(((S(add(ln.v.p,ln.v.d))[0]-S(ln.v.p)[0])*vx+(S(add(ln.v.p,ln.v.d))[1]-S(ln.v.p)[1])*vy)>=0)?1:-1;
        const B3=[F[0]+vx*sq*sgn,F[1]+vy*sq*sgn],B2=[F[0]+(vx*sgn+ux)*sq,F[1]+(vy*sgn+uy)*sq];
        out.push('<path d="M'+f2(A1[0])+' '+f2(A1[1])+'L'+f2(B2[0])+' '+f2(B2[1])+'L'+f2(B3[0])+' '+f2(B3[1])+'" fill="none" stroke="var(--pen)" stroke-width="1.8" opacity="'+f2(op*prog(lt,tPre+D*.5,tPre+D*.85))+'"/>');
      }
    }
  }
  if(o.t==='RefL'||o.t==='RefP'){            // đối xứng: nối điểm với ảnh, hai nửa bằng nhau (và vuông góc với trục)
    const src=P(a[0]),img=o.v?S(o.v):null;
    if(src&&img){
      const l=Math.hypot(img[0]-src[0],img[1]-src[1]),al=op*prog(w,.45,.85);
      out.push(ovSeg(src,img,prog(w,0,.7),op));
      if(l>6){
        out.push(ovTick(src,img,.25,al),ovTick(src,img,.75,al));
        const ln=o.t==='RefL'?AD.byId(a[1]):null;
        if(ln&&ln.v&&ln.v.d){const M=[(src[0]+img[0])/2,(src[1]+img[1])/2],dl=Math.hypot(ln.v.d[0],ln.v.d[1])||1;out.push(ovRight(M,unit2(M,src),[ln.v.d[0]/dl,-ln.v.d[1]/dl],Math.min(10,l*.2),al))}
      }
    }
  }
  if(o.t==='Rot'){                            // quay: hai bán kính và cung góc quay có mũi tên
    const src=P(a[0]),ctr=P(a[1]),img=o.v?S(o.v):null;
    if(src&&ctr&&img){
      const u0=[src[0]-ctr[0],src[1]-ctr[1]],u1=[img[0]-ctr[0],img[1]-ctr[1]],r0=Math.hypot(u0[0],u0[1]);
      out.push(ovSeg(ctr,src,1,op),ovSeg(ctr,img,prog(w,.1,.75),op));
      if(r0>8){
        const numeric=typeof a[2]==='number'||(typeof a[2]==='string'&&a[2].trim()!==''&&isFinite(+a[2]));
        let th=numeric?+a[2]*Math.PI/180:-Math.atan2(u0[0]*u1[1]-u0[1]*u1[0],u0[0]*u1[0]+u0[1]*u1[1]);
        th=clamp(th,-6.28,6.28);
        const q=EZ.io(prog(w,.1,.85)),rr=clamp(r0*.35,14,42),f0=Math.atan2(u0[1],u0[0]),f1=f0-th*q;
        if(Math.abs(th*q)>.02){
          const X=ctr[0]+rr*Math.cos(f1),Y=ctr[1]+rr*Math.sin(f1),sg=th>0?-1:1;
          out.push('<path d="M'+f2(ctr[0]+rr*Math.cos(f0))+' '+f2(ctr[1]+rr*Math.sin(f0))+'A'+f2(rr)+' '+f2(rr)+' 0 '+(Math.abs(th*q)>Math.PI?1:0)+' '+(th>0?0:1)+' '+f2(X)+' '+f2(Y)+'" fill="none" stroke="var(--ac)" stroke-width="2" stroke-linecap="round" opacity="'+f2(op)+'"/>');
          out.push(ovArrow([X,Y],[-sg*Math.sin(f1),sg*Math.cos(f1)],op));
        }
      }
    }
  }
  if(o.t==='Dil'||o.t==='RefC'){              // vị tự, nghịch đảo: điểm, ảnh và tâm thẳng hàng
    const src=P(a[0]),img=o.v?S(o.v):null;let ctr=null;
    if(o.t==='Dil')ctr=P(a[1]);else{const c=AD.byId(a[1]);ctr=c&&c.v&&c.v.c?S(c.v.c):null}
    if(src&&ctr&&img){
      const ds=Math.hypot(src[0]-ctr[0],src[1]-ctr[1]),di=Math.hypot(img[0]-ctr[0],img[1]-ctr[1]),q=prog(w,0,.8);
      const opp=((src[0]-ctr[0])*(img[0]-ctr[0])+(src[1]-ctr[1])*(img[1]-ctr[1]))<0;
      out.push(opp?ovSeg(src,img,q,op):ovSeg(ctr,ds>=di?src:img,q,op));
    }
  }
  if(o.t==='Tr'){                             // tịnh tiến: mũi tên từ điểm tới ảnh
    const src=P(a[0]),img=o.v?S(o.v):null;
    if(src&&img&&Math.hypot(img[0]-src[0],img[1]-src[1])>4){
      const q=EZ.io(prog(w,0,.8));
      out.push(ovSeg(src,img,q,op),ovArrow([src[0]+(img[0]-src[0])*q,src[1]+(img[1]-src[1])*q],unit2(src,img),op*prog(w,.1,.3)));
    }
  }
  if(o.t==='TP'){                             // tiếp điểm: bán kính vuông góc với tiếp tuyến
    const Pp=P(a[0]),c=AD.byId(a[1]),T=o.v?S(o.v):null;
    if(Pp&&T&&c&&c.v&&c.v.c){
      const C0=S(c.v.c),lc=Math.hypot(C0[0]-T[0],C0[1]-T[1]),lp=Math.hypot(Pp[0]-T[0],Pp[1]-T[1]);
      out.push(ovSeg(C0,T,prog(w,0,.5),op),ovSeg(Pp,T,prog(w,.2,.75),op));
      if(lc>6&&lp>6)out.push(ovRight(T,unit2(T,C0),unit2(T,Pp),Math.min(10,lc*.2,lp*.2),op*prog(w,.55,.9)));
    }
  }
  return out.join('');
}

/* ================================ HIỂN THỊ THEO THỜI GIAN ================================ */
function locate(t){
  const S=ST;let lo=0,hi=S.steps.length-1;
  while(lo<hi){const m=(lo+hi+1)>>1;if(S.steps[m].t0<=t)lo=m;else hi=m-1}
  return lo;
}
function ensureOv(){
  const cv=AD.cv();let g=cv.querySelector('#pvov');
  if(!g){g=document.createElementNS(NS,'g');g.id='pvov';g.setAttribute('pointer-events','none');cv.appendChild(g)}
  return g;
}
function show(t){
  const S=ST;if(!S||!S.ready)return;
  t=clamp(t,0,S.T);S.t=t;
  const k=locate(t),s=S.steps[k],lt=t-s.t0,cv=AD.cv();
  S.k=k;
  if(lt<s.cam&&k>0){
    // chuyển camera: vẽ trực tiếp trạng thái trước với khung nhìn nội suy
    applyPos(S.steps[k-1].pos);
    const u=EZ.io(lt/s.cam),a=S.steps[k-1].view,b=s.view;
    const V={s:lerp(a.s,b.s,u),ox:lerp(a.ox,b.ox,u),oy:lerp(a.oy,b.oy,u)};
    // nội suy theo logarit của tỉ lệ để zoom đều
    V.s=Math.exp(lerp(Math.log(a.s),Math.log(b.s),u));
    setVisible(S.states[k-1]);Object.assign(AD.view(),V);
    const nodes=parseNodes(AD.draw());fixLabels(nodes,V);
    cv.replaceChildren(...nodes);S.cur={k,mode:'cam'};S.touched=[];
    ensureOv().innerHTML='';
  }else if(s.motion){
    const u=prog(lt,s.cam,s.cam+s.draw),i=Math.round(u*(s.frames.length-1));
    if(!S.cur||S.cur.k!==k||S.cur.mode!=='mot'||S.cur.i!==i){
      Object.assign(AD.view(),s.view);cv.innerHTML=s.frames[i].join('');
      S.cur={k,mode:'mot',i};S.touched=[];
    }
    ensureOv().innerHTML=motionOverlay(s,i);
  }else{
    applyPos(s.pos);
    if(!S.cur||S.cur.k!==k||S.cur.mode!=='snap'){
      Object.assign(AD.view(),s.view);
      const sn=S.snaps[k];cv.innerHTML=sn.B.join('')+sn.goneHTML.join('');
      S.cur={k,mode:'snap'};S.touched=[];
    }
    ensureOv().innerHTML=applyStep(k,lt);
  }
  syncHUD();
}

/* ======================================== HUD ======================================== */
const CSS=`
html.presenting #toolbar,html.presenting #fsbar,html.presenting #cmd,html.presenting #cm,html.presenting #hint{display:none!important}
html.presenting #cv{pointer-events:none;cursor:default}
html.presenting.full,html.presenting.full body{height:100vh;height:100dvh;min-height:0;overflow:hidden}
html.presenting.full .ws,html.presenting.full main{flex:1 1 auto;min-height:0}
html.presenting.full #stage{flex:1 1 auto;height:auto!important;min-height:0}
html.presenting:not(.full) #cv{position:fixed;inset:0;width:100vw;height:100vh;z-index:55;background:var(--paper)}
#pv{position:fixed;inset:0;z-index:60;pointer-events:none;font-family:var(--f-ui);color:var(--text)}
#pv[hidden]{display:none}
#pv button{font:inherit;color:inherit}
.pv-hit{position:absolute;inset:0;pointer-events:auto;cursor:pointer;touch-action:none}
.pv-top{position:absolute;left:var(--s4);top:var(--s4);display:flex;align-items:center;gap:var(--s2);pointer-events:auto;transition:opacity var(--dur-base) var(--ease-out),transform var(--dur-base) var(--ease-out)}
.pv-badge{display:inline-flex;align-items:center;gap:var(--s2);height:var(--ctl-h);padding:0 var(--s3);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font-size:var(--t-1);font-weight:500}
.pv-badge i{width:8px;height:8px;border-radius:50%;background:var(--pen);display:inline-block}
.pv-badge b{font-weight:500;color:var(--mu)}
.pv-leg{display:inline-flex;gap:var(--s2);height:var(--ctl-h);align-items:center;padding:0 var(--s3);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font-size:var(--t-1);color:var(--mu)}
.pv-leg span{display:inline-flex;align-items:center;gap:6px}
.pv-leg svg{flex:none;width:20px;height:6px;overflow:visible}
.pv-leg svg line{stroke:var(--ink);stroke-width:2.5}
.pv-leg .k svg line{stroke:var(--pen)}
.pv-leg .t svg line{stroke:var(--line-2);stroke-width:2;stroke-dasharray:4 3}
.pv-x{pointer-events:auto;position:absolute;right:var(--s4);top:var(--s4);height:var(--ctl-h);padding:0 var(--s3);display:inline-flex;align-items:center;gap:var(--s2);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);cursor:pointer;font-size:var(--t-1);transition:opacity var(--dur-base) var(--ease-out)}
.pv-x:hover,.pv-bar button:hover,.pv-list li:hover{background:var(--accent-tint)}
.pv-cap{position:absolute;left:50%;bottom:92px;width:max-content;transform:translateX(-50%);max-width:min(860px,calc(100vw - 48px));display:flex;align-items:center;gap:var(--s3);padding:10px var(--s4);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font-size:var(--t-3);line-height:1.35;pointer-events:none;transition:opacity 220ms var(--ease-out)}
.pv-cap .no{flex:none;font-family:var(--f-mono);font-size:var(--t-1);color:var(--mu)}
.pv-chip{flex:none;display:inline-flex;align-items:center;height:24px;padding:0 var(--s2);border-radius:var(--r);font-size:var(--t-1);font-weight:500;background:var(--panel-2);color:var(--ink)}
.pv-chip.kq{background:#F8E3E0;color:var(--pen)}.pv-chip.them{background:var(--panel-2);color:var(--mu)}
html[data-theme=dark] .pv-chip.kq{background:#4A1D1A;color:#FFB4AB}
.pv-bar{position:absolute;left:50%;bottom:var(--s4);transform:translateX(-50%);width:min(920px,calc(100vw - 32px));display:flex;align-items:center;gap:var(--s2);padding:var(--s2);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);pointer-events:auto;transition:opacity var(--dur-base) var(--ease-out),transform var(--dur-base) var(--ease-out)}
.pv-bar button{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:var(--ctl-h);height:var(--ctl-h);padding:0 var(--s2);background:transparent;border:1px solid transparent;border-radius:var(--r);cursor:pointer;font-size:var(--t-1)}
.pv-bar button svg,.pv-end button svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.pv-bar button[aria-pressed=true]{background:var(--accent-tint);border-color:var(--accent);color:var(--accent-2)}
.pv-bar #pvPlay{background:var(--accent);color:var(--on-accent)}
.pv-bar #pvPlay:hover{background:var(--accent-2)}
.pv-bar .sep{flex:none;width:1px;height:20px;background:var(--line)}
.pv-track{position:relative;flex:1;min-width:120px;height:var(--ctl-h);cursor:pointer;touch-action:none}
.pv-track .rail{position:absolute;left:0;right:0;top:50%;height:4px;margin-top:-2px;border-radius:2px;background:var(--panel-2)}
.pv-track .fill{position:absolute;left:0;top:50%;height:4px;margin-top:-2px;border-radius:2px;background:var(--accent)}
.pv-track .tk{position:absolute;top:50%;width:2px;height:10px;margin:-5px 0 0 -1px;background:var(--line-2);opacity:.7;border-radius:1px}
.pv-track .tk.kq{background:var(--pen);height:14px;margin-top:-7px;opacity:1}
.pv-track .knob{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:var(--paper);border:2px solid var(--accent);box-shadow:0 1px 3px rgb(16 27 54 / .3)}
.pv-time{flex:none;font-family:var(--f-mono);font-size:var(--t-1);color:var(--mu);min-width:96px;text-align:center}
.pv-bar select{flex:none;height:var(--ctl-h);padding:0 var(--s2);background:var(--paper);border:1px solid var(--line);border-radius:var(--r);font:inherit;font-size:var(--t-1);color:inherit;cursor:pointer}
.pv-list{position:absolute;right:var(--s4);top:calc(var(--s4) + var(--ctl-h) + var(--s2));bottom:92px;width:340px;display:flex;flex-direction:column;background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);pointer-events:auto;transform-origin:right center;transition:opacity var(--dur-base) var(--ease-out),transform var(--dur-base) var(--ease-out)}
.pv-list[hidden]{display:none}
.pv-list h3{margin:0;padding:var(--s3) var(--s4);font-size:var(--t-1);font-weight:500;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center}
.pv-list h3 span{font-weight:400;color:var(--mu);font-size:var(--t-1)}
.pv-list ol{list-style:none;margin:0;padding:var(--s1);overflow:auto;flex:1}
.pv-list li{display:flex;gap:var(--s2);align-items:flex-start;padding:7px var(--s2);border-radius:var(--r);cursor:pointer;font-size:var(--t-1);line-height:1.35}
.pv-list li .n{flex:none;width:28px;font-family:var(--f-mono);font-size:var(--t-1);color:var(--mu);padding-top:1px;text-align:right}
.pv-list li.done{color:var(--text)}.pv-list li.todo{color:var(--mu)}
.pv-list li.cur{background:var(--accent-tint);color:var(--text);font-weight:500}
.pv-list li.kq .t{color:var(--pen)}
.pv-list li.them .t{font-style:italic}
.pv-list li .x{flex:none;margin-left:auto;font-size:var(--t-1);color:var(--mu)}
.pv-list h3 button{margin-left:var(--s2);height:28px;min-width:28px;padding:0 8px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper);cursor:pointer;font-size:var(--t-1);color:var(--mu)}
.pv-list h3 button[aria-pressed=true]{background:var(--accent-tint);border-color:var(--accent);color:var(--accent-2)}
.pv-list .ed{display:none;flex:none;margin-left:auto;gap:2px}
.pv-list.edit .ed{display:inline-flex}.pv-list.edit li .x{display:none}
.pv-list .ed button{width:28px;min-width:0;height:28px;min-height:0;display:inline-flex;align-items:center;justify-content:center;padding:0;border:1px solid transparent;border-radius:var(--r);background:transparent;cursor:pointer;font-size:var(--t-1);color:var(--mu)}
.pv-list .ed button svg{width:18px;height:18px}
.pv-list .ed button:hover{background:var(--panel-2);color:var(--text)}
.pv-list .ed button[aria-pressed=true]{background:var(--accent-tint);border-color:var(--accent);color:var(--accent-2)}
.pv-list .ed button:disabled{opacity:.35;cursor:default}
.pv-in{flex:1;min-width:0;height:30px;font:inherit;font-size:var(--t-1);padding:0 6px;border:1px solid var(--accent);border-radius:var(--r);background:var(--paper);color:var(--text)}
.pv-hint{padding:0 var(--s3);font-size:var(--t-1);color:var(--mu);border-top:1px solid var(--line);display:none}
.pv-hint summary{display:flex;align-items:center;gap:var(--s2);height:36px;cursor:pointer;list-style:none}
.pv-hint summary::-webkit-details-marker{display:none}
.pv-hint summary svg{width:16px;height:16px;transition:transform var(--dur-base) var(--ease-out)}
.pv-hint[open] summary svg{transform:rotate(180deg)}
.pv-hint .lg{display:grid;grid-template-columns:1fr 1fr;gap:4px var(--s3);padding:0 0 var(--s3)}
.pv-hint .lg span{display:inline-flex;align-items:flex-start;gap:4px}
.pv-hint .lg .w{grid-column:1/-1}
.pv-hint .lg svg{flex:none;width:16px;height:16px;margin-top:2px}
.pv-list.edit .pv-hint{display:block}
.pv-idle .pv-top,.pv-idle .pv-x{opacity:0;pointer-events:none}
.pv-idle .pv-bar{opacity:0;transform:translate(-50%,12px);pointer-events:none}
.pv-idle .pv-hit{cursor:none}
.pv-end{position:absolute;left:50%;bottom:148px;transform:translateX(-50%);display:none;gap:var(--s2);pointer-events:auto}
.pv-end button{height:44px;padding:0 var(--s5);display:inline-flex;align-items:center;gap:8px;white-space:nowrap;background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font:inherit;font-size:var(--t-2);cursor:pointer}
#pv .pv-end button:first-child{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}
.pv-loading{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:var(--s3) var(--s5);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font-size:var(--t-1);color:var(--mu)}
.pv-tr{position:absolute;right:var(--s4);top:var(--s4);display:flex;gap:var(--s2);pointer-events:none}
.pv-tr .pv-x{position:static}
.pv-x svg,.pv-menu svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.pv-menu{position:absolute;right:var(--s4);top:calc(var(--s4) + var(--ctl-h) + var(--s2));z-index:2;width:min(330px,calc(100vw - 32px));display:none;flex-direction:column;gap:2px;padding:var(--s2);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);pointer-events:auto}
.pv-menu.open{display:flex}
.pv-menu button{display:flex;flex-direction:column;align-items:flex-start;gap:3px;width:100%;padding:var(--s2) var(--s3);background:transparent;border:1px solid transparent;border-radius:var(--r);text-align:left;cursor:pointer}
.pv-menu button:hover:not(:disabled){background:var(--accent-tint)}
.pv-menu button:disabled{opacity:.55;cursor:default}
.pv-menu button b{display:flex;align-items:center;gap:var(--s2);font-weight:500;font-size:var(--t-1)}
.pv-menu button span{font-size:var(--t-1);line-height:1.4;color:var(--mu)}
.pv-menu .st{padding:4px var(--s3) 2px;min-height:16px;font-size:var(--t-1);line-height:1.4;color:var(--mu)}
.pv-list .sel{display:none;flex:none;position:relative;width:18px;min-width:0;height:18px;min-height:0;margin-top:1px;padding:0;border:1.5px solid var(--line-2);border-radius:4px;background:var(--paper);cursor:pointer}
.pv-list.edit .sel{display:inline-block}
.pv-list li.on{background:var(--accent-tint)}
.pv-list li.on .sel{background:var(--accent);border-color:var(--accent)}
.pv-list .sel svg{display:none;position:absolute;left:1px;top:1px;width:14px;height:14px;stroke-width:2.4}
.pv-list li.on .sel svg{display:block;color:var(--on-accent)}
.pv-list li .n svg{width:18px;height:18px}
.pv-list .gb{flex:none;margin-top:1px;height:22px;padding:0 6px;border-radius:var(--r);background:var(--accent-tint);color:var(--accent-2);font-size:var(--t-1);line-height:20px;white-space:nowrap}
.pv-gbar{display:none;flex-wrap:wrap;align-items:center;gap:var(--s2);padding:var(--s2) var(--s3);border-top:1px solid var(--line);font-size:var(--t-1);color:var(--mu)}
.pv-list.edit .pv-gbar{display:flex}
.pv-gbar #pvGInfo{flex:1 1 100%;min-width:0}
#pv .pv-gbar button{height:30px;min-height:0;min-width:0;flex:none;padding:0 var(--s3);border:1px solid var(--line);border-radius:var(--r);background:var(--paper);cursor:pointer;font-size:var(--t-1)}
#pv .pv-gbar button.pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
#pv .pv-gbar button:disabled{opacity:.45;cursor:default}
.pv-gbar .gm{display:inline-flex;align-items:center;gap:6px;margin-left:auto}
.pv-gbar select{height:30px;min-height:0;border:1px solid var(--line);border-radius:var(--r);background:var(--paper);color:var(--text);font-size:var(--t-1)}
.pv-gbar select:disabled{opacity:.45}
.pv-chip.mo{background:var(--accent-tint);color:var(--accent-2)}
.pv-list .hb{display:inline-flex;align-items:center}
.pv-list li.sub{display:none;padding:2px var(--s2) 2px 44px;font-size:var(--t-1);color:var(--mu);cursor:default}
.pv-list.edit li.sub{display:flex}
.pv-list li.sub .t{flex:1}
.pv-list li.mot .t{color:var(--accent-2)}
.pv-list .ed.mo button{width:auto;padding:0 8px;font-size:var(--t-1)}
.pv-gbar .gmo{flex:1 1 100%;display:flex;align-items:center;gap:var(--s2);color:var(--mu)}
.pv-gbar .gmo span{flex:1;min-width:0;font-size:var(--t-1);line-height:1.35}
.pv-drag{position:absolute;inset:0;display:none;pointer-events:auto;cursor:grab;touch-action:none}
.pv-dragging .pv-drag{display:block}
.pv-dragging .pv-hit{pointer-events:none}
.pv-dragging .pv-bar,.pv-dragging .pv-cap,.pv-dragging .pv-end{opacity:.25;pointer-events:none}
.pv-dragbar{position:absolute;left:50%;bottom:92px;transform:translateX(-50%);z-index:3;display:none;align-items:center;gap:var(--s3);padding:var(--s2) var(--s3);max-width:calc(100vw - 32px);background:var(--paper);border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:var(--shadow);font-size:var(--t-1);pointer-events:auto}
.pv-dragging .pv-dragbar{display:flex}
#pv .pv-dragbar button{height:32px;min-height:0;min-width:0;flex:none;padding:0 var(--s4);border:1px solid var(--line);border-radius:var(--r);background:var(--paper);cursor:pointer}
#pv .pv-dragbar button.pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
@media (max-width:900px){.pv-list{width:240px}.pv-leg{display:none}.pv-cap{bottom:84px;font-size:var(--t-2)}.pv-end{bottom:140px}}
@media (max-width:640px){
.pv-badge b{display:none}
.pv-bar{flex-wrap:wrap;justify-content:center;gap:2px 4px;bottom:var(--s2);width:calc(100vw - 16px)}
.pv-bar .pv-track{order:-2;flex:1 1 calc(100% - 100px);min-width:0}
.pv-bar .pv-time{order:-1;min-width:0}
.pv-bar .sep,.pv-bar #pvFirst,.pv-bar #pvLast{display:none}
.pv-cap{bottom:126px;max-width:calc(100vw - 24px);padding:8px var(--s3)}
.pv-end{bottom:186px}
.pv-dragbar{bottom:126px}
.pv-list{bottom:124px;width:min(300px,calc(100vw - 32px))}
}
@media (max-height:480px) and (min-width:641px){
.pv-badge b{display:none}
.pv-cap{left:140px;transform:none;top:10px;bottom:auto;max-width:calc(100vw - 364px);font-size:13px;padding:6px var(--s3)}
.pv-end{bottom:84px}
.pv-dragbar{bottom:84px}
.pv-list{bottom:84px}
}
@media (prefers-reduced-motion:reduce){.pv-top,.pv-bar,.pv-list,.pv-cap{transition:none}}
`;
const ICO={
  play:'<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  pause:'<path d="M8 5.5v13M16 5.5v13"/>',
  prev:'<path d="M18 6v12L9 12z" fill="currentColor"/><path d="M6 6v12"/>',
  next:'<path d="M6 6v12l9-6z" fill="currentColor"/><path d="M18 6v12"/>',
  first:'<path d="M6 5v14M18 6.5v11L9.5 12z" fill="currentColor"/>',
  last:'<path d="M18 5v14M6 6.5v11L14.5 12z" fill="currentColor"/>',
  cam:'<path d="M4 8h3l1.5-2h7L17 8h3v10H4z"/><circle cx="12" cy="13" r="3"/>',
  grid:'<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="3"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',
  share:'<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  file:'<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M12 11v5m-2.4-2.4L12 16l2.4-2.4"/>',
  replay:'<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/>'
};
const svg=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICO[n]+'</svg>';
const fmt=t=>{t=Math.max(0,Math.round(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
let HUD=null,idleTimer=0;

function buildHUD(){
  if(HUD)return HUD;
  if(!$('#pv-style')){const st=document.createElement('style');st.id='pv-style';st.textContent=CSS;document.head.appendChild(st)}
  const root=document.createElement('div');root.id='pv';root.hidden=true;
  root.innerHTML=
   '<div class="pv-hit" id="pvHit"></div>'+
   '<div class="pv-top"><span class="pv-badge"><i></i>Trình chiếu <b id="pvNo"></b></span>'+
   '<span class="pv-leg"><span><svg viewBox="0 0 20 6" aria-hidden="true"><line x1="0" y1="3" x2="20" y2="3"/></svg>Đề bài</span><span class="t"><svg viewBox="0 0 20 6" aria-hidden="true"><line x1="0" y1="3" x2="20" y2="3"/></svg>Dựng thêm</span><span class="k"><svg viewBox="0 0 20 6" aria-hidden="true"><line x1="0" y1="3" x2="20" y2="3"/></svg>Kết quả</span></span></div>'+
   '<div class="pv-tr"><button class="pv-x" id="pvShare" title="Chia sẻ trình chiếu" aria-haspopup="menu" aria-expanded="false">'+svg('share')+'Chia sẻ</button><button class="pv-x" id="pvClose" title="Thoát (Esc)">'+svg('close')+'Thoát</button></div>'+
   '<div class="pv-drag" id="pvDrag"></div><div class="pv-dragbar" id="pvDragBar"><span>Kéo các điểm tự do đến vị trí mới. Nhấn một điểm phụ thuộc để theo dõi vết của nó.</span><button id="pvDragOk" class="pri">Xong</button><button id="pvDragNo">Hủy</button></div>'+
   '<div class="pv-menu" id="pvMenu" role="menu" aria-label="Chia sẻ trình chiếu"><button role="menuitem" id="pvShLink"><b>'+svg('link')+'Sao chép liên kết</b><span>Người nhận mở liên kết bằng trình duyệt sẽ xem lại quá trình dựng hình. Cần truy cập được trang web này.</span></button><button role="menuitem" id="pvShFile"><b>'+svg('file')+'Tải tệp HTML độc lập</b><span>Một tệp duy nhất, mở được khi không có mạng. Có thể gửi qua thư điện tử hoặc lớp học trực tuyến.</span></button><div class="st" id="pvShSt" aria-live="polite"></div></div>'+
   '<div class="pv-list" id="pvList" role="complementary" aria-label="Thứ tự xuất hiện"><h3><span>Thứ tự xuất hiện <span id="pvCount"></span></span><span class="hb"><button id="pvSkip" hidden title="Bỏ qua các phép dựng đường phụ khi trình chiếu" aria-pressed="false">Ẩn đường phụ</button><button id="pvEdit" title="Sắp xếp thứ tự, cùng lúc, lời thuyết minh" aria-pressed="false">Sắp xếp</button></span></h3><ol id="pvOl"></ol><div class="pv-gbar" id="pvGBar"><span id="pvGInfo"></span><button id="pvGGroup" class="pri" title="Nhóm các bước đã chọn thành một bước (Ctrl+G)">Nhóm</button><button id="pvGUngroup" title="Tách nhóm thành các bước riêng (Ctrl+Shift+G)">Bỏ nhóm</button><label class="gm">Hiệu ứng nhóm <select id="pvGMode" title="Cách các hình trong nhóm được dựng"><option value="auto">Tự động</option><option value="trace">Liền nét</option><option value="seq">Lần lượt</option><option value="sync">Cùng lúc</option></select></label><div class="gmo"><button id="pvGMotion" title="Thêm chuyển động: kéo các điểm tự do đến vị trí mới">+ Chuyển động</button><span>Kéo điểm tự do; các đối tượng phụ thuộc chuyển động theo (kiểu Manim).</span></div></div><details class="pv-hint"><summary>'+icon('down')+'Chú giải nút</summary><div class="lg"><span>'+PI('up')+PI('dn')+' đổi thứ tự</span><span>'+PI('with')+' cùng lúc với bước trước</span><span>'+PI('skip')+' bỏ qua đường phụ</span><span>'+PI('cap')+' sửa lời thuyết minh</span><span>'+PI('split')+' tách hình khỏi nhóm</span><span>Ô vuông: chọn để nhóm (Ctrl+G)</span><span class="w">Lưu cùng tệp JSON khi thoát.</span></div></details></div>'+
   '<div class="pv-cap" id="pvCap" aria-live="polite"></div>'+
   '<div class="pv-end" id="pvEnd"><button id="pvAgain">'+svg('replay')+' Xem lại</button><button id="pvExit">Thoát</button></div>'+
   '<div class="pv-bar" id="pvBar">'+
     '<button id="pvFirst" title="Về đầu (Home)">'+svg('first')+'</button>'+
     '<button id="pvPrev" title="Bước trước (←)">'+svg('prev')+'</button>'+
     '<button id="pvPlay" title="Phát / tạm dừng (Dấu cách)">'+svg('play')+'</button>'+
     '<button id="pvNext" title="Bước sau (→)">'+svg('next')+'</button>'+
     '<button id="pvLast" title="Đến cuối (End)">'+svg('last')+'</button>'+
     '<div class="pv-track" id="pvTrack"><div class="rail"></div><div class="fill" id="pvFill"></div><div id="pvTicks"></div><div class="knob" id="pvKnob"></div></div>'+
     '<span class="pv-time" id="pvTime">0:00 / 0:00</span><span class="sep"></span>'+
     '<select id="pvSpeed" title="Tốc độ ( + / − )"><option value="0.5">0,5×</option><option value="0.75">0,75×</option><option value="1">1×</option><option value="1.5">1,5×</option><option value="2">2×</option></select>'+
     '<button id="pvCam" title="Camera tự động theo hình (C)" aria-pressed="true">'+svg('cam')+'</button>'+
     '<button id="pvGrid" title="Lưới và trục (G)" aria-pressed="true">'+svg('grid')+'</button>'+
     '<button id="pvListBtn" title="Thứ tự xuất hiện (L)" aria-pressed="true">'+svg('list')+'</button>'+
   '</div>';
  document.body.appendChild(root);
  HUD=root;
  const q=id=>root.querySelector('#'+id);
  q('pvClose').onclick=()=>close();q('pvExit').onclick=()=>close();
  q('pvShare').onclick=e=>{e.stopPropagation();toggleShare()};q('pvShLink').onclick=shareLink;q('pvShFile').onclick=shareFile;
  q('pvPlay').onclick=()=>toggle();
  q('pvNext').onclick=()=>stepNext();q('pvPrev').onclick=()=>stepPrev();
  q('pvFirst').onclick=()=>{pause();seek(0)};q('pvLast').onclick=()=>{pause();seek(ST.T)};
  q('pvAgain').onclick=()=>{seek(0);play()};
  let sw=null,swiped=false;const hit=q('pvHit');
  hit.addEventListener('pointerdown',e=>{sw=e.pointerType==='touch'?{x:e.clientX,y:e.clientY,t:performance.now()}:null});
  hit.addEventListener('pointercancel',()=>{sw=null});
  hit.addEventListener('pointerup',e=>{                 // vuốt ngang (chỉ cảm ứng): trái = bước sau, phải = bước trước
    if(!sw||!ST||!ST.ready){sw=null;return}
    const dx=e.clientX-sw.x,dy=e.clientY-sw.y,dt=performance.now()-sw.t;sw=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>1.6*Math.abs(dy)&&dt<700){swiped=true;setTimeout(()=>{swiped=false},400);if(dx<0)stepNext();else stepPrev()}
  });
  hit.onclick=()=>{if(swiped){swiped=false;return}if(shareOpen()){closeShare();return}if(ST.done){return}toggle()};
  q('pvSpeed').onchange=e=>{ST.speed=settings.speed=+e.target.value;saveSettings()};
  q('pvCam').onclick=()=>{settings.cam=!settings.cam;saveSettings();rebuild()};
  q('pvGrid').onclick=()=>{const on=!(G.grid||G.axes);settings.grid=on;saveSettings();rebuild()};
  q('pvListBtn').onclick=()=>{settings.list=!settings.list;if(ST&&ST.W<=900)ST.listForced=settings.list;saveSettings();rebuild()};
  q('pvGGroup').onclick=()=>groupSel();q('pvGUngroup').onclick=()=>ungroupSel();q('pvGMode').onchange=e=>setGroupMode(e.target.value);q('pvSkip').onclick=toggleSkipAll;q('pvGMotion').onclick=startDrag;q('pvDragOk').onclick=()=>finishDrag(true);q('pvDragNo').onclick=()=>finishDrag(false);bindDrag(q('pvDrag'));
  q('pvEdit').onclick=()=>{pause();ST.edit=!ST.edit;if(!ST.edit&&ST.sel)ST.sel.clear();fillList()};
  // kéo thanh tiến độ
  const tr=q('pvTrack');let drag=false;
  const pos=e=>{const r=tr.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)*ST.T};
  tr.addEventListener('pointerdown',e=>{drag=true;tr.setPointerCapture(e.pointerId);pause();seek(pos(e))});
  tr.addEventListener('pointermove',e=>{if(drag)seek(pos(e))});
  tr.addEventListener('pointerup',()=>{drag=false});
  const wake=()=>{root.classList.remove('pv-idle');clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(ST&&ST.playing)root.classList.add('pv-idle')},2600)};
  root.addEventListener('pointermove',wake);root.addEventListener('pointerdown',wake);root._wake=wake;
  return root;
}
let dirty=false;
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
function note(msg){
  if(!HUD)return;let n=HUD.querySelector('.pv-note');
  if(!n){n=document.createElement('div');n.className='pv-loading pv-note';n.style.top='auto';n.style.bottom='150px';HUD.appendChild(n)}
  n.textContent=msg;n.hidden=false;clearTimeout(n._t);n._t=setTimeout(()=>{n.hidden=true},2200);
}
/* ---- chọn, nhóm, bỏ nhóm các bước trong danh sách (chế độ "Sắp xếp") ---- */
function selKs(){const S=ST;return[...(S.sel||[])].filter(k=>S.steps[k]&&!S.steps[k].end&&!S.steps[k].motion).sort((a,b)=>a-b)}
function groupTarget(){                   // nhóm đang được chọn một mình, hoặc nhóm của bước hiện tại
  const S=ST,ks=selKs();
  if(ks.length===1&&S.steps[ks[0]].multi)return{k:ks[0]};
  if(!ks.length&&S.steps[S.k]&&S.steps[S.k].multi)return{k:S.k};
  return null;
}
function paintGBar(){
  const S=ST,g=HUD&&HUD.querySelector('#pvGBar');if(!S||!g)return;
  const ks=selKs(),t=groupTarget(),sel=g.querySelector('#pvGMode');
  g.querySelector('#pvGInfo').textContent=ks.length?('Đã chọn '+ks.length+' bước'):'Tick ô vuông đầu dòng để chọn các bước cần nhóm';
  g.querySelector('#pvGGroup').disabled=ks.length<2;
  g.querySelector('#pvGUngroup').disabled=!(ks.some(k=>S.steps[k].multi)||(t&&!ks.length));
  sel.disabled=!t;sel.value=t?((AD.byId(S.steps[t.k].ids[0]).s.qe)||'auto'):'auto';
}
function paintSel(){
  const S=ST;if(!S||!HUD)return;
  HUD.querySelectorAll('#pvOl li:not(.sub)').forEach(li=>{const on=!!(S.sel&&S.sel.has(+li.dataset.k));li.classList.toggle('on',on);const b=li.querySelector('.sel');if(b)b.setAttribute('aria-pressed',String(on))});
  paintGBar();
}
function toggleSel(k,range){
  const S=ST;if(!S.sel)S.sel=new Set();
  if(range&&S.anchor!=null&&S.anchor!==k){const a=Math.min(S.anchor,k),b=Math.max(S.anchor,k);for(let i=a;i<=b;i++)if(S.steps[i]&&!S.steps[i].end)S.sel.add(i)}
  else if(S.sel.has(k))S.sel.delete(k);else S.sel.add(k);
  S.anchor=k;paintSel();
}
function previewStep(k){                  // phát thử một bước từ đầu đến cuối
  if(!ST||!ST.steps[k])return;
  pause();seek(ST.steps[k].t0+.001);stepNext();
}
function groupSel(){
  const S=ST;if(!S)return;
  const ks=selKs();
  if(ks.length<2){note('Chọn ít nhất 2 bước (tick ô vuông đầu dòng) rồi nhấn Ctrl+G');return}
  if(new Set(ks.map(k=>!!S.steps[k].ghost)).size>1){note('Không nhóm được: đường phụ (sẽ ẩn) và hình chính phải ở nhóm riêng');return}
  const groups=S.steps.filter(x=>!x.end).map(x=>x.ids.slice()),sel=new Set(ks),merged=ks.flatMap(k=>groups[k]);
  const place=pivot=>{const out=[];let put=false;groups.forEach((g,i)=>{if(sel.has(i))return;if(!put&&i>pivot){out.push(merged);put=true}out.push(g)});if(!put)out.push(merged);return out};
  const valid=gs=>{const flat=gs.flat(),pos=new Map(flat.map((id,i)=>[id,i]));return flat.every(id=>AD.refs(AD.byId(id)).every(r=>!pos.has(r)||pos.get(r)<pos.get(id)))};
  let res=place(ks[0]);
  if(!valid(res)){res=place(ks[ks.length-1]);if(!valid(res)){note('Không nhóm được: có bước nằm giữa phụ thuộc vào các bước đã chọn');return}}
  res.flat().forEach((id,i)=>{AD.byId(id).s.qo=i});
  merged.forEach((id,i)=>{const o=AD.byId(id);if(i===0)delete o.s.qw;else o.s.qw=1});
  dirty=true;
  const mid=merged[0];
  afterEdit(()=>stepOfId(mid));
  if(ST){const nk=stepOfId(mid);ST.sel=new Set([nk]);ST.anchor=nk;fillList();previewStep(nk)}
}
function ungroupSel(){
  const S=ST;if(!S)return;
  let ks=selKs().filter(k=>S.steps[k].multi);
  if(!ks.length){const t=groupTarget();if(t)ks=[t.k]}
  if(!ks.length){note('Chưa chọn nhóm nào để bỏ');return}
  for(const k of ks)for(const id of S.steps[k].ids.slice(1)){const o=AD.byId(id);if(o&&o.s.qw)delete o.s.qw}
  dirty=true;afterEdit(ks[0]);
  if(ST){ST.sel=new Set();fillList()}
}
function setGroupMode(v){
  const t=groupTarget();if(!t)return;
  const lead=AD.byId(ST.steps[t.k].ids[0]);
  if(v==='auto')delete lead.s.qe;else lead.s.qe=v;
  dirty=true;afterEdit(t.k);previewStep(t.k);
}

const realIdx=S=>S.steps.map((x,i)=>i).filter(i=>!S.steps[i].end&&!S.steps[i].motion);
const stepOfId=id=>ST.steps.findIndex(x=>x.ids&&x.ids.includes(id));
const memberText=id=>{const o=AD.byId(id);return o?describe({ids:[id],ghost:false,type:o.t}):''};
function paintSkip(){                     // nút "Ẩn đường phụ" ở đầu danh sách
  const S=ST,b=HUD&&HUD.querySelector('#pvSkip');if(!S||!b)return;
  b.hidden=!(S.ghostN>0);
  const sk=S.skippedN>0;
  b.textContent=sk?'Hiện đường phụ ('+S.skippedN+')':'Ẩn đường phụ ('+S.ghostN+')';
  b.setAttribute('aria-pressed',String(sk));
  b.title=sk?'Trình chiếu lại các phép dựng đường phụ':'Bỏ qua các phép dựng đường phụ (đường sẽ ẩn sau khi dùng) khi trình chiếu';
}
function toggleSkipAll(){
  const S=ST;if(!S||!S.ghostIds||!S.ghostIds.length)return;
  const sk=S.skippedN>0;
  for(const id of S.ghostIds){const o=AD.byId(id);if(!o)continue;if(sk)delete o.s.qk;else o.s.qk=1}
  dirty=true;afterEdit(Math.max(0,S.k-1));
}
function fillList(){
  const S=ST,ol=HUD.querySelector('#pvOl'),n=S.steps.length-1,real=realIdx(S),fr=real[0],lr=real[real.length-1];
  ol.innerHTML=S.steps.map((s,k)=>{
    if(s.motion){
      const m=s.motion;
      return'<li data-k="'+k+'" class="todo mot"><span class="n">'+(k+1)+'</span><span class="t">'+esc(s.title)+'</span><span class="gb">chuyển động</span><span class="ed mo"><button data-a="mdur" title="Thời lượng chuyển động">'+vnum(+m.d||2)+' s</button><button data-a="mrate" title="Nhịp chuyển động (hàm nhịp của Manim)">'+RATE_NAME[m.e||'smooth']+'</button><button data-a="mtrace" title="Vẽ vết quỹ đạo" aria-pressed="'+(m.tr?'true':'false')+'">Vết</button><button data-a="mdel" title="Xóa chuyển động">✕</button></span></li>';
    }
    const on=!!(S.sel&&S.sel.has(k));
    const ctl=s.end?'':'<span class="ed">'+(s.ghost?'<button data-a="skip" title="Không trình chiếu phép dựng phụ này">'+PI('skip')+'</button>':'')+'<button data-a="up" title="Đưa lên"'+(k===fr?' disabled':'')+'>'+PI('up')+'</button><button data-a="dn" title="Đưa xuống"'+(k===lr?' disabled':'')+'>'+PI('dn')+'</button><button data-a="with" title="Cùng lúc với bước trước"'+(k===fr&&!s.multi?' disabled':'')+' aria-pressed="'+(s.multi?'true':'false')+'">'+PI('with')+'</button><button data-a="cap" title="Sửa lời thuyết minh">'+PI('cap')+'</button></span>';
    let h='<li data-k="'+k+'" class="todo '+(s.role==='kq'?'kq':s.ghost?'them':'')+(on?' on':'')+'">'+(s.end?'':'<button class="sel" data-a="sel" aria-label="Chọn bước để nhóm" aria-pressed="'+(on?'true':'false')+'">'+PI('ok')+'</button>')+'<span class="n">'+(s.end?PI('ok'):(k+1))+'</span><span class="t">'+esc(s.title)+'</span>'+(s.multi?'<span class="gb" title="Hiệu ứng nhóm: '+GMODE_NAME[s.mode||'auto']+'">nhóm '+s.ids.length+'</span>':'')+(s.role==='kq'&&!s.end?'<span class="x">kết quả</span>':'')+ctl+'</li>';
    if(s.multi)h+=s.ids.map((id,mi)=>'<li class="sub" data-k="'+k+'" data-m="'+mi+'"><span class="t">'+esc(memberText(id))+'</span><span class="ed"><button data-a="split" title="Tách hình này thành bước riêng">'+PI('split')+'</button></span></li>').join('');
    return h;
  }).join('');
  ol.onclick=e=>{
    const li=e.target.closest('li');if(!li)return;const k=+li.dataset.k,b=e.target.closest('button[data-a]');
    if(S.edit&&!S.steps[k].end&&!S.steps[k].motion&&!li.classList.contains('sub')&&(e.ctrlKey||e.metaKey||(b&&b.dataset.a==='sel'))){e.stopPropagation();toggleSel(k,e.shiftKey);return}
    if(b){e.stopPropagation();editAction(b.dataset.a,k,li);return}
    if(e.target.closest('input'))return;
    pause();seek(S.steps[k].t0+S.steps[k].cam+S.steps[k].pre+S.steps[k].draw*.999);
  };
  HUD.querySelector('#pvCount').textContent=n+' bước';
  const tk=HUD.querySelector('#pvTicks');
  tk.innerHTML=S.steps.map(s=>'<i class="tk'+(s.role==='kq'?' kq':'')+'" style="left:'+f2(s.t0/S.T*100)+'%"></i>').join('');
  HUD.querySelector('#pvList').classList.toggle('edit',!!S.edit);
  HUD.querySelector('#pvEdit').setAttribute('aria-pressed',String(!!S.edit));
  paintGBar();paintSkip();
}
function afterEdit(k){                    // dựng lại phiên sau khi sửa; k là chỉ số bước hoặc hàm trả về chỉ số
  const edit=ST.edit,sel=ST.sel,anchor=ST.anchor;rebuild();
  if(!ST)return;ST.edit=edit;ST.sel=sel;ST.anchor=anchor;HUD.classList.remove('pv-dragging');fillList();pause();
  const kk=clamp(typeof k==='function'?k():k,0,ST.steps.length-2);
  seek(ST.steps[kk].t0+ST.steps[kk].cam+ST.steps[kk].pre+ST.steps[kk].draw+.01);
}
const depsOk=gs=>{const flat=gs.flat(),pos=new Map(flat.map((id,i)=>[id,i]));return flat.every(id=>AD.refs(AD.byId(id)).every(r=>!pos.has(r)||pos.get(r)<pos.get(id)))};
function editMotion(a,k){
  const S=ST,s=S.steps[k],o=AD.byId(s.owner),m=o&&o.s&&o.s.qm&&o.s.qm[s.mi];if(!m)return;
  if(a==='mdel'){o.s.qm.splice(s.mi,1);if(!o.s.qm.length)delete o.s.qm;dirty=true;return afterEdit(Math.max(0,k-1))}
  if(a==='mdur')m.d=MOT_DUR[(MOT_DUR.indexOf(+m.d||2)+1)%MOT_DUR.length];
  else if(a==='mrate')m.e=RATE_KEYS[(RATE_KEYS.indexOf(m.e||'smooth')+1)%RATE_KEYS.length];
  else if(a==='mtrace')m.tr=m.tr?0:1;
  else return;
  dirty=true;afterEdit(k);previewStep(k);
}
function splitMember(k,mi){               // tách một hình ra khỏi nhóm: đứng riêng ngay sau nhóm (hoặc trước nhóm nếu cần để giữ thứ tự phụ thuộc)
  const S=ST,s=S.steps[k];if(!s.multi||!(mi>=0)||mi>=s.ids.length)return;
  const real=realIdx(S),ri=real.indexOf(k),groups=real.map(i=>S.steps[i].ids.slice()),id=s.ids[mi],rest=s.ids.filter(x=>x!==id);
  const place=at=>{const g=groups.slice();g[ri]=rest;g.splice(at,0,[id]);return g};
  let res=place(ri+1);
  if(!depsOk(res)){res=place(ri);if(!depsOk(res)){note('Không tách được: các hình còn lại trong nhóm dùng hình này');return}}
  res.flat().forEach((x,i)=>{AD.byId(x).s.qo=i});
  const o=AD.byId(id);delete o.s.qw;
  rest.forEach((x,i)=>{const q=AD.byId(x);if(i===0)delete q.s.qw;else q.s.qw=1});
  if(mi===0&&o.s.qe){AD.byId(rest[0]).s.qe=o.s.qe;delete o.s.qe}
  dirty=true;afterEdit(()=>stepOfId(id));
}
function editAction(a,k,li){
  const S=ST,s=S.steps[k];if(S.sel)S.sel.clear();
  if(s.motion)return editMotion(a,k);
  if(a==='cap')return editCaption(k,li);
  if(a==='skip'){for(const id of s.ids)AD.byId(id).s.qk=1;dirty=true;return afterEdit(Math.max(0,k-1))}
  if(a==='split')return splitMember(k,+(li&&li.dataset.m));
  const real=realIdx(S),ri=real.indexOf(k);if(ri<0)return;
  if(a==='with'){
    if(s.multi){for(const id of s.ids.slice(1)){const o=AD.byId(id);if(o&&o.s.qw)delete o.s.qw};dirty=true;return afterEdit(k)}
    if(ri>0){const pid=S.steps[real[ri-1]].ids[0];AD.byId(s.ids[0]).s.qw=1;dirty=true;return afterEdit(()=>stepOfId(pid))}
    return;
  }
  const groups=real.map(i=>S.steps[i].ids.slice()),j=a==='up'?ri-1:ri+1;
  if(j<0||j>=groups.length)return;
  [groups[ri],groups[j]]=[groups[j],groups[ri]];
  if(!depsOk(groups)){note('Không đổi được: bước này dùng đối tượng của bước kia');return}
  groups.flat().forEach((id,i)=>{AD.byId(id).s.qo=i});dirty=true;afterEdit(()=>stepOfId(groups[j][0]));
}
/* ---- tạo chuyển động: kéo các điểm tự do đến vị trí mới ---- */
function startDrag(){
  const S=ST;if(!S||!S.ready||S.drag)return;
  if(!S.edit){note('Bấm "Sắp xếp" rồi nhấn "+ Chuyển động"');return}
  const k=S.k,st=S.steps[k];
  if(st.end||st.motion){note('Chọn một bước dựng (không phải chuyển động) làm điểm xuất phát');return}
  pause();seek(st.t1-.001);
  const V=st.view,set=S.states[k],free=AD.objs().filter(o=>o.t==='P'&&set.has(o.id)&&o.v&&isFinite(o.v[0]));
  if(!free.length){note('Ở bước này chưa có điểm tự do để kéo');return}
  S.drag={k,V,set,free:free.map(o=>o.id),start:new Map(free.map(o=>[o.id,o.a.slice()])),tz:new Set(),id:null};
  HUD.classList.add('pv-dragging');paintDrag();
}
function paintDrag(){
  const S=ST,d=S&&S.drag;if(!d)return;
  Object.assign(AD.view(),d.V);
  AD.cv().innerHTML=renderStrs(d.set,d.V).join('');
  const V=d.V,X=p=>f2(V.ox+p[0]*V.s),Y=p=>f2(V.oy-p[1]*V.s),out=[];
  for(const id of d.free){
    const o=AD.byId(id),a=d.start.get(id),c=o.a,mv=Math.hypot(c[0]-a[0],c[1]-a[1])>1e-6;
    out.push('<circle cx="'+X(c)+'" cy="'+Y(c)+'" r="'+(id===d.id?13:10)+'" fill="none" stroke="var(--ac)" stroke-width="'+(mv?2:1.4)+'" opacity="'+(mv?.9:.45)+'"/>');
    if(mv){out.push('<circle cx="'+X(a)+'" cy="'+Y(a)+'" r="7" fill="none" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="2 3" opacity=".7"/>');out.push('<path d="M'+X(a)+' '+Y(a)+'L'+X(c)+' '+Y(c)+'" stroke="var(--ac)" stroke-width="1.5" stroke-dasharray="5 5" fill="none" opacity=".7"/>')}
  }
  for(const id of d.tz){const o=AD.byId(id);if(o&&o.v)out.push('<circle cx="'+X(o.v)+'" cy="'+Y(o.v)+'" r="10" fill="none" stroke="var(--pen)" stroke-width="2.4"/>')}
  ensureOv().innerHTML=out.join('');
}
function dragPoint(e){                    // điểm gần con trỏ nhất (trong bán kính 20 px)
  const d=ST.drag,r=AD.cv().getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
  let best=null,bd=20;
  for(const o of AD.objs()){if(!d.set.has(o.id)||!AD.isP(o)||!o.v)continue;const dist=Math.hypot(d.V.ox+o.v[0]*d.V.s-px,d.V.oy-o.v[1]*d.V.s-py);if(dist<bd){bd=dist;best=o}}
  return best;
}
function bindDrag(el){
  el.onpointerdown=e=>{
    const d=ST&&ST.drag;if(!d)return;const o=dragPoint(e);if(!o)return;
    if(o.t==='P'){d.id=o.id;try{el.setPointerCapture(e.pointerId)}catch(_){}}
    else{if(d.tz.has(o.id))d.tz.delete(o.id);else d.tz.add(o.id)}           // điểm phụ thuộc: bật/tắt vết
    paintDrag();
  };
  el.onpointermove=e=>{
    const d=ST&&ST.drag;if(!d||d.id==null)return;
    const r=AD.cv().getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
    AD.byId(d.id).a=[(px-d.V.ox)/d.V.s,(d.V.oy-py)/d.V.s];AD.recompute();paintDrag();
  };
  el.onpointerup=el.onpointercancel=()=>{const d=ST&&ST.drag;if(d){d.id=null;paintDrag()}};
}
function finishDrag(ok){
  const S=ST,d=S&&S.drag;if(!d)return;
  const t={};
  for(const id of d.free){const o=AD.byId(id),a=d.start.get(id);if(Math.hypot(o.a[0]-a[0],o.a[1]-a[1])>1e-6)t[id]=[+o.a[0].toFixed(4),+o.a[1].toFixed(4)]}
  for(const id of d.free)AD.byId(id).a=d.start.get(id).slice();
  AD.recompute();
  S.drag=null;HUD.classList.remove('pv-dragging');
  if(!ok||!Object.keys(t).length){if(ok)note('Chưa kéo điểm nào');S.cur=null;seek(S.t);return}
  const st=S.steps[d.k],owner=AD.byId(st.ids[st.ids.length-1]),m={t,d:2,e:'smooth',tr:1};
  if(d.tz.size)m.tz=[...d.tz];
  owner.s.qm=(owner.s.qm||[]).concat([m]);dirty=true;
  const oid=owner.id,mi=owner.s.qm.length-1,find=()=>ST.steps.findIndex(x=>x.motion&&x.owner===oid&&x.mi===mi);
  afterEdit(find);
  setTimeout(()=>{if(ST){const k2=find();if(k2>=0)previewStep(k2)}},0);
}
function editCaption(k,li){
  const s=ST.steps[k],o=AD.byId(s.ids[0]),t=li.querySelector('.t');if(!t)return;
  const inp=document.createElement('input');inp.className='pv-in';inp.value=(o.s&&o.s.qc)||s.title;inp.placeholder='Lời thuyết minh cho bước này';
  t.replaceWith(inp);inp.focus();inp.select();let fin=false;
  const done=save=>{
    if(fin)return;fin=true;
    if(save){const v=inp.value.trim();if(!v||v===s.title){if(o.s.qc){delete o.s.qc;dirty=true}}else{o.s.qc=v;dirty=true}afterEdit(k)}else fillList();
  };
  inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')done(true);else if(e.key==='Escape')done(false)};
  inp.onblur=()=>done(true);
}
let lastK=-2;
function syncHUD(){
  const S=ST;if(!S||!HUD)return;
  const q=id=>HUD.querySelector('#'+id),k=S.k,s=S.steps[k];
  q('pvFill').style.width=f2(S.t/S.T*100)+'%';q('pvKnob').style.left=f2(S.t/S.T*100)+'%';
  q('pvTime').textContent=fmt(S.t)+' / '+fmt(S.T);
  if(k!==lastK){
    lastK=k;paintGBar();
    const done=s.end?'':'<span class="no">'+(k+1)+'/'+(S.steps.length-1)+'</span>';
    const chip='<span class="pv-chip '+(s.role||'')+'">'+(ROLE_NAME[s.role]||'')+'</span>';
    q('pvCap').innerHTML=done+chip+'<span>'+s.title.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span>';
    q('pvNo').textContent=s.end?'':'Bước '+(k+1)+'/'+(S.steps.length-1);
    HUD.querySelectorAll('#pvOl li').forEach(li=>{const i=+li.dataset.k;li.classList.toggle('cur',i===k);li.classList.toggle('done',i<k);li.classList.toggle('todo',i>k)});
    const cur=HUD.querySelector('#pvOl li.cur');if(cur&&cur.scrollIntoView)cur.scrollIntoView({block:'nearest'});
  }
  const pb=q('pvPlay');const ic=S.playing?'pause':'play';if(pb.dataset.ic!==ic){pb.dataset.ic=ic;pb.innerHTML=svg(ic)}
  q('pvEnd').style.display=S.done?'flex':'none';
}

/* ================================== ĐIỀU KHIỂN PHÁT ================================== */
let raf=0,lastNow=0;
function loop(now){
  if(!ST||!ST.playing)return;
  const dt=Math.min(.1,(now-lastNow)/1000);lastNow=now;
  let t=ST.t+dt*ST.speed,stop=null;
  if(ST.stopAt!=null&&t>=ST.stopAt){t=ST.stopAt;stop='step'}
  if(t>=ST.T){t=ST.T;stop='end'}
  show(t);
  if(stop){ST.playing=false;ST.stopAt=null;if(stop==='end'){ST.done=true;HUD._wake()}syncHUD();return}
  raf=requestAnimationFrame(loop);
}
function play(){
  if(!ST)return;
  if(ST.t>=ST.T-1e-3){ST.t=0}
  ST.done=false;ST.playing=true;lastNow=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);HUD._wake();syncHUD();
}
function pause(){if(!ST)return;ST.playing=false;ST.stopAt=null;cancelAnimationFrame(raf);HUD.classList.remove('pv-idle');syncHUD()}
function toggle(){if(!ST)return;ST.playing?pause():play()}
function seek(t){if(!ST)return;ST.done=false;show(t);if(Math.abs(t-ST.T)<1e-3&&!ST.playing){ST.done=true}syncHUD()}
const endOf=k=>{const s=ST.steps[k];return s.t0+s.cam+s.pre+s.draw+.01};
function stepNext(){
  if(!ST)return;const k=locate(ST.t);
  if(k>=ST.steps.length-1){seek(ST.T);return}
  const endk=endOf(k);
  if(ST.t<endk-.02){ST.stopAt=endk;ST.done=false;if(!ST.playing){ST.playing=true;lastNow=performance.now();raf=requestAnimationFrame(loop)}}
  else{const nk=k+1;ST.t=ST.steps[nk].t0;ST.stopAt=nk>=ST.steps.length-1?ST.T:endOf(nk);ST.done=false;ST.playing=true;lastNow=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}
}
function stepPrev(){
  if(!ST)return;pause();const k=locate(ST.t),s=ST.steps[k];
  const inStep=ST.t-s.t0;
  const target=(inStep>s.cam+s.pre+s.draw*.2)?k-1:k-2;
  seek(target<0?0:endOf(target));
}

/* ====================================== MỞ / ĐÓNG ====================================== */
function onKey(e){
  if(!ST)return;
  if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'))return;
  const k=e.key;let h=true;
  if(ST.drag){if(k==='Escape'){e.preventDefault();finishDrag(false)}else if(k==='Enter'){e.preventDefault();finishDrag(true)}return}
  if((e.ctrlKey||e.metaKey)&&(k==='g'||k==='G')){
    e.preventDefault();e.stopImmediatePropagation();
    if(!ST.ready)return;
    if(!ST.edit)note('Bấm "Sắp xếp", tick các bước cần nhóm rồi nhấn Ctrl+G');else if(e.shiftKey)ungroupSel();else groupSel();
    return;
  }
  if(k==='Escape'){if(shareOpen())closeShare();else if(ST.edit&&ST.sel&&ST.sel.size){ST.sel.clear();paintSel()}else if(!e.repeat)close()}
  else if(k===' '||k==='k'||k==='K')toggle();
  else if(k==='ArrowRight'||k==='PageDown'||k==='n'||k==='N')stepNext();
  else if(k==='ArrowLeft'||k==='PageUp'||k==='p'||k==='P')stepPrev();
  else if(k==='Home'){pause();seek(0)}
  else if(k==='End'){pause();seek(ST.T)}
  else if(k==='c'||k==='C')HUD.querySelector('#pvCam').click();
  else if(k==='g'||k==='G')HUD.querySelector('#pvGrid').click();
  else if(k==='l'||k==='L')HUD.querySelector('#pvListBtn').click();
  else if(k==='+'||k==='='||k==='-'){const sel=HUD.querySelector('#pvSpeed'),i=clamp(sel.selectedIndex+(k==='-'?-1:1),0,sel.options.length-1);sel.selectedIndex=i;sel.onchange({target:sel})}
  else h=false;
  if(h){e.preventDefault();e.stopImmediatePropagation()}
  else if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&k.length===1)e.stopImmediatePropagation();
}
let origRender=null,rzObs=null,rzT=0,wasFull=false,enteringFull=false;
function hookRender(on){
  if(on&&!origRender){origRender=window.render;window.render=function(){if(ST&&ST.ready){return}return origRender.apply(this,arguments)}}
  else if(!on&&origRender){window.render=origRender;origRender=null}
}
function applyChrome(){
  const b=HUD.querySelector('#pvCam'),g=HUD.querySelector('#pvGrid'),l=HUD.querySelector('#pvListBtn');
  b.setAttribute('aria-pressed',String(!!settings.cam));l.setAttribute('aria-pressed',String(!!settings.list));
  g.setAttribute('aria-pressed',String(!!(G.grid||G.axes)));
  HUD.querySelector('#pvList').hidden=!(settings.list&&(ST.W>900||ST.listForced));
  HUD.querySelector('#pvSpeed').value=String(settings.speed);
}
function rebuild(){
  if(!ST)return;
  const t=ST.t,was=ST.playing,edit=ST.edit;ST.playing=false;cancelAnimationFrame(raf);
  const doc=ST.doc;
  // dựng lại với kích thước/cài đặt mới nhưng giữ tài liệu gốc đã lưu
  restoreDoc(doc);const keep=doc;
  const ns=prepare();
  if(!ns){close();return}
  ST.doc=keep;ST.edit=edit;lastK=-2;fillList();applyChrome();
  show(Math.min(t,ST.T));if(was)play();
}
function open(){
  if(ST)return;
  if(!AD.plane()){try{toast('Trình chiếu chỉ dùng cho Hình phẳng')}catch(_){}return}
  if(!AD.objs().some(o=>o.v&&o.s.sh!==0)){try{toast('Chưa có hình để trình chiếu')}catch(_){}return}
  buildHUD();
  wasFull=AD.isFull();enteringFull=true;
  document.documentElement.classList.add('presenting');
  AD.fullOn();
  HUD.hidden=false;
  HUD.querySelector('#pvBar').style.visibility='hidden';
  let ld=HUD.querySelector('.pv-loading');if(!ld){ld=document.createElement('div');ld.className='pv-loading';ld.textContent='Đang chuẩn bị trình chiếu…';HUD.appendChild(ld)}ld.hidden=false;
  const go=()=>{
    if(!document.documentElement.classList.contains('presenting'))return;
    hookRender(true);
    const s=prepare();
    ld.hidden=true;HUD.querySelector('#pvBar').style.visibility='';
    if(!s){hookRender(false);document.documentElement.classList.remove('presenting');HUD.hidden=true;if(!wasFull)AD.fullOff();AD.rerender();try{toast('Chưa có hình để trình chiếu')}catch(_){}return}
    enteringFull=false;lastK=-2;fillList();applyChrome();
    addEventListener('keydown',onKey,true);
    rzObs=new ResizeObserver(()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(!ST||!ST.ready||enteringFull)return;const r=AD.cv().getBoundingClientRect();if(Math.abs(r.width-ST.W)>6||Math.abs(r.height-ST.H)>6)rebuild()},280)});
    rzObs.observe(AD.cv());
    document.addEventListener('fullscreenchange',onFs);
    show(0);play();
  };
  // đợi khung vẽ ổn định kích thước (vào toàn màn hình mất một lúc)
  let tries=0,last='';
  const wait=()=>{
    const r=AD.cv().getBoundingClientRect(),key=Math.round(r.width)+'x'+Math.round(r.height);
    if(key===last||tries++>14){setTimeout(go,60)}else{last=key;setTimeout(wait,70)}
  };
  setTimeout(wait,160);
}
function onFs(){if(!document.fullscreenElement&&ST&&!enteringFull&&!wasFull)close(true)}
function close(fromFs){
  if(!ST)return;
  const doc=ST.doc;pause();closeShare();
  if(ST.drag){ST.drag=null;HUD.classList.remove('pv-dragging')}
  ST.ready=false;
  removeEventListener('keydown',onKey,true);
  document.removeEventListener('fullscreenchange',onFs);
  if(rzObs){rzObs.disconnect();rzObs=null}
  hookRender(false);
  restoreDoc(doc);
  ST=null;
  document.documentElement.classList.remove('presenting');
  if(dirty){dirty=false;try{commit()}catch(_){}try{toast('Đã lưu thứ tự trình chiếu cùng hình')}catch(_){}}
  if(HUD){HUD.hidden=true;HUD.classList.remove('pv-idle')}
  if(!wasFull&&!fromFs)AD.fullOff();
  AD.rerender();
  setTimeout(AD.rerender,300);
}

/* ================================ CHIA SẺ ================================ */
const b64u={
  enc(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')},
  dec(t){t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
};
async function streamBytes(u8,Ctor,fmt){const s=new Ctor(fmt),w=s.writable.getWriter();w.write(u8);w.close();return new Uint8Array(await new Response(s.readable).arrayBuffer())}
async function packFigure(json){            // '1.' nén deflate-raw, '0.' không nén
  const raw=new TextEncoder().encode(json);
  if(typeof CompressionStream==='function'){try{return'1.'+b64u.enc(await streamBytes(raw,CompressionStream,'deflate-raw'))}catch(_){}}
  return'0.'+b64u.enc(raw);
}
async function unpackFigure(tok){
  const i=tok.indexOf('.');if(i<1)throw new Error('khuôn dạng không đúng');
  const u8=b64u.dec(tok.slice(i+1));
  if(tok.slice(0,i)==='1'){if(typeof DecompressionStream!=='function')throw new Error('trình duyệt chưa hỗ trợ giải nén');return new TextDecoder().decode(await streamBytes(u8,DecompressionStream,'deflate-raw'))}
  return new TextDecoder().decode(u8);
}
const shareStatus=t=>{const e=HUD&&HUD.querySelector('#pvShSt');if(e)e.textContent=t||''};
const shareOpen=()=>!!(HUD&&HUD.querySelector('#pvMenu').classList.contains('open'));
function closeShare(){if(!HUD)return;HUD.querySelector('#pvMenu').classList.remove('open');HUD.querySelector('#pvShare').setAttribute('aria-expanded','false')}
function toggleShare(){
  const m=HUD.querySelector('#pvMenu'),on=!m.classList.contains('open');
  if(on)pause();
  m.classList.toggle('open',on);HUD.querySelector('#pvShare').setAttribute('aria-expanded',String(on));shareStatus('');
}
async function copyText(t){
  try{await navigator.clipboard.writeText(t);return true}catch(_){}
  try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;left:-999px;top:0';document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();return ok}catch(_){return false}
}
const pageBase=()=>location.href.split('#')[0].split('?')[0];
async function shareLink(){
  try{
    shareStatus('Đang tạo liên kết…');
    const url=pageBase()+'#gsp='+await packFigure(AD.snapshot());
    const ok=await copyText(url),n=url.length.toLocaleString('vi-VN');
    let m=ok?'Đã sao chép liên kết ('+n+' ký tự).':'Chưa sao chép được tự động ('+n+' ký tự).';
    if(url.length>6000)m+=' Liên kết dài, một số ứng dụng nhắn tin có thể cắt bớt; nên dùng tệp HTML.';
    if(location.protocol==='file:')m+=' Trang đang mở từ tệp cục bộ nên liên kết chỉ dùng được trên máy này.';
    shareStatus(m);
    if(!ok)window.prompt('Sao chép liên kết này:',url);
  }catch(e){shareStatus('Không tạo được liên kết: '+(e&&e.message||e))}
}
async function buildStandalone(json){
  const base=new URL(pageBase());
  const get=async(u,bin)=>{const r=await fetch(new URL(u,base),{cache:'no-cache'});if(!r.ok)throw new Error('không tải được '+u+' ('+r.status+')');return bin?r.blob():r.text()};
  const toData=b=>new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(b)});
  const local=u=>!!u&&!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u);
  const doc=new DOMParser().parseFromString(await get(base.href),'text/html');
  for(const l of [...doc.querySelectorAll('link[rel~="stylesheet"]')]){      // CSS: nhúng, kèm phông chữ cục bộ
    const h=l.getAttribute('href');if(!local(h)){l.remove();continue}
    const cu=new URL(h,base);let css=await get(cu.href);
    const refs=[...new Set([...css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map(m=>m[2]).filter(local))];
    for(const u of refs){try{css=css.split(u).join(await toData(await get(new URL(u,cu).href,true)))}catch(_){}}
    const st=doc.createElement('style');st.textContent=css;l.replaceWith(st);
  }
  doc.querySelectorAll('link[rel="manifest"],link[rel="apple-touch-icon"],link[rel="preconnect"],link[rel="dns-prefetch"]').forEach(e=>e.remove());
  const ic=doc.querySelector('link[rel="icon"]');
  if(ic){const h=ic.getAttribute('href');if(local(h)){try{ic.setAttribute('href',await toData(await get(h,true)))}catch(_){ic.remove()}}}
  const safe=c=>c.replace(/<\/(script)/gi,'<\\/$1'),tail=[];
  for(const s of [...doc.querySelectorAll('script[src]')]){                    // JS: nhúng nguyên văn, giữ thứ tự
    const h=s.getAttribute('src');if(!local(h)){s.remove();continue}
    const n=doc.createElement('script');n.textContent=safe(await get(h));
    if(s.hasAttribute('defer')||s.hasAttribute('async')){tail.push(n);s.remove()}else s.replaceWith(n);
  }
  const hide=doc.createElement('style');hide.id='gs-boot';hide.textContent='body{visibility:hidden}';doc.head.appendChild(hide);
  const boot=doc.createElement('script');
  boot.textContent='window.__GS_SHARED='+JSON.stringify(json).replace(/</g,'\\u003c')+';setTimeout(function(){var e=document.getElementById("gs-boot");if(e)e.remove()},6000);';
  doc.body.append(boot,...tail);
  return'<!DOCTYPE html>\n'+doc.documentElement.outerHTML;
}
async function shareFile(){
  const btn=HUD.querySelector('#pvShFile');
  try{
    btn.disabled=true;shareStatus('Đang đóng gói tệp HTML…');
    const blob=new Blob([await buildStandalone(AD.snapshot())],{type:'text/html;charset=utf-8'}),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='geometry-studio-trinh-chieu.html';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    shareStatus('Đã tạo tệp ('+Math.round(blob.size/1024).toLocaleString('vi-VN')+' KB). Mở tệp bằng trình duyệt để xem lại trình chiếu.');
  }catch(e){shareStatus('Không tạo được tệp: '+(e&&e.message||e)+(location.protocol==='file:'?' (hãy mở trang qua http hoặc https, không mở trực tiếp từ tệp).':''))}
  finally{btn.disabled=false}
}
/* mở hình được chia sẻ: liên kết có #gsp=… hoặc tệp HTML độc lập (window.__GS_SHARED) */
const unhideBoot=()=>{const e=document.getElementById('gs-boot');if(e)e.remove()};
async function bootShared(){
  let json=typeof window.__GS_SHARED==='string'?window.__GS_SHARED:null;
  try{if(!json){const m=/^#gsp=(.+)$/.exec(location.hash||'');if(m)json=await unpackFigure(m[1])}}
  catch(e){unhideBoot();try{toast('Không đọc được liên kết trình chiếu ('+(e&&e.message||e)+')')}catch(_){}return}
  if(!json){unhideBoot();return}
  try{
    if(typeof GS_CUR!=='undefined'&&GS_CUR!=='plane'&&typeof showModule==='function')showModule('plane',false);
    AD.loadJSON(json);
    const ids=new Set(AD.objs().filter(o=>o.v&&o.s.sh!==0).map(o=>o.id)),bb=bboxOf(ids,false,null),r=AD.cv().getBoundingClientRect();
    if(bb&&r.width>100&&r.height>100)Object.assign(AD.view(),fitView(bb,{x0:20,y0:20,x1:r.width-20,y1:r.height-20},24,260));
    AD.rerender();
  }catch(e){unhideBoot();try{toast('Hình trong liên kết không hợp lệ')}catch(_){}return}
  open();unhideBoot();
}
if(typeof window.__GS_SHARED==='string'||/^#gsp=/.test(location.hash||'')){
  if(!document.getElementById('gs-boot')){const s=document.createElement('style');s.id='gs-boot';s.textContent='body{visibility:hidden}';document.head.appendChild(s);setTimeout(unhideBoot,6000)}
  const go=()=>setTimeout(bootShared,80);
  if(document.readyState==='complete')go();else addEventListener('load',go,{once:true});
}

/* ================================ NÚT TRÌNH CHIẾU ================================ */
function addButton(){
  const ta=document.querySelector('.top-actions');if(!ta||$('#presentBtn'))return;
  try{if(typeof ICONS!=='undefined'&&!ICONS.present)ICONS.present='<rect x="3.5" y="4.5" width="17" height="11.5" rx="2"/><path d="M10 8.2v4.1l3.6-2.05z" fill="currentColor"/><path d="M8 20h8M12 16v4"/>'}catch(_){}
  const b=document.createElement('button');b.id='presentBtn';b.className='ib';b.title='Trình chiếu: xem lại quy trình dựng hình';b.setAttribute('aria-label','Trình chiếu: xem lại quy trình dựng hình');
  b.innerHTML=(typeof icon==='function'?icon('present'):'');
  const before=$('#fullBtn')||$('#thm');ta.insertBefore(b,before);
  b.onclick=()=>open();
}
addButton();

window.GSPresent={
  open,close,play,pause,toggle,seek,
  next:stepNext,prev:stepPrev,
  get state(){return ST},
  steps:()=>ST?ST.steps.map(s=>({ids:s.ids,type:s.type,title:s.title,role:s.role,ghost:s.ghost,t0:s.t0,t1:s.t1})):null,
  settings
};
})();
