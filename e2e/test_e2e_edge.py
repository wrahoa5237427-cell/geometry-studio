"""Thử đầu-cuối 3 (tình huống biên): chốt chặn thời gian, trang treo, mất kết nối giữa chừng, mất "pong", trình duyệt bị từ chối (ALLOWED_ORIGINS),
chọn tab theo trạng thái hiện/ẩn, dán nguyên địa chỉ MCP vào hộp thoại, Tạo mã mới.
   python3 test_e2e_edge.py <thư mục web v9.5>"""
import sys, json, os, threading, time
from e2e_lib import stack, Checks, wait_for, new_token

WEB = sys.argv[1]
C = Checks('e2e_edge')
st = lambda pg: pg.evaluate("GSClaude.state.status")
run = lambda pg, code: pg.evaluate('(()=>{' + code + ';return 0})()')    # Playwright GỌI hàm nếu biểu thức trả về hàm → luôn bọc để trả 0


def connect(S, **kw):
    pg = S.newpage(**kw)
    wait_for(lambda: st(pg) == 'on', what='kết nối')
    return pg


def in_thread(fn):
    box = {}
    def run():
        try: box['v'] = fn()
        except Exception as e: box['e'] = e
    t = threading.Thread(target=run); t.start()
    return t, box


# ---------------------------------------------------------------- A. trang tự ngắt thao tác treo (hạn của trang < hạn của máy chủ)
print('--- A. chốt chặn của trang')
with stack(WEB) as S:
    pg = connect(S); m = S.mcp(); m.start()
    run(pg, "GSClaude.state.limitScale = 0.03")          # run: 35 s → ~1,05 s
    run(pg, "window.__run0 = GSClaude.ops.run; GSClaude.ops.run = () => new Promise(() => {})")
    t0 = time.time(); r = m.call('gs_run', {'commands': ['A=(1,1)']}); dt = time.time() - t0
    j = json.loads(r.text) if r.text.startswith('{') else {}
    C.ok(r.is_error and j.get('code') == 'PAGE_ERROR' and 'quá' in j.get('error', '') and 'run' in j.get('error', ''), 'thao tác treo → trang tự báo lỗi rõ ràng: ' + j.get('error', r.text)[:110])
    C.ok(dt < 6, 'phản hồi trong %.1f giây (không phải đợi hạn của máy chủ)' % dt)
    run(pg, "GSClaude.ops.run = window.__run0; GSClaude.state.limitScale = 1")
    r = m.call('gs_run', {'commands': ['A=(1,1)', 'B=(3,1)']}); C.ok(not r.is_error and r.json['ok'], 'hàng đợi được giải phóng: lệnh kế tiếp chạy bình thường')
    C.ok(pg.evaluate("GSClaude.state.busy") == 0, 'bộ đếm "đang bận" về 0 sau khi treo')
    log = pg.evaluate("GSClaude.state.log.slice(0,3).map(e=>e.state+':'+e.op)")
    C.ok(log[0] == 'ok:run' and log[1] == 'err:run', 'nhật ký ghi lỗi rồi thành công: %s' % log)
    # thao tác chạy lâu nhưng vẫn trong hạn → vẫn thành công
    run(pg, "GSClaude.ops.status = () => new Promise(r => setTimeout(() => r({ ok: true, slow: true }), 800))")
    r = m.call('gs_status'); C.ok(not r.is_error, 'thao tác chậm nhưng trong hạn vẫn thành công')
    C.ok(not S.errors, 'không lỗi JS: %s' % S.errors[:2])

