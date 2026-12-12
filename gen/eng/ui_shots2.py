import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
outdir = os.path.join(HERE, 'shots'); os.makedirs(outdir, exist_ok=True)
P = Page(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL, 1400, 900)
pg = P.pg
P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
print(P.scene(['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'D=(5,5)', 'E=(0.05,0.03)', 'F=(3,0.04)', 'G=(8,0)', 'H=(8.08,0.05)', 'Segment(G,H)', 'I=(1,1)', 'J=(1.03,1.02)', 'Segment(A,I)']))
pg.wait_for_timeout(300)
pg.click('#gsbEval'); pg.wait_for_selector('#gsb[open] .gsb-sum', timeout=30000); pg.wait_for_timeout(500)
pg.screenshot(path=outdir + '/06_eval_long.png')
n1 = pg.evaluate("document.querySelectorAll('#gsb .gsb-lint:not([hidden]) li').length")
pg.click('#gsb [data-a=more]'); pg.wait_for_timeout(200)
n2 = pg.evaluate("document.querySelectorAll('#gsb .gsb-lint:not([hidden]) li').length")
print('mục hiện lúc đầu:', n1, '→ sau "Xem thêm":', n2, '| nút còn lại:', pg.evaluate("!!document.querySelector('#gsb [data-a=more]')"))
pg.screenshot(path=outdir + '/07_eval_long_more.png')
# nút "Chọn trên hình"
pg.click('#gsb .gsb-lint li button[data-a=select]'); pg.wait_for_timeout(300)
print('dialog đóng sau Chọn trên hình:', not pg.evaluate("document.querySelector('#gsb').open"), '| số điểm đang chọn:', pg.evaluate("typeof MS!=='undefined'&&MS.s?MS.s.size:'?'"))
# giao diện tối + điện thoại
pg.evaluate("()=>{document.documentElement.dataset.theme='dark'}")
pg.set_viewport_size({'width': 420, 'height': 820}); pg.wait_for_timeout(400)
pg.click('#gsbEval'); pg.wait_for_selector('#gsb[open] .gsb-sum', timeout=30000); pg.wait_for_timeout(500)
pg.screenshot(path=outdir + '/08_eval_dark_mobile.png')
pg.click('#gsb [data-a=close]'); pg.wait_for_timeout(200)
print('errors:', P.errors())
P.close()
