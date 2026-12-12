#!/usr/bin/env python3
# patch70: Hình không gian có hoàn tác / làm lại (nút trên thanh trên, Ctrl+Z, Ctrl+Y)
#   - mỗi thao tác rời rạc (refresh) là một bước; gõ số, kéo thanh trượt gom thành một bước (400 ms); xoay, thu phóng không tính
#   - bản chụp không kèm góc nhìn; hoàn tác giữ nguyên góc nhìn đang xem
#   - undo() chuyển sang hình không gian khi đang ở trang đó; ở trang Bảng thì không làm gì (trước đây Ctrl+Z ở đó đổi ngầm hình phẳng)
P='/home/claude/gs/m13/src/app.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)

# 1. undo() chuyển hướng theo trang đang mở
t=rep1(t,"function undo(d){const i=hi+d;if(i<0||i>=hist.length)return;hi=i;load(hist[i]);refresh()}",
"function undo(d){if(GS_CUR=='space')return spUndo(d);if(GS_CUR!='plane')return;const i=hi+d;if(i<0||i>=hist.length)return;hi=i;load(hist[i]);refresh()}",'undo')

# 2. lịch sử của hình không gian (đặt sau spLoad)
t=rep1(t,"const $=s=>document.querySelector(s),cv=$('#cv'),esc=",
"// ---- hoàn tác cho hình không gian: bản chụp (không kèm góc nhìn) sau mỗi thao tác; xoay và thu phóng không phải là một bước ----\n"
"const SPH={stack:[],pos:-1,api:null};\n"
"const spSnap=()=>{const o=JSON.parse(spSave());delete o.view;return JSON.stringify(o)};\n"
"function spHistUI(){if(typeof GS_CUR!='undefined'&&GS_CUR!='space')return;const u=document.querySelector('#undo'),r=document.querySelector('#redo');if(u)u.disabled=SPH.pos<=0;if(r)r.disabled=SPH.pos>=SPH.stack.length-1}\n"
"function spHistInit(){if(SPH.pos<0){SPH.stack=[spSnap()];SPH.pos=0}spHistUI()}\n"
"function spHistPush(){if(SPH.pos<0){spHistInit();return}const s=spSnap();if(s===SPH.stack[SPH.pos])return;SPH.stack.length=SPH.pos+1;SPH.stack.push(s);if(SPH.stack.length>200)SPH.stack.shift();SPH.pos=SPH.stack.length-1;spHistUI()}\n"
"function spUndo(d){if(SPH.api)SPH.api.flush();spHistInit();const n=SPH.pos+d;if(n<0||n>=SPH.stack.length)return;SPH.pos=n;const v=Object.assign({},SPD.view);spLoad(SPH.stack[n]);SPD.view=v;SPH.stack[n]=spSnap();if(SPH.api){SPH.api.reset();SPH.api.refresh('all')}spHistUI()}\n"
"const $=s=>document.querySelector(s),cv=$('#cv'),esc=",'hist')

# 3. giao diện: ghi bước sau mỗi refresh, gom các thao tác liên tục
t=rep1(t," let zm=1,drag=null,saveT=0;\n"," let zm=1,drag=null,saveT=0,hpT=0;\n",'vars')
t=rep1(t,"const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('gs_space',spSave())}catch(e){}},300)};",
"const save=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('gs_space',spSave())}catch(e){}},300);clearTimeout(hpT);hpT=setTimeout(spHistPush,400)};",'save')
t=rep1(t,"ws.querySelectorAll('.segctl button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vm==SPD.view.mode)));render();save()}",
"ws.querySelectorAll('.segctl button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vm==SPD.view.mode)));render();save();spHistPush()}",'refresh')
t=rep1(t," registerModule({id:'space',n:'Hình không gian',ws:'space',show(){$('#undo').disabled=$('#redo').disabled=true;refresh('all')}});\n})();",
" SPH.api={refresh,flush:()=>{clearTimeout(hpT);spHistPush()},reset:()=>{pk=[];ph=0;for(const s of playing.values())cancelAnimationFrame(s.raf);playing.clear();q$('#sout').textContent=''}};\n"
" registerModule({id:'space',n:'Hình không gian',ws:'space',show(){spHistInit();refresh('all')}});\n})();",'module')
open(P,'w',encoding='utf-8').write(t)
print('patch70 ok')
