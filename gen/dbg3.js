const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(600);
  const m = await p.$$('#modules .mod'); await m[2].click(); await sleep(600);
  const r = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#dleft .i-btn, #dright .i-btn, #right .i-btn').forEach(bt => {
      const par = bt.parentElement, rg = document.createRange(); rg.selectNodeContents(par);
      // chỉ lấy phần chữ: tìm text node đầu
      const tn = [...par.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
      let tr = null; if (tn) { const r2 = document.createRange(); r2.selectNodeContents(tn); const rr = r2.getBoundingClientRect(); tr = { cy: rr.top + rr.height / 2, h: rr.height }; }
      const br = bt.getBoundingClientRect();
      out.push({ parent: par.tagName + '.' + par.className, text: tn && tn.textContent.trim().slice(0, 20), textCy: tr && Math.round(tr.cy * 10) / 10, btnCy: Math.round((br.top + br.height / 2) * 10) / 10, disp: getComputedStyle(par).display, ai: getComputedStyle(par).alignItems });
    });
    return out;
  });
  console.log(r.map(x => JSON.stringify(x)).join('\n'));
  await b.close();
})();
