#!/usr/bin/env python3
# patch83: kéo thả mượt hơn (lấy ý từ p9_perf của v9.6 nhưng giữ MỘT lớp #cv, không đổi cấu trúc DOM của trang vẽ)
#  - render(): chuỗi SVG vẫn dựng lại mỗi khung hình (draw() chỉ ~0,4 ms), nhưng chỉ những phần tử cấp cao nhất có nội dung đổi mới bị thay
#    trong DOM (setSvg): lưới, trục, chữ số trên trục và mọi đối tượng không động đến giữ nguyên nút => trình duyệt khỏi tính lại kiểu và bố cục.
#    Ai đó ghi thẳng vào #cv (trình chiếu, cắt ảnh...) thì danh sách nút không còn khớp DOM, setSvg tự quay về thay toàn bộ như cũ.
#  - danh sách "Mọi đối tượng trên trang": khi kéo điểm / chữ / nhãn / nền, cấu trúc và việc chọn không đổi nên algFast chỉ cập nhật chữ ở dòng có
#    nội dung đổi (thay vì dựng lại cả cột kèm KaTeX từng dòng). Cấu trúc lệch (thêm / bớt dòng) thì dựng lại hẳn bằng algDraw.
#  - sched(1) = yêu cầu vẽ lại do kéo; mọi sched() khác (không đối số) buộc dựng lại danh sách như trước.
import sys, shutil
R = '/home/claude/gs/m13/'
APP = R + 'src/app.js'
FEA = R + 'src/features.js'
t = open(APP, encoding='utf-8').read()
f = open(FEA, encoding='utf-8').read()
if 'function setSvg(' in t:
    print('patch83 đã áp rồi'); sys.exit(0)
for p, b in ((APP, 'app.js.bak-r83'), (FEA, 'features.js.bak-r83')):
    shutil.copyfile(p, R + 'src/' + b)

def rep1(s, old, new, tag):
    c = s.count(old); assert c == 1, (tag, c); return s.replace(old, new)

# ---------- app.js ----------
t = rep1(t, "function sched(){if(!rq)rq=requestAnimationFrame(()=>{rq=0;render()})}",
"""// SVGP = các phần tử cấp cao nhất của lần vẽ trước (chuỗi + nút DOM); DRGF/RFAST = khung hình này chỉ do kéo gây ra (xem algFast)
let SVGP={els:[],nodes:[]},DRGF=0,RFAST=0,ALGT=0,ALGTO=0;
// sched(1): yêu cầu vẽ lại do kéo (điểm, chữ, nhãn, nền): cấu trúc danh sách không đổi. sched() thường: dựng lại danh sách đầy đủ.
function sched(d){if(d===1){if(!rq)DRGF=1}else DRGF=0;if(!rq)rq=requestAnimationFrame(()=>{rq=0;RFAST=DRGF;DRGF=0;try{render()}finally{RFAST=0}})}""", 'sched')

