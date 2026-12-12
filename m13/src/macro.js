/* Công cụ tự định nghĩa (macro) — đợt 13, #49.
   Một công cụ = tên + danh sách điểm đầu vào + các dòng lệnh gõ được (đúng cú pháp ô gõ lệnh, xem CMDS).
   Khi dùng, tên đầu vào trong các dòng lệnh được thay bằng tên các điểm đã chọn và mỗi dòng chạy qua runInput,
   đường duy nhất mà ô gõ lệnh cũng dùng. Nhờ vậy đối tượng dựng ra phụ thuộc vào đầu vào, kéo điểm thì cả bộ chạy theo,
   và Hoàn tác gỡ cả bộ một lần. Công cụ đăng ký vào EXTRA bằng addExtra nên hiện trong thư viện như công cụ thường.
   Tệp này nạp TRƯỚC features.js để thư viện thấy công cụ đã lưu ngay khi mở trang và giữ được trạng thái ghim. */
(function(){
'use strict';
const KEY='gs_macros',CAT='Công cụ của tôi',MAXM=100,MAXP=6,MAXL=60,MAXC=240,MAXN=60,MAXD=200;
const SAMPLE=[[0,0],[4,.5],[1.6,3.4],[5.4,3.8],[-2.2,2.4],[2.4,-2.6]]; // điểm mẫu để chạy thử: tổng quát, không ba điểm nào thẳng hàng
const RES=new Set(['x','y','t','e','pi','sin','cos','tan','asin','acos','atan','sinh','cosh','tanh','sqrt','cbrt','abs','ln','log','exp','floor','ceil','round','sign','min','max','mod','pow']);
const LINE=/^(?:([A-Za-z][A-Za-z0-9]*)\s*=\s*)?([A-Za-z]+)\s*\(([\s\S]*)\)$/,IDENT=/^[A-Za-z][A-Za-z0-9]*$/;
const q=s=>document.querySelector(s);
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
const isCmd=s=>Object.prototype.hasOwnProperty.call(CMDS,s);
const sig=d=>JSON.stringify([d.params,d.body,d.desc]);
let M=[],nextN=1,stored=true;

/* ---------- đọc/ghi bộ nhớ trình duyệt ---------- */
function persist(){try{localStorage.setItem(KEY,JSON.stringify({next:nextN,macros:M}));return stored=true}catch(e){return stored=false}}
function readStore(){
 let j=null;try{j=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
 const ok=[];let bad=0;
 if(j&&Array.isArray(j.macros))for(const x of j.macros){const d=clean(x);
  if(d&&/^Mac\d+$/.test(String(x.id))&&!check(d,null,ok)){ok.push(Object.assign({id:x.id},d))}else bad++}
 nextN=Math.max(1,+(j&&j.next)||1,...ok.map(d=>+d.id.slice(3)+1));
 return{ok,bad}}

/* ---------- chuẩn hoá và kiểm tra định nghĩa ---------- */
function clean(x){
 if(!x||typeof x!=='object')return null;
 const str=v=>typeof v==='string'?v:'',arr=(v,sep)=>Array.isArray(v)?v.map(str):typeof v==='string'?v.split(sep):[];
 return{name:str(x.name).replace(/\s+/g,' ').trim(),
  params:arr(x.params,/[\s,;]+/).map(s=>s.trim()).filter(Boolean),
  body:arr(x.body,/\r?\n/).map(s=>s.trim()).filter(Boolean),
  desc:str(x.desc).replace(/\s+/g,' ').trim()}}
// trả về null nếu hợp lệ, ngược lại {f:ô lỗi, m:thông báo}
function check(d,self,list){
 list=list||M;const E=(f,m)=>({f,m});
 if(!d.name)return E('name','Nhập tên công cụ.');
 if(d.name.length>MAXN)return E('name','Tên công cụ dài quá '+MAXN+' ký tự.');
 if(list.some(m=>m.id!==self&&norm(m.name)===norm(d.name)))return E('name','Đã có công cụ tên “'+d.name+'”. Đặt tên khác.');
 if(d.desc.length>MAXD)return E('desc','Mô tả dài quá '+MAXD+' ký tự.');
 if(!d.params.length)return E('params','Nhập ít nhất một điểm đầu vào, ví dụ A, B.');
 if(d.params.length>MAXP)return E('params','Tối đa '+MAXP+' điểm đầu vào.');
 const seen=new Set();
 for(const p of d.params){
  if(!IDENT.test(p))return E('params','Tên điểm đầu vào “'+p+'” không hợp lệ. Dùng chữ cái, có thể kèm số ở sau, ví dụ A hoặc P1.');
  if(seen.has(p))return E('params','Điểm đầu vào “'+p+'” bị trùng.');
  if(isCmd(p)||RES.has(p))return E('params','“'+p+'” trùng tên lệnh hoặc hàm có sẵn. Đặt tên điểm đầu vào khác.');
  seen.add(p)}
 if(!d.body.length)return E('body','Nhập ít nhất một lệnh dựng.');
 if(d.body.length>MAXL)return E('body','Tối đa '+MAXL+' lệnh.');
 const loc=new Set();
 for(let i=0;i<d.body.length;i++){const s=d.body[i],at='Dòng '+(i+1)+': ';
  if(s.length>MAXC)return E('body',at+'dài quá '+MAXC+' ký tự.');
  const m=LINE.exec(s);
  if(!m)return E('body',at+'cần dạng Tên=Lệnh(…) hoặc Lệnh(…), ví dụ M=Midpoint(A,B).');
  if(!isCmd(m[2]))return E('body',at+'chưa có lệnh “'+m[2]+'”. Mở “Các lệnh dùng được” để xem danh sách.');
  if(m[1]){
   if(seen.has(m[1]))return E('body',at+'“'+m[1]+'” là điểm đầu vào, không đặt lại được.');
   if(loc.has(m[1]))return E('body',at+'tên “'+m[1]+'” đã dùng ở dòng trước.');
   if(isCmd(m[1])||RES.has(m[1]))return E('body',at+'“'+m[1]+'” trùng tên lệnh hoặc hàm có sẵn.');
   loc.add(m[1])}}
 return null}

/* ---------- chạy một công cụ ---------- */
// Thay tên đầu vào bằng tên điểm thật rồi chạy từng dòng qua runInput. Lỗi ở dòng nào thì gỡ hết những gì đã dựng và báo dòng đó.
function exec(d,args){
 const n0=objs.length,id0=nid,map=Object.create(null);
 d.params.forEach((p,i)=>{map[p]=byId(args[i]).n});
 const sub=s=>s.replace(/(^|[^A-Za-z0-9_.])([A-Za-z][A-Za-z0-9]*)/g,(m,pre,id)=>pre+(id in map?map[id]:id));
 const back=()=>{objs.length=n0;nid=id0};
 for(let i=0;i<d.body.length;i++){
  const m=LINE.exec(d.body[i]);let o;
  try{o=runInput(sub(m[2]+'('+m[3]+')'))}catch(e){back();return{error:'Dòng '+(i+1)+': '+((e&&e.message)||e)+(/[.!?]$/.test((e&&e.message)||'')?'':'.')}}
  if(!o||typeof o!=='object'||!byId(o.id)){back();return{error:'Dòng '+(i+1)+': lệnh không tạo ra đối tượng.'}}
  if(m[1])map[m[1]]=o.n}
 recompute();
 const made=objs.slice(n0);
 return{made,und:made.filter(o=>o.v==null||(Array.isArray(o.v)&&!o.v.every(Number.isFinite))).length}}
function run(d,args){
 const r=exec(d,args);
 if(r.error){toast('Công cụ “'+d.name+'” không dựng được. '+r.error);return false} // false: fin() không ghi bước Hoàn tác trống
 if(r.und)toast('Công cụ “'+d.name+'”: '+r.und+' đối tượng chưa xác định với các điểm đã chọn.')}
// Chạy thử trong một hình trống với các điểm mẫu: bắt lỗi cú pháp, lệnh sai, tên lạ (thân công cụ không được dùng đối tượng ngoài đầu vào)
function dry(d){
 const keep=objs,kid=nid;let err=null;
 try{objs=[];nid=900000001;const P=d.params.map((_,i)=>mk('P',SAMPLE[i]));const r=exec(d,P.map(o=>o.id));if(r.error)err=r.error}
 catch(e){err='Không chạy thử được: '+((e&&e.message)||e)}
 finally{objs=keep;nid=kid}
 return err}

/* ---------- đăng ký vào thư viện ---------- */
function reg(d){
 const h='Chọn lần lượt '+d.params.join(', ')+'.'+(d.desc?' '+d.desc:''),n='P'.repeat(d.params.length),build=args=>run(d,args);
 if(EXTRA[d.id]){Object.assign(EXTRA[d.id],{l:d.name,n,h,build});T[d.id]={l:d.name,n,h}}
 else{addExtra(d.id,CAT,d.name,n,h,build);const i=EXTRA_SECTIONS.findIndex(x=>x[0]===CAT);if(i>0)EXTRA_SECTIONS.unshift(EXTRA_SECTIONS.splice(i,1)[0])}}
function unreg(id){
 delete EXTRA[id];delete T[id];
 const s=EXTRA_SECTIONS.find(x=>x[0]===CAT);if(s){const i=s[1].indexOf(id);if(i>=0)s[1].splice(i,1);if(!s[1].length)EXTRA_SECTIONS.splice(EXTRA_SECTIONS.indexOf(s),1)}}

/* ---------- lưu, xoá, xuất, nhập ---------- */
function save(x,editId){
 const d=clean(x);if(!d)return{ok:false,f:'name',msg:'Dữ liệu không hợp lệ.'};
 const e=check(d,editId);if(e)return{ok:false,f:e.f,msg:e.m};
 if(!editId&&M.length>=MAXM)return{ok:false,f:'name',msg:'Tối đa '+MAXM+' công cụ. Xóa bớt công cụ không dùng rồi lưu lại.'};
 const r=dry(d);if(r)return{ok:false,f:'body',msg:r};
 let id=editId;
 if(id){const i=M.findIndex(m=>m.id===id);if(i<0)return{ok:false,f:'name',msg:'Không tìm thấy công cụ cần sửa.'};M[i]=Object.assign({id},d)}
 else{id='Mac'+(nextN++);M.push(Object.assign({id},d))}
 reg(M.find(m=>m.id===id));persist();
 if(window.GSLib){if(!editId)GSLib.pin(id);else GSLib.render()}
 return{ok:true,id,stored}}
function remove(id){
 const i=M.findIndex(m=>m.id===id);if(i<0)return false;
 M.splice(i,1);unreg(id);persist();
 if(typeof tool!=='undefined'&&tool===id)setTool('sel');
 if(window.GSLib){GSLib.unpin(id);GSLib.render()}
 return true}
const exportText=()=>JSON.stringify({app:'geometry-studio',kind:'macros',version:1,macros:M.map(({name,params,body,desc})=>({name,params,body,desc}))},null,2);
function importText(text){
 let j;try{j=JSON.parse(text)}catch(e){return{fatal:'Không đọc được JSON. Kiểm tra lại nội dung đã dán.'}}
 const arr=Array.isArray(j)?j:(j&&Array.isArray(j.macros)?j.macros:null);
 if(!arr||(!Array.isArray(j)&&j.kind&&j.kind!=='macros'))return{fatal:'Đây không phải danh sách công cụ của Geometry Studio.'};
 const res={added:[],same:0,bad:[]};
 for(const x of arr){
  const d=clean(x),lab=d&&d.name?'“'+d.name+'”':'một mục không tên';
  if(!d){res.bad.push('Một mục không đọc được.');continue}
  if(M.some(m=>norm(m.name)===norm(d.name)&&sig(m)===sig(d))){res.same++;continue}
  if(M.length>=MAXM){res.bad.push(lab+': đã đủ '+MAXM+' công cụ.');continue}
  const base=d.name;let k=2;
  while(d.name&&M.some(m=>norm(m.name)===norm(d.name)))d.name=base.slice(0,MAXN-6)+' ('+(k++)+')';
  const e=check(d,null);if(e){res.bad.push(lab+': '+e.m);continue}
  const r=dry(d);if(r){res.bad.push(lab+': '+r);continue}
  const id='Mac'+(nextN++);M.push(Object.assign({id},d));reg(M[M.length-1]);res.added.push(d.name)}
 if(res.added.length||res.bad.length||res.same){persist();if(window.GSLib)GSLib.render()}
 return res}
function importMsg(r){
 if(r.fatal)return r.fatal;
 let s=r.added.length?'Đã nhập '+r.added.length+' công cụ. Ghim chúng từ thư viện để hiện trên thanh công cụ.':'Không có công cụ nào được thêm.';
 if(r.same)s+=' '+r.same+' công cụ đã có sẵn nên bỏ qua.';
 if(r.bad.length)s+=' Không nhập được '+r.bad.length+' công cụ: '+r.bad.join(' ');
 if(!stored)s+=' Trình duyệt không cho lưu lâu dài, hãy xuất danh sách để giữ.';
 return s}

/* ---------- hộp thoại ---------- */
let dlg=null,view='list',editId=null,fromLib=false;
function msg(t,err){const m=q('#macmsg');if(!m)return;m.textContent=t||'';m.classList.toggle('err',!!err)}
function ensure(){
 if(dlg)return dlg;
 dlg=document.createElement('dialog');dlg.id='mac';dlg.setAttribute('aria-labelledby','mact');
 dlg.innerHTML='<div class="mach"><h2 id="mact"></h2><button type="button" class="ghost" data-act="close">Đóng</button></div><div class="macb" id="macbody"></div><div class="macf"><div id="macmsg" role="status" aria-live="polite"></div><div class="macact" id="macact"></div></div>';
 document.body.appendChild(dlg);
 dlg.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)act(b.dataset.act,b.dataset.id)});
 dlg.addEventListener('keydown',e=>e.stopPropagation()); // phím trong hộp thoại không kích hoạt phím tắt của trang (Delete, Ctrl+Z…)
 dlg.addEventListener('change',e=>{if(e.target.id==='mfile')readFile(e.target.files&&e.target.files[0]);if(e.target.id==='mfile')e.target.value=''});
 dlg.addEventListener('close',()=>{if(fromLib){fromLib=false;if(window.GSLib)GSLib.open()}});
 return dlg}
