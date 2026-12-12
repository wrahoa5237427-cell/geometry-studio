# ===== Phần 11 (v9): tuỳ chọn trục — bước chia chọn nhanh, ghi số mỗi k vạch, kiểu vạch chia, mũi tên, tên trục/gốc; dùng chung cho màn hình, xem trước và TikZ =====
def apply(P, PF=None):
    # mặc định
    P.rep("xs:0,ys:0,pi:0,anm:1,dsep:',',size:5.5", "xs:0,ys:0,xl:1,yl:1,tkd:'both',tkl:2.6,arr:'->',xn:'x',yn:'y',onm:'O',pi:0,anm:1,dsep:',',size:5.5", 'TZ: mặc định tuỳ chọn trục')
    P.rep("TZ_OPEN={theme:1,size:1}", "TZ_OPEN={axes:1}", 'nhóm Hệ trục mở sẵn, giao diện thu gọn')
    # tzAxes: giới hạn số vạch, nhãn mỗi k vạch
    P.rep("sx=op.xs>0?op.xs:op.pi?", "sx=op.xs>0&&(b.x1-b.x0)/op.xs<=250?op.xs:op.pi?", 'tzAxes: giới hạn bước x')
    P.rep("sy=op.ys>0?op.ys:niceStep2", "sy=op.ys>0&&(b.y1-b.y0)/op.ys<=250?op.ys:niceStep2", 'tzAxes: giới hạn bước y')
    P.rep("return{sx,sy,tx:ticks(b.x0,b.x1,sx),ty:ticks(b.y0,b.y1,sy),ax,ay,org:ax==0&&ay==0}}",
          "const tx=ticks(b.x0,b.x1,sx),ty=ticks(b.y0,b.y1,sy),kx=Math.max(1,Math.round(op.xl||1)),ky=Math.max(1,Math.round(op.yl||1)),lk=(arr,st,k)=>k<=1?arr:arr.filter(v=>Math.abs(Math.round(v/st))%k===0);\n return{sx,sy,tx,ty,lx:lk(tx,sx,kx),ly:lk(ty,sy,ky),ax,ay,org:ax==0&&ay==0}}", 'tzAxes: nhãn mỗi k vạch')
    # tikzAxes
    P.rep("tl=ptU(2.6),ex=ptU(9),ds=op.dsep,out=[];", "tl=ptU(op.tkl>0?op.tkl:2.6),ex=ptU(9),ds=op.dsep,out=[],AR=op.arr||'->',aro=AR==='-'?'':', '+AR,tkd=op.tkd||'both';", 'TikZ trục: tham số')
    P.rep("draw[gs-axis, ->]", "draw[gs-axis${aro}]", 'TikZ trục: mũi tên', count=2)
    P.rep("font=${BS}small] {$x$}", "font=${BS}small] {${lblMath(op.xn||'x')}}", 'TikZ trục: tên trục x')
    P.rep("font=${BS}small] {$y$}", "font=${BS}small] {${lblMath(op.yn||'y')}}", 'TikZ trục: tên trục y')
    P.rep("if(A.tx.length)out.push(`${BS}draw[gs-axis] ${A.tx.map(v=>`${P(v,A.ax-tl)} -- ${P(v,A.ax+tl)}`).join(' ')};`);",
          "if(A.tx.length&&tkd!=='none')out.push(`${BS}draw[gs-axis] ${A.tx.map(v=>`${P(v,A.ax-(tkd==='in'?0:tl))} -- ${P(v,A.ax+(tkd==='out'?0:tl))}`).join(' ')};`);", 'TikZ vạch x')
    P.rep("if(A.ty.length)out.push(`${BS}draw[gs-axis] ${A.ty.map(v=>`${P(A.ay-tl,v)} -- ${P(A.ay+tl,v)}`).join(' ')};`);",
          "if(A.ty.length&&tkd!=='none')out.push(`${BS}draw[gs-axis] ${A.ty.map(v=>`${P(A.ay-(tkd==='in'?0:tl),v)} -- ${P(A.ay+(tkd==='out'?0:tl),v)}`).join(' ')};`);", 'TikZ vạch y')
    P.rep("A.tx.forEach(v=>out.push(`${BS}node[anchor=north", "A.lx.forEach(v=>out.push(`${BS}node[anchor=north", 'TikZ nhãn x mỗi k vạch')
    P.rep("A.ty.forEach(v=>out.push(`${BS}node[anchor=east", "A.ly.forEach(v=>out.push(`${BS}node[anchor=east", 'TikZ nhãn y mỗi k vạch')
    P.rep("if(op.anm&&A.org&&!orgNamed())out.push(`${BS}node[anchor=north east, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(0,0)} {$O$};`);",
          "if(op.anm&&A.org&&!orgNamed()&&(op.onm??'O')!=='')out.push(`${BS}node[anchor=north east, inner sep=2pt, font=${BS}small, text=gsInk] at ${P(0,0)} {${lblMath(op.onm??'O')}};`);", 'TikZ tên gốc')
    # svgAxes (xem trước)
    P.rep("tl=2.6*pt,ex=9*pt,fs=sz.fs;let g='',a='',t='';", "tl=(op.tkl>0?op.tkl:2.6)*pt,ex=9*pt,fs=sz.fs;let g='',a='',t='';const tkd=op.tkd||'both';", 'xem trước: tham số')
    P.rep("+ar(xa[0],xa[1],xa[2],xa[3])+ar(ya[0],ya[1],ya[2],ya[3]);", "+((op.arr||'->')==='-'?'':ar(xa[0],xa[1],xa[2],xa[3])+ar(ya[0],ya[1],ya[2],ya[3]));", 'xem trước: mũi tên')
    P.rep("${A.tx.map(v=>`M${f(X(v))} ${f(Y(A.ax)-tl)}V${f(Y(A.ax)+tl)}`).join('')}${A.ty.map(v=>`M${f(X(A.ay)-tl)} ${f(Y(v))}H${f(X(A.ay)+tl)}`).join('')}",
          "${tkd==='none'?'':A.tx.map(v=>`M${f(X(v))} ${f(Y(A.ax)-(tkd==='out'?0:tl))}V${f(Y(A.ax)+(tkd==='in'?0:tl))}`).join('')}${tkd==='none'?'':A.ty.map(v=>`M${f(X(A.ay)-(tkd==='in'?0:tl))} ${f(Y(v))}H${f(X(A.ay)+(tkd==='out'?0:tl))}`).join('')}", 'xem trước: vạch')
    P.rep("for(const v of A.tx)t+=tx(tickTxt(v,op.pi,ds)", "for(const v of A.lx)t+=tx(tickTxt(v,op.pi,ds)", 'xem trước: nhãn x')
    P.rep("for(const v of A.ty)t+=tx(tickTxt(v,false,ds)", "for(const v of A.ly)t+=tx(tickTxt(v,false,ds)", 'xem trước: nhãn y')
    P.rep("tx('x',xa[2]+2*pt,xa[3],'start','central')+tx('y',ya[2],ya[3]-2*pt,'middle','auto');if(A.org&&!orgNamed())t+=tx('O',",
          "tx(lblSvg(op.xn||'x'),xa[2]+2*pt,xa[3],'start','central')+tx(lblSvg(op.yn||'y'),ya[2],ya[3]-2*pt,'middle','auto');if(A.org&&!orgNamed()&&(op.onm??'O')!=='')t+=tx(esc(op.onm??'O'),", 'xem trước: tên trục, gốc')
    # màn hình: lưới và số trên trục theo bước người dùng chọn
    P.rep("const sxg=G.pi?piStep(raw):st;let gd='';", "const sxg=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),syg=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st;let gd='';", 'màn hình: lưới theo bước chọn')
    P.rep("for(let y=Math.ceil(bx.y0/st);y<=bx.y1/st;y++)gd+=`M0 ${f(Y(y*st))}H${W}`;", "for(let y=Math.ceil(bx.y0/syg);y<=bx.y1/syg;y++)gd+=`M0 ${f(Y(y*syg))}H${W}`;", 'màn hình: lưới ngang')
    P.rep("sx=G.pi?piStep(raw):st,\n  sz=Math.max(10,Math.min(13,fs-8))", "sx=G.pi?piStep(raw):(TZ.xs>0&&(bx.x1-bx.x0)/TZ.xs<=250?TZ.xs:st),sy=TZ.ys>0&&(bx.y1-bx.y0)/TZ.ys<=250?TZ.ys:st,kx=Math.max(1,Math.round(TZ.xl||1)),ky=Math.max(1,Math.round(TZ.yl||1)),\n  sz=Math.max(10,Math.min(13,fs-8))", 'màn hình: số trên trục theo bước chọn')
    P.rep("m+=`M${f(px)} ${f(ay-3)}V${f(ay+3)}`;const s=axisTxt(val,G.pi,ds)", "m+=`M${f(px)} ${f(ay-3)}V${f(ay+3)}`;if(k%kx)continue;const s=axisTxt(val,G.pi,ds)", 'màn hình: nhãn x mỗi k vạch')
    P.rep("for(let k=Math.ceil(bx.y0/st-1e-9);k<=bx.y1/st+1e-9;k++){if(!k)continue;const val=k*st,py=Y(val);", "for(let k=Math.ceil(bx.y0/sy-1e-9);k<=bx.y1/sy+1e-9;k++){if(!k)continue;const val=k*sy,py=Y(val);", 'màn hình: số trên trục y')
    P.rep("m+=`M${f(ax-3)} ${f(py)}H${f(ax+3)}`;if(py+sz/2>ly-2)continue;", "m+=`M${f(ax-3)} ${f(py)}H${f(ax+3)}`;if(k%ky)continue;if(py+sz/2>ly-2)continue;", 'màn hình: nhãn y mỗi k vạch')
    # hộp thoại TikZ: các ô mới
    P.rep("""fld('Vạch chia','tz.ticks',`<span class="val">x</span>${num('xs',{min:0,w:62,al:'Bước vạch chia trục x'})}<span class="val">y</span>${num('ys',{min:0,w:62,al:'Bước vạch chia trục y'})}`)+""",
          r"""fld('Vạch chia','tz.ticks',`<span class="val">x</span>${num('xs',{min:0,w:62,al:'Bước vạch chia trục x (0 = tự động)'})}<span class="val">y</span>${num('ys',{min:0,w:62,al:'Bước vạch chia trục y (0 = tự động)'})}`)+
   fld('Chọn nhanh bước','tz.ticks',['0','0.5','1','2','5','10'].map(v=>`<button type="button" class="sm${TZ.xs==v&&TZ.ys==v?' on':''}" data-tzstep="${v}">${v==='0'?'Tự động':v.replace('.',',')}</button>`).join(''))+
   fld('Ghi số mỗi','tz.ticks',`<span class="val">x</span>${num('xl',{min:1,max:20,step:1,w:50,al:'Ghi số mỗi bao nhiêu vạch (trục x)'})}<span class="val">y</span>${num('yl',{min:1,max:20,step:1,w:50,al:'Ghi số mỗi bao nhiêu vạch (trục y)'})}<span class="val">vạch</span>`)+
   fld('Kiểu vạch chia','tz.ticks',sel2('tkd',[['both','Cắt trục (hai phía)'],['out','Ra ngoài'],['in','Vào trong'],['none','Không vạch']])+num('tkl',{min:.5,max:8,step:.1,w:54,al:'Độ dài vạch (pt)'})+'<span class="val">pt</span>')+
   fld('Mũi tên trục','tz.axes',sel2('arr',[['->','Mũi tên thường'],['-stealth','Nhọn (stealth)'],['-latex','Đặc (latex)'],['-to','Cong (to)'],['-','Không mũi tên']]))+
   fld('Tên trục, gốc','tz.axes',`<input type="text" data-z="xn" value="${esc(TZ.xn)}" size="3" aria-label="Tên trục hoành"><input type="text" data-z="yn" value="${esc(TZ.yn)}" size="3" aria-label="Tên trục tung"><input type="text" data-z="onm" value="${esc(TZ.onm)}" size="3" aria-label="Tên gốc toạ độ (để trống: không ghi)">`)+""", 'hộp thoại TikZ: ô tuỳ chọn trục')
    # bảng Trang vẽ: bước chia dùng chung màn hình + TikZ
    P.rep('aria-label="Trục x theo π">`)', r'''aria-label="Trục x theo π">`)
 +fld('Bước chia x, y','',`<input type="number" data-tzs="xs" value="${TZ.xs>0?TZ.xs:''}" placeholder="tự động" min="0" step="any" list="tzsteps" style="width:76px;padding-inline:6px;font-size:12px" aria-label="Bước chia trục x"><input type="number" data-tzs="ys" value="${TZ.ys>0?TZ.ys:''}" placeholder="tự động" min="0" step="any" list="tzsteps" style="width:76px;padding-inline:6px;font-size:12px" aria-label="Bước chia trục y"><datalist id="tzsteps"><option value="0.5"><option value="1"><option value="2"><option value="5"><option value="10"></datalist>`)''', 'Trang vẽ: bước chia trục')
