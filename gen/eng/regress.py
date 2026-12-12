import json, os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
OLD = OLD_URL
NEW = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
if not OLD:
    print('BỎ QUA regress.py: cần thư mục web v9.3 nguyên bản (đặt GS_OLD=<thư mục>).'); sys.exit(0)

SCENES = {
 'mặc định': [],
 'tam giác+trung điểm': ['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)', 'Segment(A,M)'],
 'đường tròn ngoại tiếp+đường cao': ['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'c=Circle(A,B,C)', 'l=Line(A,B)', 'h=PerpendicularLine(C,l)', 'H=Intersect(h,l)', 'Segment(C,H)'],
 'hình chữ nhật': ['A=(0,0)', 'B=(4,0)', 'C=(4,2.5)', 'D=(0,2.5)', 'Polygon(A,B,C,D)'],
 'đồ thị hàm số': ['f(x)=x^2-2x', 'A=(1,-1)', 'B=(3,3)', 'Segment(A,B)'],
 'đường tròn+điểm trên': ['O=(0,0)', 'P=(3,0)', 'c=Circle(O,P)', 'Q=Point(c)', 'Segment(O,Q)'],
}
OPS = [{'wrap': 'tikz'}, {'wrap': 'tikz', 'size': 7, 'mode': 'max'}, {'wrap': 'tikz', 'mode': 'auto'}, {'wrap': 'tikz', 'mode': 'unit', 'size': 1}, {'wrap': 'standalone'}, {'wrap': 'article'}]

def collect(url, new):
    P = Page(url)
    out = {}
    if new:
        P.ev("()=>{TZ.docpt='10';GSEngine.syncDocPt();TZ.engLab=0;TZ.engSize=0;}")
    else:
        P.ev("()=>{TZ.docpt='10'}")
    for name, cmds in SCENES.items():
        P.ev("()=>{objs=[];nid=1;sel=null;recompute();}") if cmds else None
        # v14.3: trục của hình xuất tự theo đồ thị (không còn "dính" sang cảnh sau như bản cũ) nên đặt lại trước mỗi cảnh để so TikZ công bằng
        P.ev("()=>{TZ.axes=0;delete TZ._axSet}")
        if cmds: P.scene(cmds)
        res = []
        for op in OPS:
            try: res.append(P.ev("(o)=>{try{return tzGenerate(o)}catch(e){return 'ERR '+e.message}}", op))
            except Exception as e: res.append('PWERR ' + str(e)[:100])
        out[name] = res
    errs = P.errors(); P.close()
    return out, errs

a, ea = collect(OLD, False); b, eb = collect(NEW, True)
print('lỗi trang cũ:', ea, '| mới:', eb)
# bản gộp v9.3 (patch76): khi đã có điểm tên O ở gốc toạ độ thì chữ O của trục không vẽ thêm (tránh hai chữ O chồng nhau);
# GS_OLD = v14.1 trước khi gộp vẫn vẽ cả hai, nên bỏ dòng chữ O của trục khỏi cả hai phía trước khi so
AXO = re.compile(r'\n  \\node\[anchor=north east, inner sep=2pt, font=\\normalsize, text=gsInk\] at \(0,0\) \{\$O\$\};')
norm = lambda t: AXO.sub('', re.sub(r'\\documentclass\[(?:12pt|10pt)\]\{article\}', r'\\documentclass[Xpt]{article}', t))
for name in SCENES:
    for i, op in enumerate(OPS):
        same = norm(a[name][i]) == norm(b[name][i])
        check(f'{name} · {json.dumps(op, ensure_ascii=False)}: TikZ trùng bản v9.3 (engine tắt, docpt=10)', same, '' if same else (a[name][i][:80] + ' ≠ ' + b[name][i][:80]))
# cờ cỡ chữ lớp tài liệu: 12 pt mặc định phải xuất [12pt] / chuyển 10 pt xuất [10pt]
P = Page(NEW)
t12 = P.ev("tzGenerate({wrap:'article'})"); P.ev("()=>{TZ.docpt='10';GSEngine.syncDocPt()}"); t10 = P.ev("tzGenerate({wrap:'article'})")
ts = P.ev("tzGenerate({wrap:'standalone'})")
check('docpt mặc định 12: article [a4paper,12pt]', '12pt]{article}' in t12)
check('bản chính: article luôn 12 pt dù docpt=10 (giữ như cũ)', '12pt]{article}' in t10)
P.ev("()=>{TZ.docpt='11';GSEngine.syncDocPt()}"); t11 = P.ev("tzGenerate({wrap:'standalone'})")
check('standalone + docpt=11: [11pt,tikz,border=4pt]', '\\documentclass[11pt,tikz,border=4pt]{standalone}' in t11, t11[:80])
P.close()
summary()
