# Sinh tệp .ggb mẫu cho gen/m13_ggb.js. Cấu trúc XML theo định dạng GeoGebra Classic (lệnh đứng trước phần tử kết quả).
# Mọi toạ độ ghi trong tệp được tính ở đây bằng công thức riêng, để so với ứng dụng sau khi nhập.
import math, json, zipfile, io, os, sys, struct, zlib
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fix_ggb')
os.makedirs(OUT, exist_ok=True)
sub = lambda a, b: (a[0]-b[0], a[1]-b[1]); add = lambda a, b: (a[0]+b[0], a[1]+b[1]); mul = lambda a, k: (a[0]*k, a[1]*k)
dot = lambda a, b: a[0]*b[0]+a[1]*b[1]; crs = lambda a, b: a[0]*b[1]-a[1]*b[0]; ln = lambda a: math.hypot(*a)
A = (0.0, 0.0); B = (4.0, 0.0); C = (1.0, 3.0)
D = mul(add(A, B), .5)
r1 = ln(sub(C, D)); O = (2.0, 1.0); rO = math.sqrt(5)
E = (2.0, -r1); F = (2.0, r1)
G = (1.0, 0.0)
H = (3.0, 3.0); H1 = (1.0, 3.0)
u1 = (-1.0, 0.0); w1 = mul(sub(C, B), 1/ln(sub(C, B))); bis = add(u1, w1); tK = (1.0-B[0])/bis[0]; K = (1.0, B[1]+bis[1]*tK)
th = math.radians(60); R1 = (C[0]*math.cos(th)-C[1]*math.sin(th), C[0]*math.sin(th)+C[1]*math.cos(th))
T1 = (5.0, 3.0); M1 = (1.0, -3.0); M2 = (3.0, -3.0); S1 = (2.0, 6.0)
a_, b_, c_ = ln(sub(B, C)), ln(sub(C, A)), ln(sub(A, B))
I1 = ((a_*A[0]+b_*B[0]+c_*C[0])/(a_+b_+c_), (a_*A[1]+b_*B[1]+c_*C[1])/(a_+b_+c_))
G1 = ((A[0]+B[0]+C[0])/3, (A[1]+B[1]+C[1])/3); H0 = (1.0, 1.0)
Z1 = D; M2s = mul(add(B, C), .5)
P1 = (1.2, 0.0); ang = math.radians(100); P2 = (O[0]+rO*math.cos(ang), O[1]+rO*math.sin(ang))
N = (1.0, 0.0)   # ClosestPoint(f, C): lệnh ứng dụng chưa có
Mn = mul(add(N, B), .5)

def f(x): return repr(float(x))
def pt(label, p, color=(77, 77, 255), size=5, lab=True, shown=True, extra='', caption=None):
    return f'''<element type="point" label="{label}">
	<show object="{str(shown).lower()}" label="{str(lab).lower()}"/>
	<objColor r="{color[0]}" g="{color[1]}" b="{color[2]}" alpha="0.0"/>
	<layer val="0"/>
	<labelMode val="{3 if caption else 0}"/>
	{'<caption val="'+caption+'"/>' if caption else ''}
	<animation step="0.1" speed="1" type="0" playing="false"/>
	{extra}<coords x="{f(p[0])}" y="{f(p[1])}" z="1.0"/>
	<pointSize val="{size}"/>
	<pointStyle val="0"/>
</element>
'''
def dpt(label, p, **k):  # điểm phụ thuộc: GeoGebra tô xám đậm mặc định
    k.setdefault('color', (64, 64, 64)); return pt(label, p, **k)
