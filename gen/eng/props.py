import json, os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL

SCENES = {
 'tam giác vuông gõ toạ độ (vuông tại B)': dict(
    cmds=['A=(0,3)', 'B=(0,0)', 'C=(4,0)', 'Polygon(A,B,C)'],
    rel="""(P)=>{const d=(a,b)=>[P[a][0]-P[b][0],P[a][1]-P[b][1]];const u=d('A','B'),v=d('C','B');return {vuong:(u[0]*v[0]+u[1]*v[1])/Math.hypot(...u)/Math.hypot(...v)}}""", tol={'vuong':1e-9}),
 'tam giác cân gõ toạ độ (cân tại C)': dict(
    cmds=['A=(0,0)', 'B=(6,0)', 'C=(3,4)', 'Polygon(A,B,C)'],
    rel="""(P)=>({can:Math.hypot(P.C[0]-P.A[0],P.C[1]-P.A[1])-Math.hypot(P.C[0]-P.B[0],P.C[1]-P.B[1])})""", tol={'can':1e-9}),
 'hình chữ nhật gõ toạ độ': dict(
    cmds=['A=(0,0)', 'B=(4,0)', 'C=(4,2.5)', 'D=(0,2.5)', 'Polygon(A,B,C,D)'],
    rel="""(P)=>{const d=(a,b)=>[P[a][0]-P[b][0],P[a][1]-P[b][1]];const ab=d('B','A'),ad=d('D','A'),dc=d('C','D'),bc=d('C','B');return {vuong:ab[0]*ad[0]+ab[1]*ad[1],ss1:ab[0]-dc[0],ss2:ab[1]-dc[1],ss3:ad[0]-bc[0],ss4:ad[1]-bc[1]}}""", tol={'vuong':1e-9,'ss1':1e-9,'ss2':1e-9,'ss3':1e-9,'ss4':1e-9}),
 'tam giác + đường tròn ngoại tiếp + đường cao': dict(
    cmds=['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'c=Circle(A,B,C)', 'l=Line(A,B)', 'h=PerpendicularLine(C,l)', 'H=Intersect(h,l)', 'Segment(C,H)'],
    rel="""(P,O)=>{const cc=objs.find(o=>o.t=='Circ3');const c=cc.v.c,r=cc.v.r;const dist=n=>Math.hypot(P[n][0]-c[0],P[n][1]-c[1])-r;
       const ab=[P.B[0]-P.A[0],P.B[1]-P.A[1]], ch=[P.H[0]-P.C[0],P.H[1]-P.C[1]];
       return {A:dist('A'),B:dist('B'),C:dist('C'),chanH:(P.H[0]-P.A[0])*ab[1]-(P.H[1]-P.A[1])*ab[0], caoVuong:(ab[0]*ch[0]+ab[1]*ch[1])}}""", tol={'A':1e-9,'B':1e-9,'C':1e-9,'chanH':1e-9,'caoVuong':1e-9}),
 'điểm trên đường tròn + tiếp tuyến': dict(
    cmds=['O=(0,0)', 'P=(3,0)', 'c=Circle(O,P)', 'Q=Point(c)', 'R=Point(c)', 'Polygon(P,Q,R)', 'Segment(O,Q)'], angle={'Q':1.1,'R':2.6},
    rel="""(P)=>{const cc=objs.find(o=>o.t=='Circ');const c=cc.v.c,r=cc.v.r;const dist=n=>Math.hypot(P[n][0]-c[0],P[n][1]-c[1])-r;return {P:dist('P'),Q:dist('Q'),R:dist('R')}}""", tol={'P':1e-9,'Q':1e-9,'R':1e-9}),
}

P0 = Page(URL)
for name, sc in SCENES.items():
    print('\n##', name)
    for free in (False, True):
        P0.ev("()=>{objs=[];nid=1;sel=null;recompute();}")
        errs = P0.scene(sc['cmds'])
        if errs: print('   lỗi lệnh:', errs)
        if 'angle' in sc:
            P0.ev("(a)=>{for(const [n,v] of Object.entries(a)){objs.find(o=>o.n==n).a[1]=v}recompute();commit()}", sc['angle'])
        names = P0.ev("objs.filter(o=>o.t=='P'||o.t=='On').map(o=>o.n)")
        pre = P0.ev("(" + sc['rel'] + ")(Object.fromEntries(objs.filter(o=>isP(o)&&o.v).map(o=>[o.n,o.v])))")
        r = P0.ev("""async(free)=>{
          const m = await GSEngine.prepare({});
          const out = await GSEngine.run({model:m, shape:true, freeRotate:free, level:'quick'}, null, null);
          window.__out = out;
          return JSON.stringify({k:out.k, free:out.model.free.map(p=>p.id), pins:out.model.pins.map(p=>p.id+' ← '+p.why), gauge:out.model.gauge, rotOK:out.model.rotOK, best:{score:+out.best.score.toFixed(1), size:+out.best.size.toFixed(2), phi:+(out.best.phi*180/Math.PI).toFixed(2), tag:out.best.tag}, before:out.before&&out.before.at_size?+out.before.at_size.total.toFixed(1):null, ncand:out.cands.length, viol:out.cands.map(c=>c.violation).filter(Boolean), ms:Math.round(out.ms)});
        }""", free)
        print(('   [xoay tự do] ' if free else '   [khoá hướng] ') + r)
        P0.ev("()=>{GSEngine.apply(window.__out,0); commit();}")
        post = P0.ev("(" + sc['rel'] + ")(Object.fromEntries(objs.filter(o=>isP(o)&&o.v).map(o=>[o.n,o.v])))")
        okall = all(abs(post[k]) <= sc['tol'][k] for k in post)
        check(name + (' [xoay tự do]' if free else ' [khoá hướng]') + ': tính chất còn nguyên sau khi áp dụng', okall, json.dumps({k: float('%.2e' % post[k]) for k in post}) + ' (trước: ' + json.dumps({k: float('%.1e' % pre[k]) for k in pre}) + ')')
        P0.ev("undo(-1)")
print('errors:', P0.errors())
P0.close()
summary()
