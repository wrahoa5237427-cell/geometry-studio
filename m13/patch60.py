# #60: bỏ chức năng "Tìm quan hệ" (rel.js, nút, hộp thoại, CSS, mục build, _headers)
import re,sys
def rw(p,f):
    s=open(p,encoding='utf-8').read(); t=f(s)
    assert t!=s,p
    open(p,'w',encoding='utf-8').write(t)
def one(s,old,new=''):
    assert s.count(old)==1,(old[:60],s.count(old)); return s.replace(old,new)
# build.py
rw('m13/build.py',lambda s:one(s,", 'REL': put('rel', 'js')",''))
# index.html: nút, hộp thoại, thẻ script
def html(s):
    s=one(s,'      <div class="row"><button type="button" id="relbtn">Tìm quan hệ…</button></div>\n')
    i=s.index('<dialog id="rel"'); j=s.index('</dialog>',i)+len('</dialog>\n')
    s=s[:i]+s[j:]
    s=one(s,'<script src="assets/{{REL}}" defer></script>\n')
    return s
rw('m13/src/index.html',html)
# app.css: khối #rel / .rel* và truy vấn @media của nó
def css(s):
    i=s.index('/* Tìm quan hệ hình học (#48)'); j=s.index('/* Công cụ của tôi (#49)')
    return s[:i]+s[j:]
rw('m13/src/app.css',css)
# _headers
rw('m13/static/_headers',lambda s:re.sub(r'^/assets/rel\.\*\n(?:[ \t]+.*\n)*','',s,count=1,flags=re.M))
print('ok')
