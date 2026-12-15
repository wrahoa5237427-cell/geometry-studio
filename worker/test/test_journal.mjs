/* test_journal.mjs — bộ kiểm "sổ" tự ghi (src/journal.js): hồ sơ kiểm chứng từng bài, trạng thái, nháp, sổ nhiều bài.
 * Chạy:  node test/test_journal.mjs
 * Trọng tâm: máy tự ghi đúng; bài đã sửa hình thì hồ sơ cũ mất giá trị; ghi sổ hỏng/chạy song song không làm sai; sổ sống qua lúc "thức dậy". */
import { Journal, memStore, wrapStorage, evalVerification, renderDraft, STATES } from '../src/journal.js';

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('  ✗', m); } else console.log('  ✓', m); };
const sec = s => console.log('--- ' + s);
const throws = async (fn, re) => { try { await fn(); return false; } catch (e) { return re ? re.test(String(e.message)) : true; } };
const codes = (r, lvl = 'errors') => r[lvl].map(e => e.code);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// kết quả thô của trang (rút gọn) cho gs_check_facts
const R = (claims, { bad: badSet = [], acc = [] } = {}) => ({ ok: true, total: claims.length, results: claims.map(c => ({ claim: c, verdict: badSet.includes(c) ? 'SAI' : 'ĐÚNG', ok: !badSet.includes(c), explain: badSet.includes(c) ? 'không đúng trên hình' : undefined, accidental: acc.includes(c) || undefined })), instances: { want: 12, got: 12, refined: true }, counts: {}, ms: 3 });
const S = (raw, status) => ({ status: status || (raw.results.every(r => r.ok && !r.accidental) ? 'ALL_VERIFIED' : 'FIX_NEEDED'), total: raw.total, counts: {}, accidental: raw.results.filter(r => r.accidental).length });
const check = (j, claims, o) => { const raw = R(claims, o); return j.checked('claims', {}, raw, S(raw)); };

// ---------------------------------------------------------------- 1. evalVerification (hàm thuần)
sec('1. evalVerification');
{
  let v = evalVerification(null);
  ok(codes(v)[0] === 'V_NO_RECORD' && /gs_draw_figure/.test(v.errors[0].msg) && /verify="off"/.test(v.errors[0].msg), 'không có hồ sơ → V_NO_RECORD, chỉ cách dựng và lối thoát verify="off"');
  const base = { key: 'iv', label: 'Bài IV', changedAt: 1000, readAt: 900, checks: [] };
  v = evalVerification(base); ok(codes(v)[0] === 'V_NOT_VERIFIED' && /gs_check_facts/.test(v.errors[0].msg), 'có hình nhưng chưa kiểm khẳng định nào → V_NOT_VERIFIED');
  v = evalVerification({ ...base, checks: [{ status: 'FIX_NEEDED', total: 9 }] }); ok(codes(v)[0] === 'V_NOT_VERIFIED' && /FIX_NEEDED/.test(v.errors[0].msg) && /9 khẳng định/.test(v.errors[0].msg), 'lần kiểm gần nhất FIX_NEEDED → nêu trạng thái và số khẳng định');
  v = evalVerification({ ...base, checks: [{ status: 'ALL_VERIFIED', total: 12 }], verified: { ts: 999, total: 12, claims: [] } }); ok(codes(v)[0] === 'V_STALE', 'ALL_VERIFIED cũ hơn lần sửa hình cuối → V_STALE');
  v = evalVerification({ ...base, checks: [{ status: 'ALL_VERIFIED', total: 12 }], verified: { ts: 1000, total: 12, claims: [] } }); ok(!v.errors.length && !v.warnings.length && v.claims === 12, 'ALL_VERIFIED mới (cùng lúc hay sau lần sửa) → không lỗi, claims = 12');
  v = evalVerification({ ...base, checks: [{}], verified: { ts: 1500, total: 3, claims: [] } }); ok(codes(v, 'warnings')[0] === 'V_FEW_CLAIMS' && /từ 5/.test(v.warnings[0].msg), 'chỉ 3 khẳng định (bài một ý) → cảnh báo V_FEW_CLAIMS (cần từ 5)');
  v = evalVerification({ ...base, checks: [{}], verified: { ts: 1500, total: 8, claims: [] } }, { parts: 5 }); ok(codes(v, 'warnings')[0] === 'V_FEW_CLAIMS' && /5 ý/.test(v.warnings[0].msg) && /từ 10/.test(v.warnings[0].msg), 'bài 5 ý: cần từ 10 khẳng định, mới có 8 → cảnh báo');
  v = evalVerification({ ...base, checks: [{}], verified: { ts: 1500, total: 8, claims: [] } }, { parts: 3 }); ok(!v.warnings.length, 'bài 3 ý: 8 khẳng định (≥ 6) → không cảnh báo');
  v = evalVerification({ ...base, readAt: 0, checks: [{}], verified: { ts: 1500, total: 9, claims: [] } }); ok(codes(v, 'info').includes('V_NOT_READ') && !v.errors.length, 'chưa gs_read_figure → chỉ nhắc (info), không bắt lỗi');
  v = evalVerification({ ...base, lastBad: [{ claim: 'x' }], checks: [{ status: 'FIX_NEEDED', total: 3 }] }); ok(codes(v, 'info').includes('V_LAST_BAD'), 'còn khẳng định chưa đúng ở lần kiểm gần nhất → info V_LAST_BAD');
}

