"""Thư viện thử đầu-cuối: máy chủ thử Node + web v9.5 (tĩnh) + trình duyệt thật + "Claude giả lập" (JSON-RPC bằng thư viện chuẩn)."""
import base64, contextlib, json, os, re, socket, subprocess, sys, time, urllib.request, urllib.error
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))


def launch_chrome(p, headless=True):
    """Mở Chrome: ưu tiên biến môi trường CHROME_PATH, rồi /usr/bin/google-chrome, rồi Chrome cài sẵn (channel), cuối cùng Chromium của Playwright."""
    kw = dict(headless=headless, args=['--no-sandbox'])
    path = os.environ.get('CHROME_PATH') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    if path:
        return p.chromium.launch(executable_path=path, **kw)
    try:
        return p.chromium.launch(channel='chrome', **kw)
    except Exception:
        return p.chromium.launch(**kw)


def op(pg, name, args=None):
    """Gọi thẳng một thao tác của mô-đun trang (GSClaude.ops[name]) — không qua WebSocket."""
    return pg.evaluate("async ([n,a]) => { try { return {ok:true, value: await GSClaude.ops[n](a||{})}; } catch(e) { return {ok:false, error:String(e&&e.message||e)}; } }", [name, args or {}])


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def wait_port(port, timeout=10):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            socket.create_connection(('127.0.0.1', port), 0.2).close(); return True
        except OSError:
            time.sleep(0.1)
    raise RuntimeError('cổng %d không mở' % port)


def new_token():
    return base64.urlsafe_b64encode(os.urandom(18)).decode().rstrip('=')


class Mcp:
    """Máy khách MCP tối giản. mode='modern' (2026-07-28, không phiên) hoặc 'legacy' (initialize → initialized)."""

    def __init__(self, base, token, mode='modern', version=None):
        self.url = '%s/mcp/%s' % (base, token); self.mode = mode; self.n = 0
        self.version = version or ('2026-07-28' if mode == 'modern' else '2025-06-18')

    def post(self, body, headers=None, raw=False):
        h = {'content-type': 'application/json', 'accept': 'application/json, text/event-stream'}
        if headers: h.update(headers)
        req = urllib.request.Request(self.url, data=json.dumps(body).encode(), headers=h, method='POST')
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read(); st = r.status; hd = dict(r.headers)
        except urllib.error.HTTPError as e:
            data = e.read(); st = e.code; hd = dict(e.headers)
        if raw: return st, hd, data
        return st, (json.loads(data) if data else None)

    def rpc(self, method, params=None, extra_headers=None):
        self.n += 1
        params = dict(params or {})
        headers = dict(extra_headers or {})
        if self.mode == 'modern':
            params.setdefault('_meta', {})['io.modelcontextprotocol/protocolVersion'] = self.version
            headers.update({'MCP-Protocol-Version': self.version, 'Mcp-Method': method})
            if method == 'tools/call': headers['Mcp-Name'] = params.get('name', '')
        else:
            if method != 'initialize': headers['MCP-Protocol-Version'] = self.version
        return self.post({'jsonrpc': '2.0', 'id': self.n, 'method': method, 'params': params}, headers)

    def start(self):
        if self.mode == 'modern':
            st, j = self.rpc('server/discover'); assert st == 200 and j['result']['resultType'] == 'complete', (st, j); return j['result']
        st, j = self.rpc('initialize', {'protocolVersion': self.version, 'capabilities': {}, 'clientInfo': {'name': 'sim', 'version': '1'}})
        assert st == 200 and 'result' in j, (st, j)
        s2, h2, d2 = self.post({'jsonrpc': '2.0', 'method': 'notifications/initialized'}, {'MCP-Protocol-Version': self.version}, raw=True)
        assert s2 == 202, s2
        return j['result']

    def tools(self):
        st, j = self.rpc('tools/list'); assert st == 200, (st, j); return j['result']['tools']

    def call(self, name, args=None):
        st, j = self.rpc('tools/call', {'name': name, 'arguments': args or {}})
        assert st == 200 and 'result' in j, (st, j)
        res = j['result']
        return Result(res)


