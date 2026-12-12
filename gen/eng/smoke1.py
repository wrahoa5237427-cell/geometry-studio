import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
with sync_playwright() as p:
    b = launch(p)
    pg = b.new_page(viewport={'width': 1300, 'height': 850})
    logs = []
    pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]))
    pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:400]))
    pg.goto(URL); pg.wait_for_timeout(1200)
    print('GSEngine:', pg.evaluate("typeof GSEngine"), '| installed:', pg.evaluate("!!(window.GSEngine&&GSEngine.installed)"))
    print('buttons:', pg.evaluate("[!!document.querySelector('#gsbBtn'), !!document.querySelector('#gsbEval'), !!document.querySelector('#gsb')]"))
    res = pg.evaluate("""()=>{const out=[];for(const s of ['A=(0,0)','B=(5,0)','C=(1.5,3.5)','Polygon(A,B,C)','M=Midpoint(B,C)','Segment(A,M)']){try{runInput(s);recompute();out.push('ok '+s)}catch(e){out.push('ERR '+s+': '+e.message)}}commit();return out}""")
    print(res)
    print('objs:', pg.evaluate("objs.map(o=>o.id+':'+o.t+':'+(o.n||'')+':'+JSON.stringify(o.a)).join(' | ')"))
    print('supported:', pg.evaluate("JSON.stringify(GSEngine.supported())"))
    print('docpt/font:', pg.evaluate("JSON.stringify({docpt:TZ.docpt,place:TZ.place,fi:GSEngine.fontInfo(),small:TZ_NAMED.small})"))
    tk = pg.evaluate("tikz2({wrap:'tikz'})")
    print('--- tikz2 (có engine nhãn) ---'); print(tk[:1800])
    print('--- tikz2 gốc ---'); print(pg.evaluate("GSEngine.ORIG.tikz2({wrap:'tikz'})")[:1800])
    print('LOGS:', *logs[:20], sep='\n  ')
    b.close()
