"""Chụp giao diện mô-đun "Kết nối Claude": nút trên thanh đầu trang, hộp thoại (tắt / đang nối / đã nối / lỗi / có nhật ký), viên thuốc "Claude đang làm việc", sáng + tối.
   python3 shots_ui.py <web v9.5> <thư mục ảnh ra>"""
import sys, os, time, threading
from e2e_lib import stack, wait_for

WEB, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
run = lambda pg, code: pg.evaluate('(()=>{' + code + ';return 0})()')
st = lambda pg: pg.evaluate("GSClaude.state.status")


def shot_dialog(pg, path):
    el = pg.query_selector('#gsc')
    el.screenshot(path=path)


def theme(pg, name):
    run(pg, "document.documentElement.setAttribute('data-theme','%s')" % name)
    time.sleep(0.25)


# ---- 1) chưa bật + 4) lỗi ALLOWED_ORIGINS
with stack(WEB, allowed='http://example.invalid') as S:
    pg = S.newpage(preconnect=False)
    pg.screenshot(path=os.path.join(OUT, 'ui_00_trang_chua_bat.png'))
    pg.screenshot(path=os.path.join(OUT, 'ui_01_thanh_dau_trang.png'), clip={'x': 700, 'y': 0, 'width': 660, 'height': 64})
    run(pg, "GSClaude.openDlg()"); time.sleep(0.3)
    shot_dialog(pg, os.path.join(OUT, 'ui_02_hop_thoai_chua_bat.png'))
    theme(pg, 'dark'); shot_dialog(pg, os.path.join(OUT, 'ui_03_hop_thoai_chua_bat_toi.png')); theme(pg, 'light')
    run(pg, "document.querySelector('#gsc [data-c=close]').click()")
    pg2 = S.newpage()  # có sẵn địa chỉ → bị từ chối
    wait_for(lambda: 'ALLOWED_ORIGINS' in (pg2.evaluate("GSClaude.state.error") or ''), timeout=20, what='lỗi')
    run(pg2, "GSClaude.openDlg()"); time.sleep(0.4)
    shot_dialog(pg2, os.path.join(OUT, 'ui_04_hop_thoai_loi_ket_noi.png'))

# ---- 2) đã nối + nhật ký + viên thuốc bận
with stack(WEB) as S:
    pg = S.newpage(); wait_for(lambda: st(pg) == 'on', what='nối')
    m = S.mcp(); m.start()
    m.call('gs_history', {'action': 'new'})
    r = m.call('gs_draw_figure', {'title': 'Bài 1', 'commands': ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)', 'gA=Angle(B,A,C)', 'gH=Angle(A,H,B)'], 'hide': ['a', 'h'], 'styles': [{'names': ['dAH'], 'set': {'role': 'them'}}], 'optimize_options': {'shape': False}, 'include_preview': False})
    assert r.json['ok'], r.text[:300]
    m.call('gs_run', {'commands': ['Segmnt(A,B)']})     # một lệnh sai để nhật ký có dòng ✗
    m.call('gs_evaluate')
    pg.screenshot(path=os.path.join(OUT, 'ui_05_trang_sau_khi_claude_ve.png'))
    run(pg, "GSClaude.openDlg()"); time.sleep(0.4)
    shot_dialog(pg, os.path.join(OUT, 'ui_06_hop_thoai_da_noi_nhat_ky.png'))
    theme(pg, 'dark'); shot_dialog(pg, os.path.join(OUT, 'ui_07_hop_thoai_da_noi_toi.png'))
    run(pg, "document.querySelector('#gsc [data-c=close]').click()")
    pg.screenshot(path=os.path.join(OUT, 'ui_08_trang_toi.png')); theme(pg, 'light')
    # viên thuốc "Claude đang làm việc": thao tác chậm giả lập
    run(pg, "window.__o = GSClaude.ops.optimize; GSClaude.ops.optimize = () => new Promise(r => setTimeout(() => r({ ok: true }), 2500))")
    th = threading.Thread(target=lambda: m.call('gs_optimize', {'apply': False})); th.start()
    wait_for(lambda: pg.evaluate("GSClaude.state.busy") == 1, what='bận'); time.sleep(0.5)
    pg.screenshot(path=os.path.join(OUT, 'ui_09_claude_dang_lam_viec.png'))
    th.join()

print('xong:', sorted(os.listdir(OUT)))
