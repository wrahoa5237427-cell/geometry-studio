
// ================================================================== v3.2 — phần G: nối với app (kiểm có đường tròn khai báo, báo cáo cho AI)
F.version='3.2';
// Kiểm MỘT khẳng định (chuỗi cú pháp gọn hoặc khẳng định đã parse). opts.circles: đường tròn khai báo trong hình (khóa = tên tâm, vd {O:{c:'O',through:'B'}});
// opts.instances: các bản vẽ khác CÙNG cấu hình ⇒ trả thêm holdsIn/generic (luôn đúng hay chỉ trùng hợp). Không bao giờ ném lỗi: lỗi thành verdict.
F.checkWith=function(pts,claim,opts){
  opts=opts||{};let c;
  if(typeof claim==='string'){try{c=F.parse(claim)}catch(e){return {claim,ok:null,verdict:'LỖI CÚ PHÁP',explain:String(e&&e.message||e)}}}
  else c=Object.assign({},claim);
  if(opts.circles)c.circles=Object.assign({},c.circles||{},opts.circles);
  let r;
  try{r=opts.instances&&opts.instances.length?F.checkAcross([pts].concat(opts.instances),c):F.check(pts,c)}
  catch(e){return {claim:typeof claim==='string'?claim:undefined,ok:null,verdict:'LỖI',explain:String(e&&e.message||e)}}
  if(typeof claim==='string')r.claim=claim;
  return r};
