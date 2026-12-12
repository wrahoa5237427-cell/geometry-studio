#!/usr/bin/env python3
# patch85: giao diện chia nhóm có nhãn ("bày ra cả đống tính năng mà không phân loại" -> mỗi bảng có nhiều tuỳ chọn thành các nhóm theo chức năng)
#  - bảng "Đối tượng": Thông số | Nhãn | Nét và màu | Chấm điểm | Tô màu | Ký hiệu | Đường gióng | Điều kiện hiển thị
#  - bảng "Trang vẽ": Hệ trục và lưới | Điểm và số | Miền nghiệm
#  - "Xuất và lưu": Xuất ra | Tệp | Trang vẽ (trước đây chín nút xếp một hàng)
#  - hộp Xuất TikZ: các nhóm dài chia tiếp thành mục nhỏ có tên (Hệ trục và lưới có 17 dòng -> Hệ trục | Lưới | Vạch chia và số | Cửa sổ nhìn)
#  - thanh trên: nút xếp theo chức năng, ngăn cách bằng vạch
#  Cách làm: mỗi dòng (.fld) tự xếp vào nhóm theo tên điều khiển (data-k, data-g, data-z…) hay khoá trợ giúp trong bảng quy tắc; dòng lạ không bị mất.
#  Nhóm gập được, trạng thái gập nhớ (localStorage gs_pg); nhóm đang có thiết lập thì tự mở / hiện chấm báo khi đang gập.
import re, sys, shutil
R = '/home/claude/gs/m13/'
APP, FEA, CSS, HTM = R + 'src/app.js', R + 'src/features.js', R + 'src/app.css', R + 'src/index.html'
rd = lambda p: open(p, encoding='utf-8').read()
wr = lambda p, s: open(p, 'w', encoding='utf-8').write(s)
t, f, c, h = rd(APP), rd(FEA), rd(CSS), rd(HTM)
if 'function pgroup(' in t:
    print('patch85 đã áp rồi'); sys.exit(0)
for p in (APP, FEA, CSS, HTM):
    shutil.copyfile(p, p + '.bak-r85')

def rep1(s, old, new, tag):
    n = s.count(old); assert n == 1, (tag, n); return s.replace(old, new)

