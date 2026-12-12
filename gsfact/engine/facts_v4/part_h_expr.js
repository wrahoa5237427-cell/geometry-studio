// ================================================================== v4 — phần H: ngôn ngữ biểu thức tự do + khẳng định mới + cú pháp dễ tính
//  • eq: độ dài (AB, d(M,AB)), góc ∠ABC (độ), diện tích S(ABC), lượng giác sin/cos/tan (độ), sqrt, abs, pi, luỹ thừa ^, + − * / ( ), so sánh = < > <= >= !=, chuỗi a = b = c
//  • harm A B C D (hàng điều hoà), dang (góc định hướng mod 180°), radax (trục đẳng phương), bisx (phân giác NGOÀI); bis nhận cả "bis A D : B A C" lẫn "bis A D : B C"
//  • cú pháp dễ tính: "col ABC", "par AB | CD", "tri ABC" … (dãy tên dính liền tự tách), từ khoá lạ thì gợi ý từ gần nhất
F.version='4.0';
const H4NM="[A-Z][0-9']*";
class H4Err extends Error{constructor(kind,msg,extra){super(msg);this.kind=kind;Object.assign(this,extra||{})}}
const h4names=s=>String(s).match(new RegExp(H4NM,'g'))||[];
// ------------------------------------------------------------------ chuẩn hoá
function h4norm(s){return String(s).replace(/[·×∙]/g,'*').replace(/÷/g,'/').replace(/[−–—]/g,'-').replace(/²/g,'^2').replace(/³/g,'^3').replace(/√/g,'sqrt').replace(/π/g,'pi').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/≠/g,'!=').replace(/°/g,'').replace(/(\d),(\d)/g,'$1.$2').replace(/:/g,'/').replace(/\s+/g,'')}
const H4_FN={sin:1,cos:1,tan:1,cot:1,sqrt:1,abs:1,asin:1,acos:1,atan:1};
const H4_HELP='Chỉ dùng: số, đoạn AB, góc ∠ABC (độ), diện tích S(ABC), d(M,AB) (khoảng cách tới đường thẳng), sin cos tan cot sqrt abs asin acos atan pi (góc tính bằng ĐỘ), + − * / ^ ( ), so sánh = < > <= >= !=. Tên điểm viết HOA; chữ khác (R, r, x…) không có nghĩa — hãy viết bằng đoạn, ví dụ bán kính là OA.';
function h4lex(s){
  const T=[];let i=0;const reA=new RegExp('∠('+H4NM+')('+H4NM+')('+H4NM+')','y'),reS=new RegExp('(?:S\\(|\\[)((?:'+H4NM+'){3,})(?:\\)|\\])','y'),reG=new RegExp('('+H4NM+')('+H4NM+')','y'),reN=/\d+(?:\.\d+)?/y,reW=/[a-z]+/y;
  while(i<s.length){const ch=s[i];let m;
    if(ch==='∠'){reA.lastIndex=i;m=reA.exec(s);if(!m)throw new H4Err('syntax','góc phải viết ∠ABC (ba điểm, đỉnh ở giữa)');T.push({t:'ang',v:[m[1],m[2],m[3]]});i=reA.lastIndex;continue}
    if(ch==='S'&&s[i+1]==='('||ch==='['){reS.lastIndex=i;m=reS.exec(s);if(!m)throw new H4Err('syntax','diện tích viết S(ABC) hoặc [ABC] (từ 3 đỉnh trở lên)');T.push({t:'area',v:h4names(m[1])});i=reS.lastIndex;continue}
    if(ch>='a'&&ch<='z'){reW.lastIndex=i;m=reW.exec(s);const w=m[0];i=reW.lastIndex;
      if(w==='pi'){T.push({t:'num',v:Math.PI,c:'pi'});continue}
      if(H4_FN[w]){T.push({t:'fn',f:w});continue}
      if(w==='d'||w==='dist'||w==='ang'||w==='area'){if(s[i]!=='(')throw new H4Err('syntax','sau "'+w+'" phải là dấu (');let j=i+1,depth=1;while(j<s.length&&depth){if(s[j]==='(')depth++;else if(s[j]===')')depth--;j++}if(depth)throw new H4Err('syntax','thiếu dấu ) sau '+w+'(');
        const args=s.slice(i+1,j-1).split(',').map(a=>{const n=h4names(a);if(n.join('')!==a||!n.length)throw new H4Err('syntax','đối số "'+a+'" của '+w+'(…) phải là tên điểm');return n});i=j;
        if(w==='d'||w==='dist'){if(args.length!==2||args[0].length!==1||args[1].length<1||args[1].length>2)throw new H4Err('syntax','d(A,B) là độ dài AB; d(M,AB) là khoảng cách từ M tới đường thẳng AB');T.push(args[1].length===1?{t:'seg',a:args[0][0],b:args[1][0]}:{t:'dl',p:args[0][0],a:args[1][0],b:args[1][1]})}
        else if(w==='ang'){if(args.length!==3||args.some(a=>a.length!==1))throw new H4Err('syntax','ang(A,B,C) là góc ABC (đỉnh B)');T.push({t:'ang',v:args.map(a=>a[0])})}
        else{const v=[].concat(...args);if(v.length<3)throw new H4Err('syntax','area(A,B,C,…) cần ≥ 3 đỉnh');T.push({t:'area',v})}
        continue}
      throw new H4Err('syntax','từ "'+w+'" không dùng được trong biểu thức. '+H4_HELP)}
    if(ch>='0'&&ch<='9'){reN.lastIndex=i;m=reN.exec(s);T.push({t:'num',v:parseFloat(m[0])});i=reN.lastIndex;continue}
    if(ch>='A'&&ch<='Z'){reG.lastIndex=i;m=reG.exec(s);if(!m)throw new H4Err('syntax','điểm "'+ch+'" đứng một mình: đoạn phải viết hai điểm liền nhau (AB). '+H4_HELP);T.push({t:'seg',a:m[1],b:m[2]});i=reG.lastIndex;continue}
    const two=s.slice(i,i+2);if(two==='<='||two==='>='||two==='!='){T.push({t:'cmp',v:two});i+=2;continue}
    if(ch==='<'||ch==='>'||ch==='='){T.push({t:'cmp',v:ch});i++;continue}
    if('+-*/^(),'.includes(ch)){T.push({t:'op',v:ch});i++;continue}
    throw new H4Err('syntax','ký tự "'+ch+'" không dùng được trong biểu thức. '+H4_HELP)}
  return T}
