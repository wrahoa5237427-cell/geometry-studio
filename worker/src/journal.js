/* journal.js — "sổ" tự ghi của Worker cho mỗi phiên (mỗi token).
 *
 * Mục đích (đúng yêu cầu của thầy: giữ nguyên quy trình kiểm chứng, nhưng KHÔNG để nó lọt vào bài giải):
 *   1. Mỗi lần AI dựng hình, đọc hình, kiểm khẳng định (kể cả "xét thế hình"), máy TỰ GHI lại → bản NHÁP kiểm chứng riêng của từng bài.
 *      AI không phải ghi chép, bài giải gửi thầy không phải mang dấu vết đó.
 *   2. gs_audit_solution dựa vào sổ để biết bài nào đã THẬT SỰ được kiểm xong (ALL_VERIFIED SAU lần sửa hình cuối), chứ không tin lời AI.
 *   3. gs_ledger theo dõi nhiều bài một lượt (20 đến 100 bài): bài nào chưa làm, đang làm, xong, cần sửa; chất lượng không phụ thuộc trí nhớ của AI.
 *
 * Lưu trong Durable Object storage (sống qua lúc DO "ngủ"): một khoá cho phần chung `jr:meta`, một khoá cho mỗi hình `jr:fig:<key>`.
 * Mọi thao tác nối tiếp nhau qua một hàng đợi; hàm "hook" KHÔNG BAO GIỜ ném lỗi (ghi sổ hỏng không được làm hỏng công cụ).
 */
import { probKey } from './lint.js';

const MAX_CMD_LINES = 200, MAX_CLAIMS = 300, MAX_CHECKS = 6, MAX_NOTES = 40, MAX_PROBLEMS = 300, NOTE_LEN = 600;
export const STATES = ['chua_lam', 'dang_lam', 'xong', 'can_sua'];
const STATE_VI = { chua_lam: 'chưa làm', dang_lam: 'đang làm', xong: 'xong', can_sua: 'cần sửa' };

/** Kho tạm trong bộ nhớ (kiểm thử, máy chủ Node, hoặc khi không có Durable Object storage). */
export function memStore() {
  const m = new Map();
  return { async get(k) { const v = m.get(k); return v === undefined ? undefined : JSON.parse(v); }, async put(k, v) { m.set(k, JSON.stringify(v)); }, async delete(k) { m.delete(k); }, async keys(prefix) { return [...m.keys()].filter(k => k.startsWith(prefix)); }, volatile: true };
}
/** Bọc DurableObjectStorage của Cloudflare. */
export function wrapStorage(st) {
  return { get: k => st.get(k), put: (k, v) => st.put(k, v), delete: k => st.delete(k), async keys(prefix) { const m = await st.list({ prefix }); return [...m.keys()]; }, volatile: false };
}

const newMeta = () => ({ v: 1, cur: null, untitled: 0, global: { method: '', allow: [], grade: 'thcs', note: '' }, problems: [], updatedAt: 0 });
const hhmm = ts => ts ? new Date(ts).toISOString().slice(11, 16) + 'Z' : '—';
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const VERB_CONFIG = new Set(['order', 'between', 'onseg', 'onray', 'inside', 'sameside', 'segcross', 'quad', 'cquad', 'angx', 'tri']);
const verbOf = c => String(c).trim().split(/\s+/)[0].toLowerCase();

function emptyFig(key, label, now) { return { key, label, drawnAt: now, changedAt: now, readAt: 0, redraws: 0, edits: 0, ok: true, commands: [], checks: [], notes: [] }; }
function entryOf(m, key, label) {
  let e = m.problems.find(p => p.key === key);
  if (!e) { e = { key, label: label || key, state: 'chua_lam', hasFig: false }; m.problems.push(e); if (m.problems.length > MAX_PROBLEMS) m.problems.splice(0, m.problems.length - MAX_PROBLEMS); }
  else if (label && (!e.label || e.label === e.key)) e.label = label;
  return e;
}

