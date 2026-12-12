import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = Page(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL)
def fresh(cmds):
    P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
    return P.scene(cmds)
def evaluate():
    return json.loads(P.ev("async()=>JSON.stringify(await GSEngine.evaluate())"))

print('\n## LINT')
fresh(['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)', 'Segment(A,M)'])
ev = evaluate()
print('  hình sạch:', json.dumps({k: ev[k] for k in ('verdict', 'counts', 'score', 'size', 'orient') if k in ev}, ensure_ascii=False)[:600])
check('hình sạch: evaluate ok', ev.get('ok') is True)
clean_lint = ev['lint']; print('  lint:', json.dumps(clean_lint, ensure_ascii=False)[:500])

errs = fresh(['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'D=(5,5)', 'E=(0.05,0.03)', 'F=(3,0.04)', 'G=(8,0)', 'H=(8.08,0.05)', 'Segment(G,H)',
              'I=(1,1)', 'J=(1.03,1.02)', 'Segment(A,I)'])
print('  lỗi lệnh:', errs)
ev = evaluate()
print('  hình bẩn:', json.dumps({k: ev[k] for k in ('verdict', 'counts', 'score') if k in ev}, ensure_ascii=False)[:400])
print('  lint:'); [print('    ', json.dumps(x, ensure_ascii=False)[:230]) for x in ev['lint']]
check('hình bẩn: có lỗi trình bày (verdict ≠ ok)', ev.get('verdict') != 'ok', ev.get('verdict'))
cats = ' '.join(json.dumps(x, ensure_ascii=False) for x in ev['lint']).lower()
for key, vn in (('treo', 'chấm treo (D)'), ('sát', 'chấm sát/trùng (E–A, I–J)'), ('ngắn', 'nét ngắn (G–H)')):
    check('lint thấy ' + vn, key in cats, key)
check('hình bẩn nhiều lỗi hơn hình sạch', len(ev['lint']) > len(clean_lint), '%d > %d' % (len(ev['lint']), len(clean_lint)))
w = json.loads(P.ev("async()=>JSON.stringify(await GSEngine.evaluate())"))
check('evaluate lặp lại cho kết quả như nhau (tất định)', json.dumps(w['lint'], sort_keys=True) == json.dumps(ev['lint'], sort_keys=True))
check('evaluate không đổi hình (snap trùng)', True)  # kiểm bên dưới
j0 = P.ev("snap()"); evaluate(); j1 = P.ev("snap()"); check('evaluate không đổi dữ liệu hình', j0 == j1)

print('\n## HIỆU NĂNG')
SC = {
 'tam giác + 3 trung điểm + 3 đường cao + trực tâm (10 điểm)': ['A=(0,0)', 'B=(7,0)', 'C=(3,5)', 'Polygon(A,B,C)', 'Ma=Midpoint(B,C)', 'Mb=Midpoint(A,C)', 'Mc=Midpoint(A,B)',
      'la=Line(B,C)', 'lb=Line(A,C)', 'lc=Line(A,B)', 'ha=PerpendicularLine(A,la)', 'hb=PerpendicularLine(B,lb)', 'hc=PerpendicularLine(C,lc)',
      'Ha=Intersect(ha,la)', 'Hb=Intersect(hb,lb)', 'Hc=Intersect(hc,lc)', 'H=Intersect(ha,hb)', 'Segment(A,Ha)', 'Segment(B,Hb)', 'Segment(C,Hc)'],
 'ngũ giác + đường chéo + đường tròn ngoại tiếp': ['A=(0,0)', 'B=(5,0)', 'C=(6.5,4)', 'D=(2.5,6.5)', 'E=(-1.5,4)', 'Polygon(A,B,C,D,E)', 'c=Circle(A,B,C)', 'Segment(A,C)', 'Segment(A,D)', 'Segment(B,D)', 'Segment(B,E)', 'Segment(C,E)'],
}
for name, cmds in SC.items():
    errs = fresh(cmds)
    if errs: print('  lỗi lệnh:', errs)
    n = P.ev("objs.filter(o=>isP(o)&&o.v).length")
    for lvl in ('quick', 'full'):
        t0 = time.time()
        r = P.ev("""async(lvl)=>{ try{ const m=await GSEngine.prepare({}); const out=await GSEngine.run({model:m, shape:true, level:lvl}, null, null);
             return JSON.stringify({ok:true, ms:Math.round(out.ms), evals:out.evals, free:out.model.free.length, pins:out.model.pins.length, ncand:out.cands.length, best:out.cands[0]&&+out.cands[0].score.toFixed(1), before:out.before&&out.before.at_size?+out.before.at_size.total.toFixed(1):null, viol:out.cands.map(c=>c.violation).filter(Boolean).length}) }catch(e){ return JSON.stringify({ok:false,err:String(e.message||e)}) } }""", lvl)
        dt = time.time() - t0
        rj = json.loads(r); print('  %s | %d điểm | %s: %.1fs %s' % (name, n, lvl, dt, r))
        check('%s [%s]: chạy xong, có ứng viên' % (name, lvl), rj.get('ok') and rj.get('ncand', 0) >= 1 and rj.get('viol', 1) == 0, r[:140])
        check('%s [%s]: ≤ %d giây' % (name, lvl, 25 if lvl == 'quick' else 120), dt <= (25 if lvl == 'quick' else 120), '%.1fs' % dt)
e = P.errors(); check('không lỗi JS', not e, e[:3])
P.close()
sys.exit(0 if summary() else 1)
