# ===== Phần 12 (v9): đường gióng xuống trục (kèm nhãn), Maximize/Minimize cho quy hoạch tuyến tính =====
EXTRA_BLOCK = r'''
function pjHide(){const X=new Set(),Y=new Set();for(const o of objs)if(isP(o)&&o.v&&o.s.pj&&o.s.pj!=='none'&&o.s.pjl&&o.s.sh!==0){if(o.s.pj==='x'||o.s.pj==='xy')X.add(+o.v[0].toFixed(9));if(o.s.pj==='y'||o.s.pj==='xy')Y.add(+o.v[1].toFixed(9))}return{X,Y}}
function pjSig(){const q=pjHide();return[...q.X].join(',')+'/'+[...q.Y].join(',')}
function splitTopC(t){const out=[];let d=0,cur='';for(const c of t){if(c=='('||c=='[')d++;else if(c==')'||c==']')d--;if(c==','&&d==0){out.push(cur.trim());cur=''}else cur+=c}out.push(cur.trim());return out}
// Đường gióng: từ điểm xuống trục Ox / sang trục Oy (nét đứt), có thể ghi giá trị hay nhãn tự đặt trên trục
function pjSvg(o,p,X,Y,c,fs){const m=o.s.pj;if(!m||m==='none')return{h:'',t:''};const x=X(p[0]),y=Y(p[1]),x0=X(0),y0=Y(0),f=n=>n.toFixed(2),fv=v=>String(+v.toFixed(G.dec)),st=`stroke="${c}" stroke-width="1.2" stroke-dasharray="5 4" fill="none" opacity=".8"`;let h='',t='';
 const lab=(s,px,py,an,bl)=>`<text class="t" x="${f(px)}" y="${f(py)}" text-anchor="${an}" dominant-baseline="${bl}" fill="${c}" style="font-size:${fs-2}px">${lblSvg(s)}</text>`;
 if(m==='x'||m==='xy'){h+=`<path d="M${f(x)} ${f(y)}V${f(y0)}" ${st}/>`;if(o.s.pjl)t+=lab(o.s.pjx||fv(p[0]),x,y0+(p[1]>=0?5:-5),'middle',p[1]>=0?'hanging':'auto')}
 if(m==='y'||m==='xy'){h+=`<path d="M${f(x)} ${f(y)}H${f(x0)}" ${st}/>`;if(o.s.pjl)t+=lab(o.s.pjy||fv(p[1]),x0+(p[0]>=0?-6:6),y,p[0]>=0?'end':'start','central')}
 return{h,t}}
function pjTikz(o,B,P,F,BS,b){const m=o.s.pj;if(!m||m==='none'||!o.v)return;const x=o.v[0],y=o.v[1],st=`${BS}draw[gs-them]`,fv=v=>String(+v.toFixed(G.dec));
 if(m==='x'||m==='xy'){B.push(`${st} ${P([x,y])} -- ${P([x,0])};`);if(o.s.pjl)B.push(`${BS}node[anchor=${y>=0?'north':'south'}, inner sep=2pt, yshift=${y>=0?'-':''}2.6pt, font=${BS}small, text=gsInk] at ${P([x,0])} {${lblMath(o.s.pjx||fv(x))}};`)}
 if(m==='y'||m==='xy'){B.push(`${st} ${P([x,y])} -- ${P([0,y])};`);if(o.s.pjl)B.push(`${BS}node[anchor=${x>=0?'east':'west'}, inner sep=2pt, xshift=${x>=0?'-':''}2.6pt, font=${BS}small, text=gsInk] at ${P([0,y])} {${lblMath(o.s.pjy||fv(y))}};`)}}
// Maximize(F) / Minimize(F [, nhãn]): giá trị hàm mục tiêu tại các đỉnh → vẽ đường mức qua đỉnh tối ưu
function lpOpt(s0){const m=/^\s*(?:([A-Za-z]\w*)\s*=\s*)?(Maximize|Minimize)\s*\(([\s\S]*)\)\s*$/i.exec(s0);if(!m)return null;
 const parts=splitTopC(m[3]),ex=parts[0],lbl=parts[1]||'F',isMax=/^maximize/i.test(m[2]);if(!ex)throw new Error('Maximize(60x+80y)  hoặc  Maximize(60x+80y, T)');
 const tmp={t:'Impl',a:[ex,'=','0'],s:{}},er=autoSliders(()=>ineqErr(tmp));if(er)throw new Error(er);
 const vs=ivertList();if(!vs.length)throw new Error('Chưa có miền nghiệm bị chặn: hãy nhập các bất phương trình bậc nhất trước');
 let best=null;for(const p of vs){const v=ineqH(tmp,p[0],p[1]);if(!Number.isFinite(v))continue;if(best===null||(isMax?v>best.v+1e-9:v<best.v-1e-9))best={v,p}}
 if(!best)throw new Error('Không tính được giá trị hàm mục tiêu tại các đỉnh');
 addSolVerts();const vstr=String(+best.v.toFixed(6)),o=mk('Impl',[ex,'=',vstr]);o.s.c='#1d6fbf';o.s.lt=lbl+' = '+vstr;o.s.ls=1;o.s.lp=.85;graphDefaults();return o}
'''

