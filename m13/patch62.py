#!/usr/bin/env python3
# patch62: giao diện Trình chiếu theo luật của bản chính: chữ >= 14px, không viền một phía >= 2px,
# không thanh giả bằng ::after, không ký tự ↑ ↓ ⊕ ✎ ✂ ⊘ ✓ làm biểu tượng (thay bằng SVG cùng bộ nét với app)
import re
P='/home/claude/gs/m13/src/present.js'
t=open(P,encoding='utf-8').read()
L=t.split('\n')
def line_idx(prefix):
    ix=[i for i,l in enumerate(L) if l.startswith(prefix)]
    assert len(ix)==1,(prefix,len(ix)); return ix[0]
def edit(prefix,*pairs):
    i=line_idx(prefix)
    for old,new in pairs:
        assert L[i].count(old)==1,(prefix,old,L[i].count(old))
        L[i]=L[i].replace(old,new)
def drop(prefix):
    i=line_idx(prefix); del L[i]
T1='font-size:var(--t-1)'
edit('.pv-leg{',('font-size:13px;color:var(--mu)}',T1+';color:var(--mu)}'))
i=line_idx('.pv-leg em{'); assert L[i+1].startswith('.pv-leg .k em{') and L[i+2].startswith('.pv-leg .t em{')
L[i:i+3]=['.pv-leg svg{flex:none;width:20px;height:6px;overflow:visible}',
          '.pv-leg svg line{stroke:var(--ink);stroke-width:2.5}',
          '.pv-leg .k svg line{stroke:var(--pen)}',
          '.pv-leg .t svg line{stroke:var(--line-2);stroke-width:2;stroke-dasharray:4 3}']
edit('.pv-cap .no{',('font-size:13px',T1))
edit('.pv-chip{',('height:22px','height:24px'),('font-size:12px',T1))
edit('.pv-bar button{',('font-size:13px',T1))
edit('.pv-time{',('font-size:12px',T1),('min-width:84px','min-width:96px'))
edit('.pv-bar select{',('font-size:13px',T1))
edit('.pv-list h3 span{',('font-size:12px',T1))
edit('.pv-list li{',('font-size:13px',T1),(';border-left:3px solid transparent',''))
edit('.pv-list li .n{',('width:22px','width:28px'),('font-size:12px',T1))
i=line_idx('.pv-list li.cur{'); L[i]='.pv-list li.cur{background:var(--accent-tint);color:var(--text);font-weight:500}'
edit('.pv-list li .x{',('font-size:11px',T1))
edit('.pv-list h3 button{',('height:24px;min-width:24px;padding:0 6px','height:28px;min-width:28px;padding:0 8px'),('font-size:12px',T1))
edit('.pv-list .ed button{',('width:22px','width:28px'),('height:22px','height:28px'),('font-size:12px',T1))
i=line_idx('.pv-list .ed button{'); L.insert(i+1,'.pv-list .ed button svg{width:18px;height:18px}')
edit('.pv-in{',('height:26px','height:30px'),('font-size:13px',T1))
edit('.pv-hint{',('font-size:12px',T1))
edit('.pv-menu button span{',('font-size:12px',T1))
edit('.pv-menu .st{',('font-size:12px',T1))
i=line_idx('.pv-list li.on .sel::after{')
L[i:i+1]=['.pv-list .sel svg{display:none;position:absolute;left:1px;top:1px;width:14px;height:14px;stroke-width:2.4}',
          '.pv-list li.on .sel svg{display:block;color:var(--on-accent)}',
          '.pv-list li .n svg{width:18px;height:18px}']
edit('.pv-list .gb{',(';height:18px;padding',';height:22px;padding'),('font-size:11px',T1),('line-height:18px','line-height:20px'))
edit('.pv-gbar{',('font-size:12px',T1))
edit('#pv .pv-gbar button{',('height:26px','height:30px'),('font-size:12px',T1))
edit('.pv-gbar select{',('height:26px','height:30px'),('font-size:12px',T1))
edit('.pv-list li.sub{',('font-size:12px',T1),(';border-left-color:transparent',''))
edit('.pv-list .ed.mo button{',('padding:0 6px;font-size:11px','padding:0 8px;'+T1))
edit('.pv-gbar .gmo span{',('font-size:11px',T1))
t='\n'.join(L)
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
# marcup
LEG='<svg viewBox="0 0 20 6" aria-hidden="true"><line x1="0" y1="3" x2="20" y2="3"/></svg>'
t=rep1(t,'<span><em></em>Đề bài</span><span class="t"><em></em>Dựng thêm</span><span class="k"><em></em>Kết quả</span>',
 '<span>'+LEG+'Đề bài</span><span class="t">'+LEG+'Dựng thêm</span><span class="k">'+LEG+'Kết quả</span>','leg')
t=rep1(t,'title="Không trình chiếu phép dựng phụ này">⊘</button>','title="Không trình chiếu phép dựng phụ này">\'+PI(\'skip\')+\'</button>','skip')
t=rep1(t,"(k===fr?' disabled':'')+'>↑</button>","(k===fr?' disabled':'')+'>'+PI('up')+'</button>",'up')
t=rep1(t,"(k===lr?' disabled':'')+'>↓</button>","(k===lr?' disabled':'')+'>'+PI('dn')+'</button>",'dn')
t=rep1(t,"(s.multi?'true':'false')+'\">⊕</button>","(s.multi?'true':'false')+'\">'+PI('with')+'</button>",'with')
t=rep1(t,'title="Sửa lời thuyết minh">✎</button>','title="Sửa lời thuyết minh">\'+PI(\'cap\')+\'</button>','cap')
t=rep1(t,'title="Tách hình này thành bước riêng">✂</button>','title="Tách hình này thành bước riêng">\'+PI(\'split\')+\'</button>','split')
t=rep1(t,"<span class=\"n\">'+(s.end?'✓':(k+1))+'</span>","<span class=\"n\">'+(s.end?PI('ok'):(k+1))+'</span>",'ok')
t=rep1(t,"aria-pressed=\"'+(on?'true':'false')+'\"></button>')","aria-pressed=\"'+(on?'true':'false')+'\">'+PI('ok')+'</button>')",'sel')
ICS=("const PV_IC={up:'<path d=\"M12 19V5M6 11l6-6 6 6\"/>',dn:'<path d=\"M12 5v14M6 13l6 6 6-6\"/>',"
 "with:'<path d=\"M4 7h9M4 17h9M13 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5M18 12h3\"/>',"
 "cap:'<path d=\"M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5 4 20z\"/><path d=\"M14.5 6l3 3\"/>',"
 "split:'<circle cx=\"6\" cy=\"7\" r=\"2.5\"/><circle cx=\"6\" cy=\"17\" r=\"2.5\"/><path d=\"M8 8.5L20 17M8 15.5L20 7\"/>',"
 "skip:'<circle cx=\"12\" cy=\"12\" r=\"8\"/><path d=\"M6.5 6.5l11 11\"/>',ok:'<path d=\"M5 12.5l4.5 4.5L19 7.5\"/>'};\n"
 "const PI=n=>'<svg class=\"ic\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\">'+PV_IC[n]+'</svg>';\n")
t=rep1(t,"const nm=o=>o?((o.s&&o.s.lt)?String(o.s.lt):o.n):'?';",ICS+"const nm=o=>o?((o.s&&o.s.lt)?String(o.s.lt):o.n):'?';",'defs')
open(P,'w',encoding='utf-8').write(t)
print('patch62 OK; còn ký tự biểu tượng:',[c for c in '↑↓⊕✎✂⊘✓' if c in t])
