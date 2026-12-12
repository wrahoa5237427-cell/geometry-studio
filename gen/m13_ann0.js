// #44 khói: dựng cảnh có đủ chú thích, in mã TikZ, chụp khung vẽ và xem trước
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  const info = await p.evaluate(() => {
    objs.length = 0; nid = 1; sel = null; pend = [];
    const A = mk('P', [0, 0]), B = mk('P', [6, 0]), C = mk('P', [8, 3]), D = mk('P', [2, 3]);
    const ab = mk('Seg', [A.id, B.id]), bc = mk('Seg', [B.id, C.id]), cd = mk('Seg', [C.id, D.id]), da = mk('Seg', [D.id, A.id]);
    ab.s.pm = 1; cd.s.pm = 1; bc.s.tk = 1; da.s.tk = 1;
    EXTRA.XDim.build([A.id, B.id]); EXTRA.XBrace.build([D.id, C.id]);
    mk('Call', [D.id, -1.2, 1.1, 'đỉnh D']);
    recompute(); commit();
    return { n: objs.length, names: objs.map(o => o.n + ':' + o.t), v: objs.filter(o => isAnn(o)).map(o => JSON.stringify(o.v).slice(0, 120)), sections: Object.keys(EXTRA_SECTIONS || {}).length };
  });
  console.log(JSON.stringify(info));
  await sleep(300);
  await p.screenshot({ path: S + '/shots/ann0-canvas.png' });
  const code = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'tikz' }));
  console.log(code.split('\n').filter(l => /<->|controls|->|node\[/.test(l) || /gs-de\] \(|line width=0.4pt/.test(l)).slice(0, 30).join('\n'));
  await p.evaluate(() => TZX.ready());
  await p.click('#exportBtn'); await sleep(900);
  const warn = await p.evaluate(() => { const w = document.getElementById('tzwarn'); return w && w.style.display !== 'none' ? w.textContent : 'none' });
  console.log('warn:', warn);
  const pv = await p.$('#tzpv'); if (pv) await pv.screenshot({ path: S + '/shots/ann0-preview.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
