#!/usr/bin/env python3
# patch76b: phần quy hoạch tuyến tính chạy được với CẢ HAI kiểu bất phương trình bậc nhất của bản chính:
#   - kiểu mới IneqG (v9: hatch, nhãn biên, …)  và  kiểu cũ Ineq (gõ thẳng "x+y<=9", có nửa mặt phẳng tô nhạt, hệ Region()).
#  Ở bản v9.3 mọi bất phương trình là kiểu mới; ở bản chính bất phương trình bậc nhất một vế vẫn đi qua kiểu cũ
#  (giữ nguyên tên d1:, Region(), RegOp, nét đứt) nên Vertices()/tô miền nghiệm/"chỉ vẽ cạnh" phải nhận cả hai.
import sys
R = '/home/claude/gs/m13/'
APP = R + 'src/app.js'
t = open(APP, encoding='utf-8').read()
if 'function halfList(' in t:
    print('patch76b đã áp rồi'); sys.exit(0)

def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)

# 1. danh sách nửa mặt phẳng đang hiện + solPoly / ineqVerts dùng danh sách đó
t = rep1(t, "function solPoly(b){let poly=rectPoly(b);for(const o of objs)if(o.t=='IneqG'&&o.v&&o.v.k=='half'&&o.s.sh!==0&&condOk(o)){const s=(o.v.op=='>='||o.v.op=='>')?1:-1;poly=clipHalfG(poly,s*o.v.a,s*o.v.b,s*o.v.c)}return poly}",
 "// nửa mặt phẳng bậc nhất đang hiện: kiểu mới (IneqG, v.k=='half') và kiểu cũ (Ineq); mỗi phần tử {a,b,c,s,o}: s·(a·x+b·y+c) ≥ 0 là phía nghiệm\n"
 "function halfList(){const out=[];for(const o of objs){if(!o.v||o.s.sh===0||!condOk(o))continue;\n"
 "  if(o.t=='IneqG'&&o.v.k=='half')out.push({a:o.v.a,b:o.v.b,c:o.v.c,s:(o.v.op=='>='||o.v.op=='>')?1:-1,o});\n"
 "  else if(o.t=='Ineq')out.push({a:o.v.A,b:o.v.B,c:o.v.C,s:o.v.sg,o})}return out}\n"
 "const isHalfLin=o=>!!o.v&&((o.t=='IneqG'&&o.v.k=='half')||o.t=='Ineq');\n"
 "function solPoly(b){let poly=rectPoly(b);for(const h of halfList())poly=clipHalfG(poly,h.s*h.a,h.s*h.b,h.s*h.c);return poly}", 'solPoly')
t = rep1(t, "function ineqVerts(){const H=objs.filter(o=>o.t=='IneqG'&&o.v&&o.v.k=='half'&&o.s.sh!==0&&condOk(o)).map(o=>Object.assign({},o.v,{s:(o.v.op=='>='||o.v.op=='>')?1:-1})),out=[];",
 "function ineqVerts(){const H=halfList(),out=[];", 'ineqVerts')

# 2. điều kiện tô miền nghiệm (màn hình + TikZ): chỉ khi có ít nhất một nửa mặt phẳng bậc nhất
t = rep1(t, "if(G.sol&&ok.some(o=>o.t=='IneqG')){const sp=solPoly(bx);", "if(G.sol&&ok.some(isHalfLin)){const sp=solPoly(bx);", 'G.sol màn hình')
t = rep1(t, "G.sol&&ok.some(o=>o.t=='IneqG')&&(()=>{const sp=solPoly(b)", "G.sol&&ok.some(isHalfLin)&&(()=>{const sp=solPoly(b)", 'G.sol TikZ')

# 3. "chỉ vẽ cạnh miền nghiệm" cho đường biên kiểu cũ (nằm trong đường thẳng chung của bản chính)
t = rep1(t, "// nhãn: \"(d_1)\", \"T = 640\" → toán TikZ;",
 "// cùng chế độ đó cho bất phương trình kiểu cũ: thu đoạn biên [c0,c1] (tham số theo p+t·d) về phần nằm trên miền nghiệm\n"
 "function edgeParam(o,c,bx){if(!c||!(G.sol&&G.sold&&o.t=='Ineq'))return c;const sp=solPoly(bx);if(sp.length<3)return null;const p=o.v.p,d=o.v.d,e=clipSegPoly(add(p,mul(d,c[0])),add(p,mul(d,c[1])),sp);\n"
 " if(!e||plen(e)<=1e-9)return null;const dd=d[0]*d[0]+d[1]*d[1];return[((e[0][0]-p[0])*d[0]+(e[0][1]-p[1])*d[1])/dd,((e[1][0]-p[0])*d[0]+(e[1][1]-p[1])*d[1])/dd]}\n"
 "// nhãn: \"(d_1)\", \"T = 640\" → toán TikZ;", 'edgeParam')
t = rep1(t, "for(const o of ok.filter(isL)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,bx);if(!c)continue;",
            "for(const o of ok.filter(isL)){const c=edgeParam(o,clip(o.v.p,o.v.d,o.v.lo,o.v.hi,bx),bx);if(!c)continue;", 'đường biên màn hình')
t = rep1(t, "else if(isL(o)){const c=clip(o.v.p,o.v.d,o.v.lo,o.v.hi,b);if(c)A.push(`${BS}draw[${st(o)}] ",
            "else if(isL(o)){const c=edgeParam(o,clip(o.v.p,o.v.d,o.v.lo,o.v.hi,b),b);if(c)A.push(`${BS}draw[${st(o)}] ", 'đường biên TikZ')

# 4. "Áp dụng kiểu sách": bỏ tô nửa mặt phẳng của kiểu cũ
t = rep1(t, "function lpPreset(){for(const o of objs)if(o.t==='IneqG')o.s.fm='none';",
            "function lpPreset(){for(const o of objs){if(o.t==='IneqG')o.s.fm='none';else if(o.t==='Ineq')o.s.fo=0}", 'lpPreset')

open(APP, 'w', encoding='utf-8').write(t)
print('patch76b ok')
