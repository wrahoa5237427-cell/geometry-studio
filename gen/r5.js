// Kiểm tra phần gọt cuối đợt 4–5: Full căn giữa, Vừa khung, Esc, bảng Cắt hình, danh sách Chữ, giao diện tối, hình không gian, bảng.
// Dùng: node gen/r5.js <scratchpad>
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
  const ev = (f, a) => p.evaluate(f, a);
  const rect = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
  const M = (x, y) => ev(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s]; }, [x, y]);
  const cvr = await rect('#cv');

  // ---- 1. Menu chuột phải: đặc, không trong suốt sau khi hiện ----
  const [ax, ay] = await M(-3, -1.5);
  await p.mouse.click(ax, ay, { button: 'right' }); await sleep(500);
  const cm = await ev(() => { const m = document.querySelector('#cm'), c = getComputedStyle(m), bg = c.backgroundColor.match(/[\d.]+/g).map(Number); return { op: c.opacity, a: bg.length > 3 ? bg[3] : 1, bf: c.backdropFilter, disp: c.display }; });
  ok('menu chuột phải: đặc (opacity 1, nền không trong suốt, không làm mờ nền)', cm.op === '1' && cm.a === 1 && (cm.bf === 'none' || !cm.bf), cm);
  await p.screenshot({ path: S + '/shots/r5-ctx.png' });
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(100);

  // ---- 2. Chữ: dòng danh sách và dòng trạng thái ----
  const tid = await ev(() => { const o = mk('Txt', [-4.2, 3.2, 'Tam giác ABC']); setTool('sel'); msSet([o.id]); commit(); return o.id; });
  await sleep(200);
  const row = await ev(id => { const r = document.querySelector('#list [data-i="' + id + '"]'); return r ? { txt: r.textContent.trim(), av: (r.querySelector('.av') || {}).textContent, h: r.getBoundingClientRect().height } : null; }, tid);
  ok('Danh sách: dòng Chữ không còn dấu "=" thừa', row && row.av === '' && !/=\s*$/.test(row.txt), row);
  const hintTxt = await ev(() => document.querySelector('#hint').textContent);
  ok('Dòng trạng thái của Chữ hiện nội dung', /Tam giác ABC/.test(hintTxt), hintTxt);
  await ev(() => { msSet([]); sel = null; refresh(); });

  // ---- 3. Full: căn giữa, Vừa khung, Esc ----
  const o0 = await M(0, 0);
  const c0 = [cvr.x + cvr.w / 2, cvr.y + cvr.h / 2];
  ok('trước Full: gốc tọa độ ở giữa trang vẽ', Math.abs(o0[0] - c0[0]) < 2 && Math.abs(o0[1] - c0[1]) < 2, { o0, c0 });
  await p.click('#fullBtn'); await sleep(500);
  const o1 = await M(0, 0);
  ok('vào Full: hình vẫn ở giữa trang vẽ (không dồn vào góc)', Math.abs(o1[0] - 800) < 3 && Math.abs(o1[1] - 450) < 3, o1);
  await p.screenshot({ path: S + '/shots/r5-full.png' });
  const dock = await ev(() => { const s = document.querySelector('#toolbar .grow'); return s ? getComputedStyle(s).display : 'none'; });
  ok('Full: vạch ngăn thừa ở thanh công cụ đã ẩn', dock === 'none', dock);
  ok('Full: có nút Vừa khung', await ev(() => { const b = document.querySelector('#fsFit'); return !!b && !b.hidden && getComputedStyle(b).display !== 'none'; }));
  await p.click('#fsFit'); await sleep(300);
  const ext = await ev(() => { const r = cv.getBoundingClientRect(); const pts = objs.filter(o => o.t === 'P' && o.v).map(o => [r.left + G.view.ox + o.v[0] * G.view.s, r.top + G.view.oy - o.v[1] * G.view.s]); const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), s: G.view.s }; });
  ok('Vừa khung: các điểm nằm trọn trong màn hình, dưới thanh công cụ nổi', ext.x0 >= 16 && ext.x1 <= 1584 && ext.y0 >= 70 && ext.y1 <= 840, ext);
  ok('Vừa khung: hình lấp đầy phần lớn màn hình', (ext.x1 - ext.x0) > 700 || (ext.y1 - ext.y0) > 450, ext);
  await p.screenshot({ path: S + '/shots/r5-fit.png' });
  await p.mouse.click(1000, 700); await sleep(100);
  await p.keyboard.press('Escape'); await sleep(400);
  ok('Esc thoát Full (khi không còn gì đang chọn)', await ev(() => !document.documentElement.classList.contains('full')));
  // vào rồi ra ngay: giữ nguyên vị trí cũ
  await ev(() => { G.view.ox = 461; G.view.oy = 395; G.view.s = 100; render(); });
  await p.click('#fullBtn'); await sleep(400); await p.click('#fsExit'); await sleep(500);
  const o2 = await M(0, 0);
  ok('vào rồi ra Full: hình trở về đúng chỗ cũ', Math.abs(o2[0] - o0[0]) < 3 && Math.abs(o2[1] - o0[1]) < 3, { o2, o0 });
  // Esc khi đang chọn: bỏ chọn trước, thoát sau
  await p.click('#fullBtn'); await sleep(400);
  await ev(() => { msSet([1]); refresh(); });
  await p.keyboard.press('Escape'); await sleep(150);
  ok('Esc lần 1 (đang chọn): chỉ bỏ chọn, vẫn ở Full', await ev(() => document.documentElement.classList.contains('full') && msN() === 0));
  await p.keyboard.press('Escape'); await sleep(300);
  ok('Esc lần 2: thoát Full', await ev(() => !document.documentElement.classList.contains('full')));

  // ---- 4. Bảng Cắt hình: nằm trọn trong cửa sổ ở nhiều cỡ ----
  for (const [w, h] of [[1600, 900], [1366, 768], [1280, 720], [1024, 640], [820, 1100], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h }); await sleep(450);
    await ev(() => { document.querySelector('#cropBtn').click(); });
    await sleep(350);
    const t = await rect('#croptool'), bx = await rect('#cropbox');
    const inside = t && t.x >= 0 && t.y >= 0 && t.r <= w + 0.5 && t.b <= h + 0.5;
    ok(`Cắt hình ${w}×${h}: bảng tùy chọn nằm trọn trong cửa sổ`, !!inside, { t, w, h });
    const row = await ev(() => { const ys = [...document.querySelectorAll('#croptool .ct-act button')].map(b => Math.round(b.getBoundingClientRect().top)); return { ys, n: ys.length }; });
    if (w >= 560) ok(`Cắt hình ${w}×${h}: 4 nút hành động nằm cùng một hàng`, row.n === 4 && new Set(row.ys).size === 1, row);
    const ov = await ev(() => document.documentElement.scrollWidth <= innerWidth + 1);
    ok(`${w}×${h}: không có thanh cuộn ngang`, ov);
    if (w === 1600 || w === 390) await p.screenshot({ path: S + '/shots/r5-crop-' + w + '.png' });
    await p.keyboard.press('Escape'); await sleep(120);
  }
  await p.setViewportSize({ width: 1600, height: 900 }); await sleep(500);

  // ---- 5. Giao diện tối ----
  await ev(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(300);
  await p.screenshot({ path: S + '/shots/r5-dark-main.png' });
  const [ax2, ay2] = await M(-3, -1.5);
  await p.mouse.click(ax2, ay2, { button: 'right' }); await sleep(450);
  ok('giao diện tối: menu chuột phải mở', await ev(() => document.querySelector('#cm').style.display === 'block'));
  await p.screenshot({ path: S + '/shots/r5-dark-ctx.png' });
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(100);
  await ev(() => { document.querySelector('#cropBtn').click(); }); await sleep(400);
  await p.screenshot({ path: S + '/shots/r5-dark-crop.png' });
  await p.keyboard.press('Escape'); await sleep(100);
  await p.click('#fullBtn'); await sleep(500);
  await p.screenshot({ path: S + '/shots/r5-dark-full.png' });
  await p.click('#fsExit'); await sleep(400);
  await p.click('button.primary[id], #tzbtn, [data-act=tikz]').catch(() => { });
  await sleep(200);
  const opened = await ev(() => !!document.querySelector('dialog[open]'));
  if (!opened) await ev(() => { const b = [...document.querySelectorAll('button')].find(x => /Xuất TikZ/.test(x.textContent)); if (b) b.click(); });
  await sleep(1200);
  await p.screenshot({ path: S + '/shots/r5-dark-tz.png' });
  await p.keyboard.press('Escape'); await sleep(300);
  await ev(() => { document.documentElement.dataset.theme = 'light'; }); await sleep(200);

  // ---- 6. Hình không gian và Bảng ----
  for (const mod of ['space', 'table']) {
    await p.click('button.mod[data-mod=' + mod + ']'); await sleep(900);
    const hdr = await ev(() => ({ crop: !!document.querySelector('#cropBtn'), full: !!document.querySelector('#fullBtn'), cur: GS_CUR, ovf: document.documentElement.scrollWidth <= innerWidth + 1 }));
    ok(mod + ': đang ở đúng mô-đun, header có nút Cắt hình và Toàn màn hình, không tràn ngang', hdr.cur === mod && hdr.crop && hdr.full && hdr.ovf, hdr);
    await p.screenshot({ path: S + '/shots/r5-' + mod + '.png' });
    // Full
    await p.click('#fullBtn'); await sleep(600);
    const fl = await ev(() => ({ full: document.documentElement.classList.contains('full'), fit: (() => { const b = document.querySelector('#fsFit'); return b ? getComputedStyle(b).display : 'none'; })(), top: getComputedStyle(document.querySelector('#top')).display }));
    ok(mod + ' Full: vào được, ẩn header, ẩn nút Vừa khung (chỉ dùng cho mặt phẳng)', fl.full && fl.top === 'none' && fl.fit === 'none', fl);
    await p.screenshot({ path: S + '/shots/r5-' + mod + '-full.png' });
    if (mod === 'table') { const tw = await ev(() => { const sv = document.querySelector('#dpaper svg'), r = sv.getBoundingClientRect(), pr = document.querySelector('#dpaper').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), pb: Math.round(pr.bottom) }; });
      ok('Bảng ở Full: phóng to cho vừa khung, không tràn màn hình', tw.w > 1000 && tw.pb < 900, tw); }
    if (mod === 'space') { const fs = await ev(() => parseFloat(getComputedStyle(document.querySelector('#scv text')).fontSize)); ok('Hình không gian: nhãn điểm ≥ 18px', fs >= 18, fs); }
    // Cắt hình từ Full
    await p.click('#fsCrop'); await sleep(500);
    const cr = await rect('#cropbox');
    ok(mod + ': Cắt hình mở được, khung có kích thước', !!cr && cr.w > 40 && cr.h > 40, cr);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#cpng')]);
    const png = S + '/shots/r5-' + mod + '.png.out'; await dl.saveAs(png);
    const buf = fs.readFileSync(png);
    ok(mod + ': Tải PNG ra tệp PNG hợp lệ', buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a' && buf.readUInt32BE(16) > 200, { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
    await sleep(300);
    await p.click('#fsExit'); await sleep(400);
    // SVG vector
    await p.click('#cropBtn'); await sleep(400);
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#csvg')]);
    const sp = S + '/shots/r5-' + mod + '.svg.out'; await dl2.saveAs(sp);
    const svg = fs.readFileSync(sp, 'utf8');
    ok(mod + ': SVG hợp lệ, không còn var(--), không viền trắng quanh chữ', /^<\?xml/.test(svg) && /<svg[^>]+viewBox=/.test(svg) && !/var\(--/.test(svg) && !/paint-order:\s*stroke/.test(svg), { len: svg.length });
    if (mod === 'space') {
      const lab = await ev(() => { const t = document.querySelector('#scv text'); if (!t) return null; const c = getComputedStyle(t); return { stroke: c.stroke, ff: c.fontFamily, st: c.fontStyle, strokeW: c.strokeWidth }; });
      ok('Hình không gian: nhãn không có viền trắng (stroke none)', lab && (lab.stroke === 'none' || lab.strokeW === '0px'), lab);
    }
  }
  await p.click('button.mod[data-mod=plane]'); await sleep(600);
  ok('không lỗi JS trong cả quá trình', errs.length === 0, errs);
  console.log(fails ? '\nCÓ ' + fails + ' LỖI' : '\nTẤT CẢ ĐẠT');
  await b.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