function h4parse(T){
  let i=0;const pk=()=>T[i],isOp=v=>pk()&&pk().t==='op'&&pk().v===v;
  const startsAtom=t=>t&&(t.t==='num'||t.t==='seg'||t.t==='area'||t.t==='ang'||t.t==='dl'||t.t==='fn'||(t.t==='op'&&t.v==='('));
  function atom(){const t=pk();if(!t)throw new H4Err('syntax','biểu thức bị thiếu vế/toán hạng');
    if(t.t==='num'){i++;return {k:'num',v:t.v}}if(t.t==='seg'){i++;return {k:'seg',a:t.a,b:t.b}}if(t.t==='area'){i++;return {k:'area',v:t.v}}if(t.t==='ang'){i++;return {k:'ang',v:t.v}}if(t.t==='dl'){i++;return {k:'dl',p:t.p,a:t.a,b:t.b}}
    if(t.t==='fn'){i++;if(isOp('(')){i++;const e=expr();if(!isOp(')'))throw new H4Err('syntax','thiếu dấu ) sau '+t.f+'(');i++;return {k:'fn',f:t.f,x:e}}return {k:'fn',f:t.f,x:power()}}
    if(isOp('(')){i++;const e=expr();if(!isOp(')'))throw new H4Err('syntax','thiếu dấu )');i++;return e}
    throw new H4Err('syntax','không đọc được biểu thức gần "'+(t.v||t.t)+'"')}
  function power(){const b=atom();if(isOp('^')){i++;return {k:'pow',b,e:factor()}}return b}
  function factor(){if(isOp('-')){i++;return {k:'neg',x:factor()}}if(isOp('+')){i++;return factor()}return power()}
  function term(){let l=factor();while(true){if(isOp('*')||isOp('/')){const o=pk().v;i++;l={k:'bin',op:o,l,r:factor()}}else if(startsAtom(pk())){l={k:'bin',op:'*',l,r:factor()}}else break}return l}
  function expr(){let l=term();while(isOp('+')||isOp('-')){const o=pk().v;i++;l={k:'bin',op:o,l,r:term()}}return l}
  const ex=[expr()],ops=[];while(pk()&&pk().t==='cmp'){ops.push(pk().v);i++;ex.push(expr())}
  if(i<T.length)throw new H4Err('syntax','thừa ký tự trong biểu thức gần "'+(pk().v||pk().t)+'"');
  return {ex,ops}}
function h4collect(n,out){out=out||new Set();switch(n.k){case 'seg':out.add(n.a);out.add(n.b);break;case 'area':case 'ang':n.v.forEach(x=>out.add(x));break;case 'dl':out.add(n.p);out.add(n.a);out.add(n.b);break;
  case 'neg':h4collect(n.x,out);break;case 'fn':h4collect(n.x,out);break;case 'pow':h4collect(n.b,out);h4collect(n.e,out);break;case 'bin':h4collect(n.l,out);h4collect(n.r,out);break}return out}
const D2R=Math.PI/180;
// trả {v: giá trị, m: "độ lớn" tham chiếu để so sánh sai số tương đối kể cả khi hai vế bị triệt tiêu về 0}
function h4eval(pts,n){
  switch(n.k){
    case 'num':return {v:n.v,m:Math.abs(n.v)};
    case 'seg':{const l=F.length(pts,n.a,n.b);return {v:l,m:l}}
    case 'dl':{const A=P(pts,n.a),B=P(pts,n.b),X=P(pts,n.p),L=len(sub(B,A));if(L<1e-9*scaleOf(pts))throw new H4Err('degenerate','hai điểm '+n.a+', '+n.b+' trùng nhau nên không có đường thẳng '+n.a+n.b);const d=Math.abs(cross(sub(B,A),sub(X,A)))/L;return {v:d,m:d}}
    case 'area':{let a;try{a=F.areaOf(pts,n.v)}catch(e){throw new H4Err('degenerate',String(e.message||e))}return {v:a,m:a}}
    case 'ang':{const i=F.angleInfo(pts,...n.v);if(!i.valid)throw new H4Err('degenerate','góc ∠'+n.v.join('')+' suy biến: '+i.explain);return {v:i.deg,m:i.deg}}
    case 'neg':{const x=h4eval(pts,n.x);return {v:-x.v,m:x.m}}
    case 'fn':{const x=h4eval(pts,n.x);let v;switch(n.f){case 'sin':v=Math.sin(x.v*D2R);break;case 'cos':v=Math.cos(x.v*D2R);break;case 'tan':v=Math.tan(x.v*D2R);break;case 'cot':v=1/Math.tan(x.v*D2R);break;
      case 'abs':return {v:Math.abs(x.v),m:x.m};
      case 'sqrt':{if(x.v<0){if(-x.v<=1e-12*(x.m+1e-300))return {v:0,m:0};throw new H4Err('degenerate','căn của số âm ('+x.v.toFixed(5)+') không xác định')}return {v:Math.sqrt(x.v),m:Math.sqrt(x.m)}}
      case 'asin':case 'acos':{if(Math.abs(x.v)>1+1e-9)throw new H4Err('degenerate',n.f+' của '+x.v.toFixed(5)+' (ngoài [−1; 1]) không xác định');const c=Math.max(-1,Math.min(1,x.v));return {v:(n.f==='asin'?Math.asin(c):Math.acos(c))/D2R,m:180}}
      case 'atan':return {v:Math.atan(x.v)/D2R,m:180}}
      if(!Number.isFinite(v))throw new H4Err('degenerate',n.f+' không xác định ở '+x.v.toFixed(5));return {v,m:Math.max(Math.abs(v),1)}}
    case 'pow':{const b=h4eval(pts,n.b),e=h4eval(pts,n.e),v=Math.pow(b.v,e.v);if(!Number.isFinite(v))throw new H4Err('degenerate','luỹ thừa không xác định ('+b.v.toFixed(5)+'^'+e.v.toFixed(5)+')');return {v,m:Math.pow(Math.abs(b.m),e.v)}}
    case 'bin':{const l=h4eval(pts,n.l),r=h4eval(pts,n.r);
      if(n.op==='+')return {v:l.v+r.v,m:l.m+r.m};if(n.op==='-')return {v:l.v-r.v,m:l.m+r.m};if(n.op==='*')return {v:l.v*r.v,m:l.m*r.m};
      if(Math.abs(r.v)<=1e-12*(r.m+1e-300))throw new H4Err('degenerate','chia cho 0: mẫu số bằng 0 (có hai điểm trùng nhau hoặc đoạn có độ dài 0?)');return {v:l.v/r.v,m:l.m/Math.abs(r.v)}}}
  throw new H4Err('syntax','nút biểu thức lạ: '+n.k)}
