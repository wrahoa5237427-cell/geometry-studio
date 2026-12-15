/* test_worker.mjs — kiểm tra ĐÚNG tệp worker.js (đường dẫn, Durable Object GsRelay, WebSocket Hibernation) bằng môi trường Cloudflare GIẢ LẬP trên Node.
 *   node test_worker.mjs
 * Giả lập: module "cloudflare:workers", WebSocketPair, WebSocketRequestResponsePair, Response status 101, DurableObjectNamespace (idFromName/get), ctx.getWebSockets().
 * Không thay thế việc thử trên Cloudflare thật, nhưng bắt được lỗi logic/đường dẫn/giao thức trước khi deploy.
 */
import { register } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';

register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === 'cloudflare:workers') return { url: 'data:text/javascript,' + encodeURIComponent('export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }'), shortCircuit: true };
  return next(spec, ctx);
}`), import.meta.url);

// ---- giả lập nền tảng
const RealResponse = globalThis.Response;
globalThis.Response = class extends RealResponse {
  constructor(body, init = {}) {
    if (init && init.status === 101) { super(null, { status: 200 }); Object.defineProperty(this, 'status', { value: 101 }); this.webSocket = init.webSocket; } else super(body, init);
  }
};
globalThis.WebSocketRequestResponsePair = class { constructor(request, response) { this.request = request; this.response = response; } };

const flush = () => new Promise(r => setTimeout(r, 5));
class Side {
  constructor() { this.open = true; this.attach = null; this.onmessage = null; this.inbox = []; this.peer = null; this.dobj = null; this.ctx = null; this.closedWith = null; }
  serializeAttachment(v) { this.attach = structuredClone(v); }
  deserializeAttachment() { return this.attach == null ? null : structuredClone(this.attach); }
}
globalThis.WebSocketPair = class {
  constructor() {
    const client = new Side(), server = new Side();
    client.peer = server; server.peer = client;
    // server → client
    server.send = m => { if (!server.open) throw new Error('socket closed'); client.inbox.push(m); if (client.onmessage) client.onmessage(m); };
    // client → server (qua nền tảng): ping/pong tự động rồi mới tới Durable Object
    client.send = m => {
      if (!client.open) throw new Error('socket closed');
      const auto = server.ctx && server.ctx.auto;
      if (auto && m === auto.request) { client.inbox.push(auto.response); if (client.onmessage) client.onmessage(auto.response); return; }
      server.dobj.webSocketMessage(server, m);
    };
    client.close = (code = 1000) => { if (!client.open) return; client.open = false; server.open = false; Promise.resolve(server.dobj.webSocketClose(server, code, 'client', true)); };
    server.close = (code = 1000, reason = '') => { if (!server.open) return; server.open = false; client.open = false; client.closedWith = [code, reason]; };
    this[0] = client; this[1] = server;
  }
};

const mod = await import('../src/worker.js');
const worker = mod.default, { GsRelay } = mod;

// ---- kho lưu giả của Durable Object (ctx.storage): get/put/delete/list như bản thật, giữ qua các lần "thức dậy"
function fakeStorage() {
  const m = new Map();
  return { async get(k) { return m.has(k) ? structuredClone(m.get(k)) : undefined; }, async put(k, v) { m.set(k, structuredClone(v)); }, async delete(k) { return m.delete(k); }, async list({ prefix = '' } = {}) { const out = new Map(); for (const k of [...m.keys()].sort()) if (k.startsWith(prefix)) out.set(k, structuredClone(m.get(k))); return out; }, _m: m };
}

// ---- Durable Object giả
function makeEnv(extra = {}, opts = {}) {
  const objects = new Map(), env = { ...extra };
  env.GS_RELAY = {
    idFromName: n => ({ name: n }),
    get: id => {
      let o = objects.get(id.name);
      if (!o) {
        const sockets = [];
        const ctx = { ...(opts.storage ? { storage: fakeStorage() } : {}), getWebSockets: () => sockets.filter(s => s.open), acceptWebSocket: ws => { ws.ctx = ctx; ws.dobj = o.obj; sockets.push(ws); }, setWebSocketAutoResponse: p => { ctx.auto = p; } };
        o = { ctx, sockets, obj: null, wakes: 0 };
        o.obj = new GsRelay(ctx, env);
        o.wake = () => { o.obj = new GsRelay(ctx, env); o.wakes++; for (const s of sockets) s.dobj = o.obj; };   // như khi DO thức dậy sau hibernation
        objects.set(id.name, o);
      }
      return { fetch: req => o.obj.fetch(req) };
    },
  };
  env._objects = objects;
  return env;
}

const TOKEN = 'abcdefghijklmnopqrstuvwx', TOKEN2 = 'ZYXWVUTSRQPONMLKJIHGFEDC';
const H = 'https://geo.example.workers.dev';
const req = (path, init = {}) => new Request(H + path, init);
const post = (token, body, headers = {}) => req('/mcp/' + token, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify(body) });
const modern = (method, params = {}, id = 1) => ({ jsonrpc: '2.0', id, method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } });
const mh = (method, name) => ({ 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...(name ? { 'Mcp-Name': name } : {}) });
async function rpc(env, token, method, params, id) { const res = await worker.fetch(post(token, modern(method, params, id), mh(method, params && params.name)), env); return { res, json: res.status === 204 ? null : await res.json().catch(() => null) }; }
async function tool(env, token, name, args = {}) { const { res, json } = await rpc(env, token, 'tools/call', { name, arguments: args }); assert.equal(res.status, 200, 'tools/call HTTP ' + res.status); return json.result; }

let n = 0, bad = 0;
const ok = (cond, msg) => { n++; if (!cond) { bad++; console.log('  ✗', msg); } else console.log('  ✓', msg); };
const section = s => console.log('--- ' + s);

async function openPage(env, token, handler, { origin } = {}) {
  const headers = { Upgrade: 'websocket', ...(origin ? { Origin: origin } : {}) };
  const res = await worker.fetch(req('/ws/' + token, { headers }), env);
  if (res.status !== 101) return { res };
  const client = res.webSocket; client.accept && client.accept();
  const calls = [];
  client.onmessage = m => {
    let c; try { c = JSON.parse(m); } catch (e) { return; }
    if (c.t !== 'call') return;
    calls.push(c);
    const out = handler ? handler(c) : { ok: true, value: { ok: true, op: c.op } };
    if (out === 'ignore') return;
    client.send(JSON.stringify({ t: 'result', id: c.id, ...out }));
  };
  client.send(JSON.stringify({ t: 'hello', tab: 'T1', app: 'Geometry Studio', ver: '1.0', module: 'plane', visible: true, ua: 'test' }));
  await flush();
  return { res, client, calls };
}

// ============================================================ 1. định tuyến cơ bản
section('1. định tuyến');
{
  const env = makeEnv();
  let r = await worker.fetch(req('/'), env); const t = await r.text();
  ok(r.status === 200 && /text\/html/.test(r.headers.get('content-type')) && t.includes('/mcp/') && t.includes(H), 'GET / → trang hướng dẫn có địa chỉ máy chủ');
  r = await worker.fetch(req('/healthz'), env); ok(r.status === 200 && (await r.text()) === 'ok' && r.headers.get('access-control-allow-origin') === '*', 'GET /healthz → ok + CORS');
  r = await worker.fetch(req('/mcp/' + TOKEN, { method: 'OPTIONS' }), env); ok(r.status === 204 && /mcp-protocol-version/.test(r.headers.get('access-control-allow-headers')), 'OPTIONS → 204 + CORS cho trình duyệt');
  r = await worker.fetch(req('/mcp'), env); ok(r.status === 404, '/mcp không có mã → 404: ' + (await r.json()).error.slice(0, 50));
  r = await worker.fetch(req('/mcp/short', { method: 'POST', body: '{}' }), env); ok(r.status === 404, 'mã quá ngắn → 404');
  r = await worker.fetch(req('/mcp/' + 'x'.repeat(65), { method: 'POST', body: '{}' }), env); ok(r.status === 404, 'mã quá dài → 404');
  r = await worker.fetch(req('/mcp/' + TOKEN + '!!', { method: 'POST', body: '{}' }), env); ok(r.status === 404, 'mã có ký tự lạ → 404');
  r = await worker.fetch(req('/.well-known/oauth-authorization-server'), env); ok(r.status === 404 && /OAuth/.test((await r.json()).error), '/.well-known/* → 404 (không dùng OAuth)');
  r = await worker.fetch(req('/khong-co'), env); ok(r.status === 404, 'đường dẫn lạ → 404');
  r = await worker.fetch(req('/mcp/' + TOKEN + '/', { method: 'GET' }), env); ok(r.status === 405, 'GET /mcp/<mã> → 405 (không dùng SSE)');
  r = await worker.fetch(req('/ws/' + TOKEN), env); ok(r.status === 426, '/ws không kèm Upgrade → 426');
}

// ============================================================ 2. ALLOWED_ORIGINS
section('2. ALLOWED_ORIGINS cho WebSocket');
{
  let env = makeEnv({ ALLOWED_ORIGINS: 'https://geo.pages.dev, https://hoctoan.vn' });
  let p = await openPage(env, TOKEN, null, { origin: 'https://evil.example' }); ok(p.res.status === 403, 'Origin lạ → 403');
  p = await openPage(env, TOKEN, null, { origin: 'https://hoctoan.vn' }); ok(p.res.status === 101, 'Origin trong danh sách (có khoảng trắng sau dấu phẩy) → 101');
  p = await openPage(env, TOKEN2, null); ok(p.res.status === 101, 'không có Origin (công cụ ngoài trình duyệt) → vẫn cho qua');
  env = makeEnv({}); p = await openPage(env, TOKEN, null, { origin: 'https://bat-ky.example' }); ok(p.res.status === 101, 'ALLOWED_ORIGINS rỗng → mọi website đều nối được');
}

// ============================================================ 3. đường đi đầy đủ Claude → Worker → DO → trang
section('3. Claude → MCP → DO → trang giả → kết quả');
{
  const env = makeEnv();
  const page = await openPage(env, TOKEN, c => {
    if (c.op === 'status') return { ok: true, value: { ok: true, module: 'plane', objects: 7, engine: { usable: true }, commands: 80, view: {}, export: {} } };
    if (c.op === 'run') return { ok: true, value: { ok: true, succeeded: c.args.commands.length, failed: 0, notRun: 0, totalObjects: 9, results: c.args.commands.map(x => ({ command: x, ok: true })) } };
    if (c.op === 'tikz') return { ok: true, value: { ok: true, chars: 30, tikz: '\\begin{tikzpicture}\n\\draw (0,0)--(1,1);\n\\end{tikzpicture}' } };
    if (c.op === 'screenshot') return { ok: false, error: 'Không chụp được.' };
    return { ok: true, value: { ok: true } };
  });
  let d = await rpc(env, TOKEN, 'server/discover');
  ok(d.res.status === 200 && d.json.result.supportedVersions[0] === '2026-07-28' && d.json.result._meta['io.modelcontextprotocol/serverInfo'].name === 'geometry-studio' && d.json.result.resultType === 'complete', 'server/discover (hiện đại)');
  d = await rpc(env, TOKEN, 'tools/list'); const names = d.json.result.tools.map(t => t.name);
  ok(names.length === 18 && names.includes('gs_draw_figure') && names.includes('gs_run') && ['gs_read_figure', 'gs_check_facts', 'gs_check_solution', 'gs_audit_solution', 'gs_ledger'].every(x => names.includes(x)), 'tools/list: 18 công cụ (13 cũ + 3 GSFacts + audit + ledger): ' + names.join(', '));
  let r = await tool(env, TOKEN, 'gs_status'); let j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.connected === true && j.module === 'plane' && j.objects === 7 && j.pages === 1, 'gs_status: ' + r.content[0].text.slice(0, 120));
  r = await tool(env, TOKEN, 'gs_run', { commands: ['A=(0,0)', 'B=(4,0)'] }); j = JSON.parse(r.content[0].text);
  ok(j.ok && j.succeeded === 2 && page.calls.at(-1).op === 'run' && page.calls.at(-1).args.commands.length === 2, 'gs_run chuyển đúng tham số xuống trang');
  r = await tool(env, TOKEN, 'gs_tikz'); ok(r.content.length === 2 && /^```latex\n\\begin\{tikzpicture\}/.test(r.content[1].text), 'TikZ trả thành khối ```latex riêng, nguyên văn');
  r = await tool(env, TOKEN, 'gs_screenshot'); ok(r.isError === true && /Không chụp được/.test(r.content[0].text) && JSON.parse(r.content[0].text).code === 'PAGE_ERROR', 'lỗi từ trang → isError + code PAGE_ERROR');
  { const x = await rpc(env, TOKEN, 'tools/call', { name: 'gs_nope', arguments: {} }); ok(x.res.status === 400 && x.json.error && /gs_nope/.test(x.json.error.message), 'công cụ không có → lỗi giao thức 400: ' + (x.json.error && x.json.error.message).slice(0, 60)); }
  // mã khác = trang khác
  r = await tool(env, TOKEN2, 'gs_status'); j = JSON.parse(r.content[0].text); ok(j.connected === false && j.hint, 'mã khác chưa có trang → connected=false kèm hướng dẫn');
  r = await tool(env, TOKEN2, 'gs_run', { commands: ['A=(0,0)'] }); ok(r.isError && JSON.parse(r.content[0].text).code === 'NO_PAGE', 'gs_run khi chưa có trang → NO_PAGE');
  // giao thức cũ
  let res = await worker.fetch(post(TOKEN, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } }, { 'MCP-Protocol-Version': '2025-06-18' }), env);
  j = await res.json(); ok(res.status === 200 && j.result.protocolVersion === '2025-06-18', 'initialize (giao thức cũ)');
  res = await worker.fetch(post(TOKEN, { jsonrpc: '2.0', method: 'notifications/initialized' }, { 'MCP-Protocol-Version': '2025-06-18' }), env); ok(res.status === 202, 'notifications/initialized → 202');
  res = await worker.fetch(post(TOKEN, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'gs_status', arguments: {} } }, { 'MCP-Protocol-Version': '2025-06-18' }), env); j = await res.json();
  ok(res.status === 200 && JSON.parse(j.result.content[0].text).connected === true, 'tools/call qua giao thức cũ');
  // ping tự động
  page.client.send('ping'); await flush(); ok(page.client.inbox.at(-1) === 'pong', 'ping → pong (tự đáp ở tầng nền tảng)');
}