def cmd(name, ins, outs):
    return f'''<command name="{name}">
	<input {" ".join(f'a{i}="{v}"' for i, v in enumerate(ins))}/>
	<output {" ".join(f'a{i}="{v}"' for i, v in enumerate(outs))}/>
</command>
'''
def el(type_, label, color=(0, 0, 0), alpha=0.0, shown=True, lab=False, thick=5, ltype=0, extra=''):
    return f'''<element type="{type_}" label="{label}">
	<show object="{str(shown).lower()}" label="{str(lab).lower()}"/>
	<objColor r="{color[0]}" g="{color[1]}" b="{color[2]}" alpha="{alpha}"/>
	<layer val="0"/>
	<labelMode val="0"/>
	<lineStyle thickness="{thick}" type="{ltype}" typeHidden="1"/>
	{extra}</element>
'''
def angle_el(label, val_rad, style=0, shown=True, lab=True):
    return f'''<element type="angle" label="{label}">
	<value val="{f(val_rad)}" random="false"/>
	<show object="{str(shown).lower()}" label="{str(lab).lower()}"/>
	<objColor r="0" g="100" b="0" alpha="0.1"/>
	<layer val="0"/>
	<labelMode val="0"/>
	<lineStyle thickness="5" type="0" typeHidden="1"/>
	<angleStyle val="{style}"/>
	<arcSize val="30"/>
</element>
'''
x = []
x.append(pt('A', A)); x.append(pt('B', B, color=(255, 0, 0), size=7, caption='Bê'))
x.append(pt('C', C, lab=False))
x.append(cmd('Segment', ['A', 'B'], ['f'])); x.append(el('segment', 'f', lab=True))
x.append(cmd('Polygon', ['A', 'B', 'C'], ['t1', 'a', 'b', 'c']))
x.append(el('polygon', 't1', color=(153, 51, 0), alpha=0.25)); x.append(el('segment', 'a')); x.append(el('segment', 'b')); x.append(el('segment', 'c'))
x.append(cmd('Midpoint', ['A', 'B'], ['D'])); x.append(dpt('D', D))
x.append(cmd('Midpoint', ['b'], ['M_2'])); x.append(dpt('M_2', M2s))      # trung điểm của cạnh đa giác
x.append(cmd('LineBisector', ['A', 'B'], ['i'])); x.append(el('line', 'i', ltype=10))
x.append(cmd('OrthogonalLine', ['C', 'f'], ['j'])); x.append(el('line', 'j', color=(204, 0, 0), thick=7))
x.append(cmd('Line', ['C', 'f'], ['k'])); x.append(el('line', 'k', shown=False))
x.append(cmd('Circle', ['D', 'C'], ['c_1'])); x.append(el('conic', 'c_1', color=(0, 0, 255), alpha=0.1))
x.append(cmd('Circle', ['A', '2'], ['c_2'])); x.append(el('conic', 'c_2', thick=8, ltype=10))
x.append(cmd('Circle', ['A', 'B', 'C'], ['c_3'])); x.append(el('conic', 'c_3'))
x.append(cmd('Intersect', ['i', 'c_1'], ['E', 'F'])); x.append(dpt('E', E)); x.append(dpt('F', F))   # thứ tự đảo so với ứng dụng
x.append(cmd('Intersect', ['j', 'f'], ['G'])); x.append(dpt('G', G))
x.append(cmd('Intersect', ['c_1', 'c_3', '2'], ['H'])); x.append(dpt('H', H))
x.append(cmd('Intersect', ['c_1', 'c_3', '1'], ['H_1'])); x.append(dpt('H_1', H1))
x.append(cmd('AngularBisector', ['A', 'B', 'C'], ['l'])); x.append(el('line', 'l'))
x.append(cmd('Intersect', ['l', 'j'], ['K'])); x.append(dpt('K', K))
x.append(cmd('Angle', ['C', 'B', 'A'], ['alpha'])); x.append(angle_el('alpha', math.radians(45)))
x.append(cmd('Angle', ['A', 'B', 'C'], ['beta'])); x.append(angle_el('beta', math.radians(315), style=1))
x.append(cmd('Angle', ['A', 'C', 'B'], ['gamma'])); x.append(angle_el('gamma', math.atan2(0, 1) + math.radians(63.43494882292201)))
x.append(cmd('Rotate', ['C', '60°', 'A'], ["C'"])); x.append(dpt("C'", R1))
x.append(cmd('Rotate', ['C', '1.0471975511965976', 'A'], ['R_2'])); x.append(dpt('R_2', R1))
x.append(cmd('Vector', ['A', 'B'], ['u'])); x.append(el('vector', 'u'))
x.append(cmd('Translate', ['C', 'u'], ['T_1'])); x.append(dpt('T_1', T1))
x.append(cmd('Mirror', ['C', 'f'], ['M_3'])); x.append(dpt('M_3', M1))
x.append(cmd('Mirror', ['C', 'D'], ['M_4'])); x.append(dpt('M_4', M2))
x.append(cmd('Dilate', ['C', '2', 'A'], ['S_1'])); x.append(dpt('S_1', S1))
x.append(cmd('TriangleCenter', ['A', 'B', 'C', '3'], ['O_1'])); x.append(dpt('O_1', O))
x.append(cmd('TriangleCenter', ['A', 'B', 'C', '4'], ['H_2'])); x.append(dpt('H_2', H0))
x.append(cmd('TriangleCenter', ['A', 'B', 'C', '2'], ['G_1'])); x.append(dpt('G_1', G1))
x.append(cmd('TriangleCenter', ['A', 'B', 'C', '1'], ['I_1'])); x.append(dpt('I_1', I1))
x.append(cmd('Center', ['c_1'], ['Z_1'])); x.append(dpt('Z_1', Z1))
x.append(cmd('Point', ['f'], ['P_1'])); x.append(pt('P_1', P1, color=(255, 128, 0)))
x.append(cmd('Point', ['c_3'], ['P_2'])); x.append(pt('P_2', P2))
x.append('<element type="numeric" label="s">\n\t<value val="1.5"/>\n\t<slider min="0" max="5" width="200" x="20" y="50" fixed="true" horizontal="true" showAlgebra="true"/>\n\t<show object="true" label="true"/>\n</element>\n')
x.append(cmd('Circle', ['B', 's'], ['c_4'])); x.append(el('conic', 'c_4'))
x.append(cmd('ClosestPoint', ['f', 'C'], ['N'])); x.append(dpt('N', N))
x.append(cmd('Midpoint', ['N', 'B'], ['M_5'])); x.append(dpt('M_5', Mn))
x.append(cmd('Distance', ['A', 'B'], ['d_1'])); x.append('<element type="numeric" label="d_1">\n\t<value val="4"/>\n\t<show object="false" label="false"/>\n</element>\n')
x.append('<element type="text" label="text1">\n\t<show object="true" label="false"/>\n\t<startPoint x="1" y="5" z="1"/>\n</element>\n')
x.append('<expression label="q" exp="q(x) = x^2"/>\n<element type="function" label="q">\n\t<show object="true" label="false"/>\n</element>\n')
x.append(cmd('Intersect', ['q', 'f'], ['W'])); x.append(dpt('W', (0.0, 0.0)))
x.append('<element type="line" label="e_1">\n\t<show object="true" label="false"/>\n\t<objColor r="0" g="0" b="0" alpha="0.0"/>\n\t<lineStyle thickness="5" type="0" typeHidden="1"/>\n\t<coords x="1.0" y="-1.0" z="0.0"/>\n</element>\n')
x.append(cmd('Semicircle', ['A', 'B'], ['s_1'])); x.append(el('conicpart', 's_1'))
x.append(cmd('Locus', ['M_2', 'C'], ['loc1'])); x.append(el('locus', 'loc1'))
cons = ''.join(x)
def xml(axes=True, grid=False, body=None):
    return f'''<?xml version="1.0" encoding="utf-8"?>
<geogebra format="5.0" version="5.0.800.0" app="classic" platform="d" id="fixture" xsi:noNamespaceSchemaLocation="http://www.geogebra.org/ggb.xsd" xmlns="" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<euclidianView>
	<viewNumber viewNo="1"/>
	<size width="800" height="600"/>
	<coordSystem xZero="215" yZero="315" scale="50" yscale="50"/>
	<evSettings axes="{str(axes).lower()}" grid="{str(grid).lower()}" gridIsBold="false" pointCapturing="3" rightAngleStyle="2" checkboxSize="26" gridType="3"/>
</euclidianView>
<kernel>
	<decimals val="2"/>
	<angleUnit val="degree"/>
</kernel>
<construction title="Mẫu" author="" date="">
{cons if body is None else body}</construction>
</geogebra>
'''
XML = xml(axes=True, grid=False)
# --- zip theo kiểu Java ZipOutputStream: ghi tuần tự, có "data descriptor" (cờ bit 3), kích thước thật chỉ nằm ở thư mục trung tâm
class Stream(io.RawIOBase):
    def __init__(self): self.b = bytearray()
    def writable(self): return True
    def write(self, d): self.b += d; return len(d)