// ---------------------------------------------------------------- 2. kho lưu
sec('2. kho lưu: memStore, wrapStorage');
{
  const st = memStore(); await st.put('jr:a', { x: [1, 2] }); const a = await st.get('jr:a'); a.x.push(3);
  ok((await st.get('jr:a')).x.length === 2 && st.volatile === true, 'memStore: sao chép khi đọc (sửa bản đọc không đổi kho), đánh dấu volatile');
  await st.put('jr:b', 1); await st.put('zz', 2);
  ok(JSON.stringify((await st.keys('jr:')).sort()) === '["jr:a","jr:b"]', 'memStore.keys(prefix)');
  await st.delete('jr:a'); ok((await st.get('jr:a')) === undefined, 'memStore.delete');
  // kho DO giả
  const m = new Map(); const calls = [];
  const fake = { async get(k) { calls.push('get'); return m.get(k); }, async put(k, v) { calls.push('put'); m.set(k, v); }, async delete(k) { m.delete(k); return true; }, async list({ prefix }) { calls.push('list:' + prefix); return new Map([...m].filter(([k]) => k.startsWith(prefix))); } };
  const w = wrapStorage(fake); await w.put('jr:meta', { v: 1 }); await w.put('other', 1);
  ok((await w.get('jr:meta')).v === 1 && (await w.keys('jr:')).join() === 'jr:meta' && w.volatile === false && calls.includes('list:jr:'), 'wrapStorage: get/put/keys qua list({prefix}), không volatile');
}

