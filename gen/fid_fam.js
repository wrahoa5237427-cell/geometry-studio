// Cảnh họ đường / đường bao / vết / nhiều khung hình (#47) → tex/scenes/fam_*.tex để so với pdfLaTeX thật bằng tex/fid_sum.py
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  fam_parab: { js: `
    const A=mk('P',[-5,0]),B=mk('P',[5,0]),l=mk('Line',[A.id,B.id]),F=mk('P',[0,2]),P=mk('On',[l.id,0.5]),X=mk('PBis',[F.id,P.id]);recompute();
    const f=famMake(X.id,P.id);envMake(f.id);` },
  fam_ellipse: { js: `
    const O=mk('P',[0,0]),B=mk('P',[4,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[1.5,0]),P=mk('On',[g.id,0.7]),X=mk('PBis',[A.id,P.id]);recompute();
    const f=famMake(X.id,P.id);envMake(f.id);` },
  fam_limacon: { js: `
    const O=mk('P',[0,0]),B=mk('P',[3,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[1,0]),P=mk('On',[g.id,0.4]),X=mk('Circ',[P.id,A.id]);recompute();
    const f=famMake(X.id,P.id);envMake(f.id);` },
  fam_astroid: { js: `
    const O=mk('P',[0,0]),E1=mk('P',[1,0]),E2=mk('P',[0,1]),lx=mk('Line',[O.id,E1.id]),ly=mk('Line',[O.id,E2.id]),P=mk('On',[lx.id,3]),c=mk('CircR',[P.id,4]),Q=mk('Inter',[c.id,ly.id,1]),X=mk('Seg',[P.id,Q.id]);recompute();
    const f=famMake(X.id,P.id);envMake(f.id);` },
  fam_poly: { js: `
    const O=mk('P',[0,0]),B=mk('P',[2,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[-3,-2]),C=mk('P',[3,-2]),P=mk('On',[g.id,1.2]),X=mk('Poly',[A.id,C.id,P.id]);recompute();
    famMake(X.id,P.id);` },
  fam_trace: { js: `
    const O=mk('P',[0,0]),B=mk('P',[3,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[-2,0]),P=mk('On',[g.id,0.3]),M=mk('Mid',[A.id,P.id]);mk('Seg',[A.id,P.id]);recompute();
    const pts=[];for(let i=0;i<40;i++){P.a[1]=0.3+i*0.1;recompute();pts.push([+M.v[0].toFixed(4),+M.v[1].toFixed(4)])}P.a[1]=0.3;recompute();M.s.trp=pts;` },
  fam_mf_on: { js: `
    const O=mk('P',[0,0]),B=mk('P',[3,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[-2,0]),P=mk('On',[g.id,0.3]),M=mk('Mid',[A.id,P.id]);mk('Seg',[A.id,P.id]);mk('Seg',[O.id,P.id]);recompute();
    Object.assign(TZ,{mf:1,mfd:P.id,mfn:4,mfc:2,mfl:'abc'});mfInit();` },
  fam_mf_sl: { js: `
    const s=mk('Slider',[1,0,3,1]);s.n='a';const f=mk('Fn',[]);f.a=['a*x^2/4'];recompute();
    Object.assign(TZ,{mf:1,mfd:s.id,mfn:3,mfc:3,mfl:'val'});mfInit();` },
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
      Object.assign(TZ, { mf: 0 });
      const log = [];
      objs.length = 0; nid = 1; G.grid = 0; G.axes = 0;
      try { (new Function(sc.js))(); } catch (e) { log.push(e.message); }
      recompute();
      Object.assign(TZ, { mode: 'auto', font: 'normalsize', fit: false }, { axes: 0, grid: 'none', win: 'auto' });
      const code = tzGenerate({ ...TZ, wrap: 'tikz' });
      Object.assign(TZ, { mf: 0 });
      return { code, log, n: objs.length };
    }, [sc]);
    fs.writeFileSync(S + '/tex/scenes/' + name + '.tex', r.code);
    console.log(name, r.code.length, 'objs', r.n, r.log.join(' | '));
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
