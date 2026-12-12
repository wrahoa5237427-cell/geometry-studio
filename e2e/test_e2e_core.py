"""Thử đầu-cuối 1: giao diện kết nối + giao thức MCP (hiện đại và cũ) + các công cụ cơ bản, với web thật."""
import sys, json, time, re, os, tempfile
from e2e_lib import stack, Checks, wait_for

WEB = sys.argv[1]
C = Checks('e2e_core')
with stack(WEB) as S:
    # ---------- 1. giao diện: dán địa chỉ máy chủ, bật, kết nối
    pg = S.newpage(preconnect=False)
    C.ok(pg.evaluate("!!document.querySelector('#gscBtn')"), 'nút Kết nối Claude có trên thanh đầu trang')
    C.ok(pg.evaluate("GSClaude.state.status") == 'off', 'ban đầu chưa bật')
    pg.click('#gscBtn')
    C.ok(pg.evaluate("document.querySelector('#gsc').open"), 'bấm nút mở hộp thoại')
    pg.fill('#gsc-srv', 'not a url !!')
    pg.click('[data-c=save]')
    msg = pg.evaluate("document.querySelector('#gsc-srvmsg').textContent")
    C.ok(bool(msg) and pg.evaluate("GSClaude.state.on") is False, 'địa chỉ sai bị từ chối: "%s"' % msg)
    pg.fill('#gsc-srv', S.base + '/')
    pg.click('[data-c=save]')
    wait_for(lambda: pg.evaluate("GSClaude.state.status") == 'on', what='trạng thái on')
    C.ok(pg.evaluate("document.querySelector('#gscchip').textContent") == 'Đã kết nối', 'chip hiện "Đã kết nối"')
    url = pg.evaluate("document.querySelector('#gsc-url').value")
    tok = url.rsplit('/', 1)[-1]
    C.ok(url.startswith(S.base + '/mcp/') and re.fullmatch(r'[A-Za-z0-9_-]{24}', tok) is not None, 'địa chỉ dán vào Claude: ' + url)
    C.ok(pg.evaluate("localStorage.getItem('gs_claude_on')") == '1', 'trạng thái bật được nhớ')
    rooms = S.rooms(); C.ok(len(rooms) == 1 and rooms[0]['sockets'] == 1, 'máy chủ thấy đúng 1 trang: %s' % rooms)
    pg.click('[data-c=test]')
    wait_for(lambda: 'Claude sẽ thấy trang này' in pg.evaluate("document.querySelector('#gsc-testmsg').textContent"), what='thử nối')
    C.ok(True, 'nút "Thử nối (như Claude)": ' + pg.evaluate("document.querySelector('#gsc-testmsg').textContent"))
    pg.click('[data-c=close]')
    S.token = tok

    # ---------- 2. giao thức: hiện đại
    m = S.mcp('modern'); info = m.start()
    C.ok(info['supportedVersions'][0] == '2026-07-28' and 'tools' in info['capabilities'], 'server/discover (hiện đại)')
    tools = m.tools(); names = [t['name'] for t in tools]
    C.ok(len(names) >= 12 and all(n.startswith('gs_') for n in names), 'tools/list: %d công cụ: %s' % (len(names), ', '.join(names)))
    C.ok(all(t['inputSchema'].get('type') == 'object' and t.get('description') for t in tools), 'mọi công cụ có mô tả + inputSchema object')
    st, hd, _ = m.post({'jsonrpc': '2.0', 'id': 9, 'method': 'tools/list', 'params': {'_meta': {'io.modelcontextprotocol/protocolVersion': '1999-01-01'}}}, {'MCP-Protocol-Version': '1999-01-01'}, raw=True)
    C.ok(st == 400, 'phiên bản lạ → 400 (-32022)')
    # ---------- 3. giao thức: cũ
    L = S.mcp('legacy'); li = L.start()
    C.ok(li['protocolVersion'] == '2025-06-18' and li['serverInfo']['name'] == 'geometry-studio' and 'Geometry Studio' in li['instructions'], 'initialize (cũ) + instructions')
    C.ok([t['name'] for t in L.tools()] == names, 'tools/list (cũ) giống bản hiện đại')
    L24 = S.mcp('legacy', version='2024-11-05'); C.ok(L24.start()['protocolVersion'] == '2024-11-05', 'initialize 2024-11-05')
    r = L.call('gs_status'); C.ok(r.json and r.json['connected'] is True and r.json['objects'] > 0, 'gs_status qua giao thức cũ: %s' % (r.text[:140]))
    # prompts / resources
    st, j = m.rpc('prompts/list'); C.ok(st == 200 and len(j['result']['prompts']) >= 1, 'prompts/list: ' + ', '.join(p['name'] for p in j['result']['prompts']))
    pn = j['result']['prompts'][0]['name']; st, j = m.rpc('prompts/get', {'name': pn, 'arguments': {}}); C.ok(st == 200 and j['result']['messages'][0]['content']['text'], 'prompts/get ' + pn)
    st, j = m.rpc('resources/list'); C.ok(st == 200 and len(j['result']['resources']) >= 1, 'resources/list: %d' % len(j['result']['resources']))
    uri = j['result']['resources'][0]['uri']; st, j = m.rpc('resources/read', {'uri': uri}); C.ok(st == 200 and len(j['result']['contents'][0]['text']) > 500, 'resources/read ' + uri)

    # ---------- 4. công cụ cơ bản
    r = m.call('gs_status'); st = r.json
    C.ok(st['connected'] and st['module'] == 'plane' and st['engine']['usable'] and st['commands'] > 30, 'gs_status: ' + json.dumps({k: st[k] for k in ('module', 'objects', 'canUndo')}))
    r = m.call('gs_help'); C.ok(not r.is_error and 'GOLDEN RULES' in r.text, 'gs_help mặc định = quickstart (%d ký tự)' % len(r.text))
    for tp in ['commands', 'styles', 'tikz', 'engine', 'worksheet', 'examples', 'facts', 'limits']:
        r = m.call('gs_help', {'topic': tp}); C.ok(not r.is_error and len(r.text) > 400, 'gs_help %s (%d ký tự)' % (tp, len(r.text)))
    r = m.call('gs_help', {'topic': 'zzz'}); C.ok(r.is_error and 'Topics' in r.text, 'gs_help chủ đề lạ → lỗi có gợi ý')

    r = m.call('gs_history', {'action': 'new'}); C.ok(r.json['ok'] and r.json['objects'] == 0, 'gs_history new')
    r = m.call('gs_run', {'commands': ['A=(0,0)', 'B=(6,0)', 'C=(2,4.5)', 'tam=Polygon(A,B,C)', 'M=Midpoint(B,C)', 'dAM=Segment(A,M)']})
    C.ok(r.json['ok'] and r.json['succeeded'] == 6 and r.json['totalObjects'] == 6, 'gs_run 6 lệnh: tổng %s đối tượng' % r.json['totalObjects'])
    r = m.call('gs_run', {'commands': ['N=Midpoint(A,Z)', 'P=(1,1)']})
    C.ok(r.json['ok'] is False and r.json['failed'] == 1 and r.json['notRun'] == 1 and r.json['results'][0]['error'], 'gs_run dừng ở lệnh lỗi: ' + r.json['results'][0]['error'])
    r = m.call('gs_run', {'commands': ['BC=Line(B,C)']}); C.ok(r.json['ok'] is False and 'nhân' in (r.json['results'][0].get('hint') or ''), 'gợi ý tên trùng tích: ' + (r.json['results'][0].get('hint') or '')[:110])
    r = m.call('gs_run', {'commands': ['Segmnt(A,B)']}); C.ok(r.json['ok'] is False and 'Segment' in (r.json['results'][0].get('hint') or ''), 'gợi ý lệnh gõ sai: ' + (r.json['results'][0].get('hint') or '')[:110])
    r = m.call('gs_get_scene'); C.ok(r.json['count'] == 6 and {o['name'] for o in r.json['objects']} >= {'A', 'B', 'C', 'M'}, 'gs_get_scene: %d đối tượng' % r.json['count'])
    r = m.call('gs_get_scene', {'names': ['M'], 'detail': 'full'}); o = r.json['objects'][0]
    C.ok(o['name'] == 'M' and o['xy'] == [4.0, 2.25] and set(o['deps']) == {'B', 'C'} and 'style' in o, 'gs_get_scene full cho M: ' + json.dumps(o, ensure_ascii=False)[:160])
    r = m.call('gs_get_scene', {'names': ['Mm']}); C.ok(r.is_error and 'Gần giống' in r.text, 'tên gần giống: ' + r.text[:120])
    r = m.call('gs_edit', {'actions': [{'action': 'style', 'names': ['dAM'], 'set': {'role': 'them'}}, {'action': 'hide', 'name': 'M'}, {'action': 'move', 'name': 'C', 'x': 3, 'y': 5}, {'action': 'rename', 'name': 'dAM', 'to': 'dtb'}]})
    C.ok(r.json['ok'] and r.json['applied'] == 4, 'gs_edit 4 thao tác: ' + json.dumps([x['ok'] for x in r.json['results']]))
    r = m.call('gs_edit', {'actions': [{'action': 'rename', 'name': 'A', 'to': 'tg'}, {'action': 'rename', 'name': 'A', 'to': "A'"}, {'action': 'style', 'names': ['B'], 'set': {'color': 'nonsense'}}, {'action': 'move', 'name': 'M', 'x': 1, 'y': 1}]})
    C.ok(r.json['failed'] == 4 and all(x['error'] for x in r.json['results']), 'gs_edit báo lỗi từng thao tác: ' + ' | '.join(x['error'][:50] for x in r.json['results']))
    r = m.call('gs_tikz'); C.ok(r.tikz and r.tikz.startswith('% Geometry') or (r.tikz and '\\begin{tikzpicture}' in r.tikz), 'gs_tikz trả mã TikZ thô trong khối riêng (%d ký tự)' % len(r.tikz or ''))
    C.ok(r.tikz and '\\\\draw' not in r.tikz and '\\draw' in r.tikz and '\n' in r.tikz, 'TikZ không bị JSON nhân đôi dấu \\ và có xuống dòng thật')
    C.ok('"tikz"' in r.text and 'verbatim' in r.text, 'khối JSON chỉ ghi chú, không lặp mã')
    r = m.call('gs_screenshot'); png = r.png() if r.images else b''
    C.ok(png[:8] == b'\x89PNG\r\n\x1a\n' and len(png) > 3000, 'gs_screenshot trả ảnh PNG (%d byte)' % len(png))
    open(os.path.join(tempfile.gettempdir(), 'gs_core_shot.png'), 'wb').write(png)
    r = m.call('gs_screenshot', {'target': 'canvas', 'width': 700}); png2 = r.png() if r.images else b''
    C.ok(png2[:4] == b'\x89PNG' and len(png2) > 3000, 'gs_screenshot target=canvas (%d byte)' % len(png2)); open(os.path.join(tempfile.gettempdir(), 'gs_core_canvas.png'), 'wb').write(png2)
    r = m.call('gs_evaluate'); C.ok(r.json['ok'] and r.json['verdict'] in ('ok', 'warn', 'bad'), 'gs_evaluate: verdict=%s' % r.json['verdict'])
    r = m.call('gs_optimize', {'apply': False}); C.ok(r.json['ok'] and r.json['applied'] is False and r.json['candidates'], 'gs_optimize xem thử: %d phương án, %s ms' % (len(r.json['candidates']), r.json['ms']))
    r = m.call('gs_optimize', {'apply': True, 'options': {'level': 'quick'}}); C.ok(r.json['ok'] and r.json['applied'] is True, 'gs_optimize áp dụng')

    # ---------- 5. mỗi lệnh gọi = MỘT bước hoàn tác
    n0 = pg.evaluate("objs.length"); h0 = pg.evaluate("hi")
    m.call('gs_run', {'commands': ['P=(9,9)', 'Q=(8,8)', 'R=(7,7)']})
    C.ok(pg.evaluate("objs.length") == n0 + 3 and pg.evaluate("hi") == h0 + 1, 'gs_run 3 lệnh = 1 bước lịch sử')
    pg.evaluate("undo(-1)"); C.ok(pg.evaluate("objs.length") == n0, 'Ctrl+Z một lần gỡ cả 3 lệnh')
    r = m.call('gs_history', {'action': 'redo'}); C.ok(r.json['redone'] == 1 and pg.evaluate("objs.length") == n0 + 3, 'gs_history redo')
    r = m.call('gs_history', {'action': 'undo', 'steps': 1}); C.ok(r.json['undone'] == 1 and pg.evaluate("objs.length") == n0, 'gs_history undo')
    r = m.call('gs_history', {'action': 'save', 'name': 'bai1'}); r2 = m.call('gs_history', {'action': 'list'})
    C.ok(r.json['ok'] and [s['name'] for s in r2.json['snapshots']] == ['bai1'], 'gs_history save/list')
    m.call('gs_history', {'action': 'new'}); C.ok(pg.evaluate("objs.length") == 0, 'gs_history new')
    r = m.call('gs_history', {'action': 'restore', 'name': 'bai1'}); C.ok(r.json['ok'] and pg.evaluate("objs.length") == n0, 'gs_history restore')
    r = m.call('gs_history', {'action': 'restore', 'name': 'khong-co'}); C.ok(r.is_error and 'Không có bản lưu' in r.text, 'restore tên lạ → lỗi')

    # ---------- 6. gs_view
    r = m.call('gs_view', {'grid': True, 'axes': False, 'decimals': 1, 'fit': True}); C.ok(r.json['ok'] and r.json['status']['view']['decimals'] == 1 and r.json['status']['view']['grid'], 'gs_view lưới/số lẻ/fit')
    r = m.call('gs_view', {'export': {'size': 4.5, 'mode': 'manual'}, 'figure_theme': 'den'}); C.ok(r.json['ok'] and r.json['status']['export']['size'] == 4.5 and r.json['status']['figureTheme'] == 'den', 'gs_view export + chủ đề hình')
    r = m.call('gs_view', {'export': {'bogus': 1}}); C.ok(r.is_error and 'không có' in r.text, 'gs_view tuỳ chọn lạ → lỗi: ' + r.text[:90])
    r = m.call('gs_view', {'module': 'space'}); C.ok(r.json['ok'] and pg.evaluate("GS_CUR") == 'space', 'gs_view module=space')
    r = m.call('gs_run', {'commands': ['A=(1,1)']}); C.ok(r.is_error and 'plane' in r.text, 'gs_run ở mô-đun không gian → lỗi hướng dẫn: ' + r.text[:110])
    r = m.call('gs_view', {'module': 'plane'}); C.ok(r.json['ok'] and pg.evaluate("GS_CUR") == 'plane', 'quay lại plane')
    C.ok(not S.errors, 'không có lỗi JS trên trang: %s' % S.errors[:3])
ok = C.done(); sys.exit(0 if ok else 1)
