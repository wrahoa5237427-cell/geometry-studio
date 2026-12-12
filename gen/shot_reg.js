const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  const scene = js => p.evaluate(js => { objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel'); (new Function(js))(); recompute(); commit() }, js);
  const fit = async () => { await p.evaluate(() => { const b = document.querySelector('#fsFit'); if (b) b.click() }); await sleep(300) };
  const shot = async name => { const h = await p.evaluateHandle(() => cv); await h.asElement().screenshot({ path: S + '/shots/reg-' + name + '.png' }) };
  // 1) hình có nhiều miền: giao hai đường tròn + hiệu (trăng khuyết) + hiệu của hình vuông trừ bốn quạt
  await scene(`const hp=(q,h)=>{const o=mk('P',q);if(h)o.s.sh=0;return o.id};
    const c1=mk('Circ',[hp([-5,1]),hp([-3,1])]),c2=mk('Circ',[hp([-3.6,1.4]),hp([-1.6,1.4])]);mk('RegOp',[c1.id,c2.id],{op:'i',fc:'#cc3333',fo:.35});
    const d1=mk('Circ',[hp([1.5,1]),hp([3.5,1])]),d2=mk('Circ',[hp([2.8,1.3]),hp([4.4,1.3])]);mk('RegOp',[d1.id,d2.id],{op:'d',fc:'#2266aa',fo:.4});
    const sq=mk('Poly',[hp([-4,-5]),hp([0,-5]),hp([0,-1]),hp([-4,-1])]),sc=[[[-4,-5],[-2,-5],[-4,-3]],[[0,-5],[0,-3],[-2,-5]],[[0,-1],[-2,-1],[0,-3]],[[-4,-1],[-4,-3],[-2,-1]]].map(([o,b,c])=>mk('SectC',[hp(o),hp(b,1),hp(c,1)]));mk('RegOp',[sq.id,...sc.map(s=>s.id)],{op:'d',fc:'#aa6600',fo:.35});
    const cs=[[3,-3.2],[4.6,-3.2],[3.8,-1.8]].map(c=>mk('Circ',[hp(c),hp([c[0]+1.3,c[1]])]));mk('RegOp',cs.map(c=>c.id),{op:'x',fc:'#118899',fo:.35});`);
  await fit(); await shot('multi');
  // 2) đang chọn một miền: viền sáng, bảng thuộc tính
  await p.evaluate(() => { const r = objs.filter(o => o.t === 'RegOp')[1]; sel = r.id; msSet([r.id]); refresh() }); await sleep(250);
  await p.screenshot({ path: S + '/shots/reg-props.png' });
  // 3) menu chuột phải khi chọn hai đường tròn
  await p.evaluate(() => { const cs = objs.filter(o => o.t === 'Circ').slice(0, 2); msSet(cs.map(o => o.id)); refresh() });
  const o = await p.evaluate(() => { const b = cv.getBoundingClientRect(), c = objs.find(o => o.t === 'Circ'), v = G.view; return [b.left + v.ox + (c.v.c[0]) * v.s, b.top + v.oy - (c.v.c[1] + c.v.r) * v.s] });
  await p.mouse.click(o[0], o[1], { button: 'right' }); await sleep(250);
  await p.screenshot({ path: S + '/shots/reg-menu.png' });
  await p.evaluate(() => { document.querySelector('#cm').style.display = 'none' });
  // 4) thư viện, mục Tô miền
  await p.evaluate(() => { msSet([]); sel = null; refresh() });
  const lb = await p.$('#libBtn, [data-lib], #btnLib, button[title*="Thư viện"]'); if (lb) { await lb.click(); await sleep(400) }
  await p.screenshot({ path: S + '/shots/reg-lib.png' });
  await b.close();
})();