// ---------------------------------------------------------------- 3. móc ghi sổ: dựng, sửa, đọc, kiểm, audit
sec('3. móc ghi sổ');
{
  const j = new Journal(memStore());
  await j.drew({ title: 'Bài IV', commands: ['A=(0,0)', 'B=(4,0)', 'C=' + 'x'.repeat(400)] }, { ok: true, objects: ['A', 'B', 'C'] });
  let { fig, key, meta } = await j.figFor('Bài IV');
  ok(key === 'iv' && fig.label === 'Bài IV' && fig.commands.length === 3 && fig.commands[2].length <= 240 && fig.objects === 3 && meta.cur === 'iv', 'drew: khoá "iv", ghi lệnh dựng (cắt 240 ký tự), số đối tượng, cur');
  ok(meta.problems[0].state === 'dang_lam' && meta.problems[0].hasFig === true, 'drew: bài chuyển "đang làm", có hình');
  await j.drew({ title: 'Bài IV', commands: ['D=(1,1)'], clear: false }, { ok: true, objects: ['A', 'B', 'C', 'D'] });
  ({ fig } = await j.figFor('Bài IV')); ok(fig.commands.length === 4 && fig.redraws === 1, 'drew clear:false nối thêm lệnh, đếm số lần vẽ lại');
  await j.drew({ title: 'Bài IV', commands: ['A=(0,0)'] }, { ok: false, error: 'lệnh lỗi' });
  ({ fig } = await j.figFor('Bài IV')); ok(fig.ok === false && fig.lastError === 'lệnh lỗi' && fig.commands.length === 1, 'drew bị lỗi: ghi lỗi, thay lệnh');
  await j.drew({ commands: ['A=(0,0)'] }, { ok: true }); await j.drew({ commands: ['A=(0,0)'] }, { ok: true });
  ({ meta } = await j.figFor('Bài IV')); ok(meta.problems.map(p => p.label).join() === 'Bài IV,Hình 1,Hình 2' && meta.cur === 'hinh2', 'không có title: tự đặt "Hình 1", "Hình 2"');
  ok((await j.figFor('Hình 1')).key === 'hinh1' && (await j.figFor('Hinh 1')).fig.label === 'Hình 1', 'nhãn "Hình 1" / "Hinh 1" cùng một khoá');

  // dựng lại → bỏ hồ sơ đã kiểm
  await j.drew({ title: 'Bài V', commands: ['A=(0,0)', 'B=(3,0)', 'C=(0,4)'] }, { ok: true, objects: ['A', 'B', 'C'] });
  await j.read(); ({ fig } = await j.figFor('Bài V')); ok(fig.readAt > 0, 'read: ghi lúc đọc hình');
  await check(j, ['right B A C', 'between A M B', 'col A M B']); ({ fig } = await j.figFor('Bài V'));
  ok(fig.verified && fig.verified.total === 3 && fig.checks.length === 1 && fig.checks[0].status === 'ALL_VERIFIED', 'checked ALL_VERIFIED: ghi khẳng định đã kiểm');
  await check(j, ['right B A C', 'mid M B C']); ({ fig } = await j.figFor('Bài V'));
  ok(fig.verified.total === 4 && fig.verified.claims.includes('mid M B C') && new Set(fig.verified.claims).size === 4, 'kiểm tiếp lần nữa: hợp các khẳng định (không trùng): 3 + 2 - 1 = 4');
  await check(j, ['par X Y | Z W', 'eq AB = AC'], { bad: ['par X Y | Z W'] }); ({ fig } = await j.figFor('Bài V'));
  ok(fig.verified.total === 4 && fig.lastBad.length === 1 && /par X Y/.test(fig.lastBad[0].claim) && fig.checks.at(-1).status === 'FIX_NEEDED', 'FIX_NEEDED (đoán sai khi khám phá): hồ sơ ALL_VERIFIED cũ vẫn còn, ghi khẳng định sai');
  await check(j, ['eq AB = AC'], { acc: ['eq AB = AC'] }); ({ fig } = await j.figFor('Bài V'));
  ok(fig.lastBad.some(b => /TRÙNG HỢP/.test(b.verdict)), 'khẳng định chỉ đúng do trùng hợp bị ghi là TRÙNG HỢP');
  const nChecks = fig.checks.length;
  await j.checked('claims', {}, { ok: false, error: 'x' }, { status: 'ALL_VERIFIED', total: 1 }); ({ fig } = await j.figFor('Bài V'));
  ok(fig.checks.length === nChecks && fig.verified.total === 4, 'kết quả lỗi từ trang (ok:false) không được ghi');
  const rawS = R(['right B A C']); rawS.wrong = 0; rawS.unparsed = ['câu a', 'câu b']; rawS.partial = [{ src: 'x' }];
  await j.checked('solution', {}, rawS, S(rawS)); ({ fig } = await j.figFor('Bài V'));
  ok(fig.lastText && fig.lastText.unparsed === 2 && fig.lastText.partial === 1 && fig.verified.total === 4, 'checked "solution": ghi lastText, KHÔNG đổi hồ sơ đã kiểm');
  for (let i = 0; i < 9; i++) await check(j, ['eq A' + i + ' = B' + i]); ({ fig } = await j.figFor('Bài V'));
  ok(fig.checks.length === 6, 'giữ tối đa 6 lần kiểm gần nhất');

  // sửa hình: chỉ đổi hình thật mới làm mất hồ sơ
  const edits0 = fig.edits || 0;
  await j.ran('gs_edit', { actions: [{ action: 'style', names: ['A'], set: { color: 'red' } }] }, {}); ({ fig } = await j.figFor('Bài V'));
  ok(!!fig.verified && (fig.edits || 0) === edits0, 'gs_edit chỉ đổi kiểu (màu): hồ sơ còn nguyên');
  await j.ran('gs_optimize', { apply: false }, {}); await j.ran('gs_ui', { action: 'screenshot' }, {}); await j.ran('gs_history', { action: 'list' }, {}); ({ fig } = await j.figFor('Bài V'));
  ok(!!fig.verified && (fig.edits || 0) === edits0, 'gs_optimize không apply, gs_ui chụp, gs_history list: không đổi hồ sơ');
  await j.audited({ key: 'v', label: 'Bài V', verdict: 'ĐẠT', errors: 0, warnings: 1, verify: 'full', claims: 4 }); ({ meta } = await j.figFor('Bài V'));
  let e = meta.problems.find(p => p.key === 'v'); ok(e.state === 'xong' && e.auditVerdict === 'ĐẠT' && e.claims === 4 && !e.why, 'audited ĐẠT → "xong"');
  await j.ran('gs_edit', { actions: [{ action: 'move', name: 'A', x: 1, y: 2 }] }, {}); ({ fig, meta } = await j.figFor('Bài V')); e = meta.problems.find(p => p.key === 'v');
  ok(!fig.verified && e.state === 'can_sua' && /sau khi xong/.test(e.why) && fig.commands.at(-1).startsWith('# gs_edit'), 'di chuyển điểm: mất hồ sơ, bài đã xong → "cần sửa" kèm lý do, lệnh được ghi');
  await check(j, ['right B A C', 'mid M B C', 'col A M B', 'eq AM = BM', 'cyc A B C M']);
  await j.audited({ key: 'v', label: 'Bài V', verdict: 'ĐẠT', errors: 0, warnings: 0, verify: 'off' }); ({ meta } = await j.figFor('Bài V')); e = meta.problems.find(p => p.key === 'v');
  ok(e.state === 'xong' && /verify=off/.test(e.why), 'audited ĐẠT với verify="off" → xong kèm lý do "không kiểm bằng máy"');
  await j.audited({ key: 'v', label: 'Bài V', verdict: 'CẦN SỬA', errors: 2, warnings: 0, verify: 'full', firstError: 'E_BLACKSQUARE: thiếu ■ ở ý a'.repeat(20) }); ({ meta } = await j.figFor('Bài V')); e = meta.problems.find(p => p.key === 'v');
  ok(e.state === 'can_sua' && e.why.length <= 120 && e.auditErrors === 2, 'audited CẦN SỬA → "cần sửa", lý do cắt ngắn');
  await j.ran('gs_history', { action: 'undo' }, {}); ({ fig } = await j.figFor('Bài V')); ok(!fig.verified && fig.commands.at(-1) === '# gs_history undo', 'gs_history undo: đổi hình → mất hồ sơ');
  await j.ran('gs_history', { action: 'new' }, {}); ({ meta } = await j.figFor('Bài V')); ok(meta.cur === null && meta.problems.length >= 3, 'gs_history new: cur = null, sổ giữ nguyên các bài');
  await j.ran('gs_edit', { actions: [{ action: 'move', name: 'A', x: 0, y: 0 }] }, {}); ({ meta } = await j.figFor(null)); ok(meta.cur === null, 'gs_edit khi chưa có hình hiện hành: bỏ qua, không tự tạo hình');
  await j.ran('gs_run', { commands: ['P=(1,1)'] }, {}); ({ meta } = await j.figFor(null)); ok(meta.cur === 'hinh3' && meta.problems.at(-1).label === 'Hình 3', 'gs_run khi chưa có hình hiện hành: tự tạo "Hình 3"');
}

