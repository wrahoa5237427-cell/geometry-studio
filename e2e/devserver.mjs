/* devserver.mjs — máy chủ THỬ trên Node 22 (không cần thư viện): cùng mã MCP + cầu nối với bản Cloudflare, nhưng WebSocket tự viết (RFC 6455).
 *   node devserver.mjs [--port 8787] [--web <thư mục web v9.5>] [--timeout-scale 1] [--allowed-origins http://127.0.0.1:8765]
 * Nếu có --web thì phục vụ luôn web ở "/app/". In "LISTENING <cổng>" khi sẵn sàng.
 * Chỉ dùng để thử/ phát triển; bản thật là Cloudflare Worker (worker/src/worker.js).
 */
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMcp } from '../worker/src/mcp_core.js';
import { RelayCore } from '../worker/src/relay.js';
import { makeTools, INSTRUCTIONS, PROMPTS, RESOURCES, SERVER_INFO } from '../worker/src/tools.js';
import { Journal, memStore } from '../worker/src/journal.js';
import { landingHtml } from '../worker/src/landing.js';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const PORT = +arg('--port', 8787), WEB = arg('--web', ''), SCALE = +arg('--timeout-scale', 1), ALLOWED = arg('--allowed-origins', '').split(',').map(s => s.trim()).filter(Boolean);
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

class WS {
  constructor(sock) { this.sock = sock; this.attach = null; this.open = true; this.buf = Buffer.alloc(0); this.frag = null; this.onmessage = null; this.onclose = null; }
  serializeAttachment(v) { this.attach = JSON.parse(JSON.stringify(v)); }
  deserializeAttachment() { return this.attach ? JSON.parse(JSON.stringify(this.attach)) : null; }
  send(text) { if (!this.open) throw new Error('socket closed'); this.frame(0x1, Buffer.from(String(text), 'utf8')); }
  frame(op, payload) {
    const n = payload.length; let h;
    if (n < 126) h = Buffer.from([0x80 | op, n]); else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(n, 2); } else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
    this.sock.write(Buffer.concat([h, payload]));
  }
  close(code = 1000, reason = '') { if (!this.open) return; const r = Buffer.from(reason, 'utf8'), p = Buffer.alloc(2 + r.length); p.writeUInt16BE(code, 0); r.copy(p, 2); try { this.frame(0x8, p); } catch (e) { /* đã đóng */ } this.open = false; try { this.sock.end(); } catch (e) { /* bỏ qua */ } this.fire(code); }
  fire(code) { if (this._fired) return; this._fired = true; this.open = false; if (this.onclose) this.onclose(code); }
  feed(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    for (;;) {
      const b = this.buf; if (b.length < 2) return;
      const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80); let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; } else if (len === 127) { if (b.length < 10) return; len = Number(b.readBigUInt64BE(2)); off = 10; }
      const need = off + (masked ? 4 : 0) + len; if (b.length < need) return;
      let payload = b.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = b.subarray(off, off + 4); payload = Buffer.from(payload.map((x, i) => x ^ m[i % 4])); }
      this.buf = b.subarray(need);
      if (op === 0x8) { this.close(payload.length >= 2 ? payload.readUInt16BE(0) : 1005); return; }
      if (op === 0x9) { this.frame(0xA, payload); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) {
        if (op !== 0x0) this.frag = { op, parts: [] };
        if (this.frag) this.frag.parts.push(payload);
        if (fin && this.frag) { const full = Buffer.concat(this.frag.parts); const isText = this.frag.op === 0x1; this.frag = null; if (this.onmessage) this.onmessage(isText ? full.toString('utf8') : full); }
      }
    }
  }
}

