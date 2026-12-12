// Cảnh công cụ thư viện mới (#45) → tex/scenes/x45_*.tex để so với pdfLaTeX thật bằng tex/fid.py
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  x45_simson: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XSimson.build([A.id,B.id,C.id]);` },
  x45_fermat: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XFermat.build([A.id,B.id,C.id]);` },
  x45_gerg: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XGerg.build([A.id,B.id,C.id]);` },
  x45_nagel: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XNagel.build([A.id,B.id,C.id]);` },
  x45_lem: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XLem.build([A.id,B.id,C.id]);` },
  x45_feuer: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[0,0],[6,0],[-0.5,2]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);EXTRA.XFeuer.build([A.id,B.id,C.id]);` },
  x45_pedal: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-3,-1.5],[4,-1],[1,3.5]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);const P=mk('P',[0.8,0.4]);EXTRA.XPedal.build([A.id,B.id,C.id,P.id]);` },
  x45_homcen: { js: `
    objs.length=0;nid=1;
    const mc=(c,r)=>{const o=mk('P',c),q=mk('P',[c[0]+r,c[1]]);return mk('Circ',[o.id,q.id]).id};EXTRA.XHomCen.build([mc([-3,0],1.2),mc([2.5,0],2.2)]);` },
  x45_radcen: { js: `
    objs.length=0;nid=1;
    const mc=(c,r)=>{const o=mk('P',c),q=mk('P',[c[0]+r,c[1]]);return mk('Circ',[o.id,q.id]).id};EXTRA.XRadCen.build([mc([-2,0],2.2),mc([2.5,0.5],1.8),mc([0,3],2.4)]);` },
  x45_apol: { js: `
    objs.length=0;nid=1;
    const [A,B,C]=[[-4,0],[4,0],[2,0]].map(p=>mk('P',p));mk('Seg',[A.id,B.id]);EXTRA.XApol.build([A.id,B.id,C.id]);` },
};
(async () => {
  fs.mkdirSync(S + '/tex/scenes', { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  for (const [name, sc] of Object.entries(SCENES)) {
    const r = await p.evaluate(([sc]) => {
      const s0 = window.__s0 || (window.__s0 = snap());
      load(s0);
      const log = [];
      try { (new Function(sc.js))(); } catch (e) { log.push(e.message); }
      recompute();
      Object.assign(TZ, { mode: 'auto', font: 'normalsize', fit: false }, { axes: 0, grid: 'none' });
      return { code: tzGenerate({ ...TZ, wrap: 'tikz' }), log, n: objs.length };
    }, [sc]);
    fs.writeFileSync(S + '/tex/scenes/' + name + '.tex', r.code);
    console.log(name, r.code.length, 'objs', r.n, r.log.join(' | '));
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
