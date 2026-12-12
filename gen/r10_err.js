const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wrap = body => '\\begin{tikzpicture}[x=1cm,y=1cm]\n' + body + '\n\\end{tikzpicture}\n';
const CASES = {
  typo: '\\draw (0,0) -- (1,1);\n\\fildraw (0,0) circle (1pt);',
  pgfmath: '\\pgfmathsetmacro{\\a}{2}\n\\draw (0,0) -- (1,1);',
  unknownNode: '\\draw (0,0) -- (Z);',
  unbalanced: '\\node at (0,0) {$A$;\n\\draw (0,0) -- (1,1);',
  nosemi: '\\draw (0,0) -- (1,1)\n\\draw (1,1) -- (2,0);',
  axisEnv: '\\begin{axis}\n\\draw (0,0) -- (1,1);\n\\end{axis}',
  rounded: '\\draw[rounded corners] (0,0) -- (1,1) -- (2,0);',
  colour: '\\draw[colour=red] (0,0) -- (1,1);',
  mix: '\\draw[red!50!blue, thick] (0,0) -- (1,1);',
  rect: '\\draw (0,0) rectangle (2,1);\n\\draw (0,0) -- (1,1) -- cycle;',
  fe1: '\\foreach \\x in {0,1,2} {\\draw (\\x,0) -- (\\x,1);}',
  fe2: '\\foreach \\x in {0,1,2} \\draw (\\x,0) -- (\\x,1);',
  fe3: '\\foreach \\x in {0,...,3} {\\draw (\\x,0) -- (\\x,1);}',
  fe4: '\\foreach \\x/\\y in {0/1,1/2} {\\draw (\\x,0) -- (\\x,\\y);}',
  grid: '\\draw[step=0.5, gray, very thin] (0,0) grid (2,2);',
  ctrl: '\\draw (0,0) .. controls (1,1) and (2,1) .. (3,0);',
  plot: '\\draw[domain=0:3, smooth, variable=\\x] plot (\\x, {sin(\\x r)});',
  arc: '\\draw (1,0) arc (0:90:1);',
  dash: '\\draw[dashed] (0,0) -- (2,0); \\draw[dotted] (0,1) -- (2,1);',
  arrows: '\\draw[->] (0,0) -- (1,0); \\draw[<->] (0,1) -- (1,1); \\draw[-stealth] (0,2) -- (1,2);',
  fillopt: '\\fill[blue!20] (0,0) -- (1,0) -- (0,1) -- cycle;',
  cs: '\\draw (0,0) -- ++(1,1) -- +(1,0);\\draw (0,0) -- (30:2);',
  nodeopts: '\\node[draw, circle, inner sep=2pt, fill=yellow!30] at (1,1) {$x^2$};',
  anch: '\\node[anchor=south west] at (1,1) {B};',
  below: '\\node[below right=2pt] at (1,1) {$C$};',
  calc: '\\draw (0,0) -- ($(1,1)!0.5!(2,0)$);',
  txtbf: '\\node at (0,0) {\\textbf{Hello} world};',
  mathcal: '\\node at (0,0) {$\\mathcal{A}\\cup\\mathbb{R}$};',
  frac: '\\node at (0,0) {$\\frac{a}{b}+\\sqrt{2}$};',
};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  const res = await p.evaluate(cases => {
    const out = {};
    for (const [k, body] of Object.entries(cases)) {
      const code = '\\begin{tikzpicture}[x=1cm,y=1cm]\n' + body + '\n\\end{tikzpicture}\n';
      const r = TZX.render(code, {});
      out[k] = r.ok ? { ok: 1, w: +r.w.toFixed(1), h: +r.h.toFixed(1), warn: r.warnings } : { err: r.error, line: r.line };
    }
    return out;
  }, CASES);
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(12), JSON.stringify(v).slice(0, 250));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
