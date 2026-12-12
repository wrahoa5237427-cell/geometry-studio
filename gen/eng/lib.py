import json, os, sys, time
from playwright.sync_api import sync_playwright

# Đường dẫn tương đối theo vị trí tệp: tests/engine/ nằm trong gói (cạnh geometry-studio-v9.4). Đổi bằng biến môi trường:
#   GS_APP = thư mục web cần thử (có index.html); GS_OLD = thư mục web v9.3 nguyên bản (để so sánh); GS_CHROME = đường dẫn Chrome/Chromium.
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.environ.get('GS_ROOT') or os.path.join(HERE, '..', '..'))
def _first(paths):
    for p in paths:
        if p and os.path.isfile(os.path.join(p, 'index.html')): return os.path.abspath(p)
    return None
APP_DIR = _first([os.environ.get('GS_APP'), os.path.join(ROOT, 'geometry-studio-v9.4'), os.path.join(ROOT, 'dev', 'out_test')])
OLD_DIR = _first([os.environ.get('GS_OLD'), os.path.join(ROOT, 'geometry-studio-v9'), os.path.join(ROOT, 'v93', 'geometry-studio-v9')])
DEFAULT_URL = ('file://' + os.path.join(APP_DIR, 'index.html') + '#plane') if APP_DIR else None
OLD_URL = ('file://' + os.path.join(OLD_DIR, 'index.html') + '#plane') if OLD_DIR else None
CHROME = os.environ.get('GS_CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
if not APP_DIR: sys.exit('Không thấy thư mục web v9.4 (geometry-studio-v9.4). Đặt GS_APP=<thư mục web>.')

def launch(p):
    kw = {'args': ['--no-sandbox']}
    if CHROME: kw['executable_path'] = CHROME
    return p.chromium.launch(**kw)

class Page:
    """Mở web v9.x bằng Chrome thật, gom log; run(js) chạy biểu thức trong trang."""
    def __init__(self, url=DEFAULT_URL, w=1300, h=850):
        self.pw = sync_playwright().start()
        self.b = launch(self.pw)
        self.pg = self.b.new_page(viewport={'width': w, 'height': h})
        self.logs = []
        self.pg.on('console', lambda m: self.logs.append(m.type + ': ' + m.text[:400]))
        self.pg.on('pageerror', lambda e: self.logs.append('PAGEERROR: ' + str(e)[:500]))
        self.pg.goto(url); self.pg.wait_for_timeout(1000)
        if os.environ.get('GS_ENG_ON'): self.pg.evaluate("()=>{TZ.engLab=1;TZ.engSize=1;GSEngine.syncDocPt()}")
    def ev(self, js, arg=None):
        return self.pg.evaluate(js, arg) if arg is not None else self.pg.evaluate(js)
    def scene(self, lines):
        r = self.ev("""(ls)=>{const out=[];for(const s of ls){try{runInput(s);recompute();}catch(e){out.push('ERR '+s+': '+e.message)}}commit();return out}""", lines)
        return r
    def errors(self):
        return [l for l in self.logs if l.startswith('PAGEERROR') or (l.startswith('error') and 'ERR_TUNNEL' not in l and 'Failed to load resource' not in l)]
    def close(self):
        self.b.close(); self.pw.stop()

CHECKS = []
def check(name, ok, info=''):
    CHECKS.append((name, bool(ok)))
    print(('  ĐẠT ' if ok else '  HỎNG') + ' ' + name + ((' — ' + str(info)) if info != '' else ''))
def summary():
    n = len(CHECKS); k = sum(1 for _, o in CHECKS if o)
    print(f'\n== {k}/{n} kiểm tra đạt'); 
    return k == n
