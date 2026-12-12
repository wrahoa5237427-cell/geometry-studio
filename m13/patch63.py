#!/usr/bin/env python3
# patch63: dòng gợi ý của chế độ Sắp xếp dùng cùng biểu tượng SVG với các nút (không dùng ký tự ↑ ↓ ⊕ ✎ ✂ ⊘)
P='/home/claude/gs/m13/src/present.js'
t=open(P,encoding='utf-8').read()
old='<div class="pv-hint">↑ ↓ đổi thứ tự · ⊕ cùng lúc với bước trước · ⊘ bỏ qua đường phụ · ✎ sửa lời thuyết minh · ✂ tách hình khỏi nhóm · ô vuông: chọn để nhóm (Ctrl+G). Lưu cùng tệp JSON khi thoát.</div>'
new=("<div class=\"pv-hint\"><span>'+PI('up')+PI('dn')+' đổi thứ tự</span><span>'+PI('with')+' cùng lúc với bước trước</span>"
     "<span>'+PI('skip')+' bỏ qua đường phụ</span><span>'+PI('cap')+' sửa lời thuyết minh</span><span>'+PI('split')+' tách hình khỏi nhóm</span>"
     "<span>Ô vuông: chọn để nhóm (Ctrl+G)</span><span>Lưu cùng tệp JSON khi thoát.</span></div>")
assert t.count(old)==1
t=t.replace(old,new)
rule='.pv-hint{'
i=t.index('\n'+rule)+1; j=t.index('\n',i)
add='\n.pv-hint span{display:inline-flex;align-items:center;gap:4px;margin:0 var(--s3) 2px 0}\n.pv-hint svg{width:16px;height:16px}'
t=t[:j]+add+t[j:]
open(P,'w',encoding='utf-8').write(t)
print('patch63 OK; glyph còn lại:',[c for c in '↑↓⊕✎✂⊘✓' if c in t])
