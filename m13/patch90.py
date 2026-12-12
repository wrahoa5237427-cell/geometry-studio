#!/usr/bin/env python3
# patch90: đưa hai mô-đun MỚI của web v9.6 (GS_Web_v9.6_SoiFact) vào bản chính v14.x.
#   - "Soi fact": engine GSFacts + bộ đọc lời giải nằm ở gsfact/engine (build.py đọc thẳng ở đó, chỉ một nguồn);
#     cầu nối + hộp thoại ở m13/src/page/gs_facts.js/.css.
#   - "Kết nối Claude": m13/src/page/gs_claude.js/.css; Worker MCP (Cloudflare) ở worker/.
# Engine "Thế hình đẹp" của v9.6 đã được đối chiếu: giống hệt bản đã gộp (v14.3 còn hơn) nên KHÔNG đổi engine.
# Cách làm: chép nguyên bản hai cặp tệp từ gói v9.6, rồi áp chỉnh sửa cho khớp quy tắc giao diện của bản chính
# (không pill, không viền một cạnh ≥2px, chữ ≥14px, không emoji, đánh số bước bằng <ol> gốc).
# Dùng: python3 -I m13/patch90.py [--from <thư mục GS_v9.6_SoiFact>]   (chạy lại được; tệp gốc lưu *.bak-r90)
import os, sys, shutil
if '--force' not in sys.argv:
    sys.exit('patch90 là bộ cài LỊCH SỬ (đã ghép v9.6 vào v14.3 để ra v14.4).\n'
             'Chạy lại sẽ khôi phục m13/src/page/gs_* về bản v9.6 rồi áp lại, nên MỌI sửa tay sau v14.4 sẽ mất.\n'
             'Từ v14.4 hãy sửa thẳng các tệp trong m13/src/page/. Muốn chạy thật sự: thêm --force.')
sys.argv = [a for a in sys.argv if a != '--force']
R = os.path.dirname(os.path.abspath(__file__))
SRC, ST = f'{R}/src', f'{R}/static'
FROM = '/home/claude/ext96s/GS_v9.6_SoiFact'
if '--from' in sys.argv: FROM = sys.argv[sys.argv.index('--from') + 1]
PG = f'{SRC}/page'

def rd(p): return open(p, encoding='utf8').read()
def wr(p, s): open(p, 'w', encoding='utf8').write(s)
def rep1(s, old, new, tag, cnt=1):
    c = s.count(old)
    if c != cnt: sys.exit(f'LỖI {tag}: khớp {c} lần, cần {cnt}')
    return s.replace(old, new)

# ---------------------------------------------------------------- 1. chép hai mô-đun (một lần), giữ bản gốc *.bak-r90
os.makedirs(PG, exist_ok=True)
for f in ('gs_facts.js', 'gs_facts.css', 'gs_claude.js', 'gs_claude.css'):
    dst = f'{PG}/{f}'
    if os.path.exists(dst + '.bak-r90'):                      # đã áp patch này rồi: lấy lại bản gốc để áp lại từ đầu (chạy lại được)
        shutil.copyfile(dst + '.bak-r90', dst)
    else:
        src = f'{FROM}/page/{f}'
        if not os.path.exists(src): sys.exit(f'Không thấy {src}. Chỉ đường bằng --from <thư mục GS_v9.6_SoiFact>.')
        shutil.copyfile(src, dst); shutil.copyfile(src, dst + '.bak-r90')

# ---------------------------------------------------------------- 2. JS
s = rd(f'{PG}/gs_claude.js')
s = rep1(s, "WEB_VER = '9.6'", "WEB_VER = '14.4'", 'claude.ver')
# không dùng ký tự ✓ ✗ làm biểu tượng trạng thái (luật "không icon emoji"): viết bằng chữ
s = rep1(s, "e.state === 'ok' ? '✓ ' + (e.ms || 0) + ' ms' : '✗ ' + esc(e.err || 'lỗi')",
            "e.state === 'ok' ? 'xong ' + (e.ms || 0) + ' ms' : 'Lỗi: ' + esc(e.err || 'không rõ')", 'claude.glyph.log')