NEW_RENDER = r"""// ===== Vẽ lại theo khác biệt (hiệu năng khi kéo) =====
// tách chuỗi SVG thành các phần tử cấp cao nhất
function svgTop(s){const out=[],re=/<(\/?)([A-Za-z][\w:-]*)([^>]*?)(\/?)>/g;let m,dp=0,st=0;
 while((m=re.exec(s))){if(m[1]!=='/'){if(dp===0)st=m.index;if(m[4]==='/'){if(dp===0)out.push(s.slice(st,re.lastIndex))}else dp++}else{dp--;if(dp===0)out.push(s.slice(st,re.lastIndex))}}return out}
// cập nhật #cv theo khác biệt: phần tử có chuỗi y hệt lần trước thì giữ nguyên nút DOM; nút nào không còn thì bỏ, nút mới chèn đúng chỗ.
// Bất cứ điều gì làm danh sách nút lệch DOM (trình chiếu, cắt ảnh, ghi thẳng innerHTML) hoặc đổi quá nửa số phần tử (kéo nền, thu phóng) => thay toàn bộ.
function setSvg(html){const els=svgTop(html),P0=SVGP,
  full=()=>{cv.innerHTML=html;SVGP=els.length===cv.childElementCount?{els,nodes:[...cv.children]}:{els:[],nodes:[]}};
 let ok=P0.nodes.length>0&&P0.nodes.length===cv.childElementCount;
 if(ok){let c=cv.firstElementChild;for(let i=0;i<P0.nodes.length;i++){if(c!==P0.nodes[i]){ok=false;break}c=c.nextElementSibling}}
 if(!ok)return full();
 let tot=0;for(const s of els)tot+=s.length;if(tot!==html.length)return full();
 const idx=new Map();P0.els.forEach((s,i)=>{let a=idx.get(s);if(!a)idx.set(s,a=[]);a.push(i)});
 const ptr=new Map(),match=new Array(els.length).fill(-1),used=new Uint8Array(P0.els.length);let last=-1,nm=0;
 for(let j=0;j<els.length;j++){const a=idx.get(els[j]);if(!a)continue;let p=ptr.get(els[j])||0;while(p<a.length&&a[p]<=last)p++;if(p<a.length){match[j]=a[p];used[a[p]]=1;last=a[p];ptr.set(els[j],p+1);nm++}else ptr.set(els[j],p)}
 if(nm<els.length*.4)return full();
 for(let i=0;i<P0.els.length;i++)if(!used[i])P0.nodes[i].remove();
 const nodes=new Array(els.length);let next=null;
 for(let j=els.length-1;j>=0;j--){if(match[j]>=0){nodes[j]=P0.nodes[match[j]];next=nodes[j]}
  else{let k=j;while(k>0&&match[k-1]<0)k--;const tp=document.createElementNS('http://www.w3.org/2000/svg','svg');tp.innerHTML=els.slice(k,j+1).join('');const kids=[...tp.children];
   if(kids.length!==j-k+1)return full();kids.forEach((c,q)=>{cv.insertBefore(c,next);nodes[k+q]=c});next=nodes[k];j=k}}
 SVGP={els,nodes}}
// Danh sách khi đang kéo: cấu trúc và việc chọn không đổi nên chỉ cập nhật chữ ở dòng có nội dung đổi, không dựng lại cả cột (KaTeX từng dòng rất tốn).
// Phải khớp với algDraw: dòng KaTeX (hàm, đường cong, bất phương trình, phương trình ẩn, thanh trượt, hộp kiểm) không phụ thuộc vị trí điểm nên bỏ qua;
// thiếu / thừa dòng so với đối tượng đang hiện thì dựng lại hẳn bằng algDraw.
function algFast(){if(slDrag)return;const L=document.getElementById('list');if(!L)return alg();
 const ae=document.activeElement;if(ED.id!=null&&ae&&ae.id=='aed')return;
 /* chữ trong danh sách chỉ cần cập nhật ~15 lần/giây khi kéo (mỗi lần tốn cỡ 2 ms); lần bị bỏ qua cuối cùng được bù sau 70 ms để dừng tay là đúng giá trị, thả chuột là dựng lại đầy đủ */
 const now=performance.now();if(now-ALGT<66){if(!ALGTO)ALGTO=setTimeout(()=>{ALGTO=0;ALGT=0;algFast()},70);return}ALGT=now;
 const rows=new Map();for(const r of L.children){const i=r.dataset&&r.dataset.i;if(i!==undefined)rows.set(+i,r)}
 let want=0;for(const o of objs){if(algCol.has(catOf(o)))continue;want++;if(!rows.has(o.id))return algDraw()}
 if(want!==rows.size)return algDraw();
 for(const o of objs){if(algCol.has(catOf(o))||o.id===ED.id)continue;
  const r=rows.get(o.id),d=r.querySelector('.ad');if(!d||d.children.length<2)continue;
  const u=!o.v;if(r.classList.contains('u')!==u)r.classList.toggle('u',u);
  const a=defn(o);if(d._a===undefined)d._a=d.children[0].innerHTML;if(a!==d._a){d.children[0].innerHTML=a;d._a=a}
  const k=o.t,av=d.children[1];
  if(k==='Expr'){const dv=av.lastElementChild;if(dv&&dv.tagName==='DIV'){const x=exprRes(o.v);if(dv.textContent!==x)dv.textContent=x}}
  else if(k==='Slider'||k==='Fn'||k==='Curve'||k==='IneqG'||k==='Impl'||k==='Check'||k==='P'||k==='Txt'||k==='Brace'||k==='Call'||k==='RegOp'){}
  else if(k==='FCalc'){const x=esc(o.v&&o.v.txt||'');if(av.innerHTML!==x)av.innerHTML=x}
  else{const s=valText(o);if(av._s!==s){av._s=s;av.innerHTML=vHTML(o)}}}}
function render(){const fast=RFAST;RFAST=0;setSvg(draw());fast?algFast():alg()}"""
t = rep1(t, "function render(){cv.innerHTML=draw();alg()}", NEW_RENDER, 'render')

