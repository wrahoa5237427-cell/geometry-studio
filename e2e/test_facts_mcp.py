#!/usr/bin/env python3
"""Thử đầu-cuối GSFacts qua ĐÚNG đường Claude đi: MCP (Worker thử) → cầu nối → trang web thật (Chrome).
   Chạy lại TẤT CẢ công thức dựng (FACT_RECIPES) và bài mẫu (FACT_EXAMPLES) trong gs_help("facts"); kiểm tra tính "chỉ đọc",
   các trạng thái ALL_VERIFIED / FIX_NEEDED / TRUE_ONLY_IN_THIS_DRAWING / ..., kiểm lời giải, giới hạn, và hiệu năng.
   python3 test_facts_mcp.py <thư mục web v9.6>"""
import sys, os, json, subprocess, time, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lib import stack, Checks

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = sys.argv[1]
C = Checks('facts_mcp')
D = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'dump_fact_examples.mjs')]))


def build(m, cmds, moves=None, cmds2=None):
    m.call('gs_history', {'action': 'new'})
    r = m.call('gs_run', {'commands': cmds}); assert r.json and r.json.get('ok'), ('gs_run', r.text[:400])
    if moves:
        r = m.call('gs_edit', {'actions': [dict(action='move', **mv) for mv in moves]}); assert r.json and r.json.get('ok'), ('gs_edit', r.text[:400])
    if cmds2:
        r = m.call('gs_run', {'commands': cmds2}); assert r.json and r.json.get('ok'), ('gs_run2', r.text[:400])


def scene_key(m):
    r = m.call('gs_get_scene', {}); j = r.json
    return json.dumps([(o.get('name'), o.get('def'), o.get('xy')) for o in j.get('objects', [])], ensure_ascii=False), m.call('gs_status').json.get('canUndo'), m.call('gs_status').json.get('undoDepth')


