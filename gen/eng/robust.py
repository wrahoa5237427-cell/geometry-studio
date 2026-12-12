"""Bài thử "chịu lỗi": nhiều loại hình khác nhau (thanh trượt, conic, vectơ, biến hình, quỹ tích, cung, góc…).
   Mỗi hình: xuất TikZ, Đánh giá, Thế hình đẹp (nhanh) → không được ném lỗi JS lạ; nếu áp dụng được thì Ctrl+Z phải trả hình y hệt."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
SC = {
 'thanh trượt a điều khiển B': ['a=Slider(1,6)', 'A=(0,0)', 'B=(a,0)', 'C=(1,2.5)', 'Polygon(A,B,C)'],
 'elip qua điểm': ['F=(-2,0)', 'G=(2,0)', 'P=(0,3)', 'c=Ellipse(F,G,P)', 'Segment(F,P)', 'Segment(G,P)'],
 'parabol': ['F=(0,1)', 'A=(-3,-1)', 'B=(3,-1)', 'l=Line(A,B)', 'p=Parabola(F,l)', 'M=(2,1)'],
 'vectơ': ['A=(0,0)', 'B=(4,1)', 'C=(1,3)', 'u=Vector(A,B)', 'v=Vector(A,C)', 'D=Translate(C,u)', 'Polygon(A,B,D,C)'],
 'biến hình: đối xứng, quay, vị tự': ['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'Polygon(A,B,C)', 'l=Line(A,B)', 'E=Reflect(C,l)', 'O=(5,1)', 'F=Dilate(C,2,O)', 'Segment(C,E)', 'Segment(E,F)'],
 'quỹ tích': ['O=(0,0)', 'A=(3,0)', 'c=Circle(O,A)', 'P=Point(c)', 'M=Midpoint(O,P)', 'k=Locus(M,P)'],
 'cung, quạt, nửa đường tròn': ['O=(0,0)', 'A=(3,0)', 'B=(0,3)', 'k=CircularArc(O,A,B)', 'Segment(O,A)', 'Segment(O,B)', 'M=Midpoint(A,B)'],
 'nửa đường tròn + tam giác vuông nội tiếp': ['A=(-3,0)', 'B=(3,0)', 's=Semicircle(A,B)', 'C=(0,3)', 'Polygon(A,B,C)'],
 'phân giác + góc': ['A=(0,0)', 'B=(5,0)', 'C=(1,4)', 'Polygon(A,B,C)', 'd=AngleBisector(B,A,C)', 'D=Intersect(d,Line(B,C))', 'Segment(A,D)', 'Angle(B,A,C)'],
 'tiếp tuyến': ['O=(0,0)', 'R=(2,0)', 'c=Circle(O,R)', 'P=(5,1)', 't=Tangent(P,c)'],
 'đường gấp khúc + đoạn': ['A=(0,0)', 'B=(2,3)', 'C=(5,1)', 'D=(7,4)', 'k=Polyline(A,B,C,D)'],
 'nhiều điểm tự do không nối': ['A=(0,0)', 'B=(3,1)', 'C=(1,4)', 'D=(6,2)', 'E=(4,5)'],
 'hai điểm rất xa nhau': ['A=(0,0)', 'B=(200,0)', 'C=(60,80)', 'Polygon(A,B,C)'],
 'hình nhỏ li ti': ['A=(0,0)', 'B=(0.02,0)', 'C=(0.006,0.015)', 'Polygon(A,B,C)'],
 'điểm ẩn': ['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)'],
}
P = Page(DEFAULT_URL)
FRIENDLY = ('không ứng viên', 'trùng nhau', 'quá sát', 'không đo', 'không đọc', 'chưa có điểm', 'không hỗ trợ', 'chỉ xử lý', 'dựng được')
for name, cmds in SC.items():
    print('\n##', name)
    P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
    errs = P.scene(cmds)
    if name == 'điểm ẩn': P.ev("()=>{objs.find(o=>o.n=='M').s.sh=0;recompute();commit();}")
    if name == 'quỹ tích': P.ev("()=>{objs.find(o=>o.n=='P').a[1]=1.2;recompute();commit();}")
    if errs:
        print('   (lệnh không dùng được trong web, bỏ qua hình này):', errs[:2]); continue
    n0 = len(P.errors())
    r = P.ev("""async()=>{ const o={}; try{ o.tikz=tikz2({wrap:'tikz'}).length }catch(e){ o.tikzErr=String(e.message||e) }
      try{ o.sup=GSEngine.supported() }catch(e){ o.supErr=String(e.message||e) }
      try{ const ev=await GSEngine.evaluate(); o.ev=ev.ok?('ok:'+ev.verdict+' '+ev.lint.length+' mục'):('không: '+ev.why) }catch(e){ o.evErr=String(e.message||e) }
      const snap0=snap();
      try{ const m=await GSEngine.prepare({}); const out=await GSEngine.run({model:m, shape:true, level:'quick'}, null, null);
           o.run={ms:Math.round(out.ms), free:out.model.free.length, pins:out.model.pins.length, ncand:out.cands.length, viol:out.cands.map(c=>c.violation).filter(Boolean).length};
           GSEngine.apply(out,0); commit(); try{ o.tikzAfter=tikz2({wrap:'tikz'}).length }catch(e){ o.tikzAfterErr=String(e.message||e) }
           undo(-1); o.undoOK = (snap()===snap0);
      }catch(e){ o.runErr=String(e.message||e); o.runStack=String(e.stack||'').split('\\n').slice(0,3).join(' | ') }
      return o }""")
    print('  ', json.dumps(r, ensure_ascii=False)[:420])
    check(name + ': xuất TikZ không lỗi', 'tikzErr' not in r and 'supErr' not in r and 'evErr' not in r, r.get('tikzErr') or r.get('evErr'))
    if 'runErr' in r:
        friendly = any(k in r['runErr'].lower() for k in FRIENDLY)
        check(name + ': Thế hình đẹp báo lỗi thân thiện (không lỗi JS lạ)', friendly, r['runErr'] + ' | ' + r.get('runStack', ''))
    else:
        check(name + ': Thế hình đẹp chạy được, không ứng viên vi phạm', r['run']['ncand'] >= 1 and r['run']['viol'] == 0, r['run'])
        check(name + ': áp dụng xong vẫn xuất được TikZ, Ctrl+Z trả hình y hệt', 'tikzAfterErr' not in r and r.get('undoOK') is True, r.get('tikzAfterErr'))
    new = P.errors()[n0:]
    check(name + ': không lỗi JS trong trang', not new, new[:2])
P.close()
sys.exit(0 if summary() else 1)
