"""Máy chủ thử: python3 slow_server.py <cổng> <thư_mục> <chế_độ: ok|delay|missing> [giây trễ]
   delay: tệp gs-engine.*.js trả chậm; missing: tệp gs-engine.*.js trả 404."""
import sys, time, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
port, root, mode = int(sys.argv[1]), sys.argv[2], sys.argv[3]
delay = float(sys.argv[4]) if len(sys.argv) > 4 else 2.0
class H(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if 'gs-engine.' in self.path and self.path.split('?')[0].endswith('.js'):
            if mode == 'missing':
                self.send_error(404, 'thiếu'); return
            if mode == 'delay': time.sleep(delay)
        return super().do_GET()
ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
