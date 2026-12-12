// #42: vạch kéo hai khung bên — mặc định giữ nguyên, kéo trong [240,460], lưu/khôi phục, bàn phím, nhấp đúp, ẩn đúng chỗ
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = [], out = {}; let fails = 0;
  const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + JSON.stringify(extra))); };
  const mk = async (w, h, storage) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    if (storage) await ctx.addInitScript(s => { try { localStorage.setItem('gs_split', s) } catch (e) { } }, storage);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
    await p.goto('file://' + DIST + '/index.html'); await sleep(700);
    return { ctx, p };
  };
  const W = (p, sel) => p.evaluate(s => Math.round(document.querySelector(s).getBoundingClientRect().width), sel);
  const hbox = (p, side) => p.evaluate(s => { const h = document.querySelector('#plane main .gsplit[data-side=' + s + ']'); const r = h.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, side);
  // 1) mặc định ở 1440 và 1600
  let { ctx, p } = await mk(1440, 900, null);
  out.def1440 = { l: await W(p, '#left'), r: await W(p, '#right') };
  ok('mặc định 1440: khung trái 296, phải 316', out.def1440.l === 296 && out.def1440.r === 316, out.def1440);
  const hs = await p.evaluate(() => [...document.querySelectorAll('.gsplit')].map(h => ({ pane: h.closest('main').id || 'plane', side: h.dataset.side, role: h.getAttribute('role'), tab: h.tabIndex })));
  ok('có 6 vạch kéo (3 khung x 2 bên), có role separator', hs.length === 6 && hs.every(h => h.role === 'separator' && h.tab === 0), hs);
  // 2) kéo vạch trái sang phải 80px
  let c0 = await p.evaluate(() => ({ cvW: document.getElementById('cv').getBoundingClientRect().width }));
  let hb = await hbox(p, 'l');
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 40, hb.y, { steps: 4 }); await p.mouse.move(hb.x + 80, hb.y, { steps: 4 });
  const mid = await p.evaluate(() => ({ cls: document.querySelector('#plane main .gsplit[data-side=l]').className, html: document.documentElement.className }));
  await p.mouse.up(); await sleep(250);
  out.drag80 = { l: await W(p, '#left'), r: await W(p, '#right') };
  ok('kéo trái +80: khung trái ≈ 376', Math.abs(out.drag80.l - 376) <= 2, out.drag80);
  ok('khung phải không đổi khi kéo vạch trái', out.drag80.r === 316, out.drag80);
  ok('trong lúc kéo có lớp drag và splitting', /drag/.test(mid.cls) && /splitting/.test(mid.html), mid);
  ok('sau khi thả: bỏ lớp splitting', !(await p.evaluate(() => document.documentElement.classList.contains('splitting'))));
  const saved = await p.evaluate(() => localStorage.getItem('gs_split'));
  ok('lưu lựa chọn vào gs_split', saved && JSON.parse(saved).l > 370 && JSON.parse(saved).r == null, saved);
  // 3) kẹp tối đa: kéo rất xa -> 460; kẹp tối thiểu: kéo về -> 240
  hb = await hbox(p, 'l');
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x + 600, hb.y, { steps: 8 }); await p.mouse.up(); await sleep(200);
  out.maxClamp = await W(p, '#left');
  ok('kéo quá rộng: khung trái dừng ở 460', out.maxClamp === 460, out.maxClamp);
  hb = await hbox(p, 'l');
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x - 900, hb.y, { steps: 10 }); await p.mouse.up(); await sleep(200);
  out.minClamp = await W(p, '#left');
  ok('kéo quá hẹp: khung trái dừng ở 240', out.minClamp === 240, out.minClamp);
  const stageMin = await W(p, '#stage');
  ok('trang vẽ không hẹp dưới 480 ở 1440', stageMin >= 480, stageMin);
  // 4) kéo vạch phải sang trái 60px -> khung phải rộng thêm 60
  hb = await hbox(p, 'r');
  await p.mouse.move(hb.x, hb.y); await p.mouse.down(); await p.mouse.move(hb.x - 60, hb.y, { steps: 6 }); await p.mouse.up(); await sleep(200);
  out.rightDrag = { r: await W(p, '#right') };
  ok('kéo vạch phải sang trái 60: khung phải ≈ 376', Math.abs(out.rightDrag.r - 376) <= 2, out.rightDrag);
  // 5) khôi phục sau khi tải lại
  const lastSaved = await p.evaluate(() => localStorage.getItem('gs_split'));
  await p.reload(); await sleep(700);
  out.reload = { l: await W(p, '#left'), r: await W(p, '#right') };
  ok('tải lại: giữ bề rộng đã chọn (trái 240, phải 376)', out.reload.l === 240 && Math.abs(out.reload.r - 376) <= 2, out.reload);
  // 6) nhấp đúp -> về mặc định bên đó
  hb = await hbox(p, 'r');
  await p.mouse.dblclick(hb.x, hb.y); await sleep(250);
  out.dblReset = { l: await W(p, '#left'), r: await W(p, '#right') };
  ok('nhấp đúp vạch phải: khung phải về 316, trái giữ 240', out.dblReset.r === 316 && out.dblReset.l === 240, out.dblReset);
  // 7) bàn phím
  await p.evaluate(() => document.querySelector('#plane main .gsplit[data-side=l]').focus());
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await sleep(120);
  out.kbRight3 = await W(p, '#left');
  ok('bàn phím: mũi tên phải x3 -> 240+48 = 288', out.kbRight3 === 288, out.kbRight3);
  await p.keyboard.press('Shift+ArrowRight'); await sleep(100);
  out.kbShift = await W(p, '#left');
  ok('bàn phím: Shift+mũi tên phải -> +48 = 336', out.kbShift === 336, out.kbShift);
  await p.keyboard.press('End'); await sleep(100);
  out.kbEnd = await W(p, '#left');
  ok('bàn phím End -> tối đa 460', out.kbEnd === 460, out.kbEnd);
  await p.keyboard.press('Home'); await sleep(100);
  out.kbHome = await W(p, '#left');
  ok('bàn phím Home -> tối thiểu 240', out.kbHome === 240, out.kbHome);
  await p.keyboard.press('Enter'); await sleep(100);
  out.kbEnter = await W(p, '#left');
  ok('bàn phím Enter -> về mặc định 296', out.kbEnter === 296, out.kbEnter);
  const ariaNow = await p.evaluate(() => document.querySelector('#plane main .gsplit[data-side=l]').getAttribute('aria-valuenow'));
  ok('aria-valuenow khớp bề rộng', +ariaNow === 296, ariaNow);
  // 8) ẩn vạch khi bỏ khung trái (noalg) và toàn màn hình; ẩn hoàn toàn ở tablet
  await p.click('#algt'); await sleep(200);
  out.noalgHandleDisplay = await p.evaluate(() => getComputedStyle(document.querySelector('#plane main .gsplit[data-side=l]')).display);
  ok('bỏ khung trái: vạch trái ẩn', out.noalgHandleDisplay === 'none', out.noalgHandleDisplay);
  await p.click('#algt'); await sleep(200);
  await ctx.close();
  // 9) chế độ hẹp (tablet): không có vạch
  const m2 = await mk(800, 900, null);
  out.narrowDisplay = await m2.p.evaluate(() => getComputedStyle(document.querySelector('#plane main .gsplit[data-side=l]')).display);
  ok('800px: vạch kéo ẩn', out.narrowDisplay === 'none', out.narrowDisplay);
  await m2.ctx.close();
  // 10) kẹp theo màn hình: lưu 460 nhưng màn 1100 -> tối đa (1100-480)/2 = 310
  const m3 = await mk(1100, 900, JSON.stringify({ l: 460, r: null }));
  out.clamp1100 = await W(m3.p, '#left');
  ok('màn 1100 với lựa chọn 460 cũ: CSS kẹp còn ≈302', Math.abs(out.clamp1100 - 302) <= 2, out.clamp1100);
  const stage1100 = await W(m3.p, '#stage');
  ok('màn 1100: trang vẽ ≥ 480', stage1100 >= 480, stage1100);
  await m3.ctx.close();
  // 11) mô-đun Không gian và Bảng có vạch và cùng lựa chọn
  const m4 = await mk(1440, 900, JSON.stringify({ l: 360, r: null }));
  await m4.p.click('button.mod[data-mod=space]'); await sleep(500);
  out.spaceLeft = await W(m4.p, '#sleft');
  ok('module Không gian: khung trái theo lựa chọn 360', out.spaceLeft === 360, out.spaceLeft);
  await m4.p.click('button.mod[data-mod=table]'); await sleep(500);
  out.tableLeft = await W(m4.p, '#dleft');
  ok('module Bảng: khung trái theo lựa chọn 360', out.tableLeft === 360, out.tableLeft);
  const tableH = await m4.p.evaluate(() => document.querySelectorAll('#dmain .gsplit').length);
  ok('module Bảng có 2 vạch', tableH === 2, tableH);
  await m4.p.screenshot({ path: S + '/shots/m13-split-table.png' });
  await m4.ctx.close();
  // 12) ảnh chụp trạng thái kéo
  const m5 = await mk(1440, 900, JSON.stringify({ l: 400, r: 380 }));
  await m5.p.hover('#plane main .gsplit[data-side=l]'); await sleep(200);
  await m5.p.screenshot({ path: S + '/shots/m13-split.png' });
  await m5.ctx.close();
  console.log(JSON.stringify(out));
  ok('không có lỗi JS/console', errs.length === 0, errs);
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
