// Ảnh 05, 06, 07 cho docs/HUONG_DAN_V14.4.md: ba tab Soi fact trên hình mẫu (tam giác vuông + đường cao)
// Chạy: NODE_PATH=$(npm root -g) node e2e/shots_docs_fact.js <thư mục ảnh ra> [thư mục web dựng]
// Mặc định: ảnh ra = docs/anh, web = build/geometry-studio-dist.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs', 'anh'));
const DIST = path.resolve(process.argv[3] || path.join(ROOT, 'build', 'geometry-studio-dist'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1.5 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(async () => {
    await GSClaude.ops.history({ action: 'new' });
    await GSClaude.ops.run({ commands: ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)', 'gA=Angle(B,A,C)', 'gH=Angle(A,H,B)'] });
    for (const n of ['a', 'h']) { const o = objs.find(q => q.n === n); if (o) o.hide = true; }
    recompute(); refresh();
  });
  await p.evaluate(() => GSFactsApp.openDlg('read')); await sleep(250);
  await p.click('#gsf [data-f=read]'); await sleep(1500);
  await p.locator('#gsf').screenshot({ path: path.join(OUT, '05_soi_fact_doc_hinh.png') });
  await p.click('#gsf-tab-claims'); await sleep(150);
  await p.fill('#gsf-claims', 'Tam giác ABC vuông tại A\nA, H, B thẳng hàng\nAH vuông góc BC\nH nằm giữa B và C\neq AH^2 = BH*HC\nquad A B H C');
  await p.click('#gsf [data-f=check]'); await sleep(2000);
  await p.locator('#gsf').screenshot({ path: path.join(OUT, '06_soi_fact_kiem_khang_dinh.png') });
  await p.click('#gsf-tab-sol'); await sleep(150);
  await p.fill('#gsf-sol', 'Vì tam giác ABC vuông tại A nên AH vuông góc BC với H thuộc BC. Do H nằm giữa B và C nên BH + HC = BC. Ta có tam giác HBA đồng dạng tam giác ABC. Mặt khác A, H, B thẳng hàng nên AH song song AB.');
  await p.click('#gsf [data-f=solve]'); await sleep(2000);
  await p.locator('#gsf').screenshot({ path: path.join(OUT, '07_soi_fact_kiem_loi_giai.png') });
  await b.close();
  console.log('ok', OUT);
})();
