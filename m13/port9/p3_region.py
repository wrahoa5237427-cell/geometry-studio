# ===== Phần 3 (v9): vẽ bất phương trình / phương trình ẩn tổng quát, kiểu tô giống GeoGebra, bảng thuộc tính =====
REGION_BLOCK = r"""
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
function ineqSvg(o,bx,X,Y,f,color,w,dsh,sel,ex){const rc=cv.getBoundingClientRect(),rg=regionOf(o,bx,rc.width,rc.height),s=o.s,fm=s.fm||(o.t=='Ineq'?'hatch':'none'),lop=s.lop??1,path=P=>'M'+P.map(q=>f(X(q[0]))+' '+f(Y(q[1]))).join('L');let out='';
 if(o.t=='Ineq'&&fm!='none'&&rg.polys.length){const d=rg.polys.map(P=>path(P)+'Z').join('');
  if(fm=='solid')out+=`<g opacity="${s.fo??.25}"><path d="${d}" fill="${color}" stroke="${color}" stroke-width=".8" shape-rendering="crispEdges"/></g>`;
  else{const Z=ex&&PV?PV.Z:0,hs=+(s.hs??1.4),sp=Math.max(3,Z?hs*Z/10:hs*5.4),id='pt'+o.id+(ex?'p':''),lw=Z?Math.max(.7,.04*Z):Math.max(.8,(s.hw??1));
   out+=`<defs>${patSvg(id,fm,color,sp,lw,s.ha,s.sy)}</defs><path d="${d}" fill="url(#${id})" stroke="none" shape-rendering="crispEdges"/>`}}
 const bd=edgeLines(o,bx,rg.lines).map(path).join('');
 if(bd){if(sel)out+=`<path d="${bd}" fill="none" stroke="var(--ac)" stroke-width="${f(w+7)}" opacity=".25" stroke-linecap="round" stroke-linejoin="round"/>`;
  out+=`<path d="${bd}" fill="none" stroke="${color}" stroke-width="${f(w)}"${dsh} stroke-opacity="${lop}" stroke-linecap="round" stroke-linejoin="round"/>`}
 if(lab(o)&&rg.lines.length){const el=edgeLines(o,bx,rg.lines),L=(el.length?el:rg.lines).reduce((a,c)=>plen(c)>plen(a)?c:a,[]);if(L.length>1){const q=polyAt(L.map(p=>[X(p[0]),Y(p[1])]),s.lp??.5);if(q){let nx=-q.tg[1],ny=q.tg[0];if(ny>1e-9||(Math.abs(ny)<1e-9&&nx<0)){nx=-nx;ny=-ny}const off=s.lo??12;out+=`<text class="t" x="${f(q.p[0]+nx*off)}" y="${f(q.p[1]+ny*off)}" text-anchor="middle" dominant-baseline="middle" fill="${color}" style="font-size:${G.fs}px">${lblSvg(s.lt||o.n)}</text>`}}}
 if(o.t=='Ineq'&&s.xa&&rg.ints)for(const[a,b]of rg.ints){const y0=Y(0);out+=`<path d="M${f(X(a))} ${f(y0)}H${f(X(b))}" stroke="${color}" stroke-width="${f(w*2.6)}" stroke-opacity="${lop}" fill="none"/>`}
 return out}
function iqPatPicker(o){const s=o.s,cur=s.fm||'hatch',col=s.c||'#1d4ed8',sw=(k,t)=>`<button type="button" class="patb${cur==k?' on':''}" data-patk="${k}" title="${t}"><svg width="30" height="22" viewBox="0 0 30 22"><defs>${patSvg('ps'+k,k,col,6,1)}</defs><rect width="30" height="22" fill="url(#ps${k})"/></svg></button>`;
 return`<div class="patrow"><button type="button" class="patb${cur=='none'?' on':''}" data-patk="none" title="Không tô">∅</button><button type="button" class="patb${cur=='solid'?' on':''}" data-patk="solid" title="Tô màu nhạt"><svg width="30" height="22"><rect width="30" height="22" fill="${col}" fill-opacity=".3"/></svg></button>${PATS.map(([k,t])=>sw(k,t)).join('')}</div>`}
function ineqPropsHTML(o){const s=o.s,fm=s.fm||(o.t=='Ineq'?'hatch':'none'),isI=o.t=='Ineq',hv=o.v&&(o.v.k=='xset'||(o.v.k=='half'&&Math.abs(o.v.b)<1e-12));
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
function ineqTikz(o,b,u,op,RG,A,P,F,st,C,BS,NL){const s=o.s,fm=s.fm||(o.t=='Ineq'?'hatch':'none'),cc=C(o),rg=regionOf(o,b,Math.round((b.x1-b.x0)*u*37.8),Math.round((b.y1-b.y0)*u*37.8),u);
 if(o.t=='Ineq'){const fp=rg.polys.filter(q=>q.length>=3);if(fp.length&&fm!='none'){let path,eo='',bp=fp.flat();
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
"""

