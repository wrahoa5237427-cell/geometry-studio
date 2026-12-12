"""Dựng <tên tệp .md>.html (ảnh nhúng sẵn, mở được ở mọi máy) và .pdf từ tệp .md.
   python3 build_guide.py <tệp .md> <thư mục ảnh 'anh'> <thư mục ra>"""
import sys, os, re, base64, html
import markdown

MD, IMG, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
src = open(MD, encoding='utf-8').read()
BASE = os.path.splitext(os.path.basename(MD))[0]
TITLE = (re.search(r'^#\s+(.+)$', src, re.M) or [None, BASE])[1].strip()
body = markdown.markdown(src, extensions=['tables', 'fenced_code', 'sane_lists'], output_format='html5')


def embed(m):
    path = os.path.join(IMG, os.path.basename(m.group(2)))
    data = base64.b64encode(open(path, 'rb').read()).decode()
    return '<img alt="%s" src="data:image/png;base64,%s">' % (m.group(1), data)


body = re.sub(r'<img alt="([^"]*)" src="([^"]+)" ?/?>', embed, body)
CSS = '''
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
* { box-sizing: border-box; }
body { font: 11pt/1.55 "Roboto", "DejaVu Sans", Arial, sans-serif; color: #1c2430; max-width: 190mm; margin: 0 auto; }
h1 { font-size: 21pt; margin: 0 0 8pt; color: #1b2a5c; }
h2 { font-size: 14.5pt; margin: 22pt 0 7pt; padding-bottom: 3pt; border-bottom: 2px solid #c9d3f0; color: #1b2a5c; break-after: avoid; }
h3 { font-size: 12pt; margin: 14pt 0 5pt; color: #1b2a5c; break-after: avoid; }
p, li { margin: 4pt 0; }
ul, ol { padding-left: 20pt; margin: 4pt 0; }
blockquote { margin: 9pt 0; padding: 7pt 12pt; background: #eef2fd; border-left: 4px solid #3f5bd6; border-radius: 4px; break-inside: avoid; }
blockquote p { margin: 3pt 0; }
code { font: 9.6pt "DejaVu Sans Mono", Consolas, monospace; background: #f1f3f8; padding: 1px 4px; border-radius: 3px; }
pre { background: #101828; color: #e6edf7; padding: 8pt 11pt; border-radius: 6px; overflow-x: auto; break-inside: avoid; }
pre code { background: none; color: inherit; padding: 0; font-size: 9pt; white-space: pre-wrap; word-break: break-word; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0; font-size: 10pt; break-inside: auto; }
th, td { border: 1px solid #cfd6e6; padding: 4pt 7pt; vertical-align: top; text-align: left; }
th { background: #e9edf8; }
tr { break-inside: avoid; }
img { display: block; max-width: 100%; margin: 8pt auto; border: 1px solid #d7dcea; border-radius: 6px; break-inside: avoid; }
hr { border: 0; border-top: 1px solid #d7dcea; margin: 14pt 0; }
a { color: #2848c8; }
'''
page = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>%s</title><style>%s</style></head><body>%s</body></html>' % (html.escape(TITLE), CSS, body)
hp = os.path.join(OUT, BASE + '.html')
open(hp, 'w', encoding='utf-8').write(page)

from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lib import launch_chrome
with sync_playwright() as pw:
    b = launch_chrome(pw)
    pg = b.new_page()
    pg.goto('file://' + os.path.abspath(hp))
    pg.pdf(path=os.path.join(OUT, BASE + '.pdf'), format='A4', print_background=True, prefer_css_page_size=True,
           display_header_footer=True, header_template='<span></span>',
           footer_template='<div style="font-size:8px;color:#667;width:100%;text-align:center;font-family:sans-serif">Geometry Studio · Soi fact + kết nối Claude · trang <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
           margin={'top': '16mm', 'bottom': '18mm', 'left': '15mm', 'right': '15mm'})
    b.close()
print('xong', os.listdir(OUT))
