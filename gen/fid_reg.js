// Cảnh miền tô theo phép toán (#46) → tex/scenes/reg_*.tex để so với pdfLaTeX thật bằng tex/fid.py
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  reg_lens: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c1=mk('Circ',[hp([-1,0]),hp([1.2,0])]),c2=mk('Circ',[hp([1,0.3]),hp([3,0.3])]);mk('RegOp',[c1.id,c2.id],{op:'i',fc:'#cc3333',fo:.3});` },
  reg_union: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c1=mk('Circ',[hp([-1,0]),hp([1.2,0])]),c2=mk('Circ',[hp([1,0.3]),hp([3,0.3])]);mk('RegOp',[c1.id,c2.id],{op:'u',fo:.35});` },
  reg_cres: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c1=mk('Circ',[hp([-1,0]),hp([1.2,0])]),c2=mk('Circ',[hp([1,0.3]),hp([3,0.3])]);mk('RegOp',[c1.id,c2.id],{op:'d',fc:'#2266aa',fo:.4});` },
  reg_xor: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c1=mk('Circ',[hp([-1,0]),hp([1.2,0])]),c2=mk('Circ',[hp([1,0.3]),hp([3,0.3])]);mk('RegOp',[c1.id,c2.id],{op:'x',fo:.35});` },
  reg_sq4: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const sq=mk('Poly',[hp([0,0]),hp([4,0]),hp([4,4]),hp([0,4])]),sc=[[[0,0],[2,0],[0,2]],[[4,0],[4,2],[2,0]],[[4,4],[2,4],[4,2]],[[0,4],[0,2],[2,4]]].map(([o,b,c])=>mk('SectC',[hp(o),hp(b,1),hp(c,1)]));mk('RegOp',[sq.id,...sc.map(s=>s.id)],{op:'d',fc:'#aa6600',fo:.35});` },
  reg_semi_tri: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const tr=mk('Poly',[hp([-3,0]),hp([3,0]),hp([0,3])]),sm=mk('Semi',[hp([3,0],1),hp([-3,0],1)]);mk('RegOp',[sm.id,tr.id],{op:'d',fc:'#228844',fo:.4});` },
  reg_arcseg: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const sg=mk('ArcC',[hp([0,0]),hp([3,0]),hp([-1.5,2.6])]),c=mk('Circ',[hp([0.5,1.2]),hp([1.7,1.2])]);mk('RegOp',[sg.id,c.id],{op:'d',fo:.3});` },
  reg_three: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const cs=[[-0.9,0],[0.9,0],[0,1.5]].map(c=>mk('Circ',[hp(c),hp([c[0]+1.6,c[1]])]));mk('RegOp',cs.map(c=>c.id),{op:'i',fc:'#aa2288',fo:.5});mk('RegOp',cs.map(c=>c.id),{op:'x',fo:.15});` },
  reg_three_u: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const cs=[[-0.9,0],[0.9,0],[0,1.5]].map(c=>mk('Circ',[hp(c),hp([c[0]+1.6,c[1]])]));mk('RegOp',cs.map(c=>c.id),{op:'u',fo:.3});` },
  reg_e: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c=mk('Circ',[hp([1,1]),hp([2.4,1])]),pg=mk('Poly',[hp([0,0]),hp([3,0]),hp([3,2.5]),hp([0,2.5])]);mk('RegOp',[c.id,pg.id],{op:'e',fc:'#6633aa',fo:.35});` },
  reg_hidden: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const c=mk('Circ',[hp([0,0]),hp([2,0])]),pg=mk('Poly',[hp([-1,-1]),hp([3,-1]),hp([3,2]),hp([-1,2])]);mk('RegOp',[c.id,pg.id],{op:'i',fo:.4});objs.forEach(o=>{if(o.t!='RegOp')o.s.sh=0});` },
  reg_big: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const a=mk('Circ',[hp([0,0]),hp([1,0])]),b=mk('Circ',[hp([3.2,0.3]),hp([6.2,0.3])]);mk('RegOp',[a.id,b.id],{op:'d',fc:'#cc3333',fo:.4});` },
  reg_sect: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const s1=mk('SectC',[hp([0,0]),hp([3,0]),hp([0,3])]),s2=mk('SectC',[hp([1,1]),hp([-1,1]),hp([1,-1])]);mk('RegOp',[s1.id,s2.id],{op:'i',fo:.4});` },
  reg_arc3: { js: `
    const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};objs.length=0;nid=1;const s3=mk('Sect3',[hp([2.5,0.5]),hp([0,2.7]),hp([-2.4,0.3])]),c=mk('Circ',[hp([0,1]),hp([1.5,1])]);mk('RegOp',[s3.id,c.id],{op:'x',fc:'#118899',fo:.4});` },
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
