#!/usr/bin/env python3
# patch86: menu chuột phải chia nhóm có tên (trước đây 17-26 dòng xếp phẳng; đoạn thẳng cao ~750px, họ đường còn dài hơn)
#  - Hiển thị và nhãn | Điểm hoặc Nét | Màu | Ký hiệu / Họ đường / Tô miền / Phép toán | Chuyển động | Thao tác
#  - các lựa chọn cùng một chức năng (cỡ điểm, độ dày nét, kiểu nét, số vạch, số vị trí…) gộp thành MỘT hàng nút chọn một, có đánh dấu mục đang dùng
#  - mọi mục vẫn giữ nguyên data-a và lớp .on nên các phép xử lý/kiểm thử cũ không đổi; menu cao quá thì cuộn thay vì tràn ra ngoài màn hình
import re, sys, shutil
R = '/home/claude/gs/m13/'
FEA, CSS = R + 'src/features.js', R + 'src/app.css'
rd = lambda p: open(p, encoding='utf-8').read()
wr = lambda p, s: open(p, 'w', encoding='utf-8').write(s)
f, c = rd(FEA), rd(CSS)
if 'class="cmp"' in f:
    print('patch86 đã áp rồi'); sys.exit(0)
for p in (FEA, CSS):
    shutil.copyfile(p, p + '.bak-r86')

a = f.index('function menuAt(x,y,h){')
b = f.index('let cmGuard=0;', a)
NEW = r"""function menuAt(x,y,h){const m=$('#cm'),os=msObjs(),multi=os.length>1,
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
"""
f = f[:a] + NEW + f[b:]
wr(FEA, f)

# ---------------- CSS ----------------
old = '#cm{position:fixed;z-index:80;display:none;min-width:224px;'
assert c.count(old) == 1
c = c.replace(old, '#cm{position:fixed;z-index:80;display:none;min-width:288px;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);max-height:calc(100dvh - 8px);overflow-y:auto;overscroll-behavior:contain;')
anchor = '#cm label{cursor:pointer;color:var(--text);font-size:var(--t-1)}'
assert c.count(anchor) == 1
CSS_NEW = anchor + r"""
/* menu chuột phải chia nhóm: tiêu đề nhóm, hàng nút chọn một, ngăn cách giữa các nhóm */
#cm>b{font-size:var(--t-2);padding:var(--s2) var(--s3)}
#cm .cmp{padding:var(--s1) 0}
#cm>b+.cmp,#cm .cmp+.cmp{border-top:1px solid var(--line)}
#cm .cmh{padding:var(--s2) var(--s3) var(--s1);font:700 var(--t-1)/1.2 var(--f-ui);color:var(--text)}
#cm .cmr{display:flex;align-items:center;gap:var(--s2);padding:2px var(--s2) 2px var(--s3)}
#cm .cml{flex:0 0 72px;color:var(--mu)}
#cm .cmg{display:flex;flex:1 1 auto;gap:2px;padding:2px;border:1px solid var(--line);border-radius:var(--r);background:var(--panel)}
#cm .cmg .cmb{flex:1 1 0;justify-content:center;min-height:36px;padding:0 var(--s1);text-align:center;border-radius:calc(var(--r) - 1px)}
#cm .cmg .cmb:not(.on):hover{background:var(--line)}
#cm .cmg .cmb.on{background:var(--accent-tint);color:var(--accent);font-weight:700;box-shadow:inset 0 0 0 1px var(--accent)}
#cm .cmg .cmb.on::before{content:none}
#cm .sw i.cur{box-shadow:0 0 0 2px var(--paper),0 0 0 4px var(--accent)}
#cm label.cmc{display:flex;gap:var(--s2);align-items:center;padding:var(--s1) var(--s3)}"""
c = c.replace(anchor, CSS_NEW)
wr(CSS, c)
print('patch86 OK')
