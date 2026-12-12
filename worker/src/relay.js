/* relay.js — lõi "cầu nối" giữa lệnh MCP của Claude và TRANG Geometry Studio đang mở (qua WebSocket).
 * Không phụ thuộc nền tảng: nhận danh sách socket từ bên ngoài (Durable Object hoặc máy chủ thử trên Node).
 *
 * Giao thức tin nhắn (JSON, một dòng):
 *   trang → máy chủ : {t:'hello', tab, app, ver, module, visible, ua}   khi mở kết nối
 *                      {t:'active', visible, module}                       khi tab được chú ý / đổi module
 *                      {t:'result', id, ok:true, value} | {t:'result', id, ok:false, error}
 *                      'ping' (chuỗi trần; Durable Object tự đáp 'pong' mà không phải thức dậy)
 *   máy chủ → trang : {t:'call', id, op, args}  ·  {t:'bye', why}
 */

export class RelayError extends Error {
  constructor(code, message, hint) { super(message); this.code = code; if (hint) this.hint = hint; }
}

export const NO_PAGE_HINT = 'Ask the user to open their Geometry Studio website, click the link-icon button "Kết nối Claude" in the top bar (next to the theme button) and switch the connection on (green dot). Then retry. / Nhờ thầy/cô mở trang Geometry Studio, bấm nút "Kết nối Claude" (biểu tượng mắt xích) trên thanh đầu trang và bật kết nối (chấm xanh).';

export class RelayCore {
  /** @param {{sockets:()=>any[], now?:()=>number, setTimer?:Function, clearTimer?:Function}} o */
  constructor(o) {
    this.sockets = o.sockets;
    this.now = o.now || Date.now;
    this.setTimer = o.setTimer || ((f, ms) => setTimeout(f, ms));
    this.clearTimer = o.clearTimer || (t => clearTimeout(t));
    this.scale = o.scale > 0 ? o.scale : 1;                // chỉ để thử nghiệm: nhân thời gian chờ (TIMEOUT_SCALE)
    this.pending = new Map();
    this.seq = 0;
  }

  meta(ws) { try { return ws.deserializeAttachment() || null; } catch (e) { return null; } }
  setMeta(ws, m) { try { ws.serializeAttachment(m); } catch (e) { /* bỏ qua */ } }

  /** Các trang đã chào (hello), mới hoạt động nhất đứng đầu. */
  pages() {
    const out = [];
    for (const ws of this.sockets()) { const m = this.meta(ws); if (m && m.hello) out.push({ ws, ...m }); }
    out.sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0));
    return out;
  }
  describe() {
    return this.pages().map(p => ({ tab: p.tab, module: p.module, visible: p.visible, app: p.app, version: p.ver, connectedAt: p.connectedAt, lastActive: p.lastActive }));
  }

  /** Chọn trang đích: trang đang hiện (visible) và mới hoạt động nhất, nếu không có thì trang mới hoạt động nhất. */
  pick() {
    const ps = this.pages();
    return ps.find(p => p.visible) || ps[0] || null;
  }

  onMessage(ws, data) {
    if (typeof data !== 'string') return;
    if (data === 'ping') return;
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    const t = this.now(), prev = this.meta(ws) || {};
    if (m.t === 'hello') {
      this.setMeta(ws, { hello: 1, tab: String(m.tab || '').slice(0, 40), app: String(m.app || '').slice(0, 40), ver: String(m.ver || '').slice(0, 20), module: String(m.module || '').slice(0, 20), visible: m.visible !== false, ua: String(m.ua || '').slice(0, 120), connectedAt: prev.connectedAt || t, lastActive: t });
    } else if (m.t === 'active') {
      this.setMeta(ws, { ...prev, hello: prev.hello || 1, visible: m.visible !== false, module: m.module ? String(m.module).slice(0, 20) : prev.module, lastActive: t });
    } else if (m.t === 'result') {
      const p = this.pending.get(m.id);
      if (!p) return;
      this.pending.delete(m.id); this.clearTimer(p.timer);
      this.setMeta(ws, { ...prev, lastActive: t });
      if (m.ok) p.resolve(m.value); else p.reject(new RelayError('PAGE_ERROR', String(m.error || 'Lỗi không rõ từ trang Geometry Studio')));
    }
  }

  onClose(ws) {
    for (const [id, p] of this.pending) if (p.ws === ws) { this.pending.delete(id); this.clearTimer(p.timer); p.reject(new RelayError('DISCONNECTED', 'Trang Geometry Studio đã ngắt kết nối giữa chừng (đóng tab hoặc mất mạng).', NO_PAGE_HINT)); }
  }

  /** Gọi một thao tác trên trang. Trả giá trị `value` của trang hoặc ném RelayError. */
  call(op, args, opts = {}) {
    const page = this.pick();
    if (!page) return Promise.reject(new RelayError('NO_PAGE', 'Chưa có trang Geometry Studio nào đang kết nối. (No Geometry Studio page is connected.)', NO_PAGE_HINT));
    const id = 'c' + (++this.seq) + '_' + this.now().toString(36), timeoutMs = (opts.timeoutMs || 45000) * this.scale;
    return new Promise((resolve, reject) => {
      const timer = this.setTimer(() => {
        if (this.pending.delete(id)) reject(new RelayError('TIMEOUT', `Trang không trả lời sau ${Math.max(1, Math.round(timeoutMs / 1000))} giây cho thao tác "${op}". Có thể tab đang ở nền, trình duyệt đang bận, hoặc hình quá nặng.`, 'Ask the user to bring the Geometry Studio tab to the front, then retry; or use a lighter level/fewer commands.'));
      }, timeoutMs);
      this.pending.set(id, { ws: page.ws, resolve, reject, timer, op });
      try { page.ws.send(JSON.stringify({ t: 'call', id, op, args: args === undefined ? {} : args })); }
      catch (e) { this.pending.delete(id); this.clearTimer(timer); reject(new RelayError('SEND_FAILED', 'Không gửi được lệnh tới trang: ' + (e && e.message), NO_PAGE_HINT)); }
    });
  }
}
