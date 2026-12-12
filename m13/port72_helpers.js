@@@STATE@@@
// Sửa tại chỗ trong cột Danh sách: ED = trạng thái ô sửa (id đối tượng, văn bản gốc, văn bản đang gõ, lỗi)
const ED={id:null,init:'',txt:'',err:'',pend:0,busy:0};
var RDN=null;// tên cũ của đối tượng đang được sửa: trong runInput, chữ này là TÊN (không phải tích của các đối tượng khác)
@@@ALG@@@
function alg(){if(slDrag)return;const ae=document.activeElement;if(ED.id!=null&&ae&&ae.id=='aed')return;algDraw()}
function edHTML(o){return `<input id="aed" class="aed" type="text" value="${esc(ED.txt)}" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="Sửa định nghĩa của ${esc(o.n)}"${ED.err?' aria-invalid="true" aria-describedby="aer"':''}>`+(ED.err?`<div id="aer" class="aer" role="alert">${esc(ED.err)}</div>`:'')}
function algDraw(){let h='';const seen=new Set();
 if(ED.id!=null){const q=byId(ED.id);if(!q||!edInfo(q)){ED.id=null;ED.err=''}}
 for(const [k,name] of CATS){if(seen.has(k))continue;seen.add(k);const L=objs.filter(o=>catOf(o)==k);if(!L.length)continue;
  h+=`<div class="ac${algCol.has(k)?' col':''}" data-ac="${k}">${name}</div>`;if(algCol.has(k))continue;
  for(const o of L){const c=o.s.c||'var(--ink)',ed=o.id===ED.id;
   h+=`<div class="ar${o.id==sel||MS.s.has(o.id)?' s':''}${o.v?'':' u'}${ed?' ed':''}" data-i="${o.id}"><span class="dot" data-e="${o.id}" style="--c:${c};background:${o.s.sh===0?'transparent':c}"></span><div class="ad">${ed?edHTML(o):`<div>${defn(o)}</div><div class="av">${['Expr','Slider','Fn','Curve','IneqG','Impl','Check'].includes(o.t)?valOf(o,''):(o.t=='P'||o.t=='Txt'||o.t=='Brace'||o.t=='Call'||o.t=='RegOp'?'':o.t=='FCalc'?esc(o.v&&o.v.txt||''):vHTML(o))}</div>`}</div></div>`}}
 $('#list').innerHTML=h}
@@@CLICK@@@
$('#list').onclick=e=>{const el=e.target.closest('[data-i]');if(!el)return;const o=byId(+el.dataset.i);if(!o)return;if(e.target.closest('.aed,.aer'))return;
 if(e.target.dataset.e){o.s.sh=o.s.sh===0?1:0;commit()}
 else{const multi=e.ctrlKey||e.metaKey||e.shiftKey,was=sel===o.id&&!MS.s.size;if(multi)msToggle(o.id);else sel=o.id;refresh();
  // một lần bấm vào chữ của dòng: chọn và mở ô sửa (kiểu GeoGebra); màn hình cảm ứng: bấm lần hai mới sửa để khỏi bật bàn phím mỗi lần chọn
  if(!multi&&!e.target.closest('input,button,label,select,textarea')&&(!COARSE.matches||was))edStart(o.id)}};
@@@CORE@@@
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
  case'ALine':case'RegOp':return null;
  case'FPt':if(a[4]=='yint')return T(n+' = Intersect('+nn(a[0])+', yAxis)');if(a[4]=='cross')return T(n+' = Intersect('+nn(a[0])+', '+nn(a[5])+', '+(a[3]+1)+')');return null;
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
