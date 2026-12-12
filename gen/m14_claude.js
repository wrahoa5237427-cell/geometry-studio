// m14_claude: "Kết nối Claude" (v14.4, ghép từ web v9.6) chạy trong web chính.
//   tài sản trong bản build, nút trên đầu trang, hộp thoại (nhập địa chỉ, kiểm tra, sao chép, thử nối, tạo mã mới, bật/tắt, phím),
//   nối thật qua WebSocket GIẢ (không cần máy chủ): trạng thái, lời chào, ghi nhớ sau khi tải lại trang,
//   mỗi thao tác của Claude là MỘT bước hoàn tác (cả Ctrl+Z), 19 lệnh mới của bản chính chạy được qua Claude,
//   chữ của Soi fact gửi sang Claude không có ✓ ✗ ⚠, thanh "Claude đang làm" (bên dưới trái, không đè đầu trang),
//   quy tắc giao diện (chữ ≥14px, không viên thuốc, không viền một phía, không emoji) ở sáng/tối/điện thoại,
//   thanh nút trên cùng không tràn trang ở mọi bề rộng, chế độ nhúng (?embed=1) ẩn nút, không lỗi console.
// Máy chủ Worker thật được thử ở bộ e2e/ (test_e2e_*.py) và worker/test/; ở đây chỉ thử phía trang.
// Dùng: NODE_PATH=$(npm root -g) node gen/m14_claude.js /home/claude/gs
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUDIT_SRC = fs.readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
// chữ nhỏ hơn 14px, góc bo kiểu viên thuốc, emoji trong một hộp (selector sel)
const DLG_AUDIT = (sel) => {
  const bad = [], root = document.querySelector(sel); if (!root) return ['không thấy ' + sel];
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' };
  for (const e of [root, ...root.querySelectorAll('*')]) {
    if (!vis(e)) continue; const cs = getComputedStyle(e), tag = e.tagName + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(cs.fontSize) < 14 - 1e-6) bad.push('chữ ' + cs.fontSize + ' ' + tag);
    const rad = parseFloat(cs.borderTopLeftRadius), r = e.getBoundingClientRect();
    if (rad >= 9 && r.height < 80 && rad >= r.height / 2 - 1 && e.tagName !== 'I' && !(e.className && /spin/.test(String(e.className)))) bad.push('viên thuốc r=' + rad + ' ' + tag);
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(e.textContent || '') && !e.children.length) bad.push('emoji ' + tag);   /* cùng định nghĩa với m13_tkz */
  }
  return bad;
};
// WebSocket giả: "máy chủ" luôn nhận kết nối; __call gửi một lệnh gọi như Worker gửi và đợi kết quả trang trả về
const STUB = () => {
  window.__ws = [];
  window.WebSocket = class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; window.__ws.push(this); setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen({}); } }, 20); }
    send(d) { this.sent.push(String(d)); }
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose && this.onclose({}), 0); }
  };
  window.__call = (op, args) => new Promise((res, rej) => {
    const ws = window.__ws[window.__ws.length - 1]; if (!ws) return rej(new Error('chưa có socket'));
    const rid = 'c' + Math.random().toString(36).slice(2, 8), t0 = Date.now();
    const iv = setInterval(() => {
      for (const s of ws.sent) { if (s[0] !== '{') continue; let j; try { j = JSON.parse(s); } catch (e) { continue; } if (j.t === 'result' && j.id === rid) { clearInterval(iv); return res(j); } }
      if (Date.now() - t0 > 40000) { clearInterval(iv); rej(new Error('quá hạn chờ kết quả')); }
    }, 15);
    ws.onmessage({ data: JSON.stringify({ t: 'call', id: rid, op, args: args || {} }) });
  });
};
const GLYPH = /[✓✗⚠]/;   // ✓ ✗ ⚠
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 800))); };
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
  const SRV = 'https://geometry-claude.test.workers.dev';
  let testMode = 'ok';
  const newCtx = async (vp, dark) => {
    const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'vi-VN', colorScheme: dark ? 'dark' : 'light' });
    await ctx.addInitScript(STUB);
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    await ctx.route(/geometry-claude\.[a-z]+\.workers\.dev/, r => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
      const st = testMode === 'ok' ? { connected: true, module: 'plane', objects: 7 } : { connected: false };
      return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify(st) }] } }) });
    });
    return ctx;
  };
  const openPage = async (ctx, query) => {
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_FAILED|net::/.test(m.text())) errs.push('console ' + m.text()); });
    await p.goto('file://' + DIST + '/index.html' + (query || '')); await sleep(800);
    return p;
  };
  const newPage = async (vp, dark, query) => { const ctx = await newCtx(vp, dark); return [ctx, await openPage(ctx, query)]; };
  const waitFor = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (await fn()) return true; await sleep(40); } return false; };
  const status = p => p.evaluate(() => GSClaude.state.status);
  const call = (p, op, args) => p.evaluate(([op, args]) => __call(op, args), [op, args]);
  const connect = async (p, tok) => { await p.evaluate(([s, t]) => { GSClaude.state.server = s; GSClaude.state.token = t; GSClaude.enable(); }, [SRV, tok || 'abcdefghijklmnopqrstuvwx']); return waitFor(async () => (await status(p)) === 'on'); };
  const audit = async (p, sel) => { const a = await p.evaluate('(' + AUDIT_SRC + ')()'); const f = await p.evaluate(DLG_AUDIT, sel); return { a: a.slice(0, 3), f: f.slice(0, 5), n: a.length + f.length }; };

  // ---------------------------------------------------------------- A. tài sản trong bản build
  {
    const html = fs.readFileSync(DIST + '/index.html', 'utf8'), assets = fs.readdirSync(DIST + '/assets');
    for (const [re, label] of [[/^gs-claude\.[0-9a-f]{10}\.js$/, 'gs-claude.js'], [/^gs-claude\.[0-9a-f]{10}\.css$/, 'gs-claude.css']]) {
      const f = assets.filter(a => re.test(a));
      ok('A1 ' + label + ': đúng một tệp có mã băm trong assets', f.length === 1, f);
      ok('A1 ' + label + ': index.html nhắc đúng một lần', f.length === 1 && html.split('assets/' + f[0]).length === 2, f);
    }
    const hdr = fs.readFileSync(DIST + '/_headers', 'utf8');
    ok('A2 _headers: tệp gs-claude trong assets lưu lâu (immutable)', /\/assets\/gs-claude\.?\*\s*\n\s*Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/.test(hdr));
    const cfg = fs.readFileSync(DIST + '/config.js', 'utf8');
    ok('A3 config.js có claudeServer rỗng (người dùng tự dán địa chỉ Worker của mình)', /claudeServer\s*:\s*""/.test(cfg), cfg.slice(0, 300));
    const js = fs.readFileSync(DIST + '/assets/' + assets.find(a => /^gs-claude\..*\.js$/.test(a)), 'utf8');
    ok('A4 chữ trong mã Kết nối Claude không còn ký tự ✓ ✗ ⚠ ở chuỗi hiển thị', !/'[^'\n]*[✓✗⚠][^'\n]*'/.test(js.replace(/\/\/[^\n]*/g, '')), (js.match(/.{30}[✓✗⚠].{20}/g) || []).slice(0, 3));
    const fjs = fs.readFileSync(DIST + '/assets/' + assets.find(a => /^gs-facts\..*\.js$/.test(a)), 'utf8');
    ok('A5 chữ trong cầu nối Soi fact: ✓ ✗ ⚠ chỉ còn trong bộ lọc làm sạch', (fjs.match(/[✓✗⚠]/g) || []).length === 0, (fjs.match(/.{30}[✓✗⚠].{20}/g) || []).slice(0, 3));
  }

  // ---------------------------------------------------------------- B. nút và API khi nạp trang
  let [c1, p] = await newPage();
  {
    const g = await p.evaluate(() => ({ t: typeof GSClaude, keys: window.GSClaude ? Object.keys(GSClaude).sort().join(',') : '', ops: window.GSClaude ? Object.keys(GSClaude.ops).sort() : [], st: window.GSClaude && GSClaude.state.status, ver: window.GSClaude && GSClaude.version }));
    ok('B1 GSClaude có mặt: ops, state, enable, disconnect, openDlg, connectorUrl, version', g.t === 'object' && ['ops', 'state', 'enable', 'disconnect', 'openDlg', 'connectorUrl', 'version'].every(k => g.keys.split(',').includes(k)), g);
    const want = ['status', 'scene', 'run', 'edit', 'view', 'tikz', 'optimize', 'evaluate', 'screenshot', 'history', 'draw_figure', 'ui', 'facts_read', 'facts_check', 'facts_solution'];
    ok('B2 đủ 15 thao tác cho Claude (kể cả ba thao tác Soi fact)', want.every(k => g.ops.includes(k)), g.ops);
    ok('B3 chưa cấu hình thì trạng thái "off" (không tự nối)', g.st === 'off', g.st);
    const btn = await p.evaluate(() => {
      const e = document.getElementById('gscBtn'); if (!e) return null; const r = e.getBoundingClientRect(), r0 = document.getElementById('cropBtn').getBoundingClientRect(), ta = document.querySelector('.top-actions');
      const kids = [...ta.children].map(x => x.id || (/\bsep\b/.test(x.className) ? 'sep' : x.tagName));
      return { inTop: ta.contains(e), kids, title: e.title, label: e.getAttribute('aria-label'), cls: e.className, st: e.dataset.st, svg: !!e.querySelector('svg.ic'), dot: !!e.querySelector('i.gsc-dot'), w: Math.round(r.width), h: Math.round(r.height), w0: Math.round(r0.width), h0: Math.round(r0.height) };
    });
    ok('B4 nút nằm trong thanh nút trên cùng, ngay sau Soi fact và trước vạch ngăn + nút sáng/tối', btn && btn.inTop && btn.kids.join(',').includes('gsfBtn,gscBtn,sep,thm'), btn && btn.kids);
    ok('B5 nút có biểu tượng SVG, chấm trạng thái, chú thích và aria-label "Kết nối Claude"', btn && btn.svg && btn.dot && /Kết nối Claude/.test(btn.title) && btn.label === 'Kết nối Claude', btn);
    ok('B6 nút cùng cỡ nút Cắt hình và dùng lớp nút biểu tượng chuẩn (.ib)', btn && btn.w === btn.w0 && btn.h === btn.h0 && /\bib\b/.test(btn.cls), btn);
    ok('B7 Soi fact và Kết nối Claude cùng một cụm: không có vạch ngăn giữa hai nút', btn && !/gsfBtn,sep,gscBtn/.test(btn.kids.join(',')), btn && btn.kids);
    ok('B8 chấm trạng thái ban đầu là "off"', btn && btn.st === 'off', btn);
  }

  // ---------------------------------------------------------------- C. hộp thoại: nhập địa chỉ, thử nối, tạo mã, bật/tắt
  {
    await p.click('#gscBtn'); await sleep(200);
    const o = await p.evaluate(() => {
      const d = document.getElementById('gsc'), ol = d.querySelector('ol.gsc-steps'), li = ol ? ol.querySelectorAll(':scope > li') : [];
      const q = s => d.querySelector(s);
      return { open: d.open, chip: document.getElementById('gscchip').textContent, steps: li.length, marker: ol && getComputedStyle(ol).listStyleType, srv: q('#gsc-srv') && q('#gsc-srv').value,
        toggleDis: q('[data-c=toggle]') && q('[data-c=toggle]').disabled, copyDis: q('[data-c=copy]') && q('[data-c=copy]').disabled, testDis: q('[data-c=test]') && q('[data-c=test]').disabled,
        h2: d.querySelector('h2') && d.querySelector('h2').textContent, secret: /BÍ MẬT/.test(d.textContent) };
    });
    ok('C1 bấm nút: hộp thoại mở, chip "Chưa bật", tiêu đề "Kết nối Claude"', o.open && o.chip === 'Chưa bật' && o.h2 === 'Kết nối Claude', o);
    ok('C2 ba bước đánh số bằng <ol> gốc (không vạch/số giả), ô địa chỉ trống, có lời nhắc địa chỉ BÍ MẬT', o.steps === 3 && o.marker === 'decimal' && o.srv === '' && o.secret, o);
    ok('C3 chưa có địa chỉ: công tắc, Sao chép, Thử nối đều tắt', o.toggleDis && o.copyDis && o.testDis, o);

    const tryAddr = async v => { await p.fill('#gsc-srv', v); await p.click('#gsc [data-c=save]'); await sleep(80); return p.evaluate(() => { const m = document.getElementById('gsc-srvmsg'); return { hidden: m.hidden, text: m.textContent, server: GSClaude.state.server, on: GSClaude.state.on }; }); };
    let r = await tryAddr('abc def'); ok('C4 địa chỉ có khoảng trắng: báo lỗi, không lưu', !r.hidden && /khoảng trắng/.test(r.text) && r.server === '' && !r.on, r);
    r = await tryAddr('ftp://x.com'); ok('C5 địa chỉ không phải https: báo lỗi, không lưu', !r.hidden && /https/.test(r.text) && r.server === '', r);
    r = await tryAddr('https://bad_host'); ok('C6 tên máy chủ sai: báo lỗi kèm dạng đúng, không lưu', !r.hidden && /Tên máy chủ không hợp lệ/.test(r.text) && /workers\.dev/.test(r.text) && r.server === '', r);
    r = await tryAddr('   '); ok('C7 để trống: nhắc dán địa chỉ', !r.hidden && /dán địa chỉ/.test(r.text) && r.server === '', r);

    await p.fill('#gsc-srv', 'geometry-claude.test.workers.dev'); await p.click('#gsc [data-c=save]');
    const on = await waitFor(async () => (await status(p)) === 'on');
    const s1 = await p.evaluate(() => {
      const C = GSClaude.state, ws = __ws[__ws.length - 1], hello = ws && ws.sent[0] && JSON.parse(ws.sent[0]);
      return { server: C.server, token: C.token, url: GSClaude.connectorUrl(), box: document.getElementById('gsc-url').value, ws: __ws.length, wsUrl: ws && ws.url, hello, chip: document.getElementById('gscchip').textContent,
        dot: document.getElementById('gscBtn').dataset.st, title: document.getElementById('gscBtn').title, ls: [localStorage.getItem('gs_claude_server'), localStorage.getItem('gs_claude_token'), localStorage.getItem('gs_claude_on')],
        checked: document.querySelector('#gsc [data-c=toggle]').checked, copyDis: document.querySelector('#gsc [data-c=copy]').disabled };
    });
    ok('C8 dán địa chỉ không có https://: tự thêm, lưu, tự nối (trạng thái "on"), chip "Đã kết nối"', on && s1.server === SRV && s1.chip === 'Đã kết nối' && s1.dot === 'on' && s1.checked, s1);
    ok('C9 mã bí mật mới tạo (20–64 ký tự an toàn cho địa chỉ), địa chỉ dán vào Claude = máy chủ + /mcp/ + mã, ô hiển thị đúng', /^[A-Za-z0-9_-]{20,64}$/.test(s1.token) && s1.url === SRV + '/mcp/' + s1.token && s1.box === s1.url && !s1.copyDis, s1);
    ok('C10 mở đúng một kết nối wss://…/ws/<mã>, gửi lời chào {t:"hello", app, module:"plane"}', s1.ws === 1 && s1.wsUrl === 'wss://geometry-claude.test.workers.dev/ws/' + s1.token && s1.hello && s1.hello.t === 'hello' && s1.hello.app === 'Geometry Studio' && s1.hello.module === 'plane', s1);
    ok('C11 trạng thái lưu vào localStorage (địa chỉ, mã, đang bật); chú thích nút nói "đã kết nối"', s1.ls[0] === SRV && s1.ls[1] === s1.token && s1.ls[2] === '1' && /đã kết nối/.test(s1.title), s1);

    // sao chép
    await p.click('#gsc [data-c=copy]'); await sleep(60);
    const cp = await p.evaluate(() => document.querySelector('#gsc [data-c=copy]').textContent);
    ok('C12 nút Sao chép đổi chữ thành "Đã chép" (không dùng dấu ✓)', cp === 'Đã chép', cp);

    // thử nối (như Claude)
    testMode = 'ok'; await p.click('#gsc [data-c=test]');
    await waitFor(async () => /Kết nối tốt|Lỗi/.test(await p.evaluate(() => document.getElementById('gsc-testmsg').textContent)), 5000);
    let tm = await p.evaluate(() => document.getElementById('gsc-testmsg').textContent);
    ok('C13 Thử nối thành công: "Kết nối tốt: Claude sẽ thấy trang này (plane, …)" — không ký tự ✓', /^Kết nối tốt: Claude sẽ thấy trang này \(plane, \d+ đối tượng\)\.$/.test(tm) && !GLYPH.test(tm), tm);
    testMode = 'no'; await p.click('#gsc [data-c=test]');
    await waitFor(async () => /Lỗi/.test(await p.evaluate(() => document.getElementById('gsc-testmsg').textContent)), 5000);
    tm = await p.evaluate(() => document.getElementById('gsc-testmsg').textContent);
    ok('C14 Thử nối khi máy chủ không thấy trang: báo "Lỗi: …" bằng chữ', /^Lỗi: Máy chủ trả lời nhưng không thấy trang này\./.test(tm) && !GLYPH.test(tm), tm); testMode = 'ok';

    // tạo mã mới
    const tok0 = s1.token; p.once('dialog', d => d.accept());
    await p.click('#gsc [data-c=rotate]');
    await waitFor(async () => (await p.evaluate(() => __ws.length)) >= 2 && (await status(p)) === 'on');
    const rt = await p.evaluate(() => ({ token: GSClaude.state.token, ws: __ws.length, wsUrl: __ws[__ws.length - 1].url, old: __ws[0].readyState, url: GSClaude.connectorUrl() }));
    ok('C15 Tạo mã mới: mã đổi, kết nối cũ đóng, mở kết nối mới bằng mã mới và vẫn "on"', rt.token !== tok0 && rt.old === 3 && rt.wsUrl.endsWith('/ws/' + rt.token) && rt.url.endsWith('/mcp/' + rt.token) && rt.ws === 2, rt);
    p.once('dialog', d => d.dismiss());
    await p.click('#gsc [data-c=rotate]'); await sleep(100);
    ok('C16 Tạo mã mới nhưng bấm Hủy ở hộp xác nhận: không đổi gì', await p.evaluate(t => GSClaude.state.token === t, rt.token));

    // bật / tắt
    await p.click('#gsc .gsc-sw'); await sleep(150);
    const off = await p.evaluate(() => ({ on: GSClaude.state.on, st: GSClaude.state.status, chip: document.getElementById('gscchip').textContent, dot: document.getElementById('gscBtn').dataset.st, closed: __ws[__ws.length - 1].readyState, ls: localStorage.getItem('gs_claude_on'), sw: document.querySelector('#gsc .gsc-sw span').textContent }));
    ok('C17 tắt công tắc: ngắt kết nối, chip "Chưa bật", chấm "off", lưu "tắt"', !off.on && off.st === 'off' && off.chip === 'Chưa bật' && off.dot === 'off' && off.closed === 3 && off.ls === '0' && off.sw === 'Bật', off);
    await p.click('#gsc .gsc-sw'); const on2 = await waitFor(async () => (await status(p)) === 'on');
    ok('C18 bật lại: nối lại và "on"', on2 && await p.evaluate(() => GSClaude.state.on && localStorage.getItem('gs_claude_on') === '1'));

    // phím Enter ở ô địa chỉ = Lưu và kết nối
    await p.fill('#gsc-srv', 'https://geometry-claude.other.workers.dev'); await p.press('#gsc-srv', 'Enter'); await sleep(200);
    ok('C19 Enter ở ô địa chỉ = "Lưu và kết nối"', await p.evaluate(() => GSClaude.state.server === 'https://geometry-claude.other.workers.dev'));
    // dán nguyên địa chỉ connector (đã có mã)
    const TOK = 'abcdefghijklmnopqrstuvwx';
    await p.fill('#gsc-srv', SRV + '/mcp/' + TOK); await p.click('#gsc [data-c=save]'); await waitFor(async () => (await status(p)) === 'on');
    const pasted = await p.evaluate(() => ({ server: GSClaude.state.server, token: GSClaude.state.token, url: GSClaude.connectorUrl() }));
    ok('C20 dán nguyên địa chỉ connector (…/mcp/<mã>): tách đúng máy chủ và mã', pasted.server === SRV && pasted.token === TOK && pasted.url === SRV + '/mcp/' + TOK, pasted);

    // Esc đóng hộp thoại, tiêu điểm về nút
    await p.keyboard.press('Escape'); await sleep(120);
    const esc = await p.evaluate(() => ({ open: document.getElementById('gsc').open, active: document.activeElement && document.activeElement.id }));
    ok('C21 Esc đóng hộp thoại và đưa tiêu điểm về nút "Kết nối Claude"', !esc.open && esc.active === 'gscBtn', esc);
  }

  // ---------------------------------------------------------------- D. tải lại trang: nhớ cấu hình và tự nối lại
  {
    const p2 = await openPage(c1);
    const okc = await waitFor(async () => (await p2.evaluate(() => GSClaude.state.status)) === 'on');
    const st = await p2.evaluate(() => ({ server: GSClaude.state.server, token: GSClaude.state.token, on: GSClaude.state.on, dot: document.getElementById('gscBtn').dataset.st, ws: __ws.length }));
    ok('D1 trang mới trong cùng trình duyệt: nhớ địa chỉ + mã, tự nối lại, nút xanh', okc && st.server === SRV && st.token === 'abcdefghijklmnopqrstuvwx' && st.on && st.dot === 'on' && st.ws === 1, st);
    await p.close(); p = p2;
  }

  // ---------------------------------------------------------------- E. thao tác của Claude: một thao tác = một bước hoàn tác
  const T = {};
  {
    let r = await call(p, 'status'); const v = r.value || {};
    ok('E1 status: app, web "14.4", module "plane", engine dùng được, Soi fact có đủ 3 công cụ, có số lệnh', r.ok && v.app === 'Geometry Studio' && v.web === '14.4' && v.module === 'plane' && v.engine && v.engine.usable && v.facts && v.facts.available && v.facts.tools.length === 3 && v.commands >= 50, v);
    await call(p, 'history', { action: 'new' });
    const h0 = await p.evaluate(() => ({ n: hist.length, hi }));  // sau 'history new' đang ở cuối lịch sử
    r = await call(p, 'run', { commands: ['A=(0,0)', 'B=(6,0)', 'C=(1,4)', 'tam=Polygon(A,B,C)'] });
    const h1 = await p.evaluate(() => ({ n: hist.length, hi, objs: objs.length }));
    ok('E2 run 4 lệnh: thành công, đúng MỘT bước hoàn tác mới', r.ok && r.value.ok && r.value.succeeded === 4 && h1.n === h0.n + 1 && h1.hi === h0.hi + 1 && h1.objs === 4, { r: r.value && { ok: r.value.ok, s: r.value.succeeded }, h0, h1 });
    await p.evaluate(() => document.activeElement && document.activeElement.blur()); await p.keyboard.press('Control+z'); await sleep(200);
    const u1 = await p.evaluate(() => objs.length);
    ok('E3 Ctrl+Z một lần gỡ trọn cả 4 lệnh của Claude (đúng điều hộp thoại hứa)', u1 === 0, u1);
    await p.keyboard.press('Control+y'); await sleep(200);
    ok('E4 Ctrl+Y làm lại đủ 4 đối tượng', await p.evaluate(() => objs.length) === 4);
    r = await call(p, 'history', { action: 'undo' }); const r2 = await call(p, 'history', { action: 'redo' });
    ok('E5 history undo/redo qua Claude: 0 rồi 4 đối tượng, canUndo/canRedo đúng', r.ok && r.value.objects === 0 && r.value.canRedo && r2.value.objects === 4 && !r2.value.canRedo, { r: r.value, r2: r2.value });
    // lỗi một phần: lệnh trước chỗ lỗi vẫn dựng, nhật ký ghi lỗi
    const h2 = await p.evaluate(() => hi);
    r = await call(p, 'run', { commands: ['D=(1,1)', 'E=Cirle(A,B)', 'F=(2,2)'] });
    const lg = await p.evaluate(() => ({ n: hi, names: objs.map(o => o.n), l0: GSClaude.state.log[0] }));
    ok('E6 run có lệnh sai: ok=false, báo gợi ý "Circle", dừng ở lỗi (F không dựng), D vẫn dựng, một bước hoàn tác', r.ok && r.value.ok === false && r.value.failed === 1 && r.value.notRun === 1 && /Circle/.test(JSON.stringify(r.value.results[1])) && lg.names.includes('D') && !lg.names.includes('F') && lg.n === h2 + 1, { v: r.value && r.value.results && r.value.results[1], lg });
    ok('E7 nhật ký ghi dòng lỗi mềm: state "err", chữ "1 lệnh lỗi"', lg.l0.state === 'err' && lg.l0.err === '1 lệnh lỗi', lg.l0);
    r = await call(p, 'scene'); ok('E8 scene: liệt kê đối tượng (A, B, C, tam, D), module plane', r.ok && r.value.module === 'plane' && ['A', 'B', 'C', 'tam', 'D'].every(n => r.value.objects.some(o => o.name === n)), r.value && r.value.objects && r.value.objects.map(o => o.name));
    { const objs8 = (r && r.ok && r.value.objects) || [], byN = {}; objs8.forEach(o => { byN[o.name] = o; });
      const dirty = objs8.filter(o => typeof o.def !== 'string' || !o.def.startsWith(o.name) || o.def.startsWith(o.name + o.name) || /\\[,;]|katex|annotation/.test(o.def) || (typeof o.value === 'string' && /\\[,;]|katex|annotation/.test(o.value))).map(o => o.name + ': ' + o.def + ' | ' + o.value);
      ok('E8b scene: "def" và "value" của mọi đối tượng là chữ sạch, tên không bị lặp 3 lần (lỗi KaTeX/MathML)', objs8.length >= 5 && dirty.length === 0 && byN.tam && byN.tam.def === 'tam = Polygon(A, B, C)' && /^A\s*=\s*\(0\.00;\s*0\.00\)$/.test(byN.A.def), { dirty: dirty.slice(0, 4), tam: byN.tam && byN.tam.def, A: byN.A && byN.A.def }); }
    r = await call(p, 'tikz'); ok('E9 tikz: có mã tikzpicture', r.ok && /\\begin\{tikzpicture\}/.test(r.value.tikz) && r.value.chars > 500, r.value && r.value.chars);
    r = await call(p, 'evaluate'); ok('E10 evaluate: có verdict', r.ok && typeof r.value.verdict === 'string', r.value && r.value.verdict);
    const hb = await p.evaluate(() => hist.length + ':' + hi);
    r = await call(p, 'optimize', { apply: false }); ok('E11 optimize xem thử (apply=false): có ứng viên, KHÔNG thêm bước hoàn tác', r.ok && r.value.ok && Array.isArray(r.value.candidates) && r.value.candidates.length > 0 && await p.evaluate(h => (hist.length + ':' + hi) === h, hb), r.value && Object.keys(r.value));
    r = await call(p, 'screenshot'); ok('E12 screenshot: trả ảnh PNG (base64)', r.ok && r.value.image && r.value.image.mimeType === 'image/png' && r.value.image.data.length > 2000, r.value && Object.keys(r.value));
    r = await call(p, 'view', { grid: false }); ok('E13 view grid=false: lưới tắt (status.view.grid=false)', r.ok && r.value.changed.includes('grid') && r.value.status.view.grid === false, r.value && r.value.status && r.value.status.view);
    const he = await p.evaluate(() => hi);
    r = await call(p, 'edit', { actions: [{ action: 'style', names: ['tam'], set: { color: 'red' } }, { action: 'hide', names: ['D'] }] });
    ok('E14 edit (style + hide): xong 2 thao tác, một bước hoàn tác', r.ok && r.value.ok && r.value.applied === 2 && await p.evaluate(h => hi === h + 1, he), r.value);
    r = await call(p, 'nope'); ok('E15 thao tác không có: trả lỗi rõ "Thao tác không hỗ trợ: nope"', !r.ok && /Thao tác không hỗ trợ: nope/.test(r.error), r);
    r = await call(p, 'run', { commands: [] }); ok('E16 run không có lệnh: lỗi "Không có lệnh nào"', !r.ok && /Không có lệnh nào/.test(r.error), r);
    // Soi fact qua Claude: chữ không có ✓ ✗ ⚠ (làm sạch ở cầu nối), vẫn đủ nghĩa
    await call(p, 'history', { action: 'new' });
    await call(p, 'run', { commands: ['A=(0,0)', 'B=(6,0)', 'C0=Rotate(B,90°,A)', 'C=Dilate(C0,0.75,A)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)'] });
    const fr = await call(p, 'facts_read', {}), fc = await call(p, 'facts_check', { claims: ['right B A C', 'A, H, B thẳng hàng', 'par A H B C'] }), fs_ = await call(p, 'facts_solution', { text: 'Tam giác ABC vuông tại A. Do đó AH vuông góc BC, và A, H, B thẳng hàng.' });
    ok('E17 facts_read: ok, có câu "HÌNH ĐANG VẼ", không ✓ ✗ ⚠', fr.ok && fr.value.ok && /HÌNH ĐANG VẼ/.test(fr.value.text) && !GLYPH.test(JSON.stringify(fr)), fr.value && fr.value.text && fr.value.text.slice(0, 120));
    ok('E18 facts_check: báo ĐÚNG / SAI, báo cáo có "KHÔNG ĐÚNG (" (tiêu đề không còn ✗), không ✓ ✗ ⚠', fc.ok && fc.value.ok && /KHÔNG ĐÚNG \(\d+\) — /.test(fc.value.report) && /(^|\n)ĐÚNG \(\d+\):/.test(fc.value.report) && !GLYPH.test(JSON.stringify(fc)), fc.value && fc.value.report);
    ok('E19 facts_solution: có kết quả cho từng khẳng định, không ✓ ✗ ⚠', fs_.ok && fs_.value.ok && fs_.value.total >= 2 && !GLYPH.test(JSON.stringify(fs_)), fs_.value && fs_.value.total);
    const hs = await p.evaluate(() => hist.length), hi_ = await p.evaluate(() => hi);
    ok('E20 Soi fact chỉ đọc: ba lần gọi không thêm bước hoàn tác', await p.evaluate(([h, i]) => hist.length === h && hi === i, [hs, hi_]));
    const l = await p.evaluate(() => GSClaude.state.log.slice(0, 3).map(x => x.text + ' | ' + x.state));
    ok('E21 nhật ký ghi tên việc bằng tiếng Việt (Soi fact: …)', /Soi fact: kiểm lời giải/.test(l[0]) && /Soi fact: kiểm 3 khẳng định/.test(l[1]) && /Soi fact: đọc hình/.test(l[2]), l);
  }

  // ---------------------------------------------------------------- F. 19 lệnh mới của bản chính chạy được qua Claude
  {
    const TRI = ['A=(0,0)', 'B=(6,0)', 'C=(1,4)', 'tam=Polygon(A,B,C)'], CIR = ['O1=(0,0)', 'O2=(6,0)', 'c1=Circle(O1,2)', 'c2=Circle(O2,1.5)'];
    const FAM = [
      ['Orthocenter', TRI.concat('H=Orthocenter(A,B,C)'), 'H'], ['Centroid', TRI.concat('G=Centroid(A,B,C)'), 'G'], ['Incenter', TRI.concat('I=Incenter(A,B,C)'), 'I'], ['Circumcenter', TRI.concat('O=Circumcenter(A,B,C)'), 'O'],
      ['Incircle', TRI.concat('k=Incircle(A,B,C)'), 'k'], ['Excenter', TRI.concat('J=Excenter(A,B,C,1)'), 'J'], ['Excircle', TRI.concat('k=Excircle(A,B,C,1)'), 'k'], ['NinePointCircle', TRI.concat('k=NinePointCircle(A,B,C)'), 'k'],
      ['TriangleCenter', TRI.concat('T=TriangleCenter(A,B,C,4)'), 'T'], ['RadicalAxis', CIR.concat('r=RadicalAxis(c1,c2)'), 'r'], ['CommonTangent', CIR.concat('t=CommonTangent(c1,c2,1)'), 't'],
      ['Family', ['A=(-3,0)', 'B=(3,0)', 'P=Point(Segment(A,B))', 'O=(0,3)', 'c=Circle(O,P)', 'F=Family(c,P)'], 'F'],
      ['Envelope', ['A=(1,0)', 'O=(0,0)', 'c=Circle(O,3)', 'P=Point(c)', 'm=PerpendicularBisector(A,P)', 'F=Family(m,P)', 'E=Envelope(F)'], 'E'],
    ];
    const NOENGINE = [['Integral', ['f(x)=x^2', 'I=Integral(f,0,2)'], 'I'], ['IntegralBetween', ['f(x)=x^2', 'g(x)=x+2', 'I=IntegralBetween(f,g,-1,2)'], 'I'], ['Roots', ['f(x)=x^2-4', 'R=Roots(f,-5,5)'], 'R'], ['Extremum', ['f(x)=x^3-3x', 'R=Extremum(f,-3,3)'], 'R'], ['Region', ['a: x+y<=4', 'b: x>=0', 'c: y>=0', 'R=Region(a,b,c)'], 'R']];
    const bad = [];
    for (const [name, cmds, last] of FAM) {
      await call(p, 'history', { action: 'new' });
      const r = await call(p, 'run', { commands: cmds });
      if (!(r.ok && r.value.ok && r.value.failed === 0)) { bad.push(name + ': run ' + JSON.stringify(r.value && r.value.results && r.value.results.filter(x => !x.ok)).slice(0, 160)); continue; }
      const sc = await call(p, 'scene'), tk = await call(p, 'tikz'), ev = await call(p, 'evaluate'), op = await call(p, 'optimize', { apply: false }), fr = await call(p, 'facts_read', {});
      const nPts = sc.ok ? sc.value.objects.filter(o => /^Điểm/.test(o.kindVn || '') && /^[A-Z]/.test(o.name)).length : 0;   // Soi fact cần ≥ 3 điểm tên chữ HOA
      const factsOk = nPts >= 3 ? (fr.ok && fr.value.ok && /HÌNH ĐANG VẼ/.test(fr.value.text)) : (fr.ok && fr.value.ok === false && /cần ≥ 3/.test(fr.value.error));
      if (!(sc.ok && sc.value.objects.some(o => o.name === last))) bad.push(name + ': scene thiếu ' + last);
      else if (!(tk.ok && /\\begin\{tikzpicture\}/.test(tk.value.tikz))) bad.push(name + ': tikz');
      else if (!(ev.ok && typeof ev.value.verdict === 'string')) bad.push(name + ': evaluate ' + (ev.error || '').slice(0, 80));
      else if (!(op.ok && op.value.ok)) bad.push(name + ': optimize ' + (op.error || '').slice(0, 80));
      else if (!factsOk) bad.push(name + ': facts_read ' + JSON.stringify(fr.value).slice(0, 100));
    }
    ok('F1 13 nhóm lệnh hình (Orthocenter, Centroid, Incenter, Circumcenter, Incircle, Excenter, Excircle, NinePointCircle, TriangleCenter, RadicalAxis, CommonTangent, Family, Envelope): run + scene + tikz + evaluate + optimize + Soi fact (đọc hình, hoặc báo rõ "cần ≥ 3 điểm" khi hình chỉ có 2 điểm)', bad.length === 0, bad);
    const bad2 = [];
    for (const [name, cmds, last] of NOENGINE) {
      await call(p, 'history', { action: 'new' });
      const r = await call(p, 'run', { commands: cmds });
      if (!(r.ok && r.value.ok && r.value.failed === 0)) { bad2.push(name + ': run ' + JSON.stringify(r.value && r.value.results && r.value.results.filter(x => !x.ok)).slice(0, 160)); continue; }
      const sc = await call(p, 'scene'), tk = await call(p, 'tikz'), ev = await call(p, 'evaluate'), op = await call(p, 'optimize', { apply: false });
      if (!(sc.ok && sc.value.objects.some(o => o.name === last))) bad2.push(name + ': scene thiếu ' + last);
      else if (!(tk.ok && /\\begin\{tikzpicture\}/.test(tk.value.tikz))) bad2.push(name + ': tikz');
      else if (!(!ev.ok && /Engine không dùng được ở hình này/.test(ev.error) && !op.ok && /Engine không dùng được ở hình này/.test(op.error))) bad2.push(name + ': engine phải từ chối rõ ràng, nhận ' + (ev.error || 'ok').slice(0, 60));
    }
    ok('F2 5 lệnh đồ thị / bất phương trình / tích phân (Integral, IntegralBetween, Roots, Extremum, Region): dựng và xuất TikZ được; engine từ chối rõ ràng "Engine không dùng được ở hình này"', bad2.length === 0, bad2);
    // lệnh không có ở sổ tay cũ nhưng có LP: Vertices() / Maximize / Minimize
    await call(p, 'history', { action: 'new' });
    const lp = await call(p, 'run', { commands: ['a: x+y<=4', 'b: x>=0', 'c: y>=0', 'Vertices()', 'M=Maximize(2x+3y)'] });
    ok('F3 quy hoạch tuyến tính: Vertices() (không đặt tên) và Maximize chạy được qua Claude', lp.ok && lp.value.ok && lp.value.failed === 0, lp.value && lp.value.results && lp.value.results.filter(x => !x.ok));
    // CommonTangent không có k: bốn tiếp tuyến, tên tự đặt
    await call(p, 'history', { action: 'new' });
    const ct = await call(p, 'run', { commands: CIR.concat('t=CommonTangent(c1,c2)') }); const ctn = await call(p, 'scene');
    ok('F4 CommonTangent không có k: tạo đủ 4 tiếp tuyến chung (ba tên tự đặt f, g, h; tên thầy đặt gán cho cái cuối)', ct.ok && ct.value.ok && ctn.value.objects.filter(o => o.kind === 'CTan').map(o => o.name).sort().join(',') === 'f,g,h,t', ctn.value && ctn.value.objects.map(o => o.name + ':' + o.kind));
    // Envelope khi họ đồng quy: báo lỗi hiểu được
    await call(p, 'history', { action: 'new' });
    const en = await call(p, 'run', { commands: ['A=(-3,0)', 'B=(3,0)', 'P=Point(Segment(A,B))', 'O=(0,3)', 'l=Line(O,P)', 'F=Family(l,P)', 'E=Envelope(F)'] });
    ok('F5 Envelope của họ đường đồng quy: lỗi nói rõ "không có đường bao rõ ràng" kèm cú pháp, các lệnh trước vẫn dựng', en.ok && en.value.ok === false && /không có đường bao rõ ràng/.test(JSON.stringify(en.value.results)) && /Cú pháp: Envelope/.test(JSON.stringify(en.value.results)), en.value && en.value.results && en.value.results.filter(x => !x.ok));
  }

  // ---------------------------------------------------------------- G. thanh "Claude đang làm"
  {
    const slowOn = pg => pg.evaluate(() => { const o = GSClaude.ops.scene; GSClaude.ops.scene = async a => { await new Promise(r => setTimeout(r, 1500)); return o(a); }; window.__slow = __call('scene'); });
    await slowOn(p); await sleep(350);
    const pl = await p.evaluate(() => {
      const e = document.getElementById('gsc-pill'), r = e.getBoundingClientRect(), cs = getComputedStyle(e), top = document.getElementById('top').getBoundingClientRect(), ta = document.querySelector('.top-actions').getBoundingClientRect();
      return { hidden: e.hidden, txt: document.getElementById('gsc-pilltxt').textContent, pos: cs.position, pe: cs.pointerEvents, l: Math.round(r.left), b: Math.round(innerHeight - r.bottom), r: Math.round(r.right), t: Math.round(r.top), topB: Math.round(top.bottom), vw: innerWidth, busyCls: document.getElementById('gscBtn').classList.contains('busy'), over: !(r.bottom < top.top || r.top > top.bottom || r.right < top.left || r.left > top.right), role: e.getAttribute('role'), live: e.getAttribute('aria-live') };
    });
    ok('G1 đang chạy: thanh hiện ở góc dưới trái, ghi việc đang làm "Claude: Đọc danh sách đối tượng…", nút đầu trang quay (busy)', !pl.hidden && /^Claude: Đọc danh sách đối tượng…$/.test(pl.txt) && pl.pos === 'fixed' && pl.l === 12 && pl.b === 36 && pl.busyCls, pl);
    ok('G2 thanh không đè thanh đầu trang, không nhận chuột (pointer-events:none), có role=status aria-live=polite', !pl.over && pl.t > pl.topB && pl.pe === 'none' && pl.role === 'status' && pl.live === 'polite', pl);
    const pa = await p.evaluate(DLG_AUDIT, '#gsc-pill'); ok('G3 thanh: chữ ≥14px, không viên thuốc, không emoji', pa.length === 0, pa);
    await p.evaluate(() => GSClaude.openDlg()); await sleep(100);
    const hid = await p.evaluate(() => ({ hidden: document.getElementById('gsc-pill').hidden, log: document.querySelector('#gsc-log .gsc-log li') && document.querySelector('#gsc-log .gsc-log li').className }));
    ok('G4 mở hộp thoại khi Claude đang làm: thanh ẩn (hộp thoại đã có dòng "đang chạy")', hid.hidden && /run/.test(hid.log), hid);
    await p.evaluate(() => window.__slow); await sleep(200);
    const rowsDone = await p.evaluate(() => document.querySelector('#gsc-log .gsc-log li') && document.querySelector('#gsc-log .gsc-log li span').textContent);
    ok('G5 xong việc: dòng nhật ký đổi từ "đang chạy…" sang "xong N ms" (không ✓)', /^xong \d+ ms$/.test(rowsDone || ''), rowsDone);
    await p.keyboard.press('Escape'); await sleep(100);
    const fin = await p.evaluate(() => ({ hidden: document.getElementById('gsc-pill').hidden, busy: document.getElementById('gscBtn').classList.contains('busy'), n: GSClaude.state.busy }));
    ok('G6 xong hẳn: thanh ẩn, nút hết quay, bộ đếm bận về 0', fin.hidden && !fin.busy && fin.n === 0, fin);
  }
  {
    const [c, q] = await newPage({ width: 390, height: 844 });
    await connect(q); await slowOn_(q);
    async function slowOn_(pg) { await pg.evaluate(() => { const o = GSClaude.ops.scene; GSClaude.ops.scene = async a => { await new Promise(r => setTimeout(r, 1500)); return o(a); }; window.__slow = __call('scene'); }); }
    await sleep(350);
    const pl = await q.evaluate(() => { const r = document.getElementById('gsc-pill').getBoundingClientRect(); return { hidden: document.getElementById('gsc-pill').hidden, l: Math.round(r.left), r: Math.round(innerWidth - r.right), b: Math.round(innerHeight - r.bottom), w: Math.round(r.width), vw: innerWidth }; });
    ok('G7 điện thoại: thanh trải gần hết bề ngang, cách mép 8px (trái, phải, dưới)', !pl.hidden && pl.l === 8 && pl.r === 8 && pl.b === 8, pl);
    const pa = await q.evaluate(DLG_AUDIT, '#gsc-pill'); ok('G8 điện thoại: thanh đúng quy tắc giao diện', pa.length === 0, pa);
    await q.evaluate(() => window.__slow); await c.close();
  }

  // ---------------------------------------------------------------- H. quy tắc giao diện của hộp thoại: sáng / tối / điện thoại
  for (const [tag, vp, dark] of [['máy tính sáng', { width: 1440, height: 900 }, false], ['máy tính tối', { width: 1440, height: 900 }, true], ['điện thoại sáng', { width: 390, height: 844 }, false], ['điện thoại tối', { width: 390, height: 844 }, true]]) {
    const [c, q] = await newPage(vp, dark);
    // trạng thái chưa bật
    await q.evaluate(() => GSClaude.openDlg()); await sleep(250);
    let r = await audit(q, '#gsc');
    ok('H1 ' + tag + ' (chưa bật): không viền một phía / thanh giả; chữ ≥14px, không viên thuốc, không emoji', r.n === 0, r);
    // trạng thái đã nối + nhật ký có dòng xong và dòng lỗi
    await q.evaluate(() => GSClaude.disconnect()); await q.evaluate(() => document.getElementById('gsc').close());
    await connect(q); await call(q, 'history', { action: 'new' }); await call(q, 'run', { commands: ['A=(0,0)', 'B=(6,0)', 'C=(1,4)', 'tam=Polygon(A,B,C)'] }); await call(q, 'run', { commands: ['E=Cirle(A,B)'] }); await call(q, 'tikz'); await call(q, 'nope');
    await q.evaluate(() => GSClaude.openDlg()); await sleep(250);
    r = await audit(q, '#gsc');
    ok('H2 ' + tag + ' (đã nối, nhật ký có dòng xong và dòng lỗi): giao diện đúng quy tắc', r.n === 0, r);
    const fit = await q.evaluate(() => {
      const d = document.getElementById('gsc').getBoundingClientRect(), rows = [...document.querySelectorAll('#gsc .gsc-log li')], b = document.getElementById('gscb');
      return { dl: Math.round(d.left), dr: Math.round(d.right), vw: innerWidth, dt: Math.round(d.top), db: Math.round(d.bottom), vh: innerHeight, docScroll: document.documentElement.scrollWidth - innerWidth, bodyScroll: b.scrollWidth - b.clientWidth,
        rowOver: rows.filter(li => li.scrollWidth > li.clientWidth + 1).length, rows: rows.length, errRow: !!document.querySelector('#gsc .gsc-log li.err'), okRow: !!document.querySelector('#gsc .gsc-log li.ok'),
        txt: document.getElementById('gsc').innerText };
    });
    ok('H3 ' + tag + ': hộp thoại nằm gọn trong màn hình, không cuộn ngang, dòng nhật ký không tràn', fit.dl >= 0 && fit.dr <= fit.vw && fit.dt >= 0 && fit.db <= fit.vh && fit.docScroll <= 0 && fit.bodyScroll <= 0 && fit.rowOver === 0 && fit.rows >= 5, fit);
    ok('H4 ' + tag + ': nhật ký có đủ dòng "xong" lẫn dòng "lỗi"; chữ trong hộp không có ✓ ✗ ⚠', fit.errRow && fit.okRow && /xong \d+ ms/.test(fit.txt) && /Lỗi: /.test(fit.txt) && !GLYPH.test(fit.txt), fit.txt.slice(0, 300));
    const col = await q.evaluate(() => getComputedStyle(document.getElementById('gsc')).backgroundColor), sum = col.match(/\d+/g).slice(0, 3).reduce((s, x) => s + +x, 0);
    ok('H5 ' + tag + ': nền hộp thoại theo giao diện (' + col + ')', dark ? sum < 300 : sum > 600, col);
    const dotc = await q.evaluate(() => { const e = document.querySelector('#gsc .gsc-stat i'); return e ? getComputedStyle(e).backgroundColor : ''; });
    ok('H6 ' + tag + ': chấm trạng thái "đã nối" có màu (không trong suốt)', dotc && !/rgba\(0, 0, 0, 0\)/.test(dotc) && dotc !== 'transparent', dotc);
    await c.close();
  }
  {
    const [c, q] = await newPage({ width: 1280, height: 800 });
    await connect(q); await q.evaluate(() => GSClaude.openDlg()); await sleep(200);
    await q.evaluate(() => applyTheme('dark')); await sleep(150);
    const f = await q.evaluate(DLG_AUDIT, '#gsc'); const col = await q.evaluate(() => getComputedStyle(document.getElementById('gsc')).backgroundColor);
    ok('H7 đổi sang giao diện tối khi hộp thoại đang mở: vẫn đúng quy tắc, nền tối', f.length === 0 && col.match(/\d+/g).slice(0, 3).reduce((s, x) => s + +x, 0) < 300, { f, col });
    await q.evaluate(() => applyTheme('light')); await sleep(150);
    const col2 = await q.evaluate(() => getComputedStyle(document.getElementById('gsc')).backgroundColor);
    ok('H8 đổi lại sáng: nền sáng', col2.match(/\d+/g).slice(0, 3).reduce((s, x) => s + +x, 0) > 600, col2);
    await c.close();
  }

  // ---------------------------------------------------------------- I. thanh nút trên cùng ở mọi bề rộng
  {
    const bad = [], rows = [];
    for (const w of [1920, 1440, 1280, 1100, 1000, 980, 900, 820, 740, 700, 680, 640, 600, 561, 560, 480, 390, 360]) {
      const [c, q] = await newPage({ width: w, height: 800 });
      const m = await q.evaluate(() => {
        const ta = document.querySelector('.top-actions'), top = document.getElementById('top'), ex = document.getElementById('exportBtn').getBoundingClientRect(), g = document.getElementById('gscBtn').getBoundingClientRect(), f = document.getElementById('gsfBtn').getBoundingClientRect();
        return { w: innerWidth, top: Math.round(top.getBoundingClientRect().height), doc: document.documentElement.scrollWidth - innerWidth, ta: ta.scrollWidth - ta.clientWidth, exR: Math.round(ex.right), exL: Math.round(ex.left), gW: Math.round(g.width), gH: Math.round(g.height), fW: Math.round(f.width) };
      });
      rows.push(m.w + ':' + m.top + '/' + m.ta);
      if (m.doc > 0) bad.push(m.w + ': trang cuộn ngang ' + m.doc + 'px');
      if (m.w >= 1000 && m.top !== 56) bad.push(m.w + ': thanh trên cao ' + m.top + ' (cần 56)');
      if (m.w >= 681 && m.ta > 1) bad.push(m.w + ': dải nút cuộn ' + m.ta + 'px');
      if (m.w >= 561 && m.w <= 680 && m.exR > m.w + 1) bad.push(m.w + ': nút Xuất TikZ bị cắt (right=' + m.exR + ')');
      if (m.top > 121) bad.push(m.w + ': thanh trên quá cao ' + m.top);
      if (m.gW !== m.fW || m.gH < 34) bad.push(m.w + ': nút cỡ lạ ' + m.gW + 'x' + m.gH);
      await c.close();
    }
    ok('I1 thanh nút trên cùng: không làm trang cuộn ngang ở 18 bề rộng (1920 … 360), một hàng 56px từ 1000px, dải nút không cuộn từ 681px, nút Xuất TikZ luôn thấy được ở 561–680px', bad.length === 0, { bad, rows: rows.join(' ') });
    // điện thoại: dải nút cuộn ngang, nút Kết nối Claude bấm được sau khi cuộn tới
    const [c, q] = await newPage({ width: 390, height: 844 });
    await q.click('#gscBtn'); await sleep(250);
    ok('I2 điện thoại 390px: bấm được nút Kết nối Claude (dải nút cuộn ngang tự đưa nút vào tầm nhìn), hộp thoại mở', await q.evaluate(() => document.getElementById('gsc').open));
    await c.close();
  }

  // ---------------------------------------------------------------- J. chế độ nhúng
  {
    const [c, q] = await newPage({ width: 1200, height: 800 }, false, '?embed=1');
    const e = await q.evaluate(() => { const hid = id => { const x = document.getElementById(id); return !x || getComputedStyle(x).display === 'none' || x.getBoundingClientRect().width === 0; }; return { g: hid('gscBtn'), f: hid('gsfBtn'), d: !document.getElementById('gsc') || !document.getElementById('gsc').open, emb: document.documentElement.classList.contains('embed') }; });
    ok('J1 ?embed=1: nút Kết nối Claude và Soi fact không hiện', e.emb && e.g && e.f && e.d, e);
    await c.close();
  }

  ok('Z không có lỗi trang/console', errs.length === 0, errs.slice(0, 5));
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
