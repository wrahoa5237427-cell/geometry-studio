/* test_worker.mjs — kiểm tra ĐÚNG tệp worker.js (đường dẫn, Durable Object GsRelay, WebSocket Hibernation) bằng môi trường Cloudflare GIẢ LẬP trên Node.
 *   node test_worker.mjs
 * Giả lập: module "cloudflare:workers", WebSocketPair, WebSocketRequestResponsePair, Response status 101, DurableObjectNamespace (idFromName/get), ctx.getWebSockets().
 * Không thay thế việc thử trên Cloudflare thật, nhưng bắt được lỗi logic/đường dẫn/giao thức trước khi deploy.
 */
import { register } from 'node:module';
import assert from 'node:assert/strict';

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

// ---- Durable Object giả
function makeEnv(extra = {}) {
  const objects = new Map(), env = { ...extra };
  env.GS_RELAY = {
    idFromName: n => ({ name: n }),
    get: id => {
      let o = objects.get(id.name);
      if (!o) {
        const sockets = [];
        const ctx = { getWebSockets: () => sockets.filter(s => s.open), acceptWebSocket: ws => { ws.ctx = ctx; ws.dobj = o.obj; sockets.push(ws); }, setWebSocketAutoResponse: p => { ctx.auto = p; } };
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
  ok(names.length === 16 && names.includes('gs_draw_figure') && names.includes('gs_run') && ['gs_read_figure', 'gs_check_facts', 'gs_check_solution'].every(x => names.includes(x)), 'tools/list: 16 công cụ (13 cũ + 3 GSFacts): ' + names.join(', '));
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

console.log('==== worker (Cloudflare giả lập): %d/%d đạt', n - bad, n);
process.exit(bad ? 1 : 0);