s = rep1(s, "b.textContent = 'Đã chép ✓'", "b.textContent = 'Đã chép'", 'claude.glyph.copy', cnt=2)
s = rep1(s, "`✓ Claude sẽ thấy trang này (${st.module}, ${st.objects} đối tượng).`",
            "`Kết nối tốt: Claude sẽ thấy trang này (${st.module}, ${st.objects} đối tượng).`", 'claude.glyph.test1')
s = rep1(s, "m.textContent = '✗ ' + (x && x.message || x)", "m.textContent = 'Lỗi: ' + (x && x.message || x)", 'claude.glyph.test2')
# số hiệu bản: web chính đánh số v14.x (v9.6 là số của nhánh web cũ đã ghép vào)
s = rep1(s, "cần bản web v9.6 trở lên.", "cần bản web từ v14.4 trở lên.", 'claude.needfacts')
wr(f'{PG}/gs_claude.js', s)

s = rd(f'{PG}/gs_facts.js')
# tab: dùng cùng kiểu nút chọn một (.tzseg) với hộp Xuất TikZ thay cho gạch chân 3px
s = rep1(s, """'<div class="gsf-tabs" role="tablist" aria-label="Chức năng Soi fact">' +""",
            """'<div class="gsf-tabbar"><div class="tzseg" role="tablist" aria-label="Chức năng Soi fact">' +""", 'facts.tabs1')
s = rep1(s, """aria-controls="gsf-p-sol">Kiểm lời giải</button></div>' +""",
            """aria-controls="gsf-p-sol">Kiểm lời giải</button></div></div>' +""", 'facts.tabs2')
# không dùng ký tự cảnh báo kiểu emoji
s = rep1(s, "'⚠ chưa lọc được trùng hợp (chỉ '", "'Lưu ý: chưa lọc được trùng hợp (chỉ '", 'facts.warn1')
s = rep1(s, "(r.accidental ? '⚠ ' : '')", "(r.accidental ? 'Lưu ý: ' : '')", 'facts.warn2')
# v14.4: đường tròn nội tiếp / bàng tiếp / Euler (Incircle, Excircle, NinePointCircle) có ở bản chính từ v13 nhưng không có ở v9.4:
# số đo chỉ là SỐ của bản vẽ gốc, mà engine tính lại từng đường tròn trên mỗi bản vẽ nhích nhẹ, nên dùng số cũ sẽ cho kết quả sai.
# Thay vì đoán, báo rõ trong "Đọc hình" (notes) rằng chưa đọc được và chỉ cách dựng đường tròn đọc được.
s = rep1(s, "    let dropped = 0;\n    for (const o of objs) {\n      if (!Array.isArray(o.a) || !o.v) continue;\n      switch (o.t) {\n",
            "    let dropped = 0; const unsup = [];\n    for (const o of objs) {\n      if (!Array.isArray(o.a) || !o.v) continue;\n      switch (o.t) {\n        case 'InCirc': case 'ExCirc': case 'Nine': if (!hiddenObj(o)) unsup.push(o.n); break;\n", 'facts.circ1')
s = rep1(s, "    if (dropped) notes.push(dropped + ' đường tròn bị bỏ qua vì dùng điểm đang ẩn",
            "    if (unsup.length) notes.push('Chưa đọc được đường tròn ' + unsup.join(', ') + ' (lệnh Incircle / Excircle / NinePointCircle): khẳng định về chúng sẽ báo chưa khai báo. Muốn kiểm, dựng thêm Circle(tâm, điểm trên đường tròn), ví dụ tâm I và một tiếp điểm D, rồi viết (I;D).');\n    if (dropped) notes.push(dropped + ' đường tròn bị bỏ qua vì dùng điểm đang ẩn", 'facts.circ2')
