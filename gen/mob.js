const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const [w,h,n,dsf] of [[390,844,'m390',1],[360,740,'m360',1],[768,1024,'m768',1]]) {
    const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:dsf, hasTouch:true, isMobile:w<500 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType:'text/css', body:[400,500,700].map(x=>`@font-face{font-family:'Roboto';font-weight:${x};src:local('FreeSans${x===700?' Bold':''}'),local('FreeSans')}`).join('') }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
    await p.goto('file://'+S+'/build/geometry-studio-dist/index.html'); await sleep(700);
    for (const c of ['A=(-10,-1.5)','B=(3,-1.5)','C=(-6.7,4.4)','Polygon(A,B,C)']) { await p.fill('#ain', c); await p.press('#ain','Enter'); await sleep(60); }
    await p.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
    await p.screenshot({ path: S+`/shots/${n}-top.png` });
    const tgs = await p.$$('.tg'); await tgs[4].click(); await sleep(300);
    await p.screenshot({ path: S+`/shots/${n}-popup.png` });
    // overflow check
    const ov = await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
    const mo=await p.evaluate(()=>{const m=document.querySelector('#modules');return {sw:m.scrollWidth,cw:m.clientWidth}});console.log(n, JSON.stringify(ov), JSON.stringify(mo), errs);
    await ctx.close();
  }
  await b.close();
})();