// ============================================================ 4. hết hạn, ngắt giữa chừng, kết quả muộn
section('4. hết hạn / ngắt / kết quả muộn');
{
  const env = makeEnv({ TIMEOUT_SCALE: '0.01' });
  const page = await openPage(env, TOKEN, c => (c.op === 'run' ? 'ignore' : { ok: true, value: { ok: true } }));
  const t0 = Date.now(); let r = await tool(env, TOKEN, 'gs_run', { commands: ['A=(1,1)'] }); const dt = Date.now() - t0, j = JSON.parse(r.content[0].text);
  ok(r.isError && j.code === 'TIMEOUT' && dt >= 300 && dt < 3000, 'trang im lặng → TIMEOUT sau ~0,4 giây (TIMEOUT_SCALE=0.01): %d ms'.replace('%d', dt));
  // kết quả đến muộn
  page.client.send(JSON.stringify({ t: 'result', id: page.calls.at(-1).id, ok: true, value: { late: true } })); await flush();
  ok(true, 'kết quả đến muộn bị bỏ qua, không ném lỗi');
  r = await tool(env, TOKEN, 'gs_get_scene'); ok(!r.isError, 'sau đó DO vẫn phục vụ bình thường');
  // ngắt giữa chừng
  const env2 = makeEnv({ TIMEOUT_SCALE: '1' }); const p2 = await openPage(env2, TOKEN, () => 'ignore');
  const pend = tool(env2, TOKEN, 'gs_run', { commands: ['A=(1,1)'] }); await flush();
  p2.client.close(1001); const r2 = await pend, j2 = JSON.parse(r2.content[0].text);
  ok(r2.isError && j2.code === 'DISCONNECTED', 'đóng WebSocket giữa chừng → DISCONNECTED ngay');
  const r3 = await tool(env2, TOKEN, 'gs_status'); ok(JSON.parse(r3.content[0].text).connected === false, 'sau khi đóng: connected=false');
}

