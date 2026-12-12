// Mở cửa sổ Xuất TikZ và chụp: kiểm cấu trúc mới (thẻ, khung xem trước, nút)
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  await p.click('#exportBtn'); await sleep(500);
  const info = await p.evaluate(() => ({
    seg: !!document.getElementById('tzseg') && getComputedStyle(document.getElementById('tzseg')).display,
    tabs: [...document.querySelectorAll('#tzseg button')].map(b => b.textContent + ':' + b.getAttribute('aria-selected')),
    svg: !!document.querySelector('#tzpv svg'),
    hits: document.querySelectorAll('#tzpv .tzn[data-lm]').length,
    nodes: document.querySelectorAll('#tzpv .tzn').length,
    note: document.getElementById('tznote').textContent,
    infoTxt: document.getElementById('tzinfo').textContent,
    warn: document.getElementById('tzwarn').style.display + '|' + document.getElementById('tzwarn').textContent,
    reset: document.getElementById('tzreset').style.display,
    jx: !!document.getElementById('tzjx'),
    ta: document.getElementById('tzta').value.split('\n').length,
    fallback: /đơn giản/.test(document.getElementById('tzwarn').textContent),
    docptRow: /Cỡ chữ bài của bạn/.test(document.getElementById('tzset').textContent),
  }));
  console.log(JSON.stringify(info, null, 1));
  await p.screenshot({ path: S + '/shots/r10-open.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