# v14.4: engine GSFacts viết ✓ ✗ ⚠ vào chữ báo cáo (tiêu đề "✗ KHÔNG ĐÚNG", "✓ ĐÚNG", "⚠ Chỉ đúng ở ...").
# Luật giao diện cấm biểu tượng kiểu emoji, nên làm sạch Ở CẦU NỐI (sau khi engine đã tạo chữ; engine không đổi):
# ⚠ thành "Lưu ý:", còn ✓ ✗ bỏ hẳn vì ngay sau đó đã có chữ ĐÚNG / KHÔNG ĐÚNG. Áp cho cả chữ gửi sang Claude (cùng một nguồn).
s = rep1(s, "  const esc = s => String(s).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\n",
            "  const esc = s => String(s).replace(/[&<>\"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\n"
            "  const clean = s => String(s).replace(/\\u26A0\\uFE0F?[ \\t]?/g, 'Lưu ý: ').replace(/[\\u2713\\u2717]\\uFE0F?[ \\t]?/g, '');\n"
            "  const cleanDeep = v => typeof v === 'string' ? clean(v) : Array.isArray(v) ? v.map(cleanDeep) : (v && typeof v === 'object') ? Object.keys(v).reduce((o, k) => { o[k] = cleanDeep(v[k]); return o; }, {}) : v;\n", 'facts.clean.def')
s = rep1(s, "  function readFigure(opts) {", "  function readFigure0(opts) {", 'facts.clean.r0')
s = rep1(s, "  function checkClaims(src, opts) {", "  function checkClaims0(src, opts) {", 'facts.clean.c0')
s = rep1(s, "  function checkSolution(text, opts) {", "  function checkSolution0(text, opts) {", 'facts.clean.s0')
s = rep1(s, "  const API = { version: VER,",
            "  const readFigure = o => cleanDeep(readFigure0(o)), checkClaims = (a, o) => cleanDeep(checkClaims0(a, o)), checkSolution = (a, o) => cleanDeep(checkSolution0(a, o));\n"
            "  const API = { version: VER,", 'facts.clean.wrap')
# chữ trạng thái và nút sao chép: không dùng ✓ ✗
s = rep1(s, "setSt(w, '✗ ' + ((e && e.message) || e), 'err')", "setSt(w, String((e && e.message) || e), 'err')", 'facts.glyph.st0')
s = rep1(s, "setSt('read', '✗ ' + r.error, 'err')", "setSt('read', r.error, 'err')", 'facts.glyph.st1')
s = rep1(s, "setSt('claims', '✗ ' + r.error, 'err')", "setSt('claims', r.error, 'err')", 'facts.glyph.st2')
s = rep1(s, "setSt('sol', '✗ ' + r.error, 'err')", "setSt('sol', r.error, 'err')", 'facts.glyph.st3')
s = rep1(s, "b.textContent = 'Đã chép ✓'", "b.textContent = 'Đã chép'", 'facts.glyph.copy')
wr(f'{PG}/gs_facts.js', s)