// ---------------------------------------------------------------- 4. an toàn: song song, kho lỗi, sống qua "thức dậy"
sec('4. song song, kho lỗi, thức dậy');
{
  const st = memStore(); const j = new Journal(st);
  await j.drew({ title: 'Bài 1', commands: ['A=(0,0)'] }, { ok: true });
  await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? j.ran('gs_run', { commands: ['P' + i + '=(' + i + ',0)'] }, {}) : j.read())));
  const { fig } = await j.figFor('Bài 1'); ok(fig.edits === 20 && fig.commands.length === 21, '40 móc chạy song song: không mất lần ghi nào (20 lần sửa, 21 lệnh)');
  // kho hỏng: móc không được ném lỗi
  const brk = memStore(); const j2 = new Journal({ ...brk, async put() { throw new Error('kho hỏng'); } });
  let thrown = false; try { await j2.drew({ title: 'Bài 1', commands: [] }, {}); await j2.read(); await j2.ran('gs_run', { commands: ['A=(0,0)'] }, {}); await j2.checked('claims', {}, R(['x']), S(R(['x']))); await j2.audited({ key: '1', verdict: 'ĐẠT' }); } catch (e) { thrown = true; }
  ok(!thrown, 'kho ghi hỏng: mọi móc vẫn trả về bình thường (không làm hỏng công cụ)');
  const j3 = new Journal(memStore()); await j3.drew(null, null); await j3.checked('claims', null, null, null); await j3.audited({}); ok((await j3.meta()).problems.length >= 0, 'đối số rỗng/null: không ném lỗi');
  // "thức dậy": Journal mới trên cùng kho thấy y nguyên
  const j4 = new Journal(st); const f4 = await j4.figFor('Bài 1'); ok(f4.fig.edits === 20 && (await j4.summary()).total === 1, 'Journal mới trên cùng kho (DO thức dậy): thấy đủ dữ liệu');
  // meta sai phiên bản → làm lại từ đầu, không vỡ
  const st5 = memStore(); await st5.put('jr:meta', { v: 99, problems: 'hỏng' }); const j5 = new Journal(st5); ok((await j5.meta()).problems.length === 0 && (await j5.summary()) === null, 'meta phiên bản lạ: coi như sổ trống');
}

