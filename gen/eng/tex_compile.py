"""Xuất TikZ (v9.3 cũ / v9.4 engine / v9.4 + Thế hình đẹp) cho 4 hình mẫu → biên dịch XeLaTeX → ảnh PNG ghép cạnh nhau (tex_out/montage_*.png).
   python3 tex_compile.py   (cần xelatex, pdftoppm, Pillow). Gói \\usepackage[T5]{fontenc}/inputenc của kiểu 'article' bị bỏ nếu TeX trên máy thiếu t5enc.def."""
import json, os, subprocess, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from PIL import Image, ImageDraw, ImageFont, ImageChops
OUT = os.path.join(HERE, 'tex_out'); os.makedirs(OUT, exist_ok=True)
SC = {
 'tg': ['A=(0,0)', 'B=(5,0)', 'C=(1.5,3.5)', 'Polygon(A,B,C)', 'M=Midpoint(B,C)', 'Segment(A,M)'],
 'ngoaitiep': ['A=(0,0)', 'B=(6,0)', 'C=(2,4)', 'Polygon(A,B,C)', 'c=Circle(A,B,C)', 'l=Line(A,B)', 'h=PerpendicularLine(C,l)', 'H=Intersect(h,l)', 'Segment(C,H)'],
 'hcn': ['A=(0,0)', 'B=(4,0)', 'C=(4,2.5)', 'D=(0,2.5)', 'Polygon(A,B,C,D)', 'Segment(A,C)', 'Segment(B,D)', 'O=Intersect(Segment(A,C),Segment(B,D))'],
 'dtron': ['O=(0,0)', 'P=(3,0)', 'c=Circle(O,P)', 'Q=Point(c)', 'R=Point(c)', 'Polygon(P,Q,R)', 'Segment(O,Q)'],
}
TAGS = [('v93', 'v9.3 (cũ)'), ('eng', 'v9.4: nhãn + cỡ engine'), ('opt', 'v9.4 + Thế hình đẹp')]
P = Page(DEFAULT_URL)
for name, cmds in SC.items():
    P.ev("()=>{objs=[];nid=1;sel=null;recompute();commit();}")
    P.scene(cmds)
    if name == 'dtron': P.ev("()=>{objs.find(o=>o.n=='Q').a[1]=1.1;objs.find(o=>o.n=='R').a[1]=2.6;recompute();commit()}")
    for tag, js in (('v93', "()=>{TZ.engLab=0;TZ.engSize=0;return tzGenerate({wrap:'article',mode:'auto'})}"),
                    ('eng', "async()=>{TZ.engLab=1;TZ.engSize=1;await GSEngine.ensureAuto({mode:'auto'});return tzGenerate({wrap:'article',mode:'auto'})}"),
                    ('opt', """async()=>{ TZ.engLab=1;TZ.engSize=1; const m=await GSEngine.prepare({}); const out=await GSEngine.run({model:m, shape:true, level:'quick'}, null, null); GSEngine.apply(out,0); commit(); GSEngine.auto.cache.clear(); await GSEngine.ensureAuto({mode:'auto'}); return tzGenerate({wrap:'article',mode:'auto'}) }""")):
        open(os.path.join(OUT, f'{name}_{tag}.tex'), 'w', encoding='utf8').write(P.ev(js))
        if tag == 'opt': P.ev("undo(-1)")
P.close()
def compile_tex(f):
    for strip in (False, True):
        if strip:
            t = open(f, encoding='utf8').read(); t = re.sub(r'\\usepackage\[utf8\]\{inputenc\}\n|\\usepackage\[T5\]\{fontenc\}\n', '', t); open(f, 'w', encoding='utf8').write(t)
        r = subprocess.run(['xelatex', '-interaction=nonstopmode', '-halt-on-error', '-output-directory', OUT, f], capture_output=True, text=True, timeout=180)
        if r.returncode == 0: return True
    return False
def crop(im, pad=14):
    w, h = im.size; im = im.crop((0, 0, w, int(h * 0.86)))
    bb = ImageChops.difference(im, Image.new(im.mode, im.size, (255, 255, 255))).getbbox()
    return im.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(im.width, bb[2] + pad), min(im.height, bb[3] + pad))) if bb else im
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
except Exception: font = ImageFont.load_default()
for name in SC:
    ims = []
    for tag, lab in TAGS:
        f = os.path.join(OUT, f'{name}_{tag}.tex')
        check(f'{name}_{tag}: biên dịch XeLaTeX không lỗi', compile_tex(f))
        subprocess.run(['pdftoppm', '-r', '150', '-png', '-singlefile', os.path.join(OUT, f'{name}_{tag}.pdf'), os.path.join(OUT, f'{name}_{tag}')], check=True)
        ims.append((lab, crop(Image.open(os.path.join(OUT, f'{name}_{tag}.png')).convert('RGB'))))
    H = max(i.height for _, i in ims) + 40; W = sum(i.width for _, i in ims) + 30 * (len(ims) + 1)
    M = Image.new('RGB', (W, H), (255, 255, 255)); d = ImageDraw.Draw(M); x = 30
    for lab, im in ims: d.text((x, 8), lab, fill=(0, 0, 0), font=font); M.paste(im, (x, 34)); x += im.width + 30
    M.save(os.path.join(OUT, f'montage_{name}.png'))
print('Ảnh so sánh:', OUT)
sys.exit(0 if summary() else 1)