INIT_BLOCK = r"""
/*GRAPH-V9-INIT*/
$('#props').addEventListener('click',e=>{const pb=e.target.closest('[data-patk]');if(pb){const o=byId(sel);if(o){o.s.fm=pb.dataset.patk;commitKeep();refresh()}return}
 const b=e.target.closest('[data-fnact],[data-ineqact]');if(!b)return;const o=byId(sel);if(!o)return;
 if(b.dataset.fnact=='axes'&&o.t=='Fn'){const n=fnAxisPoints(o);commit();const m=$('#fnmsg');if(m)m.textContent=n?'Đã thêm '+n+' điểm.':'Không có giao điểm mới trong khung nhìn.'}
 else if(b.dataset.ineqact=='verts'){const vs=ineqVerts();let n=0;for(const[x,y]of vs)if(!objs.some(p=>p.t=='P'&&p.v&&Math.hypot(p.v[0]-x,p.v[1]-y)<1e-7)){mk('P',[+x.toFixed(10),+y.toFixed(10)]);n++}
  commit();const m=$('#iqmsg');if(m)m.textContent=vs.length?'Miền nghiệm có '+vs.length+' đỉnh'+(n?'; đã thêm '+n+' điểm.':' (đã có sẵn).'):'Không có đỉnh (miền rỗng hoặc không bị chặn).'}});
"""

