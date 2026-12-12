#!/usr/bin/env python3
# patch66: Hình không gian: lệnh mới của bản thử vào bộ dựng của bản chính
#   - Frustum(A,B,r1,r2): hình nón cụt (vẽ, thể tích, diện tích toàn phần, khai triển, nút công cụ có hai ô bán kính)
#   - OnPlane(A,B,C,u,v): điểm A + u·AB + v·AC (u, v có thể là thanh trượt)
#   - PlaneInter: tên khác của IntersectPP (bảng SP_ALIAS)
#   - sửa: dòng mô tả khối tròn của SphereP hiện "undefined"
P='/home/claude/gs/m13/src/app.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)

# 1. bảng lệnh + bí danh
t=rep1(t,
"const spCmdName=k=>SP_CMDS[k].nm||k[0].toUpperCase()+k.slice(1);",
"SP_CMDS.frustum={pts:[2,2],nums:2,kind:'round',nm:'Frustum',h:'Hình nón cụt: tâm đáy dưới A, tâm đáy trên B, hai bán kính r1 (dưới), r2 (trên)'};\n"
"SP_CMDS.onplane={pts:[3,3],nums:2,kind:'pt',nm:'OnPlane',h:'Điểm trên mặt phẳng (ABC): A + u·AB + v·AC'};\n"
"const SP_ALIAS={planeinter:'intersectpp'}; // tên gọi khác → tên lệnh chính (không hiện trong danh sách gợi ý)\n"
"const spCmdName=k=>SP_CMDS[k].nm||k[0].toUpperCase()+k.slice(1);",'cmds')
t=rep1(t,
"const cmd=m[1].toLowerCase(),d=SP_CMDS[cmd];if(!d)throw new Error('Chưa có lệnh '+m[1]",
"const cmd0=m[1].toLowerCase(),cmd=SP_ALIAS[cmd0]||cmd0,d=SP_CMDS[cmd];if(!d)throw new Error('Chưa có lệnh '+m[1]",'parse')

# 2. tính toán
t=rep1(t,
"case'area':{const pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm đầu thẳng hàng');",
"case'frustum':{const r1=c.num[0],r2=c.num[1];if(!(r1>0&&r2>0))throw new Error('Hai bán kính phải dương');const A=pt[0],B=pt[1];if(v3.len(v3.sub(B,A))<1e-9)throw new Error('Hai điểm trùng nhau');if(Math.abs(r1-r2)<1e-9)throw new Error('Hai bán kính bằng nhau: đó là hình trụ, hãy dùng Cylinder');\n"
" const h=v3.dist(A,B),l=Math.hypot(h,r1-r2),val=Math.PI*h*(r1*r1+r1*r2+r2*r2)/3;lastV=val;lastA=Math.PI*(r1*r1+r2*r2)+Math.PI*(r1+r2)*l;lastNet={round:{kind:'frustum',r:r1,r2,h,A}};it.r={kind:'frustum',A,B,r:r1,r2,val};break}\n"
"case'onplane':{if(!spPlane(pt[0],pt[1],pt[2]))throw new Error('Ba điểm A, B, C thẳng hàng, không xác định mặt phẳng');it.r={p:v3.add(pt[0],v3.add(v3.mul(v3.sub(pt[1],pt[0]),c.num[0]),v3.mul(v3.sub(pt[2],pt[0]),c.num[1])))};break}\n"
"case'area':{const pl=spPlane(pt[0],pt[1],pt[2]);if(!pl)throw new Error('3 điểm đầu thẳng hàng');",'compute')

# 3. vẽ: arcs nhận bán kính riêng; nhánh nón cụt
t=rep1(t,
"const arcs=(C,e1,e2,cuts,vis)=>{const c=pr(C),u=pr(e1).map(x=>x*rad),v=pr(e2).map(x=>x*rad),",
"const arcs=(C,e1,e2,cuts,vis,rr)=>{const c=pr(C),u=pr(e1).map(x=>x*(rr||rad)),v=pr(e2).map(x=>x*(rr||rad)),",'arcs')
t=rep1(t,
"\nelse{const k=-(rad/h)*aw,ph=Math.atan2(b,a),",
"\nelse if(r.kind=='frustum'){// hai đường tròn đáy bán kính r1 (tại A), r2 (tại B); đường sinh biên tại góc có pháp tuyến vuông hướng nhìn: h·rd(θ) + (r1−r2)·aw = 0\n"
" const r1=rad,r2=r.r2,k=-((r1-r2)/h)*aw,ph=Math.atan2(b,a),cuts=R>1e-6&&Math.abs(k)<R?[ph+Math.acos(k/R),ph-Math.acos(k/R)]:[];\n"
" arcs(A,e1,e2,cuts,th=>aw<-1e-9||rd(th)>k,r1);arcs(r.B,e1,e2,cuts,th=>aw>1e-9||rd(th)>k,r2);\n"
" for(const th of cuts){const u=v3.add(v3.mul(e1,Math.cos(th)),v3.mul(e2,Math.sin(th)));seg(v3.add(A,v3.mul(u,r1)),v3.add(r.B,v3.mul(u,r2)))}}\n"
"else{const k=-(rad/h)*aw,ph=Math.atan2(b,a),",'draw')

