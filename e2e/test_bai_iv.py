#!/usr/bin/env python3
"""Thử đầu-cuối ĐƯỜNG BÀI IV của thầy (HSG Hà Nội) qua đúng đường Claude đi: MCP (máy chủ thử) → cầu nối → trang web thật (Chrome) → GSFacts thật.
   1. dựng hình Bài IV bằng gs_draw_figure (title = "Bài IV"), đọc hình, kiểm 91 khẳng định (gồm thế hình) → ALL_VERIFIED;
   2. gs_audit_solution trên LỜI GIẢI GỌN CỦA THẦY (mẫu chuẩn): phải ĐẠT, hồ sơ có đủ khẳng định, máy ĐỌC LẠI từng câu của bài sạch trên hình: không câu nào sai/trùng hợp;
   3. gs_audit_solution trên bản 9 trang cũ: phải CẦN SỬA (section, chú thích, Bước, phụ lục, dấu kiểm, dấu vết máy...);
   4. sửa hình → hồ sơ cũ mất giá trị; kiểm lại → ĐẠT; bản nháp (gs_ledger draft) có thế hình và lệnh dựng, bài sạch không có.
   python3 test_bai_iv.py <thư mục web>"""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lib import stack, Checks

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = sys.argv[1]
ROOT = os.path.dirname(HERE)
C = Checks('bai_IV_pipeline')
rd = lambda p: open(p, encoding='utf8').read()
CONSTR = [l.strip() for l in rd(os.path.join(HERE, 'fixtures', 'bai_IV_construct.txt')).split('\n') if l.strip()]
CLAIMS = [l.strip() for l in rd(os.path.join(HERE, 'fixtures', 'bai_IV_claims.txt')).split('\n') if l.strip() and not l.startswith('#')]
GOLD = rd(os.path.join(ROOT, 'worker', 'test', 'fixtures', 'mau_bai_IV.tex'))
VERBOSE = rd(os.path.join(ROOT, 'worker', 'test', 'fixtures', 'bai_IV_dai_dong.tex'))

