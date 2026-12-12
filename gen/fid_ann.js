// Cảnh chú thích (#44) → tex/scenes/ann_*.tex để so với pdfLaTeX thật bằng tex/fid.py
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  ann_par: { js: `
    const [A,B,C,D]=[[0,0],[6,0],[8,3],[2,3]].map(p=>mk('P',p));
    const ab=mk('Seg',[A.id,B.id]),bc=mk('Seg',[B.id,C.id]),cd=mk('Seg',[C.id,D.id]),da=mk('Seg',[D.id,A.id]);
    ab.s.pm=1;cd.s.pm=1;bc.s.tk=1;da.s.tk=1;
    EXTRA.XDim.build([A.id,B.id]);EXTRA.XBrace.build([D.id,C.id]);
    const c=mk('Call',[D.id,-1.4,1.2,'dinh D']);` },
  ann_slant: { js: `
    const [A,B,C]=[[0,0],[5,3],[1,4.5]].map(p=>mk('P',p));
    mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);
    const d=mk('Dim',[A.id,B.id,-0.9]);d.s.lt='$c$';
    const d2=mk('Dim',[B.id,C.id,0.8]);
    const br=mk('Brace',[C.id,A.id,0.7]);br.s.lt='a+b';
    const k=mk('Call',[B.id,1.1,-0.9,'tai B']);
    const s=objs.find(o=>o.t==='Seg');s.s.pm=2;` },
  ann_shift: { js: `
    const [A,B,C]=[[0,0],[6,0],[3,4]].map(p=>mk('P',p));
    mk('Seg',[A.id,B.id]);mk('Seg',[B.id,C.id]);mk('Seg',[C.id,A.id]);
    const d=mk('Dim',[A.id,B.id,-0.8]);d.s.tl=[10,-6];
    const k=mk('Call',[C.id,2.2,0.6,'top']);k.s.tl=[-14,8];
    const br=mk('Brace',[A.id,C.id,-0.6]);br.s.lt='m';br.s.tl=[-6,4];` },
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