def apply(P, PF=None):
    P.rep("case'Fn':v={ok:1};break;", "case'Fn':v={ok:1};break;case'Ineq':case'Impl':v=ineqShape(o);break;", 'comp0: Ineq, Impl')
    P.rep("FPt:1,Fn:0,Check:0}", "FPt:1,Fn:0,Ineq:0,Impl:0,Check:0}", 'NR: Ineq, Impl')
    P.rep("Fn:'Hàm số',FPt:'Điểm đặc biệt của hàm',", "Fn:'Hàm số',Ineq:'Bất phương trình',Impl:'Phương trình ẩn',FPt:'Điểm đặc biệt của hàm',", 'TN: Ineq, Impl')
    P.rep("['fn','Hàm số'],", "['fn','Hàm số'],['ineq','Bất phương trình'],['impl','Phương trình ẩn'],", 'CATS')
    P.rep("o.t=='Fn'?'fn':'num'", "o.t=='Fn'?'fn':o.t=='Ineq'?'ineq':o.t=='Impl'?'impl':'num'", 'catOf')
    P.rep("if(o.t=='Fn')return renderTex(o.n+'(x)='+o.a[0]);", "if(o.t=='Fn')return renderTex(o.n+'('+(o.s.av||'x')+')='+o.a[0]+(o.s.dom?',\\\\;'+o.s.dom:''));if(o.t=='Ineq'||o.t=='Impl')return renderTex(o.a[0]+o.a[1]+o.a[2]);", 'valOf: Fn đổi biến, Ineq, Impl')
    P.rep("if(['Expr','Slider','Fn','Check'].includes(o.t))return `<b>${esc(o.n)}</b>`;", "if(['Expr','Slider','Fn','Ineq','Impl','Check'].includes(o.t))return `<b>${esc(o.n)}</b>`;", 'defn')
    P.rep("${['Expr','Slider','Fn','Check'].includes(o.t)?valOf(o,'')", "${['Expr','Slider','Fn','Ineq','Impl','Check'].includes(o.t)?valOf(o,'')", 'cột Đại số')
    P.rep("||o.t=='Fn'||o.t=='Check')continue;if(isP(o))pts.push(o.v)", "||o.t=='Fn'||o.t=='Ineq'||o.t=='Impl'||o.t=='Check')continue;if(isP(o))pts.push(o.v)", 'cboxObjs')
    P.rep("const hasFn=objs.some(o=>o.t=='Fn'&&o.v&&o.s.sh!==0);", "const hasFn=objs.some(o=>(o.t=='Fn'||o.t=='Ineq'||o.t=='Impl')&&o.v&&o.s.sh!==0);", 'tzWindow')
    P.rep("for(const o of ok.filter(o=>o.t=='Poly'||isC(o))){const fo=",
          "if(G.sol&&ok.some(o=>o.t=='Ineq')){const sp=solPoly(bx);if(sp.length>2)h+=`<path d=\"M${sp.map(q=>f(X(q[0]))+' '+f(Y(q[1]))).join('L')}Z\" fill=\"#15803d\" fill-opacity=\".16\" stroke=\"none\"/>`}\n for(const o of ok.filter(o=>o.t=='Ineq'||o.t=='Impl'))h+=ineqSvg(o,bx,X,Y,f,col(o),wd(o,1.8),o.s.d!==undefined?da(o):(o.v.strict?' stroke-dasharray=\"7 5\"':''),hl(o),ex);\n for(const o of ok.filter(o=>o.t=='Poly'||isC(o))){const fo=", 'vẽ vùng bất phương trình và đường cong ẩn')
    P.rep("+fld('Bắt lưới','g.snap',", "+fld('Tô miền nghiệm của hệ','g.sol',`<input type=\"checkbox\" data-g=\"sol\" ${G.sol?'checked':''} aria-label=\"Tô miền nghiệm của hệ\">`)\n +fld('Bắt lưới','g.snap',", 'cài đặt: tô miền nghiệm')
    P.rep("'g.snap':{t:'Bắt lưới',", "'g.sol':{t:'Tô tương giao của hệ',b:['Với nhiều bất phương trình bậc nhất hai ẩn, tô xanh phần chung của tất cả (miền nghiệm của hệ).']},'iq.fm':{t:'Kiểu tô',b:['Chọn cách tô miền: gạch chéo, gạch ngang/dọc, lưới, bàn cờ, chấm, tổ ong, gạch xây, ký hiệu, hoặc tô màu nhạt như GeoGebra.']},'iq.inv':{t:'Tô phần không thoả',b:['Bật: gạch bỏ phần KHÔNG thoả mãn, phần để trắng là miền nghiệm (cách trình bày trong sách giáo khoa). Tắt: tô chính phần thoả mãn.']},'iq.xa':{t:'Hiện trên trục x',b:['Vẽ đậm tập nghiệm của bất phương trình một biến ngay trên trục hoành.']},\n 'g.snap':{t:'Bắt lưới',", 'trợ giúp')
    # kiểu nét như GeoGebra: liền, đứt dài, đứt ngắn, chấm, gạch chấm
    P.rep("sel('d',[['auto','Theo vai trò'],['','Liền'],['7 5','Đứt'],['1.5 5','Chấm']],s.d===undefined?'auto':s.d)", "sel('d',[['auto','Theo vai trò'],['','Liền'],['12 6','Đứt dài'],['6 4','Đứt ngắn'],['1.5 5','Chấm'],['10 4 1.5 4','Gạch chấm']],s.d===undefined?'auto':s.d)", 'kiểu nét: 5 kiểu như GeoGebra')
    P.rep('/*GRAPH-V9-END*/', REGION_BLOCK + '/*GRAPH-V9-END*/', 'chèn mã vùng')
    P.t = P.t.rstrip('\n') + '\n' + INIT_BLOCK
    P.log.append('khối khởi tạo cuối file')