# 4. khai triển nón cụt: hình quạt vành khuyên + hai đường tròn đáy tiếp xúc hai cung
t=rep1(t,
"const l=Math.hypot(h,r),th=T*r/l,arc=[];for(let i=0;i<=72;i++){const a=Math.PI/2-th/2+th*i/72;arc.push([l*Math.cos(a),l*Math.sin(a)])}\n",
"if(kind=='frustum'){const rb=Math.max(r,R.r2),rs=Math.min(r,R.r2),sl=Math.hypot(h,rb-rs),L2=sl*rb/(rb-rs),L1=L2-sl,th=T*rb/L2,ar=q=>{const o=[];for(let i=0;i<=72;i++){const a=Math.PI/2-th/2+th*i/72;o.push([q*Math.cos(a),q*Math.sin(a)])}return o},\n"
"  cc=(cx,cy,q)=>{const o=[];for(let i=0;i<=72;i++){const a=T*i/72;o.push([cx+q*Math.cos(a),cy+q*Math.sin(a)])}return o},ao=ar(L2),ai=ar(L1);\n"
" return{curves:[ao,ai,cc(0,L2+rb,rb),cc(0,L1-rs,rs)],segs:[{a:ai[0],b:ao[0]},{a:ai[72],b:ao[72]}],fillpoly:[...ao,...ai.slice().reverse()],val:Math.PI*(r*r+R.r2*R.r2)+Math.PI*(r+R.r2)*sl,lbl:'diện tích toàn phần',msg:'hình khai triển hình nón cụt'}}\n"
"const l=Math.hypot(h,r),th=T*r/l,arc=[];for(let i=0;i<=72;i++){const a=Math.PI/2-th/2+th*i/72;arc.push([l*Math.cos(a),l*Math.sin(a)])}\n",'net')

# 5. mô tả dòng danh sách
t=rep1(t,"case'round':return({cylinder:'hình trụ',cone:'hình nón',sphere:'mặt cầu'}[c.cmd])+', V = '+fmt(r.val);",
"case'round':return({cylinder:'hình trụ',cone:'hình nón',frustum:'hình nón cụt',sphere:'mặt cầu',spherep:'mặt cầu'}[c.cmd])+', V = '+fmt(r.val);",'desc')

# 6. công cụ: nhóm Khối tròn + ô nhập bán kính thứ hai
t=rep1(t,"['Cone','Hình nón: bấm tâm đáy rồi đỉnh; nhập bán kính',2,2,null,'Bán kính'],",
"['Cone','Hình nón: bấm tâm đáy rồi đỉnh; nhập bán kính',2,2,null,'Bán kính'],['Frustum','Hình nón cụt: bấm tâm đáy dưới rồi tâm đáy trên; nhập hai bán kính',2,2,null,'Bán kính dưới',1,'Bán kính trên'],",'tool')
t=rep1(t,
"<label id=\"stnw\" hidden>Bán kính <input id=\"stnum\" type=\"number\" step=\"0.5\" min=\"0.1\" value=\"2\"></label>",
"<label id=\"stnw\" hidden>Bán kính <input id=\"stnum\" type=\"number\" step=\"0.5\" min=\"0.1\" value=\"2\"></label><label id=\"stnw2\" hidden>Bán kính trên <input id=\"stnum2\" type=\"number\" step=\"0.5\" min=\"0.1\" value=\"1\"></label>",'html')
t=rep1(t,
"q$('#stnw').hidden=!(t&&t[3]!=null);if(t&&t[3]!=null){q$('#stnum').value=t[3];q$('#stnw').firstChild.textContent=(t[5]||'Giá trị')+' '}",
"q$('#stnw').hidden=!(t&&t[3]!=null);if(t&&t[3]!=null){q$('#stnum').value=t[3];q$('#stnw').firstChild.textContent=(t[5]||'Giá trị')+' '}q$('#stnw2').hidden=!(t&&t[6]!=null);if(t&&t[6]!=null){q$('#stnum2').value=t[6];q$('#stnw2').firstChild.textContent=(t[7]||'Giá trị')+' '}",'setTool')
t=rep1(t,
"(tl[3]!=null?','+(+q$('#stnum').value||tl[3]):'')",
"(tl[3]!=null?','+(+q$('#stnum').value||tl[3]):'')+(tl[6]!=null?','+(+q$('#stnum2').value||tl[6]):'')",'runTool')
open(P,'w',encoding='utf-8').write(t)
print('patch66 ok')