const h4rel=(x,y)=>Math.abs(x.v-y.v)/((x.m+y.m)/2+1e-300);
// so một cặp: trả {ok, level}; ok=true & level 'approx' nghĩa là chỉ GẦN (không được dùng làm sự thật)
function h4pair(op,x,y){const d=h4rel(x,y),eq=cls(d);
  switch(op){
    case '=':return {ok:eq!=='no',level:eq,d};
    case '!=':return eq==='no'?{ok:true,level:'exact',d}:(eq==='approx'?{ok:true,level:'approx',d}:{ok:false,level:'no',d});
    case '<':case '>':{const less=x.v<y.v,want=op==='<';if(eq==='exact')return {ok:false,level:'no',d,equal:true};if(eq==='approx')return {ok:less===want,level:less===want?'approx':'no',d};return {ok:less===want,level:less===want?'exact':'no',d}}
    case '<=':case '>=':{const less=x.v<y.v,want=op==='<=';if(eq==='exact')return {ok:true,level:'exact',d};if(less===want)return {ok:true,level:'exact',d};return eq==='approx'?{ok:true,level:'approx',d}:{ok:false,level:'no',d}}}
  return {ok:false,level:'no',d}}
const H4_SPLIT=/(<=|>=|!=|≤|≥|≠|<|>|=)/;
F.exprEq=function(pts,text){
  const raw=String(text).split(H4_SPLIT),pieces=[],ops=[];for(let i=0;i<raw.length;i++){if(i%2===0)pieces.push(raw[i].trim());else ops.push(raw[i])}
  let ast;try{ast=h4parse(h4lex(h4norm(text)))}catch(e){if(e instanceof H4Err)return {ok:false,syntax:true,level:'no',explain:'Biểu thức không đọc được: '+e.message+(/Chỉ dùng/.test(e.message)?'':'. '+H4_HELP)};throw e}
  if(!ast.ops.length)return {ok:false,syntax:true,level:'no',explain:'Biểu thức thiếu dấu so sánh (= < > <= >= !=): "'+String(text).trim()+'"'};
  const need=new Set();ast.ex.forEach(e=>h4collect(e,need));
  if(!need.size)return {ok:false,syntax:true,level:'no',explain:'Biểu thức "'+String(text).trim()+'" không chứa đoạn thẳng, góc hay diện tích nào của hình — không có gì để kiểm trên hình. Ví dụ đúng: eq AB^2 + AC^2 = BC^2'};
  const missing=[...need].filter(x=>!pts[x]);if(missing.length)return {ok:null,missing,level:'no',explain:'Hình không có điểm: '+missing.join(', ')};
  let V;try{V=ast.ex.map(e=>h4eval(pts,e))}catch(e){if(e instanceof H4Err)return {ok:false,degenerate:e.kind==='degenerate',syntax:e.kind==='syntax',level:'no',explain:'Biểu thức "'+String(text).trim()+'" không tính được: '+e.message};throw e}
  const vals=V.map(x=>x.v),shown=pieces.map((p,i)=>p+' = '+(Math.abs(vals[i])>=1e5||(Math.abs(vals[i])<1e-4&&vals[i]!==0)?vals[i].toExponential(4):vals[i].toFixed(5)));
  let worst=0,failedAt=-1,lv='exact';
  for(let i=0;i<ast.ops.length;i++){const r=h4pair(ast.ops[i],V[i],V[i+1]);worst=Math.max(worst,h4rel(V[i],V[i+1]));
    if(!r.ok){if(failedAt<0)failedAt=i+1;lv='no'}else if(r.level==='approx'&&lv==='exact')lv='approx'}
  const out={values:vals,level:failedAt>=0?'no':lv,dev:worst,ok:failedAt<0,failedAt};
  out.explain=shown.join('  |  ');
  if(failedAt>=0){const op=ast.ops[failedAt-1],a=pieces[failedAt-1],b=pieces[failedAt];
    out.explain+='  → SAI ở bước '+failedAt+': "'+a+' '+op+' '+b+'" ('+vals[failedAt-1].toFixed(5)+(op==='='?' ≠ ':op==='!='?' = ':' không '+op+' ')+vals[failedAt].toFixed(5)+')';
    if(ast.ops.every(o=>o==='=')){try{const A=parseExpr(a),B=parseExpr(b),L=simpleForm(A),R=simpleForm(B);
      if(L&&R){const segs=[].concat(L.num,L.den,R.num,R.den);
        if(segs.length===4&&L.coef===1&&R.coef===1){const Ls=segs.map(s=>F.length(pts,s[0],s[1])),nmS=segs.map(s=>s.join('')),ok=[];
          for(const [x,y,z,w] of [[0,1,2,3],[0,2,1,3],[0,3,1,2]]){const p=Ls[x]*Ls[y],q=Ls[z]*Ls[w];if(cls(nearEq(p,q))!=='no')ok.push(nmS[x]+'·'+nmS[y]+' = '+nmS[z]+'·'+nmS[w])}
          out.trueProductsAmong4=ok;out.explain+=ok.length?'. Đẳng thức ĐÚNG giữa bốn đoạn này: '+ok.join(' ; ')+' (suy ra tỉ lệ thức tương ứng).':'. Không có đẳng thức tích nào đúng giữa bốn đoạn này.'}}}catch(e){/* không gợi ý được */}}}
  else out.explain+=lv==='approx'?'  → chỉ GẦN đúng trong bản vẽ (đừng dùng làm giả thiết)':'  → ĐÚNG';
  return out};
