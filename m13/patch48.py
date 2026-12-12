import sys, os
R = os.path.dirname(os.path.abspath(__file__))

def patch(path, edits):
    s = open(path, encoding='utf8').read()
    for old, new, cnt, tag in edits:
        if s.count(old) != cnt: sys.exit('LỖI %s: %d != %d' % (tag, s.count(old), cnt))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf8').write(s)

patch(f'{R}/build.py', [
  ("'FEAT': put('features', 'js')}", "'FEAT': put('features', 'js'), 'REL': put('rel', 'js')}", 1, 'build'),
])

patch(f'{R}/src/index.html', [
  ('<script src="assets/{{FEAT}}" defer></script>',
   '<script src="assets/{{FEAT}}" defer></script>\n<script src="assets/{{REL}}" defer></script>', 1, 'script'),
  ('<div id="props"></div>',
   '<div id="props"></div>\n      <div class="row"><button type="button" id="relbtn">Tìm quan hệ…</button></div>', 1, 'nút'),
  ('<dialog id="md">',
   '''<dialog id="rel" aria-labelledby="reltitle">
  <div class="relh"><h2 id="reltitle">Tìm quan hệ hình học</h2><button type="button" id="relx" class="ghost">Đóng</button></div>
  <div class="relb">
    <p class="relnote">Quét các quan hệ thẳng hàng, đồng quy, đồng viên, song song, vuông góc và bằng nhau. Mỗi quan hệ đang đúng được thử lại qua 30 lần kéo ngẫu nhiên các điểm tự do. Việc quét không làm đổi hình của bạn.</p>
    <fieldset class="relscope"><legend>Phạm vi quét</legend>
      <label><input type="radio" name="relscope" value="all"><span>Toàn hình</span></label>
      <label><input type="radio" name="relscope" value="sel"><span id="relsel">Chỉ các đối tượng đang chọn</span></label>
    </fieldset>
    <div id="relsum" role="status" aria-live="polite"></div>
    <div id="rellist"></div>
  </div>
  <div class="relf"><span id="relmsg" role="status" aria-live="polite"></span><button type="button" id="relgo" class="primary" disabled>Ghi các mục đã chọn</button></div>
</dialog>
<dialog id="md">''', 1, 'dialog'),
])

patch(f'{R}/static/_headers', [
  ('/assets/features.*\n  Cache-Control: public, max-age=31536000, immutable\n',
   '/assets/features.*\n  Cache-Control: public, max-age=31536000, immutable\n/assets/rel.*\n  Cache-Control: public, max-age=31536000, immutable\n', 1, 'headers'),
])

patch(f'{R}/src/app.css', [
  ('#dlg textarea{height:260px;font-size:var(--t-1)}\n',
   '''#dlg textarea{height:260px;font-size:var(--t-1)}

/* Tìm quan hệ hình học (#48): hộp thoại chỉ có chữ, danh sách kẻ hàng 1px, một hành động chính ở chân hộp */
#rel{width:min(760px,96vw);height:min(720px,92vh)}
#rel[open]{display:flex;flex-direction:column}
.relh,.relf{display:flex;align-items:center;gap:var(--s3);padding:var(--s3) var(--s5);background:var(--panel);flex:none}
.relh{border-bottom:1px solid var(--line)}
.relf{border-top:1px solid var(--line)}
.relh h2{flex:1;font-size:var(--t-4);letter-spacing:-.015em}
#relmsg{flex:1;min-width:0;color:var(--mu);font-size:var(--t-1);line-height:1.45}
.relb{flex:1;min-height:0;overflow:auto;padding:var(--s4) var(--s5) var(--s5);display:flex;flex-direction:column;gap:var(--s4)}
.relnote{margin:0;max-width:62ch;color:var(--mu);line-height:1.5}
.relscope{display:flex;flex-wrap:wrap;gap:var(--s1) var(--s5);margin:0;padding:0;border:0;min-width:0}
.relscope legend{padding:0;margin-bottom:var(--s1);font-weight:700}
.relscope label{display:flex;align-items:center;gap:var(--s2);min-height:var(--ctl-h);cursor:pointer}
#relsum{color:var(--mu);line-height:1.5;max-width:70ch}
.relsec{margin:0}
.relsec>h3{margin:0 0 var(--s2);font:700 var(--t-2)/1.3 var(--f-ui)}
.relsec>summary{padding:var(--s2) 0;cursor:pointer;font:700 var(--t-2)/1.3 var(--f-ui)}
.relsec[open]>summary{margin-bottom:var(--s1)}
.rellist{list-style:none;margin:0;padding:0}
.relrow{padding:var(--s2) 0;border-top:1px solid var(--line)}
.relrow:last-child{border-bottom:1px solid var(--line)}
.relpick{display:grid;grid-template-columns:24px 168px minmax(0,1fr);gap:var(--s3);align-items:baseline;min-height:var(--ctl-h);padding:var(--s1) var(--s2);border-radius:var(--r)}
label.relpick{cursor:pointer}
label.relpick:hover{background:var(--panel)}
label.relpick:has(input:focus-visible){outline:2px solid var(--focus);outline-offset:-2px}
.relpick input{align-self:center;margin:0}
.relk{font-weight:700}
.relt{overflow-wrap:anywhere}
.relnt{display:block;margin:0 0 0 calc(24px + var(--s3) + var(--s2));color:var(--mu);font-size:var(--t-1);line-height:1.45}
.relempty{margin:0;color:var(--mu)}
@media (max-width:640px){
 .relh,.relf{padding-inline:var(--s4)}
 .relb{padding:var(--s3) var(--s4) var(--s4)}
 .relpick{grid-template-columns:24px minmax(0,1fr)}
 .relk,.relt{grid-column:2}
}
''', 1, 'css'),
])
print('OK')
