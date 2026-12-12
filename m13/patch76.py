#!/usr/bin/env python3
# patch76: ghép phần "quy hoạch tuyến tính" của v9.3/v9.6 (bản vá p10_lp) vào bản chính.
#  - mã nguồn v9 để ở m13/port9/ (chép nguyên từ v9.6), áp lên app.js của bản chính qua lớp TP:
#      + đổi tên Ineq (v9: bất phương trình tổng quát) -> IneqG như bản chính đã đổi
#      + vài bước viết lại cho khớp bản chính (kiểu điểm dùng ptStyle, snap/load có pst, trục khác)
#  - thêm: đỉnh miền nghiệm IVert, Vertices(), màu/độ đậm/viền miền nghiệm, "chỉ vẽ cạnh", nhãn trên đường biên bất phương trình,
#          hình dạng điểm (tròn/vuông/thoi/×/+), bỏ chữ O của trục khi đã có điểm O
#  - mặc định giữ nguyên: hình dạng điểm = tròn, "chỉ vẽ cạnh" tắt, nhãn biên tắt (lab=0) nên TikZ cũ không đổi.
import os, re, sys
R = '/home/claude/gs/m13/'
sys.path.insert(0, R + 'port9')
from framework import Patcher
import p10_lp, p3_region

APP = R + 'src/app.js'
txt = open(APP, encoding='utf-8').read()
if 'function lpPreset(' in txt:
    print('patch76 đã áp rồi, bỏ qua'); sys.exit(0)

T = lambda s: re.sub(r"(?<![A-Za-z0-9_])Ineq(?![A-Za-z0-9_])", "IneqG", s)


class TP(Patcher):
    def __init__(s, text, skip=(), ovr=None):
        super().__init__(text); s.skip = set(skip); s.ovr = ovr or {}

    def rep(s, old, new, label, count=1):
        if label in s.skip:
            s.log.append('(bỏ qua) ' + label); return
        if label in s.ovr:
            old, new = s.ovr[label]
        super().rep(T(old), T(new), label, count)


def rep1(t, old, new, tag):
    c = t.count(old); assert c == 1, (tag, c); return t.replace(old, new)


# ---------- khối lõi LP của v9, chỉnh cho khớp bản chính ----------
LP = p10_lp.LP_BLOCK
LP = rep1(LP, "// kiểu điểm: tô đặc / rỗng (mặc định: điểm tự do và điểm trên đường đặc, điểm dựng ra rỗng; đỉnh miền nghiệm đặc) và hình dạng\n"
              "function ptSolid(o){const p=o.s.pf;return p==='solid'?true:p==='hollow'?false:(o.t==='P'||o.t==='On'||o.t==='IVert')}\n"
              "function ptSvg(sh,x,y,R,fill,stroke,sw){",
          "// hình dạng điểm (s.psh): tròn | vuông | thoi | dấu × | dấu +; chấm/viền/màu do ptStyle của bản chính quyết định\n"
          "function ptSvg(sh,x,y,R,fill,stroke,sw,lc){", 'ptSvg')
LP = rep1(LP, """return`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${Math.max(1.8,+sw||0)}" stroke-linecap="round"/>`}""",
          """return`<path d="${d}" fill="none" stroke="${lc||stroke}" stroke-width="${Math.max(1.8,+sw||0)}" stroke-linecap="round"/>`}""", 'ptSvg ×/+')
# hình tròn: giữ đúng chuỗi cũ ` circle (<F>pt)` để TikZ mặc định không đổi từng ký tự
LP = rep1(LP, " return` circle (${q(R)})`}", " return` circle (${r}pt)`}", 'ptTikz tròn')
# cài đặt miền nghiệm lưu cùng tệp / hoàn tác (snap/load của bản chính còn có pst)
LP = rep1(LP, "function syncSet(){try{$('#set').innerHTML=setHTML()}catch(_){}}",
          "function syncSet(){try{$('#set').innerHTML=setHTML()}catch(_){}}\n"
          "const GKEYS=['sol','solc','solo','sole','sold','vo','ptdep','autoO'];\n"
          "function gSnapG(){const g={};for(const k of GKEYS)if(G[k]!==undefined)g[k]=G[k];return g}\n"
          "function gLoadG(g){for(const k of GKEYS){if(g[k]!==undefined&&g[k]!==null)G[k]=g[k];else delete G[k]}syncSet()}\n"
          "function envGen(){FNGEN++}// bản chính chưa có bộ nhớ đệm theo môi trường của v9: mỗi lần tính lại là một thế hệ mới", 'GKEYS')
LP = LP.rstrip('\n') + '\nlpInit();\n'