const rooms = new Map();
function room(token) {
  let r = rooms.get(token);
  if (r) return r;
  const sockets = new Set();
  const relay = new RelayCore({ sockets: () => [...sockets], scale: SCALE });
  const mcp = createMcp({ serverInfo: SERVER_INFO, instructions: INSTRUCTIONS, prompts: PROMPTS, resources: RESOURCES, env: {}, tools: makeTools(), journal: new Journal(memStore()), callPage: (op, args, opts) => relay.call(op, args, opts), pages: () => relay.describe() });
  r = { sockets, relay, mcp, log: [] }; rooms.set(token, r); return r;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost')), p = url.pathname.replace(/\/+$/, '') || '/';
    if (p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' }); return res.end('ok'); }
    if (p === '/' ) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(landingHtml('http://' + req.headers.host)); }
    if (p === '/_test/rooms') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify([...rooms].map(([t, r]) => ({ token: t, sockets: r.sockets.size, pending: r.relay.pending.size })))); }
    let m = /^\/_test\/kick\/([^/]+)$/.exec(p);
    if (m) { const r = rooms.get(m[1]); let n = 0; if (r) for (const w of [...r.sockets]) { try { w.sock.destroy(); } catch (e) { /* bỏ qua */ } w.fire(1006); n++; } res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ kicked: n })); }
    m = /^\/_test\/mute\/([^/]+)$/.exec(p);
    if (m) { const r = room(m[1]); r.mute = url.searchParams.get('on') !== '0'; res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ mute: r.mute })); }
    m = /^\/mcp\/([^/]+)$/.exec(p);
    if (m || p === '/mcp') {
      const token = m ? m[1] : '';
      const chunks = []; for await (const c of req) chunks.push(c);
      const hasBody = !['GET', 'HEAD'].includes(req.method);
      const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
      const request = new Request(url, { method: req.method, headers, body: hasBody ? Buffer.concat(chunks) : undefined });
      if (!TOKEN_RE.test(token)) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ error: 'Thiếu mã trong địa chỉ.' })); }
      const out = await room(token).mcp(request);
      const h = {}; out.headers.forEach((v, k) => { h[k] = v; });
      res.writeHead(out.status, h); return res.end(Buffer.from(await out.arrayBuffer()));
    }
    if (WEB && p.startsWith('/app')) {
      let f = path.join(WEB, p.slice(4) || '/'); if (f.endsWith(path.sep) || !path.extname(f)) f = path.join(f, 'index.html');
      if (!f.startsWith(WEB)) { res.writeHead(403); return res.end(); }
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
      try { const d = fs.readFileSync(f); res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); return res.end(d); } catch (e) { res.writeHead(404); return res.end('not found'); }
    }
    res.writeHead(404, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: 'Không tìm thấy.' }));
  } catch (e) { console.error('lỗi máy chủ', e); try { res.writeHead(500); res.end(String(e && e.message)); } catch (x) { /* bỏ qua */ } }
});

server.on('upgrade', (req, sock) => {
  const url = new URL(req.url, 'http://x'), m = /^\/ws\/([^/]+)$/.exec(url.pathname.replace(/\/+$/, ''));
  const refuse = (code, msg) => { sock.write(`HTTP/1.1 ${code} ${msg}\r\nConnection: close\r\n\r\n`); sock.destroy(); };
  if (!m || !TOKEN_RE.test(m[1])) return refuse(404, 'Not Found');
  const origin = req.headers.origin; if (ALLOWED.length && origin && !ALLOWED.includes(origin)) return refuse(403, 'Forbidden');
  const key = req.headers['sec-websocket-key']; if (!key) return refuse(400, 'Bad Request');
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const r = room(m[1]), ws = new WS(sock); r.sockets.add(ws); ws.serializeAttachment({ connectedAt: Date.now() });
  ws.onmessage = data => { if (data === 'ping') { if (!r.mute) { try { ws.send('pong'); } catch (e) { /* bỏ qua */ } } return; } r.relay.onMessage(ws, data); };
  ws.onclose = () => { r.sockets.delete(ws); r.relay.onClose(ws); };
  sock.on('data', c => ws.feed(c)); sock.on('close', () => ws.fire(1006)); sock.on('error', () => ws.fire(1006));
});

server.listen(PORT, '127.0.0.1', () => console.log('LISTENING ' + server.address().port));