with stack(WEB) as S:
    pg = S.newpage(preconnect=True)
    m = S.mcp('modern'); m.start()
    st = m.call('gs_status').json
    C.ok(st['connected'] and st.get('read_first') and 'giai' in st['read_first'], 'gs_status: nối được trang, có read_first chỉ tới "giai"')

    r = m.call('gs_ledger', {'action': 'plan', 'problems': [{'id': 'Bài IV', 'parts': 3, 'title': 'HSG Hà Nội: ba ý'}], 'global': {'grade': 'thcs'}}); j = r.json
    C.ok(j['ok'] and j['total'] == 1, 'gs_ledger plan: Bài IV, 3 ý, cấp THCS')

    # ---- 1. dựng → đọc → kiểm (máy tự ghi sổ)
    t0 = time.time()
    r = m.call('gs_draw_figure', {'title': 'Bài IV', 'commands': CONSTR, 'optimize': 'none', 'include_preview': False, 'include_tikz': False, 'include_evaluation': False})
    C.ok(not r.is_error and r.json.get('ok') is not False, 'gs_draw_figure "Bài IV": %d lệnh dựng (%.1f s)' % (len(CONSTR), time.time() - t0))
    j = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV'}).json
    C.ok(j['verdict'] == 'CẦN SỬA' and any(e['code'] == 'V_NOT_VERIFIED' for e in j['errors']), 'audit khi chưa kiểm khẳng định nào: V_NOT_VERIFIED (không ĐẠT bừa)')
    r = m.call('gs_read_figure', {}); C.ok(not r.is_error and len(r.report) > 500, 'gs_read_figure: %d ký tự báo cáo' % len(r.report))
    t0 = time.time(); r = m.call('gs_check_facts', {'claims': CLAIMS}); j = r.json
    C.ok(not r.is_error and j['status'] == 'ALL_VERIFIED' and j['total'] == len(CLAIMS), 'gs_check_facts: %d khẳng định → %s (%.1f s)%s' % (len(CLAIMS), j.get('status'), time.time() - t0, '' if j.get('status') == 'ALL_VERIFIED' else '\n' + r.report[:1500]))

    # ---- 2. lời giải gọn của thầy: ĐẠT, máy đọc lại văn bản đều đúng
    t0 = time.time(); r = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV'}); j = r.json
    tc = j.get('text_check') or {}
    C.ok(not r.is_error and j['verdict'] == 'ĐẠT' and not j['errors'], 'AUDIT LỜI GIẢI GỌN CỦA THẦY: %s, %d lỗi, %d cảnh báo (%.1f s)%s' % (j['verdict'], len(j['errors']), len(j['warnings']), time.time() - t0, '' if j['verdict'] == 'ĐẠT' else '\n' + json.dumps(j['errors'], ensure_ascii=False)[:1500]))
    C.ok(j['verification']['per_problem'][0]['claims_verified'] == len(CLAIMS), 'hồ sơ máy ghi đủ %d khẳng định đã kiểm' % len(CLAIMS))
    C.ok(tc.get('read', 0) >= 60 and tc.get('sai') == 0 and tc.get('trung_hop') == 0 and tc.get('dung', 0) >= 60, 'máy ĐỌC LẠI bài sạch trên hình thật: %s' % json.dumps(tc, ensure_ascii=False))
    C.ok(not j['warnings'], 'bài mẫu không có cảnh báo nào: %s' % json.dumps(j['warnings'], ensure_ascii=False)[:300])

    # ---- 3. bản 9 trang cũ: CẦN SỬA
    j = m.call('gs_audit_solution', {'text': VERBOSE, 'bai': 'Bài IV'}).json; codes = {e['code'] for e in j['errors']}
    need = {'E_SECTION', 'E_CAPTION', 'E_BUOC', 'E_APPENDIX', 'E_MARK', 'E_ENGINE', 'E_BLACKSQUARE'}
    C.ok(j['verdict'] == 'CẦN SỬA' and need <= codes and len(codes) >= 10, 'audit bản 9 trang cũ: CẦN SỬA, %d loại lỗi (thiếu: %s)' % (len(codes), sorted(need - codes)))
    j = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV', 'method': 'phương tích'}).json
    C.ok(j['verdict'] == 'CẦN SỬA' and any(e['code'] == 'E_METHOD' for e in j['errors']), 'thầy yêu cầu "phương tích" mà bài mẫu không dùng → E_METHOD (kiểm đúng phương pháp)')
    j = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV', 'method': 'đồng dạng'}).json
    C.ok(j['verdict'] == 'ĐẠT', 'yêu cầu "đồng dạng" (bài mẫu dùng) → vẫn ĐẠT')

    # ---- 4. sửa hình → hồ sơ cũ mất giá trị; kiểm lại → ĐẠT; nháp
    m.call('gs_edit', {'actions': [{'action': 'move', 'name': 'A', 'x': 3.4, 'y': 7.2}]})
    j = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV'}).json
    C.ok(j['verdict'] == 'CẦN SỬA' and any(e['code'] == 'V_NOT_VERIFIED' for e in j['errors']), 'sửa hình (di chuyển điểm A) → hồ sơ cũ bị loại')
    r = m.call('gs_check_facts', {'claims': CLAIMS}); C.ok(r.json['status'] == 'ALL_VERIFIED', 'kiểm lại trên hình mới: ALL_VERIFIED (các khẳng định là tính chất của phép dựng, không phải của toạ độ)')
    j = m.call('gs_audit_solution', {'text': GOLD, 'bai': 'Bài IV'}).json; C.ok(j['verdict'] == 'ĐẠT', 'audit lại: ĐẠT')
    r = m.call('gs_ledger', {'action': 'draft', 'bai': 'Bài IV'}); md = r.report
    C.ok(not r.is_error and 'Thế hình đã kiểm' in md and 'between H L E' in md and 'cycquad D F E I' in md and 'Lc=' not in md and 'Reflect(K,H)' in md, 'gs_ledger draft: nháp có thế hình đã kiểm (between, cycquad…) và lệnh dựng, do máy tự ghi (%d ký tự)' % len(md))
    C.ok('\\checkmark' not in GOLD and 'GSFacts' not in GOLD and 'GSFacts' not in json.dumps(j), 'bài sạch không có dấu vết máy')
    sh = m.call('gs_ledger', {'action': 'show'}).json; C.ok(sh['count']['xong'] == 1 and sh['total'] == 1, 'gs_ledger show: Bài IV "xong"')
    C.ok(not S.errors, 'trang không có lỗi JS: %s' % S.errors[:3])
sys.exit(0 if C.done() else 1)
