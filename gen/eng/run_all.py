"""Chạy mọi bài thử engine v9.4 lần lượt (cần Python Playwright + Chrome; biên dịch TeX cần xelatex).
   python3 run_all.py            # chạy hết
   python3 run_all.py props lint # chỉ chạy các bài có tên chứa các từ này
   Biến môi trường: GS_APP (thư mục web cần thử), GS_OLD (thư mục web v9.3 nguyên bản), GS_CHROME."""
import os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
TESTS = [
    ('props.py', 'tính chất hình được giữ nguyên sau "Thế hình đẹp" (5 hình × 2 chế độ hướng)'),
    ('measures.py', 'số đo đang hiện (góc, độ dài, diện tích) được giữ nguyên; ô bỏ ✓ trong hộp thoại'),
    ('robust.py', '15 loại hình (conic, vectơ, biến hình, quỹ tích, cung…): không lỗi lạ, Ctrl+Z trả hình y hệt'),
    ('regress.py', 'TikZ y hệt web v9.3 khi tắt tính năng engine (6 hình × 6 kiểu xuất)'),
    ('pw_regress_v94.py', '51 biểu thức của bộ thử v9 vẫn cho kết quả như v9.3'),
    ('labels_auto.py', "nhãn engine, cỡ hình tự động, tên có dấu nháy A', chế độ không hỗ trợ"),
    ('lint_perf.py', 'lint (chấm treo/sát/nét ngắn…) và thời gian chạy'),
    ('embed_test.py', 'API nhúng iframe: getTikz mở rộng, evaluate, lint, optimize'),
    ('race_test.py', 'API nhúng khi engine nạp chậm / thiếu tệp'),
    ('tex_compile.py', 'xuất TikZ → XeLaTeX → ảnh (cần xelatex)'),
]
core = next((p for p in (os.path.join(ROOT, 'engine', 'test_core.js'), os.path.join(ROOT, 'dev', 'engine', 'test_core.js')) if os.path.isfile(p)), '')
sel = [a.lower() for a in sys.argv[1:]]
res = []
if os.path.isfile(core) and (not sel or any(s in 'test_core' for s in sel)):
    t0 = time.time(); r = subprocess.run(['node', core], capture_output=True, text=True)
    res.append(('test_core.js', r.returncode == 0, (r.stdout.strip().splitlines() or [''])[-1], time.time() - t0, 'lõi engine: hướng mặc định khớp 145 hình, cỡ hình, số đo nhãn'))
for fn, desc in TESTS:
    if sel and not any(s in fn.lower() for s in sel): continue
    t0 = time.time()
    r = subprocess.run([sys.executable, os.path.join(HERE, fn)], capture_output=True, text=True)
    out = (r.stdout + r.stderr).strip().splitlines()
    last = next((l for l in reversed(out) if 'kiểm tra đạt' in l or 'biểu thức cho kết quả' in l or 'BỎ QUA' in l), out[-1] if out else '')
    res.append((fn, r.returncode == 0, last.strip(), time.time() - t0, desc))
print()
for fn, ok, last, dt, desc in res:
    print(('ĐẠT ' if ok else 'HỎNG'), '%-20s %5.1fs  %s  — %s' % (fn, dt, last, desc))
bad = [r for r in res if not r[1]]
print('\n%d/%d bài thử đạt' % (len(res) - len(bad), len(res)))
sys.exit(1 if bad else 0)
