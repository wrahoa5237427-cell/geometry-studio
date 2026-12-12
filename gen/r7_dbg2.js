const { chromium } = require('playwright');
const S = process.argv[2], THEME = process.argv[3] || 'dark', REAL = process.argv[4] !== 'direct';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  if (THEME === 'dark') {
    if (REAL) { await p.click('#thm'); } else { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); }
    await sleep(300);
  }
  console.log('theme =', await p.evaluate(() => document.documentElement.dataset.theme), REAL ? '(nút thật)' : '(gán trực tiếp)');
  const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.click(x, y); await sleep(250);
  await p.click('#exportBtn'); await sleep(1500);
  await p.evaluate(() => { document.querySelectorAll('dialog[open] select').forEach((s, i) => { s.__id = 'tok' + i; }); window.__ev = []; for (const t of ['pointerdown', 'mousedown', 'click', 'focusin', 'focusout', 'toggle', 'beforetoggle', 'change', 'keydown', 'close', 'cancel']) addEventListener(t, e => { window.__ev.push(t + ':' + (e.target.tagName || '') + (e.target.id ? '#' + e.target.id : '') + (e.target.dataset && e.target.dataset.z ? '[' + e.target.dataset.z + ']' : '')) }, true); });
  const first = p.locator('dialog[open] select:visible').first();
  await first.scrollIntoViewIfNeeded();
  const bb = await first.boundingBox();
  console.log('bbox', JSON.stringify(bb));
  const hit = await p.evaluate(({ x, y }) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + (e.id ? '#' + e.id : '') + '.' + (e.className || '') : null }, { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 });
  console.log('elementFromPoint tại tâm select =', hit);
  await first.click(); await sleep(500);
  const st = await p.evaluate(() => ({ evs: window.__ev.slice(), sels: [...document.querySelectorAll('dialog[open] select')].map(s => ({ tok: s.__id || null, open: s.matches(':open'), z: s.dataset.z || '' })), ae: document.activeElement.tagName + (document.activeElement.id ? '#' + document.activeElement.id : ''), dlg: !!document.querySelector('dialog[open]') }));
  console.log('sau click:', JSON.stringify(st));
  await p.keyboard.press('Escape'); await sleep(400);
  const st2 = await p.evaluate(() => ({ evs: window.__ev.slice(-6), dlg: !!document.querySelector('dialog[open]'), open: !!document.querySelector('select:open') }));
  console.log('sau Esc:', JSON.stringify(st2));
  await b.close();
})();