# ================= bộ chia nhóm dùng chung (app.js) =================
ENGINE = r"""
// ===== Nhóm cài đặt có nhãn =====
// Mọi bảng nhiều tuỳ chọn (Đối tượng, Trang vẽ, hộp Xuất TikZ) chia thành nhóm có tên theo chức năng, thay vì một cột dài các dòng na ná nhau.
// Mỗi dòng (.fld) tự xếp vào nhóm theo tên điều khiển của nó (data-k, data-g, data-z…) hoặc khoá trợ giúp; dòng lạ không bị mất (nằm cuối, ngoài nhóm).
// Nhóm gập được (details.pg); trạng thái gập nhớ trong localStorage (gs_pg). Nhóm đang có thiết lập khác mặc định thì tự mở, hoặc hiện chấm khi người dùng đã gập.
const PGS=(()=>{try{const j=JSON.parse(localStorage.getItem('gs_pg')||'{}');return j&&typeof j==='object'?j:{}}catch(e){return{}}})();
function pgSave(){try{localStorage.setItem('gs_pg',JSON.stringify(PGS))}catch(e){}}
const PG_ATTR=[['k',1],['g',1],['z',1],['act',1],['lm',0],['ai',0],['fnact',0],['tzs',0],['tzstep',0]];
const PG_SEL=PG_ATTR.map(a=>'[data-'+a[0]+']').join(',');
// [khoá điều khiển, khoá trợ giúp] của một dòng
function pgTok(el){const c=el.querySelector(PG_SEL);let key='';if(c)for(const[a,v]of PG_ATTR)if(c.dataset[a]!==undefined){key=a+(v?':'+c.dataset[a]:'');break}
 const ib=el.querySelector('.lb [data-help]');return[key,ib?ib.getAttribute('data-help'):'']}
// tách chuỗi HTML các dòng thành: đầu (.pn, .recbar), các nhóm, phần còn lại, đuôi (hàng nút Xoá)
function pgSplit(html,R){const T=document.createElement('template');T.innerHTML=html;
 const B={},head=[],tail=[],rest=[];let last=null;for(const g of R.groups)B[g.id]=[];
 for(const n of [...T.content.childNodes]){
  if(n.nodeType!==1){if(n.nodeType===3&&!n.textContent.trim())continue;(last?B[last]:rest).push(n);continue}
  const cl=n.classList;
  if(cl.contains('pn')||cl.contains('recbar')){head.push(n);continue}
  if(cl.contains('row')&&!n.querySelector('.fld')){tail.push(n);continue}
  if(cl.contains('fld')){const[k,hp]=pgTok(n),id=R.map[k]||R.map[hp]||null;if(id&&B[id]){B[id].push(n);last=id}else{rest.push(n);last=null}continue}
  (last?B[last]:rest).push(n)}   // chú thích, ô thông báo đi cùng dòng đứng trước nó
 return{B,head,tail,rest}}
const pgSer=a=>a.map(n=>n.nodeType===1?n.outerHTML:esc(n.textContent)).join('');
// nhóm gập được (bảng bên phải)
function pgroup(scope,html,R){const{B,head,tail,rest}=pgSplit(html,R);let out=pgSer(head);
 for(const g of R.groups){const a=B[g.id];if(!a.length)continue;
  const key=scope+'.'+g.id,has=!!(g.auto&&g.auto(a)),st=PGS[key],open=st===undefined?!!(g.open||has):!!st;
  out+=`<details class="pg" data-pg="${key}"${open?' open':''}><summary><span class="pgt">${g.t}</span>${has&&!open?'<i class="pgdot" title="Có thiết lập trong nhóm này" aria-label="có thiết lập"></i>':''}<small>${g.n||''}</small></summary><div class="pgb">${pgSer(a)}</div></details>`}
 return out+pgSer(rest)+pgSer(tail)}
// mục nhỏ có tên, không gập (trong các nhóm đã gập được ở hộp Xuất TikZ)
function pgsub(html,R){const{B,head,tail,rest}=pgSplit(html,R);let out=pgSer(head);
 for(const g of R.groups){const a=B[g.id];if(a.length)out+=`<section class="pgs" aria-label="${g.t}"><h5 class="pgsh">${g.t}</h5>${pgSer(a)}</section>`}
 return out+pgSer(rest)+pgSer(tail)}
// ghi nhớ trạng thái gập (bấm vào tiêu đề: trạng thái mới = ngược với hiện tại vì trình duyệt đổi sau khi xử lý xong)
addEventListener('click',e=>{const s=e.target&&e.target.closest&&e.target.closest('details.pg>summary');if(!s)return;const d=s.parentNode;PGS[d.dataset.pg]=d.open?0:1;pgSave()},true);
const PG_OBJ={groups:[
 {id:'par',t:'Thông số',n:'giá trị tạo nên đối tượng',open:1},
 {id:'lab',t:'Nhãn',n:'tên, vị trí, màu chữ',open:1},
 {id:'sty',t:'Nét và màu',n:'vai trò, màu, độ dày, kiểu nét',open:1},
 {id:'pt',t:'Chấm điểm',n:'hình, cỡ, màu, viền',open:1},
 {id:'fil',t:'Tô màu',n:'độ đậm, màu tô, mẫu gạch',open:1},
 {id:'mk',t:'Ký hiệu',n:'vạch bằng nhau, mũi tên song song',open:1},
 {id:'drop',t:'Đường gióng',n:'xuống trục toạ độ',open:0,auto:a=>a.some(n=>{const s=n.querySelector('[data-k=pj]');return s&&s.value&&s.value!=='none'})},
 {id:'cond',t:'Điều kiện hiển thị',n:'theo thanh trượt, hộp kiểm',open:0,auto:a=>a.some(n=>{const i=n.querySelector('[data-k=cond]');return i&&i.value.trim()})}],
 map:{'k:op':'par','k:n':'par','k:t0':'par','k:t1':'par',ai:'par','k:am':'par','k:ar':'par','k:dom':'par',fnact:'par','k:xa':'par',
  'k:lt':'lab','k:ls':'lab',lm:'lab','k:lc':'lab','k:lp':'lab','k:lo':'lab',
  'k:role':'sty','k:c':'sty','k:w':'sty','k:d':'sty',
  'k:pf':'pt','k:pk':'pt','k:pc':'pt','k:sz':'pt','k:psh':'pt',
  'k:fo':'fil','k:fc':'fil','k:fm':'fil','k:inv':'fil','k:hs':'fil','k:ha':'fil','k:hw':'fil','k:sy':'fil','iq.fm':'fil','iq.inv':'fil',
  'k:tk':'mk','k:pm':'mk','k:pj':'drop','k:pjl':'drop','k:pjx':'drop','k:cond':'cond','p.label':'lab'}};
const PG_SET={groups:[
 {id:'ax',t:'Hệ trục và lưới',n:'hiện trên trang vẽ',open:1},
 {id:'pt',t:'Điểm và số',n:'màu điểm, bắt lưới, làm tròn',open:1},
 {id:'lp',t:'Miền nghiệm',n:'quy hoạch tuyến tính',open:0,auto:()=>!!G.sol}],
 map:{'g:grid':'ax','g:axes':'ax','g:nums':'ax','g:pi':'ax',tzs:'ax','g:ptdep':'pt','g:snap':'pt','g:dec':'pt','g:sol':'lp','g:solc':'lp','g:solo':'lp','g:sole':'lp','g:sold':'lp','act:lppreset':'lp'}};
const PG_TZ_SIZE={groups:[{id:'sz',t:'Cỡ hình'},{id:'tx',t:'Chữ, nét, điểm'}],
 map:{'z:mode':'sz','z:size':'sz','z:fit':'sz','z:font':'tx','z:lw':'tx','z:pt':'tx'}};
const PG_TZ_AXES={groups:[{id:'ax',t:'Hệ trục'},{id:'gr',t:'Lưới'},{id:'tk',t:'Vạch chia và số'},{id:'win',t:'Cửa sổ nhìn'}],
 map:{'z:axes':'ax','z:arr':'ax','z:xn':'ax','z:anm':'ax','z:grid':'gr','z:gs':'gr','z:nums':'tk','z:xs':'tk',tzstep:'tk','z:xl':'tk','z:tkd':'tk','z:pi':'tk','z:dsep':'tk',
  'z:quad':'win','z:win':'win','z:x0':'win','z:x1':'win','z:y0':'win','z:y1':'win'}};
const PG_TZ_OUT={groups:[{id:'file',t:'Tệp xuất'},{id:'comp',t:'Biên dịch và mã'},{id:'view',t:'Xem trước'}],
 map:{'z:wrap':'file','z:tbstyle':'file','z:docpt':'file','z:cap':'file','z:lab':'file','z:tfont':'comp','z:engine':'comp','z:prec':'comp','z:pv':'view'}};
// ghi chú dưới "Vẽ hệ trục" của hình xuất: nói rõ độc lập với trục trên trang vẽ, và đang tự theo hình hay do người dùng chọn
function tzAxNote(){return`<p class="tznote">${TZ._axSet?'Bạn đã tự chọn. ':'Tự theo hình: có đồ thị thì bật, không có thì tắt. '}Chỉ áp dụng cho hình xuất, độc lập với hệ trục trên trang vẽ.${TZ._axSet?' <button type="button" class="sm" data-axauto="1">Theo hình</button>':''}</p>`}
"""
anchor = "// mở nhóm (details.pg) chứa một ô để đưa con trỏ vào đó\nfunction pgReveal(el){const d=el&&el.closest&&el.closest('details');if(d&&!d.open)d.open=true}"
t = rep1(t, anchor, anchor + "\n" + ENGINE, 'engine')