# ---------- vài bước phải viết lại ----------
OVR = {
    'PK: IVert': ("'BisF','ExCen'];", "'BisF','ExCen','IVert'];"),
    'snap: cài đặt miền nghiệm': ("const snap=()=>JSON.stringify({nid,pst:G.pst,objs:", "const snap=()=>JSON.stringify({nid,pst:G.pst,g:gSnapG(),objs:"),
    'load: cài đặt miền nghiệm': ("G.pst=d.pst;objs=d.objs;for(const o of objs){", "G.pst=d.pst;if(d.g)gLoadG(d.g);objs=d.objs;for(const o of objs){"),
    'điểm: tô đặc/rỗng': ("R=(o.s.sz??3.8)*PS,ps=ptStyle(o),rc=t=>t=='base'?col(o):t=='paper'?pp:t;",
                          "R=(o.s.sz??3.8)*PS,ps=ptStyle(o),shp=o.s.psh||'circle',rc=t=>t=='base'?col(o):t=='paper'?pp:t;"),
    'điểm: hình dạng': ("""h+=`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" fill="${rc(ps.fill)}" stroke="${ps.border?rc(ps.bc):'none'}" stroke-width="${ps.border?1.6*LWS:0}"/>`;""",
                       """h+=ptSvg(shp,f(x),f(y),R,rc(ps.fill),ps.border?rc(ps.bc):'none',ps.border?1.6*LWS:0,ps.border?rc(ps.bc):rc(ps.fill));"""),
    'TikZ cũ: điểm đặc': ("else if(isP(o)){const f=o.t=='P'||o.t=='On';B.push(", "else if(isP(o)){const f=o.t=='P'||o.t=='On'||o.t=='IVert';B.push("),
    'bảng thuộc tính: kiểu điểm': (
        """if(isP(o))h+=fld('Cỡ điểm','p.psize',`<input type="range" data-k="sz" min="2" max="9" step=".5" value="${s.sz??3.8}"><span class="val">${(s.sz??3.8).toFixed(1)}</span>`);""",
        """if(isP(o))h+=fld('Cỡ điểm','p.psize',`<input type="range" data-k="sz" min="2" max="9" step=".5" value="${s.sz??3.8}"><span class="val">${(s.sz??3.8).toFixed(1)}</span>`);
 if(isP(o))h+=fld('Hình dạng','p.pshape',sel('psh',[['circle','Tròn'],['square','Vuông'],['diamond','Thoi'],['cross','Dấu ×'],['plus','Dấu +']],s.psh||'circle'));"""),
    'xem trước: bỏ chữ O trục khi có điểm O': ("if(A.org){const oa=A.oa,", "if(A.org&&!orgNamed()){const oa=A.oa,"),
    'màn hình: bỏ chữ O trục khi có điểm O': ("if(bx.x0<=0&&0<=bx.x1&&bx.y0<=0&&0<=bx.y1)tx+=nt('O',", "if(bx.x0<=0&&0<=bx.x1&&bx.y0<=0&&0<=bx.y1&&!orgNamed())tx+=nt('O',"),
}
SKIP = {'TikZ: điểm đặc'}

P = TP(txt, skip=SKIP, ovr=OVR)
p10_lp.LP_BLOCK = LP
p10_lp.apply(P, None)

# ---------- phần của v9.3 trong khối vùng mà bản chính còn thiếu: chỉ vẽ cạnh miền nghiệm + nhãn trên đường biên ----------
blk = T(p3_region.REGION_BLOCK).strip('\n').split('\n')
v_tikz = '\n'.join(blk[54:56])     # 2 dòng cuối của ineqTikz bản v9.6
assert v_tikz.lstrip().startswith('const els=edgeLines(o,b,rg.lines);')
main_line = [l for l in txt.split('\n') if l.startswith(' for(const pc of rg.lines)for(const run of clipRuns(pc,b))')]
assert len(main_line) == 1, len(main_line)
v_svg_lbl = [l for l in blk if l.startswith(' if(lab(o)&&rg.lines.length){const el=edgeLines(')]
v_props_lbl = [l for l in blk if l.startswith(" if(lab(o)){h+=fld('Vị trí nhãn'")]
assert len(v_svg_lbl) == 1 and len(v_props_lbl) == 1
P.rep("const bd=rg.lines.map(path).join('');", "const bd=edgeLines(o,bx,rg.lines).map(path).join('');", 'ineqSvg: chỉ vẽ cạnh miền nghiệm')
P.rep(" if(o.t=='IneqG'&&s.xa&&rg.ints)for(const[a,b]of rg.ints){const y0=Y(0);",
      v_svg_lbl[0] + "\n if(o.t=='IneqG'&&s.xa&&rg.ints)for(const[a,b]of rg.ints){const y0=Y(0);", 'ineqSvg: nhãn trên đường biên')
P.rep("h+=fld('Độ mờ nét','',`", v_props_lbl[0].strip() + "\n h+=fld('Độ mờ nét','',`", 'ineqPropsHTML: vị trí nhãn')
P.rep(main_line[0], v_tikz, 'ineqTikz: chỉ vẽ cạnh + nhãn biên')

# ---------- chỉnh riêng cho bản chính ----------
P.rep("function ptStyle(o){const s=o.s,free=o.t=='P'||o.t=='On',", "function ptStyle(o){const s=o.s,free=o.t=='P'||o.t=='On'||o.t=='IVert',", 'ptStyle: đỉnh miền nghiệm như điểm tự do')
P.rep("function presOld(o){const s=o.s;if(!s)return;",
      "function presOld(o){const s=o.s;if(!s)return;\n if(s.pf==='solid')s.pf='base';else if(s.pf==='hollow')s.pf='paper';else if(s.pf==='auto')delete s.pf;// tệp v9.3 ghi s.pf = solid/hollow/auto, bản chính ghi màu chấm", 'presOld: pf của v9.3')
P.rep("'p.psize':{t:'Cỡ điểm',b:['Kích thước dấu chấm của điểm. Khi xuất TikZ, điểm luôn nhỏ hơn chữ cùng hình để không che nhãn.']},",
      "'p.psize':{t:'Cỡ điểm',b:['Kích thước dấu chấm của điểm. Khi xuất TikZ, điểm luôn nhỏ hơn chữ cùng hình để không che nhãn.']},\n"
      " 'p.pshape':{t:'Hình dạng điểm',b:['Chọn dấu của điểm: tròn, vuông, thoi, dấu × hoặc dấu +. Dấu × và + chỉ có nét, không có phần tô.']},", 'help: hình dạng điểm')

for l in P.log: print('  •', l)
open(APP, 'w', encoding='utf-8').write(P.t)
print('patch76 ok:', len(P.log), 'bước, app.js', len(txt), '->', len(P.t))
