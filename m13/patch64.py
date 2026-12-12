#!/usr/bin/env python3
# patch64: chế độ Sắp xếp gọn hơn khi chữ >= 14px: chú giải nút gập trong <details>, danh sách rộng 340px
P='/home/claude/gs/m13/src/present.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
i=t.index('<div class="pv-hint">'); j=t.index('</div>',i)+6
old_hint=t[i:j]
assert old_hint.count('<span>')==7
new_hint=("<details class=\"pv-hint\"><summary>'+icon('down')+'Chú giải nút</summary><div class=\"lg\">"
 "<span>'+PI('up')+PI('dn')+' đổi thứ tự</span><span>'+PI('with')+' cùng lúc với bước trước</span>"
 "<span>'+PI('skip')+' bỏ qua đường phụ</span><span>'+PI('cap')+' sửa lời thuyết minh</span><span>'+PI('split')+' tách hình khỏi nhóm</span>"
 "<span>Ô vuông: chọn để nhóm (Ctrl+G)</span><span class=\"w\">Lưu cùng tệp JSON khi thoát.</span></div></details>")
t=t[:i]+new_hint+t[j:]
# CSS
t=rep1(t,".pv-hint{padding:6px var(--s3);font-size:var(--t-1);color:var(--mu);border-top:1px solid var(--line);display:none}\n.pv-hint span{display:inline-flex;align-items:center;gap:4px;margin:0 var(--s3) 2px 0}\n.pv-hint svg{width:16px;height:16px}\n.pv-list.edit .pv-hint{display:block}",
 ".pv-hint{padding:0 var(--s3);font-size:var(--t-1);color:var(--mu);border-top:1px solid var(--line);display:none}\n"
 ".pv-hint summary{display:flex;align-items:center;gap:var(--s2);height:36px;cursor:pointer;list-style:none}\n"
 ".pv-hint summary::-webkit-details-marker{display:none}\n"
 ".pv-hint summary svg{width:16px;height:16px;transition:transform var(--dur-base) var(--ease-out)}\n"
 ".pv-hint[open] summary svg{transform:rotate(180deg)}\n"
 ".pv-hint .lg{display:grid;grid-template-columns:1fr 1fr;gap:4px var(--s3);padding:0 0 var(--s3)}\n"
 ".pv-hint .lg span{display:inline-flex;align-items:flex-start;gap:4px}\n"
 ".pv-hint .lg .w{grid-column:1/-1}\n"
 ".pv-hint .lg svg{flex:none;width:16px;height:16px;margin-top:2px}\n"
 ".pv-list.edit .pv-hint{display:block}",'css-hint')
t=rep1(t,"bottom:92px;width:300px;display:flex;flex-direction:column;","bottom:92px;width:340px;display:flex;flex-direction:column;",'width')
open(P,'w',encoding='utf-8').write(t)
print('patch64 OK')
