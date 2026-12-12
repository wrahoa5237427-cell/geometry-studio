// Kiểm tra hành vi của thanh lệnh mới trên bản dựng. Dùng: node gen/behav.js <scratchpad> [index.html tương đối]
const { chromium } = require('playwright');
const S = process.argv[2];
const PAGE = process.argv[3] || 'build/geometry-studio-dist/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) process.exitCode = 1; };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('dialog', d => d.accept());
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + S + '/' + PAGE); await sleep(700);

  const rect = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; }, sel);
  const vis = sel => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.offsetParent !== null && e.getBoundingClientRect().height > 0; }, sel);
  const active = () => p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));

  // ---- 1. Bố cục ban đầu ----
  const st = await rect('#stage'), cmd = await rect('#cmd'), dock = await rect('#toolbar');
  const EMPTY = [st.x + 40, st.y + st.h - 210];
  ok('lần đầu có hình mẫu nên empty state ẩn', !(await vis('#blank')));
  ok('thanh lệnh nằm giữa tờ giấy', Math.abs(cmd.cx - st.cx) < 2, { cmdCx: cmd.cx, stCx: st.cx });
  ok('thanh lệnh nằm dưới, dock nằm trên', cmd.y > dock.y + dock.h);
  ok('thanh lệnh nằm trong tờ giấy', cmd.x >= st.x && cmd.x + cmd.w <= st.x + st.w && cmd.y + cmd.h <= st.y + st.h, { cmd, st });
  await p.screenshot({ path: S + '/shots/n-empty.png' });

  // ---- 2. Ẩn/hiện Danh sách không vỡ bố cục ----
  await p.click('#algt'); await sleep(250);
  const st2 = await rect('#stage'), left2 = await vis('#left');
  ok('ẩn danh sách: tờ giấy vẫn rộng', st2.w > 600, st2);
  ok('ẩn danh sách: bảng trái ẩn', !left2);
  ok('ẩn danh sách: tờ giấy nằm sát trái', st2.x < 20, st2.x);
  ok('ẩn danh sách: aria-pressed=false', (await p.getAttribute('#algt', 'aria-pressed')) === 'false');
  ok('ẩn danh sách: tooltip đổi', (await p.getAttribute('#algt', 'title')) === 'Hiện danh sách đối tượng');
  const cmd2 = await rect('#cmd');
  ok('ẩn danh sách: thanh lệnh vẫn giữa', Math.abs(cmd2.cx - st2.cx) < 2);
  await p.screenshot({ path: S + '/shots/n-nolist.png' });
  await p.click('#algt'); await sleep(250);
  ok('hiện lại danh sách', await vis('#left'));
  ok('hiện lại: tooltip', (await p.getAttribute('#algt', 'title')) === 'Ẩn danh sách đối tượng');

  // ---- 3. Bấm ra ngoài thì thoát ô lệnh ----
  await p.click('#ain'); await p.keyboard.type('Seg');
  ok('gõ "Seg" có gợi ý', (await p.$$('#asug .sg')).length > 0);
  ok('ô lệnh đang focus', (await active()) === 'ain');
  await p.screenshot({ path: S + '/shots/n-suggest.png' });
  await p.mouse.click(EMPTY[0], EMPTY[1]); await sleep(150);   // chỗ trống trên tờ giấy
  ok('bấm chỗ trống: ô lệnh mất focus', (await active()) !== 'ain', await active());
  ok('bấm chỗ trống: gợi ý biến mất', (await p.$$('#asug .sg')).length === 0);

  // ---- 4. Bàn phím toán đóng được ----
  await p.click('#akb'); await sleep(200);
  ok('mở bàn phím toán', await vis('#kb'));
  ok('aria-pressed của nút bàn phím = true', (await p.getAttribute('#akb', 'aria-pressed')) === 'true');
  await p.screenshot({ path: S + '/shots/n-kb.png' });
  await p.mouse.click(EMPTY[0], EMPTY[1]); await sleep(150);
  ok('bấm chỗ trống: bàn phím đóng', !(await vis('#kb')));
  ok('aria-pressed của nút bàn phím = false', (await p.getAttribute('#akb', 'aria-pressed')) === 'false');
  await p.click('#akb'); await sleep(150);
  await p.keyboard.press('Escape'); await sleep(150);
  ok('Esc: bàn phím đóng', !(await vis('#kb')));
  await p.click('#akb'); await sleep(150);
  await p.click('#akb'); await sleep(150);
  ok('bấm nút lần nữa: bàn phím đóng', !(await vis('#kb')));
  // bấm phím trên bàn phím toán thì không bị đóng
  await p.click('#akb'); await sleep(150);
  await p.click('#kb [data-kk="7"]'); await sleep(100);
  ok('bấm phím "7": bàn phím vẫn mở', await vis('#kb'));
  ok('bấm phím "7": ký tự vào ô lệnh', (await p.inputValue('#ain')).endsWith('7'), await p.inputValue('#ain'));
  await p.click('#kb [data-kt="f(x)"]'); await sleep(100);
  ok('đổi tab bàn phím: vẫn mở', await vis('#kb'));
  await p.keyboard.press('Escape'); await sleep(100);
  await p.fill('#ain', '');

  // ---- 5. Xóa toàn bộ hình: không còn thẻ "trang trống" (đã bỏ theo yêu cầu); gõ lệnh mẫu vẫn chạy ----
  await p.click('[data-x="new"]'); await sleep(400);
  ok('xóa hình: không còn thẻ "trang trống" nào hiện ra', !(await vis('#blank')) && !(await p.evaluate(() => /Trang (giấy )?(này )?còn trống/i.test(document.body.innerText))));
  const cm = await rect('#cmd .inrow'), dk = await rect('#toolbar');
  ok('sau khi xóa: thanh lệnh và thanh công cụ vẫn nguyên chỗ', cm && dk && Math.abs((cm.x + cm.w / 2) - (dk.x + dk.w / 2)) < 2, { cm, dk });
  ok('sau khi xóa: trang vẽ vẫn còn (có thể vẽ tiếp)', await p.evaluate(() => !!document.querySelector('#cv') && document.querySelector('#cv').getBoundingClientRect().width > 300));
  await p.screenshot({ path: S + '/shots/n-empty.png' });
  for (const ex of ['A=(1,2)', 'Polygon((0,0),(4,0),(0,3))', 'f(x)=x^2']) {
    if (ex !== 'A=(1,2)') { await p.click('[data-x="new"]'); await sleep(300); }
    await p.click('#ain'); await p.fill('#ain', ex);
    const v = await p.inputValue('#ain');
    ok('gõ lệnh vào ô: ' + ex, v === ex, v);
    await p.keyboard.press('Enter'); await sleep(250);
    const err = await p.evaluate(() => document.querySelector('#aout .err') ? document.querySelector('#aout').textContent : '');
    ok('chạy lệnh mẫu không lỗi: ' + ex, !err, err);
    const n = await p.evaluate(() => document.querySelectorAll('#list > *').length);
    console.log('   số dòng trong danh sách:', n);
    await p.mouse.click(EMPTY[0], EMPTY[1]); await sleep(100); // thoát ô lệnh
  }
  await p.screenshot({ path: S + '/shots/n-three.png' });

  // ---- 6. Bấm vào đối tượng khi đang gõ lệnh thì chèn tên (tính năng gốc) ----
  for (const c of ['A=(1,2)', 'B=(-3,1)']) { await p.fill('#ain', c); await p.press('#ain', 'Enter'); await sleep(200); }
  await p.mouse.click(EMPTY[0], EMPTY[1]); await sleep(100);
  await p.click('#ain'); await p.keyboard.type('Segment(');
  const pt = await p.evaluate(() => {
    // tìm một điểm trong hình: phần tử circle có kích thước nhỏ nhất trong #cv
    const cs = [...document.querySelectorAll('#cv circle')].map(c => ({ c, r: c.getBoundingClientRect() })).filter(o => o.r.width > 2 && o.r.width < 30);
    return cs.length ? { x: cs[0].r.x + cs[0].r.width / 2, y: cs[0].r.y + cs[0].r.height / 2, n: cs.length } : null;
  });
  console.log('   điểm để bấm:', JSON.stringify(pt));
  if (pt) {
    await p.mouse.click(pt.x, pt.y); await sleep(200);
    const v = await p.inputValue('#ain');
    ok('bấm vào điểm khi đang gõ lệnh: chèn tên điểm', /Segment\([A-Z]/.test(v), v);
    ok('... và ô lệnh vẫn đang focus', (await active()) === 'ain', await active());
  }
  await p.keyboard.press('Escape'); await sleep(100);
  ok('Esc: ô lệnh mất focus', (await active()) !== 'ain', await active());
  await p.fill('#ain', '');

  // ---- 7. Phím tắt "/" ----
  await p.mouse.click(EMPTY[0], EMPTY[1]); await sleep(100);
  await p.keyboard.press('/'); await sleep(100);
  ok('phím "/" nhảy xuống thanh lệnh', (await active()) === 'ain', await active());
  ok('... và không gõ ký tự "/" vào ô', (await p.inputValue('#ain')) === '', await p.inputValue('#ain'));
  await p.keyboard.type('a/b');
  ok('trong ô lệnh, "/" gõ bình thường', (await p.inputValue('#ain')) === 'a/b', await p.inputValue('#ain'));
  await p.fill('#ain', ''); await p.keyboard.press('Escape');

  // ---- 8. Lỗi lệnh hiện ở thẻ nổi phía trên thanh ----
  await p.click('#ain'); await p.keyboard.type('Foo(1'); await p.keyboard.press('Enter'); await sleep(200);
  const eo = await rect('#aout'), ei = await rect('#cmd .inrow');
  ok('thông báo lỗi hiện', await vis('#aout'));
  ok('thông báo lỗi nằm phía trên thanh', eo && ei && eo.y + eo.h <= ei.y + 1, { eo, ei });
  await p.screenshot({ path: S + '/shots/n-error.png' });
  await p.fill('#ain', ''); await p.keyboard.press('Escape');

  console.log(errs.length ? 'LỖI TRÌNH DUYỆT:\n' + errs.join('\n') : 'không có lỗi console');
  if (errs.length) process.exitCode = 1;
  await b.close();
})();