function go(v,id,m){view=v;editId=id||null;draw();if(m)msg(m)}
function draw(){
 const b=q('#macbody'),a=q('#macact'),t=q('#mact');msg('');
 if(view==='list'){
  t.textContent='Công cụ của tôi';
  b.innerHTML='<p class="macnote">Gom nhiều lệnh dựng hình thành một công cụ. Công cụ nằm trong thư viện và dùng như mọi công cụ khác: chọn lần lượt các điểm đầu vào. Mọi đối tượng dựng ra phụ thuộc vào đầu vào nên kéo điểm thì cả bộ chạy theo.</p>'
   +(M.length?'<ul class="maclist">'+M.map(d=>'<li class="macrow"><div class="macin"><b>'+esc(d.name)+'</b><small class="macs">Đầu vào: '+esc(d.params.join(', '))+'. '+d.body.length+' lệnh.'+(d.desc?' '+esc(d.desc):'')+'</small></div><span class="macbt"><button type="button" class="sm" data-act="edit" data-id="'+d.id+'">Sửa</button><button type="button" class="sm" data-act="del" data-id="'+d.id+'">Xóa</button></span></li>').join('')+'</ul>'
   :'<p class="macempty">Chưa có công cụ nào. Bấm “Tạo công cụ mới”, hoặc nhập một danh sách đã xuất ở “Xuất và nhập”.</p>');
  a.innerHTML='<button type="button" class="sm lead" data-act="swap">Xuất và nhập…</button><button type="button" class="primary" data-act="new">Tạo công cụ mới</button>'}
 else if(view==='edit'){
  const d=editId&&M.find(m=>m.id===editId)||{name:'',params:[],body:[],desc:''};
  t.textContent=editId?'Sửa công cụ':'Tạo công cụ mới';
  b.innerHTML='<label class="macfld"><span>Tên công cụ</span><input id="mname" type="text" maxlength="'+MAXN+'" autocomplete="off" value="'+esc(d.name)+'"></label>'
   +'<label class="macfld"><span>Điểm đầu vào</span><input id="mpar" type="text" autocomplete="off" spellcheck="false" placeholder="A, B, C" value="'+esc(d.params.join(', '))+'"><small>Tên các điểm người dùng sẽ chọn, theo đúng thứ tự. Dùng đúng các tên này trong lệnh.</small></label>'
   +'<label class="macfld"><span>Các lệnh dựng</span><textarea id="mbody" class="mono" rows="9" spellcheck="false" placeholder="M=Midpoint(A,B)&#10;s=Segment(A,B)&#10;l=PerpendicularLine(M,s)">'+esc(d.body.join('\n'))+'</textarea><small>Mỗi dòng một lệnh, viết như ở ô gõ lệnh. Tên ở vế trái chỉ dùng bên trong công cụ, đối tượng dựng ra được đặt tên tự động. Công cụ chỉ dùng được các điểm đầu vào và những gì nó tự dựng.</small></label>'
   +'<label class="macfld"><span>Mô tả ngắn (không bắt buộc)</span><input id="mdesc" type="text" maxlength="'+MAXD+'" autocomplete="off" value="'+esc(d.desc)+'"><small>Hiện dưới tên công cụ trong thư viện.</small></label>'
   +'<details class="macref"><summary>Các lệnh dùng được</summary><dl>'+Object.keys(CMDS).map(k=>'<dt><code>'+esc(k)+'</code></dt><dd>'+esc(CMDS[k])+'</dd>').join('')+'</dl></details>';
  a.innerHTML='<button type="button" class="sm lead" data-act="back">Quay lại</button><button type="button" class="primary" data-act="save">Lưu công cụ</button>'}
 else{
  t.textContent='Xuất và nhập công cụ';
  b.innerHTML='<p class="macnote">Danh sách công cụ ở dạng JSON, không kèm hình. Sao chép hoặc tải về để mang sang máy khác. Để nhập, dán JSON vào ô dưới hoặc chọn tệp, rồi bấm “Nhập từ ô này”. Công cụ trùng cả tên lẫn nội dung được bỏ qua; trùng tên nhưng khác nội dung được thêm với tên có số.</p>'
   +'<textarea id="mjson" class="mono" spellcheck="false" aria-label="Danh sách công cụ (JSON)">'+esc(exportText())+'</textarea><input type="file" id="mfile" accept=".json,application/json" hidden>';
  a.innerHTML='<button type="button" class="sm lead" data-act="back">Quay lại</button><button type="button" class="sm" data-act="copy">Sao chép</button><button type="button" class="sm" data-act="dl">Tải về</button><button type="button" class="sm" data-act="file">Chọn tệp…</button><button type="button" class="primary" data-act="imp">Nhập từ ô này</button>'}
 const f=view==='edit'?q('#mname'):view==='swap'?q('#mjson'):q('#macact .primary');if(f)f.focus({preventScroll:true})}
