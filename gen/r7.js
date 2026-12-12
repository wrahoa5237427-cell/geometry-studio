// Đợt v7.2: (1) con trỏ ngón tay trỏ thay mũi tên 4 hướng, (2) dropdown tùy biến an toàn với phím tắt, (3) refine.css đúng bản v7 của bạn.
// Dùng: node gen/r7.js <scratchpad> [dist]
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2];
const DIST = process.argv[3] || S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) { fails++; process.exitCode = 1; } };

(async () => {
  const b = await chromium.launch();
  const mk = async (w = 1440, h = 900) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
    await p.goto('file://' + DIST + '/index.html'); await sleep(900);
    return { ctx, p, errs };
  };
  const ptXY = (p, id) => p.evaluate(id => { R = null; const o = byId(id), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; }, id);
  const lblXY = (p, id) => p.evaluate(id => { const t = document.querySelector('#cv text[data-l="' + id + '"]').getBoundingClientRect(); return [t.x + t.width / 2, t.y + t.height / 2]; }, id);
  const cur = p => p.evaluate(() => cv.style.cursor);
  // Trong ứng dụng, s.sh===0 nghĩa là ĐANG ẨN (mặc định undefined = hiện); ẩn xong thì bỏ chọn luôn.
  const st = p => p.evaluate(() => ({ sel, tool, n: objs.length, hid: byId(1).s.sh === 0, s: sel != null && byId(sel) ? JSON.stringify(byId(sel).s) : null }));

  // ================= 1. CON TRỎ =================
  {
    const { ctx, p, errs } = await mk();
    const r = await p.evaluate(() => { const r = cv.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    // nền trống
    await p.mouse.move(r.x + 40, r.y + 260); await sleep(60);
    ok('rê lên nền trống: con trỏ mặc định (mũi tên)', (await cur(p)) === 'default', await cur(p));
    // điểm tự do A
    let [ax, ay] = await ptXY(p, 1);
    await p.mouse.move(ax - 30, ay - 30); await sleep(40); await p.mouse.move(ax, ay); await sleep(60);
    ok('rê lên điểm tự do A: ngón tay trỏ (pointer), không phải mũi tên 4 hướng', (await cur(p)) === 'pointer', await cur(p));
    // nhãn điểm A (cách tâm điểm xa hơn bán kính bắt điểm, để chỉ nhãn mới "bắt" được)
    let [lx, ly] = await lblXY(p, 1); [ax, ay] = await ptXY(p, 1);
    const dist = Math.hypot(lx - ax, ly - ay);
    await p.mouse.move(r.x + 40, r.y + 260); await sleep(40);
    await p.mouse.move(lx, ly); await sleep(60);
    ok('rê lên nhãn điểm: ngón tay trỏ (không che nhãn)', (await cur(p)) === 'pointer', { cursor: await cur(p), cachTamDiem: Math.round(dist) });
    ok('(kiểm tra hợp lệ) tâm nhãn cách điểm > 11px nên đây đúng là nhãn chứ không phải điểm', dist > 11, dist);
    // cạnh tam giác (đối tượng không kéo được): mặc định
    const [bx, by] = await ptXY(p, 2);
    await p.mouse.move((ax + bx) / 2, (ay + by) / 2 + 0); await sleep(60);
    const onEdge = await cur(p);
    ok('rê lên cạnh đa giác (không kéo được): con trỏ mặc định', onEdge === 'default', onEdge);
    // kéo nhãn: trong lúc kéo vẫn là ngón tay trỏ, nhả chuột trên nhãn vẫn là ngón tay trỏ
    [lx, ly] = await lblXY(p, 3);
    const lm0 = await p.evaluate(() => JSON.stringify(byId(3).s.lm || null));
    await p.mouse.move(lx, ly); await sleep(40);
    await p.mouse.down(); await sleep(40);
    for (let i = 1; i <= 8; i++) { await p.mouse.move(lx + i * 4, ly - i * 3); await sleep(16); }
    ok('đang kéo nhãn điểm: con trỏ vẫn là ngón tay trỏ (không đổi thành mũi tên 4 hướng)', (await cur(p)) === 'pointer', await cur(p));
    await p.mouse.up(); await sleep(120);
    const lm1 = await p.evaluate(() => JSON.stringify(byId(3).s.lm || null));
    ok('kéo nhãn điểm vẫn dịch được nhãn', lm0 !== lm1, { lm0, lm1 });
    const [l2x, l2y] = await lblXY(p, 3);
    await p.mouse.move(l2x, l2y); await sleep(60);
    ok('nhả chuột ngay trên nhãn: con trỏ vẫn là ngón tay trỏ', (await cur(p)) === 'pointer', await cur(p));
    await p.mouse.move(r.x + 40, r.y + 260); await sleep(60);
    ok('rời khỏi nhãn ra nền trống: về con trỏ mặc định', (await cur(p)) === 'default', await cur(p));
    // chữ (Txt)
    await p.evaluate(() => setTool('Txt'));
    await p.mouse.click(r.x + 130, r.y + 250);
    await p.fill('#md [data-f="t"]', 'Tam giác ABC'); await p.click('#mdo'); await sleep(200);
    const tc = await p.evaluate(() => { const o = objs.find(o => o.t === 'Txt'), bb = txBox(o), rr = cv.getBoundingClientRect(); return [rr.left + (bb.x0 + bb.x1) / 2, rr.top + (bb.y0 + bb.y1) / 2]; });
    await p.mouse.move(r.x + 40, r.y + 260); await sleep(40);
    await p.mouse.move(tc[0], tc[1]); await sleep(60);
    ok('rê lên chữ trên hình: ngón tay trỏ', (await cur(p)) === 'pointer', await cur(p));
    await p.evaluate(() => { objs = objs.filter(o => o.t !== 'Txt'); msSet([]); sel = null; commit(); });
    // Space: bàn tay nắm (dịch hình), kể cả khi đang ở trên điểm
    [ax, ay] = await ptXY(p, 1);
    await p.mouse.move(ax, ay); await sleep(60);
    await p.keyboard.down('Space'); await sleep(60);
    ok('giữ Space: con trỏ "grab" (dịch hình)', (await cur(p)) === 'grab', await cur(p));
    await p.mouse.move(ax + 2, ay + 2); await sleep(60);
    ok('giữ Space rồi rê tiếp lên điểm: vẫn "grab", không nhảy thành ngón tay', (await cur(p)) === 'grab', await cur(p));
    await p.keyboard.up('Space'); await sleep(60);
    ok('nhả Space: con trỏ trở lại mặc định', (await cur(p)) === 'default', await cur(p));
    // công cụ vẽ: dấu cộng, kể cả trên điểm
    await p.evaluate(() => setTool('Seg')); await p.mouse.move(ax, ay); await sleep(50); await p.mouse.move(ax + 1, ay + 1); await sleep(60);
    ok('công cụ vẽ (Đoạn thẳng): con trỏ dấu cộng (crosshair), kể cả trên điểm', (await cur(p)) === 'crosshair', await cur(p));
    await p.evaluate(() => setTool('sel'));
    // quét cả trang vẽ: tuyệt đối không có "move"/"all-scroll"/"grabbing" khi chỉ rê chuột
    const seen = {}; let nMove = 0;
    for (let y = r.y + 12; y < r.y + r.h - 12; y += 38) for (let x = r.x + 12; x < r.x + r.w - 12; x += 38) { await p.mouse.move(x, y); const c = await cur(p); seen[c] = (seen[c] || 0) + 1; if (/^(move|all-scroll|grabbing|-webkit-grab.*)$/.test(c)) nMove++; }
    ok('quét lưới 38px trên toàn trang vẽ: không bao giờ hiện mũi tên 4 hướng', nMove === 0 && !('move' in seen), seen);
    ok('quét lưới: chỉ có mặc định và ngón tay trỏ', Object.keys(seen).every(k => k === 'default' || k === 'pointer'), seen);
    ok('không lỗi JS (con trỏ)', errs.length === 0, errs);
    await ctx.close();
  }

  // ================= 2. DROPDOWN + PHÍM TẮT (bảng thuộc tính) =================
  {
    const { ctx, p, errs } = await mk();
    const [ax, ay] = await ptXY(p, 1);
    await p.mouse.click(ax, ay); await sleep(300);
    const s0 = await st(p);
    ok('chọn điểm A', s0.sel === 1 && s0.tool === 'sel', s0);
    const dd = p.locator('#right select:visible').nth(1);
    await dd.click(); await sleep(400);
    ok('mở dropdown "Kiểu nét"', await p.evaluate(() => !!document.querySelector('select:open')));
    const keyAndSnap = async k => { await p.keyboard.press(k); await sleep(220); return p.evaluate(() => ({ sel, tool, n: objs.length, hid: byId(1).s.sh === 0, open: !!document.querySelector('select:open'), dlg: !!document.querySelector('dialog[open]') })); };
    let sn = await keyAndSnap('h');
    ok('gõ "h" khi dropdown mở: KHÔNG ẩn điểm đang chọn', sn.hid === false && sn.sel === 1, sn);
    sn = await keyAndSnap('p');
    ok('gõ "p" khi dropdown mở: không đổi công cụ', sn.tool === 'sel' && sn.hid === false, sn);
    sn = await keyAndSnap('Backspace');
    ok('Backspace khi dropdown mở: không xóa đối tượng', sn.n === s0.n && sn.sel === 1 && sn.hid === false, sn);
    sn = await keyAndSnap('Delete');
    ok('Delete khi dropdown mở: không xóa đối tượng', sn.n === s0.n && sn.sel === 1 && sn.hid === false, sn);
    sn = await keyAndSnap('Escape');
    ok('Esc khi dropdown mở: chỉ đóng dropdown, vẫn chọn điểm A', !sn.open && sn.sel === 1 && sn.n === s0.n && sn.hid === false, sn);
    // chọn bằng bàn phím: ArrowDown + Enter
    const v0 = await dd.evaluate(s => s.value);
    await dd.click(); await sleep(350);
    await p.keyboard.press('ArrowDown'); await sleep(120); await p.keyboard.press('Enter'); await sleep(300);
    const v1 = await dd.evaluate(s => s.value);
    const s1 = await st(p);
    ok('ArrowDown + Enter trong dropdown: giá trị đổi và nét của điểm đổi theo', v1 !== v0 && s1.s !== s0.s && s1.sel === 1, { v0, v1 });
    ok('chọn xong dropdown đóng', !(await p.evaluate(() => !!document.querySelector('select:open'))));
    // chọn bằng chuột: bấm thẳng vào một mục
    await dd.click(); await sleep(350);
    const tgt = await p.evaluate(() => { const s = document.querySelector('select:open'); const o = [...s.options].find(o => o.value !== s.value); const r = o.getBoundingClientRect(); return { v: o.value, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
    await p.mouse.click(tgt.x, tgt.y); await sleep(300);
    const v2 = await dd.evaluate(s => s.value);
    ok('bấm chuột vào một mục trong dropdown: chọn được', v2 === tgt.v, { want: tgt.v, got: v2 });
    // sau khi dropdown đóng, phím tắt lại hoạt động bình thường: "h" ẩn điểm đang chọn
    await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.mouse.click(ax, ay); await sleep(250);
    await p.keyboard.press('h'); await sleep(250);
    const after = await p.evaluate(() => ({ hid: byId(1).s.sh === 0, sel }));
    ok('dropdown đã đóng: phím "h" vẫn ẩn điểm đang chọn như cũ', after.hid === true && after.sel === null, after);
    ok('không lỗi JS (dropdown + phím)', errs.length === 0, errs);
    await ctx.close();
  }

  // ================= 3. DROPDOWN TRONG BẢNG CẮT HÌNH =================
  {
    const { ctx, p, errs } = await mk();
    await p.evaluate(() => { window.__cw = 0; const o = navigator.clipboard.write.bind(navigator.clipboard); navigator.clipboard.write = (...a) => { window.__cw++; return o(...a); }; });
    await p.click('#fullBtn'); await sleep(500); await p.click('#fsCrop'); await sleep(600);
    ok('mở Cắt hình', await p.evaluate(() => !!document.querySelector('#croptool')));
    const d0 = await p.evaluate(() => document.querySelector('#cdpi').value);
    await p.click('#cdpi'); await sleep(350);
    ok('mở dropdown "Độ nét"', await p.evaluate(() => !!document.querySelector('select:open')));
    await p.keyboard.press('ArrowDown'); await sleep(120); await p.keyboard.press('Enter'); await sleep(400);
    const d1 = await p.evaluate(() => document.querySelector('#cdpi').value);
    ok('Enter trong dropdown Cắt hình: chọn mục, KHÔNG sao chép ảnh, bảng Cắt hình còn', d1 !== d0 && (await p.evaluate(() => window.__cw)) === 0 && (await p.evaluate(() => !!document.querySelector('#croptool'))), { d0, d1, cw: await p.evaluate(() => window.__cw) });
    // đối chứng: Enter khi đang ở ô số (không phải nút/select) thì vẫn sao chép như cũ
    await p.focus('#cw'); await p.keyboard.press('Enter'); await sleep(900);
    ok('(đối chứng) Enter ở ô "Rộng khi chèn" vẫn sao chép ảnh như thiết kế cũ', (await p.evaluate(() => window.__cw)) === 1, await p.evaluate(() => window.__cw));
    ok('không lỗi JS (Cắt hình)', errs.length === 0, errs);
    await ctx.close();
  }

  // ================= 4. refine.css = bản v7 của bạn, nguyên văn =================
  {
    const mine = fs.readFileSync(DIST + '/assets/refine.css');
    const tp = S + '/u12/geometry-studio-dist/assets/refine.css';
    /* không có bản gốc của bạn trong gói nguồn: so với dấu vân SHA-1 của refine.css (quy tắc: không sửa tệp này) */
    const theirs = fs.existsSync(tp) ? fs.readFileSync(tp) : null;
    ok('refine.css trong bản build giống hệt refine.css của v7 bạn gửi (byte-for-byte)', theirs ? Buffer.compare(mine, theirs) === 0 : require('crypto').createHash('sha1').update(mine).digest('hex') === '662154a3761516c3faac556ae0c3d389289a8c1c', { mine: mine.length, theirs: theirs && theirs.length });
    ok('refine.css có khối dropdown base-select của bạn', /@supports\s*\(appearance:\s*base-select\)/.test(mine.toString('utf8')));
  }

  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
