// Sinh các cảnh TikZ từ app (mã thật do bộ sinh của web tạo) vào tex/scenes/*.tex
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(S + '/tex/scenes', { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  const gen = async (name, cfg) => {
    const code = await p.evaluate(c => { Object.assign(TZ, c); return tzGenerate({ ...TZ, wrap: 'tikz' }); }, cfg || {});
    fs.writeFileSync(S + '/tex/scenes/' + name + '.tex', code);
    console.log(name, code.length);
  };
  await gen('tri', { axes: 0, grid: 'none', mode: 'auto', font: 'normalsize' });
  await gen('tri_big', { axes: 0, grid: 'none', mode: 'unit', size: 1.2, font: 'normalsize' });
  await gen('tri_axes', { axes: 1, grid: 'li', mode: 'auto', font: 'normalsize' });
  await p.evaluate(() => {
    const A = byId(1), B = byId(2), C = byId(3);
    const M = mk('Mid', [A.id, B.id]); mk('Circ3', [A.id, B.id, C.id]);
    mk('Seg', [A.id, C.id]); mk('Seg', [M.id, C.id]);
    mk('Fn', ['sin(x)']); mk('Line', [A.id, C.id]);
    byId(5).s.ar = 2; recompute(); commit();
  });
  await gen('rich', { axes: 0, grid: 'none', mode: 'auto', font: 'normalsize' });
  await gen('rich_axes', { axes: 1, grid: 'dot', mode: 'auto', font: 'normalsize' });
  await gen('rich_small', { axes: 1, grid: 'none', mode: 'unit', size: 0.9, font: 'small' });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