function submit(){
 const r=save({name:q('#mname').value,params:q('#mpar').value,body:q('#mbody').value,desc:q('#mdesc').value},editId);
 q('#macbody').querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));
 if(!r.ok){msg(r.msg,true);const el={name:'#mname',params:'#mpar',body:'#mbody',desc:'#mdesc'}[r.f];const x=el&&q(el);if(x){x.setAttribute('aria-invalid','true');x.focus()}return r}
 const d=M.find(m=>m.id===r.id);
 go('list',null,'Đã lưu “'+d.name+'”.'+(editId?'':' Công cụ đã nằm trong khay Bổ sung: chọn lần lượt '+d.params.join(', ')+' để dùng.')+(r.stored?'':' Trình duyệt không cho lưu lâu dài, hãy xuất danh sách để giữ.'));
 return r}
function readFile(f){
 if(!f)return;if(f.size>1e6){msg('Tệp lớn quá (tối đa 1 MB).',true);return}
 f.text().then(t=>{const x=q('#mjson');if(x){x.value=t;msg('Đã nạp tệp “'+f.name+'” vào ô. Bấm “Nhập từ ô này” để nhập.')}}).catch(()=>msg('Không đọc được tệp.',true))}
function act(a,id){
 if(a==='close')dlg.close();
 else if(a==='new')go('edit');
 else if(a==='edit')go('edit',id);
 else if(a==='del'){const d=M.find(m=>m.id===id);if(d&&confirm('Xóa công cụ “'+d.name+'”? Hình đã dựng bằng công cụ này không bị ảnh hưởng.')){remove(id);draw();msg('Đã xóa “'+d.name+'”.')}}
 else if(a==='swap')go('swap');
 else if(a==='back')go('list');
 else if(a==='save')submit();
 else if(a==='copy'){const t=q('#mjson'),ok=()=>msg('Đã sao chép.'),old=()=>{try{document.execCommand('copy')}catch(e){}ok()};t.select();try{navigator.clipboard.writeText(t.value).then(ok,old)}catch(e){old()}}
 else if(a==='dl'){const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([q('#mjson').value],{type:'application/json'}));l.download='cong-cu-geometry-studio.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1000)}
 else if(a==='file')q('#mfile').click();
 else if(a==='imp'){const r=importText(q('#mjson').value),m=importMsg(r);if(r.fatal){msg(m,true);return}draw();msg(m,!r.added.length&&r.bad.length>0)}}