/** Đánh giá phần "đã kiểm chứng" của một hồ sơ hình (hàm thuần, kiểm thử được). */
export function evalVerification(fig, { parts = 1 } = {}) {
  const errors = [], warnings = [], info = [];
  if (!fig) { errors.push({ code: 'V_NO_RECORD', msg: 'Chưa có hình nào được dựng cho bài này trong phiên (sổ trống). Dựng hình bằng gs_draw_figure(title=<đúng nhãn bài>), đọc hình (gs_read_figure), kiểm các khẳng định (gs_check_facts) tới khi ALL_VERIFIED rồi mới viết bài sạch. Nếu bài thật sự không kiểm bằng máy được (hình không gian), gọi lại với verify="off" và báo thầy bài này chưa kiểm bằng máy.' }); return { errors, warnings, info, claims: 0 }; }
  const last = fig.checks && fig.checks.length ? fig.checks[fig.checks.length - 1] : null, v = fig.verified;
  if (!v) errors.push({ code: 'V_NOT_VERIFIED', msg: last ? `Chưa có lần kiểm ALL_VERIFIED nào cho hình này (lần gần nhất: ${last.status}, ${last.total || 0} khẳng định). Sửa mọi khẳng định không ĐÚNG và gửi lại TẤT CẢ bằng gs_check_facts.` : 'Chưa gọi gs_check_facts cho hình này: viết các khẳng định của lời giải theo cú pháp gọn (gs_help topic "facts") và kiểm tới khi ALL_VERIFIED.' });
  else if (v.ts < fig.changedAt) errors.push({ code: 'V_STALE', msg: 'Hình đã được sửa hoặc vẽ lại SAU lần ALL_VERIFIED gần nhất: kiểm lại toàn bộ khẳng định bằng gs_check_facts.' });
  else { const need = Math.max(5, 2 * Math.max(1, parts)); if (v.total < need) warnings.push({ code: 'V_FEW_CLAIMS', msg: `Mới kiểm ${v.total} khẳng định cho bài ${parts > 1 ? parts + ' ý' : 'này'} (thường cần từ ${need}): nhớ kiểm cả điều kiện của thế hình (nằm giữa, cùng phía, tia, tứ giác lồi) và từng bước góc/đồng dạng.` }); }
  if (!fig.readAt) info.push({ code: 'V_NOT_READ', msg: 'Chưa gọi gs_read_figure cho hình này (bước khám phá: đọc hình thật thường chỉ ra cách giải ngắn hơn).' });
  if (fig.lastBad && fig.lastBad.length && last && last.status !== 'ALL_VERIFIED') info.push({ code: 'V_LAST_BAD', msg: `Lần kiểm gần nhất còn ${fig.lastBad.length} khẳng định chưa đúng (xem gs_ledger draft).` });
  return { errors, warnings, info, claims: v ? v.total : 0, verifiedAt: v ? v.ts : 0 };
}

export class Journal {
  constructor(store) { this.s = store || memStore(); this._q = Promise.resolve(); }
  get volatile() { return !!this.s.volatile; }
  _lock(fn) { const run = this._q.then(fn); this._q = run.then(() => { }, () => { }); return run; }
  async _meta() { const m = await this.s.get('jr:meta'); return m && m.v === 1 ? m : newMeta(); }
  async _saveMeta(m) { m.updatedAt = Date.now(); await this.s.put('jr:meta', m); }
  async _fig(key) { return key ? ((await this.s.get('jr:fig:' + key)) || null) : null; }
  async _saveFig(f) { f.touchedAt = Date.now(); await this.s.put('jr:fig:' + f.key, f); }

