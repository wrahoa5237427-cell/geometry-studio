/* help.js — tài liệu cho CLAUDE (gs_help, tài nguyên MCP). Viết bằng tiếng Anh có thuật ngữ tiếng Việt của web.
 * Mọi điều khẳng định ở đây đã được thử trên web thật (test/test_help_examples.py chạy lại TẤT CẢ ví dụ trong EXAMPLES). */

import { FACTS_SYNTAX } from './facts_syntax.js';

/* ---- Ví dụ: tham số của gs_draw_figure + ghi chú. Test chạy từng cái, đòi ok=true, không lỗi lint mức "bad". ---- */
import { SKILL_DOCS } from './skill_docs.js';

export const EXAMPLES = [
  {
    id: 'right-altitude',
    title: 'Tam giác ABC vuông tại A, đường cao AH',
    problem: 'Cho tam giác ABC vuông tại A (AB = 6, AC = 4,5). Kẻ đường cao AH.',
    why: 'Right angles come from axis-aligned coordinates (exact). Numbers in the statement are given as visible Distance objects, so the optimizer keeps them. Helper lines a, h are hidden; the altitude is drawn as a Segment (thin dashed "them" role). Angle objects give the right-angle squares at A and H.',
    call: {
      title: 'Bài 1',
      commands: ['A=(0,0)', 'B=(6,0)', 'C=(0,4.5)', 'tam=Polygon(A,B,C)', 'a=Line(B,C)', 'h=PerpendicularLine(A,a)', 'H=Intersect(h,a)', 'dAH=Segment(A,H)', 'gA=Angle(B,A,C)', 'gH=Angle(A,H,B)'],
      hide: ['a', 'h'],
      styles: [{ names: ['dAH'], set: { role: 'them' } }],
      optimize_options: { shape: false },
    },
  },
  {
    id: 'isosceles',
    title: 'Tam giác ABC cân tại A, trung tuyến AM',
    problem: 'Cho tam giác ABC cân tại A, M là trung điểm BC. Vẽ AM.',
    why: 'Isosceles by symmetric coordinates. ticks mark equal sides, arcs mark equal base angles, AM is the extra construction (role them). Polygon fill removed with fill 0.',
    call: {
      title: 'Bài 2',
      commands: ['B=(0,0)', 'C=(6,0)', 'A=(3,4)', 'tam=Polygon(A,B,C)', 'dAB=Segment(A,B)', 'dAC=Segment(A,C)', 'gB=Angle(A,B,C)', 'gC=Angle(B,C,A)', 'M=Midpoint(B,C)', 'dAM=Segment(A,M)', 'gM=Angle(A,M,C)'],
      styles: [
        { names: ['dAB', 'dAC'], set: { ticks: 1 } },
        { names: ['gB', 'gC'], set: { arcs: 1, label: { show: false } } },
        { names: ['dAM'], set: { role: 'them' } },
        { names: ['M'], set: { pointFill: 'solid' } },
        { names: ['tam'], set: { fill: 0 } },
      ],
    },
  },
  {
    id: 'circumcircle',
    title: 'Đường tròn (O) ngoại tiếp tam giác nhọn ABC, đường kính AD',
    problem: 'Cho tam giác nhọn ABC nội tiếp đường tròn (O). Vẽ đường kính AD.',
    why: 'Circle(A,B,C) is exact; O=Center(c); the antipode D is Reflect(A,O) (point reflection), so D is on the circle exactly. Free points: only A, B, C.',
    call: {
      title: 'Bài 3',
      commands: ['A=(0,4)', 'B=(-3.7,-1.5)', 'C=(3.46,-2)', 'tam=Polygon(A,B,C)', 'c=Circle(A,B,C)', 'O=Center(c)', 'D=Reflect(A,O)', 'dAD=Segment(A,D)', 'dDB=Segment(D,B)', 'dDC=Segment(D,C)'],
      styles: [{ names: ['O'], set: { pointFill: 'solid' } }, { names: ['tam'], set: { fill: 0 } }],
    },
  },
  {
    id: 'tangents',
    title: 'Hai tiếp tuyến AB, AC của (O); OA cắt BC tại H',
    problem: 'Từ điểm A nằm ngoài đường tròn (O; 3) kẻ các tiếp tuyến AB, AC (B, C là tiếp điểm). OA cắt BC tại H.',
    why: 'Tangent(A,c) creates BOTH tangent points and both tangent lines; on an empty page the two tangent points are auto-named B and C, the first tangent line f and the second one gets YOUR name (tt) — read the "created" list of the result to be sure of the names. Hide both lines and draw the tangent segments yourself. Radii OB, OC drawn thin (role them); right-angle marks at B and C via Angle.',
    call: {
      title: 'Bài 4',
      commands: ['O=(0,0)', 'A=(5,0)', 'c=Circle(O,3)', 'tt=Tangent(A,c)', 'dAB=Segment(A,B)', 'dAC=Segment(A,C)', 'dBC=Segment(B,C)', 'dOA=Segment(O,A)', 'H=Intersect(dOA,dBC)', 'dOB=Segment(O,B)', 'dOC=Segment(O,C)', 'gB=Angle(A,B,O)', 'gC=Angle(O,C,A)'],
      hide: ['f', 'tt'],
      styles: [{ names: ['dOB', 'dOC'], set: { role: 'them' } }, { names: ['O', 'H'], set: { pointFill: 'solid' } }],
    },
  },
  {
    id: 'parallelogram',
    title: 'Hình bình hành ABCD, hai đường chéo cắt nhau tại O',
    problem: 'Cho hình bình hành ABCD. Hai đường chéo AC và BD cắt nhau tại O.',
    why: 'C is built as Translate(D, Vector(A,B)) so ABCD is a parallelogram for any positions of A, B, D (the optimizer may move A, B, D freely and the property stays true).',
    call: {
      title: 'Bài 5',
      commands: ['A=(0,0)', 'B=(6,0)', 'D=(1,4.5)', 'u=Vector(A,B)', 'C=Translate(D,u)', 'abcd=Polygon(A,B,C,D)', 'dAC=Segment(A,C)', 'dBD=Segment(B,D)', 'O=Intersect(dAC,dBD)'],
      hide: ['u'],
      styles: [{ names: ['abcd'], set: { fill: 0 } }, { names: ['O'], set: { pointFill: 'solid' } }],
    },
  },
  {
    id: 'incircle',
    title: 'Đường tròn nội tiếp tam giác ABC (tâm I, tiếp điểm H trên BC)',
    problem: 'Cho tam giác ABC. Đường tròn (I) nội tiếp tam giác, tiếp xúc BC tại H.',
    why: 'I = intersection of two angle bisectors (AngleBisector(B,A,C): vertex in the MIDDLE); H = foot of the perpendicular from I to BC; the circle Circle(I,H) is then exactly tangent to the three sides. All helper lines are hidden.',
    call: {
      title: 'Bài 6',
      commands: ['A=(1.2,4.6)', 'B=(0,0)', 'C=(6.4,0)', 'tam=Polygon(A,B,C)', 'bA=AngleBisector(B,A,C)', 'bB=AngleBisector(C,B,A)', 'I=Intersect(bA,bB)', 'bc=Line(B,C)', 'p=PerpendicularLine(I,bc)', 'H=Intersect(p,bc)', 'w=Circle(I,H)', 'dIH=Segment(I,H)'],
      hide: ['bA', 'bB', 'bc', 'p'],
      styles: [{ names: ['dIH'], set: { role: 'them' } }, { names: ['I'], set: { pointFill: 'solid' } }, { names: ['tam'], set: { fill: 0 } }],
    },
  },
  {
    id: 'inscribed-angle',
    title: 'Góc ở tâm 110° và góc nội tiếp cùng chắn cung AB',
    problem: 'Cho đường tròn (O), góc ở tâm AOB = 110°. M là điểm trên cung lớn AB. Tính góc AMB.',
    why: 'Points on a circle at an exact angle: B=Rotate(A,110°,O) and M=Rotate(A,235°,O) (derived points, so exact). Angle objects with label shown give the measures the problem talks about; both measures are labelled; view {decimals:0} prints 110° and 55° instead of 110.00°, 55.00° (decimals is global: use 1 or 2 when angles are not whole numbers).',
    call: {
      title: 'Bài 7',
      commands: ['O=(0,0)', 'A=(3,0)', 'c=Circle(O,A)', 'B=Rotate(A,110°,O)', 'M=Rotate(A,235°,O)', 'dOA=Segment(O,A)', 'dOB=Segment(O,B)', 'dMA=Segment(M,A)', 'dMB=Segment(M,B)', 'g1=Angle(A,O,B)', 'g2=Angle(A,M,B)'],
      view: { decimals: 0 },
      styles: [{ names: ['g1'], set: { label: { show: true } } }, { names: ['g2'], set: { label: { show: true } } }, { names: ['O'], set: { pointFill: 'solid' } }],
      optimize_options: { shape: false },
    },
  },
  {
    id: 'two-circles',
    title: 'Hai đường tròn (O) và (P) cắt nhau tại A, B',
    problem: 'Cho hai đường tròn (O; 3) và (P; 2,5) cắt nhau tại A và B. Vẽ đường nối tâm OP và dây chung AB.',
    why: 'Intersect(c1,c2,1) and Intersect(c1,c2,2) pick the first/second intersection point (without the number, Intersect creates BOTH points and names only the last one).',
    call: {
      title: 'Bài 8',
      commands: ['O=(0,0)', 'P=(4,0)', 'c1=Circle(O,3)', 'c2=Circle(P,2.5)', 'A=Intersect(c1,c2,1)', 'B=Intersect(c1,c2,2)', 'dOP=Segment(O,P)', 'dAB=Segment(A,B)'],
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
];

/* ---- GSFacts: CÔNG THỨC DỰNG "giả thiết → lệnh dựng" và ví dụ giải trọn bài. test/test_help_examples.py chạy lại TẤT CẢ trên web thật:
   dựng (commands) → di chuyển điểm trượt (moves) → gs_check_facts (claims) và đòi đúng trạng thái 'expect' (và đúng phán quyết cho 'wrong'). ---- */
export const FACT_RECIPES = [
  { id: 'right-at-A', given: 'right angle at A (tam giác vuông tại A)', commands: ['A=(0,0)', 'B=(6,0)', 'ab=Line(A,B)', 'g=PerpendicularLine(A,ab)', 'C=Point(g)'], moves: [{ name: 'C', x: 0, y: 4.5 }], claims: ['right B A C'] },
  { id: 'isosceles-at-A', given: 'isosceles at A (AB = AC)', commands: ['B=(0,0)', 'C=(6,0)', 'm=PerpendicularBisector(B,C)', 'A=Point(m)'], moves: [{ name: 'A', x: 3, y: 4 }], claims: ['iso A : B C', 'eq AB = AC'] },
  { id: 'midpoint', given: 'M is the midpoint of BC', commands: ['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'M=Midpoint(B,C)'], claims: ['mid M B C'] },
  { id: 'foot', given: 'H is the foot of the altitude from A (AH ⟂ BC, H on BC)', commands: ['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'bc=Line(B,C)', 'ha=PerpendicularLine(A,bc)', 'H=Intersect(ha,bc)'], claims: ['foot H A | B C'] },
  { id: 'point-on-circle', given: 'circle with diameter BC, A on the circle (so the angle at A is right)', commands: ['B=(0,0)', 'C=(6,0)', 'O=Midpoint(B,C)', 'c=Circle(O,B)', 'A=Point(c)'], moves: [{ name: 'A', x: 1.5, y: 2.6 }], claims: ['right B A C', 'on (O;B) : A'] },
  { id: 'tangent', given: 'line AP tangent to circle (O) at A', commands: ['O=(0,0)', 'B=(3,0)', 'c=Circle(O,B)', 'A=Point(c)', 'oa=Line(O,A)', 't=PerpendicularLine(A,oa)', 'P=Point(t)'], moves: [{ name: 'A', x: 1.8, y: 2.4 }, { name: 'P', x: 4.2, y: 1.2 }], claims: ['tan P A | (O) : A', 'perp O A | A P'] },
  { id: 'given-angle', given: 'angle BAC = 60 degrees', commands: ['A=(0,0)', 'B=(6,0)', 'Q=Rotate(B,60°,A)', 'r=Line(A,Q)', 'C=Point(r)'], moves: [{ name: 'C', x: 2, y: 3.46 }], claims: ['ang B A C = 60'] },
  { id: 'given-length', given: 'AB = 6 (a given length)', commands: ['A=(0,0)', 'C=(2,5)', 'c=Circle(A,6)', 'B=Point(c)'], moves: [{ name: 'B', x: 6, y: 0 }], claims: ['eq AB = 6'] },
  { id: 'parallel', given: 'AD parallel to BC', commands: ['A=(0,0)', 'B=(5,0)', 'C=(1,3)', 'bc=Line(B,C)', 'p=Line(A,bc)', 'D=Point(p)'], moves: [{ name: 'D', x: -2, y: 2.5 }], claims: ['par A D | B C'] },
  { id: 'concyclic', given: 'D on the circle through A, B, C', commands: ['A=(0,0)', 'B=(5,0)', 'C=(1,3)', 'c=Circle(A,B,C)', 'D=Point(c)'], moves: [{ name: 'D', x: 4, y: 2.5 }], claims: ['cyc A B C D'] },
];
export const FACT_EXAMPLES = [
  {
    id: 'right-altitude-facts', problem: 'Cho tam giác ABC vuông tại A, đường cao AH, M là trung điểm BC. Chứng minh AB² = BH·BC, AH² = BH·CH và AM = BM.',
    commands: ['A=(0,0)', 'B=(6,0)', 'ab=Line(A,B)', 'g=PerpendicularLine(A,ab)', 'C=Point(g)'], moves: [{ name: 'C', x: 0, y: 4.5 }],
    commands2: ['bc=Line(B,C)', 'hh=PerpendicularLine(A,bc)', 'H=Intersect(hh,bc)', 'M=Midpoint(B,C)', 'tam=Polygon(A,B,C)'],
    claims: ['tri A B C', 'right B A C', 'foot H A | B C', 'col B H C', 'between B H C', 'mid M B C', 'sim H B A ~ A B C', 'eq AB^2 = BH*BC', 'eq AH^2 = BH*CH', 'eq AM = BM'], expect: 'ALL_VERIFIED',
    wrong: [{ claim: 'cyc A B C M', verdict: 'SAI', why: 'B, M, C are collinear: M is the midpoint of BC, so ABCM is not a quadrilateral' }, { claim: 'sim H B A ~ A C B', verdict: 'SAI', why: 'right triangle but wrong vertex correspondence' }],
  },
  {
    id: 'orthic-facts', problem: 'Tam giác ABC nhọn, các đường cao BE, CF cắt nhau tại H. Chứng minh BCEF và AFHE nội tiếp; △AEF ∼ △ABC.',
    commands: ['A=(1.5,3.5)', 'B=(0,0)', 'C=(5,0)', 'ab=Line(A,B)', 'ac=Line(A,C)', 'hb=PerpendicularLine(B,ac)', 'E=Intersect(hb,ac)', 'hc=PerpendicularLine(C,ab)', 'F=Intersect(hc,ab)', 'H=Intersect(hb,hc)'],
    claims: ['tri A B C', 'foot E B | A C', 'foot F C | A B', 'inter H : B E | C F', 'cycquad B C E F', 'cycquad A F H E', 'sim A E F ~ A B C', 'ang A E F = ang A B C', 'eq AE*AC = AF*AB', 'onseg E A C', 'onseg F A B'], expect: 'ALL_VERIFIED',
    wrong: [{ claim: 'cycquad B C F E', verdict: 'SAI', why: 'right four points but the order B-C-F-E is not around the perimeter (BCEF is)' }, { claim: 'sim A E F ~ A C B', verdict: 'SAI', why: 'the correspondence is E↔B, F↔C' }],
  },
];

const exampleText = ex => `### ${ex.title}\nProblem: ${ex.problem}\n${ex.why}\ngs_draw_figure arguments:\n${JSON.stringify(ex.call)}`;

export const TOPICS = ['quickstart', 'giai', 'trinh_bay', 'hang_loat', 'mau', 'khung', 'commands', 'styles', 'tikz', 'engine', 'worksheet', 'examples', 'facts', 'limits'];

const QUICKSTART = `GEOMETRY STUDIO — QUICKSTART FOR CLAUDE
You drive the teacher's real Geometry Studio page (Vietnamese plane-geometry editor, command bar like GeoGebra, exports TikZ). The teacher watches every step; each tool call is ONE undo step.

FASTEST PATH (worksheet figure)
1. gs_status once. 2. gs_help "worksheet" once. 3. Per problem call gs_draw_figure {title, commands, hide, styles, optimize_options}. It clears the page, builds, hides helpers, styles, runs the pose optimizer, evaluates, and returns: objects, strokes (everything visible that is not a point), optimizer report, evaluation (lint), TikZ code and a preview PNG.
4. LOOK at the preview and the "strokes"/"evaluation". Fix with gs_run / gs_edit, then gs_screenshot + gs_tikz again. 5. Paste the TikZ returned by the tool VERBATIM into the document.

GOLDEN RULES
1. CONSTRUCT, do not compute. Derived points (midpoints, feet, intersections, tangent points, circumcentres, reflections, rotations, translations) come from commands, never from coordinates you calculated. Properties then hold exactly and survive the optimizer.
2. FEW FREE POINTS with simple coordinates (integers or .5). Properties that are special positions (right angle at A, isosceles, equal sides) may be given by exact coordinates (A=(0,0), B=(6,0), C=(0,4.5); B=(0,0), C=(6,0), A=(3,4)) — never by rounded decimals such as 1.4142.
3. STROKES COME FROM THE PROBLEM. Draw only what the statement mentions or the solution needs. Infinite lines (Line, PerpendicularLine, PerpendicularBisector, AngleBisector, Tangent lines) are drawn across the WHOLE frame: use them to construct, then hide them ("hide") and draw the visible stroke with Segment. Keep a Line visible only if the problem has a line (d, Δ...).
4. PROPERTIES COME FROM THE PROBLEM. Do not fake a property (parallel, equal, tangent, collinear) by near-equal numbers; build it. Mark right angles with Angle objects (90° shows a square, no number), equal segments with style ticks, equal angles with style arcs.
5. NAME EVERY OBJECT YOURSELF; do not nest commands. Nested calls (Intersect(PerpendicularLine(A,Line(B,C)),Line(B,C))) create extra auto-named objects (f, g, h...) and duplicates. Write g=Line(B,C), h=PerpendicularLine(A,g), H=Intersect(h,g).
6. NAMING RULES (enforced by the page). Letters and digits only, a digit never first; no apostrophe (A'), no underscore. Points: single capitals A..Z. Everything else: lowercase words. A NEW name must not be spellable as a product of existing names or a function name: with A and B present, AB, A1, AB1 fail; tg, sin, cos, tan, ln, log, pi, e fail; with an object g present, gB fails. Auto-named objects occupy f, g, h, i, j... and capitals. Safe pattern: a short word with at least one letter no object uses: tam, dcao, dAH (not "AH"), goc1, hb, c1, w. After creating, you may rename (gs_edit rename) to A1, H1 (shown as A₁, H₁ in labels); the command bar just cannot create such a name by itself.
7. NUMBERS IN THE STATEMENT (AB = 6, góc A = 50°): the optimizer only protects properties it can see. A length/angle typed as plain coordinates is NOT protected and may be nudged (6 -> 5.9). Either show the number as a visible Distance(A,B) / Angle(...) object (it is pinned and printed on the figure), or call with optimize_options {shape:false} (keeps your coordinates; still picks orientation, size, label places) — use shape:false whenever the figure must be to scale and the numbers are not displayed.
8. CHECK. Never claim a figure is right without looking at the preview and evaluation.lint (bad/warn items: dangling point, labels on strokes, near-right angles, fake-equal lengths, too-close points).

WHAT THE REPLIES LOOK LIKE
Every result is JSON. A failing command returns {ok:false, error, hint}: read the hint (syntax, naming). Objects are described as {name, kind, def, value, xy|number}. Kinds: P point, Mid, Inter, On (point on object), Foot, Seg, Line, Ray, Circ/Circ3/CircR, Perp, Par, PBis, ABis, Poly, Ang, Len, RefL/RefP/Rot/Dil/Tr (transforms), TP (tangent point), RV (regular-polygon vertex), Ctr (centre), Orth/Cen/Inc/Cir/ExCen (triangle centres), InCirc/ExCirc/Nine (triangle circles), CTan (common tangent), Rad (radical axis), Fam/Env (family/envelope), Fn (function), FCalc (integral/roots/extremum value), Ineq/Sys/IVert/Impl (inequality, region, region vertex, level line).
SOLVING OR PROVING (not just drawing)? Read gs_help(topic="giai") FIRST (how the teacher wants the solution written, one problem or a batch), then gs_help "facts": the fact-checker GSFacts (gs_read_figure, gs_check_facts) makes sure every statement about the figure is true, and gs_audit_solution checks the clean text before you hand it over.
More: gs_help topics commands, styles, tikz, engine, worksheet, examples, facts, limits.`;

const COMMANDS = `COMMANDS (type in gs_run / gs_draw_figure "commands"; one per line; lines starting # or // are ignored)
Definition: name=expression. Re-typing a free point (A=(1,1)) MOVES it. A name already used by another kind of object is an error.
Numbers: 6, 4.5, 1/2, sqrt(3)/2, pi, cos(30°), sin(60°); angles are written with ° (degrees). Decimal point is "." in commands.

FREE POINTS      A=(x,y)             — coordinates may be expressions: A=(1/2,sqrt(3)/2), B=(2*cos(30°),2*sin(30°))
POINT ON OBJECT  P=Point(c)          — slides on a line/segment/circle/graph; starts at angle 0 on a circle, at the middle of a segment. Move it later with gs_edit move {name,x,y} (snaps to the object). To get a point on a circle at an exact angle use Rotate instead (exact, derived).
MIDPOINT         M=Midpoint(A,B)
CENTRE           O=Center(c)         — centre of a circle/arc
INTERSECTION     P=Intersect(a,b)    — creates ALL intersection points (up to 2) and names only the LAST P (the others get auto names!). Use Intersect(a,b,1) / Intersect(a,b,2) for exactly one point. Works for lines, segments, rays, circles.
SEGMENT/LINES    s=Segment(A,B)  l=Line(A,B)  r=Ray(A,B)  v=Vector(A,B)  pl=Polyline(A,B,C,...)
                 p=Line(A,g)  parallel to g through A     q=PerpendicularLine(A,g)  perpendicular to g through A
                 m=PerpendicularBisector(A,B)  (trung trực)    b=AngleBisector(A,V,B)  (V is the VERTEX, in the middle)
POLYGON          t=Polygon(A,B,C,...)  — lightly filled by default (style fill 0 removes). Sides are drawn as part of the polygon.
                 Polygon(A,B,n)  regular n-gon on the side AB (counter-clockwise from A to B): creates the other vertices with auto names + the polygon (name the polygon: tg3=Polygon(A,B,3) is not allowed because tg is a function; use tam=Polygon(A,B,3)). Equilateral triangle: Polygon(A,B,3). Square: Polygon(A,B,4).
CIRCLES          c=Circle(O,A) centre+point    c=Circle(O,3) centre+radius    c=Circle(A,B,C) through 3 points    k=Compass(A,B,C) radius |AB|, centre C
ARCS             Semicircle(A,B)   CircularArc(O,A,B) centre, start, end (counter-clockwise)   CircumcircularArc(A,B,C) through 3 points   CircularSector(O,A,B)   CircumcircularSector(A,B,C)
TANGENT          Tangent(A,c) from an OUTSIDE point: creates both tangent points (kind TP, auto-named) and both tangent lines (auto-named; the last gets your name). Hide the lines, draw Segment(A,B), Segment(A,C). For A ON the circle (centre O): g=Line(O,A), t=PerpendicularLine(A,g).  Polar(A,c) polar line.
TRANSFORMS       Reflect(A,g) across a line   Reflect(A,O) through a point (antipode on a circle)   Rotate(A,60°,O) counter-clockwise   Dilate(A,k,O) homothety   Translate(A,v) by a vector
MEASURES         g=Angle(A,V,B) interior angle at V (<=180°, vertex in the middle); shows an arc + value (a right angle shows a square, no number)
                 d=Distance(A,B) shows the length printed on the segment's middle (a visible measure is PINNED by the optimizer)   S=Area(t)   k=Slope(l)
CONICS/OTHER     Ellipse(F1,F2,P)  Hyperbola(F1,F2,P)  Parabola(F,l)  Conic(5 points)  Locus(P,Q)  Slider(min,max,step)
FUNCTIONS        f(x)=x^2-2x, Derivative(f), Roots(f,a,b), Extremum(f,a,b), InflectionPoint(f,a,b), Tangent(x0,f): graphs exist but the pose optimizer does not handle figures with graphs or axes (see limits).
TRIANGLE CENTRES each makes ONE derived point (exact; survives the optimizer; name it yourself):
                 H=Orthocenter(A,B,C)  G=Centroid(A,B,C)  I=Incenter(A,B,C)  O=Circumcenter(A,B,C)  J=Excenter(A,B,C,k) excentre opposite the k-th vertex (k=1..3, default 1 = opposite A)
                 T=TriangleCenter(A,B,C,n)  n: 1 incentre, 2 centroid, 3 circumcentre, 4 orthocentre (same objects as the four commands above)
TRIANGLE CIRCLES k=Incircle(A,B,C)   x=Excircle(A,B,C,k) (excircle opposite the k-th vertex)   n9=NinePointCircle(A,B,C) (Euler circle). Do NOT name an object e (Euler's number).
                 Soi fact does not read these three circle kinds: for claims about an incircle build Circle(I,D) with D a tangent point (gs_help "facts", limits).
TWO CIRCLES      r=RadicalAxis(c1,c2) one line   CommonTangent(c1,c2) creates ALL common tangents (up to 4; auto names, the LAST gets your name: read "created"); CommonTangent(c1,c2,k), k=1..4, makes exactly one. For two circles outside each other k=1,2 are the EXTERNAL tangents and k=3,4 the INTERNAL ones.
FAMILIES         F=Family(shape,P) draws many positions of a line / circle / polygon while the moving point P slides (P must be a point ON a line, segment, ray or circle, e.g. P=Point(Segment(A,B))); E=Envelope(F) the envelope curve of a family of lines or circles (error "không có đường bao rõ ràng" when the lines are parallel or all pass through one point).
CALCULUS         f(x)=..., g(x)=...; I=Integral(f,a,b) shades the area between f and the x-axis and gives the value; J=IntegralBetween(f,g,a,b) the area between two graphs; R=Roots(f,a,b); E=Extremum(f,a,b).
INEQUALITIES     a: x+y<=4   b: x>=0   (write the NAME, a colon, then the inequality); R=Region(a,b,c) shades only the solution region (it switches the single shadings off). Vertices() (NO name before it) creates the vertices O, A, B, C... of a BOUNDED region; Maximize(2x+3y, P) / Minimize(...) draws the level line through the optimal vertex. All of these are graph-like: the pose optimizer and gs_evaluate refuse such figures (see limits); gs_tikz and gs_screenshot work.
Errors: the reply has {error, hint}. "Không hiểu “X”" usually means a NAME problem (see naming rules) or a typo in a command; the hint says which.`;

const STYLES = `STYLES (gs_edit {action:"style", names, set:{...}, reset:[...]} or gs_draw_figure "styles")
ROLE (the main styling tool; sets colour+weight+dash together; theme "mau" = ink blue / grey / red pen):
  de    problem stroke: ink, normal weight 0.45 pt (default for most objects)
  them  extra construction: thin grey dashed (default for PerpendicularLine, Line-parallel, PerpendicularBisector, AngleBisector objects)
  kq    result: red pen, heavier 0.63 pt
  nhan  emphasis: ink, heavy 0.855 pt
Use role, not width, wherever possible. Theme (gs_view figure_theme): mau (coloured), den (black/white for printing), sgk (textbook).
OTHER KEYS
  color/fillColor "#rrggbb" or red|blue|green|black|gray|orange|purple|brown|white|yellow|cyan|pink — overrides the role colour (avoid; roles keep the figure consistent)
  width 0.5..7  (canvas px; 1.8 = normal; TikZ line width = 0.25 x width pt). dash solid|dashed|long-dashed|dotted|dashdot|auto
  fill 0..0.8 (polygon/circle fill opacity; polygons default to 0.1)
  pointSize 2..9, pointShape circle|square|diamond|cross|plus, pointFill auto|solid|hollow. Free points are drawn solid, DERIVED points (intersections, midpoints, tangent points) hollow by default: set pointFill solid for the points of the statement (O, H, M, I...) when you want them solid.
  ticks 0..3 on Segments (equal-length marks);  arcs 1..3 on Angles (equal-angle arcs);  angleStyle int|ccw|ref
  label {text, show, shift:[dx,dy], dir}: show true/false; text = PLAIN TEXT (no LaTeX/maths: "5 cm", "x", "α"); a bare name with digits (H1) is shown as H₁ automatically; segments/lines/circles have no label unless shown; an Angle prints its value unless label.text is set; shift is in em (label font size), y up; dir = direction in degrees of the label around its point (0 = right, 90 = up).
  visible false hides an object (or action "hide"/"show") — use it for helper lines/points/circles.
  condition/projection: rarely needed.
To read the current styles: gs_get_scene {detail:"full"}.`;

const TIKZ = `TIKZ EXPORT (gs_tikz {options}, also returned by gs_draw_figure)
Default wrap "tikz" = a bare tikzpicture (needs \\usepackage{tikz}) with colours defined inside; paste it where the figure goes (center it yourself, e.g. \\begin{center}...\\end{center}, or inside minipage/wrapfigure).
Options (temporary, per call; gs_view {export:{...}} changes them permanently on the page):
  wrap: tikz | center | figure | standalone | article  — "standalone"/"article" give a compilable file (use for testing); engine: pdflatex | xelatex
  mode: auto (the engine/web picks the smallest comfortable size) | manual (size = cm)   size   fit
  font: tiny|scriptsize|footnotesize|small|normalsize|large (label font; default small)   docpt "10"|"11"|"12" document font size (default 12; label sizes are measured for it)
  place: center (9 cm wide slot) | side (beside the statement, slotW cm) | pair (two figures in a row) | wide (12 cm)   slotW
  lw (line weight factor, 1)  pt (point size factor)  prec (decimals, default 4)  theme mau|den|sgk
  axes 0|1, grid none|li|dot (coordinate-plane figures)   cap/lab caption and label (wrap figure)
  engLab 0|1 (engine places labels)  engSize 0|1 (engine chooses size)
Labels are placed by the engine with real font metrics; do not move them by hand unless gs_evaluate reports a label defect.
For Vietnamese documents compile with XeLaTeX (fontspec); \\usepackage{tikz} only is needed for the figure itself.`;

const ENGINE = `ENGINE ("Thế hình đẹp", no AI: search + rules) — gs_optimize, gs_evaluate, and inside gs_draw_figure
WHAT IT CHANGES: positions of FREE points (kind P, Point(c), circle radius of Circle(O,r)), orientation (base stays horizontal within ±6° unless freeRotate), figure size, label places. NEVER the construction. It protects: incidence, collinearity, parallel, perpendicular, equal lengths/angles, tangency, and every VISIBLE measure (Angle/Distance/Area objects).
Not protected: numbers that exist only as coordinates. Use visible Distance/Angle, or {shape:false}, or {fixed:[names]} to freeze points.
OPTIONS: level quick (default, usually 0.1–3 s) | full (slower, more thorough); shape (default true; false = keep all coordinates); freeRotate; keepMeasures (default true); fixed [names]; place center|side|pair|wide; slotW.
gs_optimize apply=false only reports (before/after score, candidates, parts of the score: label, mem(bers), fid(elity), pp, sa, ang, right ...). apply=true applies candidate 0 (best) as one undo step. gs_draw_figure applies it automatically (optimize "none" skips).
EVALUATION (gs_evaluate or evaluation in gs_draw_figure): verdict ok | warn | bad; score (lower is better); size (used / recommended / table), slot, frame (cm), orient (base pair), counts, lint[]:
  dangling  a point lying on no stroke or circle (e.g. a centre without radius drawn)      label  label overlaps a stroke/other label/point or must sit far from its point
  pp  two points coincide or are almost coincident        ps / pc  point very close to a stroke / circle but not on it
  col  three points almost collinear (not exactly)        right  two strokes almost perpendicular but not exactly
  len  a very short stroke                                  eq  two strokes almost equal but not exactly (a "fake equal")
  cs / cc  stroke / circle almost tangent but not tangent   ext  the frame is stretched by a far-away helper point
Levels info < warn < bad. "dangling" for a circle centre is fine if the centre is a point of the statement; add a radius Segment or ignore. Fix real defects by changing the construction (move a free point, choose another position), then evaluate again.
The optimizer does not run on figures with function graphs, inequalities / regions, integrals, coordinate axes (TZ.axes) or a hand-set clipping window (see limits); gs_draw_figure then reports optimize.skipped and still returns TikZ.`;

const WORKSHEET = `WORKSHEET RECIPE (geometry worksheet with figures)
1. gs_status, then gs_help "commands" once if you have not seen the syntax.
2. For EACH problem (do not batch problems into one scene):
   a. Decide what the statement fixes: free points (few, simple coordinates), derived points (commands), numbers to display, strokes to show.
   b. gs_draw_figure {title:"Bài n", commands:[...], hide:[helpers], styles:[roles/ticks/arcs/pointFill], optimize_options:{shape:false} when numbers matter, save_as:"bai-n"}.
   c. Open the returned preview. Check: only the problem's strokes; labels readable and not on strokes; right-angle squares/equal marks present where the statement says; figure not tiny/huge.
   d. If wrong: gs_run to add/redo objects, gs_edit to hide/style/move, gs_screenshot and gs_tikz again. If a constructed point misbehaves, gs_get_scene shows definitions and values.
   e. Keep the returned TikZ for this problem.
3. Write the .tex: XeLaTeX with Vietnamese, one \\begin{center} figure \\end{center} (or \\begin{minipage}/wrapfigure) per problem, TikZ pasted VERBATIM. Do not retype coordinates. If the teacher wants two figures side by side use place "pair" for both.
4. Tell the teacher briefly (Vietnamese): which problems, what each figure shows, anything you could not draw. Offer gs_history restore of saved figures if they want to edit one in the page ("bai-n").
Figure size: leave mode auto (engine picks the smallest comfortable). Use place "side" + slotW for a figure next to text. Reduce clutter: fewer labelled points, fewer strokes.
When the teacher gives their own sketch or problem text, convert the statement to: givens (numbers) -> visible measures or shape:false; relations (parallel, tangent, equal) -> constructions; requested quantities -> NOT drawn as numbers unless the statement shows them.`;

const recipeText = r => `• ${r.given}\n    ${r.commands.join('; ')}${r.moves ? '   then gs_edit move ' + r.moves.map(m => `${m.name} to (${m.x}, ${m.y})`).join(', ') + ' (snaps onto its object)' : ''}\n    claims that then hold in EVERY re-drawn copy: ${r.claims.join(' ; ')}`;
const FACTS = `GSFACTS ("SOI FACT") — CHECK THAT WHAT YOU SAY ABOUT THE FIGURE IS TRUE

WHAT IT IS (AND IS NOT)
• A fact-checker running on the REAL coordinates of the figure on the page. It answers ONE question: "is THIS statement about THIS figure true?"
• It does not solve, does not grade reasoning and never guesses what you meant. It checks EXACTLY what you write, so YOU decide what to check. A claim with a leftover word, a missing letter or the wrong number of points is refused (LỖI CÚ PHÁP), never half-checked.
• It exists to catch wrong READINGS of a figure: ABCD vs ABDC (vertex order), three collinear points used as a triangle, a quadrilateral called cyclic / parallelogram that is not, a similarity written with the wrong vertex correspondence, a foot of an altitude that falls outside the segment, an angle named with the wrong middle letter, a point assumed inside a triangle, internal vs external bisector, "vertical angles" that are not.
• It proves nothing. A true fact is not a proof: the solution still needs its chain of reasons.

TOOLS (read-only; they never change the figure)
gs_read_figure  — list what is true in the figure (and the construction recipe).
gs_check_facts  — verify the claims YOU wrote (one per element). The main tool.
gs_check_solution — give the whole written solution; a rule-based reader (NOT an AI, it can misread) extracts statements and checks them. Second pair of eyes only.

PROTOCOL FOR SOLVING OR PROVING A PROBLEM — the teacher accepts the result only if EVERY statement about the figure is true
1. BUILD THE FIGURE FROM THE GIVENS BY CONSTRUCTION (gs_draw_figure, or gs_run + gs_edit). Each relation the problem GIVES (right angle, isosceles, midpoint, point on a circle, tangent, parallel, a given length or angle...) must come from a construction command — see RECIPES below — never from coordinates you computed. Free points only for what the problem leaves free.
   Why: GSFacts re-draws the figure several times with the free points nudged and keeps only what stays true. A given typed as coordinates breaks when nudged, so every claim that depends on it is reported "TRÙNG HỢP: true only in this drawing".
   Every point your solution will mention (second intersection, reflection, auxiliary circle, extra midpoint...) must exist in the figure BEFORE you talk about it: add it with gs_run first. A claim about a missing point returns THIẾU ĐIỂM.
2. gs_read_figure. Compare with the problem: every given must appear as a true fact; if not, the construction is wrong — fix the figure, not the facts. Never use anything listed under TRÙNG HỢP.
3. SOLVE by reasoning, synthetic first and as short and clean as you can (angle chasing, similar triangles, power of a point, cyclic quadrilaterals, symmetry, homothety...), and with the METHOD the teacher names if he names one. Numbers and coordinates may CHECK a fact, never prove it. Explore with the tool (gs_read_figure, trial claims) to find the key idea BEFORE writing: that is how the solution becomes short and beautiful. How to write it: gs_help(topic="giai").
4. TURN EVERY ASSERTION OF YOUR SOLUTION INTO ONE CLAIM and send them ALL in ONE gs_check_facts call: each "A, B, C are collinear", "ABCD is a parallelogram", "triangle AEF ~ triangle ABC", "angle AEH = angle ACB", "AB*AC = AH*BC", "ABCD is cyclic", "H lies between A and B", "AD is the bisector"... Check the intermediate steps, not only the last one. Givens need no check; check what you DERIVE and every reading of the figure you rely on (which points are collinear, which quadrilateral is convex, order of points on a line, which angle is meant).
5. FIX everything that is not ĐÚNG (see VERDICTS), then resend ALL claims. Loop until status = ALL_VERIFIED. When a claim is SAI, change your statement or your reasoning; do not move the figure to make it true (unless the figure violates a GIVEN of the problem).
6. Write the FINAL SOLUTION as a CLEAN text straight from your outline (gs_help topic "giai": short, \hfill $\blacksquare$ at the end of every part, no "Bước", no tick marks, no remarks about the configuration) and call gs_audit_solution on it: it checks the format, the method the teacher asked for, that THIS problem's facts were really verified after the last change, and re-reads the clean text with the same engine (so gs_check_solution is no longer needed). Fix until the verdict is ĐẠT.
7. DELIVER. The clean solution holds NO trace of the machine: no tick marks, no "verified" remarks, no appendix, no sentences about the configuration (between / same side / convex) — the teacher's readers do not want them. What was machine-checked is recorded automatically in the DRAFT (gs_ledger action "draft"); tell the teacher in your CHAT reply, in one line, how many facts were verified and which steps could not be expressed in the claim syntax ("not machine-checked"). Say "facts verified", never "proof verified". A statement that cannot be made to pass must not be presented as true.
8. For a worksheet: after the facts pass, make the figure beautiful with gs_draw_figure (same construction commands; the pose optimizer keeps every construction and every shown measure), and run gs_check_facts once more on the final figure.

VERDICTS (per claim) — what to do
ĐÚNG          exactly true in the drawing (relative 1e-7). Counts only if it also holds in the re-drawn copies (see status).
SAI           false. Your statement or the vertex order is wrong; "lý do"/"gợi ý" in the report often names the correct form (ABCD -> ABDC, bis -> bisx, which points really are collinear).
GẦN ĐÚNG      equal only approximately: a numeric coincidence or a rounded drawing. Not a fact.
SUY BIẾN      degenerate (coincident points, collinear points used as a triangle, zero length...): the statement is meaningless here.
THIẾU ĐIỂM    a letter is not a visible point on the page: add the construction or fix the letter.
LỖI CÚ PHÁP / KHÔNG HỖ TRỢ / LỖI   unreadable claim / outside the claim vocabulary / invalid numbers: rewrite it with the syntax below; if it cannot be expressed, keep it out of the check and flag it "not machine-checked" in the answer.
"ĐÚNG NHƯNG KHÔNG ĐÁNG TIN" / TRÙNG HỢP: true here, false in the re-drawn copies (coincidence or a given typed as coordinates). NOT a fact of the configuration: if it is a given, rebuild by construction; if it is something you want to prove, you cannot use it.
STATUS of a whole call: ALL_VERIFIED (only this counts) · FIX_NEEDED · TRUE_ONLY_IN_THIS_DRAWING · TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE (the figure could not be re-drawn, e.g. no free point: cannot exclude coincidence) · NOTHING_CHECKED.

WRITING CLAIMS — rules that matter
• One claim per element. Point names are the page's capital letters, separated by spaces (A B C).
• ORDER MATTERS. Quadrilaterals/polygons: vertices in order around the perimeter (ABCD is not ABDC). Angle ABC: the vertex is the MIDDLE letter. Similar/congruent triangles: vertices in CORRESPONDING order (sim A E F ~ A B C means E<->B, F<->C). A line is named by two points; "|" and ":" separate the parts exactly as in the table.
• One claim says one thing ("ABCD cyclic and AB // CD" = two claims).
• Lengths, products, ratios, squares, areas, angles: eq AB*AC = AH*BC ; eq MN/BD = DN/ED ; eq AB^2 = BH*BC ; eq AB + AC > BC ; eq S(ABC) = S(ABD) ; eq AB/sin(∠ACB) = 2*OA ; angx ∠CED = 90 - ∠ACB (degrees).
• Angle proofs that must not depend on the drawing (concyclic proofs): dang A B | C D = E F | G H (directed angles mod 180 degrees).
• Vietnamese sentences are accepted ("Tam giác ABC vuông tại A", "A, H, B thẳng hàng") but the compact syntax is exact: prefer it. Lines starting with # are ignored.

${FACTS_SYNTAX}

RECIPES — GIVEN -> CONSTRUCTION (each one is tested: the claims shown hold in every re-drawn copy)
${FACT_RECIPES.map(recipeText).join('\n')}
(P=Point(object) starts at a default spot; place it with gs_edit {action:"move", name, x, y}. gs_draw_figure's optimizer may later slide such points along their object but never off it.)

WORKED EXAMPLES (tested)
${FACT_EXAMPLES.map(e => `### ${e.problem}\n${e.commands.join('; ')}${e.moves ? '   then move ' + e.moves.map(m => `${m.name} to (${m.x}, ${m.y})`).join(', ') : ''}${e.commands2 ? '; ' + e.commands2.join('; ') : ''}\ngs_check_facts claims:\n${e.claims.join('\n')}\n-> status ${e.expect}. Typical mistakes the engine catches: ${e.wrong.map(w => `"${w.claim}" -> ${w.verdict} (${w.why})`).join('; ')}`).join('\n\n')}

LIMITS (be honest about them)
• It verifies FACTS, not reasoning and not whether you understood the problem. A true claim used with a wrong justification is still a wrong proof. Only what you write is checked; assertions you do not write are NOT checked.
• ALL_VERIFIED = true in the drawing AND in at least 3 re-drawn copies built by the same construction. That is strong evidence of a general property, not a proof.
• Plane module only. The figure needs at least 3 visible points with capital-letter names. Circles through hidden points are not used. Angles below about 0.1 degree count as degenerate; figures whose points nearly coincide may answer SUY BIẾN.
• Triangle centres (Orthocenter, Centroid, Incenter, Circumcenter, Excenter, TriangleCenter) are ordinary points: use them in any claim (center H : A B C : H). The CIRCLES made by Incircle / Excircle / NinePointCircle are NOT read (gs_read_figure says so in its notes): build Circle(I,D) with a tangent point D when a claim needs that circle. Common tangents, radical axes (RadicalAxis), families and envelopes are not read as objects: speak about them through named points on them (Intersect...).
• Numeric givens (AB = 6, angle 50 degrees) must come from constructions (Circle(A,6)+Point, Rotate...) or the claims that depend on them show up as TRÙNG HỢP.`;

const LIMITS = `LIMITS AND KNOWN TRAPS
• The tab must stay open (any tab state works, hidden tabs too, but a sleeping/closed browser does not). Tools fail with NO_PAGE or DISCONNECTED: ask the teacher to open the page and switch Claude on.
• Commands work in the plane module (Hình phẳng). Space (3D) and table/diagram modules: only gs_view {module} + gs_ui (click/type) — no commands; say so honestly if a 3D figure is requested.
• The pose optimizer/evaluation do not run on figures with function graphs, inequalities / regions, integrals, coordinate axes, or a hand-set window (reply: "Engine không dùng được ở hình này: …"); TikZ and screenshots still work. Triangle centres, triangle circles, radical axes, common tangents, families and envelopes DO go through the optimizer like any construction.
• Label text is plain text (no LaTeX maths); subscripts only through names with digits (H1 -> H₁). A prime (A') cannot be typed as a name nor shown as maths.
• Intersect(a,b) without index creates both points; Tangent(A,c) creates both tangent points/lines; Polygon(A,B,n) creates the other vertices: read the result's "created" list to learn the auto names.
• Point(c) is a sliding point: the optimizer may move it along its object. If the problem needs an exact position use Rotate / Midpoint / Dilate / Translate.
• Circle(O,3): the radius is a free parameter of the optimizer; pass {shape:false} (or show Distance) if 3 must stay 3.
• Only one page is driven at a time (the most recently active tab). Snapshots (gs_history save) live in that browser.
• You cannot download/upload files through the page; deliver TikZ in your answer or in the .tex you write.
• Results are capped (≈150k characters); gs_get_scene with many objects: pass names.`;

export const HELP = {
  quickstart: QUICKSTART,
  commands: COMMANDS,
  styles: STYLES,
  tikz: TIKZ,
  engine: ENGINE,
  worksheet: WORKSHEET,
  examples: 'EXAMPLES — each is a complete, tested set of gs_draw_figure arguments (copy and adapt; names such as tam, dAH, gA are chosen to avoid naming collisions).\n\n' + EXAMPLES.map(exampleText).join('\n\n'),
  facts: FACTS,
  limits: LIMITS,
  giai: SKILL_DOCS.giai,
  trinh_bay: SKILL_DOCS.trinh_bay,
  hang_loat: SKILL_DOCS.hang_loat,
  mau: SKILL_DOCS.mau,
  khung: SKILL_DOCS.khung,
};

export function helpText(topic) {
  const t = String(topic || 'quickstart').toLowerCase();
  if (!HELP[t]) throw Object.assign(new Error('Unknown topic "' + topic + '". Topics: ' + TOPICS.join(', ')), { hint: 'Use one of: ' + TOPICS.join(', ') });
  return HELP[t];
}