function open(fromLibrary){ensure();fromLib=!!fromLibrary;view='list';editId=null;draw();if(!dlg.open)dlg.showModal()}

/* ---------- khởi động ---------- */
const L0=readStore();M=L0.ok;M.forEach(reg);
function init(){
 const h=q('#lib .libh'),x=q('#libx');
 if(h&&x&&!q('#libmac')){const b=document.createElement('button');b.type='button';b.id='libmac';b.className='sm';b.textContent='Công cụ của tôi…';
  b.addEventListener('click',()=>{const l=q('#lib');if(l&&l.open)l.close();open(true)});h.insertBefore(b,x)}
 if(L0.bad)toast('Bỏ qua '+L0.bad+' công cụ tự định nghĩa trong bộ nhớ trình duyệt vì không còn hợp lệ.')}
if(document.readyState==='complete')init();else addEventListener('DOMContentLoaded',init);
window.GSMacro={list:()=>M.map(m=>({id:m.id,name:m.name,params:m.params.slice(),body:m.body.slice(),desc:m.desc})),save,remove,run:(id,args)=>EXTRA[id]&&EXTRA[id].build(args),
 exportText,importText,importMsg,open,dry,check:x=>{const d=clean(x);return d?check(d):{f:'name',m:'Dữ liệu không hợp lệ.'}},state:()=>({view,editId,stored})};
})();
