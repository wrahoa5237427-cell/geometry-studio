// Đợt 6: giao diện v6 (refine.css) + chọn vùng bằng chuột phải + tắt menu chuột phải của trình duyệt.
// Dùng: node gen/r6.js <scratchpad> [thư mục dist]
const { chromium } = require('playwright');
const S = process.argv[2];
const DIST = process.argv[3] || S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) { fails++; process.exitCode = 1; } };

// Quét vạch màu "thanh trái / thanh gạch chân": bóng inset một cạnh, viền một cạnh dày ≥ 2px, pseudo-element dạng vạch.
const AUDIT = () => {
  const bad = [];
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const nm = e => ((e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '')) || e.tagName;
  const split = sh => { const parts = []; let d = 0, cur = ''; for (const ch of sh) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur); return parts; };
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || e.closest('svg') || e.tagName === 'KBD') continue; // KBD = phím "/" (mũ phím trung tính, không phải vạch nhấn)
    const cs = getComputedStyle(e);
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      for (const pt of split(cs.boxShadow)) {
        if (!/inset/.test(pt)) continue;
        const nums = (pt.replace(/rgba?\([^)]*\)|oklch\([^)]*\)|color\([^)]*\)/g, '').match(/-?\d+(\.\d+)?px/g) || []).map(parseFloat);
        const [ox = 0, oy = 0, blur = 0, spread = 0] = nums;
        if (blur === 0 && spread === 0 && (ox || oy) && (!ox || !oy)) bad.push(nm(e) + ' inset-bar [' + pt.trim().slice(0, 70) + ']');
      }
    }
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    const bw = sides.map(s => parseFloat(cs['border' + s + 'Width']) || 0), bs = sides.map(s => cs['border' + s + 'Style']);
    for (let i = 0; i < 4; i++) {
      if (bw[i] >= 2 && bs[i] !== 'none' && [0, 1, 2, 3].filter(j => j !== i).every(j => bs[j] === 'none' || bw[j] < bw[i])) bad.push(nm(e) + ' border-' + sides[i].toLowerCase() + ' ' + bw[i] + 'px');
    }
    for (const ps of ['::before', '::after']) {
      const pc = getComputedStyle(e, ps);
      if (pc.content === 'none' || pc.content === 'normal' || pc.position !== 'absolute') continue;
      const h = parseFloat(pc.height), w = parseFloat(pc.width), bg = pc.backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && !/matrix\(0,/.test(pc.transform) && ((h >= 2 && h <= 4 && w > 12) || (w >= 2 && w <= 4 && h > 12))) bad.push(nm(e) + ps + ' bar ' + w + 'x' + h);
    }
  }
  return bad;
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  const ev = (f, a) => p.evaluate(f, a);
  const M = (x, y) => ev(([x, y]) => { R = null; const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s]; }, [x, y]);
  const rect = sel => ev(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
  const st = () => ev(() => ({ n: msN(), sel, cm: document.querySelector('#cm').style.display, cnt: objs.length, view: { ox: G.view.ox, oy: G.view.oy }, rb: !!rb }));
  const cvr = await rect('#cv');
  // ghi lại mọi sự kiện contextmenu ở pha nổi bọt (sau khi mã của trang đã chạy) để biết nó có bị chặn mặc định không
  await ev(() => { window.__cm = []; addEventListener('contextmenu', e => window.__cm.push({ t: e.target.id || e.target.className || e.target.tagName, p: e.defaultPrevented }), false); });
  const lastCm = () => ev(() => window.__cm[window.__cm.length - 1] || null);
  const clr = () => ev(() => { window.__cm.length = 0; });
  const [ax, ay] = await M(-3, -1.5), [bx, by] = await M(3, -1.5);
  const pa0 = await ev(() => byId(1).a.slice());

  // ---- 1. Menu chuột phải của trình duyệt bị tắt ----
  await clr(); await p.mouse.click(ax, ay, { button: 'right' }); await sleep(250);
  let c = await lastCm();
  ok('chuột phải vào điểm: sự kiện contextmenu bị chặn mặc định', c && c.p === true, c);
  ok('chuột phải vào điểm: menu của web mở', (await st()).cm === 'block');
  // Windows gửi contextmenu SAU khi nhả chuột, lúc menu web đã mở đúng dưới con trỏ -> mô phỏng đúng thứ tự đó
  const win = await ev(([x, y]) => { const t = document.elementFromPoint(x, y); const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }); t.dispatchEvent(e); return { inCm: !!t.closest('#cm'), tag: t.id || t.className || t.tagName, prevented: e.defaultPrevented }; }, [ax, ay]);
  ok('thứ tự Windows: contextmenu rơi vào chính menu web và vẫn bị chặn', win.inCm && win.prevented, win);
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(100);

  const targets = [['trang vẽ (nền)', '#cv', { x: 120, y: 700 }], ['thanh công cụ', '#tools .tg', null], ['thanh lệnh (vùng ngoài ô nhập)', '#ribbon', null], ['danh sách đối tượng', '#list .ar', null], ['tiêu đề bảng phải', '#right h4', null], ['thanh trạng thái', '#hint', null], ['logo', '#top .brand', null], ['nút Xuất TikZ', '#exportBtn', null], ['ô tab Hình không gian', 'button.mod[data-mod=space]', null]];
  for (const [name, sel, pos] of targets) {
    await clr();
    if (pos) await p.mouse.click(cvr.x + pos.x, cvr.y + pos.y, { button: 'right' }); else await p.click(sel, { button: 'right', force: true });
    await sleep(120);
    c = await lastCm();
    ok('chuột phải vào ' + name + ': menu trình duyệt bị chặn', c && c.p === true, c);
    await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(60);
  }
  // ô nhập chữ: được chừa lại để dán bằng chuột phải
  await clr(); await p.click('#ain', { button: 'right' }); await sleep(100);
  c = await lastCm(); ok('chuột phải vào ô nhập lệnh: để nguyên menu của trình duyệt (dán được)', c && c.p === false, c);
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(60);
  // thanh cuộn / ô chọn / thanh trượt: vẫn chặn
  await p.click('#left .ar', { button: 'left' }); await sleep(150);
  const rngSel = await ev(() => !!document.querySelector('#props input[type=range]'));
  if (rngSel) { await clr(); await p.click('#props input[type=range]', { button: 'right', force: true }); await sleep(80); c = await lastCm(); ok('chuột phải vào thanh trượt: bị chặn', c && c.p === true, c); }
  await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(60);

  // ---- 2. Chuột phải: nhấp = menu, kéo = chọn vùng; trái: kéo nền = dịch hình ----
  await p.mouse.click(cvr.x + 700, cvr.y + 720, { button: 'right' }); await sleep(100);
  let s = await st();
  ok('chuột phải vào nền (không kéo): không có menu', s.cm !== 'block', s.cm);
  // kéo chuột phải BẮT ĐẦU từ chính điểm A: vẫn là chọn vùng, điểm A không bị di chuyển
  await p.mouse.move(ax, ay); await p.mouse.down({ button: 'right' }); await p.mouse.move(ax + 120, ay + 90, { steps: 6 });
  ok('kéo chuột phải từ điểm A: hiện vùng chọn', (await st()).rb);
  await p.mouse.move(bx + 60, by + 80, { steps: 6 }); await p.mouse.up({ button: 'right' }); await sleep(100);
  s = await st();
  const pa1 = await ev(() => byId(1).a.slice());
  ok('kéo chuột phải từ điểm A: điểm A không bị kéo đi', pa1[0] === pa0[0] && pa1[1] === pa0[1], { pa0, pa1 });
  ok('kéo chuột phải từ điểm A: không mở menu', s.cm !== 'block' && !s.rb, s);
  ok('kéo chuột phải: vùng chứa AB được chọn, không xóa gì', s.n >= 2, s);
  await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(60);
  // Esc khi đang kéo: hủy vùng, không chọn gì
  await p.mouse.move(cvr.x + 60, cvr.y + 170); await p.mouse.down({ button: 'right' }); await p.mouse.move(cvr.x + 700, cvr.y + 700, { steps: 6 });
  await p.keyboard.press('Escape'); await p.mouse.up({ button: 'right' }); await sleep(100);
  s = await st();
  ok('Esc khi đang kéo vùng: hủy, không chọn gì', s.n === 0 && !s.rb && s.cm !== 'block', s);
  // Ctrl + kéo chuột phải: chọn thêm vào nhóm đang chọn
  await p.mouse.click(ax, ay); await sleep(80);
  await p.keyboard.down('Control'); await p.mouse.move(bx - 25, by - 25); await p.mouse.down({ button: 'right' }); await p.mouse.move(bx + 25, by + 25, { steps: 5 }); await p.mouse.up({ button: 'right' }); await p.keyboard.up('Control'); await sleep(100);
  s = await st();
  const names = await ev(() => msObjs().map(o => o.n || o.id));
  ok('Ctrl + kéo chuột phải quanh B: chọn thêm B, vẫn giữ A', s.n >= 2 && names.includes('A') && names.includes('B'), { n: s.n, names });
  await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(60);
  // kéo trái bắt đầu trên một đoạn (không phải điểm): dịch hình, không chọn vùng, không xóa
  const [sx, sy] = await M(0, -1.5);
  const v0 = (await st()).view, cnt0 = (await st()).cnt;
  await p.mouse.move(sx, sy); await p.mouse.down(); await p.mouse.move(sx + 70, sy + 40, { steps: 6 });
  ok('kéo trái từ một đoạn: không hiện vùng chọn', !(await st()).rb);
  await p.mouse.up(); await sleep(100);
  s = await st();
  ok('kéo trái từ một đoạn: hình dịch theo, không xóa', Math.abs(s.view.ox - v0.ox - 70) < 3 && Math.abs(s.view.oy - v0.oy - 40) < 3 && s.cnt === cnt0, { v0, v1: s.view });
  await ev(([ox, oy]) => { G.view.ox = ox; G.view.oy = oy; render(); }, [v0.ox, v0.oy]);
  // kéo trái trên điểm A vẫn kéo được điểm
  await p.mouse.move(ax, ay); await p.mouse.down(); await p.mouse.move(ax + 30, ay - 30, { steps: 5 }); await p.mouse.up(); await sleep(100);
  const pa2 = await ev(() => byId(1).a.slice());
  ok('kéo trái trên điểm A: điểm A di chuyển', Math.abs(pa2[0] - pa0[0]) > 0.1, { pa0, pa2 });
  await p.keyboard.press('Control+z'); await sleep(150);

  // ---- 3. Chữ trợ giúp / dòng trạng thái đúng với thao tác mới ----
  const hint = await ev(() => { setTool('sel'); return document.querySelector('#hint').textContent; });
  ok('dòng trạng thái của công cụ Chọn nêu chuột phải kéo = chọn vùng', /chuột phải/.test(hint) && /dịch hình/.test(hint), hint);
  await p.click('#right .i-btn[data-help="sec.props"]'); await sleep(250);
  const help = await ev(() => document.querySelector('.i-pop') ? document.querySelector('.i-pop').textContent : '');
  ok('trợ giúp "Đối tượng": giữ chuột phải kéo = chọn vùng; kéo nền bằng chuột trái = dịch hình', /Giữ chuột phải rồi kéo/.test(help) && /kéo nền bằng chuột trái/.test(help), help.slice(0, 120));
  await p.keyboard.press('Escape'); await sleep(100);

  // ---- 4. Giao diện v6: refine.css nạp sau app.css, không vạch màu ----
  const css = await ev(() => [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.getAttribute('href')));
  const iApp = css.findIndex(h => /assets\/app\.[0-9a-f]+\.css$/.test(h)), iRef = css.findIndex(h => /assets\/refine\.css$/.test(h));
  ok('refine.css được nạp ngay sau app.*.css', iApp >= 0 && iRef === iApp + 1, css);
  const hdr = require('fs').readFileSync(DIST + '/_headers', 'utf8');
  ok('_headers: refine.css no-cache', /\/assets\/refine\.css\s*\n\s*Cache-Control:\s*no-cache/.test(hdr));
  ok('refine.css giống hệt bản của bạn (v13)', (() => { const fs = require('fs'), mine = fs.readFileSync(DIST + '/assets/refine.css'), p = S + '/u12/geometry-studio-dist/assets/refine.css';
    /* không có bản gốc của bạn trong gói nguồn: so với dấu vân SHA-1 của refine.css (quy tắc: không sửa tệp này) */
    return fs.existsSync(p) ? Buffer.compare(mine, fs.readFileSync(p)) === 0 : require('crypto').createHash('sha1').update(mine).digest('hex') === '662154a3761516c3faac556ae0c3d389289a8c1c'; })());
  const rbar = await ev(() => { const e = document.querySelector('.recbar'); return e ? 1 : 0; });
  let bars = await ev(AUDIT); ok('quét vạch màu: trang vẽ mặc định (sáng)', bars.length === 0, bars);
  await p.mouse.click(ax, ay); await sleep(200);
  bars = await ev(AUDIT); ok('quét vạch màu: có đối tượng đang chọn', bars.length === 0, bars);
  const rp = await ev(() => { const R = document.querySelector('#right'), rr = R.getBoundingClientRect(), b = document.querySelector('#right [data-lm="0"]'); const br = b.getBoundingClientRect(); return { scrollW: R.scrollWidth, clientW: R.clientWidth, btnR: br.right, panelR: rr.right, btnW: br.width }; });
  ok('bảng phải: hàng "Vị trí nhãn" không tràn mép (nút Tự động nằm trong bảng)', rp.btnR <= rp.panelR - 4 && rp.scrollW <= rp.clientW + 1 && rp.btnW > 40, rp);
  await p.mouse.click(ax, ay, { button: 'right' }); await sleep(250);
  bars = await ev(AUDIT); ok('quét vạch màu: menu chuột phải mở', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(80);
  await p.click('#tools .tg:nth-child(2) > button, #tools .tg:nth-child(2)', { force: true }).catch(() => {}); await sleep(250);
  bars = await ev(AUDIT); ok('quét vạch màu: nhóm công cụ đang dùng/mở', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await ev(() => setTool('sel')); await sleep(100);
  await p.click('#right .i-btn[data-help="sec.props"]'); await sleep(250);
  bars = await ev(AUDIT); ok('quét vạch màu: cửa sổ trợ giúp "i"', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await sleep(80);
  await p.click('#fullBtn'); await sleep(600);
  bars = await ev(AUDIT); ok('quét vạch màu: chế độ Full', bars.length === 0, bars);
  await p.click('#fsCrop'); await sleep(700);
  bars = await ev(AUDIT); ok('quét vạch màu: bảng Cắt hình', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await sleep(200); await p.keyboard.press('Escape'); await sleep(500);
  await p.click('#exportBtn'); await sleep(900);
  bars = await ev(AUDIT); ok('quét vạch màu: hộp Xuất TikZ', bars.length === 0, bars);
  const rb2 = await ev(() => { const e = document.querySelector('.recbar'); if (!e) return null; const cs = getComputedStyle(e); return { l: cs.borderLeftWidth, t: cs.borderTopWidth }; });
  ok('dải "khuyên dùng": viền đủ 4 cạnh như nhau, không vạch trái', rb2 && rb2.l === rb2.t, rb2);
  await p.click('#tzx'); await sleep(300);
  // giao diện tối
  await ev(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(300);
  bars = await ev(AUDIT); ok('quét vạch màu: giao diện tối (mặc định)', bars.length === 0, bars);
  await p.mouse.click(ax, ay); await sleep(150); await p.mouse.click(ax, ay, { button: 'right' }); await sleep(250);
  bars = await ev(AUDIT); ok('quét vạch màu: giao diện tối, menu chuột phải', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await p.mouse.click(cvr.x + 120, cvr.y + 700); await sleep(80);
  await p.click('#fullBtn'); await sleep(500); await p.click('#fsCrop'); await sleep(600);
  bars = await ev(AUDIT); ok('quét vạch màu: giao diện tối, Cắt hình', bars.length === 0, bars);
  await p.keyboard.press('Escape'); await sleep(150); await p.keyboard.press('Escape'); await sleep(300);
  await ev(() => { document.documentElement.dataset.theme = 'light'; });
  // các module khác
  for (const m of ['space', 'table']) { await p.click('button.mod[data-mod=' + m + ']'); await sleep(600); bars = await ev(AUDIT); ok('quét vạch màu: module ' + m, bars.length === 0, bars); }
  await p.click('button.mod[data-mod=plane]'); await sleep(300);

  // tab đang chọn: không có gạch chân màu
  const tab = await ev(() => { const e = document.querySelector('#modules .mod[aria-current=page]'); const pc = getComputedStyle(e, '::after'); return { content: pc.content, h: pc.height, bg: pc.backgroundColor, disp: pc.display, tr: pc.transform }; });
  ok('tab đang chọn: không gạch chân đỏ', tab.content === 'none' || tab.disp === 'none' || /matrix\(0,/.test(tab.tr) || tab.bg === 'rgba(0, 0, 0, 0)', tab);

  ok('không có lỗi JS/console', errs.length === 0, errs);
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
