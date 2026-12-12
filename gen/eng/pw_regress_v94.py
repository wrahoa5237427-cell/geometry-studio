import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
# 51 biểu thức của bộ thử v9 (PHẢI 51/51): web v9.3 nguyên bản ↔ web v9.4. Cần GS_OLD nếu thư mục v9.3 không nằm cạnh gói.
ORIG = OLD_URL
NEW = DEFAULT_URL
if not ORIG:
    print('BỎ QUA pw_regress_v94.py: cần thư mục web v9.3 nguyên bản (đặt GS_OLD=<thư mục>).'); sys.exit(0)
exprs=['2+3*4','sqrt(2)','(1+2)(3+4)','2^3^2','-2^2','2^-1','sin(pi/2)','cos(60°)','tan(45°)','3²','10/4','1/2','7-2-1','2*3/4','abs(-3)','ln(2)','log(100)','exp(1)','asin(1)','acos(0)','atan(1)','sin(30°)^2','2sin(30°)','sqrt(9)+1','AB','2AB','AB+BC','AC/AB','cosA','sinB','cos A','2cosA','cosA*cosB','sinA/sinB','AB^2','AB²+BC²','tanC','sqrt(AB)','1+2<3','3>2','2<=2','A','pi','2pi','π/2','(2+3)^2','100','0.5+0.25','3(4)','(3)(4)','2(3+4)5']
def collect(url):
    out={}
    with sync_playwright() as p:
        b=launch(p); pg=b.new_page(viewport={'width':1300,'height':800}); pg.goto(url); pg.wait_for_timeout(600)
        for e in exprs:
            out[e]=pg.evaluate("""(s)=>{try{const r=evalExpr(s);return JSON.stringify(r,(k,v)=>typeof v=='object'&&v&&v.t?'#'+v.n:v)}catch(e){return 'ERR:'+e.message}}""",e)
        b.close()
    return out
a=collect(ORIG); b=collect(NEW); diff=0
for e in exprs:
    if a[e]!=b[e]: diff+=1; print(f'KHÁC {e!r}\n   cũ: {a[e][:110]}\n   mới: {b[e][:110]}')
print(f'{len(exprs)-diff}/{len(exprs)} biểu thức cho kết quả y hệt bản cũ')

sys.exit(0 if diff == 0 else 1)
