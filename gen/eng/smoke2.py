import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = Page(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL)
print(P.scene(['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)', 'Segment(A,M)']))
r = P.ev("""async()=>{
  const m = await GSEngine.prepare({});
  const d = GSEngine.describeModel(m);
  return JSON.stringify({rotOK:m.rotOK, prot:m.prot.length, params:m.params.map(p=>[p.id,p.kind,p.pinned||null]), desc:d, size0:m.size0, labels:Object.keys(m.labelMetrics), unknown:m.unknownLabels})
}""")
print('prepare:', r)
r = P.ev("""async()=>{
  const t0=performance.now();
  const out = await GSEngine.run({shape:true, level:'quick'}, null, null);
  const res = {ms: Math.round(performance.now()-t0), evals: out.evals, k: out.k, allowRot: out.allowRot, lock: out.lockDeg, pair: out.pair.pair, why: out.pair.why,
    best: {size: out.best.size, phi: out.best.phi*180/Math.PI, score: out.best.score, tag: out.best.tag, x: out.best.x},
    before: out.before && out.before.at_size ? out.before.at_size.total : null,
    cands: out.cands.map(c=>({tag:c.tag, score:+c.score.toFixed(1), size:+c.size.toFixed(2), phi:+(c.phi*180/Math.PI).toFixed(2), viol:c.violation||null})),
    sizeTable: out.sizeTable.map(t=>[t.s.toFixed(1), t.d.toFixed(0)]), escalate: out.escalate, notes: out.notes, dmin: out.dmin,
    pins: out.model.pins, free: out.model.free.map(p=>p.id), gauge: out.model.gauge};
  window.__out = out;
  return JSON.stringify(res);
}""")
print('run:', r)
r = P.ev("""()=>{
  const out = window.__out; const a = GSEngine.renderState(out,'before','b'); const b = GSEngine.renderState(out,0,'c0');
  return JSON.stringify({a:a.svg.length, b:b.svg.length, aw:a.w, ah:a.h, bw:b.w, bh:b.h, eff:b.eff, font:b.font, fpt:b.fpt, sameState: objs.filter(o=>o.t=='P').map(o=>o.a.join(','))})
}""")
print('thumbs:', r)
before = P.ev("JSON.stringify(objs.filter(o=>o.t=='P').map(o=>[o.n,o.a[0],o.a[1]]))")
P.ev("()=>{GSEngine.apply(window.__out,0); commit();}")
after = P.ev("JSON.stringify(objs.filter(o=>o.t=='P').map(o=>[o.n,+o.a[0].toFixed(4),+o.a[1].toFixed(4)]))")
print('before:', before); print('after :', after)
P.ev("undo(-1)")
undone = P.ev("JSON.stringify(objs.filter(o=>o.t=='P').map(o=>[o.n,o.a[0],o.a[1]]))")
print('undo  :', undone, '=> trùng bản đầu:', undone == before)
print('errors:', P.errors())
P.close()
