const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport:{width:1600,height:900} });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType:'text/css', body:'' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://'+S+'/build/geometry-studio-dist/index.html'); await sleep(500);
  const mods = await p.$$('#modules .mod');
  for (const [i,l] of [[0,'plane'],[1,'space'],[2,'table']]) {
    await mods[i].click(); await sleep(400);
    const r = await p.evaluate(() => [...document.querySelectorAll('input,select,textarea,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).visibility!=='hidden'}).map(e=>({t:e.tagName+(e.id?'#'+e.id:''),fs:parseFloat(getComputedStyle(e).fontSize),h:Math.round(e.getBoundingClientRect().height),w:Math.round(e.getBoundingClientRect().width),ty:e.type||''})).filter(x=>x.fs<14 && !['checkbox','radio','range'].includes(x.ty)));
    console.log(l, 'controls <14px:', JSON.stringify(r));
    const small = await p.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]),select,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&r.height<32&&getComputedStyle(e).visibility!=='hidden'}).map(e=>`${e.tagName}${e.id?'#'+e.id:''}.${(e.className||'').toString().split(' ')[0]} h=${Math.round(e.getBoundingClientRect().height)}`));
    console.log(l, 'controls <32px high:', JSON.stringify(small.slice(0,10)));
  }
  await b.close();
})();