def apply(P, PF=None):
    P.rep('/*GRAPH-V9-END*/', EXTRA_BLOCK + '/*GRAPH-V9-END*/', 'chèn lõi đường gióng, Maximize/Minimize')
    P.rep("const lp1=lpInput(s);if(lp1)return lp1;", "const lp1=lpInput(s);if(lp1)return lp1;const lo1=lpOpt(s);if(lo1)return lo1;", 'runInput: Maximize/Minimize')
    P.rep("if(hl(o))h+=`<circle cx=\"${f(x)}\" cy=\"${f(y)}\" r=\"${R+6}\" fill=\"var(--ac)\" opacity=\".25\"/>`;", "{const pq=pjSvg(o,p,X,Y,col(o),fs);h+=pq.h;tx+=pq.t}if(hl(o))h+=`<circle cx=\"${f(x)}\" cy=\"${f(y)}\" r=\"${R+6}\" fill=\"var(--ac)\" opacity=\".25\"/>`;", 'màn hình: đường gióng')
    P.rep("))){const fr=ptSolid(o),lo=o.s.lo,", "))){pjTikz(o,B,P,F,BS,b);const fr=ptSolid(o),lo=o.s.lo,", 'TikZ: đường gióng')
    P.rep("if(isP(o))h+=fld('Kiểu điểm','',", r"""if(isP(o))h+=fld('Đường gióng','',`<select data-k="pj" aria-label="Đường gióng xuống trục">${[['none','Không'],['x','Xuống trục Ox'],['y','Sang trục Oy'],['xy','Cả hai trục']].map(([v,l])=>`<option value="${v}"${(s.pj||'none')==v?' selected':''}>${l}</option>`).join('')}</select><label class="chk"><input type="checkbox" data-k="pjl" ${s.pjl?'checked':''}>Ghi trên trục</label>`)+((s.pj&&s.pj!=='none'&&s.pjl)?fld('Nhãn trên trục','',`<input type="text" data-k="pjx" value="${esc(s.pjx||'')}" placeholder="x₀" size="4" aria-label="Nhãn trên trục Ox"><input type="text" data-k="pjy" value="${esc(s.pjy||'')}" placeholder="y₀" size="4" aria-label="Nhãn trên trục Oy">`):'');
 if(isP(o))h+=fld('Kiểu điểm','',""", 'bảng thuộc tính: đường gióng')
    # số trên trục trùng vị trí với nhãn đường gióng thì nhường chỗ cho nhãn
    P.rep("lx:lk(tx,sx,kx),ly:lk(ty,sy,ky),", "lx:lk(tx,sx,kx).filter(v=>!pjHide().X.has(+v.toFixed(9))),ly:lk(ty,sy,ky).filter(v=>!pjHide().Y.has(+v.toFixed(9))),", 'tzAxes: nhường chỗ cho nhãn gióng')
    P.rep("if(k%kx)continue;const s=axisTxt(val,G.pi,ds)", "if(k%kx||pjHide().X.has(+val.toFixed(9)))continue;const s=axisTxt(val,G.pi,ds)", 'màn hình: số x nhường chỗ nhãn gióng')
    P.rep("if(k%ky)continue;if(py+sz/2>ly-2)continue;", "if(k%ky||pjHide().Y.has(+val.toFixed(9)))continue;if(py+sz/2>ly-2)continue;", 'màn hình: số y nhường chỗ nhãn gióng')
    # đổi đường gióng / bật ghi nhãn thì dựng lại bảng thuộc tính (để hiện ô nhãn trên trục)
    P.rep("if(k=='role'||k=='d'||k=='ls'){refresh();commit()}", "if(k=='role'||k=='d'||k=='ls'||k=='pj'||k=='pjl'){refresh();commit()}", 'bảng thuộc tính: dựng lại khi đổi đường gióng')
