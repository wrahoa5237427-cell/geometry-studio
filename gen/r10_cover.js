// Mỗi loại đối tượng: sinh mã TikZ của web rồi dựng bằng TZX; báo loại nào bộ dựng chưa hiểu
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CMDS = [
 'Segment(A,B)', 'Ray(A,B)', 'Vector(A,B)', 'Line(A,B)', 'Polyline(A,B,C)', 'Polygon(A,B,C)', 'Polygon(A,B,5)',
 'Circle(A,B)', 'Circle(A,2)', 'Circle(A,B,C)', 'Midpoint(A,B)', 'Center(Circle(A,B,C))',
 'PerpendicularLine(C,Line(A,B))', 'PerpendicularBisector(A,B)', 'AngleBisector(A,B,C)', 'Line(C,Line(A,B))',
 'Tangent(C,Circle(A,1))', 'Polar(C,Circle(A,B))', 'Semicircle(A,B)', 'CircularArc(A,B,C)', 'CircumcircularArc(A,B,C)',
 'CircularSector(A,B,C)', 'CircumcircularSector(A,B,C)', 'Ellipse(A,B,C)', 'Hyperbola(A,B,C)', 'Parabola(C,Line(A,B))',
 'Angle(A,B,C)', 'Distance(A,B)', 'Area(Polygon(A,B,C))', 'Slope(Line(A,B))',
 'Reflect(C,Line(A,B))', 'Reflect(C,A)', 'Rotate(C,60°,A)', 'Dilate(C,2,A)', 'Translate(C,Vector(A,B))',
 'Roots(f,-3,3)', 'Extremum(g,-3,3)', 'Slider(0,5,0.1)', 'u(x)=sin(x)', 'v(x)=x^2-2', 'w(x)=1/x', 'q(x)=abs(x)', 'r(x)=sqrt(x+3)', 't(x)=ln(x)', 's(x)=tan(x)', 'e(x)=exp(x)/3', 'd(x)=x^3-3x', 'a(x)=sin(x)/x',
 'Intersect(Line(A,B),Line(B,C))', 'Intersect(Circle(A,B),Line(B,C))', 'Conic(A,B,C,(0,0),(1,1))',
];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  const res = await p.evaluate(cmds => {
    const out = [];
    const s0 = snap();
    for (const axes of [0, 1]) for (const c of cmds) {
      load(s0);
      let made = null, err = null;
      try { if (/^(Roots|Extremum)/.test(c)) runInput('u(x)=x^3-3x'); made = runInput(c.replace(/\((f|g),/, '(u,')); } catch (e) { err = 'cmd: ' + e.message; }
      if (err) { if (!axes) out.push({ c, cmdErr: err }); continue; }
      recompute();
      const row = { c, axes };
      for (const wrap of ['tikz']) {
        try {
          TZ.axes = axes; TZ.grid = axes ? 'li' : 'none';
          const code = tzGenerate({ ...TZ, wrap });
          const r = TZX.render(code, { lm: window.__TZ_LM, docpt: 10 });
          row.ok = r.ok; if (!r.ok) { row.err = r.error; row.line = r.line; row.src = (code.split('\n')[r.line - 1] || '').trim().slice(0, 160); }
          if (r.warnings && r.warnings.length) row.warn = r.warnings.slice(0, 3);
          row.nodes = r.ok ? r.nodes.length : 0;
          row.hits = r.ok ? (r.svg.match(/class="tzhit"/g) || []).length : 0;
          row.lines = code.split('\n').length;
        } catch (e) { row.ok = false; row.err = 'EXC ' + e.message; }
      }
      out.push(row);
    }
    load(s0);
    return out;
  }, CMDS);
  const bad = res.filter(r => r.cmdErr || r.ok === false || r.warn);
  console.log('tổng', res.length, 'có vấn đề', bad.length);
  for (const r of bad) console.log(JSON.stringify(r));
  fs.writeFileSync(S + '/gen/r10_cover.out.json', JSON.stringify(res, null, 1));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
