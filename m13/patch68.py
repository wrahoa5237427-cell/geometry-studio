#!/usr/bin/env python3
# patch68: bản xem trước và khung vẽ 3D: nét "Dựng thêm" nhìn thấy cũng vẽ nét đứt (giống mã TikZ, kiểu gs-them có dash pattern); trước đây chỉ nét khuất mới đứt
P='/home/claude/gs/m13/src/app.js'
t=open(P,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
t=rep1(t,"v&&`<path d=\"${v}\" fill=\"none\" stroke=\"${o.col(role)}\" stroke-width=\"${f(o.lw*(ROLES[role].w)*wm)}\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>`]};",
"v&&`<path d=\"${v}\" fill=\"none\" stroke=\"${o.col(role)}\" stroke-width=\"${f(o.lw*(ROLES[role].w)*wm)}\"${ROLES[role].dash?` stroke-dasharray=\"${o.dash}\"`:''} stroke-linecap=\"round\" stroke-linejoin=\"round\"/>`]};",'paths')
t=rep1(t,"stroke-width=\"${f(o.lw*ROLES[a.role].w)}\"${a.hidden?` stroke-dasharray=\"${o.dash}\"`:''} stroke-linecap=\"round\"/>`;",
"stroke-width=\"${f(o.lw*ROLES[a.role].w)}\"${a.hidden||ROLES[a.role].dash?` stroke-dasharray=\"${o.dash}\"`:''} stroke-linecap=\"round\"/>`;",'arcs')
t=rep1(t,"stroke-width=\"${f(o.lw*ROLES[k.role].w)}\"${rn.hidden?` stroke-dasharray=\"${o.dash}\"`:''} stroke-linecap=\"round\" stroke-linejoin=\"round\"/>`;",
"stroke-width=\"${f(o.lw*ROLES[k.role].w)}\"${rn.hidden||ROLES[k.role].dash?` stroke-dasharray=\"${o.dash}\"`:''} stroke-linecap=\"round\" stroke-linejoin=\"round\"/>`;",'curves')
open(P,'w',encoding='utf-8').write(t)
print('patch68 ok')
