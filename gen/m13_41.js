// #41: cỡ chữ bài mặc định 12 pt (+ migrate một lần), con trỏ ngón trỏ ở nhãn Xem trước, mã standalone theo cỡ chữ
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const out = {}; const errs = [];
  async function open(seed) {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    if (seed) await ctx.addInitScript(s => { try { if (!sessionStorage.getItem('__seeded')) { localStorage.setItem('gs_tz', s); sessionStorage.setItem('__seeded', '1') } } catch (e) { } }, seed);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()) });
    await p.goto('file://' + DIST + '/index.html'); await sleep(800);
    return { ctx, p };
  }
  // 1) máy mới: mặc định 12
  let { ctx, p } = await open(null);
  out.fresh = await p.evaluate(() => ({ docpt: TZ.docpt, dpv: TZ.dpv }));
  await p.evaluate(() => TZX.ready());
  await p.click('#exportBtn'); await sleep(400);
  out.selectValue = await p.evaluate(() => { const s = document.querySelector('[data-k="docpt"],#docpt,select[data-tz="docpt"]'); return s ? s.value : 'no-select' });
  out.docptFieldHtml = await p.evaluate(() => { const el = [...document.querySelectorAll('#tzbody label,#tzbody .fld,#tzbody div')].find(e => /Cỡ chữ bài/.test(e.textContent) && e.querySelectorAll('select').length === 1); return el ? [...el.querySelectorAll('option')].map(o => o.textContent + (o.selected ? '*' : '')).join('|') : 'none' });
  // con trỏ ở nhãn
  const cur = await p.evaluate(() => { const g = document.querySelector('#tzpv .tzn[data-lm]'); return g ? getComputedStyle(g).cursor : 'no-label' });
  out.cursorHover = cur;
  // trong lúc kéo
  const bx = await p.evaluate(() => { const g = document.querySelector('#tzpv .tzn[data-lm] .tzhit'); const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } });
  await p.mouse.move(bx.x, bx.y); await p.mouse.down(); await p.mouse.move(bx.x - 12, bx.y - 9, { steps: 4 }); await sleep(100);
  out.cursorDrag = await p.evaluate(() => { const pv = document.getElementById('tzpv'); const g = document.querySelector('#tzpv .tzn[data-lm].drag') || document.querySelector('#tzpv .tzn[data-lm]'); return { cls: pv.className, pv: getComputedStyle(pv).cursor, node: getComputedStyle(g).cursor, hit: getComputedStyle(g.querySelector('.tzhit')).cursor } });
  await p.mouse.up();
  // mã standalone
  const codes = {};
  for (const dp of ['10', '11', '12']) {
    codes[dp] = await p.evaluate(dp => tzGenerate({ ...TZ, wrap: 'standalone', docpt: dp }).split('\n')[0], dp);
  }
  out.standalone = codes;
  out.article = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'article' }).split('\n')[0]);
  await ctx.close();
  // 2) người dùng cũ còn 10 (mặc định cũ) -> 12; người đã chọn 11 giữ nguyên; người đã chọn 12 giữ nguyên
  for (const [name, seed] of [['old10', JSON.stringify({ v: 5, docpt: '10' })], ['old11', JSON.stringify({ v: 5, docpt: '11' })], ['old12', JSON.stringify({ v: 5, docpt: '12' })], ['new', JSON.stringify({ v: 5, docpt: '10', dpv: 1 })]]) {
    const o = await open(seed);
    out['mig_' + name] = await o.p.evaluate(() => ({ docpt: TZ.docpt, dpv: TZ.dpv, saved: JSON.parse(localStorage.getItem('gs_tz') || '{}').docpt }));
    await o.ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