  /* ======================= hook (không bao giờ ném lỗi) ======================= */
  /** Sau gs_draw_figure. */
  drew(args, res) {
    return this._lock(async () => {
      const m = await this._meta(), now = Date.now(); args = args || {};
      let label = args.title ? String(args.title).trim().slice(0, 60) : '', key = label ? probKey(label) : '';
      if (!key) { m.untitled = (m.untitled || 0) + 1; key = 'hinh' + m.untitled; label = 'Hình ' + m.untitled; }
      let f = await this._fig(key);
      if (!f) f = emptyFig(key, label, now); else f.redraws = (f.redraws || 0) + 1;
      const lines = Array.isArray(args.commands) ? args.commands.map(x => clip(x, 240)) : [];
      f.commands = (args.clear === false ? f.commands.concat(lines) : lines).slice(0, MAX_CMD_LINES);
      f.label = label || f.label; f.drawnAt = now; f.changedAt = now; f.ok = !(res && res.ok === false);
      f.objects = res && Array.isArray(res.objects) ? res.objects.length : f.objects;
      f.lastError = f.ok ? undefined : clip((res && res.error) || '', 240);
      delete f.verified; f.lastBad = undefined;
      await this._saveFig(f);
      const e = entryOf(m, key, f.label); e.hasFig = true; if (e.state !== 'dang_lam') e.state = 'dang_lam'; e.why = undefined;
      m.cur = key; await this._saveMeta(m);
    }).catch(() => { });
  }
  /** Sau gs_run / gs_edit / gs_history / gs_optimize(apply) / gs_ui: hình có thể đã đổi. */
  ran(name, args, res) {
    return this._lock(async () => {
      const m = await this._meta(), now = Date.now(); args = args || {};
      if (name === 'gs_history') { if (args.action === 'new') { m.cur = null; await this._saveMeta(m); return; } if (!['undo', 'redo', 'restore', 'delete'].includes(args.action)) return; }
      if (name === 'gs_edit' && !(Array.isArray(args.actions) && args.actions.some(x => x && ['move', 'rename', 'param', 'delete'].includes(x.action)))) return;
      if (name === 'gs_optimize' && !args.apply) return;
      if (name === 'gs_ui' && !['click', 'set', 'type', 'press'].includes(args.action)) return;
      let f = await this._fig(m.cur);
      if (!f) {
        if (name !== 'gs_run') return;
        m.untitled = (m.untitled || 0) + 1; const key = 'hinh' + m.untitled; f = emptyFig(key, 'Hình ' + m.untitled, now);
        const e = entryOf(m, key, f.label); e.hasFig = true; e.state = 'dang_lam'; m.cur = key;
      }
      f.changedAt = now; f.edits = (f.edits || 0) + 1;
      if (name === 'gs_run' && Array.isArray(args.commands)) f.commands = f.commands.concat(args.commands.map(x => clip(x, 240))).slice(0, MAX_CMD_LINES);
      else if (name === 'gs_edit') { for (const a of args.actions) if (a && ['move', 'rename', 'param', 'delete'].includes(a.action)) f.commands.push('# gs_edit ' + clip(JSON.stringify(a), 160)); }
      else f.commands.push('# ' + name + (args.action ? ' ' + args.action : '') + (args.apply ? ' apply' : ''));
      if (f.commands.length > MAX_CMD_LINES) f.commands = f.commands.slice(0, MAX_CMD_LINES);
      delete f.verified;                                                   // hình đổi: các khẳng định đã kiểm không còn bảo chứng
      await this._saveFig(f);
      const e = entryOf(m, f.key, f.label); if (e.state === 'xong') { e.state = 'can_sua'; e.why = 'hình đã bị sửa sau khi xong'; }
      await this._saveMeta(m);
    }).catch(() => { });
  }
  /** Sau gs_read_figure. */
  read() {
    return this._lock(async () => {
      const m = await this._meta(); const f = await this._fig(m.cur); if (!f) return;
      f.readAt = Date.now(); await this._saveFig(f);
    }).catch(() => { });
  }
  /** Sau gs_check_facts (kind "claims") hoặc gs_check_solution (kind "solution"). raw = kết quả thô của trang; shaped = kết quả gọn trả cho Claude. */
  checked(kind, args, raw, shaped) {
    return this._lock(async () => {
      const m = await this._meta(); const f = await this._fig(m.cur); if (!f || !raw || raw.ok === false) return;
      const now = Date.now(), inst = raw.instances || {};
      f.checks.push({ ts: now, kind, status: shaped.status, total: shaped.total || 0, counts: shaped.counts, accidental: shaped.accidental || 0, redraws: inst.got, refined: !!inst.refined });
      if (f.checks.length > MAX_CHECKS) f.checks = f.checks.slice(-MAX_CHECKS);
      const results = Array.isArray(raw.results) ? raw.results : [];
      if (kind === 'claims') {
        if (shaped.status === 'ALL_VERIFIED') {
          const mine = results.map(r => String(r.claim || '').trim()).filter(Boolean);
          const prev = f.verified && f.verified.ts >= f.changedAt ? f.verified.claims : [];
          const union = [...new Set([...prev, ...mine.map(x => clip(x, 200))])].slice(0, MAX_CLAIMS);
          f.verified = { ts: now, total: union.length, claims: union, redraws: inst.got };
          f.lastBad = undefined;
        } else {
          f.lastBad = results.filter(r => r.ok !== true || r.accidental).slice(0, 25).map(r => ({ claim: clip(r.claim, 160), verdict: r.verdict + (r.accidental ? ' (TRÙNG HỢP)' : ''), explain: clip(r.explain, 160) }));
        }
      } else {
        f.lastText = { ts: now, status: shaped.status, total: shaped.total || 0, wrong: (raw.wrong | 0), accidental: shaped.accidental || 0, unparsed: (raw.unparsed || []).length, partial: (raw.partial || []).length };
      }
      await this._saveFig(f);
      const e = entryOf(m, f.key, f.label); if (f.verified) e.claims = f.verified.total; await this._saveMeta(m);
    }).catch(() => { });
  }
  /** Sau gs_audit_solution: ghi kết quả vào hồ sơ và đổi trạng thái bài. info = { key, label, verdict, errors, warnings, verify, textCheck, claims } */
  audited(info) {
    return this._lock(async () => {
      const m = await this._meta(), now = Date.now();
      const e = entryOf(m, info.key, info.label); e.auditedAt = now; e.auditVerdict = info.verdict; e.verified = info.verify; e.auditErrors = info.errors; e.auditWarnings = info.warnings;
      if (info.claims != null) e.claims = info.claims;
      if (info.verdict === 'ĐẠT') { e.state = 'xong'; e.why = info.verify === 'full' ? undefined : (info.verify === 'off' ? 'không kiểm bằng máy (verify=off)' : 'chỉ đọc lại văn bản'); }
      else { e.state = 'can_sua'; e.why = info.firstError ? clip(info.firstError, 120) : undefined; }
      const f = await this._fig(info.key); if (f) { f.lastAudit = { ts: now, verdict: info.verdict, errors: info.errors, warnings: info.warnings, verify: info.verify, text: info.textCheck }; await this._saveFig(f); }
      await this._saveMeta(m);
    }).catch(() => { });
  }

