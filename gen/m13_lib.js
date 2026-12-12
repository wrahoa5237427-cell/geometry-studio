// #43: thư viện công cụ — mở từ popover, tìm, ghim/gỡ, kéo thả thật, đổi thứ tự, bàn phím, lưu, dùng ngay
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = [], out = {}; let fails = 0;
  const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + JSON.stringify(extra))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  const pinnedNow = () => p.evaluate(() => GSLib.pinned());
  const popIds = () => p.evaluate(() => [...document.querySelectorAll('#tools .tgw[data-g="Công cụ bổ sung"] .tool')].map(t => t.dataset.t));
  const trayIds = () => p.evaluate(() => [...document.querySelectorAll('#libtray .trow')].map(r => r.dataset.id));
  const box = sel => p.evaluate(s => { const el = document.querySelector(s); el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, t: r.top, h: r.height } }, sel);
  // 1) mặc định: 17 công cụ ghim, popover có đúng 17 nút
  out.pop0 = (await popIds()).length; out.pin0 = (await pinnedNow()).length;
  ok('mặc định ghim đủ 17 công cụ cũ, popover 17 nút', out.pop0 === 17 && out.pin0 === 17, [out.pop0, out.pin0]);
  // 2) mở từ popover
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(150);
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] [data-lib]'); await sleep(250);
  ok('mở thư viện từ popover', await p.evaluate(() => document.getElementById('lib').open));
  ok('popover đã đóng sau khi mở thư viện', await p.evaluate(() => document.querySelector('#tools .tgw[data-g="Công cụ bổ sung"] .tpop').hidden));
  out.count0 = await p.textContent('#libcount');
  ok('đếm: 17 đã ghim · 38 công cụ', /17 đã ghim · 38 công cụ/.test(out.count0), out.count0);
  // 3) gỡ bằng nút Ghim/Đã ghim: bỏ XAlt
  await p.click('#libgrid .lcard[data-id="XAlt"] .lpin'); await sleep(120);
  out.after1 = { pop: (await popIds()).length, pin: (await pinnedNow()).length, has: (await pinnedNow()).includes('XAlt') };
  ok('bấm Đã ghim gỡ XAlt khỏi khay và popover (còn 16)', out.after1.pop === 16 && !out.after1.has, out.after1);
  const saved1 = await p.evaluate(() => JSON.parse(localStorage.getItem('gs_pinned')).length);
  ok('lưu gs_pinned: 16', saved1 === 16, saved1);
  // 4) tìm kiếm không dấu
  await p.fill('#libq', 'tiep tuyen'); await sleep(120);
  out.search = await p.evaluate(() => [...document.querySelectorAll('#libgrid .lcard')].map(c => c.dataset.id));
  ok('tìm "tiep tuyen" ra XTanAt (không cần gõ dấu)', out.search.includes('XTanAt') && out.search.length <= 3, out.search);
  await p.fill('#libq', 'zzzzqqq'); await sleep(80);
  ok('tìm chuỗi vô nghĩa: báo không khớp', (await p.textContent('#libgrid')).includes('Không có công cụ nào khớp'));
  await p.fill('#libq', ''); await sleep(80);
  // 5) kéo thật: thêm XAlt (đang ở thư viện) vào đầu khay
  const src = await box('#libgrid .lcard[data-id="XAlt"] .ltx');
  const dst = await box('#libtray .trow[data-id="' + (await pinnedNow())[0] + '"]');
  await p.mouse.move(src.x, src.y); await p.mouse.down();
  await p.mouse.move(src.x + 8, src.y + 4, { steps: 2 });
  await p.mouse.move(dst.x, dst.y - 4, { steps: 12 });
  await sleep(80);
  out.midDrag = await p.evaluate(() => ({ dragging: document.getElementById('lib').classList.contains('dragging'), slot: !!document.querySelector('#libtray .tslot'), over: document.getElementById('libtray').classList.contains('over') }));
  ok('đang kéo: có khe chèn và khay sáng', out.midDrag.dragging && out.midDrag.slot && out.midDrag.over, out.midDrag);
  await p.mouse.up(); await sleep(150);
  out.afterDrop1 = await pinnedNow();
  ok('thả vào đầu khay: XAlt là phần tử đầu, có 17 mục', out.afterDrop1[0] === 'XAlt' && out.afterDrop1.length === 17, out.afterDrop1.slice(0, 3));
  ok('kéo xong không còn khe chèn/lớp kéo', await p.evaluate(() => !document.querySelector('.tslot') && !document.querySelector('.lghost') && !document.getElementById('lib').classList.contains('dragging')));
  ok('popover có XAlt đầu tiên', (await popIds())[0] === 'XAlt');
  // 6) đổi chỗ trong khay: kéo hàng cuối lên đầu
  const ids = await pinnedNow(); const last = ids[ids.length - 1];
  const lastBox = await box('#libtray .trow[data-id="' + last + '"] .ltx');
  await p.mouse.move(lastBox.x, lastBox.y); await p.mouse.down(); await p.mouse.move(lastBox.x, lastBox.y - 10, { steps: 3 });
  const topY = await p.evaluate(() => document.querySelector('.libr').getBoundingClientRect().top + 14);
  await p.mouse.move(lastBox.x, topY, { steps: 10 });
  for (let i = 0; i < 80; i++) { if ((await p.evaluate(() => document.querySelector('.libr').scrollTop)) === 0) break; await sleep(60) } // giữ con trỏ ở mép trên cho tới khi khay chạm đầu
  await sleep(150);
  await p.mouse.up(); await sleep(150);
  out.reorder = await pinnedNow();
  ok('kéo đổi chỗ có tự cuộn: hàng cuối lên đầu', out.reorder[0] === last && out.reorder.length === 17, [out.reorder[0], last]);
  // 7) kéo hàng khay ra thư viện = gỡ
  const rowSel = '#libtray .trow[data-id="' + out.reorder[1] + '"] .ltx';
  const rb = await box(rowSel); const lb = await box('#libgrid .lcard[data-id="XNine"] .ltx');
  await p.mouse.move(rb.x, rb.y); await p.mouse.down(); await p.mouse.move(rb.x - 10, rb.y + 5, { steps: 3 });
  await p.mouse.move(lb.x, lb.y, { steps: 14 }); await p.mouse.up(); await sleep(150);
  out.unpinDrag = await pinnedNow();
  ok('kéo ra khỏi khay vào thư viện: gỡ được (còn 16)', out.unpinDrag.length === 16 && !out.unpinDrag.includes(out.reorder[1]), out.unpinDrag.length);
  // 8) bàn phím: nút lên/xuống/gỡ
  const k0 = (await pinnedNow())[0];
  await p.focus('#libtray .trow[data-id="' + k0 + '"] .tdn'); await p.keyboard.press('Enter'); await sleep(100);
  out.kbDown = (await pinnedNow())[1] === k0;
  ok('bàn phím: Enter ở nút xuống đưa hàng đầu xuống vị trí 2', out.kbDown, (await pinnedNow()).slice(0, 2));
  const focusedAfter = await p.evaluate(() => document.activeElement.className + ' ' + (document.activeElement.closest('.trow') || {}).dataset?.id);
  ok('sau khi chuyển, tiêu điểm còn ở hàng đó', focusedAfter.includes(k0), focusedAfter);
  await p.focus('#libtray .trow[data-id="' + k0 + '"]'); await p.keyboard.press('Alt+ArrowUp'); await sleep(100);
  ok('bàn phím: Alt+mũi tên lên đưa lại về đầu', (await pinnedNow())[0] === k0);
  await p.focus('#libtray .trow[data-id="' + k0 + '"] .trm'); await p.keyboard.press('Enter'); await sleep(100);
  out.kbRemove = await pinnedNow();
  ok('bàn phím: Enter ở nút Gỡ bỏ công cụ (còn 15)', out.kbRemove.length === 15 && !out.kbRemove.includes(k0), out.kbRemove.length);
  // 9) Delete trên hàng khay: gỡ, không xóa đối tượng trên trang
  const objsBefore = await p.evaluate(() => objs.length);
  const k1 = (await pinnedNow())[0];
  await p.focus('#libtray .trow[data-id="' + k1 + '"]'); await p.keyboard.press('Delete'); await sleep(100);
  out.delKey = { pinned: (await pinnedNow()).length, objs: await p.evaluate(() => objs.length), before: objsBefore };
  ok('Delete trên hàng khay chỉ gỡ công cụ, không xóa đối tượng', out.delKey.pinned === 14 && out.delKey.objs === objsBefore, out.delKey);
  // 10) đóng bằng nút Đóng, mở lại, rồi dùng ngay bằng cách bấm tên công cụ
  await p.click('#libx'); await sleep(150);
  ok('nút Đóng đóng thư viện', !(await p.evaluate(() => document.getElementById('lib').open)));
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(120);
  const popCount = (await popIds()).length;
  ok('popover phản ánh khay (14 nút)', popCount === 14, popCount);
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tool[data-t="' + (await popIds())[0] + '"]'); await sleep(150);
  out.toolSet = await p.evaluate(() => tool);
  ok('bấm công cụ trong popover: đặt đúng công cụ đang dùng', out.toolSet === (await pinnedNow())[0] || (await pinnedNow()).includes(out.toolSet), out.toolSet);
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(100);
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] [data-lib]'); await sleep(200);
  await p.click('#libgrid .lcard[data-id="XEuler"] .ltx'); await sleep(200);
  out.useNow = { open: await p.evaluate(() => document.getElementById('lib').open), tool: await p.evaluate(() => tool) };
  ok('bấm tên công cụ trong thư viện: đóng thư viện và dùng ngay', out.useNow.open === false && out.useNow.tool === 'XEuler', out.useNow);
  // 11) lưu qua tải lại
  await p.reload(); await sleep(700);
  const reloadPop = (await popIds()).length;
  ok('tải lại: khay giữ nguyên 14 công cụ', reloadPop === 14, reloadPop);
  // 12) công cụ mới (chưa ghim) có trong thư viện nhưng không trong khay
  out.newcomers = await p.evaluate(() => Object.keys(EXTRA).filter(k => !GSLib.pinned().includes(k)));
  ok('công cụ chưa ghim vẫn có trong thư viện (= 38 − số đã ghim)', out.newcomers.length === 38 - (await p.evaluate(() => GSLib.pinned().length)), out.newcomers);
  // ảnh chụp
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(100);
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] [data-lib]'); await sleep(200);
  await p.fill('#libq', 'tam giác'); await sleep(100);
  await p.screenshot({ path: S + '/shots/m13-lib.png' });
  await p.click('#libx'); await sleep(100);
  // 13) chế độ hẹp: bảng xếp dọc, vẫn dùng được
  const m = await ctx.newPage(); await m.setViewportSize({ width: 760, height: 900 });
  await m.goto('file://' + DIST + '/index.html'); await sleep(600);
  await m.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(100);
  await m.click('#tools .tgw[data-g="Công cụ bổ sung"] [data-lib]'); await sleep(200);
  await m.screenshot({ path: S + '/shots/m13-lib-narrow.png' });
  out.narrowOpen = await m.evaluate(() => document.getElementById('lib').open);
  ok('760px: thư viện mở được và xếp dọc', out.narrowOpen);
  console.log(JSON.stringify(out));
  ok('không có lỗi JS/console', errs.length === 0, errs);
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
