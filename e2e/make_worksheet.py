"""Phiếu bài tập mẫu: Claude (giả lập bằng MCP thật) vẽ 8 hình trên Geometry Studio qua gs_draw_figure → dán TikZ nguyên văn vào .tex → XeLaTeX → PDF.
   Kiểm: số liệu trong đề khớp hình (tính lại từ toạ độ), 0 lỗi LaTeX, 0 "Missing character", lint theo quy tắc LaTeX tiếng Việt.
   python3 make_worksheet.py <web v9.5> <thư mục ra>"""
import sys, os, json, math, re, subprocess
from e2e_lib import stack, wait_for

WEB, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SLOT = {'place': 'side', 'slotW': 5.8}


def D(p, q): return math.hypot(p[0] - q[0], p[1] - q[1])
def ang(a, o, b):
    v1, v2 = (a[0] - o[0], a[1] - o[1]), (b[0] - o[0], b[1] - o[1])
    return math.degrees(math.acos((v1[0] * v2[0] + v1[1] * v2[1]) / (math.hypot(*v1) * math.hypot(*v2))))
def near(x, y, tol=1e-3): return abs(x - y) < tol


# ---- 8 bài: đề, câu hỏi, lệnh vẽ, kiểm tra số liệu (P = toạ độ các điểm sau khi engine thế đẹp), đáp số
PROBLEMS = [
    dict(id='b1', de='Cho tam giác $ABC$ vuông tại $A$, $AB=6$, $AC=4{,}5$. Kẻ đường cao $AH$.',
         hoi=['Tính $BC$ và $AH$.', 'Tính $BH$ và $CH$.', 'Chứng minh $AH^{2}=BH\\cdot CH$.'],
         dap='$BC=7{,}5$; $AH=3{,}6$; $BH=4{,}8$; $CH=2{,}7$.',
         call=dict(commands=['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)', 'gA=Angle(B,A,C)', 'gH=Angle(A,H,B)'],
                   hide=['a', 'h'], styles=[{'names': ['dAH'], 'set': {'role': 'them'}}], optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(D(P['A'], P['B']), 6) and near(D(P['A'], P['C']), 4.5) and near(D(P['B'], P['C']), 7.5) and near(D(P['A'], P['H']), 3.6) and near(D(P['B'], P['H']), 4.8) and near(D(P['C'], P['H']), 2.7)),
    dict(id='b2', de='Cho tam giác $ABC$ cân tại $A$ có $AB=AC=5$, $BC=6$. Gọi $M$ là trung điểm của $BC$.',
         hoi=['Chứng minh $AM\\perp BC$.', 'Tính $AM$ và diện tích tam giác $ABC$.', 'Tính $\\sin\\widehat{ABC}$.'],
         dap='$AM=4$; $S_{ABC}=12$; $\\sin\\widehat{ABC}=\\dfrac45$.',
         call=dict(commands=['B=(0,0)', 'C=(6,0)', 'A=(3,4)', 'tam=Polygon(A,B,C)', 'dAB=Segment(A,B)', 'dAC=Segment(A,C)', 'gB=Angle(A,B,C)', 'gC=Angle(B,C,A)', 'M=Midpoint(B,C)', 'dAM=Segment(A,M)'],
                   styles=[{'names': ['dAB', 'dAC'], 'set': {'ticks': 1}}, {'names': ['gB', 'gC'], 'set': {'arcs': 1, 'label': {'show': False}}}, {'names': ['dAM'], 'set': {'role': 'them'}}, {'names': ['M'], 'set': {'pointFill': 'solid'}}, {'names': ['tam'], 'set': {'fill': 0}}],
                   optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(D(P['A'], P['B']), 5) and near(D(P['A'], P['C']), 5) and near(D(P['B'], P['C']), 6) and near(D(P['A'], P['M']), 4)),
    dict(id='b3', de='Cho tam giác nhọn $ABC$ nội tiếp đường tròn $(O)$. Vẽ đường kính $AD$.',
         hoi=['Chứng minh các tam giác $ABD$ và $ACD$ vuông.', 'Chứng minh $\\widehat{ADB}=\\widehat{ACB}$, từ đó suy ra $\\widehat{BAD}+\\widehat{ACB}=90^\\circ$.'],
         dap='Chứng minh: góc nội tiếp chắn nửa đường tròn bằng $90^\\circ$; hai góc nội tiếp cùng chắn cung $AB$.',
         call=dict(commands=['A=(0,4)', 'B=(-3.7,-1.5)', 'C=(3.46,-2)', 'tam=Polygon(A,B,C)', 'c=Circle(A,B,C)', 'O=Center(c)', 'D=Reflect(A,O)', 'dAD=Segment(A,D)', 'dDB=Segment(D,B)', 'dDC=Segment(D,C)'],
                   styles=[{'names': ['O'], 'set': {'pointFill': 'solid'}}, {'names': ['tam'], 'set': {'fill': 0}}], optimize_options=dict(SLOT)),
         check=lambda P: ang(P['B'], P['A'], P['C']) < 90 and ang(P['A'], P['B'], P['C']) < 90 and ang(P['A'], P['C'], P['B']) < 90 and near(ang(P['A'], P['B'], P['D']), 90, 1e-2) and near(ang(P['A'], P['C'], P['D']), 90, 1e-2) and near(ang(P['A'], P['D'], P['B']), ang(P['A'], P['C'], P['B']), 1e-2)),
    dict(id='b4', de='Từ điểm $A$ nằm ngoài đường tròn $(O;3)$ với $OA=5$, kẻ các tiếp tuyến $AB$, $AC$ ($B$, $C$ là tiếp điểm). $OA$ cắt $BC$ tại $H$.',
         hoi=['Chứng minh $OA\\perp BC$ tại $H$ và $H$ là trung điểm của $BC$.', 'Tính $AB$ và $BC$.', 'Chứng minh $OH\\cdot OA=OB^{2}$ và tính $OH$.'],
         dap='$AB=4$; $BC=4{,}8$; $OH=1{,}8$.',
         call=dict(commands=['O=(0,0)', 'A=(5,0)', 'c=Circle(O,3)', 'tt=Tangent(A,c)', 'dAB=Segment(A,B)', 'dAC=Segment(A,C)', 'dBC=Segment(B,C)', 'dOA=Segment(O,A)', 'H=Intersect(dOA,dBC)', 'dOB=Segment(O,B)', 'dOC=Segment(O,C)', 'gB=Angle(A,B,O)', 'gC=Angle(O,C,A)'],
                   hide=['f', 'tt'], styles=[{'names': ['dOB', 'dOC'], 'set': {'role': 'them'}}, {'names': ['O', 'H'], 'set': {'pointFill': 'solid'}}], optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(D(P['O'], P['A']), 5) and near(D(P['O'], P['B']), 3) and near(D(P['A'], P['B']), 4) and near(D(P['B'], P['C']), 4.8) and near(D(P['O'], P['H']), 1.8)),
    dict(id='b5', de='Cho hình bình hành $ABCD$. Hai đường chéo $AC$ và $BD$ cắt nhau tại $O$.',
         hoi=['Chứng minh $O$ là trung điểm của mỗi đường chéo.', 'Chứng minh $S_{OAB}=S_{OBC}$.'],
         dap='Chứng minh: hai tam giác $OAB$, $OBC$ có chung đường cao hạ từ $B$ và $OA=OC$.',
         call=dict(commands=['A=(0,0)', 'B=(6,0)', 'D=(1,4.5)', 'u=Vector(A,B)', 'C=Translate(D,u)', 'abcd=Polygon(A,B,C,D)', 'dAC=Segment(A,C)', 'dBD=Segment(B,D)', 'O=Intersect(dAC,dBD)'],
                   hide=['u'], styles=[{'names': ['abcd'], 'set': {'fill': 0}}, {'names': ['O'], 'set': {'pointFill': 'solid'}}], optimize_options=dict(SLOT)),
         check=lambda P: near(D(P['A'], P['B']), D(P['D'], P['C']), 1e-2) and near(D(P['A'], P['D']), D(P['B'], P['C']), 1e-2) and near((P['A'][0] + P['C'][0]) / 2, P['O'][0], 1e-2) and near((P['B'][1] + P['D'][1]) / 2, P['O'][1], 1e-2)),
    dict(id='b6', de='Cho tam giác $ABC$ có $AB=13$, $BC=14$, $CA=15$. Đường tròn $(I)$ nội tiếp tam giác, tiếp xúc với $BC$ tại $H$.',
         hoi=['Tính diện tích tam giác $ABC$.', 'Tính bán kính $r=IH$ của đường tròn nội tiếp.', 'Tính $BH$ và $CH$.'],
         dap='$S_{ABC}=84$; $r=4$; $BH=6$; $CH=8$.',
         call=dict(commands=['B=(0,0)', 'C=(14,0)', 'A=(5,12)', 'tam=Polygon(A,B,C)', 'bA=AngleBisector(B,A,C)', 'bB=AngleBisector(C,B,A)', 'I=Intersect(bA,bB)', 'bc=Line(B,C)', 'p=PerpendicularLine(I,bc)', 'H=Intersect(p,bc)', 'w=Circle(I,H)', 'dIH=Segment(I,H)'],
                   hide=['bA', 'bB', 'bc', 'p'], styles=[{'names': ['dIH'], 'set': {'role': 'them'}}, {'names': ['I'], 'set': {'pointFill': 'solid'}}, {'names': ['tam'], 'set': {'fill': 0}}], optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(D(P['A'], P['B']), 13) and near(D(P['B'], P['C']), 14) and near(D(P['A'], P['C']), 15) and near(D(P['I'], P['H']), 4) and near(D(P['B'], P['H']), 6) and near(D(P['C'], P['H']), 8)),
    dict(id='b7', de='Cho đường tròn $(O)$, góc ở tâm $\\widehat{AOB}=110^\\circ$. Điểm $M$ nằm trên cung lớn $AB$.',
         hoi=['Tính $\\widehat{AMB}$.', 'Tính $\\widehat{OAB}$.'],
         dap='$\\widehat{AMB}=55^\\circ$; $\\widehat{OAB}=35^\\circ$.',
         call=dict(commands=['O=(0,0)', 'A=(3,0)', 'c=Circle(O,A)', 'B=Rotate(A,110°,O)', 'M=Rotate(A,235°,O)', 'dOA=Segment(O,A)', 'dOB=Segment(O,B)', 'dMA=Segment(M,A)', 'dMB=Segment(M,B)', 'g1=Angle(A,O,B)', 'g2=Angle(A,M,B)'],
                   view={'decimals': 0}, styles=[{'names': ['g1'], 'set': {'label': {'show': True}}}, {'names': ['g2'], 'set': {'label': {'show': False}}}, {'names': ['O'], 'set': {'pointFill': 'solid'}}], optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(ang(P['A'], P['O'], P['B']), 110, 1e-2) and near(ang(P['A'], P['M'], P['B']), 55, 1e-2) and near(ang(P['O'], P['A'], P['B']), 35, 1e-2)),
    dict(id='b8', de='Cho hai đường tròn $(O;3)$ và $(P;2{,}5)$ cắt nhau tại $A$ và $B$, $OP=4$.',
         hoi=['Chứng minh $OP$ là đường trung trực của đoạn $AB$.', 'Chứng minh $\\widehat{OAP}=\\widehat{OBP}$.'],
         dap='Chứng minh: $OA=OB$, $PA=PB$ nên $OP$ là trung trực của $AB$; $\\triangle OAP=\\triangle OBP$ (c.c.c).',
         call=dict(commands=['O=(0,0)', 'P=(4,0)', 'c1=Circle(O,3)', 'c2=Circle(P,2.5)', 'A=Intersect(c1,c2,1)', 'B=Intersect(c1,c2,2)', 'dOP=Segment(O,P)', 'dAB=Segment(A,B)'],
                   styles=[{'names': ['O', 'P'], 'set': {'pointFill': 'solid'}}, {'names': ['dOP'], 'set': {'role': 'them'}}], optimize_options={'shape': False, **SLOT}),
         check=lambda P: near(D(P['O'], P['P']), 4) and near(D(P['O'], P['A']), 3) and near(D(P['P'], P['A']), 2.5) and near(D(P['O'], P['B']), 3) and near(D(P['P'], P['B']), 2.5)),
]

PREAMBLE = r'''% !TeX program = xelatex
% !TeX encoding = UTF-8
\documentclass[12pt,a4paper]{article}
\usepackage{fontspec}
\defaultfontfeatures{Ligatures=TeX}
\IfFileExists{vietnamese.ldf}{\usepackage[vietnamese]{babel}}{}
\usepackage[a4paper,top=2cm,bottom=2cm,left=2.5cm,right=2cm]{geometry}
\usepackage{microtype}\setlength{\emergencystretch}{3em}
\usepackage{indentfirst}\setlength{\parindent}{1.2em}
\linespread{1.1}
\usepackage{amsmath,amssymb,mathtools,bm}
\DeclarePairedDelimiter\abs{\lvert}{\rvert}
\DeclarePairedDelimiter\norm{\lVert}{\rVert}
\newcommand{\dd}{\mathop{}\!\mathrm{d}}
\newcommand{\ch}{\mathrel{\vdots}}
\newcommand{\kch}{\mathrel{\not\vdots}}
\DeclareMathOperator{\UCLN}{UCLN}\DeclareMathOperator{\BCNN}{BCNN}
\DeclareMathOperator{\tg}{tg}\DeclareMathOperator{\cotg}{cotg}
\newcommand{\R}{\mathbb R}\newcommand{\N}{\mathbb N}
\usepackage[dvipsnames,svgnames,table]{xcolor}
\usepackage{graphicx,booktabs,array,enumitem}
\setlist{itemsep=2pt,topsep=3pt,parsep=0pt}
\usepackage{tikz}
\setmainfont{texgyrepagella}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]
\AtBeginDocument{\renewcommand{\contentsname}{Mục lục}\renewcommand{\figurename}{Hình}\renewcommand{\tablename}{Bảng}}
\usepackage[unicode,hidelinks]{hyperref}
\pagestyle{empty}
\newcommand{\Bai}[1]{\textbf{Bài #1.}}
\begin{document}
'''


def block(i, p, tikz):
    qs = '\n'.join('\\item ' + q for q in p['hoi'])
    return (
        '\\noindent\\begin{minipage}[c]{0.57\\linewidth}\n'
        '\\Bai{%d} %s\n'
        '\\begin{enumerate}[label=\\alph*),leftmargin=1.6em]\n%s\n\\end{enumerate}\n'
        '\\end{minipage}\\hfill\n'
        '\\begin{minipage}[c]{0.40\\linewidth}\\centering\n%s\n\\end{minipage}\n' % (i, p['de'], qs, tikz.strip()))


def main():
    figs = {}
    with stack(WEB) as S:
        pg = S.newpage(); wait_for(lambda: pg.evaluate("GSClaude.state.status") == 'on', what='nối')
        m = S.mcp(); m.start()
        for i, p in enumerate(PROBLEMS, 1):
            m.call('gs_history', {'action': 'new'})
            call = dict(p['call']); call['title'] = 'Bài %d' % i; call['include_preview'] = True
            r = m.call('gs_draw_figure', call)
            j = r.json
            assert not r.is_error and j['ok'] and r.tikz, (p['id'], r.text[:400])
            ev = j.get('evaluation') or {}
            sc = m.call('gs_get_scene', {'detail': 'full'}).json
            P = {o['name']: o['xy'] for o in sc['objects'] if o.get('xy')}
            good = p['check'](P)
            lint = [(q['level'], q['code']) for q in (ev.get('lint') or [])]
            ti = j.get('tikzInfo') or {}
            print('%-3s verdict=%-4s số liệu khớp=%s lint=%s frame=%s size=%s' % (p['id'], ev.get('verdict'), good, lint, ti.get('frame') or ti.get('frameCm'), ti.get('sizeCm') or ti.get('size')))
            if not good: print('    P=', {k: [round(c, 4) for c in v] for k, v in P.items()})
            assert good, 'số liệu trong đề không khớp hình: ' + p['id']
            figs[p['id']] = r.tikz
            if r.images: open(os.path.join(OUT, 'hinh_%s.png' % p['id']), 'wb').write(r.png())
            open(os.path.join(OUT, 'hinh_%s.tikz.tex' % p['id']), 'w', encoding='utf-8').write(r.tikz)
        assert not S.errors, S.errors

    body = [PREAMBLE,
            '\\begin{center}\n{\\Large\\bfseries PHIẾU BÀI TẬP HÌNH HỌC}\\\\[3pt]\n{\\large Tam giác và đường tròn}\n\\end{center}\n'
            '\\noindent Họ và tên: \\dotfill\\ Lớp: \\makebox[2.5cm]{\\dotfill}\\ Ngày: \\makebox[3cm]{\\dotfill}\n\\bigskip\n\n']
    for i, p in enumerate(PROBLEMS, 1):
        body.append(block(i, p, figs[p['id']]))
        body.append('\n\\medskip\\noindent\\hrule\\medskip\n\n' if i < len(PROBLEMS) else '\n')
    body.append('\\clearpage\n\\begin{center}{\\large\\bfseries ĐÁP SỐ VÀ GỢI Ý (dành cho giáo viên)}\\end{center}\n\\begin{enumerate}[label=\\textbf{Bài \\arabic*.},leftmargin=4.2em]\n')
    for p in PROBLEMS: body.append('\\item ' + p['dap'] + '\n')
    body.append('\\end{enumerate}\n\\vfill\\noindent\\small\\textit{Các hình trong phiếu do Claude vẽ trực tiếp trên Geometry Studio (kết nối MCP), engine thế đẹp, xuất TikZ và dán nguyên văn; số liệu trong đề đã được kiểm lại từ toạ độ hình.}\n\\end{document}\n')
    tex = ''.join(body)
    path = os.path.join(OUT, 'phieu_bai_tap_hinh_hoc_mau.tex')
    open(path, 'w', encoding='utf-8').write(tex)

    # ---- biên dịch 2 lần, đọc log
    for _ in range(2):
        subprocess.run(['timeout', '300', 'xelatex', '-interaction=nonstopmode', 'phieu_bai_tap_hinh_hoc_mau.tex'], cwd=OUT, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    log = open(os.path.join(OUT, 'phieu_bai_tap_hinh_hoc_mau.log'), encoding='utf-8', errors='replace').read()
    errs = len(re.findall(r'^!', log, re.M)); miss = len(re.findall('missing character', log, re.I)); over = len(re.findall('Overfull', log)); under = len(re.findall('Underfull', log))
    print('XeLaTeX: lỗi=%d  Missing character=%d  Overfull=%d  Underfull=%d' % (errs, miss, over, under))
    if errs:
        i = log.index('\n!'); print(log[i:i + 600])
    # lint (mục 11 của quy tắc LaTeX tiếng Việt)
    bad = []
    for lineno, line in enumerate(tex.split('\n'), 1):
        if re.search(r'\\(t|c)?frac([^a-zA-Z]|$)|\\over([^a-zA-Z]|$)|\\atop([^a-zA-Z]|$)', line): bad.append((lineno, 'frac/over'))
        if re.search(r'\\begin\{eqnarray|inputenc|\{T1\}|vntex|utf8x', line): bad.append((lineno, 'khai báo cấm'))
    print('lint nguồn:', 'sạch' if not bad else bad)
    ok = errs == 0 and miss == 0 and not bad
    pdf = os.path.join(OUT, 'phieu_bai_tap_hinh_hoc_mau.pdf')
    if os.path.exists(pdf):
        subprocess.run(['pdftoppm', '-r', '70', '-png', pdf, os.path.join(OUT, 'trang')], check=False)
        print('trang:', sorted(f for f in os.listdir(OUT) if f.startswith('trang')))
    sys.exit(0 if ok else 1)


main()