// ---------------------------------------------------------------- 5. sổ nhiều bài
sec('5. gs_ledger: plan, show, note, mark, reset');
{
  const j = new Journal(memStore());
  let s = await j.plan({ problems: [{ id: 'Bài 3', method: 'phương tích', parts: 2, title: 'đường tròn' }, { id: 'Bài 1', allow: 'tọa độ; vectơ' }, { label: 'Bài 2', parts: '3' }, { id: '   ' }, {}], global: { method: 'đồng dạng', allow: ['Ceva'], grade: 'thpt', note: 'đề thi thử' } });
  ok(s.total === 3 && s.global.method === 'đồng dạng' && s.global.grade === 'thpt' && s.global.allow[0] === 'Ceva' && s.count.chua_lam === 3 && s.next_problem === 'Bài 3', 'plan: bỏ dòng rỗng, ghi yêu cầu chung, bài đầu theo thứ tự kế hoạch');
  let m = await j.meta(); ok(m.problems.map(p => p.label).join() === 'Bài 3,Bài 1,Bài 2' && m.problems[0].method === 'phương tích' && m.problems[0].parts === 2 && JSON.stringify(m.problems[1].allow) === '["tọa độ","vectơ"]' && m.problems[2].parts === 3, 'plan: giữ thứ tự, tách allow bằng ; , |, parts chấp nhận số dạng chữ');
  s = await j.plan({ problems: [{ id: 'bài 1', method: 'góc nội tiếp' }] }); m = await j.meta();
  ok(s.total === 3 && m.problems[0].label === 'Bài 1' && m.problems[0].method === 'góc nội tiếp' && m.problems[1].label === 'Bài 3', 'plan lần hai: cập nhật bài cũ (không nhân đôi), bài được nêu lên đầu theo thứ tự mới');
  await j.plan({ problems: [{ id: 'Bài 1', method: '' }] }); m = await j.meta(); ok(m.problems.find(p => p.key === '1').method === '', 'method rỗng xoá yêu cầu phương pháp');
  s = await j.mark({ bai: 'Bài 2', state: 'can_sua', why: 'thiếu ý b' }); ok(s.ok && s.state === 'can_sua' && s.next_problem === 'Bài 2', 'mark can_sua: bài cần sửa được ưu tiên là "bài kế tiếp"');
  await j.mark({ bai: 'Bài 2', state: 'xong' }); await j.mark({ bai: 'Bài 1', state: 'dang_lam' }); s = await j.summary(); ok(s.next_problem === 'Bài 1' && s.count.dang_lam === 1 && s.count.xong === 1, 'thứ tự ưu tiên: cần sửa > đang làm > chưa làm');
  ok(await throws(() => j.mark({ bai: 'Bài 2', state: 'hoan_thanh' }), /state phải là/) && await throws(() => j.mark({ state: 'xong' }), /Chưa biết/) && STATES.length === 4, 'mark: trạng thái lạ hoặc thiếu bài → lỗi rõ ràng');
  let sh = await j.show(); ok(sh.rows.length === 3 && /^Bài 1 \| đang làm/.test(sh.rows[0]) && sh.rows[1].startsWith('Bài 3 | chưa làm | pp: phương tích | 2 ý') && /^Bài 2 \| xong/.test(sh.rows[2]) && sh.volatile === true, 'show: mỗi bài một dòng gọn "nhãn | trạng thái | pp | ý ..."');
  ok(await throws(() => j.note({ text: 'x' }), /Chưa biết ghi chú/), 'note không biết bài nào → lỗi hướng dẫn');
  let r = await j.note({ bai: 'Bài 3', text: 'dùng phương tích của A với (O)' }); ok(r.ok && r.notes === 1, 'note cho bài chưa có hình: tạo hồ sơ, không gắn "có hình"');
  r = await j.note({ bai: 'Bài 3', text: 'y'.repeat(900) }); const f3 = await j._fig('3'); ok(r.notes === 2 && f3.notes[1].text.length <= 600 && (await j.meta()).problems.find(p => p.key === '3').hasFig === false, 'note: nối thêm, cắt 600 ký tự');
  r = await j.note({ bai: 'Bài 3', text: 'thay hết', append: false }); ok(r.notes === 1, 'note append:false thay toàn bộ');
  for (let i = 0; i < 50; i++) await j.note({ bai: 'Bài 2', text: 'n' + i }); ok((await j._fig('2')).notes.length === 40 && (await j._fig('2')).notes.at(-1).text === 'n49', 'giữ 40 ghi chú gần nhất');
  const many = Array.from({ length: 350 }, (_, i) => ({ id: 'Bài ' + (i + 10) })); s = await j.plan({ problems: many, reset: true }); ok(s.total === 300 && s.next_problem === 'Bài 10', 'tối đa 300 bài mỗi sổ; reset:true bắt đầu lại');
  ok((await j.reset({ bai: 'Bài 12' })).ok && (await j.summary()).total === 299, 'reset một bài');
  ok((await j.reset({})).reset === 'tất cả' && (await j.summary()) === null && (await j.s.keys('jr:')).length === 0, 'reset tất cả: kho sạch, summary = null');
}

