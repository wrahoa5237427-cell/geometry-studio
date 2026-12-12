// Hệ trục toạ độ Oxyz: "khối rỗng" chỉ có gốc O. q: xr, yr, zr = ghi số đến; nl = nửa trục âm dài; nums, pl, gg = cờ (ghi số, tô mặt Oxy, màu như GeoGebra).
// S.axes mô tả lớp trục cho spGeom (dùng chung TikZ và SVG); S.box = khung để cắt mặt phẳng theo phương trình; S.nodot = đỉnh không vẽ chấm.
function spOxyz(q){const L=[q.xr,q.yr,q.zr].map(x=>Math.max(1,Math.round(+x||4))),nl=Math.max(0,+q.nl||0),AO=.6,m=Math.max(nl,1);
 return{verts:{O:[0,0,0]},order:['O'],faces:[],edges:[],label:'Hệ trục Oxyz',nodot:['O'],box:[[-m,-m,-m],L.map(x=>x+AO)],axes:{L,nl,ao:AO,nums:q.nums?1:0,plane:q.pl?1:0,gg:q.gg?1:0}}}

@@@AXES@@@
// ===== Lớp trục Oxyz (dùng chung TikZ và SVG) =====
// spAxes: ba trục (đầu âm → đầu dương có mũi tên, vượt vạch cuối ao đơn vị) và mặt phẳng Oxy. spPlaceAxes: vạch chia, số, tên trục, làm khi đã biết cỡ hình (u cm mỗi đơn vị).
// Số đặt cạnh vạch, về phía ít bị đè nhất; bước ghi số 1, 2, 5, 10: lấy bước nhỏ nhất mà các số không chạm nhau và không chạm trục nào.
const SP_AXC=['#dc2626','#16a34a','#2563eb'];
function spAxes(G,a,Q){const lines=['x','y','z'].map((k,i)=>{const e=[0,0,0];e[i]=1;const a3=v3.mul(e,-a.nl),b3=v3.mul(e,a.L[i]+a.ao);return{k,i,ue:Q(e),a3,b3,a2:Q(a3),b2:Q(b3)}});
 G.axes={spec:a,lines,ticks:[],nums:[],names:[],rects:[]};
 if(a.plane)G.fills.push({poly:[[-a.nl,-a.nl,0],[a.L[0],-a.nl,0],[a.L[0],a.L[1],0],[-a.nl,a.L[1],0]].map(Q),role:'them',item:0,plane:1})}
function spPlaceAxes(G,ctx){const A=G.axes,sp=A.spec,u=ctx.u,fpt=ctx.fpt,hh=lpTextH(fpt)/2,tl=2.6*PTCM,gap=1.6*PTCM,S=q=>[q[0]*u,q[1]*u],pref=[[.4,-1],[0,-1],[-1,0]],segs=A.lines.map(l=>[S(l.a2),S(l.b2)]),placed=[];
 A.ticks=[];A.nums=[];A.names=[];A.rects=[];
 // mỗi số thử 4 vị trí: sát vạch; trượt dọc trục ra xa gốc 1,2 mm; ra xa vạch 1 mm; cả hai. Số chạm số khác CÙNG trục → bước ghi số quá nhỏ, thử bước lớn hơn; số chạm trục hay chữ của trục khác → chỉ bỏ riêng số đó. Vạch chia chỉ đặt ở chỗ có số.
 const hitOther=r=>placed.some(q=>lpRR(r,q,.05))||segs.some(([a,b])=>lpSegR(a,b,r));
 A.lines.forEach((l,i)=>{const[p,q]=segs[i],dl=Math.hypot(q[0]-p[0],q[1]-p[1])||1,dn=[(q[0]-p[0])/dl,(q[1]-p[1])/dl];
  if(sp.nums){const vals=[];for(let v=1;v<=sp.L[i];v++)vals.push(v);for(let v=-1;v>=-Math.floor(sp.nl+1e-9);v--)vals.push(v);
   const nm=[[-dn[1],dn[0]],[dn[1],-dn[0]]],pf=pref[i],score=n=>n[0]*pf[0]+n[1]*pf[1];nm.sort((x,y)=>score(y)-score(x));
   const tryN=(n,pen)=>{let best=null;for(const st of[1,2,5,10]){const its=[],mine=[];let bad=0,dropP=0,dropN=0;
     for(const v of vals){if(v%st)continue;const t=S([v*l.ue[0],v*l.ue[1]]),hw=lpTextW(String(v),fpt)/2,sup=hw*Math.abs(n[0])+hh*Math.abs(n[1]);let r=null,same=false;
      for(const[ex,sl]of[[0,0],[0,.12],[.1,0],[.1,.12]]){const sg=v>0?1:-1,rr=lpR(t[0]+n[0]*(tl+gap+sup+ex)+dn[0]*sl*sg,t[1]+n[1]*(tl+gap+sup+ex)+dn[1]*sl*sg,hw,hh);if(mine.some(z=>lpRR(rr,z,.05))){same=true;continue}if(hitOther(rr))continue;r=rr;break}
      if(!r){if(same)bad++;else if(v>0)dropP++;else dropN++;continue}mine.push(r);its.push({v,r,t})}
     const c0=bad*1000+dropP*25+dropN*5+pen;if(!best||c0<best.c0)best={c0,st,its,n};if(!bad)break}return best};
   const A1=tryN(nm[0],0),A2=tryN(nm[1],12),pick=A2.c0<A1.c0?A2:A1,n=pick.n;
   for(const{v,r,t}of pick.its){A.ticks.push({i,a:[(t[0]-n[0]*tl)/u,(t[1]-n[1]*tl)/u],b:[(t[0]+n[0]*tl)/u,(t[1]+n[1]*tl)/u]});placed.push(r);A.rects.push(r);A.nums.push({i,t:String(v),c:[(r.x0+r.x1)/2/u,(r.y0+r.y1)/2/u]})}}
  const hw=lpTextW(l.k,fpt)/2,sup=hw*Math.abs(dn[0])+hh*Math.abs(dn[1]),d=gap+.04+sup,r=lpR(q[0]+dn[0]*d,q[1]+dn[1]*d,hw,hh);placed.push(r);A.rects.push(r);A.names.push({i,t:l.k,name:1,c:[(r.x0+r.x1)/2/u,(r.y0+r.y1)/2/u]})});
 for(const r of A.rects){G.b.x0=Math.min(G.b.x0,r.x0/u);G.b.x1=Math.max(G.b.x1,r.x1/u);G.b.y0=Math.min(G.b.y0,r.y0/u);G.b.y1=Math.max(G.b.y1,r.y1/u)}
 return G}

