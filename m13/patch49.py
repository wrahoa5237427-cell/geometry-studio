import sys, os
R = os.path.dirname(os.path.abspath(__file__))

def patch(path, edits):
    s = open(path, encoding='utf8').read()
    for old, new, cnt, tag in edits:
        if s.count(old) != cnt: sys.exit('LỖI %s: %d != %d' % (tag, s.count(old), cnt))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf8').write(s)

patch(f'{R}/build.py', [
  ("'REL': put('rel', 'js')}", "'REL': put('rel', 'js'), 'MAC': put('macro', 'js')}", 1, 'build'),
])
patch(f'{R}/src/index.html', [
  ('<script src="assets/{{FEAT}}" defer></script>',
   '<script src="assets/{{MAC}}" defer></script>\n<script src="assets/{{FEAT}}" defer></script>', 1, 'script'),
])
patch(f'{R}/static/_headers', [
  ('/assets/rel.*\n  Cache-Control: public, max-age=31536000, immutable\n',
   '/assets/rel.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/macro.*\n  Cache-Control: public, max-age=31536000, immutable\n', 1, 'headers'),
])
# một công cụ dựng có thể trả về false để huỷ: fin() không ghi bước Hoàn tác trống
patch(f'{R}/src/app.js', [
  (" else if(EXTRA[tool])EXTRA[tool].build(args);",
   " else if(EXTRA[tool]){if(EXTRA[tool].build(args)===false){render();return}}", 1, 'fin'),
])
patch(f'{R}/src/features.js', [
  ("window.GSLib={pinned:()=>pinned.slice(),open:openLib};",
   "window.GSLib={pinned:()=>pinned.slice(),open:openLib,render:renderLib,pin,unpin};", 1, 'gslib'),
])
patch(f'{R}/src/app.css', [
  (" .relk,.relt{grid-column:2}\n}\n",
   """ .relk,.relt{grid-column:2}
}

/* Công cụ của tôi (#49): hộp thoại chỉ có chữ, danh sách kẻ hàng 1px, mỗi màn một hành động chính ở chân hộp */
#mac{width:min(720px,96vw);height:min(720px,92vh)}
#mac[open]{display:flex;flex-direction:column}
.mach,.macf{display:flex;gap:var(--s3);padding:var(--s3) var(--s5);background:var(--panel);flex:none}
.mach{align-items:center;border-bottom:1px solid var(--line)}
.mach h2{flex:1;font-size:var(--t-4);letter-spacing:-.015em}
.macf{flex-direction:column;border-top:1px solid var(--line)}
#macmsg{color:var(--mu);line-height:1.45;overflow-wrap:anywhere}
#macmsg:empty{display:none}
#macmsg.err{color:var(--danger)}
.macact{display:flex;flex-wrap:wrap;gap:var(--s2);justify-content:flex-end;align-items:center}
.macact .lead{margin-right:auto}
.macb{flex:1;min-height:0;overflow:auto;padding:var(--s4) var(--s5) var(--s5);display:flex;flex-direction:column;gap:var(--s4)}
.macnote{margin:0;max-width:62ch;color:var(--mu);line-height:1.5}
.maclist{list-style:none;margin:0;padding:0}
.macrow{display:flex;align-items:center;gap:var(--s3);padding:var(--s2) 0;border-top:1px solid var(--line)}
.macrow:last-child{border-bottom:1px solid var(--line)}
.macin{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.macs{color:var(--mu);line-height:1.4;overflow-wrap:anywhere}
.macbt{display:flex;gap:var(--s1);flex:none}
.macempty{margin:0;color:var(--mu)}
.macfld{display:flex;flex-direction:column;gap:var(--s1)}
.macfld>span{font-weight:700}
.macfld small{color:var(--mu);line-height:1.4}
.macfld input,.macfld textarea{width:100%}
.macfld textarea{min-height:180px;line-height:1.5}
#mjson{flex:1;min-height:280px;line-height:1.5}
.macref summary{cursor:pointer;padding:var(--s2) 0;font-weight:700}
.macref dl{margin:0;display:grid;grid-template-columns:max-content minmax(0,1fr);gap:0 var(--s4)}
.macref dt,.macref dd{margin:0;padding:var(--s1) 0;border-top:1px solid var(--line)}
.macref dd{color:var(--mu);line-height:1.4;overflow-wrap:anywhere}
@media (max-width:640px){
 .mach,.macf{padding-inline:var(--s4)}
 .macb{padding:var(--s3) var(--s4) var(--s4)}
 .macref dl{grid-template-columns:minmax(0,1fr)}
 .macref dt{border-bottom:0;padding-bottom:0}
 .macref dd{border-top:0;padding-top:0}
}
""", 1, 'css'),
])
print('OK')
