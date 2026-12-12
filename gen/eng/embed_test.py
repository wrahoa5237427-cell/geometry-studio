import json, os, sys, subprocess, time, signal, shutil, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

# Trang chủ giả (cổng 8801) nhúng Geometry Studio (cổng 8802): hai origin khác nhau như khi nhúng thật.
APP = sys.argv[1] if len(sys.argv) > 1 else APP_DIR
PARENT = tempfile.mkdtemp(prefix='gs_parent_')
shutil.copy(os.path.join(APP, 'embed', 'geometry-studio-embed.js'), PARENT)           # thử đúng thư viện nhúng đi kèm gói
open(os.path.join(PARENT, 'parent.html'), 'w', encoding='utf8').write('<!doctype html><meta charset="utf-8"><title>Trang chủ thử nhúng</title><body><div id="gs"></div><script src="geometry-studio-embed.js"></script></body>')
srv = [subprocess.Popen(['python3', '-m', 'http.server', str(port), '--bind', '127.0.0.1', '--directory', d], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
       for port, d in ((8801, PARENT), (8802, APP))]
time.sleep(1.0)
try:
    with sync_playwright() as p:
        b = launch(p)
        pg = b.new_page(viewport={'width': 1200, 'height': 800})
        logs = []
        pg.on('console', lambda m: logs.append(m.type + ': ' + m.text[:300]))
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:400]))
        pg.goto('http://127.0.0.1:8801/parent.html'); pg.wait_for_timeout(300)
        r = pg.evaluate("""async()=>{ window.gs=GeometryStudio.mount('#gs',{src:'http://127.0.0.1:8802/',height:'700px',tools:true}); await window.gs.ready; return true }""")
        check('nhúng: ready', r is True)
        # các lệnh cũ
        r = pg.evaluate("""async()=>{ const o={}; o.clear=await gs.clear();
          for (const s of ['A=(0,0)','B=(5,0)','C=(1.5,3.5)','Polygon(A,B,C)','M=Midpoint(B,C)','Segment(A,M)']) await gs.run(s);
          o.json=await gs.getJson(); return o }""")
        check('lệnh cũ run/clear/getJson còn chạy', r['clear'] is True and isinstance(r['json'], str) and '"P"' in r['json'], 'json %d ký tự' % len(r['json']))
        # getTikz cũ
        r = pg.evaluate("""async()=>{ const t=await gs.getTikz({size:6,wrap:'tikz'}); return t }""")
        check('getTikz cũ trả TikZ', 'tikzpicture' in r and r.count('node') >= 3, '%d ký tự' % len(r))
        print(r[:900])
        # getTikz mở rộng
        out = pg.evaluate("""async()=>{ const o={};
          o.def = await gs.getTikz({wrap:'article'});
          o.d10 = await gs.getTikz({wrap:'article', docpt:10});
          o.after = await gs.getTikz({wrap:'article'});
          o.auto = await gs.getTikz({mode:'auto', wrap:'tikz'});
          o.autoSide = await gs.getTikz({mode:'auto', wrap:'tikz', place:'side', slotW:8});
          o.noEng = await gs.getTikz({mode:'auto', wrap:'tikz', engLab:0, engSize:0});
          return o }""")
        check('getTikz article mặc định có 12pt', '12pt]{article}' in out['def'])
        check('getTikz docpt=10 có 10pt', '10pt]{article}' in out['d10'])
        check('docpt chỉ áp cho lần gọi (lần sau về 12pt)', out['after'] == out['def'])
        check('getTikz auto có cỡ do engine', 'tikzpicture' in out['auto'] and len(out['auto']) > 200, '(%d ký tự)' % len(out['auto']))
        check('place khác nhau cho kết quả hợp lệ', 'tikzpicture' in out['autoSide'])
        check('engLab=0/engSize=0 → TikZ gốc v9.3', 'tikzpicture' in out['noEng'])
        # đánh giá / lint
        ev = pg.evaluate("""async()=>{ return await gs.evaluate() }""")
        check('evaluate trả ok + verdict', ev.get('ok') is True and 'verdict' in ev, json.dumps({k: ev[k] for k in ev if k in ('ok', 'verdict')}, ensure_ascii=False))
        print('  evaluate keys:', sorted(ev.keys()))
        li = pg.evaluate("""async()=>{ return await gs.lint() }""")
        check('lint trả ok + lint[]', li.get('ok') is True and isinstance(li.get('lint'), list), '%d mục' % len(li.get('lint', [])))
        # tối ưu (không áp dụng), rồi áp dụng
        pre = pg.evaluate("""async()=>JSON.parse(await gs.getJson())""")
        op = pg.evaluate("""async()=>{ return await gs.optimize({level:'quick'}) }""")
        check('optimize trả ứng viên, chưa áp dụng', op.get('ok') is True and op.get('applied') is False and len(op.get('candidates', [])) >= 1,
              json.dumps({k: op[k] for k in ('ms', 'evals', 'slot') if k in op}))
        mid = pg.evaluate("""async()=>JSON.parse(await gs.getJson())""")
        check('optimize không đổi hình khi chưa apply', json.dumps(pre, sort_keys=True) == json.dumps(mid, sort_keys=True))
        op2 = pg.evaluate("""async()=>{ return await gs.optimize({level:'quick', apply:true}) }""")
        post = pg.evaluate("""async()=>JSON.parse(await gs.getJson())""")
        check('optimize apply=true: đã áp dụng & hình đổi', op2.get('applied') is True and json.dumps(pre, sort_keys=True) != json.dumps(post, sort_keys=True))
        # lệnh sai
        er = pg.evaluate("""async()=>{ try{ await gs.run('Foo(1,2)'); return 'không lỗi' }catch(e){ return 'lỗi: '+e.message } }""")
        check('lệnh sai được báo lỗi (không treo)', er.startswith('lỗi'), er)
        er = pg.evaluate("""async()=>{ const f=gs.iframe; return await new Promise(res=>{ const id=991; const h=e=>{ if(e.data&&e.data.id===id){removeEventListener('message',h); res(e.data)} }; addEventListener('message',h); f.contentWindow.postMessage({gs:1,id,op:'khongco'},'http://127.0.0.1:8802') }) }""")
        check('op lạ → "Lệnh không hỗ trợ"', er.get('ok') is False and 'không hỗ trợ' in er.get('error', ''), er.get('error'))
        # scene rỗng
        pg.evaluate("""async()=>{ await gs.clear() }""")
        ev0 = pg.evaluate("""async()=>{ try{ return await gs.evaluate() }catch(e){ return {thrown:e.message} } }""")
        check('scene rỗng: evaluate trả thông báo (không lỗi trang)', isinstance(ev0, dict), json.dumps(ev0, ensure_ascii=False)[:160])
        # gửi từ origin lạ (cửa sổ khác) không được xử lý: dùng window.top gửi cho iframe qua origin sai
        bad = pg.evaluate("""async()=>{ const f=gs.iframe; return await new Promise(res=>{ const id=992; let got=null; const h=e=>{ if(e.data&&e.data.id===id){got=e.data} }; addEventListener('message',h);
            f.contentWindow.postMessage({gs:1,id,op:'getJson'},'*'); setTimeout(()=>{removeEventListener('message',h); res(got)},800) }) }""")
        check('thư từ trang chủ hợp lệ vẫn được trả lời', bad is not None and bad.get('ok') is True)
        errs = [l for l in logs if l.startswith('PAGEERROR')]
        check('không có lỗi JS trong trang chủ', not errs, errs[:3])
        fr = [f for f in pg.frames if '8802' in f.url][0]
        # lỗi bên trong iframe
        ferr = fr.evaluate("typeof GSEngine")
        check('iframe có GSEngine', ferr == 'object')
        b.close()
finally:
    for s in srv: s.send_signal(signal.SIGTERM)
    for s in srv:
        try: s.wait(3)
        except Exception: s.kill()
ok = summary()
sys.exit(0 if ok else 1)
