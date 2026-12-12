import json, os, sys, re, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
P = Page(URL)
S1 = ['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)', 'Segment(A,M)']
def fresh(cmds):
    P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
    return P.scene(cmds)
def node(tk, name):                       # dòng nhãn của điểm: nút $name$
    m = re.search(r'[^\n]*\{\$' + re.escape(name) + r'\$\};?[^\n]*', tk)
    return m.group(0).strip() if m else None
def nolo():
    return P.ev("()=>objs.every(o=>!o.s||!('lo' in o.s))")

print('\n## NHÃN')
fresh(S1)
tk = P.ev("tikz2({wrap:'tikz'})"); tk0 = P.ev("GSEngine.ORIG.tikz2({wrap:'tikz'})")
nA, nA0 = node(tk, 'A'), node(tk0, 'A')
check('nhãn engine: nút \\node đặt theo toạ độ (khác cách đặt của v9.3)', nA is not None and 'at (' in nA and 'below left' not in nA, nA)
check('xuất xong không để lại s.lo', nolo())
j0 = P.ev("snap()"); P.ev("()=>{tikz2({wrap:'tikz'});tikz2({wrap:'article'});draw('pv')}"); j1 = P.ev("snap()")
check('xuất/vẽ xem trước không đổi dữ liệu hình (snap trùng)', j0 == j1)
check('lưu JSON không chứa nhãn engine', '"lo"' not in P.ev("snap()"))

# người dùng tự đặt nhãn: s.lo / s.ld / s.lm được giữ nguyên
fresh(S1)
P.ev("()=>{const g=n=>objs.find(o=>o.n==n);g('A').s.lo=[-0.5,-0.3];g('B').s.ld=90;g('C').s.lm=[1,0.5];recompute();}")
tk = P.ev("tikz2({wrap:'tikz'})"); tk0 = P.ev("GSEngine.ORIG.tikz2({wrap:'tikz'})")
for n, what in (('A', 's.lo'), ('B', 's.ld'), ('C', 's.lm')):
    a, b = node(tk, n), node(tk0, n)
    # dòng của nhãn đã đặt tay phải y hệt bản gốc của web (cả dòng chấm+nhãn)
    def line(t, n):
        m = re.search(r'[^\n]*\(' + n + r'\) circle[^\n]*', t); return m.group(0) if m else None
    check('nhãn thầy tự đặt (%s) của %s được giữ nguyên như v9.3' % (what, n), line(tk, n) == line(tk0, n) or (a == b and a is not None), (line(tk, n) or '')[-90:])
lo = P.ev("()=>JSON.stringify(objs.filter(o=>o.s&&o.s.lo).map(o=>[o.n,o.s.lo]))")
check('s.lo của thầy còn nguyên, không s.lo nào khác', lo == '[["A",[-0.5,-0.3]]]', lo)
nM = node(tk, 'M')
check('điểm chưa tự đặt nhãn (M) vẫn do engine đặt', nM is not None and 'at (' in nM, nM)

# tắt nhãn engine → đúng như v9.3
P.ev("()=>{TZ.engLab=0}")
a = P.ev("tikz2({wrap:'tikz'})"); b = P.ev("GSEngine.ORIG.tikz2({wrap:'tikz'})")
check('tắt "Nhãn do engine đặt" → TikZ trùng v9.3', a == b)
P.ev("()=>{TZ.engLab=1}")