// ------------------------------------------------------------------ hàng điều hoà: (A,B;C,D) = −1
F.harmonic=function(pts,a,b,c,d){
  const nmz=[a,b,c,d],col=F.collinear(pts,nmz);
  if(col.level==='no')return {ok:false,level:'no',explain:'Bốn điểm '+nmz.join(',')+' KHÔNG thẳng hàng nên không có hàng điều hoà (độ lệch '+col.dev.toExponential(2)+').'};
  const A=P(pts,a),B=P(pts,b),u=sub(B,A),L=len(u);if(L<1e-9*scaleOf(pts))return {ok:false,degenerate:true,level:'no',explain:a+' và '+b+' trùng nhau.'};
  const t=n=>dot(sub(P(pts,n),A),u)/L,xa=0,xb=L,xc=t(c),xd=t(d),sc=scaleOf(pts);
  if(Math.abs(xc-xb)<1e-9*sc||Math.abs(xd-xa)<1e-9*sc||Math.abs(xc-xa)<1e-9*sc||Math.abs(xd-xb)<1e-9*sc)return {ok:false,degenerate:true,level:'no',explain:'Có hai điểm trùng nhau trong '+nmz.join(',')+': tỉ số kép không xác định.'};
  const cr=((xc-xa)*(xd-xb))/((xc-xb)*(xd-xa)),dv=Math.abs(cr+1)/(Math.abs(cr)+1),lv=cls(dv),ratio=(Math.abs(xc-xa)/Math.abs(xc-xb)),ratio2=(Math.abs(xd-xa)/Math.abs(xd-xb));
  const out={level:lv,crossRatio:cr,ok:lv!=='no'};
  if(lv!=='no'){out.explain='('+a+','+b+';'+c+','+d+') = '+cr.toFixed(6)+' ≈ −1: '+c+a+'/'+c+b+' = '+ratio.toFixed(5)+' và '+d+a+'/'+d+b+' = '+ratio2.toFixed(5)+', '+c+' và '+d+' chia '+a+b+' trong và ngoài theo cùng một tỉ số → hàng điều hoà'+(lv==='approx'?' (CHỈ GẦN ĐÚNG trong bản vẽ — đừng dùng làm giả thiết)':'')+'.';return out}
  // gợi ý cách ghép đúng (các hoán vị đối xứng cho cùng tỉ số kép −1)
  const crOf=(p,q,r,s)=>{const X=n=>dot(sub(P(pts,n),A),u)/L,xp=X(p),xq=X(q),xr=X(r),xs=X(s),den=(xr-xq)*(xs-xp);return Math.abs(den)<1e-12?null:((xr-xp)*(xs-xq))/den};
  const good=[];for(const [p,q,r,s] of [[a,b,c,d],[a,c,b,d],[a,d,b,c],[b,c,a,d],[b,d,a,c],[c,d,a,b]]){const v=crOf(p,q,r,s);if(v!=null&&cls(Math.abs(v+1)/(Math.abs(v)+1))!=='no'){good.push('harm '+p+' '+q+' '+r+' '+s);break}}
  out.explain='('+a+','+b+';'+c+','+d+') = '+cr.toFixed(6)+' ≠ −1 (hàng điều hoà cần đúng −1): '+c+a+'/'+c+b+' = '+ratio.toFixed(5)+' còn '+d+a+'/'+d+b+' = '+ratio2.toFixed(5)+'.'+(good.length?' Ghép ĐÚNG của bốn điểm này: '+good[0]+'.':' Không cách ghép cặp nào của bốn điểm này là điều hoà.');
  if(good.length)out.fix={harm:good[0]};return out};
// ------------------------------------------------------------------ góc định hướng giữa hai đường thẳng (mod 180°)
function h4dir(pts,a,b){const A=P(pts,a),B=P(pts,b),v=sub(B,A),l=len(v);if(l<1e-9*scaleOf(pts))throw new H4Err('degenerate','hai điểm '+a+', '+b+' trùng nhau nên không có đường thẳng '+a+b);let th=Math.atan2(v[1],v[0])/D2R;th=((th%180)+180)%180;return th}
F.dangle=function(pts,sides){ // sides: [{l1:[a,b],l2:[c,d]} | {value:số}]
  const vals=sides.map(s=>{if(s.value!=null)return ((s.value%180)+180)%180;return (((h4dir(pts,s.l2[0],s.l2[1])-h4dir(pts,s.l1[0],s.l1[1]))%180)+180)%180});
  let worst=0,failedAt=-1;for(let i=1;i<vals.length;i++){let d=Math.abs(vals[i]-vals[i-1]);d=Math.min(d,180-d);worst=Math.max(worst,d/180);if(cls(d/180)==='no'&&failedAt<0)failedAt=i}
  const lv=failedAt>=0?'no':cls(worst);
  return {ok:lv!=='no',level:lv,values:vals,failedAt,explain:sides.map((s,i)=>(s.value!=null?s.value+'°':'∠('+s.l1.join('')+','+s.l2.join('')+')')+' = '+vals[i].toFixed(4)+'° (mod 180°)').join('  |  ')+(failedAt>=0?'  → SAI ở bước '+failedAt+'.':(lv==='approx'?'  → chỉ GẦN bằng nhau trong bản vẽ.':'  → BẰNG NHAU (mod 180°).'))}};
// ------------------------------------------------------------------ trục đẳng phương
F.radicalAxis=function(pts,line,C1,C2){
  const sc=scaleOf(pts),pw=(X,C)=>{const v=sub(X,C.c);return v[0]*v[0]+v[1]*v[1]-C.r*C.r};
  if(len(sub(C1.c,C2.c))<1e-9*sc)return {ok:false,level:'no',explain:'Hai đường tròn đồng tâm: không có trục đẳng phương.'};
  const A=P(pts,line[0]),B=P(pts,line[1]);if(len(sub(A,B))<1e-9*sc)return {ok:false,degenerate:true,level:'no',explain:'Hai điểm '+line.join(',')+' trùng nhau nên không có đường thẳng.'};
  const dA=Math.abs(pw(A,C1)-pw(A,C2)),dB=Math.abs(pw(B,C1)-pw(B,C2)),ref=sc*sc,d=Math.max(dA,dB)/ref,lv=cls(d);
  return {ok:lv!=='no',level:lv,explain:line.join('')+(lv==='no'?' KHÔNG phải':' là')+' trục đẳng phương của '+cname(C1)+' và '+cname(C2)+': phương tích của '+line[0]+' đối với hai đường tròn là '+pw(A,C1).toFixed(4)+' và '+pw(A,C2).toFixed(4)+', của '+line[1]+' là '+pw(B,C1).toFixed(4)+' và '+pw(B,C2).toFixed(4)+(lv==='approx'?' (CHỈ GẦN ĐÚNG)':'')+'.'}};
