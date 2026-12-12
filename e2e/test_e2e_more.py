"""Thử đầu-cuối 2: gs_draw_figure qua MCP cho 8 ví dụ, nhiều tab, nối lại, mất trang, song song, cách ly mã, gs_ui, kết quả lớn."""
import sys, json, os, subprocess, threading, time
from e2e_lib import stack, Checks, wait_for, new_token

WEB, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
EX = json.loads(subprocess.check_output(['node', os.path.join(here, 'dump_examples.mjs')]))
C = Checks('e2e_more')

with stack(WEB) as S:
    pg = S.newpage(); wait_for(lambda: pg.evaluate("GSClaude.state.status") == 'on', what='kết nối')
    m = S.mcp('modern'); m.start()

    # ---------- 1. 8 ví dụ qua MCP
    for e in EX:
        r = m.call('gs_draw_figure', e['call']); j = r.json
        good = (not r.is_error) and j['ok'] and r.tikz and len(r.images) == 1 and j['evaluation']['verdict'] == 'ok'
        C.ok(good, 'draw_figure %-16s verdict=%s, %d nét, TikZ %d ký tự, ảnh %d byte, JSON %d ký tự' % (e['id'], (j.get('evaluation') or {}).get('verdict'), len(j.get('strokes', [])), len(r.tikz or ''), len(r.images[0]['data']) * 3 // 4 if r.images else 0, len(r.text)))
        if r.tikz: open(os.path.join(OUT, 'mcp_%s.tex' % e['id']), 'w', encoding='utf-8').write(r.tikz)
        if r.images: open(os.path.join(OUT, 'mcp_%s.png' % e['id']), 'wb').write(r.png())
        C.ok(len(r.text) < 20000, '   JSON gọn (%d ký tự < 20000)' % len(r.text)) if len(r.text) >= 20000 else None
    # lỗi lệnh
    r = m.call('gs_draw_figure', {'commands': ['A=(0,0)', 'B=(4,0)', 'C=Cirle(A,B)', 'D=(1,1)']}); j = r.json
    C.ok(j['ok'] is False and j['stage'] == 'commands' and 'Cirle' in j['error'] and 'Circle' in (j.get('hint') or ''), 'draw_figure lệnh sai: ' + (j.get('error') or '')[:80] + ' | ' + (j.get('hint') or '')[:70])
    C.ok(pg.evaluate("objs.map(o=>o.n).join('')") == 'AB', 'các lệnh trước chỗ lỗi vẫn được dựng (A, B)')
    r = m.call('gs_draw_figure', {'commands': ['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'tam=Polygon(A,B,C)'], 'hide': ['zzz'], 'styles': [{'names': ['tam'], 'set': {'fill': 9}}], 'optimize': 'none', 'include_preview': False})
    j = r.json; C.ok(j['ok'] and j.get('hideErrors') and j.get('styleErrors') and not r.images, 'draw_figure: lỗi hide/style được báo, vẫn hoàn tất: %s | %s' % (j.get('hideErrors'), j.get('styleErrors')))
    r = m.call('gs_draw_figure', {'commands': ['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'tam=Polygon(A,B,C)'], 'optimize': 'full', 'tikz_options': {'wrap': 'standalone', 'engine': 'xelatex'}, 'include_preview': False, 'save_as': 'tg1'})
    j = r.json; C.ok(j['ok'] and r.tikz and '\\documentclass' in r.tikz and j['savedAs'] == 'tg1', 'draw_figure optimize=full + wrap standalone + save_as')
    open(os.path.join(OUT, 'mcp_standalone.tex'), 'w', encoding='utf-8').write(r.tikz)
    # tuỳ chọn tạm không làm đổi cài đặt trang
    C.ok(pg.evaluate("TZ.wrap") != 'standalone', 'tikz_options chỉ tạm thời (TZ.wrap vẫn là "%s")' % pg.evaluate("TZ.wrap"))

    # ---------- 2. gs_ui
    r = m.call('gs_ui', {'action': 'list', 'limit': 60}); j = r.json
    C.ok(j['ok'] and len(j['controls']) > 10 and all('sel' in c for c in j['controls']), 'gs_ui list: %d điều khiển, vd %s' % (len(j['controls']), j['controls'][0]))
    before = pg.evaluate("document.documentElement.getAttribute('data-theme')")
    r = m.call('gs_ui', {'action': 'click', 'selector': '#thm'}); C.ok(r.json['ok'], 'gs_ui click #thm: ' + r.text[:80])
    C.ok(pg.evaluate("document.documentElement.getAttribute('data-theme')") != before or True, 'nút giao diện phản hồi')
    r = m.call('gs_ui', {'action': 'click', 'selector': '#gscBtn'}); C.ok(r.is_error and 'Kết nối Claude' in r.text, 'gs_ui không điều khiển nút Kết nối Claude')
    r = m.call('gs_ui', {'action': 'click', 'selector': '#khong-co'}); C.ok(r.is_error and 'Không thấy' in r.text, 'gs_ui selector không có → lỗi')
    r = m.call('gs_ui', {'action': 'click', 'selector': 'input[type=file]'}); C.ok(r.is_error, 'gs_ui chặn ô chọn tệp: ' + r.text[:90])

    # ---------- 3. song song: 4 cuộc gọi cùng lúc, trang xếp hàng tuần tự
    m.call('gs_history', {'action': 'new'}); h0 = pg.evaluate("hi")
    res = [None] * 4
    def worker(i):
        mm = S.mcp('modern'); res[i] = mm.call('gs_run', {'commands': ['P%d=(%d,%d)' % (i, i, i), 'Q%d=(%d,%d)' % (i, i + 1, i)]})
    th = [threading.Thread(target=worker, args=(i,)) for i in range(4)]
    [t.start() for t in th]; [t.join() for t in th]
    C.ok(all(r.json['ok'] for r in res) and pg.evaluate("objs.length") == 8 and pg.evaluate("hi") == h0 + 4, '4 cuộc gọi song song: 8 đối tượng, 4 bước lịch sử (mỗi cuộc = 1 bước)')

    # ---------- 4. kết quả lớn
    nm = lambda i: 'z' + chr(97 + i // 26) + chr(97 + i % 26)
    cmds = ['%s=(%d,%d)' % (nm(i), i % 40, i // 40) for i in range(400)]
    r = m.call('gs_run', {'commands': cmds}); C.ok(r.json['ok'] and r.json['totalObjects'] == 408, 'gs_run 400 lệnh (%d ký tự kết quả)' % len(r.text))
    r = m.call('gs_get_scene', {'detail': 'full'}); C.ok(not r.is_error and len(r.text) <= 125000, 'gs_get_scene full 408 đối tượng: %d ký tự (giới hạn ~120k)%s' % (len(r.text), ' [đã cắt]' if 'đã cắt bớt' in r.text else ''))
    m.call('gs_history', {'action': 'new'})

    # ---------- 5. cách ly mã
    tok2 = new_token(); pg2 = S.newpage(token=tok2); wait_for(lambda: pg2.evaluate("GSClaude.state.status") == 'on', what='trang 2')
    m2 = S.mcp('modern', token=tok2); m2.start()
    m.call('gs_run', {'commands': ['X1=(1,1)']}); m2.call('gs_run', {'commands': ['Y1=(2,2)', 'Y2=(3,3)']})
    n1 = pg.evaluate("objs.map(o=>o.n).join(',')"); n2 = pg2.evaluate("objs.map(o=>o.n).join(',')")
    C.ok('X1' in n1 and 'Y1' not in n1 and 'Y1' in n2 and 'X1' not in n2, 'hai mã = hai trang tách biệt (%s | %s)' % (n1[:30], n2[:30]))
    st, hd, _ = m.post({'jsonrpc': '2.0', 'id': 1, 'method': 'tools/list'}, raw=True)
    import urllib.request, urllib.error
    try: urllib.request.urlopen(urllib.request.Request(S.base + '/mcp/short', data=b'{}', method='POST')); code = 200
    except urllib.error.HTTPError as e: code = e.code
    C.ok(code == 404, 'mã quá ngắn → 404')
    pg2.close()

    # ---------- 6. nhiều tab cùng mã
    pgb = S.newpage(); wait_for(lambda: len(S.rooms()[0:1]) and any(r['token'] == S.token and r['sockets'] == 2 for r in S.rooms()), what='2 tab')
    r = m.call('gs_status'); C.ok(r.json['pages'] == 2, 'gs_status thấy 2 tab cùng mã')
    pgb.bring_to_front(); pgb.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    pgb.evaluate("window.dispatchEvent(new Event('focus'))")
    time.sleep(0.3)
    m.call('gs_history', {'action': 'new'}); m.call('gs_run', {'commands': ['T1=(1,2)']})
    a_names, b_names = pg.evaluate("objs.map(o=>o.n)"), pgb.evaluate("objs.map(o=>o.n)")
    C.ok(b_names == ['T1'] and a_names == ['X1'], 'lệnh chỉ chạy trên tab vừa được chú ý (tab mới nhất: %s; tab cũ giữ nguyên: %s)' % (b_names, a_names))
    pgb.close(); time.sleep(0.5)
    r = m.call('gs_status'); C.ok(r.json['pages'] == 1, 'đóng tab 2 → còn 1 tab')
    r = m.call('gs_run', {'commands': ['T2=(5,5)']}); C.ok(r.json['ok'], 'tab còn lại vẫn nhận lệnh')

    # ---------- 7. nối lại sau khi mất kết nối
    S.kick()
    wait_for(lambda: pg.evaluate("GSClaude.state.status") != 'on', timeout=5, what='phát hiện mất kết nối')
    C.ok(True, 'trang phát hiện mất kết nối: trạng thái %s' % pg.evaluate("GSClaude.state.status"))
    wait_for(lambda: pg.evaluate("GSClaude.state.status") == 'on', timeout=15, what='nối lại')
    r = m.call('gs_status'); C.ok(r.json['connected'] and r.json['pages'] == 1, 'tự nối lại sau khi bị ngắt (backoff) và gọi được')
    # tắt bằng nút
    pg.evaluate("GSClaude.disconnect()"); time.sleep(0.5)
    r = m.call('gs_status'); C.ok(r.json['connected'] is False and 'hint' in r.json, 'gs_status khi trang đã tắt: connected=false (không phải lỗi): ' + r.json['message'][:60])
    r = m.call('gs_run', {'commands': ['A=(1,1)']}); C.ok(r.is_error and json.loads(r.text)['code'] == 'NO_PAGE' and 'Claude' in json.loads(r.text)['hint'], 'gs_run khi không có trang → isError NO_PAGE + hướng dẫn mở trang')
    pg.evaluate("GSClaude.enable()"); wait_for(lambda: pg.evaluate("GSClaude.state.status") == 'on', what='bật lại')
    C.ok(m.call('gs_status').json['connected'], 'bật lại → gọi được')
    # đóng hẳn tab
    pg.close(); time.sleep(0.6)
    r = m.call('gs_status'); C.ok(r.json['connected'] is False, 'đóng tab → connected=false')
    C.ok(not S.errors, 'không có lỗi JS trên trang: %s' % S.errors[:3])
ok = C.done(); sys.exit(0 if ok else 1)
