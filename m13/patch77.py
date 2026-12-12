#!/usr/bin/env python3
# patch77: ghép tuỳ chọn trục (v9.3: p11_axes) và đường gióng + Maximize/Minimize (v9.3: p12_extra) vào bản chính.
#  Phần trục của bản chính khác v9 (có quadFlags, fit, oCorner, lưới mịn, số trục thích nghi) nên các chỗ lệch viết lại tay:
#   - tzAxes: bước chia x, y có chặn tối đa 250 vạch; danh sách số ghi mỗi k vạch (lx, ly)
#   - TikZ / xem trước: mũi tên (->, -stealth, -latex, -to, không), kiểu và độ dài vạch, tên trục x, y và tên gốc (có thể để trống)
#   - màn hình: lưới và số trên trục theo bước người dùng chọn (TZ.xs, TZ.ys; 0 = tự động như cũ), ghi số mỗi k vạch
#   - đường gióng từ điểm xuống trục Ox / sang Oy (nét đứt, có thể ghi giá trị hay nhãn tự đặt, số trên trục nhường chỗ)
#   - Maximize(F) / Minimize(F): giá trị hàm mục tiêu tại các đỉnh miền nghiệm, vẽ đường mức qua đỉnh tối ưu
#  Mặc định không đổi: xs=ys=0, xl=yl=1, tkd='both', tkl=2.6, arr='->', xn='x', yn='y', onm='O' → TikZ cũ giống từng ký tự.
import os, sys
R = '/home/claude/gs/m13/'
sys.path.insert(0, R + 'port9')
from tp import TP
import p11_axes, p12_extra

APP = R + 'src/app.js'
txt = open(APP, encoding='utf-8').read()
if 'function pjHide(' in txt:
    print('patch77 đã áp rồi, bỏ qua'); sys.exit(0)

OVR = {
    # tzAxes: ghi số mỗi k vạch (giữ nguyên chuỗi "lx:lk(tx,sx,kx),ly:lk(ty,sy,ky)," để bước đường gióng bám vào)
    'tzAxes: nhãn mỗi k vạch': (
        " return{sx,sy,tx:ticks(b.x0,b.x1,sx),ty:ticks(b.y0,b.y1,sy),ax,ay,org:ax==0&&ay==0,q,oa,",
        " const tx=ticks(b.x0,b.x1,sx),ty=ticks(b.y0,b.y1,sy),kx=Math.max(1,Math.round(op.xl||1)),ky=Math.max(1,Math.round(op.yl||1)),lk=(arr,st,k)=>k<=1?arr:arr.filter(v=>Math.abs(Math.round(v/st))%k===0);\n"
        " return{sx,sy,tx,ty,lx:lk(tx,sx,kx),ly:lk(ty,sy,ky),ax,ay,org:ax==0&&ay==0,q,oa,"),
    # TikZ: mũi tên có hai chỗ (trục x, trục y)
    'TikZ trục: mũi tên': ("draw[gs-axis, ->]", "draw[gs-axis${aro}]", 2),
    'TikZ tên gốc': (
        "if(op.anm&&A.org&&!orgNamed())out.push(`${BS}node[anchor=${A.oa}, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(0,0)} {$O$};`);",
        "if(op.anm&&A.org&&!orgNamed()&&(op.onm??'O')!=='')out.push(`${BS}node[anchor=${A.oa}, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(0,0)} {${lblMath(op.onm??'O')}};`);"),
    # màn hình: lưới / số theo bước người dùng chọn
    'màn hình: lưới theo bước chọn': (
        "const sxg=G.pi?piStep(raw):st;",
        "const sxg=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),syg=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st;"),
    'màn hình: lưới ngang': (
        """for(let y=Math.ceil(bx.y0/st);y<=bx.y1/st;y++)h+=`<path d="M0 ${f(Y(y*st))}H${W}" stroke="var(--gr)"/>`}""",
        """for(let y=Math.ceil(bx.y0/syg);y<=bx.y1/syg;y++)h+=`<path d="M0 ${f(Y(y*syg))}H${W}" stroke="var(--gr)"/>`}"""),
    'màn hình: số trên trục theo bước chọn': (
        "sxp=G.pi?piStep(raw):st,ds=TZ.dsep||','",
        "sxp=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),syp=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st,kx=Math.max(1,Math.round(TZ.xl||1)),ky=Math.max(1,Math.round(TZ.yl||1)),PH=pjHide(),ds=TZ.dsep||','"),
    'màn hình: nhãn x mỗi k vạch': (
        "for(let k=Math.ceil(bx.x0/sxp-1e-9);k<=Math.floor(bx.x1/sxp+1e-9);k++)if(k){const val=k*sxp,",
        "for(let k=Math.ceil(bx.x0/sxp-1e-9);k<=Math.floor(bx.x1/sxp+1e-9);k++)if(k&&k%kx==0&&!PH.X.has(+(k*sxp).toFixed(9))){const val=k*sxp,"),
    'màn hình: số trên trục y': (
        "for(let k=Math.ceil(bx.y0/st-1e-9);k<=Math.floor(bx.y1/st+1e-9);k++)if(k)tx+=nt(nf(k*st),tx0,Y(k*st)+nfs*.35,'end');",
        "for(let k=Math.ceil(bx.y0/syp-1e-9);k<=Math.floor(bx.y1/syp+1e-9);k++)if(k&&k%ky==0&&!PH.Y.has(+(k*syp).toFixed(9)))tx+=nt(nf(k*syp),tx0,Y(k*syp)+nfs*.35,'end');"),
    # đường gióng
    'TikZ: đường gióng': (
        "&&inW(o.v)){const lo=o.s.lo,tl=o.s.tl,att=",
        "&&inW(o.v)){pjTikz(o,B,P,F,BS,b);const lo=o.s.lo,tl=o.s.tl,att="),
    'bảng thuộc tính: đường gióng': (
        "if(isP(o))h+=fld('Hình dạng','p.pshape',",
        """if(isP(o))h+=fld('Đường gióng','p.pdrop',`<select data-k="pj" aria-label="Đường gióng xuống trục">${[['none','Không'],['x','Xuống trục Ox'],['y','Sang trục Oy'],['xy','Cả hai trục']].map(([v,l])=>`<option value="${v}"${(s.pj||'none')==v?' selected':''}>${l}</option>`).join('')}</select><label class="chk"><input type="checkbox" data-k="pjl" ${s.pjl?'checked':''}>Ghi trên trục</label>`)+((s.pj&&s.pj!=='none'&&s.pjl)?fld('Nhãn trên trục','',`<input type="text" data-k="pjx" value="${esc(s.pjx||'')}" placeholder="x₀" size="4" aria-label="Nhãn trên trục Ox"><input type="text" data-k="pjy" value="${esc(s.pjy||'')}" placeholder="y₀" size="4" aria-label="Nhãn trên trục Oy">`):'');
 if(isP(o))h+=fld('Hình dạng','p.pshape',"""),
}
# bỏ qua: 30/31 gộp vào một bước riêng (bước 30 của v9 trúng nhầm một hàm khác); TZ_OPEN giữ của bản chính;
#         nhãn y mỗi k vạch + nhường chỗ nhãn gióng đã nằm trong các bước viết lại ở trên
SKIP = {'tzAxes: giới hạn bước x', 'tzAxes: giới hạn bước y', 'nhóm Hệ trục mở sẵn, giao diện thu gọn', 'xem trước: tên trục, gốc',
        'màn hình: nhãn y mỗi k vạch', 'màn hình: số x nhường chỗ nhãn gióng', 'màn hình: số y nhường chỗ nhãn gióng'}

