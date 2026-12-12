// Đo bố cục ở nhiều cỡ màn hình: node gen/sizes.js <scratchpad> [light|dark] [module: plane|space|table]
const { chromium } = require('playwright');
const S = process.argv[2], scheme = process.argv[3] || 'light', mod = process.argv[4] || 'plane';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SIZES = [[1920, 1000], [1440, 900], [1366, 768], [1280, 720], [1180, 820], [1100, 800], [1024, 768], [900, 1000], [768, 1024], [412, 915], [390, 844], [360, 740]];
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: w < 500 ? 2 : 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: [400,500,700].map(x=>`@font-face{font-family:'Roboto';font-weight:${x};src:local('FreeSans${x===700?' Bold':''}'),local('FreeSans')}`).join('') }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(600);
    if (mod !== 'plane') { const m = await p.$$('#modules .mod'); await m[mod === 'space' ? 1 : 2].click(); await sleep(700); }
    const pre = mod === 'plane' ? '' : (mod === 'space' ? '#sstage ' : '#dstage ');
    const m = await p.evaluate(({ mod }) => {
      const R = s => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const st = mod === 'plane' ? R('#stage') : (mod === 'space' ? R('#sstage') : R('#dstage'));
      const dock = mod === 'plane' ? R('#toolbar') : (mod === 'space' ? R('#stoolbar') : R('#dtoolbar'));
      const cmd = mod === 'plane' ? R('#cmd .inrow') : (mod === 'space' ? R('#scmd .inrow') : null);
      return { st, dock, cmd, sw: document.documentElement.scrollWidth, iw: innerWidth };
    }, { mod });
    const issues = [];
    if (m.sw > m.iw + 1) issues.push('CUỘN NGANG ' + m.sw + '>' + m.iw);
    if (m.st && m.dock && (m.dock.l < m.st.l - 1 || m.dock.r > m.st.r + 1)) issues.push('dock tràn khỏi tờ giấy');
    if (m.st && m.cmd && (m.cmd.l < m.st.l - 1 || m.cmd.r > m.st.r + 1 || m.cmd.b > m.st.b + 1)) issues.push('thanh lệnh tràn khỏi tờ giấy');
    if (m.dock && m.cmd && !(m.dock.b <= m.cmd.t || m.cmd.b <= m.dock.t)) issues.push('dock chạm thanh lệnh');
    console.log(`${w}x${h} ${mod}: stage=${m.st && m.st.w}x${m.st && m.st.h} dock=${m.dock && (m.dock.w + 'x' + m.dock.h)} cmd=${m.cmd && (m.cmd.w + 'x' + m.cmd.h)} ${issues.length ? 'VẤN ĐỀ: ' + issues.join('; ') : 'ok'} ${errs.length ? 'ERR ' + errs.join('|') : ''}`);
    await p.screenshot({ path: S + `/shots2/sz-${mod}-${scheme}-${w}.png` });
    await ctx.close();
  }
  await b.close();
})();
