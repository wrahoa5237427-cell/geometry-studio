"""Số đo đang hiện trên hình (góc, độ dài, diện tích) được coi là giả thiết: "Thế hình đẹp" không được làm đổi chữ hiện trên hình."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = Page(DEFAULT_URL)
def fresh(cmds):
    P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
    return P.scene(cmds)
VALS = """()=>JSON.stringify(objs.filter(o=>['Ang','Len','Area'].includes(o.t)&&o.v).map(o=>[o.t,o.n,+(o.t=='Ang'?o.v.th*180/Math.PI:o.t=='Len'?o.v.d:o.v.val).toFixed(6)]))"""
def run(keep, shape=True):
    return json.loads(P.ev("""async([keep,shape])=>{ const m=await GSEngine.prepare({}); const out=await GSEngine.run({model:m, shape, keepMeasures:keep, level:'quick'}, null, null);
      window.__o=out; return JSON.stringify({free:out.model.free.map(p=>p.id), pins:out.model.pins.map(p=>p.id+' ← '+p.why), ncand:out.cands.length, viol:out.cands.map(c=>c.violation).filter(Boolean), keepM:out.model.keepM}) }""", [keep, shape]))
def apply_vals():
    P.ev("()=>{GSEngine.apply(window.__o,0);commit()}"); v = json.loads(P.ev(VALS)); P.ev("undo(-1)"); return v
def same(a, b, tol=0.004): return len(a) == len(b) and all(x[0] == y[0] and abs(x[2] - y[2]) <= tol for x, y in zip(a, b))

print('\n## cảnh mặc định của web: tam giác + 3 góc đang hiện')
P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
P.pg.reload(); P.pg.wait_for_timeout(1200); P.ev("()=>{try{localStorage.clear()}catch(e){}}"); P.pg.reload(); P.pg.wait_for_timeout(1200)
v0 = json.loads(P.ev(VALS)); print('  số đo:', v0)
check('cảnh mặc định có 3 số đo góc', len(v0) == 3)
r = run(True); print('  giữ số đo  :', r)
check('giữ số đo: mọi điểm bị ghim (không điểm tự do)', r['free'] == [] and r['keepM'] is True, r['free'])
check('giữ số đo: lý do ghim nói rõ số đo đang hiện', any('số đo' in p for p in r['pins']), r['pins'][:2])
v1 = apply_vals(); check('giữ số đo: sau khi áp dụng, ba góc không đổi', same(v0, v1), v1)
r = run(False); print('  bỏ giữ     :', r)
check('bỏ giữ số đo: có điểm tự do và có phương án', len(r['free']) > 0 and r['ncand'] >= 1, r['free'])
v2 = apply_vals(); check('bỏ giữ số đo: engine được phép đổi góc (có góc khác)', not same(v0, v2), v2)

print('\n## có điểm tự do không liên quan tới số đo nào')
fresh(['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'Angle(B,A,C)', 'Distance(A,B)', 'D=(2,6)', 'E=(7,3)', 'Segment(D,E)'])
v0 = json.loads(P.ev(VALS)); print('  số đo:', v0)
r = run(True); print('  ', r)
check('điểm D, E (không thuộc số đo nào) vẫn được nhích', 'D.x' in r['free'] or 'E.x' in r['free'] or 'D.y' in r['free'] or 'E.y' in r['free'], r['free'])
check('A, B, C bị ghim theo số đo (góc BAC, độ dài AB)', all(any(n in p for p in r['pins']) for n in ('A.', 'B.', 'C.')), r['pins'])
v1 = apply_vals(); check('áp dụng xong: góc BAC và độ dài AB đúng như cũ', same(v0, v1), v1)

print('\n## tam giác vuông + độ dài hiện')
fresh(['A=(0,3)', 'B=(0,0)', 'C=(4,0)', 'Polygon(A,B,C)', 'Distance(B,C)', 'Area(Polygon(A,B,C))'])
v0 = json.loads(P.ev(VALS)); print('  số đo:', v0)
r = run(True); print('  ', r)
v1 = apply_vals(); check('độ dài BC và diện tích không đổi sau khi áp dụng', same(v0, v1), v1)
check('không có ứng viên nào vi phạm', not r['viol'], r['viol'])

print('\n## UI: ô "Giữ nguyên số đo đang hiện trên hình"')
P.pg.reload(); P.pg.wait_for_timeout(1200); P.ev("()=>{try{localStorage.clear()}catch(e){}}"); P.pg.reload(); P.pg.wait_for_timeout(1200)
P.pg.click('#gsbBtn'); P.pg.wait_for_selector('#gsb[open] .gsb-opts', timeout=20000); P.pg.wait_for_timeout(300)
has = P.ev("()=>!!document.querySelector('#gsb [data-o=keepm]')"); chk = P.ev("()=>document.querySelector('#gsb [data-o=keepm]')&&document.querySelector('#gsb [data-o=keepm]').checked")
txt = P.ev("()=>document.querySelector('#gsb .gsb-keepm')&&document.querySelector('#gsb .gsb-keepm').textContent")
check('hộp thoại có ô giữ số đo, mặc định đã ✓', has and chk, txt)
chips_locked = P.ev("()=>document.querySelectorAll('#gsb .gsb-chip.lock').length"); print('  số điểm khoá:', chips_locked)
check('mặc định: các điểm của tam giác đang khoá', chips_locked >= 3)
P.pg.screenshot(path=os.path.join(HERE, 'shots', '10_options_keepm.png')) if os.path.isdir(os.path.join(HERE, 'shots')) else None
P.pg.click('#gsb [data-o=keepm]'); P.pg.wait_for_timeout(300)
chips_free = P.ev("()=>document.querySelectorAll('#gsb .gsb-chip:not(.lock):not(.base)').length"); print('  số điểm nhích được sau khi bỏ ✓:', chips_free)
check('bỏ ✓: có điểm được phép nhích', chips_free >= 1)
hint = P.ev("()=>!!document.querySelector('#gsb .gsb-typed')"); check('hộp thoại có lưu ý về độ dài/góc gõ thẳng bằng số', hint)
e = P.errors(); check('không lỗi JS', not e, e[:3])
P.close()
sys.exit(0 if summary() else 1)
