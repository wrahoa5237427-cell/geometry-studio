/* mcp_core.js — máy chủ MCP (Streamable HTTP) không phụ thuộc thư viện, chạy được trên Cloudflare Workers và Node 22.
 *
 * Hai "thời đại" giao thức cùng chạy trên MỘT đường dẫn (xem NOTES_RESEARCH.md):
 *   · hiện đại 2026-07-28: không initialize/phiên; mỗi POST mang _meta["io.modelcontextprotocol/protocolVersion"] và tiêu đề
 *     MCP-Protocol-Version, Mcp-Method, Mcp-Name; có server/discover; kết quả có resultType:"complete".
 *   · cũ 2024-11-05 … 2025-11-25: initialize → notifications/initialized → tools/list, tools/call…
 * Máy chủ không giữ phiên (stateless) nên chạy được trên mọi Worker/Durable Object.
 *
 * createMcp({ serverInfo, instructions, tools, prompts, resources, callPage, pages }) trả về hàm handle(request) → Response.
 *   tools[i] = { name, title, description, inputSchema, annotations, run(args, ctx) → { content[], isError? } | giá trị JSON }
 *   ctx = { callPage(op,args,opts), pages(), env, journal }   (journal: sổ tự ghi, xem journal.js; tools tự lập một sổ tạm nếu thiếu)
 */

export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const MODERN_VERSIONS = ['2026-07-28'];
export const ALL_VERSIONS = [...MODERN_VERSIONS, ...LEGACY_VERSIONS];
const META_VER = 'io.modelcontextprotocol/protocolVersion';
const META_SERVER = 'io.modelcontextprotocol/serverInfo';
const MAX_TEXT = 120000;               // Claude nhận tối đa ~150.000 ký tự cho một kết quả công cụ

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-session-id',
  'access-control-max-age': '86400',
};

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS, ...extra } });
const rpcErr = (id, code, message, data) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: data === undefined ? { code, message } : { code, message, data } });
const rpcOk = (id, result) => ({ jsonrpc: '2.0', id, result });

/** Đổi một giá trị trả về của công cụ thành các khối nội dung MCP (chữ + ảnh). */
export function toContent(value) {
  if (value && typeof value === 'object' && Array.isArray(value.content) && !('image' in value)) return value;   // công cụ tự dựng khối nội dung
  const out = [], rest = (value && typeof value === 'object' && !Array.isArray(value)) ? { ...value } : value;
  const images = [];
  let tikz = null, report = null;
  if (rest && typeof rest === 'object' && !Array.isArray(rest)) {
    if (rest.image && rest.image.data) { images.push(rest.image); delete rest.image; }
    if (Array.isArray(rest.images)) { for (const im of rest.images) if (im && im.data) images.push(im); delete rest.images; }
    // Mã TikZ đi riêng trong một khối chữ THÔ (không bị JSON thêm \\ và \n) để Claude dán nguyên văn.
    if (typeof rest.tikz === 'string' && rest.tikz) { tikz = rest.tikz; rest.tikz = '(raw code in the next text block, ' + tikz.length + ' chars: paste it verbatim)'; }
    // Báo cáo "Soi fact" (nhiều dòng, có ký tự ∠ ⊥ ∥…) cũng đi riêng trong một khối chữ THÔ để Claude đọc nguyên văn.
    if (typeof rest.report === 'string' && rest.report) { report = rest.report; rest.report = '(full report in the next text block, ' + report.length + ' chars)'; }
  }
  let text = typeof rest === 'string' ? rest : JSON.stringify(rest);
  if (text === undefined) text = 'null';
  if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT) + '\n…[đã cắt bớt vì quá dài: ' + (text.length - MAX_TEXT) + ' ký tự]';
  out.push({ type: 'text', text });
  if (tikz) out.push({ type: 'text', text: '```latex\n' + tikz.replace(/\n+$/, '') + '\n```' });
  if (report) out.push({ type: 'text', text: report.length > MAX_TEXT ? report.slice(0, MAX_TEXT) + '\n…[đã cắt bớt vì quá dài: ' + (report.length - MAX_TEXT) + ' ký tự]' : report });
  for (const im of images) out.push({ type: 'image', data: im.data, mimeType: im.mimeType || 'image/png' });
  return { content: out };
}