# ================= bảng Đối tượng =================
t = rep1(t, " return h+`<div class=\"row\"><button class=\"danger\" data-del=\"1\">Xóa ${esc(o.n)}</button></div>`}\nfunction setHTML(){return fld('Lưới'",
            " return pgroup('o',h,PG_OBJ)+`<div class=\"row\"><button class=\"danger\" data-del=\"1\">Xóa ${esc(o.n)}</button></div>`}\nfunction setHTML(){return pgroup('s',fld('Lưới'", 'props end + set start')
t = rep1(t, "+fld('Số thập phân','g.dec',`<select data-g=\"dec\">${[0,1,2,3,4,5,6,8].map(n=>`<option${n==G.dec?' selected':''}>${n}</option>`).join('')}</select>`)}\n$('#set').innerHTML=setHTML();",
            "+fld('Số thập phân','g.dec',`<select data-g=\"dec\">${[0,1,2,3,4,5,6,8].map(n=>`<option${n==G.dec?' selected':''}>${n}</option>`).join('')}</select>`),PG_SET)}\n$('#set').innerHTML=setHTML();", 'set end')
# nhiều đối tượng được chọn (features.js)
f = rep1(f, "return h+`<div class=\"row\"><button class=\"danger\" data-del=\"1\">Xóa ${os.length} đối tượng</button></div>`};",
            "return pgroup('o',h,PG_OBJ)+`<div class=\"row\"><button class=\"danger\" data-del=\"1\">Xóa ${os.length} đối tượng</button></div>`};", 'multi end')