  /* ======================= truy vấn ======================= */
  async figFor(label) { const m = await this._meta(); const key = label ? probKey(label) : m.cur; return { meta: m, key, fig: await this._fig(key), cur: m.cur }; }
  async meta() { return this._meta(); }

  /* ======================= gs_ledger ======================= */
  async plan({ problems = [], global = {}, reset = false } = {}) {
    return this._lock(async () => {
      const m = reset ? newMeta() : await this._meta();
      if (global && typeof global === 'object') {
        if (global.method != null) m.global.method = clip(global.method, 300);
        if (global.allow != null) m.global.allow = (Array.isArray(global.allow) ? global.allow : String(global.allow).split(/[;,|]+/)).map(s => String(s).trim()).filter(Boolean).slice(0, 20);
        if (global.grade === 'thcs' || global.grade === 'thpt') m.global.grade = global.grade;
        if (global.note != null) m.global.note = clip(global.note, 600);
      }
      const added = [];
      for (const p of problems.slice(0, MAX_PROBLEMS)) {
        const label = String(p && (p.id != null ? p.id : p.label) || '').trim().slice(0, 60); if (!label) continue;
        const key = probKey(label); if (!key) continue;
        const e = entryOf(m, key, label);
        if (p.title != null) e.title = clip(p.title, 160);
        if (p.method != null) e.method = clip(p.method, 200);
        if (p.allow != null) e.allow = (Array.isArray(p.allow) ? p.allow : String(p.allow).split(/[;,|]+/)).map(s => String(s).trim()).filter(Boolean).slice(0, 12);
        if (p.parts != null && Number.isInteger(+p.parts)) e.parts = +p.parts;
        if (p.note != null) e.note = clip(p.note, 300);
        added.push(key);
      }
      // sắp theo thứ tự của kế hoạch
      if (added.length) { const rank = new Map(added.map((k, i) => [k, i])); m.problems.sort((a, b) => (rank.has(a.key) ? rank.get(a.key) : 1e9) - (rank.has(b.key) ? rank.get(b.key) : 1e9)); }
      await this._saveMeta(m);
      return this._summaryOf(m);
    });
  }
  _summaryOf(m) {
    const count = { chua_lam: 0, dang_lam: 0, xong: 0, can_sua: 0 };
    for (const p of m.problems) count[p.state] = (count[p.state] || 0) + 1;
    const next = m.problems.find(p => p.state === 'can_sua') || m.problems.find(p => p.state === 'dang_lam') || m.problems.find(p => p.state === 'chua_lam') || null;
    const cur = m.cur ? ((m.problems.find(p => p.key === m.cur) || {}).label || m.cur) : null;
    return { total: m.problems.length, count, cur, global: m.global, next_problem: next ? next.label : null };
  }
  async summary() { const m = await this._meta(); return m.problems.length ? this._summaryOf(m) : null; }
  async show() {
    const m = await this._meta(), s = this._summaryOf(m);
    const rows = m.problems.map(p => [p.label, STATE_VI[p.state] || p.state, p.method ? 'pp: ' + p.method : '', p.parts ? p.parts + ' ý' : '', p.hasFig ? 'hình' : '', p.claims ? p.claims + ' khẳng định' : '', p.auditVerdict ? 'audit ' + p.auditVerdict : '', p.verified && p.verified !== 'full' ? 'kiểm: ' + p.verified : '', p.why || ''].filter(Boolean).join(' | '));
    return { ...s, rows, volatile: this.volatile || undefined };
  }
  async note({ bai, text, append = true } = {}) {
    return this._lock(async () => {
      const m = await this._meta(); const key = bai ? probKey(bai) : m.cur; if (!key) throw Object.assign(new Error('Chưa biết ghi chú cho bài nào: truyền bai, hoặc dựng hình trước.'), { hint: 'gs_ledger {action:"note", bai:"Bài 3", text:"..."}' });
      let f = await this._fig(key);
      if (!f) { f = emptyFig(key, bai || key, Date.now()); const e = entryOf(m, key, bai); e.hasFig = false; f.ok = true; }
      if (!append) f.notes = [];
      f.notes.push({ ts: Date.now(), text: clip(text, NOTE_LEN) }); if (f.notes.length > MAX_NOTES) f.notes = f.notes.slice(-MAX_NOTES);
      await this._saveFig(f); await this._saveMeta(m);
      return { ok: true, bai: f.label, notes: f.notes.length };
    });
  }
  async mark({ bai, state, why } = {}) {
    return this._lock(async () => {
      if (!STATES.includes(state)) throw Object.assign(new Error('state phải là một trong: ' + STATES.join(', ')), {});
      const m = await this._meta(); const key = bai ? probKey(bai) : m.cur; if (!key) throw new Error('Chưa biết đánh dấu bài nào: truyền bai.');
      const e = entryOf(m, key, bai); e.state = state; e.why = why ? clip(why, 160) : undefined; await this._saveMeta(m);
      return { ok: true, bai: e.label, state, ...this._summaryOf(m) };
    });
  }
  async reset({ bai } = {}) {
    return this._lock(async () => {
      if (!bai) { const keys = await this.s.keys('jr:'); for (const k of keys) await this.s.delete(k); return { ok: true, reset: 'tất cả' }; }
      const m = await this._meta(), key = probKey(bai); await this.s.delete('jr:fig:' + key);
      m.problems = m.problems.filter(p => p.key !== key); if (m.cur === key) m.cur = null; await this._saveMeta(m);
      return { ok: true, reset: bai };
    });
  }

