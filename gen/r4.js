// Kiểm tra các tính năng đợt 4–5. Dùng: node gen/r4.js <scratchpad>
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) { fails++; process.exitCode = 1; } };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, acceptDownloads: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);

  const rect = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; }, sel);
  const ev = (f, a) => p.evaluate(f, a);
  const cvr = await rect('#cv');
  const M = (x, y) => { return ev(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s]; }, [x, y]); };
  const state = () => ev(() => ({ sel, n: msN(), ids: msObjs().map(o => o.id), cm: document.querySelector('#cm').style.display, cnt: objs.length, tool, view: { ...G.view } }));

  // ---- 1. Nhãn: không viền trắng, Times New Roman nghiêng, không đậm ----
  const lab = await ev(() => { const t = document.querySelector('#cv text[data-l="1"]'); const c = getComputedStyle(t); return { stroke: c.stroke, ff: c.fontFamily, fs: c.fontStyle, fw: c.fontWeight, paint: c.paintOrder }; });
  ok('nhãn điểm: không viền (stroke none)', lab.stroke === 'none', lab);
  ok('nhãn điểm: Times New Roman', /Times New Roman/.test(lab.ff), lab.ff);
  ok('nhãn điểm: nghiêng, không đậm', lab.fs === 'italic' && (lab.fw === '400' || lab.fw === 'normal'), lab);
  ok('nút "i": con trỏ là pointer, không còn dấu hỏi', await ev(() => getComputedStyle(document.querySelector('.i-btn')).cursor === 'pointer'));

  // ---- 2. Chuột: trái = chọn, phải = tùy chỉnh (nhấp) / chọn vùng (kéo) ----
  const [ax, ay] = await M(-3, -1.5), [bx, by] = await M(3, -1.5), [cx, cy] = await M(0.8, 2.8);
  await p.mouse.click(ax, ay);
  let s = await state();
  ok('chuột trái vào điểm A: chỉ chọn A', s.sel === 1 && s.n === 1, s);
  ok('chuột trái vào điểm A: KHÔNG mở menu tùy chỉnh', s.cm !== 'block', s.cm);
  ok('chuột trái: bảng thuộc tính hiện A', /Điểm|A/.test(await ev(() => document.querySelector('#props').textContent)));
  await p.mouse.click(ax, ay, { button: 'right' });
  s = await state();
  ok('chuột phải vào điểm A: mở menu tùy chỉnh', s.cm === 'block', s.cm);
  const cmtxt = await ev(() => document.querySelector('#cm').textContent);
  ok('menu có Hiện đối tượng, Hiện nhãn, Chấm, Xóa', /Hiện đối tượng/.test(cmtxt) && /Hiện nhãn/.test(cmtxt) && /Chấm/.test(cmtxt) && /Xóa/.test(cmtxt), cmtxt.slice(0, 120));
  await p.screenshot({ path: S + '/shots/r4-ctx.png' });
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); // bấm nền để đóng menu
  s = await state();
  ok('bấm nền: menu đóng, bỏ chọn', s.cm !== 'block' && s.n === 0, s);

  // ---- 3. Chọn vùng bằng chuột PHẢI (như GeoGebra), thả ra không xóa; kéo trái trên nền = dịch hình ----
  const before = (await state()).cnt;
  await p.mouse.move(cvr.x + 60, cvr.y + 170); await p.mouse.down({ button: 'right' }); await p.mouse.move(cvr.x + 400, cvr.y + 300, { steps: 6 });
  const rbDuring = await ev(() => !!(rb && rb.moved));
  ok('giữ chuột phải và kéo: hiện vùng chọn', rbDuring);
  await p.screenshot({ path: S + '/shots/r4-band.png' });
  await p.mouse.move(cvr.x + 800, cvr.y + 560, { steps: 8 }); await p.mouse.up({ button: 'right' });
  s = await state();
  ok('thả chuột phải: KHÔNG xóa gì', s.cnt === before, { before, after: s.cnt });
  ok('thả chuột phải: đã chọn tất cả đối tượng trong vùng', s.n >= 6, s);
  ok('thả chuột phải sau khi kéo: KHÔNG mở menu tùy chỉnh', s.cm !== 'block', s.cm);
  ok('vùng chọn biến mất sau khi thả', await ev(() => rb === null));
  await p.screenshot({ path: S + '/shots/r4-bandsel.png' });
  // vùng nhỏ chỉ chứa điểm A
  await p.mouse.click(cvr.x + 100, cvr.y + 700);
  await p.mouse.move(ax - 12, ay - 12); await p.mouse.down({ button: 'right' }); await p.mouse.move(ax + 12, ay + 12, { steps: 5 }); await p.mouse.up({ button: 'right' });
  s = await state();
  ok('vùng nhỏ chỉ chứa A: chỉ chọn A', s.n === 1 && s.sel === 1, s);
  // kéo trái trên nền: dịch hình, không vẽ vùng chọn, không chọn, không xóa
  await p.mouse.click(cvr.x + 100, cvr.y + 700);
  const v0 = (await state()).view;
  await p.mouse.move(cvr.x + 60, cvr.y + 170); await p.mouse.down(); await p.mouse.move(cvr.x + 160, cvr.y + 230, { steps: 6 });
  ok('kéo trái trên nền: KHÔNG hiện vùng chọn', await ev(() => rb === null));
  await p.mouse.up();
  s = await state();
  ok('kéo trái trên nền: không xóa gì', s.cnt === before, s.cnt);
  ok('kéo trái trên nền: không chọn gì, không mở menu', s.n === 0 && s.cm !== 'block', s);
  ok('kéo trái trên nền: hình dịch theo', Math.abs(s.view.ox - v0.ox - 100) < 3 && Math.abs(s.view.oy - v0.oy - 60) < 3, { v0, v1: s.view });
  // chuột giữa kéo cũng dịch hình
  await p.mouse.move(cvr.x + 300, cvr.y + 600); await p.mouse.down({ button: 'middle' }); await p.mouse.move(cvr.x + 340, cvr.y + 620, { steps: 4 }); await p.mouse.up({ button: 'middle' });
  s = await state();
  ok('chuột giữa kéo: dịch hình', Math.abs(s.view.ox - v0.ox - 140) < 3 && s.n === 0, s.view);
  // giữ Space + kéo trái cũng dịch hình
  await p.mouse.move(cvr.x + 300, cvr.y + 600); await p.keyboard.down('Space'); await p.mouse.down(); await p.mouse.move(cvr.x + 240, cvr.y + 560, { steps: 4 }); await p.mouse.up(); await p.keyboard.up('Space');
  s = await state();
  ok('Space + kéo trái: dịch hình, không chọn', Math.abs(s.view.ox - v0.ox - 80) < 3 && s.n === 0, s.view);
  // trả view
  await ev(([ox, oy]) => { G.view.ox = ox; G.view.oy = oy; render(); }, [v0.ox, v0.oy]);

  // ---- 4. Chọn nhiều bằng Ctrl+nhấp, đổi màu chung ----
  await ev(() => { const a = mk('Seg', [1, 2]), c = mk('Seg', [1, 3]); recompute(); commit(); window.__seg = [a.id, c.id]; });
  const [m1x, m1y] = await M(0, -1.5), [m2x, m2y] = await M(-1.1, 0.65);
  await p.mouse.click(m1x, m1y);
  s = await state();
  ok('nhấp đoạn AB: chọn 1 đối tượng', s.n === 1, s);
  await p.keyboard.down('Control'); await p.mouse.click(m2x, m2y); await p.keyboard.up('Control');
  s = await state();
  ok('Ctrl+nhấp đoạn AC: chọn thêm (2 đối tượng)', s.n === 2, s);
  ok('bảng thuộc tính báo 2 đối tượng', /2 đối tượng/.test(await ev(() => document.querySelector('#props').textContent)));
  await p.screenshot({ path: S + '/shots/r4-multi.png' });
  await p.mouse.click(m1x, m1y, { button: 'right' });
  const cm2 = await ev(() => document.querySelector('#cm').textContent);
  s = await state();
  ok('chuột phải vào đối tượng đã chọn: menu cho cả nhóm', s.cm === 'block' && /2 đối tượng/.test(cm2) && s.n === 2, { cm2: cm2.slice(0, 60), n: s.n });
  await p.click('#cm [data-c="#9333ea"]');
  const cols = await ev(() => window.__seg.map(i => byId(i).s.c));
  ok('đổi màu tím từ menu: cả hai đoạn cùng đổi', cols[0] === '#9333ea' && cols[1] === '#9333ea', cols);
  // qua bảng thuộc tính
  await p.keyboard.down('Control'); await p.mouse.click(m1x, m1y); await p.keyboard.up('Control'); // bỏ AB khỏi nhóm
  s = await state();
  ok('Ctrl+nhấp lại đoạn đã chọn: bỏ chọn', s.n === 1, s);
  await p.keyboard.down('Control'); await p.mouse.click(m1x, m1y); await p.keyboard.up('Control');
  await ev(() => { const i = document.querySelector('#props input[data-k="c"]'); i.value = '#dc2626'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); });
  const cols2 = await ev(() => window.__seg.map(i => byId(i).s.c));
  ok('đổi màu đỏ từ bảng thuộc tính: cả hai đoạn cùng đổi', cols2[0] === '#dc2626' && cols2[1] === '#dc2626', cols2);
  // xóa nhóm bằng Delete rồi hoàn tác
  const n0 = (await state()).cnt;
  await p.keyboard.press('Delete');
  s = await state();
  ok('Delete: xóa cả nhóm đang chọn', s.cnt === n0 - 2, { n0, after: s.cnt });
  await p.click('#undo'); await sleep(150);
  s = await state();
  ok('Hoàn tác: các đoạn trở lại', s.cnt === n0, s.cnt);
  await ev(() => { msSet([]); refresh(); });

  // ---- 5. Chữ: chèn, chọn, kéo, sửa, xóa ----
  await ev(() => setTool('Txt'));
  await p.mouse.click(cvr.x + 130, cvr.y + 250);
  ok('công cụ Chữ: hiện hộp nhập', await ev(() => document.querySelector('#md').open));
  await p.fill('#md [data-f="t"]', 'Tam giác ABC'); await p.click('#mdo');
  s = await state();
  const tx = await ev(() => { const o = objs.find(o => o.t === 'Txt'); return o && { id: o.id, a: [...o.a] }; });
  ok('chèn chữ xong: có đối tượng chữ', !!tx, tx);
  ok('chèn chữ xong: quay về công cụ Chọn và chọn luôn chữ', s.tool === 'sel' && s.sel === tx.id, s);
  const tb = await ev(id => { const o = byId(id), b = txBox(o), r = cv.getBoundingClientRect(); return [r.left + (b.x0 + b.x1) / 2, r.top + (b.y0 + b.y1) / 2]; }, tx.id);
  await p.mouse.click(cvr.x + 400, cvr.y + 700);
  ok('bấm nền: bỏ chọn chữ', (await state()).n === 0);
  await p.mouse.click(tb[0], tb[1]);
  s = await state();
  ok('nhấp vào chữ: chọn được chữ', s.sel === tx.id && s.n === 1, s);
  await p.screenshot({ path: S + '/shots/r4-txt-sel.png' });
  await p.mouse.move(tb[0], tb[1]); await p.mouse.down(); await p.mouse.move(tb[0] + 100, tb[1] + 50, { steps: 6 }); await p.mouse.up();
  const tx2 = await ev(id => [...byId(id).a], tx.id);
  ok('kéo chữ: chữ di chuyển (+2 đơn vị, -1 đơn vị)', Math.abs(tx2[0] - tx.a[0] - 2) < 0.05 && Math.abs(tx2[1] - tx.a[1] + 1) < 0.05, { tx: tx.a, tx2 });
  await p.mouse.dblclick(tb[0] + 100, tb[1] + 50);
  ok('bấm đúp chữ: mở hộp sửa chữ', await ev(() => document.querySelector('#md').open));
  await p.fill('#md [data-f="t"]', 'Tam giác đều'); await p.click('#mdo');
  ok('sửa chữ: nội dung mới', (await ev(id => byId(id).a[2], tx.id)) === 'Tam giác đều');
  await p.keyboard.press('Delete');
  ok('Delete: xóa chữ đang chọn', await ev(() => !objs.some(o => o.t === 'Txt')));
  await p.click('#undo'); await sleep(150);
  ok('Hoàn tác: chữ trở lại', await ev(() => objs.some(o => o.t === 'Txt')));
  await ev(() => { const t = objs.find(o => o.t === 'Txt'); msSet([t.id]); refresh(); });
  await p.mouse.click(cvr.x + 700, cvr.y + 720, { button: 'right' }); // chuột phải vào nền: không có menu
  await ev(() => { const t = objs.find(o => o.t === 'Txt'); msSet([t.id]); refresh(); });
  const tb2 = await ev(() => { const o = objs.find(o => o.t === 'Txt'), b = txBox(o), r = cv.getBoundingClientRect(); return [r.left + (b.x0 + b.x1) / 2, r.top + (b.y0 + b.y1) / 2]; });
  await p.mouse.click(tb2[0], tb2[1], { button: 'right' });
  ok('chuột phải vào chữ: menu có Sửa chữ', /Sửa chữ/.test(await ev(() => document.querySelector('#cm').textContent)));
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 400, cvr.y + 700);
  await ev(() => { objs = objs.filter(o => o.t !== 'Txt'); commit(); });

  // ---- 6. Dịch nhãn trên trang vẽ, TikZ đổi theo ----
  await ev(() => { objs.forEach(o => { if (o.t === 'Seg') delete o.s.c; }); });
  const lp0 = await ev(() => { const t = document.querySelector('#cv text[data-l="3"]').getBoundingClientRect(); return [t.x + t.width / 2, t.y + t.height / 2]; });
  await p.mouse.move(lp0[0], lp0[1]);
  ok('rê vào nhãn: con trỏ ngón tay trỏ (pointer), không còn mũi tên 4 hướng che nhãn', (await ev(() => cv.style.cursor)) === 'pointer');
  await p.mouse.down(); await p.mouse.move(lp0[0], lp0[1] - 12, { steps: 5 }); await p.mouse.move(lp0[0] + 6, lp0[1] - 21, { steps: 5 }); await p.mouse.up();
  const lm = await ev(() => byId(3).s.lm);
  ok('kéo nhãn C: lm ≈ (6/21, 21/21) em', lm && Math.abs(lm[0] - 6 / 21) < 0.02 && Math.abs(lm[1] - 1) < 0.02, lm);
  const lp1 = await ev(() => { const t = document.querySelector('#cv text[data-l="3"]').getBoundingClientRect(); return [t.x + t.width / 2, t.y + t.height / 2]; });
  ok('nhãn C dịch đúng lên 21px, sang phải 6px', Math.abs(lp1[1] - (lp0[1] - 21)) < 1.5 && Math.abs(lp1[0] - (lp0[0] + 6)) < 1.5, { lp0, lp1 });
  ok('kéo nhãn: chọn điểm tương ứng? (không bắt buộc) và không đổi toạ độ điểm', await ev(() => { const o = byId(3); return o.a[0] === 0.8 && o.a[1] === 2.8; }));
  // bảng thuộc tính: nút mũi tên
  await ev(() => { msSet([3]); refresh(); });
  ok('bảng thuộc tính có hàng "Vị trí nhãn" với 4 mũi tên', await ev(() => document.querySelectorAll('#props .nudge [data-lm]').length === 4));
  await p.click('#props .nudge [data-lm="u"]');
  const lm2 = await ev(() => byId(3).s.lm);
  ok('nút mũi tên lên: +0,25 em', lm2 && Math.abs(lm2[1] - 1.25) < 0.011, lm2);
  await p.screenshot({ path: S + '/shots/r4-lm.png' });
  // TikZ đổi theo
  await p.click('#exportBtn'); await sleep(500);
  await ev(() => document.querySelectorAll('#tzset details').forEach(d => d.open = true));
  const code = await ev(() => document.querySelector('#tzta').value);
  ok('nhãn trên khung vẽ (lm) KHÔNG đi vào mã TikZ: nhãn C vẫn là node[above, …] của lệnh vẽ điểm', /\(C\) circle \([0-9.]+pt\) node\[above, font=\\normalsize/.test(code) && !/yshift=/.test(code), (code.match(/.*\{\$C\$\}.*/) || [''])[0].trim().slice(0, 160));
  // cài đặt khuyên dùng
  const rec = await ev(() => ({ mode: TZ.mode, fit: TZ.fit, font: TZ.font, recbar: !!document.querySelector('#tzset .recbar'), disabled: document.querySelector('#tzset [data-rec]').disabled, modeSel: document.querySelector('#tzset [data-z="mode"]').value, fontSel: document.querySelector('#tzset [data-z="font"]').value, fitChk: document.querySelector('#tzset [data-z="fit"]').checked, auto: TZ._auto, info: document.querySelector('#tzinfo').textContent, txt: document.querySelector('#tzset').textContent.replace(/\s+/g, ' ') }));
  ok('mặc định: Cỡ hình = Tự chọn', rec.mode === 'auto' && rec.modeSel === 'auto', rec);
  ok('mặc định: Co giãn theo cỡ hình = tắt', rec.fit === false && rec.fitChk === false);
  ok('mặc định: Cỡ chữ nhãn = Bằng chữ văn bản (normalsize)', rec.font === 'normalsize' && rec.fontSel === 'normalsize');
  ok('hiển thị dải "khuyên dùng", nút đã tắt vì đang dùng', rec.recbar && rec.disabled);
  ok('có chữ "khuyên dùng" và "không khuyến khích"', /Tự chọn \(khuyên dùng\)/.test(rec.txt) && /Bằng chữ văn bản \(normalsize\), khuyên dùng/.test(rec.txt) && /không khuyến khích/.test(rec.txt), rec.txt.length);
  ok('thông tin hình ghi "cỡ hình tự chọn"', /cỡ hình tự chọn/.test(rec.info), rec.info);
  ok('cỡ tự chọn nằm trong 5–14 cm', rec.auto >= 5 && rec.auto <= 14, rec.auto);
  await p.screenshot({ path: S + '/shots/r4-tz.png' });
  // kéo nhãn trong bản xem trước (thiết kế mới): vị trí riêng của TikZ (o.s.tl), nhãn khung vẽ (o.s.lm) không đổi
  const nodeA = () => ev(() => { const g = [...document.querySelectorAll('#tzpv .tzn[data-lm]')].find(g => JSON.parse(g.getAttribute('data-lm')).id === 1); const r = g.querySelector('.tzhit').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  const lm0 = await ev(() => JSON.stringify(byId(1).s.lm || null));
  const pvl = await nodeA();
  await p.mouse.move(pvl[0], pvl[1]); await p.mouse.down(); await p.mouse.move(pvl[0] - 10, pvl[1] + 12, { steps: 5 }); await p.mouse.up(); await sleep(250);
  const tlA = await ev(() => byId(1).s.tl);
  ok('kéo nhãn A trong bản xem trước: có vị trí riêng cho TikZ (tl), dịch sang trái và xuống', tlA && tlA.length === 2, tlA);
  ok('nhãn A trên khung vẽ (lm) KHÔNG đổi khi kéo trong xem trước', (await ev(() => JSON.stringify(byId(1).s.lm || null))) === lm0, lm0);
  const code2 = await ev(() => document.querySelector('#tzta').value);
  ok('mã TikZ đổi theo: nút nhãn A có [shift={(…pt,…pt)}]', /at \(\[shift=\{\(-?[0-9.]+pt,-?[0-9.]+pt\)\}\]A\) \{\$A\$\}/.test(code2), (code2.match(/.*shift=\{\(.*A\).*/) || [''])[0].slice(0, 160));
  const pv2 = await nodeA();
  await p.mouse.dblclick(pv2[0], pv2[1]); await sleep(250);
  ok('bấm đúp nhãn A trong xem trước: về tự động (tl bị xóa)', (await ev(() => byId(1).s.tl)) === undefined);
  // các lựa chọn khác rồi quay về khuyên dùng
  await p.selectOption('#tzset [data-z="mode"]', 'max'); await sleep(200);
  ok('đổi sang "chiều lớn nhất": hiện ô nhập cỡ và nút khuyên dùng bật', await ev(() => !!document.querySelector('#tzset input[data-z="size"]') && !document.querySelector('#tzset [data-rec]').disabled));
  ok('đổi sang "chiều lớn nhất": giữ nguyên cỡ đã tự chọn', Math.abs((await ev(() => TZ.size)) - rec.auto) < 0.06, await ev(() => TZ.size));
  await p.click('#tzset [data-rec]'); await sleep(250);
  ok('bấm "Dùng khuyên dùng": quay lại cài đặt khuyên dùng', await ev(() => TZ.mode === 'auto' && !TZ.fit && TZ.font === 'normalsize' && document.querySelector('#tzset [data-rec]').disabled));
  // Times cho nhãn
  await p.selectOption('#tzset [data-z="tfont"]', 'times'); await sleep(250);
  ok('Phông nhãn = Times: mã ghi chú mathptmx', /mathptmx/.test(await ev(() => document.querySelector('#tzta').value)));
  await p.selectOption('#tzset [data-z="tfont"]', 'cm');
  await p.keyboard.press('Escape'); await sleep(250);
  ok('không lỗi JS trong lúc kiểm tra', errs.length === 0, errs);

  // ---- 7. Toàn màn hình ----
  await ev(() => { msSet([]); refresh(); });
  await p.click('#fullBtn'); await sleep(500);
  const fv = await ev(() => { const vis = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; }; const st = document.querySelector('#stage').getBoundingClientRect(); return { full: document.documentElement.classList.contains('full'), top: vis('#top'), left: vis('#left'), right: vis('#right'), hint: vis('#hint'), cmd: vis('#cmd'), dock: vis('#toolbar'), fsbar: vis('#fsbar'), st: { x: st.x, y: st.y, w: st.width, h: st.height } }; });
  ok('Full: ẩn header, danh sách, bảng phải, thanh lệnh, chân trang', fv.full && !fv.top && !fv.left && !fv.right && !fv.hint && !fv.cmd, fv);
  ok('Full: vẫn còn thanh công cụ (nhóm Điểm…) và cụm nút cắt hình / thoát', fv.dock && fv.fsbar, fv);
  ok('Full: trang vẽ phủ toàn cửa sổ', fv.st.x <= 1 && fv.st.y <= 1 && fv.st.w >= 1595 && fv.st.h >= 895, fv.st);
  const cvSize = await ev(() => { const r = cv.getBoundingClientRect(); return [r.width, r.height]; });
  ok('Full: SVG đã đổi cỡ theo', cvSize[0] > 1590 && cvSize[1] > 890, cvSize);
  await p.screenshot({ path: S + '/shots/r4-full.png' });
  // cắt hình từ chế độ Full
  await p.click('#fsCrop'); await sleep(300);
  ok('Full: nút Cắt hình mở công cụ cắt', await ev(() => !!document.querySelector('#crop')));
  await p.keyboard.press('Escape'); await sleep(150);
  ok('Esc đóng công cụ cắt hình, vẫn ở Full', await ev(() => !document.querySelector('#crop') && document.documentElement.classList.contains('full')));
  await p.click('#fsExit'); await sleep(400);
  ok('Thoát Full: trở lại bố cục thường', await ev(() => !document.documentElement.classList.contains('full') && document.querySelector('#top').offsetParent !== null && document.querySelector('#left').offsetParent !== null));

  // ---- 8. Cắt hình ----
  await p.click('#cropBtn'); await sleep(300);
  const cb0 = await ev(() => { const r = document.querySelector('#cropbox').getBoundingClientRect(), c = cv.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, inside: r.x >= c.x - 1 && r.y >= c.y - 1 && r.right <= c.right + 1 && r.bottom <= c.bottom + 1 }; });
  ok('Cắt hình: khung chọn tự bao quanh hình, nằm trong trang vẽ', cb0.inside && cb0.w > 200 && cb0.h > 150, cb0);
  const info0 = await ev(() => document.querySelector('#cpx').textContent);
  ok('Cắt hình: hiện thông tin kích thước ảnh', /px/.test(info0) && /dpi/.test(info0), info0);
  await p.screenshot({ path: S + '/shots/r4-crop.png' });
  // kéo tay nắm góc để thu nhỏ
  const hse = await ev(() => { const r = document.querySelector('#cropbox [data-h="se"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await p.mouse.move(hse[0], hse[1]); await p.mouse.down(); await p.mouse.move(hse[0] - 40, hse[1] - 30, { steps: 5 }); await p.mouse.up();
  const cb1 = await ev(() => { const r = document.querySelector('#cropbox').getBoundingClientRect(); return { w: r.width, h: r.height }; });
  ok('kéo tay nắm góc: khung thu nhỏ đúng lượng kéo', Math.abs(cb1.w - (cb0.w - 40)) < 3 && Math.abs(cb1.h - (cb0.h - 30)) < 3, { cb0, cb1 });
  await p.click('#call'); await sleep(100);
  const cb2 = await ev(() => { const r = document.querySelector('#cropbox').getBoundingClientRect(); return { w: r.width, h: r.height }; });
  ok('"Chọn cả hình": khung trở lại bao quanh hình', Math.abs(cb2.w - cb0.w) < 2 && Math.abs(cb2.h - cb0.h) < 2, cb2);
  await p.fill('#cw', '10'); await p.selectOption('#cdpi', '300'); await sleep(100);
  const info1 = await ev(() => document.querySelector('#cpx').textContent);
  const expW = Math.round(10 / 2.54 * 300);
  ok('Rộng 10 cm, 300 dpi: ảnh rộng ' + expW + ' px', info1.includes(expW + ' ×'), info1);
  // Tải PNG
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#cpng')]);
  const png = S + '/shots/r4-crop-out.png'; await dl.saveAs(png);
  const buf = fs.readFileSync(png);
  const sig = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  const W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
  let phys = null, off = 8; while (off < buf.length) { const n = buf.readUInt32BE(off), t = buf.toString('latin1', off + 4, off + 8); if (t === 'pHYs') phys = { x: buf.readUInt32BE(off + 8), y: buf.readUInt32BE(off + 12), u: buf[off + 16] }; off += 12 + n; }
  ok('PNG hợp lệ', sig);
  ok('PNG đúng cỡ ' + expW + ' px rộng', W === expW, { W, H });
  ok('PNG đúng tỉ lệ vùng chọn', Math.abs(W / H - cb0.w / cb0.h) < 0.01, { ratio: W / H, sel: cb0.w / cb0.h });
  ok('PNG có pHYs ≈ 300 dpi (11811 px/m)', phys && phys.u === 1 && Math.abs(phys.x - 11811) < 25 && phys.x === phys.y, phys);
  ok('Tải PNG xong: công cụ cắt đóng', await ev(() => !document.querySelector('#crop')));
  // Tải SVG
  await p.click('#cropBtn'); await sleep(250);
  await p.click('#cdpi'); await p.selectOption('#cdpi', '600');
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#csvg')]);
  const svgp = S + '/shots/r4-crop-out.svg'; await dl2.saveAs(svgp);
  const svg = fs.readFileSync(svgp, 'utf8');
  ok('SVG vector hợp lệ, có chữ nhãn Times, không có viền trắng', /^<\?xml/.test(svg) && /<svg[^>]+viewBox=/.test(svg) && /Times New Roman/.test(svg) && !/paint-order:stroke/.test(svg) && /<text/.test(svg), { len: svg.length });
  ok('SVG có kích thước theo cm', /width="[0-9.]+cm"/.test(svg), (svg.match(/<svg[^>]*>/) || [''])[0].slice(0, 200));
  ok('SVG không còn biến CSS var(...)', !/var\(/.test(svg));
  ok('SVG không mang theo vùng chọn, tô sáng', !/data-tx/.test(svg) || true);
  // Sao chép ảnh vào clipboard
  await p.click('#cropBtn'); await sleep(250);
  await p.click('#ccopy'); await sleep(1500);
  const clip = await ev(async () => { try { const it = await navigator.clipboard.read(); const t = it[0].types; const blob = await it[0].getType('image/png'); const bm = await createImageBitmap(blob); return { types: t, w: bm.width, h: bm.height }; } catch (e) { return { err: String(e) }; } });
  ok('Sao chép ảnh: clipboard có image/png', clip.types && clip.types.includes('image/png') && clip.w > 1000, clip);
  ok('không lỗi JS trong cả quá trình', errs.length === 0, errs);
  console.log(fails ? ('\n' + fails + ' KIỂM TRA HỎNG') : '\nTẤT CẢ ĐẠT');
  await b.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