def make_zip(files, method=zipfile.ZIP_DEFLATED, streaming=True):
    if streaming:
        s = Stream()
        with zipfile.ZipFile(s, 'w', method) as z:
            for n, d in files:
                zi = zipfile.ZipInfo(n); zi.compress_type = method
                with z.open(zi, 'w', force_zip64=False) as w: w.write(d if isinstance(d, bytes) else d.encode('utf-8'))
        return bytes(s.b)
    bio = io.BytesIO()
    with zipfile.ZipFile(bio, 'w', method) as z:
        for n, d in files: z.writestr(n, d)
    return bio.getvalue()
def write(n, data): open(os.path.join(OUT, n), 'wb').write(data if isinstance(data, bytes) else data.encode('utf-8'))
extra = [('geogebra_javascript.js', 'function ggbOnInit() {}'), ('geogebra_thumbnail.png', b'\x89PNG\r\n\x1a\n' + b'\0' * 40)]
write('basic.ggb', make_zip([('geogebra.xml', XML)] + extra))
write('basic_stored.ggb', make_zip([('geogebra_thumbnail.png', b'x'), ('geogebra.xml', XML)], zipfile.ZIP_STORED, streaming=False))
write('basic.xml', XML)
write('axes_off.ggb', make_zip([('geogebra.xml', xml(axes=False, grid=True))]))
write('bad_random.ggb', bytes(range(256)) * 4)
write('bad_noxml.ggb', make_zip([('readme.txt', 'không có geogebra.xml')]))
write('bad_xml.ggb', make_zip([('geogebra.xml', '<geogebra><construction><element></geogebra>')]))
write('bad_notgg.ggb', make_zip([('geogebra.xml', '<?xml version="1.0"?><html><body/></html>')]))
write('bad_noconstruction.ggb', make_zip([('geogebra.xml', '<?xml version="1.0"?><geogebra format="5.0"><kernel/></geogebra>')]))
write('empty.ggb', make_zip([('geogebra.xml', '<?xml version="1.0"?><geogebra format="5.0"><construction/></geogebra>')]))
write('bomb.ggb', make_zip([('geogebra.xml', b'<geogebra>' + b' ' * (45 * 1024 * 1024) + b'</geogebra>')]))
write('trunc.ggb', make_zip([('geogebra.xml', XML)])[:-60])
# --- shapes.ggb
def rot(v, t): return (v[0]*math.cos(t)-v[1]*math.sin(t), v[0]*math.sin(t)+v[1]*math.cos(t))
nP = 5; sd = sub(B, A); apo = ln(sd)/(2*math.tan(math.pi/nP)); pO = add(mul(add(A, B), .5), mul((-sd[1]/ln(sd), sd[0]/ln(sd)), apo))
PV = [add(pO, rot(sub(A, pO), 2*math.pi*k/nP)) for k in range(nP)]
y = []
y.append(pt('A', A)); y.append(pt('B', B)); y.append(pt('C', C))
y.append(cmd('Segment', ['(0, 0)', '(2, 2)'], ['sg'])); y.append(el('segment', 'sg'))
y.append(cmd('Ray', ['A', 'C'], ['ry'])); y.append(el('ray', 'ry'))
y.append(cmd('Polygon', ['A', 'B', '5'], ['poly1', 'f_2', 'g_2', 'h_2', 'i_2', 'j_2', 'C_1', 'D_1', 'E_1']))
y.append(el('polygon', 'poly1', color=(0, 102, 204), alpha=0.15))
for l in ['f_2', 'g_2', 'h_2', 'i_2', 'j_2']: y.append(el('segment', l))
for l, k in [('C_1', 2), ('D_1', 3), ('E_1', 4)]: y.append(dpt(l, PV[k]))
F1p, F2p, Qp, Rp = (-2.0, 0.0), (2.0, 0.0), (0.0, 2.0), (3.0, 2.0)
Fp, U1, U2 = (0.0, 1.0), (-1.0, -1.0), (1.0, -1.0)
for l, p_ in [('F_1', F1p), ('F_2', F2p), ('Q', Qp), ('R', Rp), ('Fp', Fp), ('U_1', U1), ('U_2', U2)]: y.append(pt(l, p_))
y.append(cmd('Ellipse', ['F_1', 'F_2', 'Q'], ['el'])); y.append(el('conic', 'el', color=(204, 0, 0)))
y.append(cmd('Hyperbola', ['F_1', 'F_2', 'R'], ['hy'])); y.append(el('conic', 'hy', color=(0, 128, 0)))
y.append(cmd('Line', ['U_1', 'U_2'], ['dd'])); y.append(el('line', 'dd'))
y.append(cmd('Parabola', ['Fp', 'dd'], ['pa'])); y.append(el('conic', 'pa', color=(128, 0, 128)))
Mc, A1, B1 = (7.0, 0.0), (9.0, 0.0), (7.0, 2.0); A2, B2, C2 = (10.0, 0.0), (12.0, 2.0), (14.0, 0.0)
for l, p_ in [('M_c', Mc), ('A_1', A1), ('B_1', B1), ('A_2', A2), ('B_2', B2), ('C_2', C2)]: y.append(pt(l, p_))
y.append(cmd('CircleArc', ['M_c', 'A_1', 'B_1'], ['arc1'])); y.append(el('conicpart', 'arc1'))
y.append(cmd('CircumcircleArc', ['A_2', 'B_2', 'C_2'], ['arc2'])); y.append(el('conicpart', 'arc2'))
y.append(cmd('CircleSector', ['M_c', 'A_1', 'B_1'], ['sec1'])); y.append(el('conicpart', 'sec1', alpha=0.2))
y.append(cmd('CircumcircleSector', ['A_2', 'B_2', 'C_2'], ['sec2'])); y.append(el('conicpart', 'sec2', alpha=0.2))
write('shapes.ggb', make_zip([('geogebra.xml', xml(body=''.join(y)))] + extra))
# --- names.ggb: nhãn kiểu GeoGebra (chỉ số, dấu phẩy trên, chữ Hy Lạp) và điểm viết thẳng trong lệnh đứng trước nhãn D, E của tệp
z = []
z.append(pt('A', A)); z.append(pt('B', B)); z.append(pt('C', C))
z.append(cmd('Segment', ['(0, 0)', '(2, 2)'], ['s'])); z.append(el('segment', 's'))
z.append(pt('D', (3.0, 3.0))); z.append(pt('E', (4.0, 4.0)))
z.append(pt('A_1', (5.0, 1.0))); z.append(pt('A_{12}', (6.0, 1.0)))
z.append(cmd('Mirror', ['B', 'A'], ["B'"])); z.append(dpt("B'", (-4.0, 0.0)))
z.append(cmd('Mirror', ["B'", 'C'], ["B''"])); z.append(dpt("B''", (6.0, 6.0)))
z.append(pt('Q_1', (7.0, 7.0)))
z.append(pt('P_1', (8.0, 1.0))); z.append(cmd('Midpoint', ['P_1', 'A'], ["P'"])); z.append(dpt("P'", (4.0, 0.5)))
z.append(cmd('Angle', ['A', 'B', 'C'], ['α'])); z.append(angle_el('α', math.radians(315), style=1))
z.append(cmd('Angle', ['B', 'C', 'A'], ['β_1'])); z.append(angle_el('β_1', math.radians(296.565051177078), style=0))
write('names.ggb', make_zip([('geogebra.xml', xml(body=''.join(z)))]))
exp = {'points': {k: v for k, v in dict(A=A, B=B, C=C, D=D, M2=M2s, E=E, F=F, G=G, H=H, H1=H1, K=K, Cp=R1, R2=R1, T1=T1, M3=M1, M4=M2, S1=S1, O1=O, H2=H0, G1=G1, I1=I1, Z1=Z1, P1=P1, P2=P2, N=N, M5=Mn).items()}}
exp['angles'] = {'alpha': 45.0, 'beta': 45.0, 'gamma': 63.43494882292201}
exp['radius'] = {'c_1': r1, 'c_2': 2.0, 'c_3': rO, 'c_4': 1.5}
exp['shapes'] = {'pent': {'C1': PV[2], 'D1': PV[3], 'E1': PV[4]}, 'ellipse_pt': [2*math.sqrt(2), 0.0], 'hyp_pt': list(Rp)}
json.dump(exp, open(os.path.join(OUT, 'expected.json'), 'w'), indent=1)
print('OK', sorted(os.listdir(OUT)))