P = TP(txt, skip=SKIP, ovr=OVR)
p11_axes.apply(P, None)
p12_extra.apply(P, None)

# các bước viết riêng cho bản chính
P.rep("sx=op.pi?piStepSc(sc):fit(b.sx||(op.xs>0?op.xs:niceStep(b.x1-b.x0)),.95*(sc||0)),sy0=fit(b.sy||(op.ys>0?op.ys:niceStep(b.y1-b.y0)),.6*(sc||0))",
      "sx=op.pi?piStepSc(sc):fit(b.sx||(op.xs>0&&(b.x1-b.x0)/op.xs<=250?op.xs:niceStep(b.x1-b.x0)),.95*(sc||0)),sy0=fit(b.sy||(op.ys>0&&(b.y1-b.y0)/op.ys<=250?op.ys:niceStep(b.y1-b.y0)),.6*(sc||0))",
      'tzAxes: giới hạn bước x, y (không quá 250 vạch)')
P.rep("tx('x',xa[2]+2*pt,xa[3],'start','central')+tx('y',ya[2],ya[3]-2*pt,'middle','auto');",
      "tx(lblSvg(op.xn||'x'),xa[2]+2*pt,xa[3],'start','central')+tx(lblSvg(op.yn||'y'),ya[2],ya[3]-2*pt,'middle','auto');", 'xem trước: tên trục x, y')
P.rep("if(A.org&&!orgNamed()){const oa=A.oa,dx=oa.includes('east')?-1:1,dy=oa.includes('north')?1:-1;t+=tx('O',",
      "if(A.org&&!orgNamed()&&(op.onm??'O')!==''){const oa=A.oa,dx=oa.includes('east')?-1:1,dy=oa.includes('north')?1:-1;t+=tx(esc(op.onm??'O'),", 'xem trước: tên gốc')
P.rep("'p.pshape':{t:'Hình dạng điểm',",
      "'p.pdrop':{t:'Đường gióng',b:['Vẽ nét đứt từ điểm xuống trục Ox và/hoặc sang trục Oy. Bật “Ghi trên trục” để ghi giá trị của điểm lên trục; có thể gõ nhãn riêng như x₀, y₀, 3.']},\n"
      " 'p.pshape':{t:'Hình dạng điểm',", 'help: đường gióng')

for l in P.log: print('  •', l)
open(APP, 'w', encoding='utf-8').write(P.t)
print('patch77 ok:', len(P.log), 'bước, app.js', len(txt), '->', len(P.t))