# ---------------------------------------------------------------- 3. CSS (viết lại theo quy tắc giao diện của bản chính; giữ nguyên tên lớp để mã JS không đổi)
CLAUDE_CSS = r'''/* gs_claude.css — hộp "Kết nối Claude" (dùng biến màu của Geometry Studio nên tự đổi theo giao diện sáng/tối).
   v14.4: theo quy tắc giao diện của bản chính — không pill, không viền một cạnh ≥ 2px, chữ ≥ 14px (var(--t-1)), số bước là số gốc của <ol>. */
#gsc{width:min(680px,96vw);max-height:92vh;flex-direction:column}
#gsc[open]{display:flex}
#gsc::backdrop{background:var(--scrim)}
.gsc-h{display:flex;align-items:center;gap:var(--s3);padding:var(--s3) var(--s5);border-bottom:1px solid var(--line);background:var(--panel);flex:none}
.gsc-h h2{margin:0;font:700 var(--t-3)/1.2 var(--f-ui);flex:none}
.gsc-h .ghost{margin-left:auto}
.gsc-chip{display:inline-flex;align-items:center;min-height:28px;padding:0 var(--s2);border-radius:var(--r);border:1px solid var(--line-2);font-size:var(--t-1);color:var(--mu);background:var(--paper);flex:none}
.gsc-chip[data-st=on]{border-color:var(--ok);color:var(--ok)}
.gsc-chip[data-st=wait]{border-color:var(--warn)}
.gsc-chip[data-st=err]{border-color:var(--danger);color:var(--danger)}
.gsc-b{padding:var(--s4) var(--s5) var(--s5);overflow:auto;flex:1;min-height:200px}
.gsc-mu{color:var(--mu);font-size:var(--t-1);line-height:1.45;margin:2px 0 var(--s2)}
.gsc-h3{margin:var(--s5) 0 var(--s2);font:700 var(--t-2)/1.3 var(--f-ui)}

/* khung trạng thái + công tắc */
.gsc-stat{display:flex;align-items:center;gap:var(--s3);padding:var(--s3) var(--s4);border:1px solid var(--line-2);border-radius:var(--r);background:var(--panel);margin-bottom:var(--s4)}
.gsc-stat>div{flex:1;min-width:0}
.gsc-stat>i{width:12px;height:12px;border-radius:50%;background:var(--line-2);flex:none;box-shadow:0 0 0 3px transparent}
.gsc-stat.on{border-color:var(--ok)}
.gsc-stat.on>i{background:var(--ok);box-shadow:0 0 0 3px color-mix(in srgb,var(--ok) 25%,transparent)}
.gsc-stat.wait{border-color:var(--warn)}
.gsc-stat.wait>i{background:var(--warn);animation:gsc-pulse 1.2s ease-in-out infinite}
.gsc-stat.err{border-color:var(--danger)}
.gsc-stat.err>i{background:var(--danger)}
.gsc-sw{display:inline-flex;align-items:center;gap:var(--s2);cursor:pointer;font-weight:600;flex:none}
.gsc-sw input{width:20px;height:20px;margin:0;accent-color:var(--accent)}
.gsc-sw input:disabled+span{color:var(--mu)}
@keyframes gsc-pulse{50%{opacity:.35}}

/* các bước: đánh số gốc của <ol> (không dùng pseudo-element) */
.gsc-steps{margin:0;padding:0 0 0 var(--s5);display:grid;gap:var(--s4)}
.gsc-steps>li{padding-left:var(--s1)}
.gsc-steps>li::marker{color:var(--accent);font-weight:700}
.gsc-steps>li>b{display:block}
.gsc-row{display:flex;gap:var(--s2);align-items:stretch;flex-wrap:wrap}
.gsc-row input{flex:1 1 260px;min-width:0;font:400 var(--t-1)/1.4 var(--f-mono)}
.gsc-row input[readonly]{background:var(--panel);color:var(--text)}
.gsc-row button{flex:none}
.gsc-acts{display:flex;gap:var(--s2);align-items:center;flex-wrap:wrap;margin-top:var(--s2)}
.gsc-acts .sm{min-height:32px;padding:0 var(--s3)}
.gsc-err{margin-top:var(--s2);color:var(--danger);font-size:var(--t-1)}
.gsc-err[hidden]{display:none}

/* nhật ký */
.gsc-log{list-style:none;margin:0;padding:0;display:grid;gap:var(--s1)}
.gsc-log li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px var(--s3);padding:6px var(--s3);border:1px solid var(--line);border-radius:var(--r);line-height:1.35;background:var(--paper)}
.gsc-log li b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gsc-log li span{color:var(--mu);font-size:var(--t-1);text-align:right}
.gsc-log li small{grid-column:1/-1;color:var(--mu);font-size:var(--t-1)}
.gsc-log li.ok span{color:var(--ok)}
.gsc-log li.err{border-color:var(--danger)}
.gsc-log li.err span{color:var(--danger)}
.gsc-log li.run{border-color:var(--accent)}

/* nút trên thanh trên cùng: chấm trạng thái ở góc */
.gsc-btn{position:relative}
.gsc-dot{position:absolute;right:5px;top:5px;width:9px;height:9px;border-radius:50%;border:2px solid var(--paper);background:var(--line-2);box-sizing:content-box;margin:-2px -2px 0 0}
.gsc-btn[data-st=on] .gsc-dot{background:var(--ok)}
.gsc-btn[data-st=wait] .gsc-dot{background:var(--warn);animation:gsc-pulse 1.2s ease-in-out infinite}
.gsc-btn[data-st=err] .gsc-dot{background:var(--danger)}
.gsc-btn.busy .ic{animation:gsc-wob 1s ease-in-out infinite}
@keyframes gsc-wob{50%{transform:scale(1.18)}}

/* thẻ "Claude đang làm việc" khi hộp thoại đóng: thanh chữ nhật ở góc dưới trái, trên dòng gợi ý; không che thanh công cụ nổi của canvas, thẻ chuyển trang hay nút nào; trên điện thoại trải hết bề ngang đáy */
.gsc-pill{position:fixed;left:12px;bottom:36px;z-index:60;display:flex;align-items:center;gap:var(--s2);max-width:min(420px,calc(100vw - 24px));padding:var(--s2) var(--s4);border-radius:var(--r);border:1px solid var(--accent);background:var(--paper);color:var(--text);box-shadow:var(--shadow);font-weight:600;pointer-events:none}
.gsc-pill[hidden]{display:none}
.gsc-pill #gsc-pilltxt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gsc-spin{width:16px;height:16px;border:2px solid var(--line-2);border-top-color:var(--accent);border-radius:50%;animation:gsc-rot .9s linear infinite;flex:none}
@keyframes gsc-rot{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.gsc-spin,.gsc-btn.busy .ic,.gsc-stat.wait>i,.gsc-btn[data-st=wait] .gsc-dot{animation:none}}
@media (max-width:560px){.gsc-b{padding:var(--s3)}.gsc-h{padding:var(--s3)}.gsc-steps{padding-left:var(--s4)}}
@media (max-width:720px){.gsc-pill{left:8px;right:8px;bottom:8px;max-width:none}}
.embed .gsc-btn,.embed #gsc,.embed #gsc-pill{display:none!important}
@media print{#gsc,#gsc-pill,.gsc-btn{display:none!important}}
'''

