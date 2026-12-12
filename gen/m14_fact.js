// m14_fact: "Soi fact" (v14.4, ghép từ web v9.6) chạy trong web chính.
//   nút trên đầu trang, tài sản trong bản build, API (đọc hình / kiểm khẳng định / kiểm lời giải), ba tab (cả bàn phím),
//   "luôn đúng" và "trùng hợp", đường tròn chưa đọc được, quy tắc giao diện (chữ ≥14px, không pill, không viền một phía) ở sáng/tối/điện thoại,
//   Soi fact chỉ đọc nên không tạo bước hoàn tác, không lỗi console.
// Dùng: NODE_PATH=$(npm root -g) node gen/m14_fact.js /home/claude/gs
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUDIT_SRC = fs.readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
// chữ nhỏ hơn 14px, góc bo kiểu viên thuốc, viền một phía dày ≥2px trong một hộp thoại (selector sel)
const DLG_AUDIT = (sel) => {
  const bad = [], root = document.querySelector(sel); if (!root) return ['không thấy ' + sel];
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' };
  for (const e of root.querySelectorAll('*')) {
    if (!vis(e)) continue; const cs = getComputedStyle(e), tag = e.tagName + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '');
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(cs.fontSize) < 14 - 1e-6) bad.push('chữ ' + cs.fontSize + ' ' + tag);
    const rad = parseFloat(cs.borderTopLeftRadius), r = e.getBoundingClientRect();
    if (rad >= 9 && r.height < 80 && rad >= r.height / 2 - 1 && e.tagName !== 'I') bad.push('viên thuốc r=' + rad + ' ' + tag);
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(e.textContent || '') && !e.children.length) bad.push('emoji ' + tag);   /* cùng định nghĩa với m13_tkz: hình vẽ và dingbat; mũi tên toán học như ↔ không phải emoji */
  }
  return bad;
};
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 700))); };
  const newPage = async (vp, dark) => {
    const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'vi-VN', colorScheme: dark ? 'dark' : 'light' });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_FAILED|net::/.test(m.text())) errs.push('console ' + m.text()); });
    await p.goto('file://' + DIST + '/index.html'); await sleep(800);
    return [ctx, p];
  };
  const build = (p, cmds) => p.evaluate(cmds => { objs = []; nid = 1; sel = null; pend = []; try { msSet([]) } catch (e) { } recompute(); commit(); const bad = []; for (const c of cmds) { try { runInput(c); recompute(); } catch (e) { bad.push(c + ' => ' + e.message); } } commit(); return bad; }, cmds);

  // ---------------------------------------------------------------- A. tài sản trong bản build
  {
    const html = fs.readFileSync(DIST + '/index.html', 'utf8'), assets = fs.readdirSync(DIST + '/assets');
    for (const [re, label] of [[/^gs-facts-core\.[0-9a-f]{10}\.js$/, 'gs-facts-core.js'], [/^gs-facts\.[0-9a-f]{10}\.js$/, 'gs-facts.js'], [/^gs-facts\.[0-9a-f]{10}\.css$/, 'gs-facts.css']]) {
      const f = assets.filter(a => re.test(a));
      ok('A1 ' + label + ': đúng một tệp có mã băm trong assets', f.length === 1, f);
      ok('A1 ' + label + ': index.html nhắc đúng một lần', f.length === 1 && html.split('assets/' + f[0]).length === 2, f);
    }
    ok('A2 không còn dấu {{ }} chưa thay trong index.html', !/\{\{[A-Z]+\}\}/.test(html));
    const hdr = fs.readFileSync(DIST + '/_headers', 'utf8');
    ok('A3 _headers: gs-facts* lưu lâu (immutable)', /\/assets\/gs-facts\*\s*\n\s*Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/.test(hdr));
    const core = fs.readFileSync(DIST + '/assets/' + assets.find(a => /^gs-facts-core\./.test(a)), 'utf8');
    ok('A4 lõi Soi fact = engine + bộ đọc lời giải, đúng nguồn gsfact/engine', core.includes('GSFacts') && core.includes('GSFactsExtract') && core.startsWith(fs.readFileSync(S + '/gsfact/engine/gs-facts-engine.js', 'utf8').slice(0, 200)));
  }

  // ---------------------------------------------------------------- B. nạp trang, nút, API
  let [c1, p] = await newPage();
  const g = await p.evaluate(() => ({ F: typeof GSFacts, X: typeof GSFactsExtract, A: typeof GSFactsApp, ver: window.GSFacts && GSFacts.version, keys: window.GSFactsApp ? Object.keys(GSFactsApp).sort().join(',') : '' }));
  ok('B1 GSFacts / GSFactsExtract / GSFactsApp có mặt', g.F === 'object' && g.X === 'object' && g.A === 'object', g);
  ok('B2 phiên bản engine 4.x', /^4\./.test(g.ver), g.ver);
  ok('B3 API: đủ read, check, solution, scene, instances, syntax, openDlg', ['read', 'check', 'solution', 'scene', 'instances', 'syntax', 'openDlg'].every(k => g.keys.split(',').includes(k)), g.keys);
  const btn = await p.evaluate(() => { const e = document.getElementById('gsfBtn'); if (!e) return null; const r = e.getBoundingClientRect(), r0 = document.getElementById('cropBtn').getBoundingClientRect(), ta = e.parentElement, kids = [...ta.children].map(x => x.id || x.className); return { inTop: ta.classList.contains('top-actions'), cls: e.className, title: e.title, label: e.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), w0: Math.round(r0.width), h0: Math.round(r0.height), before: kids.indexOf('gsfBtn') < kids.indexOf('gscBtn') && kids.indexOf('gscBtn') < kids.indexOf('thm'), kids } });
  ok('B4 nút Soi fact nằm trong thanh nút trên cùng, trước nút Kết nối Claude và nút sáng/tối', btn && btn.inTop && btn.before, btn);
  ok('B5 nút có chú thích (title) và aria-label chứa "Soi fact"', btn && /Soi fact/.test(btn.title) && /Soi fact/.test(btn.label || ''), btn);
  ok('B6 nút cùng cỡ nút Cắt hình (nút biểu tượng chuẩn của thanh)', btn && btn.w === btn.w0 && btn.h === btn.h0 && /\bib\b/.test(btn.cls), btn);
  ok('B7 Soi fact và Kết nối Claude cùng một cụm: không có vạch ngăn giữa hai nút', btn && !/gsfBtn,sep auto,gscBtn/.test(btn.kids.join(',')) && /gsfBtn,gscBtn/.test(btn.kids.join(',')), btn && btn.kids);

  // ---------------------------------------------------------------- C. đọc / kiểm trên hình dựng bằng phép dựng
  const SCENE = ['A=(0,0)', 'B=(6,0)', 'C0=Rotate(B,90°,A)', 'C=Dilate(C0,0.75,A)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)'];
  const bad = await build(p, SCENE);
  ok('C0 dựng được hình mẫu (tam giác vuông + đường cao) bằng lệnh', bad.length === 0, bad);
  const hist0 = await p.evaluate(() => ({ hi, n: hist.length }));
  const rd = await p.evaluate(() => GSFactsApp.read({}));
  ok('C1 read(): ok, có các điểm A B C H', rd.ok && ['A', 'B', 'C', 'H'].every(n => rd.names.includes(n)), rd.ok ? rd.names : rd);
  ok('C2 read(): văn bản có tiêu đề GSFacts và nhắc góc vuông', rd.ok && /GSFacts 4\./.test(rd.text) && /VUÔNG/.test(rd.text), rd.text && rd.text.slice(0, 300));
  ok('C2b read(): dòng CÁCH DỰNG và NÉT ĐÃ VẼ ghi tên đúng một lần ("H = Intersect(h, a)", "tam = Polygon(A, B, C)"), không lặp 3 lần do KaTeX',
     rd.ok && /điểm dựng:[^\n]*\bH = Intersect\(h, a\)/.test(rd.text) && /NÉT ĐÃ VẼ:[^\n]*\btam = Polygon\(A, B, C\)/.test(rd.text) && /\bdAH = Segment\(A, H\)/.test(rd.text) && !/HHH|tamtamtam|hhh|dAHdAHdAH|\\,|katex/.test(rd.text), (rd.text || '').split('\n').filter(l => /CÁCH DỰNG|NÉT ĐÃ VẼ/.test(l)).join(' // ').slice(0, 400));
  const ck = await p.evaluate(() => GSFactsApp.check(['right B A C', 'col B H C', 'perp A H | B C', 'eq AH^2 = BH*HC', 'col A H B', 'quad A B H C'].join('\n')));
  const V = ck.ok ? ck.results.map(r => r.verdict) : [];
  ok('C3 check(): 4 khẳng định đúng đầu ĐÚNG, "col A H B" SAI', ck.ok && V.slice(0, 4).every(v => v === 'ĐÚNG') && V[4] === 'SAI', V);
  ok('C4 hình dựng bằng phép dựng: "luôn đúng", không bị coi là trùng hợp', ck.ok && ck.results.slice(0, 4).every(r => !r.accidental) && /LUÔN ĐÚNG/.test(ck.results[0].generic || ''), ck.ok && ck.results.slice(0, 4).map(r => [r.accidental, r.generic]));
  ok('C5 check(): "quad A B H C" (A, H, B thẳng hàng... suy biến) không được báo ĐÚNG', ck.ok && V[5] !== 'ĐÚNG', V[5]);
  const sol = await p.evaluate(() => GSFactsApp.solution('Vì tam giác ABC vuông tại A nên AH vuông góc BC. Do H nằm giữa B và C nên BH + HC = BC. Mặt khác A, H, B thẳng hàng nên AH song song AB.'));
  ok('C6 solution(): đọc được các khẳng định về hình, bắt câu sai "A, H, B thẳng hàng"', sol.ok && sol.total >= 4 && sol.results.some(r => r.verdict === 'SAI'), sol.ok ? [sol.total, sol.counts] : sol);
  const bad1 = await p.evaluate(() => [GSFactsApp.check(''), GSFactsApp.solution('ab')].map(r => r.ok));
  ok('C7 đầu vào rỗng/quá ngắn: trả {ok:false, error} chứ không ném lỗi', bad1.every(x => x === false), bad1);
  const hist1 = await p.evaluate(() => ({ hi, n: hist.length }));
  ok('C8 Soi fact chỉ đọc: không tạo bước hoàn tác (hi, độ dài hist không đổi)', hist0.hi === hist1.hi && hist0.n === hist1.n, [hist0, hist1]);
  const sig0 = await p.evaluate(() => JSON.stringify(objs.map(o => [o.id, o.n, o.a])));
  await p.evaluate(() => { GSFactsApp.read({ instances: 20 }); GSFactsApp.check('col A H B'); });
  const sig1 = await p.evaluate(() => JSON.stringify(objs.map(o => [o.id, o.n, o.a])));
  ok('C9 sau khi vẽ lại nhiều lần để đối chiếu, hình thật trên trang vẫn nguyên (không "dính" vị trí nhích)', sig0 === sig1);

  // hình gõ toạ độ: "tam giác vuông" chỉ là trùng hợp
  await build(p, ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)']);
  const acc = await p.evaluate(() => GSFactsApp.check('right B A C'));
  ok('C10 hình gõ toạ độ: góc vuông bị gắn nhãn TRÙNG HỢP (accidental)', acc.ok && acc.accidental === 1, acc.ok ? [acc.accidental, acc.results[0].generic] : acc);

  // đường tròn nội tiếp của bản chính: Soi fact báo rõ là chưa đọc, không đoán
  await build(p, ['A=(0,0)', 'B=(6,0)', 'C=(1.5,4)', 'tam=Polygon(A,B,C)', 'I=Incenter(A,B,C)', 'k=Incircle(A,B,C)']);
  const rin = await p.evaluate(() => GSFactsApp.read({}));
  ok('C11 hình có Incircle: Đọc hình ghi chú rõ "Chưa đọc được đường tròn k"', rin.ok && /Chưa đọc được đường tròn k/.test(rin.text), rin.ok ? rin.text.slice(-400) : rin);
  ok('C12 tâm nội tiếp I (Incenter) vẫn là điểm thường: có trong danh sách điểm', rin.ok && rin.names.includes('I'), rin.names);

  // ---------------------------------------------------------------- D. hộp thoại: ba tab, bàn phím, kết quả hiện trên màn hình
  await build(p, SCENE);
  await p.click('#gsfBtn'); await sleep(250);
  ok('D1 bấm nút: mở hộp thoại #gsf (dialog open)', await p.evaluate(() => document.getElementById('gsf').open === true));
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#gsf [role=tab]')].map(t => ({ id: t.id, sel: t.getAttribute('aria-selected'), tab: t.tabIndex, inSeg: !!t.closest('.tzseg') })));
  ok('D2 ba tab dùng nút chọn một .tzseg, tab đầu được chọn', tabs.length === 3 && tabs.every(t => t.inSeg) && tabs[0].sel === 'true' && tabs[1].sel === 'false', tabs);
  await p.click('#gsf [data-f=read]'); await sleep(800);
  const o1 = await p.evaluate(() => document.getElementById('gsf-out-read').textContent);
  ok('D3 tab Đọc hình: bấm "Đọc hình" ra nội dung', /GSFacts/.test(o1) && /VUÔNG/.test(o1), o1.slice(0, 120));
  await p.focus('#gsf-tab-read'); await p.keyboard.press('ArrowRight'); await sleep(150);
  ok('D4 phím → chuyển sang tab Kiểm khẳng định, tabindex theo tab đang chọn', await p.evaluate(() => document.getElementById('gsf-tab-claims').getAttribute('aria-selected') === 'true' && document.getElementById('gsf-p-claims').hidden === false && document.getElementById('gsf-p-read').hidden === true && document.getElementById('gsf-tab-claims').tabIndex === 0 && document.getElementById('gsf-tab-read').tabIndex === -1));
  await p.fill('#gsf-claims', 'Tam giác ABC vuông tại A\nA, H, B thẳng hàng\nAH vuông góc BC');
  await p.click('#gsf [data-f=check]'); await sleep(900);
  const cards = await p.evaluate(() => [...document.querySelectorAll('#gsf-out-claims .gsf-card')].map(c => ({ cls: c.className, v: (c.querySelector('.gsf-v') || {}).textContent })));
  ok('D5 tab Kiểm khẳng định: có thẻ kết quả, đủ ĐÚNG và SAI', cards.length >= 3 && cards.some(c => /ĐÚNG/.test(c.v)) && cards.some(c => /SAI/.test(c.v)), cards);
  ok('D6 thẻ SAI mang lớp bad (viền đỏ đủ bốn cạnh), thẻ ĐÚNG mang lớp ok', cards.some(c => /\bbad\b/.test(c.cls)) && cards.some(c => /\bok\b/.test(c.cls)), cards);
  await p.keyboard.press('Tab'); await p.focus('#gsf-tab-claims'); await p.keyboard.press('ArrowRight'); await sleep(150);
  await p.fill('#gsf-sol', 'Vì tam giác ABC vuông tại A nên AH vuông góc BC. Mặt khác A, H, B thẳng hàng nên AH song song AB.');
  await p.click('#gsf [data-f=solve]'); await sleep(900);
  const solOut = await p.evaluate(() => ({ txt: document.getElementById('gsf-out-sol').textContent, chips: [...document.querySelectorAll('#gsf-chips-sol .gsf-k')].map(c => c.textContent) }));
  ok('D7 tab Kiểm lời giải: báo cáo có KẾT QUẢ SOI FACT và nhãn ĐÚNG/SAI', /KẾT QUẢ SOI FACT/.test(solOut.txt) && solOut.chips.some(c => /ĐÚNG/.test(c)) && solOut.chips.some(c => /SAI/.test(c)), solOut);
  await p.keyboard.press('Escape'); await sleep(200);
  ok('D8 phím Esc đóng hộp thoại', await p.evaluate(() => document.getElementById('gsf').open === false));
  // thông báo khi chưa đủ điều kiện
  await build(p, ['A=(0,0)', 'B=(1,1)']);
  await p.click('#gsfBtn'); await sleep(200); await p.click('#gsf-tab-read'); await p.click('#gsf [data-f=read]'); await sleep(500);
  const few = await p.evaluate(() => document.getElementById('gsf-st-read').textContent);
  ok('D9 hình chưa đủ 3 điểm: hộp thoại nói rõ, không để trống', /3|ba/i.test(few) && few.length > 10, few);
  await p.keyboard.press('Escape');
  await c1.close();

  // ---------------------------------------------------------------- E. giao diện: sáng, tối, điện thoại
  for (const [vp, dark, tag] of [[{ width: 1440, height: 900 }, false, 'sáng'], [{ width: 1440, height: 900 }, true, 'tối'], [{ width: 390, height: 844 }, false, 'điện thoại sáng'], [{ width: 390, height: 844 }, true, 'điện thoại tối']]) {
    const [c, q] = await newPage(vp, dark);
    await build(q, SCENE);
    await q.click('#gsfBtn', { force: true }).catch(async () => { await q.evaluate(() => document.getElementById('gsfBtn').click()); });
    await sleep(250);
    if (!await q.evaluate(() => document.getElementById('gsf').open)) await q.evaluate(() => GSFactsApp.openDlg('read'));
    await q.click('#gsf [data-f=read]'); await sleep(700);
    let a = await q.evaluate(AUDIT_SRC.startsWith('(') ? '(' + AUDIT_SRC + ')()' : AUDIT_SRC);
    let f = await q.evaluate(DLG_AUDIT, '#gsf');
    ok('E1 ' + tag + ' tab Đọc hình: không viền một phía / thanh giả; chữ ≥14px, không viên thuốc, không emoji', a.length === 0 && f.length === 0, { a: a.slice(0, 3), f: f.slice(0, 5) });
    await q.click('#gsf-tab-claims'); await q.fill('#gsf-claims', 'Tam giác ABC vuông tại A\nA, H, B thẳng hàng\nAH vuông góc BC\nquad A B H C'); await q.click('#gsf [data-f=check]'); await sleep(700);
    a = await q.evaluate('(' + AUDIT_SRC + ')()'); f = await q.evaluate(DLG_AUDIT, '#gsf');
    ok('E2 ' + tag + ' tab Kiểm khẳng định (có thẻ kết quả): giao diện đúng quy tắc', a.length === 0 && f.length === 0, { a: a.slice(0, 3), f: f.slice(0, 5) });
    await q.click('#gsf-tab-sol'); await q.fill('#gsf-sol', 'Tam giác ABC vuông tại A. A, H, B thẳng hàng.'); await q.click('#gsf [data-f=solve]'); await sleep(700);
    a = await q.evaluate('(' + AUDIT_SRC + ')()'); f = await q.evaluate(DLG_AUDIT, '#gsf');
    ok('E3 ' + tag + ' tab Kiểm lời giải: giao diện đúng quy tắc', a.length === 0 && f.length === 0, { a: a.slice(0, 3), f: f.slice(0, 5) });
    const fit = await q.evaluate(() => { const d = document.getElementById('gsf').getBoundingClientRect(), tb = document.querySelector('.gsf-tabbar'), sg = document.querySelector('.gsf-tabbar .tzseg'); return { dl: Math.round(d.left), dr: Math.round(d.right), vw: innerWidth, tabScroll: tb.scrollWidth - tb.clientWidth, segW: Math.round(sg.getBoundingClientRect().width), docScroll: document.documentElement.scrollWidth - innerWidth }; });
    ok('E4 ' + tag + ': hộp thoại nằm gọn trong màn hình, ba tab không bị cắt, trang không cuộn ngang', fit.dl >= 0 && fit.dr <= fit.vw && fit.tabScroll <= 0 && fit.docScroll <= 0, fit);
    const col = await q.evaluate(() => { const d = document.querySelector('.gsf-card.ok, .gsf-card.bad'); const r = document.getElementById('gsf'); return r ? getComputedStyle(r).backgroundColor : ''; });
    ok('E5 ' + tag + ': nền hộp thoại theo giao diện (' + col + ')', dark ? /rgb\((\d+), (\d+), (\d+)\)/.test(col) && col.match(/\d+/g).slice(0, 3).reduce((s, x) => s + +x, 0) < 300 : col.match(/\d+/g).slice(0, 3).reduce((s, x) => s + +x, 0) > 600, col);
    await c.close();
  }
  // đổi giao diện sáng/tối khi hộp thoại đang mở không làm vỡ
  {
    const [c, q] = await newPage({ width: 1280, height: 800 });
    await build(q, SCENE); await q.evaluate(() => GSFactsApp.openDlg('read')); await sleep(200);
    await q.evaluate(() => applyTheme('dark')); await sleep(150);
    const f = await q.evaluate(DLG_AUDIT, '#gsf');
    ok('E6 đổi sang giao diện tối khi hộp thoại đang mở: vẫn đúng quy tắc', f.length === 0, f.slice(0, 4));
    await c.close();
  }

  ok('Z không có lỗi trang/console', errs.length === 0, errs.slice(0, 5));
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