const b64decode = s => { try { return decodeURIComponent(escape(atob(s))); } catch (e) { return null; } };
function headerName(h) {            // Mcp-Name có thể mã hoá =?base64?...?=
  if (h == null) return null;
  const m = /^=\?base64\?(.*)\?=$/.exec(h);
  return m ? b64decode(m[1]) : h;
}

export function createMcp(cfg) {
  const { serverInfo, instructions = '', tools = [], prompts = [], resources = [], env = {} } = cfg;
  const toolMap = new Map(tools.map(t => [t.name, t]));
  const pubTool = t => { const o = { name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema || { type: 'object', additionalProperties: false } }; if (t.annotations) o.annotations = t.annotations; return o; };
  const ctx = { callPage: cfg.callPage, pages: cfg.pages, env, journal: cfg.journal || null };

  function capabilities() {
    const c = { tools: { listChanged: false } };
    if (resources.length) c.resources = { listChanged: false, subscribe: false };
    if (prompts.length) c.prompts = { listChanged: false };
    return c;
  }
  const modernExtras = (modern, extra = {}) => modern ? { resultType: 'complete', ...extra } : {};

  async function runTool(name, args, modern) {
    const t = toolMap.get(name);
    if (!t) return { protocolError: { code: -32602, message: 'Unknown tool: ' + name } };
    let res;
    try {
      const v = await t.run(args || {}, ctx);
      res = toContent(v);
    } catch (e) {
      const msg = (e && e.message) || String(e);
      res = { content: [{ type: 'text', text: JSON.stringify({ ok: false, error: msg, hint: (e && e.hint) || undefined, code: (e && e.code) || undefined }) }], isError: true };
    }
    return { result: { ...modernExtras(modern), ...res } };
  }

  /** Xử lý MỘT thông điệp JSON-RPC. Trả { status, body } hoặc null (thông báo, không có phản hồi). */
  async function dispatch(msg, req, hdr) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') return { status: 400, body: rpcErr(msg && msg.id, -32600, 'Invalid Request') };
    const { id, method } = msg, params = msg.params || {}, isNote = id === undefined || (typeof method === 'string' && method.startsWith('notifications/'));
    if (typeof method !== 'string') return { status: 400, body: rpcErr(id, -32600, 'Invalid Request: missing method') };
    if (isNote && msg.id === undefined) return null;                             // thông báo → 202

    const meta = params._meta || {}, metaVer = meta[META_VER], hdrVer = hdr.version;
    const modern = !!metaVer || hdrVer === '2026-07-28';
    if (method === 'initialize') {                                               // ── thời đại cũ
      const want = params.protocolVersion, ver = LEGACY_VERSIONS.includes(want) ? want : LEGACY_VERSIONS[0];
      return { status: 200, body: rpcOk(id, { protocolVersion: ver, capabilities: capabilities(), serverInfo, instructions }) };
    }
    if (modern) {                                                                // ── thời đại hiện đại: kiểm tra tiêu đề ↔ thân
      const v = metaVer || hdrVer;
      if (hdrVer && metaVer && hdrVer !== metaVer) return { status: 400, body: rpcErr(id, -32020, `Header mismatch: MCP-Protocol-Version '${hdrVer}' does not match _meta '${metaVer}'`) };
      if (!MODERN_VERSIONS.includes(v)) return { status: 400, body: rpcErr(id, -32022, 'Unsupported protocol version', { supported: ALL_VERSIONS, requested: v }) };
      if (hdr.method && hdr.method !== method) return { status: 400, body: rpcErr(id, -32020, `Header mismatch: Mcp-Method '${hdr.method}' does not match body '${method}'`) };
      if (method === 'tools/call' && hdr.name != null && hdr.name !== params.name) return { status: 400, body: rpcErr(id, -32020, `Header mismatch: Mcp-Name '${hdr.name}' does not match body '${params.name}'`) };
    }
    switch (method) {
      case 'ping': return { status: 200, body: rpcOk(id, {}) };
      case 'server/discover':
        return { status: 200, body: rpcOk(id, { resultType: 'complete', supportedVersions: ALL_VERSIONS, capabilities: capabilities(), _meta: { [META_SERVER]: serverInfo }, instructions, ttlMs: 3600000, cacheScope: 'public' }) };
      case 'tools/list':
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), tools: tools.map(pubTool), ...(modern ? { ttlMs: 3600000, cacheScope: 'public' } : {}) }) };
      case 'tools/call': {
        const r = await runTool(params.name, params.arguments, modern);
        if (r.protocolError) return { status: modern ? 400 : 200, body: rpcErr(id, r.protocolError.code, r.protocolError.message) };
        return { status: 200, body: rpcOk(id, r.result) };
      }
      case 'resources/list':
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), resources: resources.map(r => ({ uri: r.uri, name: r.name, title: r.title, description: r.description, mimeType: r.mimeType || 'text/markdown' })) }) };
      case 'resources/templates/list':
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), resourceTemplates: [] }) };
      case 'resources/read': {
        const r = resources.find(x => x.uri === params.uri);
        if (!r) return { status: modern ? 404 : 200, body: rpcErr(id, -32002, 'Resource not found: ' + params.uri) };
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), contents: [{ uri: r.uri, mimeType: r.mimeType || 'text/markdown', text: typeof r.text === 'function' ? r.text() : r.text }] }) };
      }
      case 'prompts/list':
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), prompts: prompts.map(p => ({ name: p.name, title: p.title, description: p.description, arguments: p.arguments || [] })) }) };
      case 'prompts/get': {
        const p = prompts.find(x => x.name === params.name);
        if (!p) return { status: modern ? 400 : 200, body: rpcErr(id, -32602, 'Unknown prompt: ' + params.name) };
        const m = p.get(params.arguments || {});
        return { status: 200, body: rpcOk(id, { ...modernExtras(modern), description: p.description, messages: [{ role: 'user', content: { type: 'text', text: m } }] }) };
      }
      case 'logging/setLevel': return { status: 200, body: rpcOk(id, {}) };
      case 'completion/complete': return { status: 200, body: rpcOk(id, { ...modernExtras(modern), completion: { values: [], total: 0, hasMore: false } }) };
      default:
        return { status: modern ? 404 : 200, body: rpcErr(id, -32601, 'Method not found: ' + method) };
    }
  }

  return async function handle(req) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean), origin = req.headers.get('origin');
    if (origin && allowed.length && !allowed.includes(origin)) return json(rpcErr(null, -32000, 'Origin not allowed'), 403);
    if (req.method === 'GET' || req.method === 'DELETE') return new Response(JSON.stringify(rpcErr(null, -32000, 'Method not allowed: this MCP endpoint only accepts POST')), { status: 405, headers: { 'content-type': 'application/json', allow: 'POST, OPTIONS', ...CORS } });
    if (req.method !== 'POST') return json(rpcErr(null, -32600, 'Invalid Request'), 405, { allow: 'POST, OPTIONS' });
    let body;
    try { body = JSON.parse(await req.text()); } catch (e) { return json(rpcErr(null, -32700, 'Parse error'), 400); }
    const hdr = { version: req.headers.get('mcp-protocol-version'), method: req.headers.get('mcp-method'), name: headerName(req.headers.get('mcp-name')) };

    if (Array.isArray(body)) {                                                   // loạt (chỉ bản 2025-03-26 cho phép)
      if (!body.length) return json(rpcErr(null, -32600, 'Invalid Request: empty batch'), 400);
      const outs = [];
      for (const m of body) { const r = await dispatch(m, req, hdr); if (r) outs.push(r.body); }
      return outs.length ? json(outs) : new Response(null, { status: 202, headers: CORS });
    }
    const r = await dispatch(body, req, hdr);
    if (!r) return new Response(null, { status: 202, headers: CORS });
    return json(r.body, r.status);
  };
}
