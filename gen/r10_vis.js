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
  await p.click('#exportBtn'); await sleep(400);
  // 1. kéo dở nhãn C và chụp
  const bc = await p.evaluate(() => { const g = [...document.querySelectorAll('#tzpv .tzn[data-lm]')].find(g => JSON.parse(g.getAttribute('data-lm')).id === 3); const r = g.querySelector('.tzhit').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(bc.x, bc.y); await sleep(100);
  await p.screenshot({ path: S + '/shots/r10-hover.png', clip: { x: 60, y: 90, width: 660, height: 700 } });
  await p.mouse.down(); await p.mouse.move(bc.x + 60, bc.y - 25, { steps: 6 }); await sleep(150);
  await p.screenshot({ path: S + '/shots/r10-dragging.png', clip: { x: 60, y: 90, width: 660, height: 700 } });
  await p.mouse.up(); await sleep(250);
  // 2. thẻ dựng từ mã: lỗi cố ý
  await p.click('#tztab-rd'); await sleep(300);
  await p.evaluate(() => { const ta = document.getElementById('tzta'); ta.value = ta.value.replace('\\filldraw', '\\fildraw'); ta.dispatchEvent(new Event('input')); });
  await sleep(500);
  await p.screenshot({ path: S + '/shots/r10-error.png', clip: { x: 60, y: 90, width: 660, height: 700 } });
  const e1 = await p.evaluate(() => ({ err: document.querySelector('#tzcomp .tzerr') && document.querySelector('#tzcomp .tzerr').textContent, goBtn: !!document.querySelector('#tzcomp [data-goline]') }));
  console.log(JSON.stringify(e1));
  if (e1.goBtn) { await p.click('#tzcomp [data-goline]'); await sleep(200); console.log('sel', await p.evaluate(() => { const t = document.getElementById('tzta'); return t.value.slice(t.selectionStart, t.selectionEnd).slice(0, 80); })); }
  // sửa tay hợp lệ: đổi bán kính điểm, thẻ dựng từ mã phải cập nhật
  await p.evaluate(() => { const ta = document.getElementById('tzta'); ta.value = ta.value.replace('\\fildraw', '\\filldraw').replace(/circle \(1\.292pt\)/g, 'circle (4pt)'); ta.dispatchEvent(new Event('input')); });
  await sleep(500);
  await p.screenshot({ path: S + '/shots/r10-rd.png', clip: { x: 60, y: 90, width: 660, height: 700 } });
  // quay lại xem trước: ghi chú "sửa tay"
  await p.click('#tztab-pv'); await sleep(300);
  console.log('note', await p.evaluate(() => document.getElementById('tznote').textContent));
  // 3. tối
  await p.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.click('#tztab-rd'); await sleep(300);
  await p.screenshot({ path: S + '/shots/r10-dark.png' });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
