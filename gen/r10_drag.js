// Kéo nhãn trong Xem trước bằng chuột thật: kiểm mã TikZ đổi đúng toạ độ, nhãn khung vẽ không đổi, đặt lại, bàn phím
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
  const nodeBox = async (lmId, k) => p.evaluate(([id, k]) => {
    const gs = [...document.querySelectorAll('#tzpv .tzn[data-lm]')];
    const g = gs.find(g => { const m = JSON.parse(g.getAttribute('data-lm')); return m.id === id && m.k === k; });
    if (!g) return null;
    const r = g.querySelector('.tzhit').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
  }, [lmId, k]);
  const out = {};
  const A = await p.evaluate(() => ({ id: byId(1).id, lm: byId(1).s.lm ? [...byId(1).s.lm] : null, tl: byId(1).s.tl || null }));
  out.A0 = A;
  const b0 = await nodeBox(1, 'p');
  out.box0 = b0;
  const code0 = await p.evaluate(() => document.getElementById('tzta').value);
  // kéo từ tâm nhãn A sang trái 30px, lên 20px
  await p.mouse.move(b0.x, b0.y); await p.mouse.down();
  await p.mouse.move(b0.x - 10, b0.y - 7, { steps: 3 });
  await p.mouse.move(b0.x - 30, b0.y - 20, { steps: 5 });
  await sleep(120);
  const mid = await p.evaluate(() => ({ dragging: document.getElementById('tzpv').classList.contains('dragging'), tl: byId(1).s.tl }));
  out.mid = mid;
  await p.mouse.up(); await sleep(250);
  const b1 = await nodeBox(1, 'p');
  out.box1 = b1; out.moved = { dx: +(b1.x - b0.x).toFixed(2), dy: +(b1.y - b0.y).toFixed(2) };
  const st = await p.evaluate(() => ({ tl: byId(1).s.tl, lm: byId(1).s.lm || null, code: document.getElementById('tzta').value, hist: (typeof hist !== 'undefined' ? hist.length : null), reset: document.getElementById('tzreset').style.display, drag: document.getElementById('tzpv').classList.contains('dragging') }));
  out.tl = st.tl; out.lm = st.lm; out.reset = st.reset;
  const code1 = st.code;
  const changed = code1.split('\n').map((l, i) => l !== code0.split('\n')[i] ? (i + 1) + ': ' + l.trim().slice(0, 140) : null).filter(Boolean);
  out.changed = changed;
  // hộp nhãn khung vẽ không đổi
  out.canvasLmSame = JSON.stringify(A.lm) === JSON.stringify(st.lm);
  // dblclick về tự động
  const b2 = await nodeBox(1, 'p');
  await p.mouse.dblclick(b2.x, b2.y); await sleep(300);
  const st2 = await p.evaluate(() => ({ tl: byId(1).s.tl || null }));
  out.afterDbl = st2.tl;
  const b3 = await nodeBox(1, 'p');
  out.back = { dx: +(b3.x - b0.x).toFixed(2), dy: +(b3.y - b0.y).toFixed(2) };
  // bàn phím: focus nhãn rồi mũi tên phải 3 lần
  await p.evaluate(() => { const g = [...document.querySelectorAll('#tzpv .tzn[data-lm]')].find(g => JSON.parse(g.getAttribute('data-lm')).id === 2); g.focus(); });
  for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowUp');
  await sleep(700);
  out.kb = await p.evaluate(() => ({ tl: byId(2).s.tl || null, focusOn: document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('tzn') }));
  // đặt lại tất cả
  await p.click('#tzreset'); await sleep(250);
  out.afterReset = await p.evaluate(() => ({ any: objs.some(o => o.s && o.s.tl), reset: document.getElementById('tzreset').style.display }));
  await p.screenshot({ path: S + '/shots/r10-drag.png' });
  console.log(JSON.stringify(out, null, 1));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
