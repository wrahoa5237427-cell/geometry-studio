# ===== Phần 10 (v9): quy hoạch tuyến tính — đỉnh miền nghiệm O,A,B,C,D (sống), tô miền nghiệm tuỳ màu, chỉ vẽ cạnh, nhãn đường biên =====
LP_BLOCK = r'''
function plen(L){let s=0;for(let i=0;i+1<L.length;i++)s+=Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1]);return s}
function polyAt(L,t){const tot=plen(L);let d=tot*Math.max(0,Math.min(1,t));for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1],s=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<=s||i+2>=L.length){const k=s?Math.min(1,d/s):0;return{p:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],tg:[(b[0]-a[0])/(s||1),(b[1]-a[1])/(s||1)]}}d-=s}return null}
// cắt đoạn PQ theo đa giác lồi (Cyrus–Beck)
function clipSegPoly(P,Q,poly){let t0=0,t1=1,ar=0;const d=[Q[0]-P[0],Q[1]-P[1]];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];ar+=a[0]*b[1]-b[0]*a[1]}const sg=ar>=0?1:-1;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],nx=-(b[1]-a[1])*sg,ny=(b[0]-a[0])*sg,num=nx*(P[0]-a[0])+ny*(P[1]-a[1]),den=nx*d[0]+ny*d[1];
  if(Math.abs(den)<1e-12){if(num<-1e-9)return null;continue}const t=-num/den;if(den>0){if(t>t0)t0=t}else{if(t<t1)t1=t}if(t0>t1+1e-12)return null}
 return[[P[0]+d[0]*t0,P[1]+d[1]*t0],[P[0]+d[0]*t1,P[1]+d[1]*t1]]}
// chế độ "chỉ vẽ cạnh miền nghiệm": mỗi đường biên bậc nhất chỉ còn đoạn nằm trên miền nghiệm của hệ
function edgeLines(o,bx,lines){if(!(G.sol&&G.sold&&o.t==='Ineq'&&o.v&&o.v.k==='half'))return lines;const sp=solPoly(bx);if(sp.length<3)return[];const out=[];for(const L of lines){if(L.length<2)continue;const c=clipSegPoly(L[0],L[L.length-1],sp);if(c&&plen(c)>1e-9)out.push(c)}return out}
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
function lpPreset(){for(const o of objs)if(o.t==='Ineq')o.s.fm='none';G.sol=1;G.solc='#808080';G.solo=.2;G.sole=0;G.sold=1;recompute();commit();syncSet()}
function lpInput(s0){if(!/^\s*(?:Vertices|Vertex|Đỉnh|Dinh)\s*\(\s*\)\s*$/i.test(s0))return null;if(!ivertList().length)throw new Error('Chưa có miền nghiệm bị chặn: hãy nhập các bất phương trình bậc nhất, ví dụ x+y<=9');addSolVerts();const iv=objs.filter(o=>o.t==='IVert');return iv[iv.length-1]}
// kiểu điểm: tô đặc / rỗng (mặc định: điểm tự do và điểm trên đường đặc, điểm dựng ra rỗng; đỉnh miền nghiệm đặc) và hình dạng
function ptSolid(o){const p=o.s.pf;return p==='solid'?true:p==='hollow'?false:(o.t==='P'||o.t==='On'||o.t==='IVert')}
function ptSvg(sh,x,y,R,fill,stroke,sw){x=+x;y=+y;const f=n=>n.toFixed(2),a=`fill="${fill}" stroke="${stroke}" stroke-width="${sw}"`;
 if(sh==='square')return`<rect x="${f(x-R)}" y="${f(y-R)}" width="${f(2*R)}" height="${f(2*R)}" ${a}/>`;
 if(sh==='diamond'){const r=R*1.3;return`<path d="M${f(x-r)} ${f(y)}L${f(x)} ${f(y-r)}L${f(x+r)} ${f(y)}L${f(x)} ${f(y+r)}Z" ${a}/>`}
 if(sh==='cross'||sh==='plus'){const r=R*1.3,d=sh==='cross'?`M${f(x-r)} ${f(y-r)}L${f(x+r)} ${f(y+r)}M${f(x-r)} ${f(y+r)}L${f(x+r)} ${f(y-r)}`:`M${f(x-r)} ${f(y)}H${f(x+r)}M${f(x)} ${f(y-r)}V${f(y+r)}`;return`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${Math.max(1.8,+sw||0)}" stroke-linecap="round"/>`}
 return`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" ${a}/>`}
function ptTikz(o,r){const sh=o.s.psh||'circle',n=o.n,R=+r,q=x=>(+x.toFixed(4))+'pt';
 if(sh==='square')return` ++(-${q(R)},-${q(R)}) rectangle ++(${q(2*R)},${q(2*R)}) (${n})`;
 if(sh==='diamond'){const d=R*1.3;return` ++(-${q(d)},0pt) -- ++(${q(d)},${q(d)}) -- ++(${q(d)},-${q(d)}) -- ++(-${q(d)},-${q(d)}) -- cycle (${n})`}
 if(sh==='cross'){const d=R*1.3;return` ++(-${q(d)},-${q(d)}) -- ++(${q(2*d)},${q(2*d)}) (${n}) ++(-${q(d)},${q(d)}) -- ++(${q(2*d)},-${q(2*d)}) (${n})`}
 if(sh==='plus'){const d=R*1.3;return` ++(-${q(d)},0pt) -- ++(${q(2*d)},0pt) (${n}) ++(0pt,-${q(d)}) -- ++(0pt,${q(2*d)}) (${n})`}
 return` circle (${q(R)})`}
// nếu đã có điểm tên O đặt ở gốc toạ độ và đang hiện nhãn thì không ghi thêm chữ O của trục
const orgNamed=()=>objs.some(o=>isP(o)&&o.n==='O'&&o.v&&Math.abs(o.v[0])<1e-9&&Math.abs(o.v[1])<1e-9&&o.s.sh!==0&&lab(o));
let LPINIT=0;
function lpInit(){if(LPINIT)return;LPINIT=1;document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-tzstep]');if(!b)return;const v=+b.dataset.tzstep;TZ.xs=v;TZ.ys=v;tzSave();tzBuild();tzSched();syncSet();render()});
 document.addEventListener('input',e=>{const t=e.target;if(t&&t.dataset&&t.dataset.tzs){const v=+t.value;TZ[t.dataset.tzs]=Number.isFinite(v)&&v>0?v:0;tzSave();render();try{tzSched()}catch(_){}}});
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-act="ivert"],[data-act="lppreset"]');if(!b)return;
 if(b.dataset.act==='ivert'){if(!ivertList().length){const m=document.getElementById('vmsg');if(m)m.textContent='Chưa có miền nghiệm bị chặn (cần ít nhất hai bất phương trình bậc nhất cắt nhau).';return}addSolVerts();commit()}
 else{lpPreset();const m=document.getElementById('vmsg');if(m)m.textContent='Đã tô xám miền nghiệm, chỉ vẽ cạnh. Dùng công cụ Điểm bấm vào các đỉnh để lấy giao điểm.';return}
 const m=document.getElementById('vmsg');if(m)m.textContent='Đỉnh: '+objs.filter(o=>o.t==='IVert'&&o.v).map(o=>o.n+'('+(+o.v[0].toFixed(3))+'; '+(+o.v[1].toFixed(3))+')').join(', ')})}
'''