// ------------------------------------------------------------------ báo cáo cho AI/người: R = {results[], unparsed[]?}; mỗi result: {claim, ok, verdict, explain, suggest?, holdsIn?, generic?, src?}
// Thứ tự ưu tiên khi quá dài: SAI (kèm lý do, gợi ý) → ĐÚNG NHƯNG TRÙNG HỢP → KHÔNG ĐỌC ĐƯỢC → danh sách ĐÚNG (rút gọn trước tiên).
F.formatReport=function(R,opts){
  opts=opts||{};const max=opts.maxChars||12000,res=R.results||[],unp=R.unparsed||[],par=R.partial||[];
  const clip=(s,n)=>{s=String(s==null?'':s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1)+'…':s};
  const cnt={};for(const r of res)cnt[r.verdict]=(cnt[r.verdict]||0)+1;
  const isAcc=r=>r.ok===true&&/CHỈ ĐÚNG|CÙNG THỨ TỰ/.test(r.generic||'');
  const bad=res.filter(r=>r.ok===false||r.ok===null),acc=res.filter(isAcc),good=res.filter(r=>r.ok===true&&!isAcc(r));
  const accHard=acc.filter(r=>/CHỈ ĐÚNG/.test(r.generic)),accOrder=acc.filter(r=>!/CHỈ ĐÚNG/.test(r.generic));
  const nInst=(()=>{const m=res.map(r=>/\/(\d+)$/.exec(r.holdsIn||'')).find(Boolean);return m?+m[1]:0})();
  const head=[];
  head.push('KẾT QUẢ SOI FACT — '+res.length+' khẳng định về hình'+(unp.length?', '+unp.length+' câu chưa đọc được':'')+(par.length?', '+par.length+' câu chỉ đọc được một phần':'')+'.');
  head.push('Tổng: '+(['ĐÚNG','SAI','GẦN ĐÚNG','SUY BIẾN','THIẾU ĐIỂM','LỖI CÚ PHÁP','KHÔNG HỖ TRỢ','LỖI'].filter(k=>cnt[k]).map(k=>k+' '+cnt[k]).join(' · ')||'(trống)')+(acc.length?' · trong đó '+acc.length+' ĐÚNG NHƯNG CHỈ DO TRÙNG HỢP/PHỤ THUỘC THỨ TỰ':'')+'.');
  if(nInst)head.push('Đã đối chiếu trên '+nInst+' bản vẽ cùng cấu hình (vẽ lại hình, điểm tự do nhích nhẹ): "luôn đúng" = tính chất của hình; "chỉ đúng ở bản vẽ này" = trùng hợp do toạ độ.');
  else head.push('Chưa đối chiếu nhiều bản vẽ: khẳng định ĐÚNG có thể chỉ đúng do toạ độ "đẹp" của hình hiện tại.');
  const sec=[];
  const badLines=bad.map((r,i)=>{const o=[(i+1)+'. ['+r.verdict+'] '+clip(r.claim,160)+(r.holdsIn&&!/^0\//.test(r.holdsIn)?'   (đúng ở '+r.holdsIn+' bản vẽ)':'')];
    if(r.src)o.push('   câu gốc: “'+clip(r.src,220)+'”');
    o.push('   lý do: '+clip(r.explain,opts.expLen||380));
    if(r.suggest)o.push('   gợi ý: '+clip(r.suggest,300));
    return o.join('\n')});
  if(bad.length)sec.push({k:'bad',t:'✗ KHÔNG ĐÚNG ('+bad.length+') — sửa lại hoặc bỏ trước khi viết tiếp:',lines:badLines});
  const accLine=r=>'- '+clip(r.claim,140)+' → '+(/CHỈ ĐÚNG/.test(r.generic)?'chỉ đúng ở '+r.holdsIn+' bản vẽ: TRÙNG HỢP, KHÔNG dùng làm sự thật':'phụ thuộc thứ tự các điểm (đúng khi sắp xếp giống hình này)');
  if(acc.length)sec.push({k:'acc',t:'⚠ ĐÚNG NHƯNG KHÔNG ĐÁNG TIN ('+acc.length+'):',lines:accHard.concat(accOrder).map(accLine)});
  if(unp.length)sec.push({k:'unp',t:'? CHƯA ĐỌC ĐƯỢC ('+unp.length+' câu có ký hiệu hình nhưng chưa trích được khẳng định nào — hãy tự rà các câu này):',lines:unp.map(u=>'- “'+clip(typeof u==='string'?u:(u.src||u.text||''),200)+'”')});
  if(par.length)sec.push({k:'par',t:'~ CHỈ ĐỌC ĐƯỢC MỘT PHẦN ('+par.length+' câu — phần chưa đọc KHÔNG được kiểm chứng; viết lại phần đó thành khẳng định riêng hoặc ghi rõ "chưa kiểm bằng máy"):',lines:par.map(u=>'- “'+clip(u.src||'',200)+'”'+(u.note?' → '+clip(u.note,160):''))});
  if(good.length)sec.push({k:'ok',t:'✓ ĐÚNG ('+good.length+'):',lines:[good.map(r=>clip(r.claim,100)).join('; ')],tail:true});
  const build=()=>head.concat(sec.flatMap(s=>['',s.t].concat(s.lines))).join('\n');
  let txt=build();
  // quá dài: (1) rút gọn danh sách ĐÚNG, (2) rút gọn lý do dài, (3) cắt bớt các mục cuối của từng phần (có ghi rõ số mục bị lược)
  if(txt.length>max){const s=sec.find(x=>x.k==='ok');if(s){let n=good.length;while(n>0&&build().length>max){n=Math.floor(n*0.6);s.lines=[good.slice(0,n).map(r=>clip(r.claim,100)).join('; ')+(n<good.length?' … (+'+(good.length-n)+' mục nữa, hỏi riêng bằng khẳng định)':'')]}
      if(n===0)s.lines=['(đã lược '+good.length+' khẳng định đúng để vừa độ dài; số lượng ở dòng "Tổng")']}
    txt=build()}
  if(txt.length>max){const s=sec.find(x=>x.k==='bad');if(s){let L=opts.expLen||380;while(L>120&&build().length>max){L=Math.floor(L*0.7);s.lines=bad.map((r,i)=>{const o=[(i+1)+'. ['+r.verdict+'] '+clip(r.claim,140)];if(r.src)o.push('   câu gốc: “'+clip(r.src,140)+'”');o.push('   lý do: '+clip(r.explain,L));if(r.suggest&&L>200)o.push('   gợi ý: '+clip(r.suggest,200));return o.join('\n')})}}
    txt=build()}
  if(txt.length>max){for(const k of ['acc','unp','par','bad']){const s=sec.find(x=>x.k===k);if(!s)continue;const keep=Math.max(3,Math.floor(s.lines.length*0.5));if(s.lines.length>keep){const n=s.lines.length-keep;s.lines=s.lines.slice(0,keep).concat(['… (+'+n+' mục nữa; hỏi riêng từng khẳng định)'])}if(build().length<=max)break}
    txt=build()}
  if(txt.length>max)txt=txt.slice(0,max-1)+'…';
  return txt};
F.ops=(F.ops||[]).concat(['formatReport']);
// ------------------------------------------------------------------ bảng cú pháp khẳng định (cho hộp "Soi fact" và cho AI tra). Mỗi ví dụ đều được test parse + kiểm được.
//  [nhóm, từ khóa, mẫu, ý nghĩa, ví dụ]
F.syntax=[
 ['Vị trí điểm','col','col A B C …','các điểm thẳng hàng','col A H B'],
 ['Vị trí điểm','order','order A B C D','các điểm thẳng hàng và nằm ĐÚNG theo thứ tự này','order B D C'],
 ['Vị trí điểm','between','between A H B','H nằm giữa A và B','between A H B'],
 ['Vị trí điểm','onseg','onseg H A B','H thuộc đoạn AB','onseg H A B'],
 ['Vị trí điểm','onray','onray H A B','H thuộc tia AB (gốc A)','onray H A B'],
 ['Vị trí điểm','online','online H A B','H thuộc đường thẳng AB (có thể ngoài đoạn)','online H A B'],
 ['Vị trí điểm','mid','mid M A B','M là trung điểm AB','mid M A B'],
 ['Vị trí điểm','inside','inside P : A B C','P nằm TRONG tam giác/đa giác ABC','inside P : A B C'],
 ['Vị trí điểm','sameside','sameside A C | H D','A và C cùng phía đường thẳng HD','sameside A C | H D'],
 ['Vị trí điểm','segcross','segcross A C | B D','hai đoạn AC và BD cắt nhau','segcross A C | B D'],
 ['Vị trí điểm','inter','inter K : A B | C D','K là giao điểm của hai đường thẳng AB và CD','inter K : A B | C D'],
 ['Vị trí điểm','foot','foot H A | B C','H là chân đường vuông góc hạ từ A xuống BC','foot H A | B C'],
 ['Vị trí điểm','symm','symm A D : O  |  symm A D | B C','D đối xứng với A qua tâm O  |  qua đường thẳng BC','symm A D : O'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','tri','tri A B C','ABC là tam giác thật (3 điểm không thẳng hàng)','tri A B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','quad','quad A B C D','ABCD là tứ giác thật (các cạnh AB,BC,CD,DA không tự cắt) — ABDC có thể KHÔNG phải','quad A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','cquad','cquad A B C D','ABCD là tứ giác LỒI','cquad A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','hbh','hbh A B C D  (cũng: hcn, thoi, vuong, thang, thangcan, thangvuong, dieu)','ABCD là hình bình hành (chữ nhật, thoi, vuông, thang, thang cân, thang vuông, diều); kiểm cả thứ tự đỉnh','hbh A B C D'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','equi','equi A B C','tam giác ABC đều','equi A B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','iso','iso A : B C','tam giác ABC cân tại A (đáy BC)','iso A : B C'],
 ['Tam giác, tứ giác (đỉnh viết theo ĐÚNG thứ tự liên tiếp quanh chu vi)','right','right B A C','góc BAC vuông (đỉnh là điểm GIỮA)','right B A C'],
 ['Đường tròn','cyc','cyc A B C D','các điểm cùng thuộc một đường tròn','cyc A B C D'],
 ['Đường tròn','cycquad','cycquad A B C D','ABCD là tứ giác NỘI TIẾP (đúng thứ tự đỉnh)','cycquad A B C D'],
 ['Đường tròn','diam','diam B C : A D','BC là đường kính của đường tròn đi qua A, D','diam B C : A D'],
 ['Đường tròn','on','on (O) : A B C','A, B, C thuộc đường tròn (O). (O)=tâm O; (O;B)=tâm O qua B; (BC)=đường kính BC; (ABC)=qua 3 điểm','on (O) : A B C'],
 ['Đường tròn','tan','tan A T | (O) : T','đường thẳng AT tiếp xúc đường tròn (O) tại T','tan A T | (O) : T'],
 ['Đường tròn','tan2','tan2 (O) | (I)','hai đường tròn tiếp xúc nhau','tan2 (O) | (I)'],
 ['Đường đặc biệt','center','center H : A B C : H','H là điểm đặc biệt của △ABC: G trọng tâm, O ngoại tiếp, H trực tâm, I nội tiếp, N Euler','center H : A B C : H'],
 ['Đường đặc biệt','bis','bis A D : B A C  (cũng: bis A D : B C)','tia AD là phân giác TRONG của góc BAC (điểm giữa của góc phải là gốc tia A). Nếu AD là phân giác NGOÀI thì báo SAI và gợi ý bisx','bis A D : B A C'],
 ['Đường đặc biệt','bisx','bisx A D : B A C','tia AD là phân giác NGOÀI của góc BAC','bisx A D : B A C'],
 ['Đường đặc biệt','harm','harm A B C D','hàng điều hoà: (A,B;C,D) = −1 — C và D chia AB (trong, ngoài) theo cùng một tỉ số. Nếu sai sẽ gợi ý cách ghép đúng','harm A B C D'],
 ['Đường đặc biệt','radax','radax A B | (O) | (I)','đường thẳng AB là trục đẳng phương của hai đường tròn (O) và (I) (hai điểm của AB có cùng phương tích với cả hai đường tròn)','radax A B | (O) | (I)'],
 ['Đường đặc biệt','perpbis','perpbis E D | A M','đường thẳng ED là trung trực của đoạn AM','perpbis E D | A M'],
 ['Quan hệ giữa các đường','par','par A M | B C','AM song song BC','par A M | B C'],
 ['Quan hệ giữa các đường','perp','perp A M | E D','AM vuông góc ED','perp A M | E D'],
 ['Quan hệ giữa các đường','conc','conc A D | B E | C F','các đường AD, BE, CF đồng quy','conc A D | B E | C F'],
 ['Đồng dạng, bằng nhau','sim','sim E D C ~ B A C','△EDC ∼ △BAC — đỉnh viết đúng thứ tự TƯƠNG ỨNG (E↔B, D↔A, C↔C)','sim E D C ~ B A C'],
 ['Đồng dạng, bằng nhau','cong','cong E H A ~ E H M','△EHA = △EHM (bằng nhau, đúng thứ tự tương ứng)','cong E H A ~ E H M'],
 ['Độ dài, góc, tỉ số','len','len AB < CD','so sánh độ dài hai đoạn (<, >, =)','len AB < CD'],
 ['Độ dài, góc, tỉ số','eq','eq AE*BC = EH*AB','đẳng thức độ dài, tích, tỉ số, ví dụ MN/BD = DN/ED; diện tích S(ABC) hoặc [ABC]; chuỗi a = b = c','eq AE*BC = EH*AB'],
 ['Độ dài, góc, tỉ số','eq','eq AB^2 + AC^2 = BC^2  |  eq AB + AC > BC','luỹ thừa ^, căn sqrt(…), abs(…), pi; so sánh = < > <= >= != (so sánh chặt mà hai vế chỉ GẦN bằng nhau thì báo GẦN ĐÚNG, không tính là đúng)','eq AB^2 + AC^2 = BC^2'],
 ['Độ dài, góc, tỉ số','eq','eq AB / sin(∠ACB) = 2*OA','góc ∠ABC (đỉnh ở giữa, đơn vị ĐỘ) và sin cos tan cot asin acos atan (đối số tính bằng độ) dùng được trong mọi biểu thức','eq AB / sin(∠ACB) = 2*OA'],
 ['Độ dài, góc, tỉ số','eq','eq d(A,BC) * BC = 2 * S(ABC)','d(M,AB) là khoảng cách từ điểm M tới ĐƯỜNG THẲNG AB; d(A,B) = AB','eq d(A,BC) * BC = 2 * S(ABC)'],
 ['Độ dài, góc, tỉ số','ang','ang A B C = 90  |  ang A E H = ang C E D','số đo góc ABC bằng 90°  |  hai góc có số đo bằng nhau','ang A E H = ang C E D'],
 ['Độ dài, góc, tỉ số','angx','angx ∠CED = 90° - ∠ACB','đẳng thức giữa các góc (cộng, trừ)','angx ∠CED = 90° - ∠ACB'],
 ['Độ dài, góc, tỉ số','dang','dang A B | C D = E F | G H','góc ĐỊNH HƯỚNG (mod 180°) giữa hai đường thẳng AB, CD bằng góc giữa EF, GH; vế phải có thể là số độ (dang A B | C D = 90). Dùng cho bài chứng minh nội tiếp/đồng viên không phụ thuộc hình vẽ','dang A B | C D = E F | G H'],
 ['Độ dài, góc, tỉ số','angrel','angrel A E H ~ C E D : doidinh','quan hệ hai góc: doidinh (đối đỉnh), trung (cùng một góc), … — phát hiện "hai góc đối đỉnh" nói sai','angrel A E H ~ C E D : doidinh'],
 ['Độ dài, góc, tỉ số','ext','ext B H M of K H M','góc BHM là góc ngoài của tam giác KHM tại H','ext B H M of K H M'],
];
// văn bản cú pháp cho AI/người: gom theo nhóm
F.syntaxText=function(){
  const out=['CÚ PHÁP KHẲNG ĐỊNH (mỗi dòng một khẳng định; tên điểm viết HOA, cách nhau dấu cách; THỨ TỰ ĐỈNH QUAN TRỌNG):'];let g='';
  for(const [grp,k,form,mean,ex] of F.syntax){if(grp!==g){g=grp;out.push('['+g+']')}out.push('  '+form+'   — '+mean)}
  out.push('Có thể viết câu tiếng Việt/LaTeX thay cho cú pháp gọn, ví dụ: "Tam giác ABC vuông tại A", "A, H, B thẳng hàng", "$\\triangle EDC \\sim \\triangle BAC$" — công cụ tự trích khẳng định về hình (câu không đọc được sẽ được liệt kê).');
  return out.join('\n')};