// ------------------------------------------------------------------ cú pháp
const H4_KW=['col','order','between','onseg','onray','online','mid','inside','sameside','segcross','inter','foot','symm','tri','quad','cquad','hbh','hcn','thoi','vuong','thang','thangcan','thangvuong','dieu','equi','iso','right','cyc','cycquad','diam','on','tan','tan2','center','bis','bisx','perpbis','par','perp','conc','sim','cong','len','eq','ang','angx','angrel','ext','harm','dang','radax'];
const H4_NOSPLIT=new Set(['len','eq','angx']);
function h4lev(a,b){const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function h4split(rest){ // "ABC" → "A B C" (ngoài ngoặc đơn), để AI viết "col ABC", "par AB | CD" vẫn được
  return rest.split(/(\([^)]*\))/).map((seg,i)=>i%2?seg:seg.replace(new RegExp('(?<![A-Za-z0-9\'])(?:'+H4NM+'){2,}(?![A-Za-z0-9\'])','g'),m=>h4names(m).join(' '))).join('')}
// ------------------------------------------------------------------ KHÔNG BỎ QUA CHỮ NÀO: mọi điểm/số trong khẳng định phải được hiểu, nếu không thì LỖI CÚ PHÁP (tránh "ĐÚNG" cho điều chưa kiểm)
function h4tok(str){const names=[],nums=[];const t=String(str).replace(new RegExp(H4NM,'g'),m=>{names.push(m);return ' '});(t.match(/\d+(?:[.,]\d+)?/g)||[]).forEach(x=>nums.push(parseFloat(x.replace(',','.'))));return {names,nums}}
function h4claimTok(c){const names=[],nums=[];(function w(v,key){if(v==null||key==='type')return;if(typeof v==='number'){if(Number.isFinite(v))nums.push(v)}else if(typeof v==='string'){const t=h4tok(v);names.push(...t.names);nums.push(...t.nums)}else if(Array.isArray(v))v.forEach(x=>w(x,key));else if(typeof v==='object')for(const k in v)w(v[k],k)})(c);return {names,nums}}
const H4_ARITY={col:[['2+']],order:[['3+']],between:[[3]],onseg:[[3]],onray:[[3]],online:[[3]],mid:[[3]],inside:[[1,'3+']],sameside:[[2,2]],segcross:[[2,2]],inter:[[1,2,2]],foot:[[2,2]],symm:[[2,1],[2,2]],
  tri:[[3]],quad:[[4]],cquad:[[4]],hbh:[[4]],hcn:[[4]],thoi:[[4]],vuong:[[4]],thang:[[4]],thangcan:[[4]],thangvuong:[[4]],dieu:[[4]],equi:[[3]],iso:[[1,2]],right:[[3]],cyc:[['3+']],cycquad:[[4]],diam:[[2,'1+']],
  perpbis:[[2,2]],par:[[2,2]],perp:[[2,2]],harm:[[4]],angrel:[[3,3,0]],ext:[[3,3]]};
const h4ok=(n,sp)=>typeof sp==='number'?n===sp:n>=parseInt(sp,10);
const h4form=kw=>{const r=(F.syntax||[]).find(x=>x[1]===kw);return r?'Mẫu: '+r[2]+'  —  '+r[3]:''};
function h4arity(kw,rest){
  if(kw==='conc'){const cl=rest.split('|').map(h4names);if(cl.length<2||cl.some(x=>x.length!==2))throw new Error('conc viết: conc A D | B E | C F  (mỗi đường là hai điểm, các đường cách nhau dấu |, ít nhất 2 đường). '+h4form('conc'));return}
  if(kw==='sim'||kw==='cong'){const cl=rest.split('~').map(h4names);if(cl.length!==2||cl[0].length<3||cl[0].length!==cl[1].length)throw new Error(kw+' viết: '+kw+' E D C ~ B A C  (hai vế cách nhau dấu ~, mỗi vế ≥ 3 đỉnh, cùng số đỉnh, ĐÚNG thứ tự tương ứng). '+h4form(kw));return}
  if(kw==='ang'){const m=rest.match(/^(.*?)=(.*)$/);const lhs=h4names(m?m[1]:rest);if(lhs.length!==3)throw new Error('ang viết: ang A B C = 90  (góc ABC, đỉnh B ở giữa, đúng 3 điểm trước dấu =; hoặc ang A B C = ang D E F). '+h4form('ang'));return}
  if(kw==='len'){if(!/^\s*\S+\s*(<|>|=)\s*\S+\s*$/.test(rest))throw new Error('len viết: len AB < CD  (so sánh độ dài hai đoạn, dấu < > hoặc =; dùng eq nếu cần biểu thức). '+h4form('len'));return}
  const NM1='(?:'+H4NM+')',NMS=NM1+'(?:\\s+'+NM1+')*';
  if(kw==='on'&&!new RegExp('^\\([^()]+\\)\\s*:\\s*'+NMS+'\\s*$').test(rest))throw new Error('on viết: on (O) : A B C  (các điểm A, B, C cùng thuộc đường tròn (O); sau dấu : phải có ít nhất một điểm). '+h4form('on'));
  if(kw==='tan'&&!new RegExp('^'+NM1+'\\s+'+NM1+'\\s*\\|\\s*\\([^()]+\\)\\s*(?::\\s*'+NM1+'\\s*)?$').test(rest))throw new Error('tan viết: tan A T | (O) : T  (đường thẳng AT tiếp xúc đường tròn (O) tại T; phần ": T" có thể bỏ). '+h4form('tan'));
  if(kw==='tan2'&&!/^\([^()]+\)\s*\|\s*\([^()]+\)\s*$/.test(rest))throw new Error('tan2 viết: tan2 (O) | (I)  (hai đường tròn tiếp xúc nhau). '+h4form('tan2'));
  // tên điểm không được lặp trong cùng một mệnh đề (gõ nhầm: col D D, cyc A B A C…)
  const DUP={col:[0],order:[0],cyc:[0],between:[0],onseg:[0],onray:[0],online:[0],mid:[0],tri:[0],equi:[0],right:[0],quad:[0],cquad:[0],cycquad:[0],hbh:[0],hcn:[0],thoi:[0],vuong:[0],thang:[0],thangcan:[0],thangvuong:[0],dieu:[0],harm:[0],inside:[1],sim:[0,1],cong:[0,1],par:[0,1],perp:[0,1],segcross:[0,1],perpbis:[0,1],foot:[0,1],inter:[1,2],iso:'flat'};
  if(DUP[kw]){const cls=rest.split(/[:|~]/).map(h4names),sets=DUP[kw]==='flat'?[[].concat(...cls)]:DUP[kw].map(i=>cls[i]||[]);
    for(const nmz of sets){const cnt={};for(const n of nmz)cnt[n]=(cnt[n]||0)+1;const d=Object.keys(cnt).find(n=>cnt[n]>1);if(d)throw new Error(kw+': điểm '+d+' xuất hiện nhiều lần trong cùng một vế ("'+nmz.join(' ')+'") — có gõ nhầm không? Mỗi điểm chỉ viết một lần. '+h4form(kw))}}
  const spec=H4_ARITY[kw];if(!spec)return;
  const cl=rest.split(kw==='ext'?/\bof\b/i:/[:|~]/).map(x=>h4names(x).length);
  if(!spec.some(sp=>sp.length===cl.length&&sp.every((q,i)=>h4ok(cl[i],q)))){
    const want=spec.map(sp=>sp.map(q=>typeof q==='number'?q:q.replace('+',' trở lên')).join(' | ')).join('  hoặc  ');
    throw new Error(kw+': số điểm không đúng — cần (số điểm ở từng vế, các vế cách nhau bởi : | ~) '+want+'; nhận được '+cl.join(' | ')+'. '+h4form(kw))}}