  /* ======================= bản nháp (Markdown) ======================= */
  async draft({ bai } = {}) {
    const m = await this._meta();
    const keys = bai ? [probKey(bai)] : m.problems.filter(p => p.hasFig).map(p => p.key);
    if (!keys.length) throw Object.assign(new Error('Sổ chưa có hình nào để làm bản nháp.'), { hint: 'Dựng hình bằng gs_draw_figure(title="Bài n") rồi kiểm khẳng định.' });
    const parts = [];
    for (const k of keys) { const f = await this._fig(k); if (f) parts.push(renderDraft(f, m.problems.find(p => p.key === k))); }
    if (!parts.length) throw Object.assign(new Error('Không có hồ sơ cho ' + (bai || 'phiên này') + '.'), { hint: 'Nhãn bài phải trùng title đã dùng ở gs_draw_figure.' });
    return parts.join('\n\n---\n\n');
  }
}

export function renderDraft(f, entry) {
  const out = [];
  out.push(`# Nháp kiểm chứng: ${f.label}`);
  out.push('_Tệp riêng của AI (máy tự ghi). KHÔNG đưa vào bài giải gửi thầy; ở bài giải chỉ cần lập luận gọn._');
  const last = f.checks && f.checks.length ? f.checks[f.checks.length - 1] : null, v = f.verified;
  out.push('\n## Trạng thái');
  out.push(`- Hình: dựng lúc ${hhmm(f.drawnAt)}${f.objects ? `, ${f.objects} đối tượng` : ''}${f.redraws ? `, vẽ lại ${f.redraws} lần` : ''}${f.edits ? `, sửa ${f.edits} lần` : ''}${f.ok === false ? ', LẦN DỰNG CUỐI BỊ LỖI: ' + (f.lastError || '') : ''}.`);
  out.push(`- Đọc hình (gs_read_figure): ${f.readAt ? 'có, lúc ' + hhmm(f.readAt) + (f.readAt < f.changedAt ? ' (trước lần sửa hình cuối)' : '') : 'chưa'}.`);
  out.push(v ? `- Khẳng định đã kiểm: ${v.total} khẳng định, ALL_VERIFIED lúc ${hhmm(v.ts)}${v.redraws != null ? `, đã so với ${v.redraws} hình vẽ lại` : ''}${v.ts < f.changedAt ? ' (CŨ: hình đã đổi sau đó)' : ''}.` : `- Khẳng định đã kiểm: chưa có lần ALL_VERIFIED${last ? ' (lần gần nhất: ' + last.status + ')' : ''}.`);
  if (f.lastText) out.push(`- Máy đọc lại văn bản: ${f.lastText.total} khẳng định trích ra, ${f.lastText.wrong} chưa đúng, ${f.lastText.accidental} trùng hợp, ${f.lastText.unparsed} câu chưa đọc được, ${f.lastText.partial} đọc một phần (lúc ${hhmm(f.lastText.ts)}).`);
  if (f.lastAudit) out.push(`- Audit lời giải sạch: ${f.lastAudit.verdict} lúc ${hhmm(f.lastAudit.ts)} (${f.lastAudit.errors} lỗi, ${f.lastAudit.warnings} cảnh báo; kiểm: ${f.lastAudit.verify}).`);
  if (f.commands && f.commands.length) { out.push('\n## Dựng hình'); out.push('```'); out.push(f.commands.join('\n')); out.push('```'); }
  if (v && v.claims.length) {
    const cfg = v.claims.filter(c => VERB_CONFIG.has(verbOf(c))), rest = v.claims.filter(c => !VERB_CONFIG.has(verbOf(c)));
    out.push('\n## Thế hình đã kiểm (không viết vào bài giải)'); out.push(cfg.length ? cfg.map((c, i) => `${i + 1}. ${c}`).join('\n') : '(chưa có khẳng định nào về vị trí: between, onray, sameside, cquad, angx…; nếu lời giải dựa vào vị trí điểm, hãy kiểm)');
    out.push('\n## Các khẳng định khác (đều ĐÚNG)'); out.push(rest.map((c, i) => `${i + 1}. ${c}`).join('\n') || '(không có)');
  }
  if (f.lastBad && f.lastBad.length) { out.push('\n## Lần kiểm gần nhất còn chưa đúng'); out.push(f.lastBad.map(b => `- ${b.claim} → ${b.verdict}${b.explain ? ': ' + b.explain : ''}`).join('\n')); }
  if (f.notes && f.notes.length) { out.push('\n## Ghi chú'); out.push(f.notes.map(n => `- [${hhmm(n.ts)}] ${n.text}`).join('\n')); }
  if (entry && (entry.method || entry.note)) { out.push('\n## Yêu cầu'); if (entry.method) out.push('- Phương pháp thầy yêu cầu: ' + entry.method); if (entry.note) out.push('- ' + entry.note); }
  return out.join('\n');
}