# ================= hộp Xuất TikZ =================
t = rep1(t, "grp('size','Cỡ hình và nét','cm, chữ, điểm',", "grp('size','Cỡ hình và nét','cm, chữ, điểm',pgsub(", 'tz size open')
t = rep1(t, "fld('Độ dày nét','tz.lw',rng('lw',.5,2.5,.1))+fld('Cỡ điểm','tz.pt',rng('pt',.5,2.5,.1))))+",
            "fld('Độ dày nét','tz.lw',rng('lw',.5,2.5,.1))+fld('Cỡ điểm','tz.pt',rng('pt',.5,2.5,.1)),PG_TZ_SIZE)))+", 'tz size end')
t = rep1(t, "grp('axes','Hệ trục và lưới','đồ thị, Oxy',", "grp('axes','Hệ trục và lưới','đồ thị, Oxy',pgsub(", 'tz axes open')
t = rep1(t, "fld('Vẽ hệ trục','tz.axes',chk('axes','có trục, vạch chia, nhãn số'))+",
            "fld('Vẽ hệ trục','tz.axes',chk('axes','có trục, vạch chia, nhãn số'))+tzAxNote()+", 'tz axes note')
t = rep1(t, "fld('Dấu thập phân','tz.prec',sel2('dsep',[[',','phẩy: 0,5'],['.','chấm: 0.5']]))))+",
            "fld('Dấu thập phân','tz.prec',sel2('dsep',[[',','phẩy: 0,5'],['.','chấm: 0.5']])),PG_TZ_AXES)))+", 'tz axes end')
t = rep1(t, "grp('out','Định dạng xuất','mã, trình biên dịch',", "grp('out','Định dạng xuất','mã, trình biên dịch',pgsub(", 'tz out open')
t = rep1(t, "fld('Xem trước','tz.pv',sel2('pv',[['fit','vừa khung'],['real','đúng kích thước in']])))}",
            "fld('Xem trước','tz.pv',sel2('pv',[['fit','vừa khung'],['real','đúng kích thước in']])),PG_TZ_OUT))}", 'tz out end')
t = rep1(t, "$('#tzset').addEventListener('click',e=>{const b=e.target.closest('#tzset [data-theme]');if(b){TZ.theme=b.dataset.theme;tzSave();tzBuild();tzSched()}});",
            "$('#tzset').addEventListener('click',e=>{const b=e.target.closest('#tzset [data-theme]');if(b){TZ.theme=b.dataset.theme;tzSave();tzBuild();tzSched();return}\n  if(e.target.closest('[data-axauto]')){delete TZ._axSet;autoAxes();tzSave();tzBuild();tzSched()}});", 'tz click')
t = rep1(t, "'tz.axes':{t:'Vẽ hệ trục',b:['Thêm hệ trục tọa độ vào hình: trục có mũi tên, nhãn <i>x</i>, <i>y</i>, gốc <i>O</i> và các vạch chia có số.','Dùng cho đồ thị hàm số, miền nghiệm, Oxy.']},",
            "'tz.axes':{t:'Vẽ hệ trục',b:['Thêm hệ trục tọa độ vào hình: trục có mũi tên, nhãn <i>x</i>, <i>y</i>, gốc <i>O</i> và các vạch chia có số.','Dùng cho đồ thị hàm số, miền nghiệm, Oxy.','Đây là tuỳ chọn của <b>hình xuất</b>, độc lập với hệ trục trên trang vẽ. Khi bạn chưa tự chọn, nó tự theo hình: có đồ thị thì bật, không có thì tắt. Engine “Thế hình đẹp” chỉ dùng được khi hình xuất không có hệ trục.']},", 'help axes')

# ================= Xuất và lưu: ba cụm có nhãn =================
OLD_X = h[h.index('      <div class="row"><button data-x="tikz">'):]
OLD_X = OLD_X[:OLD_X.index('</div>') + 6]
assert OLD_X.count('data-x=') == 9, OLD_X
NEW_X = ('      <div class="xgs">\n'
 '        <div class="xg" role="group" aria-labelledby="xg1"><div class="xl" id="xg1">Xuất ra</div><div class="row"><button data-x="tikz">Xuất TikZ…</button><button data-x="tkz">Xuất tkz-euclide…</button><button data-x="crop">Cắt hình…</button><button data-x="gg">Lệnh GeoGebra</button></div></div>\n'
 '        <div class="xg" role="group" aria-labelledby="xg2"><div class="xl" id="xg2">Tệp</div><div class="row"><button data-x="save">Lưu JSON</button><button data-x="open">Mở JSON</button><button data-x="ggb">Nhập .ggb…</button></div></div>\n'
 '        <div class="xg" role="group" aria-labelledby="xg3"><div class="xl" id="xg3">Trang vẽ</div><div class="row"><button data-x="show">Hiện tất cả</button><button data-x="new">Làm mới</button></div></div>\n'
 '      </div>')