function h4junk(kw,rest){ // chữ thường lạ / ký tự lạ trong khẳng định gọn (không áp dụng cho eq, angx, len: có bộ đọc riêng)
  if(kw==='eq'||kw==='angx'||kw==='len')return;
  let t=rest;if(kw==='ext')t=t.replace(/\bof\b/gi,' ');if(kw==='ang')t=t.replace(/\bang\b/gi,' ');
  if(kw==='center'){const cl=t.split(':');if(cl.length!==3||h4names(cl[0]).length!==1||h4names(cl[1]).length!==3||!cl[2].trim())throw new Error('center viết: center H : A B C : H  (điểm H là trực tâm/trọng tâm/tâm ngoại tiếp… của tam giác ABC; loại tâm: G trọng tâm, O ngoại tiếp, H trực tâm, I nội tiếp, Ia Ib Ic bàng tiếp, N Euler, K đối trung). '+h4form('center'));t=cl[0]+' '+cl[1]}
  if(kw==='ang'||kw==='dang')t=t.replace(/=\s*-?\d+(?:\.\d+)?/g,'=');
  if(kw==='angrel'){const i=t.indexOf(':');if(i>=0){const rel=t.slice(i+1).trim().toLowerCase();if(rel&&!Object.prototype.hasOwnProperty.call(REL_KEYS,rel))throw new Error('angrel: quan hệ "'+rel+'" không biết. Các quan hệ hợp lệ: '+[...new Set(Object.values(REL_KEYS))].join(', ')+'. '+h4form('angrel'));t=t.slice(0,i)}}
  t=t.replace(new RegExp(H4NM,'g'),' ');
  const words=t.match(/\p{L}+/gu);if(words)throw new Error(kw+': từ lạ "'+words[0]+'" trong khẳng định — tên điểm phải viết HOA (A, B, H1, A\'), không có chữ khác. '+h4form(kw));
  const num=t.match(/\d+(?:\.\d+)?/);if(num)throw new Error(kw+': số lạ "'+num[0]+'" trong khẳng định'+(kw==='ang'||kw==='dang'?' (số đo chỉ viết ngay sau dấu =, ví dụ ang A B C = 90)':' (khẳng định này không có số; tên điểm có thể kèm chỉ số như H1)')+'. '+h4form(kw));
  const bad=t.replace(/[\s0-9.:;|~=()'\-]/g,'');if(bad)throw new Error(kw+': ký tự lạ "'+bad[0]+'" trong khẳng định. '+h4form(kw))}
function h4guard(c,kw,rest){
  const a=h4tok(rest),b=h4claimTok(c),cntB={},cntA={};b.names.forEach(n=>cntB[n]=(cntB[n]||0)+1);a.names.forEach(n=>cntA[n]=(cntA[n]||0)+1);
  const dropped=[],invented=[];for(const n in cntA)if((cntB[n]||0)<cntA[n])dropped.push(n);for(const n in cntB)if(!cntA[n])invented.push(n);
  const lostNums=a.nums.filter(x=>!b.nums.some(y=>Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x))));
  if(dropped.length||invented.length||lostNums.length){
    const parts=[];if(dropped.length)parts.push('điểm '+dropped.join(', ')+' bị bỏ qua');if(lostNums.length)parts.push('số '+lostNums.join(', ')+' không được hiểu (số đo viết bằng chữ số, dấu thập phân . hoặc ,)');if(invented.length)parts.push('điểm '+invented.join(', ')+' không có trong khẳng định gốc');
    throw new Error(kw+': có phần của khẳng định KHÔNG được hiểu ('+parts.join('; ')+'). Công cụ không bỏ qua phần nào để khỏi báo ĐÚNG cho điều chưa kiểm — hãy viết lại cho đúng cú pháp. '+h4form(kw))}
  return c}
const parseG=F.parse;
F.parse=function(text){
  let s=String(text).trim().replace(/[∥]/g,'//');
  const m0=s.match(/^(\S+)/),kw=m0?m0[1].toLowerCase():'';let rest=s.slice(s.search(/\s|$/)).trim();
  const sp=x=>x.trim().split(/\s+/).filter(Boolean);
  if(!kw)throw new Error('khẳng định rỗng');
  if(!H4_KW.includes(kw)){const best=H4_KW.map(k=>[h4lev(kw,k),k]).sort((a,b)=>a[0]-b[0])[0];throw new Error('không hiểu từ khoá "'+kw+'"'+(best&&best[0]<=2?' — có phải "'+best[1]+'"?':'')+'. Từ khoá hợp lệ: '+H4_KW.join(', ')+'.')}
  rest=rest.replace(/[′’‘]/g,"'");
  if(kw==='ang'||kw==='dang')rest=rest.replace(/°|(?<![\p{L}])độ(?![\p{L}])|(?<![A-Za-z])deg(?![A-Za-z])/giu,'').replace(/(\d),(\d)/g,'$1.$2');
  if(!H4_NOSPLIT.has(kw))rest=rest.replace(/,/g,' ');
  rest=rest.replace(/\s+/g,' ').trim();
  const orig=rest;
  if(!H4_NOSPLIT.has(kw))rest=h4split(rest);
  h4junk(kw,rest);
  const again=(r)=>kw+(r?' '+r:'');
  h4arity(kw,rest);
  let c;
  switch(kw){
    case 'harm':{const t=sp(rest);if(t.length!==4)throw new Error('harm cần đúng 4 điểm thẳng hàng: harm A B C D nghĩa là (A,B;C,D) = −1');c={type:'harmonic',names:t};break}
    case 'bis':case 'bisx':{const [a,b]=rest.split(':'),t=sp(a||''),u=sp(b||'');if(t.length!==2||(u.length!==2&&u.length!==3))throw new Error(kw+' viết: '+kw+' A D : B A C  (tia AD là phân giác'+(kw==='bisx'?' NGOÀI':'')+' của góc BAC)');
      if(u.length===3&&u[1]!==t[0]){const oth=u.includes(t[0])?u.filter(x=>x!==t[0]):[u[0],u[2]];throw new Error(kw+': đỉnh của góc (điểm GIỮA '+u[1]+') phải trùng gốc tia ('+t[0]+'). Có phải ý bạn là: '+kw+' '+t[0]+' '+t[1]+' : '+oth[0]+' '+t[0]+' '+oth[1]+'  (tia '+t[0]+t[1]+' chia đôi góc '+oth[0]+t[0]+oth[1]+')?')}
      c={type:'bisector',vertex:t[0],ray:t[1],angle:u.length===3?[u[0],u[2]]:u,external:kw==='bisx'};if(u.length===3)c.via=u[1];break}
    case 'dang':{const sides=rest.split('=').map(x=>x.trim());if(sides.length<2)throw new Error('dang viết: dang A B | C D = E F | G H  (góc định hướng giữa đường AB và CD bằng góc giữa EF và GH, mod 180°); vế phải có thể là số độ');
      c={type:'dangle',sides:sides.map(x=>{if(/^-?[\d.]+$/.test(x))return {value:parseFloat(x)};const [l1,l2]=x.split('|');const a=sp(l1||''),b=sp(l2||'');if(a.length!==2||b.length!==2||x.split('|').length!==2)throw new Error('mỗi vế của dang phải là "A B | C D" (hai đường thẳng) hoặc một số độ: "'+x+'"');return {l1:a,l2:b}})};break}
    case 'radax':{const parts=rest.split('|').map(x=>x.trim());if(parts.length!==3||sp(parts[0]).length!==2||!parts[1]||!parts[2])throw new Error('radax viết: radax A B | (O) | (I)  (đường thẳng AB là trục đẳng phương của hai đường tròn)');c={type:'radax',line:sp(parts[0]),circle:parts[1],circle2:parts[2]};break}
    case 'ang':{const NM3='('+H4NM+'(?:\\s+'+H4NM+'){2})',m=rest.match(new RegExp('^'+NM3+'(?:\\s*=\\s*(?:(\\d+(?:\\.\\d+)?)|(?:ang|Ang)\\s+'+NM3+')\\s*)?$'));
      if(!m)throw new Error('ang viết: ang A B C = 90  (góc ABC bằng 90°, đỉnh B ở giữa)  |  ang A B C = ang D E F  (hai góc bằng nhau)  |  ang A B C  (chỉ hỏi góc ABC có thật không). '+h4form('ang'));
      c=m[3]?{type:'angle_eq',a:sp(m[1]),b:sp(m[3])}:(m[2]!==undefined?{type:'angle',names:sp(m[1]),value:parseFloat(m[2])}:{type:'angle',names:sp(m[1])});break}
    case 'angx':{c={type:'expr',text:rest};break}   // angx ≡ eq (cùng bộ đánh giá biểu thức; góc ∠ABC tính bằng độ)
    case 'len':{const m=rest.match(/^\s*(\S+)\s*(<|>|=)\s*(\S+)\s*$/);c={type:'expr',text:m[1]+' '+m[2]+' '+m[3]};break}   // len AB < CD ≡ eq AB < CD (cùng một bộ đánh giá, so sánh chặt mà chỉ GẦN bằng nhau thì báo GẦN ĐÚNG)
    default:c=parseG(again(rest))}
  h4guard(c,kw,orig);try{Object.defineProperty(c,'_h4',{value:{kw,names:h4names(orig)},enumerable:false,configurable:true,writable:true})}catch(e){/* đối tượng đóng băng: bỏ qua */}
  return c};
// ------------------------------------------------------------------ kiểm
const checkG=F.check;
// các cặp điểm (theo chỉ số trong danh sách tên viết trong khẳng định) KHÔNG được trùng nhau, nếu không đường thẳng/tam giác/tứ giác… không xác định
function h4pairs(kw,n){
  const all=(k,off)=>{const o=[];for(let i=0;i<k;i++)for(let j=i+1;j<k;j++)o.push([i+(off||0),j+(off||0)]);return o};
  switch(kw){
    case 'col':case 'cyc':case 'order':return all(n);
    case 'par':case 'perp':case 'perpbis':case 'segcross':case 'harm':return [[0,1],[2,3]];
    case 'conc':{const o=[];for(let i=0;i+1<n;i+=2)o.push([i,i+1]);return o}
    case 'foot':return [[2,3]];
    case 'inter':return [[1,2],[3,4]];
    case 'bis':case 'bisx':case 'diam':return [[0,1]];
    case 'tri':case 'equi':case 'right':case 'iso':case 'between':return all(3);
    case 'sim':case 'cong':{const k=n>>1;return all(k).concat(all(k,k))}
    case 'onseg':case 'online':case 'mid':return [[1,2]];
    case 'quad':case 'cquad':case 'cycquad':case 'hbh':case 'hcn':case 'thoi':case 'vuong':case 'thang':case 'thangcan':case 'thangvuong':case 'dieu':return all(4);
    case 'inside':{const o=[];for(let i=1;i<n;i++)for(let j=i+1;j<n;j++)o.push([i,j]);return o}
    case 'symm':return n===4?[[2,3]]:[];
  }return []}
const H4_WHY={col:'bộ ba điểm phân biệt',cyc:'bộ điểm phân biệt',order:'bộ điểm phân biệt',par:'đường thẳng',perp:'đường thẳng',perpbis:'đường thẳng/đoạn thẳng',segcross:'đoạn thẳng',harm:'đoạn thẳng',conc:'đường thẳng',foot:'đường thẳng',inter:'đường thẳng',bis:'tia/đường thẳng',bisx:'tia/đường thẳng',diam:'đường kính',tri:'tam giác',equi:'tam giác',right:'góc',iso:'tam giác',between:'ba điểm phân biệt',sim:'tam giác',cong:'tam giác',onseg:'đoạn thẳng',online:'đường thẳng',mid:'đoạn thẳng',inside:'đa giác',symm:'đường thẳng'};
function h4degenerate(pts,c){
  const info=c&&c._h4;if(!info)return null;const nm=info.names,seen=new Set();
  for(const n of nm){if(seen.has(n))continue;seen.add(n);const p=pts&&pts[n];if(!p)continue;
    if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>1e100||Math.abs(p[1])>1e100)return {ok:null,verdict:'LỖI',level:'no',explain:'Toạ độ của điểm '+n+' không hợp lệ ('+(Array.isArray(p)?p.join(', '):String(p))+'): không phải số hữu hạn hoặc lớn bất thường — kiểm tra lại cách dựng hình.'}}
  const sc=scaleOf(pts)||0;
  for(const [i,j] of h4pairs(info.kw,nm.length)){const a=pts[nm[i]],b=pts[nm[j]];if(!a||!b||nm[i]===nm[j]&&info.kw!=='harm')continue;
    if(nm[i]===nm[j]||Math.hypot(a[0]-b[0],a[1]-b[1])<=1e-9*sc)return {ok:false,degenerate:true,verdict:'SUY BIẾN',level:'no',explain:'Hai điểm '+nm[i]+' và '+nm[j]+' trùng nhau trong bản vẽ nên '+(H4_WHY[info.kw]||'hình')+' '+nm[i]+nm[j]+' không xác định — khẳng định "'+info.kw+'" vô nghĩa ở hình này.'}}
  return null}
