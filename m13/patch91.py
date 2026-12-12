#!/usr/bin/env python3
# patch91: sổ tay cho Claude (worker/src/help.js, đề tài gs_help) biết các lệnh có ở web chính v14.x nhưng không có ở web v9.4:
#   tâm và đường tròn của tam giác, trục đẳng phương, tiếp tuyến chung, họ đường + đường bao, tích phân, bất phương trình / quy hoạch tuyến tính.
# Mọi điều viết ở đây đã được chạy thử trên web v14.4 thật (qua GSClaude.ops): xem NOTES.md mục v14.4.
# (v14.4, sau khi cài: id ví dụ đổi từ 'incircle' thành 'incenter-incircle' vì trùng id của ví dụ Bài 6; A=(2.6,5.8) để mọi góc ≥ 50° và gs_evaluate không cảnh báo.)
# Dùng: python3 -I m13/patch91.py   (chạy lại được: bản gốc lưu help.js.bak-r91, nhận biết bằng dấu "TRIANGLE CENTRES")
import os, sys, shutil
R = os.path.dirname(os.path.abspath(__file__))
P = f'{R}/../worker/src/help.js'
s = open(P, encoding='utf8').read()
if 'TRIANGLE CENTRES' in s:
    print('patch91: help.js đã có nội dung này, bỏ qua'); sys.exit(0)
shutil.copyfile(P, P + '.bak-r91')

def rep1(s, old, new, tag):
    c = s.count(old)
    if c != 1: sys.exit(f'LỖI {tag}: khớp {c} lần, cần 1')
    return s.replace(old, new)

# 1. COMMANDS: khối lệnh mới (đặt ngay trước dòng "Errors:")
s = rep1(s, 'Errors: the reply has {error, hint}.', '''TRIANGLE CENTRES each makes ONE derived point (exact; survives the optimizer; name it yourself):
                 H=Orthocenter(A,B,C)  G=Centroid(A,B,C)  I=Incenter(A,B,C)  O=Circumcenter(A,B,C)  J=Excenter(A,B,C,k) excentre opposite the k-th vertex (k=1..3, default 1 = opposite A)
                 T=TriangleCenter(A,B,C,n)  n: 1 incentre, 2 centroid, 3 circumcentre, 4 orthocentre (same objects as the four commands above)
TRIANGLE CIRCLES k=Incircle(A,B,C)   x=Excircle(A,B,C,k) (excircle opposite the k-th vertex)   n9=NinePointCircle(A,B,C) (Euler circle). Do NOT name an object e (Euler's number).
                 Soi fact does not read these three circle kinds: for claims about an incircle build Circle(I,D) with D a tangent point (gs_help "facts", limits).
TWO CIRCLES      r=RadicalAxis(c1,c2) one line   CommonTangent(c1,c2) creates ALL common tangents (up to 4; auto names, the LAST gets your name: read "created"); CommonTangent(c1,c2,k), k=1..4, makes exactly one. For two circles outside each other k=1,2 are the EXTERNAL tangents and k=3,4 the INTERNAL ones.
FAMILIES         F=Family(shape,P) draws many positions of a line / circle / polygon while the moving point P slides (P must be a point ON a line, segment, ray or circle, e.g. P=Point(Segment(A,B))); E=Envelope(F) the envelope curve of a family of lines or circles (error "không có đường bao rõ ràng" when the lines are parallel or all pass through one point).
CALCULUS         f(x)=..., g(x)=...; I=Integral(f,a,b) shades the area between f and the x-axis and gives the value; J=IntegralBetween(f,g,a,b) the area between two graphs; R=Roots(f,a,b); E=Extremum(f,a,b).
INEQUALITIES     a: x+y<=4   b: x>=0   (write the NAME, a colon, then the inequality); R=Region(a,b,c) shades only the solution region (it switches the single shadings off). Vertices() (NO name before it) creates the vertices O, A, B, C... of a BOUNDED region; Maximize(2x+3y, P) / Minimize(...) draws the level line through the optimal vertex. All of these are graph-like: the pose optimizer and gs_evaluate refuse such figures (see limits); gs_tikz and gs_screenshot work.
Errors: the reply has {error, hint}.''', 'commands')

# 2. QUICKSTART: danh sách loại đối tượng
s = rep1(s, 'TP (tangent point), RV (regular-polygon vertex), Ctr (centre).',
         'TP (tangent point), RV (regular-polygon vertex), Ctr (centre), Orth/Cen/Inc/Cir/ExCen (triangle centres), InCirc/ExCirc/Nine (triangle circles), CTan (common tangent), Rad (radical axis), Fam/Env (family/envelope), Fn (function), FCalc (integral/roots/extremum value), Ineq/Sys/IVert/Impl (inequality, region, region vertex, level line).', 'kinds')

# 3. ENGINE + LIMITS: các hình mà engine từ chối
s = rep1(s, 'The optimizer does not run on figures with function graphs, coordinate axes (TZ.axes) or a hand-set clipping window (see limits);',
         'The optimizer does not run on figures with function graphs, inequalities / regions, integrals, coordinate axes (TZ.axes) or a hand-set clipping window (see limits);', 'engine')
