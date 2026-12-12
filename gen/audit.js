const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport:{width:1600,height:900} });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType:'text/css', body:[400,500,700].map(x=>`@font-face{font-family:'Roboto';font-weight:${x};src:local('FreeSans${x===700?' Bold':''}'),local('FreeSans')}`).join('') }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+S+'/build/geometry-studio-dist/index.html'); await sleep(600);
  for (const c of ['A=(-10,-1.5)','B=(3,-1.5)','C=(-6.7,4.4)','Polygon(A,B,C)','k=Circle(A,3)','a=Slider(0,5,1)']) { await p.fill('#ain', c); await p.press('#ain','Enter'); await sleep(60); }
  const scan = async (label) => {
    const r = await p.evaluate(() => {
      const out = [], emoji = [];
      const re = /[←-⇿☀-➿\u{1F300}-\u{1FAFF}⬀-⯿]/u;
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const t = w.currentNode, txt = t.nodeValue.trim(); if (!txt) continue;
        const el = t.parentElement; if (!el || el.closest('svg') || el.closest('script,style,math')) continue;
        const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
        if (cs.visibility==='hidden'||cs.display==='none'||r.width===0||r.height===0) continue;
        if (r.width<=1) continue; // .vh
        const fs = parseFloat(cs.fontSize);
        if (fs < 14) out.push(`${fs}px <${el.tagName.toLowerCase()}${el.id?'#'+el.id:''}${el.className&&typeof el.className==='string'?'.'+el.className.split(' ')[0]:''}> "${txt.slice(0,30)}"`);
        if (re.test(txt)) emoji.push(txt.slice(0,30));
      }
      // math (MathML) cũng kiểm
      document.querySelectorAll('math').forEach(m=>{const fs=parseFloat(getComputedStyle(m).fontSize); if(fs<14&&m.getBoundingClientRect().width>1) out.push(`math ${fs}px`)});
      return {out, emoji};
    });
    console.log(label.padEnd(12), r.out.length? 'UNDER14: '+JSON.stringify(r.out.slice(0,8)) : 'ok ≥14px', r.emoji.length?'GLYPH:'+JSON.stringify(r.emoji):'');
  };
  await scan('plane');
  const rows = await p.$$('.ar'); await rows[3].click(); await sleep(200); await scan('select');
  const tgs = await p.$$('.tg'); await tgs[2].click(); await sleep(200); await scan('popup'); await p.keyboard.press('Escape'); await p.mouse.click(900,700);
  await p.click('#akb'); await sleep(200); await scan('keyboard'); await p.click('#akb');
  const ib = await p.$('.i-btn'); if (ib) { await ib.click(); await sleep(200); await scan('help'); await p.keyboard.press('Escape'); await p.mouse.click(900,700); }
  await p.click('#exportBtn'); await sleep(500); await scan('tz dialog'); await p.keyboard.press('Escape'); await sleep(200);
  const mods = await p.$$('#modules .mod');
  await mods[1].click(); await sleep(500); await scan('space');
  await mods[2].click(); await sleep(500); await scan('table');
  await p.click('[data-dm],#dtoolbar button:nth-of-type(2)').catch(()=>{}); await sleep(300); await scan('table-sign');
  await p.emulateMedia({colorScheme:'dark'}); await sleep(200); await scan('dark');
  console.log('console/page errors:', JSON.stringify(errs));
  await b.close();
})();