F.check=function(pts,c){
  try{
    const dg=h4degenerate(pts,c);if(dg)return dg;
    if(c.type==='expr'){const r=F.exprEq(pts,c.text);
      if(r.missing)return {ok:null,verdict:'THIẾU ĐIỂM',missing:r.missing,explain:r.explain};
      if(r.syntax)return {ok:null,verdict:'LỖI CÚ PHÁP',explain:r.explain};
      const o=V(r.ok,r.level,r.explain,{values:r.values,trueProductsAmong4:r.trueProductsAmong4});if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN';o.ok=false}return o}
    if(c.type==='harmonic'){const miss=missingOf(pts,c.names);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const r=F.harmonic(pts,...c.names),o=V(r.ok,r.level,r.explain,{crossRatio:r.crossRatio,fix:r.fix});if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN'}return o}
    if(c.type==='dangle'){const need=[];for(const s of c.sides)if(s.l1)need.push(...s.l1,...s.l2);const miss=missingOf(pts,need);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      let r;try{r=F.dangle(pts,c.sides)}catch(e){if(e instanceof H4Err)return {ok:false,degenerate:true,verdict:'SUY BIẾN',level:'no',explain:e.message};throw e}return V(r.ok,r.level,r.explain,{values:r.values})}
    if(c.type==='radax'){const miss=missingOf(pts,c.line);if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
      const C1=F.circleFrom(pts,c.circle,c.circles),C2=F.circleFrom(pts,c.circle2,c.circles),r=F.radicalAxis(pts,c.line,C1,C2),o=V(r.ok,r.level,r.explain);if(r.degenerate){o.degenerate=true;o.verdict='SUY BIẾN'}return o}
    if(c.type==='bisector'){const r=checkG(pts,c);if(!r||r.ok===null||r.degenerate)return r;
      if(c.external){ // phân giác NGOÀI: tia phải nằm trên đường phân giác ngoài của góc
        if(r.kind==='ngoài')return Object.assign({},r,{explain:r.explain.replace(/KHÔNG phải phân giác tro[^.]*\./,'').trim()});
        if(r.kind==='trong')return Object.assign({},r,{ok:false,verdict:'SAI',level:'no',explain:c.vertex+c.ray+' là phân giác TRONG, không phải phân giác ngoài của ∠'+c.angle[0]+c.vertex+c.angle[1]+'.'});
        return Object.assign({},r,{ok:false,verdict:r.verdict==='GẦN ĐÚNG'?'GẦN ĐÚNG':'SAI',explain:r.explain+' (không phải phân giác ngoài)'})}
      if(r.kind==='ngoài')return Object.assign({},r,{ok:false,verdict:'SAI',level:'no',explain:c.vertex+c.ray+' nằm trên đường phân giác NGOÀI của ∠'+c.angle[0]+c.vertex+c.angle[1]+', KHÔNG phải phân giác (trong). Nếu đúng là phân giác ngoài, viết: bisx '+c.vertex+' '+c.ray+' : '+c.angle[0]+' '+c.vertex+' '+c.angle[1]+'.'});
      return r}
  }catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}
  return checkG(pts,c)};