// ============================================================ 5. hibernation: DO bị thay thể hiện nhưng WebSocket + siêu dữ liệu còn
section('5. thức dậy sau hibernation');
{
  const env = makeEnv();
  const page = await openPage(env, TOKEN, c => ({ ok: true, value: { ok: true, module: 'plane', objects: 3, engine: { usable: true }, commands: 80, view: {}, export: {}, tag: 'sau-khi-thuc' } }));
  const o = env._objects.get(TOKEN); o.wake();
  let r = await tool(env, TOKEN, 'gs_status'); const j = JSON.parse(r.content[0].text);
  ok(o.wakes === 1 && j.connected === true && j.pages === 1 && j.objects === 3, 'DO mới (không nhớ gì trong RAM) vẫn thấy trang nhờ serializeAttachment');
  page.client.send(JSON.stringify({ t: 'active', visible: false, module: 'plane' })); await flush(); o.wake();
  r = await tool(env, TOKEN, 'gs_status'); ok(JSON.parse(r.content[0].text).connected === true, 'sau "active" + thức dậy lần nữa vẫn gọi được');
  // hai tab, một ẩn (tab A đang ẩn từ bước trên → cho hiện lại trước)
  page.client.send(JSON.stringify({ t: 'active', visible: true })); await flush();
  const pageB = await openPage(env, TOKEN, c => ({ ok: true, value: { ok: true, module: 'plane', objects: 99, engine: { usable: true }, commands: 80, view: {}, export: {}, tab: 'B' } }));
  r = await tool(env, TOKEN, 'gs_status'); let jj = JSON.parse(r.content[0].text); ok(jj.pages === 2 && jj.objects === 99, 'hai tab: tab mới (hiện) được chọn');
  pageB.client.send(JSON.stringify({ t: 'active', visible: false })); await flush();
  r = await tool(env, TOKEN, 'gs_status'); jj = JSON.parse(r.content[0].text); ok(jj.pages === 2 && jj.objects !== 99, 'tab B ẩn → quay lại tab A (hiện)');
}

// ============================================================ 6. giới hạn kích thước kết quả
section('6. kết quả lớn');
{
  const env = makeEnv();
  await openPage(env, TOKEN, c => ({ ok: true, value: { ok: true, count: 5000, objects: Array.from({ length: 5000 }, (_, i) => ({ name: 'P' + i, kind: 'Point', def: '(' + i + ',' + i + ')', xy: [i, i] })) } }));
  const r = await tool(env, TOKEN, 'gs_get_scene', {}); const len = r.content.reduce((s, b) => s + (b.text || '').length, 0);
  ok(!r.isError && len <= 125000, 'kết quả rất lớn bị cắt gọn ≤ 120k ký tự (%d)'.replace('%d', len));
}