# ---------------------------------------------------------------- B. máy chủ hết hạn trước; kết quả đến muộn bị bỏ qua
print('--- B. máy chủ hết hạn trước, kết quả đến muộn')
with stack(WEB, scale=0.05) as S:
    pg = connect(S); m = S.mcp(); m.start()
    run(pg, "GSClaude.state.limitScale = 0.15")          # hạn của trang ~5,3 s; máy chủ chỉ ~2 s
    run(pg, "window.__run0 = GSClaude.ops.run; GSClaude.ops.run = () => new Promise(r => setTimeout(() => r({ ok: true, succeeded: 1, late: true }), 3500))")
    t0 = time.time(); r = m.call('gs_run', {'commands': ['A=(1,1)']}); dt = time.time() - t0
    j = json.loads(r.text)
    C.ok(r.is_error and j['code'] == 'TIMEOUT' and 'tab' in j['hint'].lower() and 1.5 < dt < 4, 'máy chủ báo TIMEOUT sau %.1f giây kèm gợi ý: %s' % (dt, j['hint'][:70]))
    time.sleep(2.5)                                          # kết quả muộn (3,5 s) đã tới và bị bỏ qua
    rooms = S.rooms(); C.ok(rooms[0]['pending'] == 0, 'không còn lệnh treo trên máy chủ: %s' % rooms)
    run(pg, "GSClaude.ops.run = window.__run0; GSClaude.state.limitScale = 1")
    r = m.call('gs_status'); C.ok(not r.is_error and r.json['connected'], 'sau đó máy chủ + trang vẫn khoẻ (gs_status)')
    r = m.call('gs_run', {'commands': ['A=(1,1)']}); C.ok(not r.is_error and r.json['ok'], 'và thao tác thật chạy lại bình thường')
    C.ok(not S.errors, 'không lỗi JS: %s' % S.errors[:2])

# ---------------------------------------------------------------- C. trang ngắt kết nối giữa chừng một cuộc gọi
print('--- C. ngắt giữa chừng')
with stack(WEB) as S:
    pg = connect(S); m = S.mcp(); m.start()
    run(pg, "GSClaude.ops.run = () => new Promise(() => {})")
    t0 = time.time()
    th, box = in_thread(lambda: m.call('gs_run', {'commands': ['A=(1,1)']}))
    wait_for(lambda: S.rooms()[0]['pending'] == 1, what='lệnh đang chờ')
    run(pg, "GSClaude.disconnect()")
    th.join(20); dt = time.time() - t0
    r = box.get('v'); j = json.loads(r.text) if r is not None else {}
    C.ok(r is not None and r.is_error and j.get('code') == 'DISCONNECTED' and dt < 8, 'đóng kết nối giữa chừng → DISCONNECTED ngay (%.1f giây) kèm hướng dẫn: %s' % (dt, (j.get('hint') or '')[:60]))
    C.ok(S.rooms()[0]['pending'] == 0, 'máy chủ dọn lệnh treo')

# ---------------------------------------------------------------- D. mất "pong" → trang tự phát hiện, nối lại
print('--- D. mất pong')
with stack(WEB) as S:
    pg = connect(S); m = S.mcp(); m.start()
    run(pg, "GSClaude.state.pingMs = 150; GSClaude.state.deadMs = 500; GSClaude.enable()")
    wait_for(lambda: st(pg) == 'on', what='nối lại với nhịp ping nhanh')
    time.sleep(0.8)
    C.ok(st(pg) == 'on' and S.rooms()[0]['sockets'] == 1, 'có pong → kết nối giữ nguyên xanh')
    S.mute(True)
    wait_for(lambda: st(pg) != 'on', timeout=6, what='phát hiện mất pong')
    C.ok(True, 'không thấy pong → trang chủ động ngắt (trạng thái: %s)' % st(pg))
    S.mute(False)
    wait_for(lambda: st(pg) == 'on', timeout=20, what='nối lại sau khi có pong')
    r = m.call('gs_status'); C.ok(r.json['connected'] and r.json['pages'] == 1, 'nối lại và gọi được; không bị nhân đôi tab (pages=%s)' % r.json['pages'])

# ---------------------------------------------------------------- E. ALLOWED_ORIGINS từ chối → có chẩn đoán dễ hiểu
print('--- E. website không được phép')
with stack(WEB, allowed='http://example.invalid') as S:
    pg = S.newpage()
    wait_for(lambda: 'ALLOWED_ORIGINS' in (pg.evaluate("GSClaude.state.error") or ''), timeout=20, what='chẩn đoán')
    C.ok(st(pg) == 'connecting' and S.rooms() == [], 'bị từ chối (403) → không có kết nối; trạng thái "đang kết nối" kèm lý do')
    run(pg, "GSClaude.openDlg()"); time.sleep(0.3)
    txt = pg.evaluate("document.querySelector('#gsc').innerText")
    C.ok('ALLOWED_ORIGINS' in txt, 'hộp thoại hiện đúng lý do cho người dùng')
with stack(WEB, allowed='__web__') as S:
    pg = connect(S); r = S.mcp().call('gs_status'); C.ok(r.json['connected'], 'đúng website trong ALLOWED_ORIGINS → kết nối được')

