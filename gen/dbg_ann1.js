const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\./, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(700);
  const r = await p.evaluate(() => {
    objs.length = 0; nid = 1;
    const A = mk('P', [0, 0]), B = mk('P', [6, 0]), C = mk('P', [8, 3]), D = mk('P', [2, 3]);
    mk('Seg', [A.id, B.id]); mk('Seg', [B.id, C.id]); mk('Seg', [C.id, D.id]); mk('Seg', [D.id, A.id]);
    const get = () => tzGenerate({ ...TZ, wrap: 'tikz' }).split('\n').filter(l => /\(D\) circle/.test(l)).map(l => l.replace(/.*node\[/, 'node[').slice(0, 50)).join('|');
    const o = {};
    o.noCall = get();
    const c = mk('Call', [D.id, -1.2, 1.1, 'đỉnh D']); recompute();
    o.withCall = get();
    const c2 = mk('Call', [D.id, -2, 0.3, 'x']); recompute();
    o.withCall2 = get();
    return o;
  });
  console.log(JSON.stringify(r, null, 1), errs);
  await b.close();
})();
