const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const IN = ['u(x)=x^2-3*x+2', 'v(x)=sin(x)/x', 'w(x)=sqrt(x+1)/(x-1)', 'r(x)=(x^3+2*x^2-5)/(x^2+1)^2', 'f(x)=1/2*x+3', 'f(x)=-x/2', 'f(x)=x^(1/2)', 'f(x)=2^(-x)',
 'f(x)=exp(x)/3', 'f(x)=sin(x)^2+cos(x)^2', 'f(x)=abs(x-1)', 'f(x)=2*pi*3^2', 'f(x)=(x+1)/(x-1)/(x+2)', 'f(x)=1/x+1/(x+1)', 'f(x)=ln(x)/x^2', 'f(x)=tan(x)', 'f(x)=3*x*sin(x)',
 'f(x)=(1+x)^3', 'f(x)=x^2/(1+x^2)', 'a<=b', 'x^2+y^2=4', 'f(x)=2*x^-1', 'f(x)=x^2^3', 'f(x)=atan(x)', 'f(x)=1.5e-3*x', 'f(x)=sqrt(x^2+1)', 'f(x)=floor(x)+ceil(x)', 'f(x)=a*b', 'f(x)=x*2', 'f(x)=2*3', 'f(x)=theta*x', 'f(x)=(x)(x+1)', 'f(x)=30°', 'x_1+x2', 'f(x)=max(x,2)', 'f(x)=(1/2)^x', 'f(x)=x/(x^2+1)', 'f(x)=cbrt(x)', '(1;2)', 'f(x)=x^3-3*x/(2*x+1)'];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  const res = await p.evaluate(inp => inp.map(s => { const t = texOf(s); let err = null; try { katex.renderToString(t, { output: 'html', throwOnError: true, strict: false }) } catch (e) { err = e.message } return { s, t, err } }), IN);
  for (const r of res) console.log((r.err ? 'ERR ' : 'ok  ') + r.s.padEnd(32) + ' → ' + r.t + (r.err ? '   !! ' + r.err : ''));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