FACTS_CSS = r'''/* gs_facts.css — hộp "Soi fact" (dùng biến màu của Geometry Studio nên tự đổi theo giao diện sáng/tối).
   v14.4: theo quy tắc giao diện của bản chính — không pill, không viền một cạnh ≥ 2px, chữ ≥ 14px (var(--t-1)), tab dùng .tzseg như hộp Xuất TikZ. */
#gsf{width:min(780px,96vw);max-height:92vh;flex-direction:column}
#gsf[open]{display:flex}
#gsf::backdrop{background:var(--scrim)}
.gsf-h{display:flex;align-items:center;gap:var(--s3);padding:var(--s3) var(--s5);border-bottom:1px solid var(--line);background:var(--panel);flex:none}
.gsf-h h2{margin:0;font:700 var(--t-3)/1.2 var(--f-ui);flex:none}
.gsf-h .ghost{margin-left:auto}
.gsf-chip{display:inline-flex;align-items:center;min-height:28px;padding:0 var(--s2);border-radius:var(--r);border:1px solid var(--line-2);font-size:var(--t-1);color:var(--mu);background:var(--paper);flex:none}
.gsf-chip[data-st=on]{border-color:var(--ok);color:var(--ok)}
.gsf-chip[data-st=err]{border-color:var(--danger);color:var(--danger)}
.gsf-tabbar{display:flex;padding:var(--s3) var(--s5);border-bottom:1px solid var(--line);background:var(--panel);flex:none;overflow-x:auto}
.gsf-tabbar .tzseg button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.gsf-b{padding:var(--s4) var(--s5) var(--s5);overflow:auto;flex:1;min-height:240px}
.gsf-b section[hidden]{display:none}
.gsf-mu{color:var(--mu);font-size:var(--t-1);line-height:1.5;margin:0 0 var(--s3)}
.gsf-lb{display:block;font-weight:600;margin:var(--s2) 0 4px}
.gsf-row{display:flex;gap:var(--s3);align-items:center;flex-wrap:wrap;margin:var(--s2) 0}
.gsf-fld{display:inline-flex;align-items:center;gap:var(--s2);font-size:var(--t-1);color:var(--text)}
.gsf-fld input{min-width:0}
.gsf-fld input[type=number]{width:72px}
.gsf-grow{flex:1 1 220px}
.gsf-grow input{flex:1;min-width:0}
.gsf-chk{display:inline-flex;align-items:center;gap:var(--s2);cursor:pointer;font-size:var(--t-1)}
.gsf-chk input{width:18px;height:18px;margin:0;accent-color:var(--accent)}
#gsf textarea{display:block;width:100%;box-sizing:border-box;resize:vertical;min-height:90px;padding:var(--s2) var(--s3);border:1px solid var(--line-2);border-radius:var(--r);background:var(--paper);color:var(--text);font:400 var(--t-1)/1.5 var(--f-mono)}
#gsf textarea:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.gsf-st{min-height:1.4em;margin:var(--s2) 0;font-size:var(--t-1);color:var(--mu);line-height:1.45}
.gsf-st[data-k=run]{color:var(--accent)}
.gsf-st[data-k=ok]{color:var(--ok)}
.gsf-st[data-k=warn]{color:var(--warn)}
.gsf-st[data-k=err]{color:var(--danger)}
.gsf-pre{margin:0;padding:var(--s3);max-height:46vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid var(--line);border-radius:var(--r);background:var(--panel);color:var(--text);font-family:inherit;font-size:var(--t-1);line-height:1.6}
.gsf-pre:empty{display:none}
.gsf-pre:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
/* thẻ kết quả từng khẳng định: viền đủ bốn cạnh 1px đổi màu theo kết luận (chữ kết luận nằm ở nhãn .gsf-v) */
.gsf-cards{display:grid;gap:var(--s2)}
.gsf-card{padding:var(--s2) var(--s3);border:1px solid var(--line);border-radius:var(--r);background:var(--paper);line-height:1.45}
.gsf-card.ok{border-color:var(--ok)}
.gsf-card.bad{border-color:var(--danger)}
.gsf-card.warn{border-color:var(--warn)}
.gsf-c1{display:flex;gap:var(--s2);align-items:baseline;flex-wrap:wrap}
.gsf-c1 code{font:400 var(--t-1)/1.4 var(--f-mono);overflow-wrap:anywhere}
.gsf-v{flex:none;font-size:var(--t-1);font-weight:700;padding:0 var(--s2);border-radius:var(--r);border:1px solid var(--line-2);color:var(--mu)}
.gsf-card.ok .gsf-v{color:var(--ok);border-color:var(--ok)}
.gsf-card.bad .gsf-v{color:var(--danger);border-color:var(--danger)}
.gsf-card.warn .gsf-v{color:var(--warn);border-color:var(--warn)}
.gsf-src,.gsf-gn{color:var(--mu);font-size:var(--t-1);margin-top:2px}
.gsf-ex{margin-top:3px;font-size:var(--t-1)}
.gsf-sg{margin-top:3px;font-size:var(--t-1);color:var(--accent)}
.gsf-chips{display:flex;gap:var(--s2);flex-wrap:wrap;margin:0 0 var(--s2)}
.gsf-chips:empty{display:none}
.gsf-k{font-size:var(--t-1);font-weight:700;padding:2px var(--s2);border-radius:var(--r);border:1px solid var(--line-2);color:var(--mu);background:var(--paper)}
.gsf-k.ok{color:var(--ok);border-color:var(--ok)}
.gsf-k.bad{color:var(--danger);border-color:var(--danger)}
.gsf-k.warn{color:var(--warn);border-color:var(--warn)}
/* bảng cú pháp */
.gsf-syn{margin:var(--s3) 0;border:1px solid var(--line);border-radius:var(--r);background:var(--paper)}
.gsf-syn>summary{cursor:pointer;padding:var(--s2) var(--s3);font-weight:600;min-height:36px;display:flex;align-items:center}
.gsf-syn[open]>summary{border-bottom:1px solid var(--line)}
.gsf-syn>div{padding:var(--s2) var(--s3);max-height:36vh;overflow:auto}
.gsf-tbl{width:100%;border-collapse:collapse;font-size:var(--t-1);line-height:1.45}
.gsf-tbl td{padding:3px 6px 3px 0;vertical-align:top;border-bottom:1px solid var(--line)}
.gsf-tbl td:first-child{white-space:nowrap}
.gsf-tbl code{font:400 var(--t-1)/1.45 var(--f-mono)}
.gsf-sg-h th{text-align:left;padding:8px 0 3px;font-size:var(--t-1);color:var(--accent)}
@media (max-width:560px){.gsf-b{padding:var(--s3)}.gsf-h{padding:var(--s3)}.gsf-tabbar{padding:var(--s2) var(--s3)}.gsf-tabbar .tzseg{width:100%}.gsf-tabbar .tzseg button{flex:1 1 auto;padding:0 var(--s2);white-space:nowrap}.gsf-tbl td:first-child{white-space:normal}}
.embed .gsf-btn,.embed #gsf{display:none!important}
@media print{#gsf,.gsf-btn{display:none!important}}
'''
wr(f'{PG}/gs_claude.css', CLAUDE_CSS)
wr(f'{PG}/gs_facts.css', FACTS_CSS)