// ---------------------------------------------------------------- 6. bản nháp
sec('6. bản nháp (renderDraft, draft)');
{
  const j = new Journal(memStore());
  ok(await throws(() => j.draft({}), /chưa có hình/), 'draft khi sổ trống → lỗi hướng dẫn');
  await j.plan({ problems: [{ id: 'Bài IV', method: 'phương tích', note: 'đề HSG Hà Nội' }] });
  await j.drew({ title: 'Bài IV', commands: ['A=(2,5)', 'D=Foot(A,Line(B,C))'] }, { ok: true, objects: new Array(8).fill('P') }); await j.read();
  const claims = ['between B D C', 'onray A H D', 'cquad B D H F', 'angx A B D = A C F', 'sameside B C | A', 'cyc D F E I', 'par L P H I', 'mid I B C', 'sim A B D ~ C B F'];
  await check(j, claims);
  await j.note({ bai: 'Bài IV', text: 'chọn đường tròn Euler, bỏ hướng tọa độ' });
  await j.audited({ key: 'iv', label: 'Bài IV', verdict: 'ĐẠT', errors: 0, warnings: 0, verify: 'full', claims: 9 });
  const md = await j.draft({ bai: 'Bài IV' });
  const pos = s => md.indexOf(s);
  ok(/^# Nháp kiểm chứng: Bài IV/.test(md) && /KHÔNG đưa vào bài giải/.test(md) && pos('## Trạng thái') < pos('## Dựng hình') && pos('## Dựng hình') < pos('## Thế hình đã kiểm') && pos('## Thế hình đã kiểm') < pos('## Các khẳng định khác') && pos('## Các khẳng định khác') < pos('## Ghi chú') && pos('## Ghi chú') < pos('## Yêu cầu'), 'đủ mục theo thứ tự: trạng thái, dựng hình, thế hình, khẳng định khác, ghi chú, yêu cầu');
  const cfg = md.slice(pos('## Thế hình đã kiểm'), pos('## Các khẳng định khác')), rest = md.slice(pos('## Các khẳng định khác'), pos('## Ghi chú'));
  ok(['between B D C', 'onray A H D', 'cquad B D H F', 'angx A B D = A C F', 'sameside B C | A'].every(c => cfg.includes(c)) && !/cyc D F E I|par L P H I/.test(cfg) && /cyc D F E I/.test(rest) && /par L P H I/.test(rest) && /mid I B C/.test(rest), 'thế hình (between, onray, cquad, angx, sameside) tách khỏi khẳng định khác');
  ok(/A=\(2,5\)/.test(md) && /8 đối tượng/.test(md) && /9 khẳng định, ALL_VERIFIED/.test(md) && /Audit lời giải sạch: ĐẠT/.test(md) && /chọn đường tròn Euler/.test(md) && /Phương pháp thầy yêu cầu: phương tích/.test(md) && /đề HSG Hà Nội/.test(md), 'nháp có lệnh dựng, số đối tượng, số khẳng định, kết quả audit, ghi chú, yêu cầu của thầy');
  await j.ran('gs_edit', { actions: [{ action: 'move', name: 'A', x: 9, y: 9 }] }, {}); const md2 = await j.draft({ bai: 'Bài IV' });
  ok(/chưa có lần ALL_VERIFIED/.test(md2) && /\(chưa có khẳng định nào về vị trí/.test(md2) === false && !/Thế hình đã kiểm/.test(md2) && /# gs_edit/.test(md2) && /trước lần sửa hình cuối/.test(md2), 'sau khi sửa hình: nháp nói chưa có ALL_VERIFIED, đọc hình đã cũ, ghi lần sửa; không liệt kê thế hình cũ');
  await check(j, ['cyc A B C D', 'par A B | C D', 'eq AB = AC', 'col A B C', 'mid M A B']); const md3 = await j.draft({ bai: 'Bài IV' });
  ok(/\(chưa có khẳng định nào về vị trí/.test(md3) && !/## Thế hình đã kiểm[^#]*\n1\. /.test(md3), 'chỉ có khẳng định tính chất (không có thế hình) → nhắc "chưa có khẳng định nào về vị trí"');
  await check(j, ['tri A B C']); const md3b = await j.draft({ bai: 'Bài IV' }); const cfg3 = md3b.slice(md3b.indexOf('## Thế hình đã kiểm'), md3b.indexOf('## Các khẳng định khác'));
  ok(/1\. tri A B C/.test(cfg3) && !/chưa có khẳng định nào về vị trí/.test(cfg3), 'thêm "tri" (tam giác không suy biến) → xếp vào thế hình');
  await check(j, ['par X Y | Z W'], { bad: ['par X Y | Z W'] }); const md4 = await j.draft({ bai: 'Bài IV' });
  ok(/Lần kiểm gần nhất còn chưa đúng/.test(md4) && /par X Y \| Z W → SAI: không đúng trên hình/.test(md4), 'có khẳng định sai ở lần kiểm cuối: ghi mục "chưa đúng" kèm lý do');
  await j.drew({ title: 'Bài V', commands: ['A=(0,0)'] }, { ok: true }); const all = await j.draft({});
  ok(all.includes('# Nháp kiểm chứng: Bài IV') && all.includes('# Nháp kiểm chứng: Bài V') && all.includes('\n---\n'), 'draft không nêu bài: gộp mọi bài có hình, cách nhau bằng ---');
  ok(await throws(() => j.draft({ bai: 'Bài 99' }), /Không có hồ sơ/), 'draft bài không có hồ sơ → lỗi nêu rõ nhãn phải trùng title');
  ok(typeof renderDraft({ key: 'x', label: 'X', drawnAt: 0, changedAt: 0, checks: [], notes: [], commands: [] }, null) === 'string', 'renderDraft chịu được hồ sơ tối thiểu');
}

console.log('==== journal: %d/%d đạt', n - bad, n);
process.exit(bad ? 1 : 0);