def apply(P, PF=None):
    P.rep('/*GRAPH-V9-END*/', LP_BLOCK + '/*GRAPH-V9-END*/', 'chèn lõi quy hoạch tuyến tính')
    P.rep("'SL','RefC','FPt'];", "'SL','RefC','FPt','IVert'];", 'PK: IVert')
    P.rep("const recompute=()=>{FNGEN++;for(const o of objs)o.v=comp(o)};", "const recompute=()=>{envGen();for(const o of objs)if(o.t!=='IVert')o.v=comp(o);for(const o of objs)if(o.t==='IVert')o.v=comp(o);envGen()};", 'recompute: đỉnh miền nghiệm tính sau cùng, thế hệ môi trường')
    P.rep("case'FCalc':{const f=byId(A[0]);", "case'IVert':{const q=ivertList()[A[0]];if(q)v=[q[0],q[1]];break}\n case'FCalc':{const f=byId(A[0]);", 'comp0: IVert')
    P.rep("FCalc:1,ALine:1,Check:0}", "FCalc:1,ALine:1,IVert:0,Check:0}", 'NR: IVert')
    P.rep("FCalc:'Tích phân / giới hạn',ALine:'Tiệm cận',", "FCalc:'Tích phân / giới hạn',ALine:'Tiệm cận',IVert:'Đỉnh miền nghiệm',", 'TN: IVert')
    P.rep("if(o.t=='FCalc')return fcDefn(o,nn);", "if(o.t=='IVert')return NB+'Đỉnh '+(a[0]+1)+' của miền nghiệm';if(o.t=='FCalc')return NB+fcDefn(o,nn);", 'defn: IVert, FCalc có tên')
    P.rep("a=o.a,f=x=>(+x).toFixed(G.dec);if(o.t=='TanF')return'Tangent('", "a=o.a,f=x=>(+x).toFixed(G.dec),NB=`<b>${esc(o.n)}</b> = `;if(o.t=='TanF')return NB+'Tangent('", 'defn: tên cho Tangent')
    P.rep("if(o.t=='ALine')return'Asymptote('", "if(o.t=='ALine')return NB+'Asymptote('", 'defn: tên cho Asymptote')
    P.rep("if(o.t=='FPt'&&a[4]=='yint')return'Intersect('", "if(o.t=='FPt'&&a[4]=='yint')return NB+'Intersect('", 'defn: tên cho giao điểm trục')
    P.rep("if(o.t=='FPt'&&a[4]=='cross')return'Intersect('", "if(o.t=='FPt'&&a[4]=='cross')return NB+'Intersect('", 'defn: tên cho giao điểm hàm')
    P.rep(r"""FCalc:()=>fcDefn(o,N).replace(/\binf\b/,'Infinity'),""", r"""IVert:()=>o.v?`(${+o.v[0].toFixed(6)}, ${+o.v[1].toFixed(6)})`:'(0, 0)',
FCalc:()=>fcDefn(o,N).replace(/\binf\b/,'Infinity'),""", 'GeoGebra: IVert')
    P.rep("const ca1=calcInput(s);if(ca1)return ca1;", "const lp1=lpInput(s);if(lp1)return lp1;const ca1=calcInput(s);if(ca1)return ca1;", 'runInput: Vertices()')
    # tô miền nghiệm của hệ: màu / độ đậm / viền tuỳ chỉnh, cả trên màn hình lẫn TikZ
    P.rep('fill="#15803d" fill-opacity=".16" stroke="none"/>', 'fill="${G.solc||\'#15803d\'}" fill-opacity="${G.solo??.16}" stroke="${G.sole?\'var(--ink)\':\'none\'}" stroke-width="1.6" stroke-linejoin="round"/>', 'miền nghiệm hệ: màu, viền')
    P.rep("${BS}fill[color=green!50!black, fill opacity=0.16]", "${BS}${G.sole?'filldraw':'fill'}[color=${solTikz()}, fill opacity=${G.solo??.16}${G.sole?', draw=gsInk, line width=0.45pt':''}]", 'TikZ: miền nghiệm hệ')
    # bảng "Trang vẽ": các ô mới
    P.rep('aria-label="Tô miền nghiệm của hệ">`)', r'''aria-label="Tô miền nghiệm của hệ">`)
 +fld('Màu, độ đậm miền nghiệm','',`<span style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><input type="color" data-g="solc" value="${G.solc||'#15803d'}" aria-label="Màu miền nghiệm"><input type="range" data-g="solo" min="0.05" max="0.9" step="0.01" value="${G.solo??.16}" aria-label="Độ đậm miền nghiệm" style="width:72px;min-width:0"></span>`)
 +fld('Viền miền nghiệm','',`<input type="checkbox" data-g="sole" ${G.sole?'checked':''} aria-label="Viền miền nghiệm">`)
 +fld('Chỉ vẽ cạnh miền nghiệm','',`<input type="checkbox" data-g="sold" ${G.sold?'checked':''} aria-label="Chỉ vẽ cạnh miền nghiệm">`)
 +fld('Kiểu quy hoạch tuyến tính','',`<button class="sm" type="button" data-act="lppreset" style="white-space:nowrap" title="Tô xám miền nghiệm, chỉ vẽ cạnh, bỏ gạch, thêm đỉnh O, A, B…">Áp dụng kiểu sách</button>`)
 +`<div id="vmsg" style="color:var(--mu);font-size:12px;margin:-2px 0 8px"></div>`''', 'Trang vẽ: ô miền nghiệm, đỉnh, kiểu quy hoạch tuyến tính')
    P.rep("G[k]=t.type=='checkbox'?+t.checked:+t.value;", "G[k]=t.type=='checkbox'?+t.checked:(t.type=='color'?t.value:+t.value);", 'Trang vẽ: ô màu')
    # lưu cài đặt miền nghiệm cùng tệp JSON / hoàn tác
    P.rep("const snap=()=>JSON.stringify({nid,objs:", "const snap=()=>JSON.stringify({nid,g:{sol:G.sol,solc:G.solc,solo:G.solo,sole:G.sole,sold:G.sold,vo:G.vo},objs:", 'snap: cài đặt miền nghiệm')
    P.rep("function load(j){const d=JSON.parse(j);nid=d.nid;objs=d.objs;recompute();", "function load(j){const d=JSON.parse(j);nid=d.nid;objs=d.objs;if(d.g){for(const k of['sol','solc','solo','sole','sold','vo']){if(d.g[k]!==undefined&&d.g[k]!==null)G[k]=d.g[k];else delete G[k]}try{$('#set').innerHTML=setHTML()}catch(_){}}recompute();", 'load: cài đặt miền nghiệm')
    # kiểu điểm (đặc/rỗng, hình dạng) trên màn hình, bản xem trước và TikZ
    P.rep("R=(o.s.sz??3.8)*PS,free=o.t=='P'||o.t=='On';", "R=(o.s.sz??3.8)*PS,free=ptSolid(o),shp=o.s.psh||'circle';", 'điểm: tô đặc/rỗng')
    P.rep('h+=`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="${free?col(o):pp}" stroke="${col(o)}" stroke-width="${free?0:1.6*LWS}"/>`;', 'h+=ptSvg(shp,f(x),f(y),R,free?col(o):pp,col(o),free?0:1.6*LWS);', 'điểm: hình dạng')
    P.rep("else if(isP(o)){const f=o.t=='P'||o.t=='On';B.push(", "else if(isP(o)){const f=ptSolid(o);B.push(", 'TikZ cũ: điểm đặc')
    P.rep("const fr=o.t=='P'||o.t=='On',lo=o.s.lo,", "const fr=ptSolid(o),lo=o.s.lo,", 'TikZ: điểm đặc')
    P.rep("(${o.n}) circle (${F((o.s.sz??3.8)*.34*op.pt*K)}pt)${att?", "(${o.n})${ptTikz(o,F((o.s.sz??3.8)*.34*op.pt*K))}${att?", 'TikZ: hình dạng điểm')
    P.rep("if(isP(o)&&lab(o))h+=lmRow(o);", r"""if(isP(o)&&lab(o))h+=lmRow(o);
 if(isP(o))h+=fld('Kiểu điểm','',`<select data-k="psh" aria-label="Hình dạng điểm">${[['circle','Tròn'],['square','Vuông'],['diamond','Thoi'],['cross','Dấu ×'],['plus','Dấu +']].map(([v,l])=>`<option value="${v}"${(s.psh||'circle')==v?' selected':''}>${l}</option>`).join('')}</select><select data-k="pf" aria-label="Tô điểm">${[['auto','Theo loại điểm'],['solid','Tô đặc'],['hollow','Rỗng']].map(([v,l])=>`<option value="${v}"${(s.pf||'auto')==v?' selected':''}>${l}</option>`).join('')}</select>`);""", 'bảng thuộc tính: kiểu điểm')
    # chữ O của trục không lặp với điểm tên O
    P.rep("if(op.anm&&A.org)out.push(", "if(op.anm&&A.org&&!orgNamed())out.push(", 'TikZ: bỏ chữ O trục khi có điểm O')
    P.rep("if(A.org)t+=tx('O',", "if(A.org&&!orgNamed())t+=tx('O',", 'xem trước: bỏ chữ O trục khi có điểm O')
    P.rep("if(ax>=0&&ax<=W&&ay>=0&&ay<=H)o+=T('O',ax-6,ay+sz+3,'end');", "if(ax>=0&&ax<=W&&ay>=0&&ay<=H&&!orgNamed())o+=T('O',ax-6,ay+sz+3,'end');", 'màn hình: bỏ chữ O trục khi có điểm O')