s = rep1(s, '• The pose optimizer/evaluation do not run on figures with function graphs, coordinate axes, or a hand-set window; TikZ still works.',
         '• The pose optimizer/evaluation do not run on figures with function graphs, inequalities / regions, integrals, coordinate axes, or a hand-set window (reply: "Engine không dùng được ở hình này: …"); TikZ and screenshots still work. Triangle centres, triangle circles, radical axes, common tangents, families and envelopes DO go through the optimizer like any construction.', 'limits')

# 4. FACTS: giới hạn với các đối tượng mới
s = rep1(s, '• Numeric givens (AB = 6, angle 50 degrees) must come from constructions',
         '• Triangle centres (Orthocenter, Centroid, Incenter, Circumcenter, Excenter, TriangleCenter) are ordinary points: use them in any claim (center H : A B C : H). The CIRCLES made by Incircle / Excircle / NinePointCircle are NOT read (gs_read_figure says so in its notes): build Circle(I,D) with a tangent point D when a claim needs that circle. Common tangents, radical axes (RadicalAxis), families and envelopes are not read as objects: speak about them through named points on them (Intersect...).\n• Numeric givens (AB = 6, angle 50 degrees) must come from constructions', 'facts')

# 5. hai ví dụ mới (test_help_examples.py chạy lại cả hai trên web thật)
s = rep1(s, '''      commands: ['O=(0,0)', 'P=(4,0)', 'c1=Circle(O,3)', 'c2=Circle(P,2.5)', 'A=Intersect(c1,c2,1)', 'B=Intersect(c1,c2,2)', 'dOP=Segment(O,P)', 'dAB=Segment(A,B)'],
      styles: [{ names: ['O', 'P'], set: { pointFill: 'solid' } }, { names: ['dOP'], set: { role: 'them' } }],
    },
  },
];''', '''      commands: ['O=(0,0)', 'P=(4,0)', 'c1=Circle(O,3)', 'c2=Circle(P,2.5)', 'A=Intersect(c1,c2,1)', 'B=Intersect(c1,c2,2)', 'dOP=Segment(O,P)', 'dAB=Segment(A,B)'],
      styles: [{ names: ['O', 'P'], set: { pointFill: 'solid' } }, { names: ['dOP'], set: { role: 'them' } }],
    },
  },
  {
    id: 'incenter-incircle',
    title: 'Tam giác ABC ngoại tiếp đường tròn (I)',
    problem: 'Cho tam giác ABC có đường tròn nội tiếp (I). Vẽ hình và nối I với ba đỉnh.',
    why: 'Incenter and Incircle are derived (exact) objects: the incircle touches the three sides whatever the optimizer does. IA, IB, IC are the bisectors drawn as Segments (role them). Excircle(A,B,C,k) and NinePointCircle(A,B,C) work the same way. Soi fact does not read these circle kinds.',
    call: {
      title: 'Bài 9',
      commands: ['B=(0,0)', 'C=(7,0)', 'A=(2.6,5.8)', 'tam=Polygon(A,B,C)', 'I=Incenter(A,B,C)', 'k=Incircle(A,B,C)', 'dAI=Segment(A,I)', 'dBI=Segment(B,I)', 'dCI=Segment(C,I)'],
      styles: [{ names: ['I'], set: { pointFill: 'solid' } }, { names: ['dAI', 'dBI', 'dCI'], set: { role: 'them' } }],
    },
  },
  {
    id: 'common-tangents',
    title: 'Hai đường tròn ở ngoài nhau và hai tiếp tuyến chung ngoài',
    problem: 'Cho hai đường tròn (O; 2) và (P; 1,5) ở ngoài nhau, OP = 6. Một tiếp tuyến chung ngoài tiếp xúc (O) tại A và (P) tại B. Vẽ hình.',
    why: 'CommonTangent(c1,c2,k) makes one common tangent: k=1,2 are the external ones, k=3,4 the internal ones (for two circles outside each other). Without k the command creates all four with auto names. The tangent points are the feet of the perpendiculars from O and P (helper lines h1, h2 hidden); the tangent line t1 is hidden and drawn as the Segment AB.',
    call: {
      title: 'Bài 10',
      commands: ['O=(0,0)', 'P=(6,0)', 'c1=Circle(O,2)', 'c2=Circle(P,1.5)', 't1=CommonTangent(c1,c2,1)', 'h1=PerpendicularLine(O,t1)', 'A=Intersect(h1,t1)', 'h2=PerpendicularLine(P,t1)', 'B=Intersect(h2,t1)', 'dAB=Segment(A,B)', 'dOA=Segment(O,A)', 'dPB=Segment(P,B)', 'dOP=Segment(O,P)', 'gA=Angle(O,A,B)', 'gB=Angle(A,B,P)'],
      hide: ['t1', 'h1', 'h2'],
      styles: [{ names: ['O', 'P'], set: { pointFill: 'solid' } }, { names: ['dOA', 'dPB', 'dOP'], set: { role: 'them' } }],
    },
  },
];''', 'examples')

open(P, 'w', encoding='utf8').write(s)
print('patch91 OK')