# ---------------------------------------------------------------- 4. build.py (idempotent)
P = f'{R}/build.py'; b = rd(P)
if 'gs-facts-core' not in b:
    shutil.copyfile(P, P + '.bak-r90')
    b = rep1(b, "shutil.copy(f'{SRC}/math.js', f'{A}/math.js')", """# Soi fact + Kết nối Claude (patch90): mã engine GSFacts đọc thẳng ở gsfact/engine (một nguồn), cầu nối/hộp thoại ở src/page
def put_text(base, ext, text):
    h = hashlib.sha1(text.encode('utf8')).hexdigest()[:10]
    fn = f'{base}.{h}.{ext}'
    open(f'{A}/{fn}', 'w', encoding='utf8').write(text)
    return fn
FACT = os.path.normpath(f'{R}/../gsfact/engine')
for _f in ('gs-facts-engine.js', 'gs-facts-extract.js'):
    if not os.path.isfile(f'{FACT}/{_f}'): sys.exit(f'Thiếu {FACT}/{_f} (engine Soi fact). Giải nén đủ gsfact/ cùng m13/.')
_core = open(f'{FACT}/gs-facts-engine.js', encoding='utf8').read().rstrip('\\n') + '\\n;\\n' + open(f'{FACT}/gs-facts-extract.js', encoding='utf8').read()
names.update({'FACTSCORE': put_text('gs-facts-core', 'js', _core),
              'FACTSJS': put_text('gs-facts', 'js', open(f'{SRC}/page/gs_facts.js', encoding='utf8').read()),
              'FACTSCSS': put_text('gs-facts', 'css', open(f'{SRC}/page/gs_facts.css', encoding='utf8').read()),
              'CLAUDEJS': put_text('gs-claude', 'js', open(f'{SRC}/page/gs_claude.js', encoding='utf8').read()),
              'CLAUDECSS': put_text('gs-claude', 'css', open(f'{SRC}/page/gs_claude.css', encoding='utf8').read())})
shutil.copy(f'{SRC}/math.js', f'{A}/math.js')""", 'build')
    wr(P, b)

