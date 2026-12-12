import json, os, sys, subprocess, time, signal, shutil, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
APP = APP_DIR; HERE_SERVER = os.path.join(HERE, 'slow_server.py')
PARENT = tempfile.mkdtemp(prefix='gs_parent_')
shutil.copy(os.path.join(APP, 'embed', 'geometry-studio-embed.js'), PARENT)
open(os.path.join(PARENT, 'parent.html'), 'w', encoding='utf8').write('<!doctype html><meta charset="utf-8"><title>Trang chủ thử nhúng</title><body><div id="gs"></div><script src="geometry-studio-embed.js"></script></body>')

def run_case(mode, delay=2.0):
    srv = [subprocess.Popen(['python3', '-m', 'http.server', '8801', '--bind', '127.0.0.1', '--directory', PARENT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL),
           subprocess.Popen(['python3', HERE_SERVER, '8802', APP, mode, str(delay)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)]
    time.sleep(1.0)
    try:
        with sync_playwright() as p:
            b = launch(p)
            pg = b.new_page(viewport={'width': 1200, 'height': 800})
            logs = []
            pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:300]))
            pg.goto('http://127.0.0.1:8801/parent.html'); pg.wait_for_timeout(200)
            t0 = time.time()
            r = pg.evaluate("""async()=>{ const t0=performance.now(); window.gs=GeometryStudio.mount('#gs',{src:'http://127.0.0.1:8802/',height:'600px',timeout:30000}); await gs.ready; const tReady=performance.now()-t0;
               const o={tReady:Math.round(tReady)};
               // thêm hình rồi hỏi ngay (engine có thể chưa nạp xong)
               const runs=Promise.all(['A=(0,0)','B=(5,0)','C=(1.5,3.5)','Polygon(A,B,C)'].map((s,i)=>gs.run(s)));
               o.pRun=await runs.then(()=>true,e=>String(e));
               const t1=performance.now();
               try{ o.tikz10 = await gs.getTikz({wrap:'article', docpt:10}); }catch(e){ o.tikzErr=String(e) }
               o.tTikz=Math.round(performance.now()-t1);
               try{ o.ev = await gs.evaluate(); }catch(e){ o.evErr=String(e.message||e) }
               return o }""")
            has_eng = pg.frames[-1].evaluate("typeof GSEngine") if len(pg.frames) > 1 else None
            r['hasEngine'] = has_eng
            r['err'] = logs
            b.close()
            return r
    finally:
        for s in srv: s.send_signal(signal.SIGTERM)
        for s in srv:
            try: s.wait(3)
            except Exception: s.kill()

# 1) engine nạp chậm (3 giây): getTikz gọi ngay sau 'ready' phải chờ và vẫn có [10pt]
r = run_case('delay', 3.0)
print({k: (v if k not in ('tikz10', 'ev') else (str(v)[:60] + '…')) for k, v in r.items()})
check('engine nạp chậm: getTikz đến sớm vẫn được engine xử lý ([10pt])', '10pt]{article}' in r.get('tikz10', ''), 'đợi %s ms' % r.get('tTikz'))
check('engine nạp chậm: evaluate trả kết quả', isinstance(r.get('ev'), dict) and r['ev'].get('ok') is True, r.get('evErr'))
check('engine nạp chậm: không lỗi JS', not r['err'])
# 2) thiếu tệp engine: sau ~10 giây trả lại cho bộ xử lý cũ → getTikz vẫn chạy kiểu v9.3
t0 = time.time(); r = run_case('missing')
dt = time.time() - t0
print({k: (v if k not in ('tikz10', 'ev') else (str(v)[:60] + '…')) for k, v in r.items()}, 'tổng %.1fs' % dt)
check('thiếu tệp engine: getTikz vẫn trả TikZ (kiểu v9.3)', 'tikzpicture' in r.get('tikz10', ''), r.get('tikzErr'))
check('thiếu tệp engine: evaluate báo "Lệnh không hỗ trợ" (không treo)', 'không hỗ trợ' in str(r.get('evErr', '')), r.get('evErr'))
check('thiếu tệp engine: không có GSEngine', r.get('hasEngine') in ('undefined', None))
ok = summary(); sys.exit(0 if ok else 1)