# ---------------------------------------------------------------- F. chọn tab theo hiện/ẩn
print('--- F. chọn tab hiện/ẩn')
HIDE = "Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'))"
SHOW = "Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'))"
with stack(WEB) as S:
    p1 = connect(S); p2 = connect(S); m = S.mcp(); m.start()
    wait_for(lambda: S.rooms()[0]['sockets'] == 2, what='2 tab')
    p1.evaluate(SHOW); time.sleep(0.2); p2.evaluate(SHOW); time.sleep(0.2)     # đặt trạng thái rõ ràng: cả hai hiện, tab 2 mới nhất
    names = lambda pg: pg.evaluate("objs.map(o=>o.n).filter(n=>/^[XYZ]\\d$/.test(n))")
    m.call('gs_run', {'commands': ['X1=(1,1)']}); C.ok(names(p2) == ['X1'] and names(p1) == [], 'cả hai hiện → tab hoạt động gần nhất (tab 2) nhận lệnh')
    p2.evaluate(HIDE); time.sleep(0.3)
    m.call('gs_run', {'commands': ['Y1=(2,2)']}); C.ok(names(p1) == ['Y1'] and names(p2) == ['X1'], 'tab 2 bị ẩn → lệnh chuyển sang tab 1 đang hiện')
    p2.evaluate(SHOW); time.sleep(0.3)
    m.call('gs_run', {'commands': ['Z1=(3,3)']}); C.ok(names(p2) == ['X1', 'Z1'], 'tab 2 hiện lại → được chọn lại (mới hoạt động nhất)')
    p1.evaluate(HIDE); p2.evaluate(HIDE); time.sleep(0.3)
    r = m.call('gs_run', {'commands': ['Z2=(4,4)']}); C.ok(not r.is_error and r.json['ok'], 'cả hai đều ẩn → vẫn có tab nhận (tab hoạt động gần nhất)')

# ---------------------------------------------------------------- G. dán nguyên địa chỉ MCP; Tạo mã mới
print('--- G. hộp thoại: dán địa chỉ, tạo mã mới')
with stack(WEB) as S:
    pg = S.newpage(preconnect=False)
    tok = new_token(); run(pg, "GSClaude.openDlg()")
    pg.fill('#gsc-srv', S.base + '/mcp/' + tok); pg.click('[data-c="save"]')
    wait_for(lambda: st(pg) == 'on', what='bật sau khi dán')
    C.ok(pg.evaluate("GSClaude.state.token") == tok and pg.evaluate("GSClaude.state.server") == S.base, 'dán nguyên "…/mcp/<mã>" → tách đúng máy chủ và mã')
    C.ok(pg.evaluate("document.querySelector('#gsc-url').value") == S.base + '/mcp/' + tok, 'ô địa chỉ cho Claude hiện đúng')
    m = S.mcp(token=tok); m.start(); C.ok(m.call('gs_status').json['connected'], 'địa chỉ vừa dán dùng được')
    pg.on('dialog', lambda d: d.accept())
    pg.click('[data-c="rotate"]')
    wait_for(lambda: pg.evaluate("GSClaude.state.token") != tok, what='mã mới')
    tok2 = pg.evaluate("GSClaude.state.token")
    wait_for(lambda: any(r['token'] == tok2 and r['sockets'] == 1 for r in S.rooms()) and st(pg) == 'on', what='nối bằng mã mới')
    wait_for(lambda: all(r['sockets'] == 0 for r in S.rooms() if r['token'] == tok), what='mã cũ không còn socket')
    C.ok(S.mcp(token=tok).call('gs_status').json['connected'] is False, 'mã cũ hết tác dụng sau "Tạo mã mới"')
    C.ok(S.mcp(token=tok2).call('gs_status').json['connected'] is True, 'mã mới dùng được')
    pg.fill('#gsc-srv', 'khong phai dia chi !!'); pg.click('[data-c="save"]')
    C.ok(bool(pg.evaluate("document.querySelector('#gsc-srvmsg').textContent")) and pg.evaluate("GSClaude.state.token") == tok2, 'địa chỉ sai không làm mất mã đang dùng')
    C.ok(not S.errors, 'không lỗi JS: %s' % S.errors[:2])

sys.exit(0 if C.done() else 1)
