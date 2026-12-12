# patch50: nối module xchg.js (xuất tkz-euclide, nhập .ggb) vào bản dựng. Mỗi thay thế kiểm đúng số lần khớp.
import sys,shutil,os
R='m13/'
def edit(path,pairs):
    s=open(R+path,encoding='utf8').read()
    for old,new,cnt in pairs:
        n=s.count(old)
        if n!=cnt: sys.exit(f'{path}: "{old[:60]}" khớp {n} lần, cần {cnt}')
        s=s.replace(old,new)
    open(R+path,'w',encoding='utf8').write(s)
for f in ['build.py','src/index.html','src/app.js','src/app.css','static/_headers']:
    b=R+f+'.bak-r50'
    if not os.path.exists(b): shutil.copy(R+f,b)
edit('build.py',[("'MAC': put('macro', 'js')}","'MAC': put('macro', 'js'), 'XCH': put('xchg', 'js')}",1)])
edit('src/index.html',[
 ('<script src="assets/{{REL}}" defer></script>','<script src="assets/{{REL}}" defer></script>\n<script src="assets/{{XCH}}" defer></script>',1),
 ('<button data-x="tikz">Xuất TikZ…</button>','<button data-x="tikz">Xuất TikZ…</button><button data-x="tkz">Xuất tkz-euclide…</button>',1),
 ('<button data-x="open">Mở JSON</button>','<button data-x="open">Mở JSON</button><button data-x="ggb">Nhập .ggb…</button>',1)])
edit('static/_headers',[('/assets/macro.*\n  Cache-Control: public, max-age=31536000, immutable\n','/assets/macro.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/xchg.*\n  Cache-Control: public, max-age=31536000, immutable\n',1)])
edit('src/app.js',[("'<b>Lưu JSON / Mở JSON</b> lưu hình ra file để làm tiếp lần sau (mở lại đúng như cũ, vẫn kéo được).']},",
 "'<b>Lưu JSON / Mở JSON</b> lưu hình ra file để làm tiếp lần sau (mở lại đúng như cũ, vẫn kéo được).','<b>Xuất tkz-euclide</b> viết hình thành lệnh của gói tkz-euclide: điểm tự do khai báo bằng toạ độ, các điểm khác dựng từ chúng; mục nào không có lệnh tương ứng được liệt kê ngay trong hộp. <b>Nhập .ggb</b> đọc tệp GeoGebra, dựng lại hình và liệt kê mục phải bỏ qua.']},",1)])
css='''
/* Xuất tkz-euclide và nhập .ggb (#50): dùng lại khung, danh sách kẻ hàng và hàng nút của hộp "Công cụ của tôi" */
#tkx,#ggb{width:min(760px,96vw);height:min(720px,92vh)}
#tkx[open],#ggb[open]{display:flex;flex-direction:column}
#tkxcode{flex:1;min-height:220px;line-height:1.5;font-size:var(--t-1)}
#tkxmsg,#ggbmsg{color:var(--mu);line-height:1.45;overflow-wrap:anywhere}
#tkxmsg:empty,#ggbmsg:empty{display:none}
#ggbmsg.err{color:var(--danger)}
.xh3{margin:var(--s3) 0 var(--s1);font:700 var(--t-2)/1.3 var(--f-ui)}
'''
s=open(R+'src/app.css',encoding='utf8').read()
if '#tkx,#ggb' in s: sys.exit('app.css: đã có khối #50')
open(R+'src/app.css','w',encoding='utf8').write(s.rstrip('\n')+'\n'+css)
print('patch50 OK')
