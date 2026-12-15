/* worker.js — backend MIỄN PHÍ trên Cloudflare Workers (+ Durable Object SQLite, có trong gói Free):
 *   GET  /                 trang hướng dẫn + kiểm tra máy chủ
 *   GET  /healthz          "ok"
 *   WS   /ws/<mã>          trang Geometry Studio của thầy kết nối vào đây (WebSocket Hibernation: không tốn khi rảnh)
 *   POST /mcp/<mã>         địa chỉ dán vào claude.ai → Cài đặt → Trình kết nối → Thêm trình kết nối tùy chỉnh
 * "Mã" là chuỗi ngẫu nhiên do trang web tạo; ai có địa chỉ /mcp/<mã> là điều khiển được trang đang mở với mã đó → giữ bí mật như mật khẩu.
 * Mỗi mã ↔ một Durable Object (idFromName) nên các tab cùng mã gặp nhau, mã khác nhau hoàn toàn tách biệt.
 */
import { DurableObject } from 'cloudflare:workers';
import { createMcp } from './mcp_core.js';
import { RelayCore } from './relay.js';
import { makeTools, INSTRUCTIONS, PROMPTS, RESOURCES, SERVER_INFO } from './tools.js';
import { Journal, wrapStorage, memStore } from './journal.js';
import { landingHtml } from './landing.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;
const CORS_BASE = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id', 'access-control-max-age': '86400' };
const jerr = (status, message) => new Response(JSON.stringify({ error: message }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS_BASE } });

export class GsRelay extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.relay = new RelayCore({ sockets: () => this.ctx.getWebSockets(), scale: Number(env.TIMEOUT_SCALE) });
    this.mcp = createMcp({
      serverInfo: SERVER_INFO, instructions: INSTRUCTIONS, prompts: PROMPTS, resources: RESOURCES, env,
      tools: makeTools(),
      // sổ tự ghi (nháp kiểm chứng, tiến độ nhiều bài) nằm trong kho của Durable Object nên sống qua lúc DO "ngủ"; không có kho (thử nghiệm) thì dùng bộ nhớ
      journal: new Journal(ctx && ctx.storage ? wrapStorage(ctx.storage) : memStore()),
      callPage: (op, args, opts) => this.relay.call(op, args, opts),
      pages: () => this.relay.describe(),
    });
    try { this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (e) { /* bản chạy cũ: bỏ qua, trang vẫn tự ping */ }
  }

  async fetch(request) {
    if ((request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
      const pair = new WebSocketPair(), client = pair[0], server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ connectedAt: Date.now() });
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.mcp(request);
  }

  webSocketMessage(ws, message) { this.relay.onMessage(ws, message); }
  webSocketClose(ws, code) { this.relay.onClose(ws); try { ws.close(code === 1000 || (code >= 3000 && code <= 4999) ? code : 1000, 'bye'); } catch (e) { /* đã đóng */ } }
  webSocketError(ws) { this.relay.onClose(ws); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_BASE });
    if (path === '/') return new Response(landingHtml(url.origin), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    if (path === '/healthz') return new Response('ok', { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', ...CORS_BASE } });
    const m = /^\/(ws|mcp)(?:\/([^/]+))?$/.exec(path);
    if (m) {
      const kind = m[1], token = m[2] || '';
      if (!TOKEN_RE.test(token)) return jerr(404, kind === 'mcp' ? 'Thiếu mã trong địa chỉ. Hãy dán ĐÚNG địa chỉ dạng https://<máy chủ>/mcp/<mã> mà trang Geometry Studio (nút Claude) hiển thị.' : 'Thiếu hoặc sai mã kết nối.');
      if (kind === 'ws') {
        if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return jerr(426, 'Cần kết nối WebSocket.');
        const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean), origin = request.headers.get('Origin');
        if (allowed.length && origin && !allowed.includes(origin)) return jerr(403, 'Website này không được phép kết nối (ALLOWED_ORIGINS).');
      }
      const stub = env.GS_RELAY.get(env.GS_RELAY.idFromName(token));
      return stub.fetch(request);
    }
    if (path.startsWith('/.well-known/')) return jerr(404, 'Không dùng xác thực OAuth (địa chỉ có mã bí mật).');
    return jerr(404, 'Không tìm thấy.');
  },
};