h = h.replace(OLD_X, NEW_X)

# ================= thanh trên: vạch ngăn giữa các cụm nút =================
f = rep1(f, "ta.insertBefore(cropBtn,thm);ta.insertBefore(fullBtn,thm);",
"""ta.insertBefore(cropBtn,thm);ta.insertBefore(fullBtn,thm);
// Thanh trên: nút xếp theo chức năng, ngăn bằng vạch: Lịch sử | Hình và trình chiếu | Engine | Giao diện | Xuất.
// Các nút do present.js và engine thêm sau nên tự sắp lại khi thanh đổi (vạch chỉ chèn giữa hai nút đang hiện thuộc hai cụm khác nhau).
(function(){const CL={undo:0,redo:0,cropBtn:1,presentBtn:1,fullBtn:1,gsbBtn:2,gsbEval:2,thm:3},OPT={childList:true,subtree:true,attributes:true,attributeFilter:['hidden']};
 const obs=new MutationObserver(()=>org());
 function org(){obs.disconnect();try{ta.querySelectorAll('.sep.auto').forEach(s=>s.remove());
  const bs=[...ta.children].filter(e=>e.tagName==='BUTTON'&&!e.hidden&&e.id!=='exportBtn');
  for(let i=1;i<bs.length;i++){const a=CL[bs[i-1].id],b=CL[bs[i].id];if(a===undefined||b===undefined||a!==b){const s=document.createElement('span');s.className='sep auto';s.setAttribute('aria-hidden','true');ta.insertBefore(s,bs[i])}}}finally{obs.observe(ta,OPT)}}
 org();addEventListener('load',org)})();""", 'topbar')

# ================= CSS =================
c += r"""
/* ===== patch85: nhóm cài đặt có nhãn (bảng Đối tượng, Trang vẽ), mục nhỏ trong hộp Xuất TikZ, cụm nút Xuất và lưu ===== */
details.pg{border-top:1px solid var(--line)}
#props>.pn+details.pg,#props>details.pg:first-child,#set>details.pg:first-child{border-top:0}
details.pg>summary{list-style:none;display:flex;align-items:center;gap:var(--s2);min-height:40px;cursor:pointer;font:700 var(--t-1)/1.2 var(--f-ui);color:var(--text);border-radius:var(--r)}
details.pg>summary::-webkit-details-marker{display:none}
details.pg>summary::before{content:"";flex:none;width:6px;height:6px;border-right:1.8px solid var(--mu);border-bottom:1.8px solid var(--mu);transform:rotate(-45deg);transition:transform var(--dur-fast) var(--ease-out);margin:0 5px 0 2px}
details.pg[open]>summary::before{transform:rotate(45deg)}
details.pg>summary:hover .pgt{color:var(--accent)}
details.pg>summary:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
details.pg>summary .pgt{flex:none}
details.pg>summary small{flex:1;min-width:0;margin-left:var(--s1);text-align:right;color:var(--mu);font:400 var(--t-1)/1.2 var(--f-ui);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
details.pg>summary .pgdot{flex:none;width:7px;height:7px;border-radius:50%;background:var(--accent)}
details.pg>.pgb{padding:0 0 var(--s2)}
.pgs{padding:0 0 var(--s1)}
.pgs+.pgs{border-top:1px solid var(--line);margin-top:var(--s2)}
.pgs>.pgsh{margin:0;padding:var(--s3) 0 var(--s1);font:700 var(--t-1)/1.2 var(--f-ui);color:var(--text)}
.xgs{display:flex;flex-direction:column;gap:var(--s3)}
.xg>.xl{font:700 var(--t-1)/1.2 var(--f-ui);color:var(--text);padding:var(--s1) 0}
.xg>.row{padding:0;min-height:0}
.tznote .sm{margin-left:var(--s1)}
"""

for p, s in ((APP, t), (FEA, f), (CSS, c), (HTM, h)):
    wr(p, s)
print('patch85 ok')
