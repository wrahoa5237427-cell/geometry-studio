// Ảnh chụp #47: parabol bao (họ + đường bao), elip, limaçon, astroid, bảng thuộc tính của họ, mục Quỹ tích trong Thư viện
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCN = {
  parab: `const A=mk('P',[-5,0]),B=mk('P',[5,0]),l=mk('Line',[A.id,B.id]),F=mk('P',[0,2]),P=mk('On',[l.id,0.5]),X=mk('PBis',[F.id,P.id]);recompute();const f=famMake(X.id,P.id);envMake(f.id);return f.id`,
  ellipse: `const O=mk('P',[0,0]),B=mk('P',[4,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[1.5,0]),P=mk('On',[g.id,0.7]),X=mk('PBis',[A.id,P.id]);recompute();const f=famMake(X.id,P.id);envMake(f.id);return f.id`,
  limacon: `const O=mk('P',[0,0]),B=mk('P',[3,0]),g=mk('Circ',[O.id,B.id]),A=mk('P',[1,0]),P=mk('On',[g.id,0.4]),X=mk('Circ',[P.id,A.id]);recompute();const f=famMake(X.id,P.id);envMake(f.id);return f.id`,
  astroid: `const O=mk('P',[0,0]),E1=mk('P',[1,0]),E2=mk('P',[0,1]),lx=mk('Line',[O.id,E1.id]),ly=mk('Line',[O.id,E2.id]),P=mk('On',[lx.id,3]),c=mk('CircR',[P.id,4]),Q=mk('Inter',[c.id,ly.id,1]),X=mk('Seg',[P.id,Q.id]);recompute();const f=famMake(X.id,P.id);envMake(f.id);return f.id`,
};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  let famId = null;
  for (const [k, js] of Object.entries(SCN)) {
    famId = await p.evaluate(js => {
      objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel'); G.grid = 1; G.axes = 0;
      const f = new Function('return (function(){' + js + '})()')(); recompute(); commit(); return f;
    }, js);
    await p.evaluate(() => { const b = document.querySelector('#fsFit'); if (b) b.click() }); await sleep(300);
    await p.screenshot({ path: S + '/shots/fam-' + k + '.png' });
  }
  // bảng thuộc tính của họ (astroid là cảnh cuối) + chọn họ
  await p.evaluate(id => { sel = id; refresh(); render() }, famId); await sleep(250);
  await p.screenshot({ path: S + '/shots/fam-props.png' });
  // Thư viện: mục Quỹ tích
  await p.evaluate(() => GSLib.open()); await sleep(400);
  await p.evaluate(() => { const h = [...document.querySelectorAll('#lib *')].find(e => e.children.length === 0 && /^Quỹ tích$/.test(e.textContent.trim())); if (h) h.scrollIntoView({ block: 'start' }) }); await sleep(250);
  await p.screenshot({ path: S + '/shots/fam-lib.png' });
  await b.close();
})();