@@@BOX@@@
// Khung hộp để cắt mặt phẳng theo phương trình: khung của hệ trục, hoặc hộp bao các đỉnh nới 30%
function spBoxOf(S){if(S.box)return S.box;const P=S.order.length?S.order.map(n=>S.verts[n]):(S.cloud||[]);if(!P.length)return[[-1,-1,-1],[1,1,1]];const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of P)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i])}const m=.3*Math.max(1e-6,v3.dist(lo,hi));return[lo.map(x=>x-m),hi.map(x=>x+m)]}
// Hình hộp chữ nhật từ hai góc đối diện, dạng khối (để dùng spSection)
function spBoxSolid(B){const[l,h]=B,v={},nm=[];let k=0;for(const z of[l[2],h[2]])for(const y of[l[1],h[1]])for(const x of[l[0],h[0]]){const n='b'+(++k);v[n]=[x,y,z];nm.push(n)}
 return spFinish(v,nm,[['b1','b2','b4','b3'],['b5','b6','b8','b7'],['b1','b2','b6','b5'],['b3','b4','b8','b7'],['b1','b3','b7','b5'],['b2','b4','b8','b6']],'hộp')}

@@@EQ@@@
// Phương trình mặt phẳng ax+by+cz=d. Hệ số lấy bằng cách thay biến x, y, z bằng (1) rồi đọc phần còn lại như một số (nhân ngầm, phân số, √, π đều dùng được).
function spEq(src){const s=String(src).replace(/\s+/g,'').replace(/−/g,'-').toLowerCase(),parts=s.split('=');if(parts.length!=2||!parts[0]||!parts[1])throw new Error('Phương trình mặt phẳng có dạng 2x+y-z=3');
 const side=t=>{const co=[0,0,0],terms=[];let k=0,cur='',dep=0;for(const ch of t){if(ch=='(')dep++;if(ch==')')dep--;if((ch=='+'||ch=='-')&&dep==0&&cur&&!/[*/^(]$/.test(cur)){terms.push(cur);cur=ch}else cur+=ch}if(cur)terms.push(cur);
  for(const tm of terms){const vs=tm.match(/[xyz]/g)||[];if(vs.length>1)throw new Error('Mỗi số hạng chỉ chứa một biến x, y hoặc z (gặp "'+tm+'")');if(vs.length==1)co['xyz'.indexOf(vs[0])]+=spNum(tm.replace(vs[0],'(1)'));else k+=spNum(tm)}return{co,k}};
 const l=side(parts[0]),r=side(parts[1]);return{a:l.co[0]-r.co[0],b:l.co[1]-r.co[1],c:l.co[2]-r.co[2],d:r.k-l.k}}
// Dạng chữ của phương trình: 2x + y − z = 3
function spEqText(e){const t=[];[[e.a,'x'],[e.b,'y'],[e.c,'z']].forEach(([k,v])=>{if(Math.abs(k)<1e-12)return;const a=Math.abs(k),c=Math.abs(a-1)<1e-12?'':(+a.toFixed(4)).toString();t.push((k<0?(t.length?' − ':'−'):(t.length?' + ':''))+c+v)});return t.join('')+' = '+(+e.d.toFixed(4))}

@@@FRAME@@@
// Hệ trục Oxyz (SGK): Oz thẳng đứng, Oy nằm ngang sang phải, Ox xiên về phía người xem (xuống dưới-trái). Hệ thuận: x × y = z.
// Kiểu xiên: Ox vẽ nghiêng góc alpha so với phương ngang, rút ngắn k lần. Kiểu xoay: chiếu trực giao; az cộng 154° để góc mặc định (−32°) cho Ox xuống dưới-trái như GeoGebra 3D.
function spFrameXyz(view){
 if(view.mode=='orb'){const th=(view.az+154)*D2R,ph=view.el*D2R,r=[Math.cos(th),Math.sin(th),0],v=[Math.cos(ph)*Math.sin(th),-Math.cos(ph)*Math.cos(th),Math.sin(ph)],u=v3.cross(v,r);return{M:[r,u],v,mode:'orb'}}
 const a=view.alpha*D2R,k=view.k;return{M:[[-k*Math.cos(a),1,0],[-k*Math.sin(a),0,1]],v:[1,k*Math.cos(a),k*Math.sin(a)],mode:'obl'}}
@@@AXTZ@@@
 if(G.axes){const A=G.axes,th=themeOf(op),cl=A.spec.gg&&op.theme!='den'?['DC2626','16A34A','2563EB']:[th.ink,th.ink,th.ink],tag=['X','Y','Z'];
  tag.forEach((t,i)=>{sb.colors.push(['gsAx'+t,cl[i]]);sb.styles.push(`gs-ax${'xyz'[i]}/.style={color=gsAx${t}, line width=${F(.38*op.lw*K)}pt}`)});
  ax.push('  % hệ trục Oxyz');
  A.lines.forEach(l=>ax.push(`  ${BS}draw[gs-ax${l.k}, ->] ${P(l.a2)} -- ${P(l.b2)};`));
  A.lines.forEach((l,i)=>{const tk=A.ticks.filter(t=>t.i==i);if(tk.length)ax.push(`  ${BS}draw[gs-ax${l.k}] ${tk.map(t=>`${P(t.a)} -- ${P(t.b)}`).join(' ')};`)});
  const hl=op.halo===0?'':', fill=white, fill opacity=0.85, text opacity=1';
  for(const n of A.nums)ax.push(`  ${BS}node[font=${BS}small, inner sep=1pt, text=gsAx${tag[n.i]}${hl}] at ${P(n.c)} {$${n.t}$};`);
  for(const n of A.names)ax.push(`  ${BS}node[font=${BS}small, inner sep=0pt, text=gsAx${tag[n.i]}] at ${P(n.c)} {$${n.t}$};`)}
@@@AXSV@@@
 let ax='';if(G.axes){const A=G.axes,cl=A.spec.gg&&!o.mono?SP_AXC:[o.col('de'),o.col('de'),o.col('de')],pt=o.pt||96/72,sw=f(o.lw*.84),
   arr=(x1,y1,x2,y2,c)=>{const an=Math.atan2(y2-y1,x2-x1),Lh=5.5*pt,W=2.2*pt;return`<path d="M${f(x2)} ${f(y2)}L${f(x2-Lh*Math.cos(an)+W*Math.sin(an))} ${f(y2-Lh*Math.sin(an)-W*Math.cos(an))}L${f(x2-Lh*Math.cos(an)-W*Math.sin(an))} ${f(y2-Lh*Math.sin(an)+W*Math.cos(an))}Z" fill="${c}"/>`};
  A.lines.forEach((l,i)=>{const x1=X(l.a2[0]),y1=Y(l.a2[1]),x2=X(l.b2[0]),y2=Y(l.b2[1]);
   ax+=`<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}${A.ticks.filter(t=>t.i==i).map(t=>`M${f(X(t.a[0]))} ${f(Y(t.a[1]))}L${f(X(t.b[0]))} ${f(Y(t.b[1]))}`).join('')}" stroke="${cl[i]}" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`+arr(x1,y1,x2,y2,cl[i])});
  for(const n of[...A.nums,...A.names])ax+=`<text class="t tk" x="${f(X(n.c[0]))}" y="${f(Y(n.c[1]))}" text-anchor="middle" dominant-baseline="central" fill="${cl[n.i]}" style="font-size:${o.fs}px;font-style:${n.name?'italic':'normal'};font-family:var(--f-serif)">${n.t.replace('-','−')}</text>`}
@@@BOXCASE@@@
    case'box':{const p=pt[0],Ax=[p[0],0,0],Ay=[0,p[1],0],Az=[0,0,p[2]],Axy=[p[0],p[1],0],Axz=[p[0],0,p[2]],Ayz=[0,p[1],p[2]],segs=[],
      onAxis=(a,b)=>[0,1,2].some(i=>[0,1,2].filter(j=>j!=i).every(j=>Math.abs(a[j])<1e-9&&Math.abs(b[j])<1e-9));
     for(const[a,b]of[[Ax,Axy],[Ax,Axz],[Ay,Axy],[Ay,Ayz],[Az,Axz],[Az,Ayz],[p,Axy],[p,Axz],[p,Ayz]])if(v3.dist(a,b)>1e-7&&!onAxis(a,b)&&!segs.some(s=>spNear(s.a,a)&&spNear(s.b,b)||spNear(s.a,b)&&spNear(s.b,a)))segs.push({a,b,role:'them'});
     if(!segs.length)throw new Error('Điểm nằm trên một trục toạ độ, không có hình hộp để vẽ');it.r={segs,box:1};break}
@@@END@@@
