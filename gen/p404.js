const { chromium } = require('playwright');
const S = process.argv[2];
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light','dark']) {
    const p = await b.newPage({ viewport: { width: 1000, height: 640 }, colorScheme: scheme });
    await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
    await p.goto('file://' + S + '/build/geometry-studio-dist/404.html');
    await p.screenshot({ path: S + '/shots/p404-' + scheme + '.png' });
    await p.close();
  }
  await b.close();
})();