# ---------------------------------------------------------------- 5. index.html (idempotent)
P = f'{SRC}/index.html'; h = rd(P)
if '{{FACTSCORE}}' not in h:
    shutil.copyfile(P, P + '.bak-r90')
    h = rep1(h, '<link rel="stylesheet" href="assets/{{ENGCSS}}">',
             '<link rel="stylesheet" href="assets/{{ENGCSS}}">\n<link rel="stylesheet" href="assets/{{FACTSCSS}}">\n<link rel="stylesheet" href="assets/{{CLAUDECSS}}">', 'html.css')
    h = rep1(h, '<script src="assets/{{ENG}}" defer></script>',
             '<script src="assets/{{ENG}}" defer></script>\n<script src="assets/{{FACTSCORE}}" defer></script>\n<script src="assets/{{FACTSJS}}" defer></script>\n<script src="assets/{{CLAUDEJS}}" defer></script>', 'html.js')
    wr(P, h)

# ---------------------------------------------------------------- 6. vỏ tĩnh: _headers và config.js (idempotent)
P = f'{ST}/_headers'; t = rd(P)
if 'gs-claude' not in t:
    shutil.copyfile(P, P + '.bak-r90')
    t = rep1(t, '/assets/gs-engine.*\n  Cache-Control: public, max-age=31536000, immutable\n',
             '/assets/gs-engine.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/gs-facts*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/gs-claude.*\n  Cache-Control: public, max-age=31536000, immutable\n', 'headers')
    wr(P, t)
