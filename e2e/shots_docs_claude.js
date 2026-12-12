// Ảnh 01 và 02 cho docs/HUONG_DAN_V14.4.md
//   01: thanh đầu trang (hai nút mới khoanh cam, nhãn nằm ở dải trắng bên dưới, không đè lên nội dung trang)
//   02: hộp thoại Kết nối Claude khi đã nối, có nhật ký
// Chạy: NODE_PATH=$(npm root -g) node e2e/shots_docs_claude.js <thư mục ảnh ra> [thư mục web dựng]
// Mặc định: ảnh ra = docs/anh, web = build/geometry-studio-dist. Dùng WebSocket GIẢ nên không cần Worker.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs', 'anh'));
const DIST = path.resolve(process.argv[3] || path.join(ROOT, 'build', 'geometry-studio-dist'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
const STUB = () => {
  window.__ws = [];
  window.WebSocket = class FakeWS {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; window.__ws.push(this); setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen({}); } }, 20); }
    send(d) { this.sent.push(String(d)); } close() { this.readyState = 3; setTimeout(() => this.onclose && this.onclose({}), 0); }
  };
  window.__call = (op, args) => new Promise((res, rej) => {
    const ws = window.__ws[window.__ws.length - 1], rid = 'c' + Math.random().toString(36).slice(2, 8), t0 = Date.now();
    const iv = setInterval(() => { for (const s of ws.sent) { if (s[0] !== '{') continue; let j; try { j = JSON.parse(s); } catch (e) { continue; } if (j.t === 'result' && j.id === rid) { clearInterval(iv); return res(j); } } if (Date.now() - t0 > 30000) { clearInterval(iv); rej(new Error('quá hạn')); } }, 15);
    ws.onmessage({ data: JSON.stringify({ t: 'call', id: rid, op, args: args || {} }) });
  });
};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: 'vi-VN' });
  await ctx.addInitScript(STUB); await ctx.route(/fonts\./, r => r.abort());
  const p = await ctx.newPage(); await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  // ---- 01: chỉ khoanh hai nút trên thanh đầu; nhãn ghép vào dải trắng dưới ảnh
  const box = await p.evaluate(() => {
    const a = document.getElementById('gsfBtn').getBoundingClientRect(), c = document.getElementById('gscBtn').getBoundingClientRect();
    const x = a.left - 6, y = a.top - 5, w = c.right - a.left + 12, h = a.height + 10;
    const d = document.createElement('div');
    d.id = '__box'; d.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:2px solid #d9480f;border-radius:4px;pointer-events:none;z-index:99999`;
    document.body.append(d);
    return { x, y, w, h, vw: innerWidth };
  });
  const hdr = await p.screenshot({ clip: { x: 0, y: 0, width: 1360, height: 60 } });
  await p.evaluate(() => document.getElementById('__box').remove());
  const q = await ctx.newPage(); await q.setViewportSize({ width: 1360, height: 160 });
  const cx = Math.round(box.x + box.w / 2), rt = Math.round(box.vw - (box.x + box.w));
  await q.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff"><div id="w" style="width:1360px;background:#fff;position:relative">
    <img alt="" src="data:image/png;base64,${hdr.toString('base64')}" style="display:block;width:1360px;height:60px">
    <div style="position:absolute;left:${cx - 1}px;top:60px;width:2px;height:10px;background:#d9480f"></div>
    <div style="height:70px;box-sizing:border-box;padding:12px ${rt}px 0 0;text-align:right;font:500 14px Roboto,Arial,sans-serif;color:#d9480f;border-top:1px solid #dfe3ea">Soi fact và Kết nối Claude (chấm xám: chưa bật)</div></div>`);
  await q.locator('#w').screenshot({ path: path.join(OUT, '01_nut_tren_thanh_dau.png') });
  await q.close();
  // ---- 02: hộp thoại đã nối + nhật ký (địa chỉ và mã là ví dụ bịa, không dùng thật)
  await p.evaluate(() => { GSClaude.state.server = 'https://geometry-claude.hoa-toan.workers.dev'; GSClaude.state.token = 'x7Kq2mP9vR4tY8wZ3nB6cD1f'; GSClaude.enable(); });
  for (let i = 0; i < 100 && (await p.evaluate(() => GSClaude.state.status)) !== 'on'; i++) await sleep(40);
  const call = (op, args) => p.evaluate(([o, a]) => __call(o, a), [op, args]);
  await call('history', { action: 'new' });
  await call('run', { commands: ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)'] });
  await call('facts_read', {}); await call('optimize', { apply: false }); await call('evaluate'); await call('tikz');
  await sleep(200);
  await p.setViewportSize({ width: 1000, height: 1250 });
  await p.evaluate(() => GSClaude.openDlg()); await sleep(300);
  await p.locator('#gsc').screenshot({ path: path.join(OUT, '02_hop_thoai_da_noi.png') });
  console.log('ok', OUT);
  await b.close();
})();