class Result:
    def __init__(self, res):
        self.raw = res; self.is_error = bool(res.get('isError'))
        self.blocks = res.get('content', [])
        texts = [b for b in self.blocks if b['type'] == 'text']
        self.text = texts[0]['text'] if texts else ''
        try: self.json = json.loads(self.text)
        except Exception: self.json = None
        self.images = [b for b in self.blocks if b['type'] == 'image']
        self.code = [b['text'] for b in texts[1:]]
        self.tikz = None
        for c in self.code:
            m = re.match(r'^```latex\n(.*)\n```$', c, re.S)
            if m: self.tikz = m.group(1)
        # báo cáo thô (GSFacts): khối chữ đi sau JSON và không phải khối ```latex
        self.report = '\n'.join(c for c in self.code if not c.startswith('```latex'))

    def png(self, i=0):
        return base64.b64decode(self.images[i]['data'])


@contextlib.contextmanager
def stack(webdir, scale=1.0, allowed=None, headless=True, viewport=(1360, 860)):
    """Mở: máy chủ thử Node, web tĩnh (python http.server), Chrome. Trả đối tượng có .base .web .ctx .token ..."""
    sp, wp = free_port(), free_port()
    if allowed: allowed = allowed.replace('__web__', 'http://127.0.0.1:%d' % wp)
    node = subprocess.Popen(['node', os.path.join(HERE, 'devserver.mjs'), '--port', str(sp), '--timeout-scale', str(scale)] + (['--allowed-origins', allowed] if allowed else []), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    web = subprocess.Popen([sys.executable, '-m', 'http.server', str(wp), '--bind', '127.0.0.1', '--directory', webdir], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        wait_port(sp); wait_port(wp)
        with sync_playwright() as p:
            b = launch_chrome(p, headless)
            ctx = b.new_context(viewport={'width': viewport[0], 'height': viewport[1]})
            S = type('S', (), {})()
            S.base = 'http://127.0.0.1:%d' % sp; S.web = 'http://127.0.0.1:%d/index.html' % wp; S.web_origin = 'http://127.0.0.1:%d' % wp
            S.ctx = ctx; S.browser = b; S.node = node; S.token = new_token(); S.errors = []
            def newpage(preconnect=True, token=None):
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: S.errors.append('PAGEERROR ' + str(e)))
                tok = token or S.token
                if preconnect:
                    pg.add_init_script("try{localStorage.setItem('gs_claude_server',%s);localStorage.setItem('gs_claude_token',%s);localStorage.setItem('gs_claude_on','1')}catch(e){}" % (json.dumps(S.base), json.dumps(tok)))
                pg.goto(S.web)
                pg.wait_for_function("typeof GSClaude!=='undefined'", timeout=20000)
                return pg
            S.newpage = newpage
            S.mcp = lambda mode='modern', token=None, version=None: Mcp(S.base, token or S.token, mode, version)
            S.rooms = lambda: json.loads(urllib.request.urlopen(S.base + '/_test/rooms').read())
            S.kick = lambda token=None: json.loads(urllib.request.urlopen('%s/_test/kick/%s' % (S.base, token or S.token)).read())
            S.mute = lambda on=True, token=None: json.loads(urllib.request.urlopen('%s/_test/mute/%s?on=%d' % (S.base, token or S.token, 1 if on else 0)).read())
            yield S
            b.close()
    finally:
        node.terminate(); web.terminate()
        try: node.wait(timeout=3)
        except Exception: node.kill()


def wait_for(fn, timeout=15, step=0.1, what='điều kiện'):
    t0 = time.time(); last = None
    while time.time() - t0 < timeout:
        try:
            v = fn()
            if v: return v
        except Exception as e:
            last = e
        time.sleep(step)
    raise AssertionError('quá hạn chờ %s (%s)' % (what, last))


class Checks:
    def __init__(self, title): self.title = title; self.n = 0; self.bad = []
    def ok(self, cond, msg):
        self.n += 1
        if not cond: self.bad.append(msg); print('  ✗', msg)
        else: print('  ✓', msg)
    def done(self):
        print('==== %s: %d/%d đạt' % (self.title, self.n - len(self.bad), self.n))
        return not self.bad