# tên có dấu nháy
print('\n## TÊN CÓ DẤU NHÁY')
errs = fresh(['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'D=Midpoint(B,C)', 'E=Midpoint(A,C)', 'Polygon(A,B,C)', 'Segment(A,D)', 'Segment(B,E)'])
P.ev("()=>{const g=n=>objs.find(o=>o.n==n);g('D').n=\"A'\";g('E').n=\"B'\";recompute();commit();}")   # đổi tên điểm như hộp thuộc tính (web không cho gõ A'=… trong ô lệnh)
check("đổi tên điểm thành A', B' (như người dùng làm)", not errs and P.ev("objs.filter(o=>/'/.test(o.n||'')).length") == 2, errs)
tk = P.ev("tikz2({wrap:'tikz'})")
check("nhãn A' có trong TikZ (engine đặt)", node(tk, "A'") is not None or "A'" in tk, node(tk, "A'") or '')
r = P.ev("""async()=>{ try{ const m=await GSEngine.prepare({}); const out=await GSEngine.run({model:m, shape:true, level:'quick'}, null, null); return JSON.stringify({ok:true, free:out.model.free.map(p=>p.id), k:out.k, n:out.cands.length, unk:m.unknownLabels, labs:Object.keys(m.labelMetrics)}) }catch(e){ return JSON.stringify({ok:false, err:String(e.message||e)}) } }""")
print('  prepare+run:', r)
rj = json.loads(r)
check("tối ưu hình có A', B' chạy được", rj.get('ok') and rj.get('n', 0) >= 1, r[:200])
check("nhãn A', B' có số đo (không 'unknown')", rj.get('ok') and not rj.get('unk'), rj.get('unk'))

print('\n## CỠ HÌNH TỰ ĐỘNG')
fresh(S1)
P.ev("()=>{TZ.mode='auto';TZ.place='center';TZ.docpt='12';GSEngine.syncDocPt();GSEngine.auto.cache.clear();GSEngine.auto.pending.clear();}")
t_first = P.ev("()=>{const t=tikz2({wrap:'tikz'});return JSON.stringify({eng:TZ._autoEng,auto:TZ._auto,pending:GSEngine.auto.pending.size,unit:(t.match(/x=([0-9.]+)cm/)||[])[1]})}")
f = json.loads(t_first); print('  lần đầu:', t_first)
check('lần đầu chưa có kết quả engine → dùng cỡ của web, xếp lịch quét', f['eng'] == 0 and f['pending'] == 1)
def wait_idle(maxs=40):
    t0 = time.time()
    while time.time() - t0 < maxs:
        if P.ev("GSEngine.auto.pending.size") == 0: return time.time() - t0
        P.pg.wait_for_timeout(300)
    return None
dt = wait_idle(); check('quét cỡ hình xong (không treo)', dt is not None, '%.1fs' % (dt or -1))
t2 = P.ev("()=>{const t=tikz2({wrap:'tikz'});const e=[...GSEngine.auto.cache.values()].pop();return JSON.stringify({eng:TZ._autoEng,auto:TZ._auto,unit:(t.match(/x=([0-9.]+)cm/)||[])[1],e:e&&{size:e.size,slot:e.slot,dmin:e.dmin,d:e.d,fail:e.fail}})}")
g = json.loads(t2); print('  sau quét:', t2)
check('sau quét: dùng cỡ do engine chọn', g['eng'] == 1 and g['e'] and abs(g['auto'] - g['e']['size']) < 1e-9, t2[:160])
# giới hạn cỡ theo khung đặt hình (giữa trang: rộng 9 cm, trừ 0.7)
w, h = P.ev("()=>{const b=tzWindow({win:'auto',axes:0});return [b.x1-b.x0,b.y1-b.y0]}")
m = max(w, h)
check('cỡ engine không vượt khung "Giữa trang" (9,0 × 7,5 cm)', g['e']['size'] <= min((9.0 - 0.7) * m / w, (7.5 - 0.7) * m / h) + 1e-6, 'size=%.2f' % g['e']['size'])

# đổi khung đặt hình → quét lại
P.ev("()=>{TZ.place='side';TZ.slotW=6}")
t3 = json.loads(P.ev("()=>{tikz2({wrap:'tikz'});return JSON.stringify({eng:TZ._autoEng,pending:GSEngine.auto.pending.size})}"))
check('đổi khung đặt hình → khoá cache khác, quét lại', t3['pending'] == 1 and t3['eng'] == 0, t3)
wait_idle()
t4 = json.loads(P.ev("()=>{tikz2({wrap:'tikz'});const e=[...GSEngine.auto.cache.values()].pop();return JSON.stringify({eng:TZ._autoEng,size:e.size,slot:e.slot})}"))
check('khung "Cạnh đề bài" (rộng 6) → cỡ ≤ (6−0,7)·m/w', t4['eng'] == 1 and t4['slot'] == 'side' and t4['size'] <= (6 - 0.7) * m / w + 1e-6, t4)
# đổi cỡ chữ → quét lại
P.ev("()=>{TZ.place='center';TZ.slotW=8;TZ.docpt='10';GSEngine.syncDocPt()}")
t5 = json.loads(P.ev("()=>{tikz2({wrap:'tikz'});return JSON.stringify({pending:GSEngine.auto.pending.size})}"))
check('đổi cỡ chữ tài liệu → quét lại', t5['pending'] == 1, t5)
wait_idle()
P.ev("()=>{TZ.docpt='12';GSEngine.syncDocPt()}")
# kéo điểm → quét lại
wait_idle()
P.ev("()=>{tikz2({wrap:'tikz'})}"); wait_idle()
P.ev("()=>{const a=objs.find(o=>o.n=='C');a.a=[2.4,3.9];recompute();commit();}")
t6 = json.loads(P.ev("()=>{tikz2({wrap:'tikz'});return JSON.stringify({eng:TZ._autoEng,pending:GSEngine.auto.pending.size})}"))
check('kéo điểm C → hình khác → quét lại', t6['pending'] == 1, t6)
wait_idle()
# bỏ qua khi: fit, trục toạ độ, tắt engSize
b = P.ev("()=>tzWindow({win:'auto',axes:0})")
r = P.ev("""()=>{const b=tzWindow({win:'auto',axes:0}),o=Object.assign({},TZ,{win:'auto'});
  const q=x=>{GSEngine.auto.pending.clear();const v=GSEngine.autoFor(Object.assign({},o,x),b);return [v===null, GSEngine.auto.pending.size]};
  const sv=TZ.engSize; TZ.engSize=0; const off=q({}); TZ.engSize=sv;
  return JSON.stringify({fit:q({fit:true}), axes:q({axes:1}), win:q({win:'custom'}), off})}""")
r = json.loads(r); print('  bỏ qua:', r)
check('fit / trục / khung tay / tắt engSize → không dùng engine, không xếp lịch', all(v[0] and v[1] == 0 for v in r.values()), r)
# ensureAuto (API nhúng) đợi kết quả
P.ev("()=>{GSEngine.auto.cache.clear();GSEngine.auto.pending.clear()}")
r = P.ev("async()=>{const e=await GSEngine.ensureAuto({mode:'auto'});return JSON.stringify({got:!!e,size:e&&e.size})}")
check('ensureAuto chờ & trả kết quả', json.loads(r)['got'], r)
# tắt engSize → TikZ trùng v9.3
P.ev("()=>{TZ.engSize=0;TZ.engLab=0}")
a = P.ev("tikz2({wrap:'tikz'})"); b2 = P.ev("GSEngine.ORIG.tikz2({wrap:'tikz'})")
check('tắt cỡ hình engine + nhãn engine → TikZ trùng v9.3', a == b2)
P.ev("()=>{TZ.engSize=1;TZ.engLab=1}")

print('\n## KHÔNG HỖ TRỢ')
fresh(['f(x)=x^2-2x', 'A=(1,-1)', 'B=(3,3)', 'Segment(A,B)'])
s = json.loads(P.ev("JSON.stringify(GSEngine.supported())"))
check('có đồ thị hàm số → supported=false kèm lý do', s['ok'] is False and 'đồ thị' in s['why'], s)
a = P.ev("tikz2({wrap:'tikz'})"); b2 = P.ev("GSEngine.ORIG.tikz2({wrap:'tikz'})")
check('đồ thị hàm số: TikZ trùng v9.3 (engine không xen vào)', a == b2)
P.ev("()=>{document.querySelector('#gsbBtn').click()}"); P.pg.wait_for_timeout(300)
dlg_open = P.ev("()=>{const d=document.querySelector('#gsb');return !!(d&&(d.open||d.classList.contains('on')||d.style.display=='block'))}")
# v14.3: không còn chỉ báo bằng thông báo thoáng qua — hộp thoại liệt kê các điều kiện, nêu rõ lý do (đồ thị), đồ thị thì không có nút tự sửa, và engine chưa chạy
info = json.loads(P.ev("()=>{const d=document.querySelector('#gsb');return JSON.stringify({t:d?d.textContent:'',bad:d?[...d.querySelectorAll('.gsb-chk li.bad')].map(l=>l.textContent):[],fixall:!!(d&&d.querySelector('[data-a=\"fixall\"]')),run:!!(d&&d.querySelector('[data-a=\"run\"]'))})}"))
check('bấm "Thế hình đẹp" khi có đồ thị → hộp thoại nêu lý do (đồ thị), không có nút tự sửa, không cho chạy engine', dlg_open and any('đồ thị hàm số' in b for b in info['bad']) and 'vì trên trang có đồ thị' in info['t'] and not info['fixall'] and not info['run'], info)
P.ev("()=>{const d=document.querySelector('#gsb');if(d&&d.open)d.close()}")
fresh([])
s = json.loads(P.ev("JSON.stringify(GSEngine.supported())"))
check('hình rỗng → supported=false', s['ok'] is False and 'điểm' in s['why'], s)
fresh(S1)
P.ev("()=>{const m=[...document.querySelectorAll('button.mod')];m.find(b=>/không gian/i.test(b.textContent)).click()}"); P.pg.wait_for_timeout(600)
hid = P.ev("()=>[document.querySelector('#gsbBtn').hidden, document.querySelector('#gsbEval').hidden]")
check('chuyển sang "Hình không gian" → 2 nút engine ẩn', hid == [True, True], hid)
P.ev("()=>{const m=[...document.querySelectorAll('button.mod')];m.find(b=>/Phẳng/i.test(b.textContent)).click()}"); P.pg.wait_for_timeout(600)
hid = P.ev("()=>[document.querySelector('#gsbBtn').hidden, document.querySelector('#gsbEval').hidden]")
check('quay về "Phẳng và đồ thị" → 2 nút hiện lại', hid == [False, False], hid)
e = P.errors(); check('không lỗi JS trong cả bài thử', not e, e[:3])
P.close()
sys.exit(0 if summary() else 1)