# ---------- features.js: các thao tác kéo chỉ đổi giá trị, không đổi cấu trúc danh sách ----------
f = rep1(f, "case'pan':G.view.ox=down.v.ox+dx;G.view.oy=down.v.oy+dy;sched();break;",
            "case'pan':G.view.ox=down.v.ox+dx;G.view.oy=down.v.oy+dy;sched(1);break;", 'pan')
f = rep1(f, "case'rband':rb.mx=e.clientX;rb.my=e.clientY;sched();break;",
            "case'rband':rb.mx=e.clientX;rb.my=e.clientY;sched(1);break;", 'rband')
f = rep1(f, "else o.a[1]=par(L0,w)}recompute();sched();upl();break}",
            "else o.a[1]=par(L0,w)}recompute();sched(1);upl();break}", 'drag')
f = rep1(f, "o.a[0]=nx;o.a[1]=ny}sched();break}",
            "o.a[0]=nx;o.a[1]=ny}sched(1);break}", 'txt')
f = rep1(f, "delete o.s.lo;o.s.lm=m;sched();break}",
            "delete o.s.lo;o.s.lm=m;sched(1);break}", 'lbl')

t = rep1(t, "function algDraw(){let h='';const seen=new Set();",
            "function algDraw(){let h='';const seen=new Set();if(ALGTO){clearTimeout(ALGTO);ALGTO=0}", 'algDraw')

# rê chuột / bóng dựng hình chỉ đổi khung vẽ, không đổi danh sách: khỏi dựng lại cả cột (KaTeX) mỗi lần chuột nhích
t = rep1(t, "if(sg!==ls||(pend.length&&act)){ls=sg;sched()}}",
            "if(sg!==ls||(pend.length&&act)){ls=sg;sched(1)}}", 'hover')

# lệnh quy hoạch tuyến tính hiện trong gợi ý khi gõ (và ô xem trước không đoán nhầm thành hàm số)
t = rep1(t, "Extremum:'( <f>, <a>, <b> )  cực trị'};",
            "Extremum:'( <f>, <a>, <b> )  cực trị',Vertices:'( )  các đỉnh của miền nghiệm hệ bất phương trình bậc nhất, đặt tên O, A, B, C…',Maximize:'( <hàm mục tiêu>, <nhãn> )  giá trị lớn nhất của hàm mục tiêu trên miền nghiệm, vẽ đường mức qua đỉnh tối ưu',Minimize:'( <hàm mục tiêu>, <nhãn> )  giá trị nhỏ nhất của hàm mục tiêu trên miền nghiệm, vẽ đường mức qua đỉnh tối ưu'};", 'CMDS lp')

open(APP, 'w', encoding='utf-8').write(t)
open(FEA, 'w', encoding='utf-8').write(f)
print('patch83 ok')