// ============================================================ 7. GSFacts: đọc hình, kiểm khẳng định, kiểm lời giải
section('7. GSFacts (gs_read_figure / gs_check_facts / gs_check_solution)');
{
  const env = makeEnv();
  const REPORT = 'KẾT QUẢ SOI FACT — 3 khẳng định về hình.\nTổng: ĐÚNG 3.\n✓ ĐÚNG (3):\nright B A C; mid M B C; eq AM = BM';
  let mode = 'ok';
  const page = await openPage(env, TOKEN, c => {
    if (c.op === 'facts_read') return { ok: true, value: { ok: true, version: '4.0', points: 5, names: ['A', 'B', 'C', 'H', 'M'], text: 'GEOMETRY STUDIO · HÌNH ĐANG VẼ · GSFacts 4.0\nGÓC VUÔNG: tại A giữa tia B và tia C\n∠BAC = 90°; AB ⟂ AC', instances: { want: 12, got: 12, refined: true }, ms: 14 } };
    if (c.op === 'facts_check' || c.op === 'facts_solution') {
      const base = { ok: true, total: 3, counts: { 'ĐÚNG': 3 }, accidental: 0, instances: { want: 12, got: 12, refined: true, amp: 0.012, free: 3 }, ms: 9, report: REPORT, notes: [], unparsed: c.op === 'facts_solution' && mode !== 'clean' && mode !== 'partial' ? ['Lưu ý: dòng 4 chưa đọc được'] : [] };
      if (mode === 'partial') return { ok: true, value: { ...base, partial: [{ src: 'AM là trung tuyến', note: 'chỉ đọc được MỘT PHẦN câu này; chưa đọc phần nói về: trung tuyến' }] } };
      if (mode === 'fix') return { ok: true, value: { ...base, counts: { 'ĐÚNG': 2, 'SAI': 1 } } };
      if (mode === 'acc') return { ok: true, value: { ...base, accidental: 1 } };
      if (mode === 'norefine') return { ok: true, value: { ...base, instances: { want: 12, got: 0, refined: false, free: 0 }, notes: ['Hình không có điểm tự do'] } };
      if (mode === 'none') return { ok: true, value: { ...base, total: 0, counts: {}, report: 'Không có khẳng định nào.' } };
      if (mode === 'err') return { ok: true, value: { ok: false, error: 'Cần module hình phẳng với ít nhất 3 điểm có tên.' } };
      if (mode === 'throw') return { ok: false, error: 'Trang này chưa có mô-đun "Soi fact" (GSFacts): cần bản web v9.6 trở lên.' };
      if (mode === 'big') return { ok: true, value: { ...base, report: 'x'.repeat(200000) } };
      return { ok: true, value: base };
    }
    return { ok: true, value: { ok: true } };
  });
  // --- gs_read_figure: báo cáo đi trong khối chữ thô, JSON chỉ có tóm tắt
  let r = await tool(env, TOKEN, 'gs_read_figure', { focus: 'H M', coords: true, instances: 6 }); let j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.ok && j.engine === '4.0' && j.points === 5 && /next text block/.test(j.report) && r.content.length === 2 && /GÓC VUÔNG: tại A/.test(r.content[1].text) && r.content[1].text.includes('∠BAC = 90°; AB ⟂ AC'), 'gs_read_figure: JSON tóm tắt + khối báo cáo THÔ (ký tự ∠ ⟂ nguyên vẹn)');
  const cr = page.calls.at(-1);
  ok(cr.op === 'facts_read' && Array.isArray(cr.args.focus) && cr.args.focus.join() === 'H,M' && cr.args.coords === true && cr.args.instances === 6, 'gs_read_figure → op facts_read, focus chuỗi được tách thành mảng: ' + JSON.stringify(cr.args));
  // --- gs_check_facts: trạng thái
  r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['right B A C', 'mid M B C', 'eq AM = BM'] }); j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.status === 'ALL_VERIFIED' && j.total === 3 && j.counts['ĐÚNG'] === 3 && r.content[1].text === REPORT && /not your reasoning/.test(j.next), 'gs_check_facts: ALL_VERIFIED khi mọi khẳng định ĐÚNG + luôn đúng ở mọi bản vẽ');
  ok(page.calls.at(-1).op === 'facts_check' && page.calls.at(-1).args.claims.length === 3, 'gs_check_facts → op facts_check, claims đủ 3');
  r = await tool(env, TOKEN, 'gs_check_facts', { claims: 'right B A C\nmid M B C\n\neq AM = BM' });
  ok(!r.isError && page.calls.at(-1).args.claims.length === 4 && JSON.parse(r.content[0].text).status === 'ALL_VERIFIED', 'claims là chuỗi nhiều dòng vẫn được nhận (tách dòng)');
  mode = 'fix'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.status === 'FIX_NEEDED' && j.counts['SAI'] === 1 && /Fix EVERY claim/.test(j.next), 'có khẳng định SAI → FIX_NEEDED (cuộc gọi vẫn thành công, không phải lỗi)');
  mode = 'acc'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); j = JSON.parse(r.content[0].text);
  ok(j.status === 'TRUE_ONLY_IN_THIS_DRAWING' && j.accidental === 1, 'ĐÚNG nhưng trùng hợp → TRUE_ONLY_IN_THIS_DRAWING (không bao giờ ALL_VERIFIED)');
  mode = 'norefine'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); j = JSON.parse(r.content[0].text);
  ok(j.status === 'TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE' && j.notes.length === 1, 'không vẽ lại được hình → TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE (không nhận bừa ALL_VERIFIED)');
  mode = 'none'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['x'] }); j = JSON.parse(r.content[0].text);
  ok(j.status === 'NOTHING_CHECKED', 'không đọc được khẳng định nào → NOTHING_CHECKED');
  mode = 'err'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); j = JSON.parse(r.content[0].text);
  ok(r.isError === true && j.ok === false && /ít nhất 3 điểm/.test(j.error) && /gs_help/.test(j.hint), 'lỗi từ trang (chưa đủ điểm) → isError + hint chỉ gs_help facts: ' + r.content[0].text.slice(0, 200));
  mode = 'throw'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); j = JSON.parse(r.content[0].text);
  ok(r.isError === true && j.code === 'PAGE_ERROR' && /v9\.6/.test(j.error), 'trang cũ không có mô-đun Soi fact → isError + PAGE_ERROR nói rõ cần v9.6');
  mode = 'big'; r = await tool(env, TOKEN, 'gs_check_facts', { claims: ['a'] }); const len = r.content.reduce((s, b) => s + (b.text || '').length, 0);
  ok(!r.isError && len <= 125000 && /đã cắt bớt/.test(r.content[1].text), 'báo cáo rất dài bị cắt gọn ≤ 120k ký tự (%d)'.replace('%d', len));
  // --- gs_check_solution
  mode = 'ok'; r = await tool(env, TOKEN, 'gs_check_solution', { text: 'Tam giác ABC vuông tại A. M là trung điểm BC.', instances: 8 }); j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.status === 'READ_PART_VERIFIED_SOME_TEXT_UNREAD' && j.unparsed.length === 1 && page.calls.at(-1).op === 'facts_solution' && page.calls.at(-1).args.text.startsWith('Tam giác') && page.calls.at(-1).args.instances === 8, 'gs_check_solution → op facts_solution; có câu "unparsed" thì KHÔNG được ALL_VERIFIED, danh sách chuyển cho Claude');
  mode = 'partial'; r = await tool(env, TOKEN, 'gs_check_solution', { text: 'AM là trung tuyến.' }); j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.status === 'READ_PART_VERIFIED_SOME_TEXT_UNREAD' && j.partial.length === 1 && /trung tuyến/.test(j.partial[0].note) && /unread|NOT read|partly/i.test(j.next), 'câu đọc MỘT PHẦN (partial) → READ_PART_VERIFIED_SOME_TEXT_UNREAD + partial chuyển cho Claude');
  mode = 'clean'; r = await tool(env, TOKEN, 'gs_check_solution', { text: 'Tam giác ABC vuông tại A.' }); j = JSON.parse(r.content[0].text);
  ok(!r.isError && j.status === 'ALL_VERIFIED' && j.unparsed === undefined && j.partial === undefined, 'đọc trọn + đúng + vẽ lại được → ALL_VERIFIED');
  // --- tài liệu hướng dẫn và lời nhắc
  r = await tool(env, TOKEN, 'gs_help', { topic: 'facts' }); j = JSON.parse(r.content[0].text);
  ok(j.topic === 'facts' && ['ALL_VERIFIED', 'PROTOCOL FOR SOLVING', 'RECIPES', 'WORKED EXAMPLES', 'cycquad', 'harm A B C D', 'THIẾU ĐIỂM', 'Circle(A,6)'].every(k => j.text.includes(k)), 'gs_help facts: có quy trình, bảng cú pháp (sinh từ engine), công thức dựng, ví dụ (%d ký tự)'.replace('%d', j.text.length));
  ok(!/\$\{|undefined|\[object/.test(j.text), 'gs_help facts: không còn ${…}/undefined/[object] trong văn bản');
  r = await tool(env, TOKEN, 'gs_help', { topic: 'quickstart' }); ok(/gs_help "facts"/.test(JSON.parse(r.content[0].text).text), 'quickstart nhắc tới chủ đề facts');
  const d = await rpc(env, TOKEN, 'server/discover'); ok(/GSFacts/.test(d.json.result.instructions) && /ALL_VERIFIED/.test(d.json.result.instructions), 'instructions của máy chủ có đoạn GSFacts (giải/chứng minh)');
  let pr = await rpc(env, TOKEN, 'prompts/list'); ok(pr.json.result.prompts.some(x => x.name === 'giai_hinh_hoc'), 'prompts/list có giai_hinh_hoc');
  pr = await rpc(env, TOKEN, 'prompts/get', { name: 'giai_hinh_hoc', arguments: { de_bai: 'Cho tam giác ABC vuông tại A…' } });
  const ptxt = JSON.stringify(pr.json.result.messages); ok(/Cho tam giác ABC vuông tại A/.test(ptxt) && /gs_check_facts/.test(ptxt) && /ALL_VERIFIED/.test(ptxt), 'prompt giai_hinh_hoc: chèn đề bài + nhắc quy trình kiểm chứng');
  const rs = await rpc(env, TOKEN, 'resources/read', { uri: 'geometry://help/facts' }); ok(rs.json.result.contents[0].text.includes('PROTOCOL FOR SOLVING'), 'resource geometry://help/facts đọc được');
}

// ============================================================ 8. kỹ năng giải hình học: gs_help, prompt, tài nguyên
section('8. kỹ năng giải hình học (gs_help, prompt, tài nguyên)');
{
  const env = makeEnv();
  await openPage(env, TOKEN, null);
  for (const [topic, keys] of [['giai', ['gs_audit_solution', 'gs_ledger', 'blacksquare']], ['trinh_bay', ['blacksquare', 'gs_audit_solution']], ['hang_loat', ['gs_ledger', 'plan', 'gs_audit_solution']], ['mau', ['\\hfill $\\blacksquare$', 'begin{enumerate}']], ['khung', ['\\hfill $\\blacksquare$', 'begin{document}']]]) {
    const r = await tool(env, TOKEN, 'gs_help', { topic }); const j = JSON.parse(r.content[0].text);
    ok(!r.isError && j.topic === topic && keys.every(k => j.text.includes(k)) && !/\$\{|undefined|\[object|\[\[/.test(j.text), `gs_help ${topic}: ${j.text.length} ký tự, đủ mục, không còn [[...]] hay \${…}`);
  }
  let r = await tool(env, TOKEN, 'gs_help', { topic: 'mau' }); let j = JSON.parse(r.content[0].text);
  ok(/dán NGUYÊN VĂN mã TikZ/.test(j.text) && !/\\draw\b/.test(j.text), 'chủ đề mau: TikZ được lược, chỉ còn chỉ dẫn dán nguyên văn mã gs_draw_figure trả về');
  const dsc = (await rpc(env, TOKEN, 'tools/list')).json.result.tools.find(t => t.name === 'gs_help').description;
  ok(/giai/.test(dsc) && /hang_loat/.test(dsc) && /READ FIRST/.test(dsc), 'mô tả gs_help nói rõ chủ đề "giai" phải đọc trước');
  // prompt: giữ 3 cái cũ, thêm chuan_hoa_loi_giai, không ô nhập nào bắt buộc
  let pr = await rpc(env, TOKEN, 'prompts/list'); const names = pr.json.result.prompts.map(x => x.name);
  ok(names.length === 4 && ['giai_hinh_hoc', 'phieu_bai_tap_hinh_hoc', 've_hinh_tu_de_bai', 'chuan_hoa_loi_giai'].every(x => names.includes(x)), 'prompts/list: 3 prompt cũ vẫn còn + chuan_hoa_loi_giai');
  ok(pr.json.result.prompts.every(p => (p.arguments || []).length > 0 && p.arguments.every(a => !a.required)), 'mọi ô nhập của mọi prompt đều KHÔNG bắt buộc (đề có thể nằm trong ảnh/tệp)');
  for (const name of names) { const g = await rpc(env, TOKEN, 'prompts/get', { name, arguments: {} }); const t = JSON.stringify(g.json.result.messages); ok(g.res.status === 200 && t.length > 300 && !/undefined|\[object|\$\{/.test(t), `prompt ${name} chạy được khi KHÔNG điền gì (${t.length} ký tự)`); }
  const g1 = await rpc(env, TOKEN, 'prompts/get', { name: 'giai_hinh_hoc', arguments: {} }); const t1 = JSON.stringify(g1.json.result.messages);
  ok(/gs_help\(topic=\\"giai\\"\)/.test(t1) && /hang_loat/.test(t1) && /gs_audit_solution/.test(t1) && /gs_ledger/.test(t1) && /ảnh\/tệp/.test(t1) && /gs_check_facts/.test(t1) && /ALL_VERIFIED/.test(t1), 'prompt giai_hinh_hoc (ô trống): chỉ thẳng tới giai / hang_loat / audit / ledger và nói đề nằm ở ảnh/tệp');
  const g2 = await rpc(env, TOKEN, 'prompts/get', { name: 'giai_hinh_hoc', arguments: { de_bai: 'Cho tam giác ABC', yeu_cau: 'dùng phương tích' } }); const t2 = JSON.stringify(g2.json.result.messages);
  ok(/Cho tam giác ABC/.test(t2) && /dùng phương tích/.test(t2), 'prompt giai_hinh_hoc: đề bài và yêu cầu riêng được chèn khi có điền');
  const g3 = await rpc(env, TOKEN, 'prompts/get', { name: 'chuan_hoa_loi_giai', arguments: { loi_giai: 'Bước 1. Xét thế hình: M nằm giữa B, C.' } }); const t3 = JSON.stringify(g3.json.result.messages);
  ok(/Bước 1\. Xét thế hình: M nằm giữa B, C\./.test(t3) && /gs_audit_solution/.test(t3) && /ALL_VERIFIED/.test(t3) && /nháp/.test(t3), 'prompt chuan_hoa_loi_giai: chèn lời giải, nhắc kiểm bằng máy + audit + chuyển kiểm chứng sang nháp');
  const g4 = await rpc(env, TOKEN, 'prompts/get', { name: 'phieu_bai_tap_hinh_hoc', arguments: { chu_de: 'Đường tròn, lớp 9', so_bai: '6' } }); const t4 = JSON.stringify(g4.json.result.messages);
  ok(/Đường tròn, lớp 9/.test(t4) && /6 bài/.test(t4) && /worksheet/.test(t4), 'prompt phieu_bai_tap_hinh_hoc: theo chủ đề + số bài khi có điền');
  // tài nguyên
  const rl = await rpc(env, TOKEN, 'resources/list'); const uris = rl.json.result.resources.map(x => x.uri);
  ok(['geometry://skill/giai', 'geometry://skill/trinh_bay', 'geometry://skill/hang_loat', 'geometry://skill/mau', 'geometry://skill/khung', 'geometry://help/facts'].every(u => uris.includes(u)), 'resources/list có các tài nguyên kỹ năng + facts');
  const rm = await rpc(env, TOKEN, 'resources/read', { uri: 'geometry://skill/mau' });
  ok(rm.json.result.contents[0].mimeType === 'text/x-tex' && rm.json.result.contents[0].text.includes('\\blacksquare'), 'resource skill/mau: LaTeX mẫu, mimeType text/x-tex');
  const rg = await rpc(env, TOKEN, 'resources/read', { uri: 'geometry://skill/giai' }); ok(rg.json.result.contents[0].text === (JSON.parse((await tool(env, TOKEN, 'gs_help', { topic: 'giai' })).content[0].text)).text, 'resource skill/giai = gs_help giai (một nguồn)');
  const d = await rpc(env, TOKEN, 'server/discover'); const ins = d.json.result.instructions;
  ok(/gs_help\(topic="giai"\)/.test(ins) && /hang_loat/.test(ins) && /gs_audit_solution/.test(ins) && /gs_ledger/.test(ins) && /GSFacts/.test(ins) && /ALL_VERIFIED/.test(ins) && /blacksquare/.test(ins), 'instructions: dẫn tới giai/hang_loat, nêu quy trình ledger → audit, giữ GSFacts + ALL_VERIFIED');
  ok(d.json.result._meta['io.modelcontextprotocol/serverInfo'].version === '1.1.0', 'phiên bản máy chủ 1.1.0');
}

// ============================================================ 9. sổ ghi nháp + gs_audit_solution + gs_ledger
section('9. sổ ghi nháp, gs_audit_solution, gs_ledger (DO có kho lưu)');
{
  const env = makeEnv({}, { storage: true });
  const GOLD = fs.readFileSync(new URL('./fixtures/mau_bai_IV.tex', import.meta.url), 'utf8');
  const VERBOSE = fs.readFileSync(new URL('./fixtures/bai_IV_dai_dong.tex', import.meta.url), 'utf8');
  const KHUNG = fs.readFileSync(new URL('../skill/giai-hinh-hoc/assets/khung_nhieu_bai.tex', import.meta.url), 'utf8');
  const TINY = String.raw`\documentclass{article}
\usepackage{amsmath,amssymb}
\begin{document}
\noindent\textbf{Đề bài.} Cho tam giác $ABC$ vuông tại $A$, $M$ là trung điểm $BC$. Chứng minh $AM=\frac{BC}{2}$.

\noindent\textbf{Lời giải.} Gọi $N$ là trung điểm $AB$. Khi đó $MN\parallel AC$ nên $MN\perp AB$, suy ra $MN$ là trung trực của $AB$, vậy $MA=MB$. Do đó $AM=\frac{BC}{2}$. \hfill $\blacksquare$
\end{document}`;
  let textMode = 'clean';
  const mk = (claim, verdict = 'ĐÚNG', ok_ = true, extra = {}) => ({ claim, verdict, ok: ok_, ...extra });
  const wrap = (results, extra = {}) => { const bad = results.filter(r => r.ok === false).length, counts = {}; for (const r of results) counts[r.verdict] = (counts[r.verdict] || 0) + 1; return { ok: true, total: results.length, results, counts, accidental: results.filter(r => r.accidental).length, wrong: bad, instances: { want: 12, got: 12, refined: true, amp: 0.01, free: 3 }, report: 'BÁO CÁO GIẢ', notes: [], ms: 6, ...extra }; };
  const page = await openPage(env, TOKEN, c => {
    if (c.op === 'draw_figure') return { ok: true, value: { ok: true, title: c.args.title, built: { commands: c.args.commands.length, ran: c.args.commands.length, failed: 0 }, objects: ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I'], tikz: '\\begin{tikzpicture}\\end{tikzpicture}' } };
    if (c.op === 'run') return { ok: true, value: { ok: true, succeeded: c.args.commands.length, failed: 0, notRun: 0, results: [] } };
    if (c.op === 'facts_read') return { ok: true, value: { ok: true, version: '4.0', points: 8, names: ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I'], text: 'ĐỌC HÌNH GIẢ', instances: { want: 12, got: 12, refined: true }, ms: 5 } };
    if (c.op === 'facts_check') return { ok: true, value: wrap(c.args.claims.filter(x => x.trim() && !/^#/.test(x)).map(x => (/BAD/.test(x) ? mk(x, 'SAI', false, { explain: 'không đúng trên hình' }) : mk(x)))) };
    if (c.op === 'facts_solution') {
      if (textMode === 'throw') return { ok: false, error: 'Trang này chưa có mô-đun "Soi fact" (GSFacts).' };
      const rs = [mk('right B A C'), mk('cyc D F E I'), mk('par L P H I')];
      if (textMode === 'wrong') rs.push(mk('par E Q G C', 'SAI', false, { explain: 'không song song' }));
      if (textMode === 'acc') rs.push(mk('eq AB = AC', 'ĐÚNG', true, { accidental: true }));
      return { ok: true, value: wrap(rs, textMode === 'unread' ? { unparsed: ['Khi đó ta có kết quả.'], partial: [{ src: 'AM là trung tuyến', note: 'một phần' }] } : {}) };
    }
    return { ok: true, value: { ok: true, module: 'plane', objects: 3, engine: { usable: true }, commands: 80, view: {}, export: {} } };
  });
  const CLAIMS = ['right D A B', 'between B D C', 'onray A H D', 'sameside B C | A', 'cquad B D H F', 'angx A B D = A C F', 'cyc D F E I', 'par L P H I', 'sim A B D ~ C B F', 'mid I B C', 'foot D A | B C', 'foot E B | A C'];
  const parse = r => JSON.parse(r.content[0].text);
  const audit = async a => parse(await tool(env, TOKEN, 'gs_audit_solution', a));
  const has = (j, code, list = 'errors') => (j[list] || []).some(e => e.code === code);
  const state = async lab => { const sh = parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' })); return sh.rows.find(x => x.startsWith(lab + ' |')) || ''; };

  // --- 9a. kế hoạch + yêu cầu riêng từng bài (phương pháp) lấy từ sổ
  let r = await tool(env, TOKEN, 'gs_ledger', { action: 'plan', problems: [{ id: 'Bài IV', parts: 3, method: 'phương tích' }, { id: 'Bài V', title: 'mô hình trực tâm' }], global: { grade: 'thcs' } }); let j = parse(r);
  ok(!r.isError && j.ok && j.total === 2 && j.count.chua_lam === 2 && j.next_problem === 'Bài IV' && /gs_draw_figure/.test(j.next) && /Bài IV/.test(j.next), 'gs_ledger plan: 2 bài, đều "chưa làm", bài đầu là Bài IV, lời nhắc quy trình');
  j = await audit({ text: GOLD, bai: 'Bài IV' });
  ok(j.verdict === 'CẦN SỬA' && has(j, 'V_NO_RECORD') && has(j, 'E_METHOD') && /phương tích/.test(j.errors.find(e => e.code === 'E_METHOD').msg), 'audit khi chưa dựng hình: V_NO_RECORD + phương pháp "phương tích" lấy từ kế hoạch (E_METHOD)');
  ok(/cần sửa/.test(await state('Bài IV')), 'sổ: Bài IV chuyển sang "cần sửa" sau audit không đạt');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'plan', problems: [{ id: 'Bài IV', parts: 3, method: '' }] }); j = parse(r);
  ok(j.total === 2, 'plan lần hai chỉ sửa Bài IV (xoá yêu cầu phương pháp), không nhân đôi bài');

  // --- 9b. dựng → đọc → kiểm → audit: máy tự ghi, bài mẫu của thầy phải ĐẠT
  r = await tool(env, TOKEN, 'gs_draw_figure', { title: 'Bài IV', commands: ['A=(2,5)', 'B=(0,0)', 'C=(7,0)', 'D=Foot(A,Line(B,C))'] });
  ok(!r.isError && /(^|\s)dang lam|đang làm/.test(await state('Bài IV')), 'gs_draw_figure → sổ: Bài IV "đang làm"');
  j = await audit({ text: GOLD, bai: 'Bài IV' });
  ok(j.verdict === 'CẦN SỬA' && has(j, 'V_NOT_VERIFIED') && !has(j, 'V_NO_RECORD'), 'đã dựng hình nhưng chưa ALL_VERIFIED → V_NOT_VERIFIED');
  const st = parse(await tool(env, TOKEN, 'gs_status')); ok(st.read_first && /giai/.test(st.read_first) && st.ledger && st.ledger.total === 2 && st.ledger.cur === 'Bài IV', 'gs_status: có read_first (chỉ tới giai) + tóm tắt sổ (cur = bài đang làm)');
  await tool(env, TOKEN, 'gs_read_figure', {});
  r = await tool(env, TOKEN, 'gs_check_facts', { claims: CLAIMS }); j = parse(r); ok(j.status === 'ALL_VERIFIED', 'gs_check_facts: ALL_VERIFIED (12 khẳng định, có thế hình)');
  j = await audit({ text: GOLD, bai: 'Bài IV' });
  ok(j.verdict === 'ĐẠT' && j.errors.length === 0 && j.verification.per_problem[0].claims_verified === 12 && j.text_check && j.text_check.sai === 0 && j.text_check.read === 3, 'AUDIT BÀI MẪU CỦA THẦY: ĐẠT, 12 khẳng định có trong hồ sơ, máy đọc lại văn bản: ' + JSON.stringify(j.text_check));
  const ca = page.calls.filter(c => c.op === 'facts_solution').at(-1);
  ok(ca && /\\widehat\{/.test(ca.args.text) && !/\\goc\{/.test(ca.args.text) && !/tikzpicture/.test(ca.args.text) && /Lời giải/.test(ca.args.text), 'văn bản gửi đi đọc lại: \\goc → \\widehat, không có TikZ, bắt đầu từ lời giải');
  ok(/xong/.test(await state('Bài IV')), 'sổ: Bài IV "xong" sau audit ĐẠT');
  j = await audit({ text: TINY, bai: 'Bài IV' }); ok(j.verdict === 'CẦN SỬA' && has(j, 'E_PARTS') && !has(j, 'V_NOT_VERIFIED'), 'số ý (3) lấy từ kế hoạch: lời giải một ý duy nhất cho Bài IV → E_PARTS (hồ sơ vẫn đủ)');

  // --- 9c. máy đọc lại văn bản: câu sai / trùng hợp / chưa đọc được / trang lỗi
  textMode = 'wrong'; j = await audit({ text: GOLD, bai: 'Bài IV' });
  ok(j.verdict === 'CẦN SỬA' && has(j, 'E_TEXT_CLAIM') && /par E Q G C/.test(j.errors.find(e => e.code === 'E_TEXT_CLAIM').msg), 'máy đọc lại thấy câu SAI trên hình → E_TEXT_CLAIM kèm câu đó');
  textMode = 'acc'; j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'CẦN SỬA' && has(j, 'E_TEXT_ACCIDENTAL'), 'câu chỉ đúng trong hình này → E_TEXT_ACCIDENTAL');
  textMode = 'unread'; j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'ĐẠT' && has(j, 'I_TEXT_UNREAD', 'info') && j.text_check.chua_doc === 1 && j.text_check.doc_mot_phan === 1, 'câu máy chưa đọc / đọc một phần → chỉ nhắc (info), không bắt lỗi');
  textMode = 'throw'; j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'ĐẠT' && has(j, 'I_TEXT_UNAVAILABLE', 'info'), 'trang không đọc lại được (lỗi) → vẫn dựa vào hồ sơ, chỉ nhắc');
  textMode = 'wrong'; const nCalls = page.calls.length; j = await audit({ text: GOLD, bai: 'Bài IV', check_text: false });
  ok(j.verdict === 'ĐẠT' && !j.text_check && page.calls.length === nCalls, 'check_text=false: không gọi trang, không đọc lại (lối thoát cuối cùng)');
  textMode = 'clean';

  // --- 9d. sửa hình sau khi xong → hồ sơ cũ không còn bảo chứng
  await tool(env, TOKEN, 'gs_edit', { actions: [{ action: 'move', name: 'A', x: 3, y: 5 }] });
  ok(/cần sửa/.test(await state('Bài IV')), 'sửa hình của bài đã xong → sổ đổi lại "cần sửa"');
  j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'CẦN SỬA' && has(j, 'V_NOT_VERIFIED'), 'audit sau khi sửa hình: hồ sơ ALL_VERIFIED cũ bị loại, cần kiểm lại');
  await tool(env, TOKEN, 'gs_edit', { actions: [{ action: 'style', names: ['A'], set: { color: '#ff0000' } }] });
  r = await tool(env, TOKEN, 'gs_check_facts', { claims: [...CLAIMS, 'par X BAD'] }); j = parse(r); ok(j.status === 'FIX_NEEDED', 'có khẳng định sai → FIX_NEEDED');
  j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(has(j, 'V_NOT_VERIFIED'), 'FIX_NEEDED không tạo hồ sơ ALL_VERIFIED');
  r = await tool(env, TOKEN, 'gs_check_facts', { claims: CLAIMS }); ok(parse(r).status === 'ALL_VERIFIED', 'kiểm lại đủ → ALL_VERIFIED');
  j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'ĐẠT', 'sau khi kiểm lại: audit ĐẠT (chỉ sửa MÀU không làm mất hồ sơ)');
  j = await audit({ text: GOLD, bai: 'Bài IV', verify: 'off' }); ok(j.verdict === 'ĐẠT' && has(j, 'I_NOT_MACHINE_CHECKED', 'info') && !j.text_check, 'verify="off": không đòi hồ sơ, nhắc nói rõ với thầy là chưa kiểm bằng máy');

  // --- 9e. bản dài dòng cũ: phải CẦN SỬA với nhiều lỗi văn phong
  j = await audit({ text: VERBOSE, bai: 'Bài IV' });
  ok(j.verdict === 'CẦN SỬA' && j.errors.length >= 10 && ['E_SECTION', 'E_CAPTION', 'E_BUOC', 'E_APPENDIX', 'E_MARK', 'E_ENGINE', 'E_BLACKSQUARE'].every(c => has(j, c)), 'audit bản dài dòng cũ (9 trang): CẦN SỬA với ' + j.errors.length + ' nhóm lỗi, gồm section/chú thích/Bước/phụ lục/dấu kiểm/dấu vết máy/thiếu ■');

  // --- 9f. nhiều bài trong một file: từng bài một; bài thiếu hình bị nêu đích danh
  await tool(env, TOKEN, 'gs_draw_figure', { title: 'Bài 1', commands: ['A=(0,0)', 'B=(4,0)', 'C=(1,3)'] });
  await tool(env, TOKEN, 'gs_check_facts', { claims: CLAIMS });
  j = await audit({ text: KHUNG });
  const rec = j.verification.per_problem.map(x => x.bai + ':' + x.claims_verified).join(' ; ');
  ok(j.problems.length === 2 && has(j, 'V_NO_RECORD') && j.errors.filter(e => e.code === 'V_NO_RECORD').every(e => e.bai === 'Bài 2') && !j.errors.some(e => e.bai === 'Bài 1'), 'file 2 bài, mới có hình Bài 1: lỗi hồ sơ chỉ ở Bài 2 (' + rec + ')');
  ok(has(j, 'I_TEXT_SKIP', 'info') && !j.text_check, 'nhiều bài trong một file: bỏ qua bước máy đọc lại văn bản (nhắc audit từng bài)');
  await tool(env, TOKEN, 'gs_draw_figure', { title: 'Bài 2', commands: ['A=(0,0)', 'B=(5,0)', 'C=(2,4)'] });
  await tool(env, TOKEN, 'gs_check_facts', { claims: CLAIMS });
  j = await audit({ text: KHUNG }); ok(j.verdict === 'ĐẠT' && j.problems.length === 2, 'đủ hình đã kiểm cho cả hai bài → ĐẠT: ' + JSON.stringify(j.errors).slice(0, 160));
  const sh = parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' })); ok(sh.count.xong >= 2 && sh.rows.length >= 3 && !sh.volatile, 'gs_ledger show: các bài đã audit ĐẠT là "xong"; kho lưu bền (không phải bộ nhớ tạm)');

  // --- 9g. bản nháp (file nháp): máy tự ghi, có thế hình, lệnh dựng, không phải do AI chép
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'draft', bai: 'Bài IV' }); j = parse(r); const md = r.content[1] ? r.content[1].text : '';
  ok(!r.isError && j.ok && /Nháp kiểm chứng: Bài IV/.test(md) && /Thế hình đã kiểm/.test(md) && /between B D C/.test(md) && /cquad B D H F/.test(md) && /A=\(2,5\)/.test(md) && /KHÔNG đưa vào bài giải/.test(md), 'gs_ledger draft: bản nháp Markdown có lệnh dựng + thế hình đã kiểm (between, cquad…) + lời nhắc không đưa vào bài giải');
  await audit({ text: GOLD, bai: 'Bài IV' }); const md1 = (await tool(env, TOKEN, 'gs_ledger', { action: 'draft', bai: 'Bài IV' })).content[1].text;
  ok(!/GSFacts|✓/.test(GOLD) && /Audit lời giải sạch: ĐẠT/.test(md1) && /Máy đọc lại văn bản: 3 khẳng định/.test(md1), 'bài sạch không có dấu vết máy; nháp ghi lần audit ĐẠT và lần máy đọc lại văn bản');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'note', bai: 'Bài IV', text: 'Chọn hướng đường tròn Euler; bỏ hướng toạ độ (dài).' }); ok(parse(r).ok, 'gs_ledger note');
  const md2 = (await tool(env, TOKEN, 'gs_ledger', { action: 'draft', bai: 'Bài IV' })).content[1].text; ok(/Chọn hướng đường tròn Euler/.test(md2), 'ghi chú xuất hiện trong nháp');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'draft', bai: 'Bài 99' }); ok(r.isError === true, 'draft cho bài chưa có → lỗi rõ ràng (isError)');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'mark', bai: 'Bài V', state: 'xong', why: 'hình không gian, không kiểm bằng máy' }); ok(parse(r).ok && /xong/.test(await state('Bài V')), 'gs_ledger mark: đánh dấu tay kèm lý do');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'mark', bai: 'Bài V', state: 'hoan_thanh' }); ok(r.isError === true, 'mark với trạng thái lạ → lỗi');

  // --- 9h. sổ sống qua lúc Durable Object "ngủ rồi thức" (kho lưu bền) và tách theo mã
  const before = parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' }));
  env._objects.get(TOKEN).wake();
  const after = parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' }));
  ok(after.total === before.total && JSON.stringify(after.rows) === JSON.stringify(before.rows) && after.total >= 3, 'DO thức dậy: sổ còn nguyên (%d bài)'.replace('%d', after.total));
  j = await audit({ text: GOLD, bai: 'Bài IV' }); ok(j.verdict === 'ĐẠT', 'sau khi DO thức dậy: hồ sơ kiểm chứng còn → audit vẫn ĐẠT (không phải làm lại)');
  r = await tool(env, TOKEN2, 'gs_ledger', { action: 'show' }); ok(parse(r).total === 0, 'mã khác có sổ riêng (không lẫn)');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'reset', bai: 'Bài V' }); ok(parse(r).ok && (parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' }))).rows.every(x => !x.startsWith('Bài V |')), 'reset một bài');
  r = await tool(env, TOKEN, 'gs_ledger', { action: 'reset' }); ok(parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' })).total === 0 && (await env._objects.get(TOKEN).ctx.storage.list({ prefix: 'jr:' })).size === 0, 'reset tất cả: sổ trống, kho sạch');
}

// ============================================================ 10. không có kho lưu (chạy thử bằng bộ nhớ) và hình không dựng bằng gs_draw_figure
section('10. sổ tạm trong bộ nhớ, hình dựng bằng gs_run, đọc hình lẻ');
{
  const env = makeEnv();   // KHÔNG có ctx.storage
  const mkr = (claim, verdict = 'ĐÚNG', ok_ = true) => ({ claim, verdict, ok: ok_ });
  const page = await openPage(env, TOKEN, c => {
    if (c.op === 'facts_check') { const rs = c.args.claims.map(x => mkr(x)); return { ok: true, value: { ok: true, total: rs.length, results: rs, counts: { 'ĐÚNG': rs.length }, accidental: 0, wrong: 0, instances: { want: 12, got: 12, refined: true }, report: 'R', notes: [], ms: 3 } }; }
    if (c.op === 'facts_solution') { const rs = [mkr('right B A C')]; return { ok: true, value: { ok: true, total: 1, results: rs, counts: { 'ĐÚNG': 1 }, accidental: 0, wrong: 0, instances: { want: 12, got: 12, refined: true }, report: 'R', notes: [], ms: 3 } }; }
    if (c.op === 'run') return { ok: true, value: { ok: true, succeeded: c.args.commands.length, failed: 0, notRun: 0, results: [] } };
    return { ok: true, value: { ok: true } };
  });
  const parse = r => JSON.parse(r.content[0].text);
  const TINY = String.raw`\documentclass{article}
\usepackage{amsmath,amssymb}
\begin{document}
\noindent\textbf{Đề bài.} Cho tam giác $ABC$ vuông tại $A$, $M$ là trung điểm $BC$. Chứng minh $AM=\frac{BC}{2}$.

\noindent\textbf{Lời giải.} Gọi $N$ là trung điểm $AB$. Khi đó $MN\parallel AC$ nên $MN\perp AB$, suy ra $MN$ là trung trực của $AB$, vậy $MA=MB$. Do đó $AM=\frac{BC}{2}$. \hfill $\blacksquare$
\end{document}`;
  let r = await tool(env, TOKEN, 'gs_audit_solution', { text: TINY }); let j = parse(r);
  ok(j.verdict === 'CẦN SỬA' && j.errors.some(e => e.code === 'V_NO_RECORD'), 'chưa có hình nào: V_NO_RECORD (không lỗi, không treo) khi không có kho lưu');
  await tool(env, TOKEN, 'gs_run', { commands: ['A=(0,0)', 'B=(4,0)', 'C=(0,3)', 'M=Midpoint(B,C)'] });
  await tool(env, TOKEN, 'gs_check_facts', { claims: ['right B A C', 'mid M B C', 'eq AM = BM', 'eq AM = CM', 'cyc A B C M'] });
  j = parse(await tool(env, TOKEN, 'gs_audit_solution', { text: TINY }));
  ok(j.verdict === 'ĐẠT' && j.verification.per_problem[0].claims_verified === 5 && j.text_check && j.text_check.read === 1, 'hình dựng bằng gs_run (không có title) vẫn có hồ sơ "Hình 1"; audit không cần nhãn → ĐẠT');
  const sh = parse(await tool(env, TOKEN, 'gs_ledger', { action: 'show' })); ok(sh.volatile === true && sh.total === 1 && /^Hình 1 \| xong/.test(sh.rows[0]), 'sổ bộ nhớ: đánh dấu volatile, "Hình 1" đã xong');
  // gọi công cụ trang khi trang không nối: hook ghi sổ không được làm hỏng
  const env2 = makeEnv(); r = await tool(env2, TOKEN, 'gs_draw_figure', { title: 'Bài 1', commands: ['A=(0,0)'] }); ok(r.isError && JSON.parse(r.content[0].text).code === 'NO_PAGE', 'không có trang: gs_draw_figure → NO_PAGE (hook ghi sổ không nuốt lỗi)');
  r = await tool(env2, TOKEN, 'gs_audit_solution', { text: TINY, verify: 'off' }); ok(parse(r).verdict === 'ĐẠT', 'không có trang vẫn audit được phần văn phong (verify="off")');
  r = await tool(env2, TOKEN, 'gs_audit_solution', { text: TINY, verify: 'text' }); ok(parse(r).verdict === 'CẦN SỬA' && parse(r).errors.some(e => e.code === 'V_TEXT_UNAVAILABLE'), 'verify="text" mà không có trang → V_TEXT_UNAVAILABLE (không ĐẠT bừa)');
  r = await tool(env2, TOKEN, 'gs_audit_solution', { text: '   ' }); ok(r.isError === true, 'văn bản trống → lỗi rõ ràng');
}

console.log('==== worker (Cloudflare giả lập): %d/%d đạt', n - bad, n);
process.exit(bad ? 1 : 0);