P = f'{ST}/config.js'; c = rd(P)
if 'claudeServer' not in c:
    shutil.copyfile(P, P + '.bak-r90')
    c = rep1(c, 'allowedOrigins: []\n};', '''allowedOrigins: [],
  /* Kết nối Claude: địa chỉ Cloudflare Worker cầu nối của thầy/cô, ví dụ "https://geometry-claude.ten-ban.workers.dev".
     Để trống = nhập trong hộp "Kết nối Claude" của web (lưu trong trình duyệt). Điền ở đây thì mọi máy mở web đều có sẵn địa chỉ. */
  claudeServer: ""
};''', 'config')
    wr(P, c)
# ---------------------------------------------------------------- 7. app.css: dải nút trên cùng
# Hai nút mới (Soi fact, Kết nối Claude) làm dải nút dài khoảng 640px: từ 561px đến 680px nó tràn ngang cả trang (nút Xuất TikZ bị cắt).
# Cho dải cuộn ngang trong khoảng này, giống cách dải đã cuộn ở điện thoại (từ 560px trở xuống, patch80). Từ 681px trở lên vừa đủ, không đổi.
P = f'{SRC}/app.css'; a = rd(P)
if 'patch90: dải nút' not in a:
    shutil.copyfile(P, P + '.bak-r90')
    a = rep1(a, '/* màn hình cảm ứng: vùng chạm 44px */\n@media(max-width:400px){', """/* patch90: dải nút trên cùng cuộn ngang khi hẹp (561-680px), vì có thêm hai nút Soi fact và Kết nối Claude */
@media(min-width:561px) and (max-width:680px){
 #top .top-actions{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none}
 #top .top-actions::-webkit-scrollbar{display:none}
 #top .top-actions>*{flex:none}
 #top .top-actions .primary{position:sticky;right:0}
}
/* màn hình cảm ứng: vùng chạm 44px */
@media(max-width:400px){""", 'appcss')
    wr(P, a)
# ---------------------------------------------------------------- 8. features.js: xếp hai nút mới vào một cụm của thanh trên cùng
# Thanh trên tự chèn vạch ngăn giữa các cụm nút (features.js, hàm org). Nút lạ (không có trong bảng CL) bị ngăn riêng hai bên,
# nên Soi fact và Kết nối Claude mỗi nút một cụm, thừa hai vạch. Cho hai nút cùng một cụm "Kiểm chứng và Claude", giữa Engine và Giao diện.
P = f'{SRC}/features.js'; f = rd(P)
if 'gsfBtn:3' not in f:
    shutil.copyfile(P, P + '.bak-r90')
    f = rep1(f, "gsbBtn:2,gsbEval:2,thm:3}", "gsbBtn:2,gsbEval:2,gsfBtn:3,gscBtn:3,thm:4}", 'features.CL')
    f = rep1(f, "Lịch sử | Hình và trình chiếu | Engine | Giao diện | Xuất.", "Lịch sử | Hình và trình chiếu | Engine | Soi fact và Kết nối Claude | Giao diện | Xuất.", 'features.cmt')
    wr(P, f)
print('patch90 OK')
