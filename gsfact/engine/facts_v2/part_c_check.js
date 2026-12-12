// ================================================================== v2 — phần C: kiểm tra khẳng định, cú pháp khẳng định, API kiểu MCP, bản đọc hình
const lineAngle=(pts,p,q)=>{const u=sub(P(pts,p[1]),P(pts,p[0])),v=sub(P(pts,q[1]),P(pts,q[0])),a=Math.acos(Math.min(1,Math.abs(dot(u,v))/(len(u)*len(v)+1e-300)))*180/Math.PI;return a};
const segNames=tok=>{const m=tok.match(new RegExp('^('+NAMEPAT+')('+NAMEPAT+')$'));if(!m)throw new Error('không đọc được đoạn '+tok);return [m[1],m[2]]};
function V(ok,level,explain,extra){ // chuẩn hóa kết quả: ok CHỈ true khi đúng chính xác; gần đúng KHÔNG được coi là đúng
  const lv=level||(ok?'exact':'no');let verdict=ok?'ĐÚNG':'SAI',okk=!!ok;
  if(ok&&lv==='approx'){verdict='GẦN ĐÚNG';okk=false}
  const r={ok:okk,verdict,level:lv,explain};if(extra)Object.assign(r,extra);return r}
const relKey=s=>{if(!s)return null;const k=String(s).toLowerCase().trim();return REL_KEYS[k]||REL_KEYS[s]||k};
F.check=function(pts,c){const r=checkCore(pts,c);if(r&&r.degenerate&&r.ok===false)r.verdict='SUY BIẾN';return r};
function checkCore(pts,c){
  const need=[].concat(c.names||[],c.a&&Array.isArray(c.a)?c.a.flat(2):[],c.b&&Array.isArray(c.b)?c.b.flat(2):[],c.line?[].concat(c.line):[],c.of?[].concat(c.of):[],c.apex?[c.apex]:[],c.base||[],c.poly||[],c.tri||[],c.ang||[],c.lines?c.lines.flat():[],c.point?[c.point]:[],c.pq||[]).filter(x=>typeof x==='string'&&/^[A-Z]/.test(x));
  const miss=[...new Set(need.filter(x=>!pts[x]))];if(miss.length)return {ok:null,verdict:'THIẾU ĐIỂM',missing:miss,explain:'Hình không có điểm: '+miss.join(', ')};
  try{switch(c.type){
    case 'polygon':case 'quad':case 'convex_polygon':{const r=F.polygon(pts,c.names),dg=F.degenerateTriples(pts,c.names).filter(d=>d.level==='exact'),what=c.names.length===4?'tứ giác':'đa giác',need=c.type==='convex_polygon';
      if(dg.length)return V(false,'no','KHÔNG phải '+what+' '+nm(c.names)+': các điểm '+dg.map(d=>d.points.join('-')).join('; ')+' thẳng hàng (suy biến). '+r.explain,{detail:r,degenerate:true});
      if(!r.simple)return V(false,'no',r.explain,{detail:r});
      const al=r.alternatives||{},cv=al.convex||[];
      if(r.convex)return V(true,null,what+' '+nm(c.names)+' hợp lệ và LỒI.',{detail:r,convex:true});
      const ex=what+' '+nm(c.names)+' hợp lệ nhưng LÕM (đỉnh lõm: '+((r.reflex&&r.reflex.join(','))||'có')+'): không thể là tứ giác nội tiếp. '+(cv.length?'Thứ tự lồi: '+cv.join(', ')+'.':'KHÔNG có thứ tự nào của các điểm này tạo '+what+' lồi.');
      return V(!need,need?'no':null,ex,{detail:r,convex:false,warn:'LÕM'})}
    case 'triangle':{const t=F.triangle(pts,c.names);return V(!t.degenerate,null,t.explain,{detail:t,degenerate:!!t.degenerate})}
    case 'collinear':{const r=F.collinear(pts,c.names);return V(r.level!=='no',r.level,'Các điểm '+c.names.join(',')+(r.level!=='no'?' thẳng hàng ('+r.level+')'+(r.level==='approx'?' — CHỈ GẦN ĐÚNG trong bản vẽ':''):' KHÔNG thẳng hàng (độ lệch '+r.dev.toExponential(2)+')'))}
    case 'order':{const r=F.order(pts,c.names);return V(r.collinear&&r.matches,r.level,!r.collinear?'Không thẳng hàng.':(r.matches?'Thứ tự '+c.names.join('-')+' đúng.':'SAI thứ tự. Thứ tự đúng trên đường thẳng: '+r.actual.join('-')+' (không phải '+c.names.join('-')+').'),r.collinear?{actual:r.actual}:null)}
    case 'between':{const r=F.between(pts,c.names[0],c.names[1],c.names[2]);const ord=F.order(pts,c.names);
      return V(r.collinear&&r.between,r.level,c.names[1]+(r.collinear&&r.between?' nằm giữa ':' KHÔNG nằm giữa ')+c.names[0]+' và '+c.names[2]+(r.collinear?(r.between?'':'. Thứ tự đúng: '+ord.actual.join('-')):'. (Ba điểm không thẳng hàng)'),r.collinear?{actual:ord.actual}:null)}
    case 'cyclic':{const r=F.cyclic(pts,c.names);return V(r.ok,r.level,r.explain,{detail:{center:r.center,radius:r.radius,largestConcyclic:r.largestConcyclic,degenerateTriples:r.degenerateTriples}})}
    case 'diameter':{const r=F.diameter(pts,c.pq||c.a,c.names);return V(r.ok,r.ok?'exact':'no',r.explain,{detail:{on:r.on,off:r.off}})}
    case 'parallel':{const r=F.parallel(pts,c.a,c.b),a=lineAngle(pts,c.a,c.b);return V(r.level!=='no',r.level,c.a.join('')+(r.level!=='no'?' // ':' KHÔNG // ')+c.b.join('')+' (góc giữa hai đường = '+a.toFixed(4)+'°)'+(r.level==='approx'?' — CHỈ GẦN song song trong bản vẽ':''))}
    case 'perp':{const r=F.perpendicular(pts,c.a,c.b),a=lineAngle(pts,c.a,c.b);return V(r.level!=='no',r.level,c.a.join('')+(r.level!=='no'?' ⟂ ':' KHÔNG ⟂ ')+c.b.join('')+' (góc giữa hai đường = '+a.toFixed(4)+'°)'+(r.level==='approx'?' — CHỈ GẦN vuông trong bản vẽ':''))}
    case 'concurrent':{const r=F.concurrent(pts,c.lines);return V(r.ok,r.level,'Các đường '+c.lines.map(l=>l.join('')).join(', ')+(r.ok?' đồng quy ('+r.level+')':' KHÔNG đồng quy'))}
    case 'similar':{const r=F.similarBest(pts,c.a,c.b);return V(r.claimedOk,r.level,r.explain,{fix:r.fix,correct:r.correct,degenerate:!!r.degenerate})}
    case 'len':{const r=F.cmpLen(pts,c.a,c.b),want=c.rel||'=';let ok=want==='<'?r.rel_sym==='<':(want==='>'?r.rel_sym==='>':r.level!=='no');
      if((want==='<'||want==='>')&&r.level==='approx')return V(false,'approx',c.a.join('')+' và '+c.b.join('')+' gần BẰNG nhau trong bản vẽ ('+r.x.toFixed(4)+' và '+r.y.toFixed(4)+'): KHÔNG thể khẳng định '+c.a.join('')+' '+want+' '+c.b.join('')+' từ hình.');
      return V(ok,want==='='?r.level:'exact',c.a.join('')+' '+r.rel_sym+' '+c.b.join('')+' trong hình ('+r.x.toFixed(4)+' và '+r.y.toFixed(4)+')'+(want==='='&&r.level==='approx'?' — CHỈ GẦN bằng nhau':''))}
    case 'angexpr':{const r=F.angExprEq(pts,c.text);return V(r.ok,r.level,r.explain,{values:r.values,degenerate:!!r.degenerate})}
    case 'congruent':{const r=F.congruentBest(pts,c.a,c.b);return V(r.claimedOk,r.level,r.explain,{fix:r.fix,degenerate:!!r.degenerate})}
    case 'expr':{const r=F.exprEq(pts,c.text);return V(r.ok,r.level,r.explain,{values:r.values,trueProductsAmong4:r.trueProductsAmong4})}
    case 'angle':{const r=F.angleInfo(pts,...c.names);if(c.value==null)return V(r.valid,r.valid?'exact':'no',r.explain,{deg:r.deg,degenerate:!r.valid&&r.degenerate});
      if(!r.valid)return V(false,'no',r.explain+' Không thể có '+ang3(...c.names)+' = '+c.value+'°.',{deg:r.deg,degenerate:true});
      const d=Math.abs(r.deg-c.value)/180,lv=cls(d);return V(lv!=='no',lv,ang3(...c.names)+' = '+r.deg.toFixed(4)+'°'+(lv!=='no'?(lv==='approx'?' — CHỈ GẦN '+c.value+'° trong bản vẽ':' = '+c.value+'° ĐÚNG'):' ≠ '+c.value+'°'),{deg:r.deg})}
    case 'right':{const r=F.angleInfo(pts,...c.names);if(!r.valid)return V(false,'no',r.explain,{degenerate:true});const lv=cls(Math.abs(Math.cos(r.deg*Math.PI/180)));return V(lv!=='no',lv,ang3(...c.names)+' = '+r.deg.toFixed(4)+'°'+(lv==='exact'?' = 90° ĐÚNG':(lv==='approx'?' — CHỈ GẦN vuông trong bản vẽ':' ≠ 90° (KHÔNG vuông)')),{deg:r.deg})}
    case 'angle_eq':{const x=F.angleInfo(pts,...c.a),y=F.angleInfo(pts,...c.b);
      if(!x.valid||!y.valid)return V(false,'no','Có góc suy biến: '+[!x.valid?x.explain:null,!y.valid?y.explain:null].filter(Boolean).join(' '),{degenerate:true});
      const d=Math.abs(x.deg-y.deg)/180,lv=cls(d),rel=F.angleRel(pts,c.a,c.b);
      return V(lv!=='no',lv,ang3(...c.a)+' = '+x.deg.toFixed(4)+'°, '+ang3(...c.b)+' = '+y.deg.toFixed(4)+'° → '+(lv==='exact'?'BẰNG NHAU':(lv==='approx'?'chỉ GẦN bằng nhau trong bản vẽ':'KHÔNG bằng nhau'))+(rel.why&&rel.key!=='khac'?'. Quan hệ: '+rel.why:''),{relation:rel.relation})}
    case 'angle_rel':{const r=F.angleRel(pts,c.a,c.b),want=relKey(c.rel);
      if(r.key==='degenerate')return V(false,'no',r.explain,{degenerate:true});
      let ok=want==='equal'?r.equal!=='no':(r.key===want);
      if(!ok&&want==='dongvi'&&r.key==='canhsong')ok=true;
      return V(ok,ok?(r.equal==='no'&&r.supplementary!=='no'?'exact':(r.equal||'exact')):'no',(ok?'ĐÚNG: ':'SAI: ')+(c.rel?('quan hệ "'+c.rel+'" — '):'')+r.explain,{relation:r.relation,actualRelation:r.key,equal:r.equal,supplementary:r.supplementary})}
    case 'exterior':{const r=F.exterior(pts,c.ang,c.tri,c.at);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'midpoint':{const r=F.isMidpoint(pts,c.point,c.of);return V(r.ok,r.level,r.explain)}
    case 'perpbis':{const r=F.perpBisector(pts,c.line,c.of);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'isosceles':{const r=F.isosceles(pts,c.apex,c.base);return V(r.ok,r.level,r.explain)}
    case 'sameside':{const r=F.sameSide(pts,c.a[0],c.a[1],c.line);return V(r.ok,r.ok?'exact':'no',r.explain)}
    case 'inside':{const r=F.inside(pts,c.point,c.poly);return V(r.inside,r.inside?'exact':'no',r.explain)}
    case 'quadtype':{const q=F.quadType(pts,c.names),ok=q.types.includes(c.kind);return V(ok,ok?'exact':'no',ok?c.names.join('')+' là '+c.kind:c.names.join('')+(q.polygon.simple&&q.polygon.convex?' KHÔNG phải '+c.kind+' (loại thực tế: '+(q.types.join(', ')||'tứ giác thường')+')':': '+q.polygon.explain))}
    default:return {ok:null,verdict:'KHÔNG HỖ TRỢ',explain:'Loại khẳng định chưa hỗ trợ: '+c.type};
  }}catch(e){return {ok:null,verdict:'LỖI',explain:'Không đánh giá được: '+String(e&&e.message||e)}}}
// ------------------------------------------------------------------ cú pháp khẳng định gọn (AI hoặc người đều viết được)
//  cquad A B C D (lồi) | col A B C | order B K M | between B M K (M giữa B,K) | tri A B C | quad H M C F | cyc A M H D C | diam H C : A M D
//  par A M | B C | perp A M | E D | sim E D C ~ A B C | len AB < CD | eq MN/BD = DN/ED | ang H C F [= 90] | ang A E H = ang C E D
//  angx ∠CED = 90° - ∠ACB = ∠ABC | cong E H A ~ E H M | angrel A E H ~ C E D : doidinh | ext B H M of K H M | mid N A M | perpbis E D | A M | iso H : K M | sameside A C | H D | inside P : A B C | right A V C
F.parse=function(text){
  const s=String(text).trim(),sp=x=>x.trim().split(/\s+/).filter(Boolean),kw=sp(s)[0].toLowerCase(),rest=s.slice(s.search(/\s|$/)).trim();
  switch(kw){
    case 'col':case 'collinear':return {type:'collinear',names:sp(rest)};
    case 'order':return {type:'order',names:sp(rest)};
    case 'between':return {type:'between',names:sp(rest)};
    case 'tri':case 'triangle':return {type:'triangle',names:sp(rest)};
    case 'quad':case 'poly':case 'polygon':return {type:'polygon',names:sp(rest)};
    case 'cquad':case 'convex':return {type:'convex_polygon',names:sp(rest)};
    case 'cyc':case 'cyclic':return {type:'cyclic',names:sp(rest)};
    case 'diam':{const [a,b]=rest.split(':');return {type:'diameter',pq:sp(a),names:sp(b)}}
    case 'par':case 'perp':{const [a,b]=rest.split('|');return {type:kw==='par'?'parallel':'perp',a:sp(a),b:sp(b)}}
    case 'conc':return {type:'concurrent',lines:rest.split('|').map(sp)};
    case 'sim':{const [a,b]=rest.split('~');return {type:'similar',a:sp(a),b:sp(b)}}
    case 'len':{const m=rest.match(/^(\S+)\s*(<|>|=)\s*(\S+)$/);return {type:'len',a:segNames(m[1]),b:segNames(m[3]),rel:m[2]}}
    case 'eq':return {type:'expr',text:rest};
    case 'ang':{const mm=rest.match(/^(.*?)=\s*ang\s+(.*)$/i);if(mm)return {type:'angle_eq',a:sp(mm[1]),b:sp(mm[2])};const m2=rest.match(/^(.*?)=\s*([\d.]+)$/);return m2?{type:'angle',names:sp(m2[1]),value:parseFloat(m2[2])}:{type:'angle',names:sp(rest)}}
    case 'right':return {type:'right',names:sp(rest)};
    case 'angx':return {type:'angexpr',text:rest};
    case 'cong':{const [a,b]=rest.split('~');return {type:'congruent',a:sp(a),b:sp(b)}}
    case 'angrel':{const [ab,rel]=rest.split(':'),[a,b]=ab.split('~');return {type:'angle_rel',a:sp(a),b:sp(b),rel:(rel||'equal').trim()}}
    case 'ext':{const m=rest.match(/^(.*?)\s+of\s+(.*)$/i);const t=sp(m[2]);return {type:'exterior',ang:sp(m[1]),tri:t,at:sp(m[1])[1]}}
    case 'mid':{const t=sp(rest);return {type:'midpoint',point:t[0],of:[t[1],t[2]]}}
    case 'perpbis':{const [a,b]=rest.split('|');return {type:'perpbis',line:sp(a),of:sp(b)}}
    case 'iso':{const [a,b]=rest.split(':');return {type:'isosceles',apex:sp(a)[0],base:sp(b)}}
    case 'sameside':{const [a,b]=rest.split('|');return {type:'sameside',a:sp(a),line:sp(b)}}
    case 'inside':{const [a,b]=rest.split(':');return {type:'inside',point:sp(a)[0],poly:sp(b)}}
    default:throw new Error('không hiểu khẳng định: '+s)}};
F.checkText=function(pts,text){let c;try{c=F.parse(text)}catch(e){return {claim:text,ok:null,verdict:'LỖI CÚ PHÁP',explain:String(e.message)}}const r=F.check(pts,c);r.claim=text;return r};
// kiểm tra qua nhiều bản vẽ của cùng cấu hình: luôn đúng hay chỉ trùng hợp?
F.checkAcross=function(instances,claim){
  const base0=instances[0],c=typeof claim==='string'?F.parse(claim):claim,rs=instances.map(p=>F.check(p,c)),same=instances.map((I,i)=>i===0||!F.sameConfig||F.sameConfig(base0,I));
  const good=rs.filter(r=>r.ok===true).length,nS=same.filter(Boolean).length,goodS=rs.filter((r,i)=>same[i]&&r.ok===true).length,all=instances.length,base=rs[0];
  let g;
  if(good===all)g='LUÔN ĐÚNG (thuộc cấu hình)';
  else if(good===0)g='LUÔN SAI';
  else if(base.ok===true&&goodS===nS&&nS>=3)g='ĐÚNG KHI CÁC ĐIỂM CÙNG THỨ TỰ NHƯ HÌNH NÀY (phụ thuộc cấu hình; ở thứ tự khác có thể sai)';
  else if(base.ok===true)g=(good===1?'CHỈ ĐÚNG Ở BẢN VẼ NÀY':'CHỈ ĐÚNG Ở MỘT SỐ HÌNH')+' (trùng hợp do cách vẽ, KHÔNG dùng làm sự thật)';
  else g='CHỈ ĐÚNG Ở MỘT SỐ HÌNH (phụ thuộc cách vẽ, không dùng làm sự thật)';
  const warn=(good>0&&good<all)?('  ⚠ Chỉ đúng ở '+good+'/'+all+' bản vẽ'+(nS<all?' ('+goodS+'/'+nS+' bản vẽ cùng thứ tự điểm)':'')+': '+(base.ok===true&&goodS===nS&&nS>=3?'tính chất này phụ thuộc vị trí tương đối của các điểm.':'đây là trùng hợp của bản vẽ, không phải tính chất của hình.')):'';
  return Object.assign({},base,{claim:typeof claim==='string'?claim:undefined,holdsIn:good+'/'+all,holdsSameConfig:goodS+'/'+nS,generic:g,explain:base.explain+warn})};
// ------------------------------------------------------------------ API kiểu MCP: một hàm vào ra JSON
F.run=function(req){
  const pts=req.pts,inst=req.instances;
  switch(req.op){
    case 'check':return inst?F.checkAcross(inst,req.claim):(typeof req.claim==='string'?F.checkText(pts,req.claim):F.check(pts,req.claim));
    case 'batch':{const out=req.claims.map(c=>inst?F.checkAcross(inst,c):(typeof c==='string'?F.checkText(pts,c):F.check(pts,c)));
      const cnt={};for(const r of out)cnt[r.verdict]=(cnt[r.verdict]||0)+1;const res={results:out,summary:cnt,wrong:out.filter(r=>r.ok===false).map(r=>r.claim||r.explain)};
      if(inst)res.accidental=out.filter(r=>r.ok===true&&/CHỈ ĐÚNG|CÙNG THỨ TỰ/.test(r.generic||'')).map(r=>(r.claim||'')+' — '+r.generic);return res}
    case 'describe':return {text:F.describe(pts,req.opts||{})};
    case 'mine':return F.mine(pts,req.opts||{});
    case 'angle':return F.angleInfo(pts,...req.names);
    case 'angleRel':return F.angleRel(pts,req.a,req.b);
    case 'facts':return F.facts(pts,req.opts||{});
    case 'generic':return F.generic(inst,req.opts||{});
    default:return {error:'op không hợp lệ: '+req.op}}};
F.ops=['check','batch','describe','mine','angle','angleRel','facts','generic'];
// ------------------------------------------------------------------ bản đọc hình cho AI (có mục "bẫy")
F.describe=function(pts,opts){
  opts=opts||{};const m=opts._m||F.mine(pts,opts),out=[],names=Object.keys(pts),cap=opts.cap||40,gl=opts._genLines||null;
  const lim=(arr,f)=>{const a=arr.slice(0,cap).map(f);if(arr.length>cap)a.push('… (+'+(arr.length-cap)+')');return a};
  if(m.collinear.length)out.push('THẲNG HÀNG — thứ tự ĐÚNG trên đường (điểm ở giữa nằm giữa hai điểm kề nó): '+lim(m.collinear,g=>g.points.join('-')).join('; '));
  if(m.degenerate.length)out.push('BẪY SUY BIẾN — ba điểm thẳng hàng, KHÔNG được dùng làm tam giác/góc/tứ giác/đường tròn: '+lim(m.degenerate,t=>'{'+t.join(',')+'}').join(' '));
  const al=[];for(const v of names){let cl=rayClusters(pts,v,names);if(gl){const o2=[];for(const c of cl){const by={};for(const x of c.members){const li=gl.findIndex(L=>L.includes(v)&&L.includes(x));if(li>=0)(by[li]=by[li]||[]).push(x)}for(const key in by)o2.push({members:by[key],dir:c.dir,li:key})}cl=o2}const same=cl.filter(c=>c.members.length>=2).map(c=>{const o=c.members.slice().sort((a,b)=>len(sub(pts[a],pts[v]))-len(sub(pts[b],pts[v])));return 'tia '+v+o.join(' ≡ tia '+v)});
    const opp=[];for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++)if(cl[i].li===cl[j].li&&Math.abs(cross(cl[i].dir,cl[j].dir))<EX&&dot(cl[i].dir,cl[j].dir)<0)opp.push('tia '+v+cl[i].members[0]+' đối tia '+v+cl[j].members[0]);
    if(same.length||opp.length)al.push(v+': '+same.concat(opp).join(', '))}
  if(al.length)out.push('TIA TRÙNG / TIA ĐỐI (tên khác nhau có thể là CÙNG MỘT góc; đừng gọi là đối đỉnh): '+lim(al,x=>x).join(' | '));
  if(m.cocircular.length)out.push('ĐỒNG VIÊN: '+lim(m.cocircular,g=>g.points.join(',')+(g.centerName?' (tâm '+g.centerName+')':'')+(g.diameters&&g.diameters.length?' (đường kính '+g.diameters.map(d=>d.join('')).join(',')+')':'')).join('; '));
  if(m.rightAngles.length)out.push('GÓC VUÔNG: '+lim(m.rightAngles,r=>r.vertex?'tại '+r.vertex+' giữa tia '+r.rays[0].join('/')+' và tia '+r.rays[1].join('/'):r.lines.join(' ⟂ ')+' (giao điểm không tên)').join('; '));
  if(m.parallel.length)out.push('SONG SONG: '+lim(m.parallel,g=>g.lines.join(' // ')).join('; '));
  if(m.perpendicular.length)out.push('VUÔNG GÓC: '+lim(m.perpendicular,g=>g.lines.join(' ⟂ ')).join('; '));
  if(m.midpoint.length)out.push('TRUNG ĐIỂM: '+lim(m.midpoint,g=>g.point+' của '+g.of.join('')).join('; '));
  if(m.perpBisectors.length)out.push('TRUNG TRỰC: '+lim(m.perpBisectors,g=>g.line.join('')+' là trung trực của '+g.of.join('')).join('; '));
  if(m.equidistant.length)out.push('TÂM CÁCH ĐỀU (điểm cách đều ≥3 điểm, tức là tâm đường tròn qua chúng): '+lim(m.equidistant,g=>g.center+' cách đều '+g.points.join(',')).join('; '));
  if(m.isosceles.length)out.push('TAM GIÁC CÂN: '+lim(m.isosceles,g=>'△'+g.base[0]+g.apex+g.base[1]+' cân tại '+g.apex).join('; '));
  if(m.equalLen.length)out.push('ĐỘ DÀI BẰNG NHAU: '+lim(m.equalLen,g=>g.segments.join('=')).join('; '));
  if(m.equalAngles.length)out.push('GÓC BẰNG NHAU (lý do): '+lim(m.equalAngles,g=>g.angles.map(a=>ang3(...a)).join(' = ')+(()=>{const rl=g.relations.filter(x=>!/không nhận dạng|cùng đỉnh, khác tia/.test(x)),dg=g.deg==null?'':g.deg.toFixed(2)+'°';return (dg||rl.length)?' ('+dg+(rl.length?(dg?'; ':'')+rl.join('/'):'')+')':''})()).join('; '));
  if(m.similar.length)out.push('TAM GIÁC ĐỒNG DẠNG (đỉnh viết theo thứ tự tương ứng ĐÚNG): '+lim(m.similar,g=>g.triangles.map(t=>'△'+t.join('')).join(' ~ ')+(g.congruent?' (bằng nhau)':'')).join('; '));
  if(m.concurrent.length)out.push('ĐỒNG QUY tại điểm không tên: '+lim(m.concurrent,g=>g.lines.join(', ')).join('; '));
  if(opts.edges){const adj={};for(const [a,b] of opts.edges){(adj[a]=adj[a]||new Set()).add(b);(adj[b]=adj[b]||new Set()).add(a)}
    const tri=[],quad=[];const ns=Object.keys(adj).sort();
    for(let i=0;i<ns.length;i++)for(let j=i+1;j<ns.length;j++){if(!adj[ns[i]].has(ns[j]))continue;for(let k=j+1;k<ns.length;k++){if(adj[ns[i]].has(ns[k])&&adj[ns[j]].has(ns[k])){const t=F.triangle(pts,[ns[i],ns[j],ns[k]]);if(!t.degenerate)tri.push(t.explain)}}}
    for(let i=0;i<ns.length;i++)for(let j=0;j<ns.length;j++){if(j===i||!adj[ns[i]].has(ns[j]))continue;for(let k=0;k<ns.length;k++){if(k===i||k===j||!adj[ns[j]].has(ns[k]))continue;for(let l=0;l<ns.length;l++){if([i,j,k].includes(l)||!adj[ns[k]].has(ns[l])||!adj[ns[l]].has(ns[i]))continue;
      const cyc=[ns[i],ns[j],ns[k],ns[l]];if(cyc[0]!==cyc.slice().sort()[0]||cyc[1]>cyc[3])continue;const pg=F.polygon(pts,cyc);if(pg.simple&&pg.convex){const qt=F.quadType(pts,cyc).types;quad.push(cyc.join('')+(qt.length?' ('+qt.join(', ')+')':''))}}}}
    if(tri.length)out.push('TAM GIÁC (từ các đoạn đã vẽ): '+tri.join(' | '));
    if(quad.length)out.push('TỨ GIÁC LỒI (đỉnh theo thứ tự, từ các đoạn đã vẽ): '+quad.join('; '))}
  if(F._extraSections)F._extraSections(pts,m,opts,out,lim);
  let txt=out.join('\n'),max=opts.maxChars||7000;
  if(txt.length>max)txt=txt.slice(0,max)+'\n… (đã rút gọn vì quá dài; dùng op "mine"/"check" để hỏi phần còn lại)';
  return txt};