with stack(WEB) as S:
    pg = S.newpage(preconnect=True)
    m = S.mcp('modern'); m.start()
    st = m.call('gs_status').json
    C.ok(st['connected'] and st.get('facts', {}).get('available') is True and st['facts']['engine'] == '4.0', 'gs_status: facts có sẵn, engine 4.0: %s' % json.dumps(st.get('facts')))

    # ---------- 1. công thức dựng: mỗi giả thiết dựng bằng lệnh ⇒ khẳng định tương ứng LUÔN ĐÚNG (ALL_VERIFIED)
    for rc in D['recipes']:
        build(m, rc['commands'], rc.get('moves'))
        r = m.call('gs_check_facts', {'claims': rc['claims']}); j = r.json or {}
        C.ok(not r.is_error and j.get('status') == 'ALL_VERIFIED', 'công thức "%s": %s → %s%s' % (rc['id'], ' ; '.join(rc['claims']), j.get('status'), '' if j.get('status') == 'ALL_VERIFIED' else '\n' + r.report[:900]))

    # ---------- 2. cùng giả thiết nhưng đặt bằng TOẠ ĐỘ ⇒ phải bị phát hiện là "trùng hợp"
    build(m, ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)'])
    r = m.call('gs_check_facts', {'claims': ['right B A C']}); j = r.json
    C.ok(j['status'] == 'TRUE_ONLY_IN_THIS_DRAWING' and j['accidental'] == 1 and 'TRÙNG HỢP' in r.report, 'góc vuông đặt bằng toạ độ → TRUE_ONLY_IN_THIS_DRAWING (không được nhận là sự thật của hình)')
    r = m.call('gs_read_figure', {}); C.ok('TRÙNG HỢP' in r.report and 'vuông tại A' in r.report, 'gs_read_figure cũng ghi góc vuông ấy vào mục TRÙNG HỢP')

    # ---------- 3. bài mẫu: đúng + các lỗi điển hình bị bắt
    for ex in D['examples']:
        build(m, ex['commands'], ex.get('moves'), ex.get('commands2'))
        r = m.call('gs_check_facts', {'claims': ex['claims']}); j = r.json
        C.ok(j['status'] == 'ALL_VERIFIED' and j['total'] == len(ex['claims']), 'bài mẫu "%s": %d khẳng định → %s%s' % (ex['id'], len(ex['claims']), j['status'], '' if j['status'] == 'ALL_VERIFIED' else '\n' + r.report[:1200]))
        for w in ex['wrong']:
            r = m.call('gs_check_facts', {'claims': [w['claim']]}); j = r.json
            C.ok(j['status'] == 'FIX_NEEDED' and j['counts'].get(w['verdict']) == 1, '   lỗi điển hình "%s" → %s (%s)' % (w['claim'], w['verdict'], json.dumps(j['counts'], ensure_ascii=False)))
        r = m.call('gs_read_figure', {}); C.ok(not r.is_error and len(r.report) > 300 and j is not None, '   gs_read_figure bài "%s": %d ký tự báo cáo' % (ex['id'], len(r.report)))

    # ---------- 4. "chỉ đọc": không đổi hình, không tốn bước hoàn tác
    ex = D['examples'][1]; build(m, ex['commands'], ex.get('moves'), ex.get('commands2'))
    before = scene_key(m)
    m.call('gs_read_figure', {}); m.call('gs_check_facts', {'claims': ex['claims'] + ['cycquad B C F E']}); m.call('gs_check_solution', {'text': 'Tam giác ABC có BE ⊥ AC, CF ⊥ AB. Tứ giác BCEF nội tiếp.'})
    after = scene_key(m)
    C.ok(before == after, '3 công cụ Soi fact KHÔNG đổi hình và không tốn bước hoàn tác (canUndo/undoDepth: %s → %s)' % (before[1:], after[1:]))

    # ---------- 5. tham số
    r = m.call('gs_check_facts', {'claims': ex['claims'], 'instances': 0}); j = r.json
    C.ok(j['status'] == 'TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE', 'instances=0 (không vẽ lại) → không bao giờ ALL_VERIFIED: %s' % j['status'])
    r = m.call('gs_check_facts', {'claims': '\n'.join(ex['claims'][:4])}); C.ok(r.json['total'] == 4 and r.json['status'] == 'ALL_VERIFIED', 'claims là chuỗi nhiều dòng → tách đúng 4 khẳng định')
    r = m.call('gs_check_facts', {'claims': ['# chú thích', '', '  tri A B C  ']}); C.ok(r.json['total'] == 1 and r.json['status'] == 'ALL_VERIFIED', 'dòng # và dòng trống bị bỏ, khoảng trắng thừa được cắt')
    r = m.call('gs_check_facts', {'claims': []}); C.ok(not r.is_error and r.json['status'] == 'NOTHING_CHECKED' or r.is_error, 'claims rỗng → NOTHING_CHECKED/lỗi rõ ràng: %s' % r.text[:160])
    r = m.call('gs_check_facts', {'claims': ['tri A B C D']}); C.ok(r.json['status'] == 'FIX_NEEDED' and 'LỖI CÚ PHÁP' in r.json['counts'], 'thừa điểm (tri A B C D) → LỖI CÚ PHÁP, không nhận nửa vời: %s' % json.dumps(r.json['counts'], ensure_ascii=False))
    r = m.call('gs_check_facts', {'claims': ['col A B Z']}); C.ok(r.json['counts'].get('THIẾU ĐIỂM') == 1 and 'Z' in r.report, 'điểm không có (Z) → THIẾU ĐIỂM')
    r = m.call('gs_read_figure', {'focus': ['H'], 'max_chars': 3000}); C.ok(not r.is_error and 'đang lọc theo điểm' in r.report and len(r.report) <= 3200, 'gs_read_figure focus=["H"] lọc theo điểm (%d ký tự)' % len(r.report))
    r = m.call('gs_read_figure', {'coords': True}); C.ok(not r.is_error and re.search(r'A\s*\(', r.report) is not None, 'gs_read_figure coords=true in toạ độ')

    # ---------- 6. kiểm lời giải bằng chữ
    sol = ('Gọi H là trực tâm. Vì BE ⊥ AC và CF ⊥ AB nên ∠BEC = ∠BFC = 90°. Do đó tứ giác BCEF nội tiếp. '
           'Tam giác AEF đồng dạng với tam giác ABC. Ba điểm B, H, E thẳng hàng. Tứ giác BCFE là hình bình hành.')
    r = m.call('gs_check_solution', {'text': sol}); j = r.json
    C.ok(not r.is_error and j['total'] >= 3 and j['status'] == 'FIX_NEEDED' and 'hình bình hành' in r.report + json.dumps(j.get('unparsed', []), ensure_ascii=False), 'gs_check_solution: đọc %d khẳng định, bắt được "BCFE là hình bình hành" (status %s)\n%s' % (j['total'], j['status'], r.report[:1200]))

    # ---------- 7. hiệu năng + giới hạn số lượng
    big = [c for _ in range(30) for c in ex['claims']]
    t0 = time.time(); r = m.call('gs_check_facts', {'claims': big[:300]}); dt = time.time() - t0
    C.ok(not r.is_error and r.json['total'] == 300 and r.json['status'] == 'ALL_VERIFIED' and dt < 20, '300 khẳng định một lượt: %d ms (server) / %.1f s (cả đường đi)' % (r.json['ms'], dt))
    t0 = time.time(); r = m.call('gs_read_figure', {}); dt = time.time() - t0; C.ok(dt < 20, 'gs_read_figure: %.1f s' % dt)

    # ---------- 8. ngoài phạm vi: không có hình ⇒ lỗi rõ ràng, không treo
    m.call('gs_history', {'action': 'new'})
    r = m.call('gs_check_facts', {'claims': ['tri A B C']}); C.ok(r.is_error or r.json.get('status') in ('NOTHING_CHECKED', 'FIX_NEEDED'), 'trang trống: phản hồi rõ ràng, không treo: %s' % r.text[:240])
    r = m.call('gs_read_figure', {}); C.ok(r.is_error or r.json.get('ok') is True, 'gs_read_figure trên trang trống: %s' % r.text[:200])
    C.ok(not S.errors, 'không có lỗi JavaScript trên trang: %s' % S.errors[:3])

ok = C.done()
sys.exit(0 if ok else 1)
