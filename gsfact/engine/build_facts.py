# ghép GSFacts v3 = v1 (đã sửa phần đầu) + các phần A, B, C, D (facts_v2) + E, F (facts_v3)
import re, os
HERE=os.path.dirname(os.path.abspath(__file__))
v1=open(os.path.join(HERE,'gs-facts-engine.v1.js'),encoding='utf8').read()
v1=v1.replace("const F={version:'1.0'}, H=Math.hypot, EX=1e-7, AP=2e-3;","const F={version:'2.0'}, H=Math.hypot; let EX=1e-7, AP=2e-3;",1)
v1=v1.replace('"Đọc hình" engine v1 (GSFacts)','"Đọc hình" engine v2 (GSFacts)',1)
marker="if(typeof module!=='undefined'&&module.exports) module.exports=F; root.GSFacts=F;"
assert marker in v1
parts=''.join(open(os.path.join(HERE,p),encoding='utf8').read()+'\n' for p in ['facts_v2/'+x for x in ('part_a_core.js','part_b_mine.js','part_c_check.js','part_d_special.js')]+['facts_v3/'+x for x in ('part_e_shapes.js','part_f_refine.js','part_g_app.js')]+['facts_v4/'+x for x in ('part_h_expr.js',)])
out=v1.replace(marker,parts+marker,1)
open(os.path.join(HERE,'gs-facts-engine.js'),'w',encoding='utf8').write(out)
print('built',len(out),'chars')
