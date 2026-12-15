/* tools.js — các công cụ MCP mà Claude thấy. Phần lớn chỉ chuyển lệnh sang trang (callPage) rồi trả kết quả.
 * Tên công cụ giữ ASCII (gs_*) để mọi phiên bản Claude đều nhận. Mô tả viết bằng tiếng Anh (Claude chọn công cụ chuẩn hơn),
 * nội dung hướng dẫn (gs_help) có tiếng Việt vì lệnh/ nhãn của web là tiếng Việt. */
import { HELP, helpText, TOPICS } from './help.js';
import { auditText } from './lint.js';
import { Journal, evalVerification } from './journal.js';

export const SERVER_INFO = { name: 'geometry-studio', title: 'Geometry Studio', version: '1.1.0' };

export const INSTRUCTIONS = `You control the user's OPEN Geometry Studio page (a Vietnamese plane-geometry editor with a GeoGebra-like command bar that exports TikZ for LaTeX worksheets). Every tool acts on the live page: the teacher watches the figure appear, and each tool call is ONE undo step (Ctrl+Z).
START: call gs_status. If it says no page is connected, tell the user to open Geometry Studio, click the link-icon button "Kết nối Claude" in the top bar (next to the theme button) and switch the connection on. Call gs_help(topic="quickstart") once per conversation before drawing: the command syntax is specific to this app.
HOW TO DRAW: name EVERY intermediate object yourself (A=(0,0); g=Line(B,C); H=Intersect(PerpendicularLine(A,g),g)): nested calls create extra auto-named objects. Names are letters+digits only, no ' or _, and a new name must not be a product of existing names (do not call a line BC when B and C exist). Infinite lines (Line, PerpendicularLine, Tangent...) are drawn across the whole figure: hide helpers (hide / gs_edit) and draw needed strokes with Segment. Build figures by CONSTRUCTION (Midpoint, PerpendicularLine, Intersect, Circle(A,B,C), Tangent...) so the properties of the problem hold exactly. Use only a few free points with simple coordinates, never fake a property with rounded coordinates. Properties and strokes come from the problem statement: do not add strokes the problem does not mention. Do not guess coordinates of derived points.
WORKSHEETS: call gs_draw_figure once per problem (clear -> build -> pose optimizer -> evaluation -> TikZ + preview image). Look at the preview and the evaluation, fix with gs_run / gs_edit if needed, then paste the returned TikZ verbatim into the .tex. The pose optimizer (gs_optimize) only moves free points, orientation, figure size and labels: it never changes the properties or the measures shown on the figure.
SOLVING / PROVING (the teacher's main use): FIRST call gs_help(topic="giai") (the workflow and the house style of a finished solution), then gs_help(topic="facts") for the claim syntax of the fact-checker GSFacts. For SEVERAL problems (a batch: a list, images, files, 20-100 problems) also read gs_help(topic="hang_loat"): EVERY problem gets the same full process, never a thinner one for the later problems, and the method the teacher asked for (e.g. phương tích) is used in every problem. Per problem: gs_ledger plan (once, all problems and the requested method) -> gs_draw_figure(title="Bài n") -> gs_read_figure -> explore for the shortest, prettiest route that uses the REQUESTED method -> gs_check_facts on every assertion INCLUDING the configuration claims (between, onray, sameside, convex quadrilateral...) until status is ALL_VERIFIED -> write the CLEAN solution -> gs_audit_solution until the verdict is ĐẠT. The CLEAN solution reads like a teacher's: short, one \\item per part, every part ends with \\hfill $\\blacksquare$, no "Bước 1", no figure captions, no \\section for "Câu 1", no lemma or configuration remarks, no trace of the machine (no ticks, no GSFacts). The machine records the verification itself in a DRAFT (gs_ledger action "draft"): that is where it belongs, never in the solution sent to the teacher; in the chat say only briefly which problems were machine-checked (say "facts verified", never "proof verified"), which could not be, and which method was used. The engine checks FACTS about the figure (never your reasoning) and only what you write; "true in this drawing only" (TRÙNG HỢP / TRUE_ONLY_IN_THIS_DRAWING) is NOT proof.
Never say a figure is correct without looking at the preview or the evaluation. Prefer short Vietnamese explanations to the teacher.`;

const OBJ = { type: 'object' };
const STR = { type: 'string' };
const NAMES = { type: 'array', items: STR, description: 'Object names, e.g. ["A","B","AB"].' };
const TIKZ_OPTIONS = {
  type: 'object',
  description: 'Temporary export settings (not saved). Keys: wrap ("tikz"=bare tikzpicture, "center", "figure", "standalone"=compilable file, "article"=compilable full doc), size (figure size in cm, used when mode="manual"), mode ("auto"=engine/web picks the size, "manual"), fit(bool), font ("tiny","scriptsize","footnotesize","small","normalsize","large"), lw(line width factor), pt(point size factor), prec(decimals), engine ("pdflatex"|"xelatex"), tfont("cm"|"times"), cap(caption), lab(label), theme ("mau"|"den"|"sgk"), axes(0|1), grid("none"|"li"|"dot"), docpt("10"|"11"|"12" = document font size, default 12), place ("center"|"side"|"pair"|"wide" = where the figure sits on the page), slotW(cm, for place="side"), engLab(0|1 engine label placement), engSize(0|1 engine picks the size).',
  additionalProperties: true,
};
const OPT_OPTS = {
  type: 'object',
  description: 'Pose optimizer options.',
  properties: {
    level: { type: 'string', enum: ['quick', 'full'], description: 'Search effort: quick (default, a few seconds) or full (slower and more thorough; use when quick leaves defects).' },
    shape: { type: 'boolean', description: 'Allow moving free points (default true). false = keep the shape, only orientation/size/labels.' },
    freeRotate: { type: 'boolean', description: 'Allow free rotation of the whole figure (default false: keep the base roughly horizontal, +-6 degrees).' },
    keepMeasures: { type: 'boolean', description: 'Keep every displayed angle/length/area value unchanged (default true).' },
    fixed: { type: 'array', items: STR, description: 'Names of free points that must not move.' },
    place: { type: 'string', enum: ['center', 'side', 'pair', 'wide'] },
    slotW: { type: 'number', description: 'Slot width in cm for place="side".' },
  },
  additionalProperties: false,
};
const STYLE_SET = {
  type: 'object',
  description: 'Style properties to set. color/fillColor: "#rrggbb" or a basic color name. width: 0.5-7. dash: "solid"|"dashed"|"long-dashed"|"dotted"|"dashdot"|"auto". fill: 0-0.8 (polygons, circles). pointSize: 2-9. pointShape: "circle"|"square"|"diamond"|"cross"|"plus". pointFill: "auto"|"solid"|"hollow". role: "de"(problem)|"them"(extra construction, thin dashed)|"kq"(result, red)|"nhan"(emphasis). label: {text, show, shift:[dx,dy], dir:degrees}. ticks: 0-3 equal-length marks on segments. angleStyle: "int"|"ccw"|"ref". arcs: 1-3. visible: bool. condition: text. projection: "none"|"x"|"y"|"xy".',
  additionalProperties: true,
};

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WR = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const DS = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };
const WRI = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/* Sổ tự ghi (journal.js): mỗi phiên một sổ; nếu nơi dựng MCP không đưa sổ vào thì lập một sổ tạm trong bộ nhớ. */
const J = ctx => ctx.journal || (ctx.journal = new Journal());
const trunc = (a, n) => (a.length > n ? a.slice(0, n) : a);

/* ---------- GSFacts: biến kết quả của trang thành phản hồi gọn cho Claude ---------- */
const FACTS_NEXT = {
  NOTHING_CHECKED: 'No claim could be read. Write claims in the compact syntax (gs_help topic "facts") and resend.',
  FIX_NEEDED: 'Fix EVERY claim that is not ĐÚNG (see the report: a false claim means your statement or the vertex order is wrong; never bend the figure to make a false claim true unless the figure violates a GIVEN of the problem), then resend ALL claims.',
  TRUE_ONLY_IN_THIS_DRAWING: 'Some claims hold only in this drawing (coincidence). If one is a GIVEN of the problem, rebuild the figure so the given comes from a construction (Midpoint, PerpendicularLine + Point(line), Circle + Point(circle), Intersect...) and check again; if it is a CONCLUSION you intend to prove, it is NOT a fact of the configuration: do not use it.',
  TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE: 'Every claim is true here but the figure could not be re-drawn in other positions (see notes: no free point, or the figure is too rigid), so coincidences cannot be excluded. Say so honestly; if possible make the figure by construction with free points and check again.',
  ALL_VERIFIED: 'Every claim is true in the figure and in the re-drawn copies. That verifies the FACTS only, not your reasoning: keep the chain of reasons in the final solution.',
  READ_PART_VERIFIED_SOME_TEXT_UNREAD: 'Every claim the reader could extract is verified, but some statements were NOT read or only partly read (see "unparsed" / "partial"). Rewrite them as claims for gs_check_facts, or state in the answer that they are not machine-checked.',
};
function factsStatus(v) {
  const c = v.counts || {}, total = v.total || 0, good = c['ĐÚNG'] || 0, acc = v.accidental || 0, refined = !!(v.instances && v.instances.refined);
  if (!total) return 'NOTHING_CHECKED';
  if (good < total) return 'FIX_NEEDED';
  if (acc > 0) return 'TRUE_ONLY_IN_THIS_DRAWING';
  if (!refined) return 'TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE';
  if ((v.unparsed && v.unparsed.length) || (v.partial && v.partial.length)) return 'READ_PART_VERIFIED_SOME_TEXT_UNREAD';
  return 'ALL_VERIFIED';
}
const factsFail = v => {
  const msg = (v && v.error) || 'GSFacts failed';
  const hint = /khẳng định/.test(msg) ? 'Send at least one claim, one per array element, in the compact syntax: gs_help(topic="facts").'
    : /điểm/.test(msg) ? 'The figure needs at least 3 visible points with capital-letter names (plane module): build it first with gs_run / gs_draw_figure; see gs_help(topic="facts").'
      : 'Check gs_status (facts.available, plane module) and the syntax: gs_help(topic="facts").';
  return Object.assign(new Error(msg), { hint });
};
function normFactsArgs(a) {
  a = a || {};
  const o = { ...a };
  if (typeof o.claims === 'string') o.claims = o.claims.split(/\r?\n/);          // lenient: một chuỗi nhiều dòng
  if (typeof o.focus === 'string') o.focus = o.focus.split(/[\s,;]+/).filter(Boolean);
  return o;
}
function factsRead(v) {
  if (!v || v.ok === false) throw factsFail(v);
  return { ok: true, engine: v.version, points: v.points, names: v.names, hidden: v.hidden && v.hidden.length ? v.hidden : undefined, skipped: v.skipped && v.skipped.length ? v.skipped : undefined, circles: v.circles && v.circles.length ? v.circles : undefined, instances: v.instances, ms: v.ms, report: v.text,
    next: 'These are FACTS about the drawing, not a solution. Compare with the problem (every given must appear as a true fact), then reason, then verify each assertion with gs_check_facts.' };
}
function factsCheck(v) {
  if (!v || v.ok === false) throw factsFail(v);
  const status = factsStatus(v);
  return { ok: true, status, total: v.total, counts: v.counts, accidental: v.accidental || 0, instances: v.instances, notes: v.notes && v.notes.length ? v.notes : undefined, unparsed: v.unparsed && v.unparsed.length ? v.unparsed : undefined, partial: v.partial && v.partial.length ? v.partial : undefined, warning: v.warning || undefined, ms: v.ms, next: FACTS_NEXT[status], report: v.report };
}

/* ---------- gs_audit_solution: kiểm lời giải SẠCH (văn phong + phương pháp + hồ sơ kiểm chứng của máy) ---------- */
const toInt = v => (Number.isInteger(v) ? v : (/^\d{1,3}$/.test(String(v == null ? '' : v).trim()) ? +String(v).trim() : 0));
const strList = v => (Array.isArray(v) ? v : (v == null || v === '' ? [] : String(v).split(/[;,|]+/))).map(x => String(x).trim()).filter(Boolean);
const clipS = (x, n) => { x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return x.length > n ? x.slice(0, n - 1) + '…' : x; };

async function auditSolution(args, ctx) {
  const j = J(ctx), text = String(args.text == null ? '' : args.text);
  if (!text.trim()) throw Object.assign(new Error('text is empty'), { hint: 'Send the WHOLE clean solution (LaTeX) in "text".' });
  const verify = ['full', 'text', 'off'].includes(args.verify) ? args.verify : 'full';
  const meta = await j.meta(), g = meta.global || {};
  const per = key => { const e = meta.problems.find(p => p.key === key); return e ? { method: e.method, allow: e.allow, parts: e.parts } : null; };   // yêu cầu riêng của từng bài (gs_ledger plan)
  const a = auditText(text, { bai: args.bai || null, statement: args.statement, grade: args.grade || g.grade, parts: toInt(args.parts), method: [g.method, args.method].filter(Boolean).join(' ; '), allow: [...strList(g.allow), ...strList(args.allow)], per });
  const errors = a.errors.slice(), warnings = a.warnings.slice(), info = a.info.slice();
  const known = meta.problems.filter(x => x.hasFig).map(x => x.label);
  const single = a.problems.length === 1, records = [];
  const tag = bai => (bai ? { bai } : {});

  /* 1) hồ sơ kiểm chứng của máy: hình của TỪNG bài đã ALL_VERIFIED sau lần sửa hình cuối chưa */
  for (const p of a.problems) {
    const label = p.label || args.bai || null;
    const { fig, key } = await j.figFor(label);
    const rec = { bai: label || (fig && fig.label) || null, key: key || null, claims: 0 };
    records.push(rec);
    if (verify === 'full') {
      const ev = evalVerification(fig, { parts: Math.max(p.parts || 0, 1) });
      for (const e of ev.errors) errors.push({ ...e, ...tag(rec.bai), msg: e.code === 'V_NO_RECORD' && known.length ? e.msg + ' Hình đã có trong phiên (nhãn): ' + known.join(', ') + '. Nhãn bài phải trùng với title đã dùng ở gs_draw_figure.' : e.msg });
      for (const e of ev.warnings) warnings.push({ ...e, ...tag(rec.bai) });
      for (const e of ev.info) info.push({ ...e, ...tag(rec.bai) });
      rec.claims = ev.claims;
    } else if (verify === 'off') {
      info.push({ code: 'I_NOT_MACHINE_CHECKED', ...tag(rec.bai), msg: 'verify="off": bài này KHÔNG được máy kiểm. Nói rõ với thầy trong khung chat; bạn vẫn phải tự rà từng bước của lời giải.' });
    }
  }

  /* 2) máy ĐỌC LẠI chính văn bản sạch trên hình đang hiện (chỉ khi một bài, và hình của bài đó đang ở trên trang) */
  let textCheck = null;
  if (verify !== 'off' && args.check_text !== false) {
    if (!single) info.push({ code: 'I_TEXT_SKIP', msg: 'Văn bản có nhiều bài nên chưa đọc lại từng câu trên hình (trang chỉ giữ hình của một bài). Muốn máy đọc lại: gọi gs_audit_solution cho TỪNG bài ngay sau khi kiểm xong hình của bài đó.' });
    else {
      const p = a.problems[0], rec = records[0], { fig, cur } = await j.figFor(p.label || args.bai || null);
      const sol = String(p.solutionText || '').replace(/\\goc\s*\{/g, '\\widehat{');          // trình đọc của trang chưa biết macro \goc
      const onPage = verify === 'text' || (fig && cur === fig.key);
      if (!onPage) info.push({ code: 'I_TEXT_SKIP', ...tag(rec.bai), msg: 'Hình của bài này không phải hình đang hiện trên trang nên chưa đọc lại văn bản. Nếu muốn, dựng lại hình bài này (gs_draw_figure cùng title) rồi audit lại.' });
      else if (sol.replace(/\s+/g, '').length < 20) info.push({ code: 'I_TEXT_SKIP', msg: 'Phần lời giải quá ngắn hoặc không thấy mốc "Lời giải": chưa đọc lại văn bản.' });
      else if (sol.length > 60000) info.push({ code: 'I_TEXT_SKIP', msg: 'Lời giải dài hơn 60000 ký tự: chưa đọc lại văn bản (audit từng bài).' });
      else {
        try {
          const raw = await ctx.callPage('facts_solution', { text: sol, max_chars: 3000 }, { timeoutMs: 65000 });
          const shaped = factsCheck(raw);
          await j.checked('solution', {}, raw, shaped);
          const rs = Array.isArray(raw.results) ? raw.results : [];
          const bad = rs.filter(r => r.ok === false), acc = rs.filter(r => r.accidental), unk = rs.filter(r => r.ok == null);
          const unparsed = Array.isArray(raw.unparsed) ? raw.unparsed : [], partial = Array.isArray(raw.partial) ? raw.partial : [];
          textCheck = { read: rs.length, dung: rs.filter(r => r.ok === true && !r.accidental).length, sai: bad.length, trung_hop: acc.length, chua_kiem_duoc: unk.length, chua_doc: unparsed.length, doc_mot_phan: partial.length, ms: raw.ms };
          if (bad.length) errors.push({ code: 'E_TEXT_CLAIM', ...tag(rec.bai), msg: `Máy đọc lại lời giải trên hình và thấy ${bad.length} câu SAI: ` + bad.slice(0, 8).map(r => `«${clipS(r.claim, 90)}» → ${r.verdict}${r.explain ? ' (' + clipS(r.explain, 110) + ')' : ''}`).join(' ; ') + '. Nếu câu đúng mà máy đọc nhầm (tên điểm, thứ tự đỉnh), viết lại câu cho rõ; nếu câu sai thật, sửa lập luận. Chỉ khi chắc máy đọc nhầm mới gọi lại với check_text=false và báo thầy.' });
          if (acc.length) errors.push({ code: 'E_TEXT_ACCIDENTAL', ...tag(rec.bai), msg: `${acc.length} câu trong lời giải chỉ đúng trong hình này (trùng hợp), chưa phải tính chất của thế hình: ` + acc.slice(0, 6).map(r => `«${clipS(r.claim, 90)}»`).join(' ; ') + '. Đừng dùng chúng làm căn cứ.' });
          if (unk.length || unparsed.length || partial.length) info.push({ code: 'I_TEXT_UNREAD', ...tag(rec.bai), msg: `Máy chưa đọc/chưa kiểm được ${unk.length + unparsed.length + partial.length} câu (chưa đọc ${unparsed.length}, đọc một phần ${partial.length}, không kiểm được ${unk.length}); bạn tự kiểm các câu đó.` + (unparsed.length ? ' Ví dụ: ' + unparsed.slice(0, 3).map(u => '«' + clipS(u, 100) + '»').join(' ; ') : '') });
          if (!rs.length && verify === 'text') errors.push({ code: 'V_TEXT_EMPTY', ...tag(rec.bai), msg: 'Máy không trích được câu nào từ lời giải nên chưa kiểm được gì: dựng hình rồi kiểm các khẳng định bằng gs_check_facts (verify mặc định), hoặc dùng verify="off" và báo thầy bài này chưa kiểm bằng máy.' });
        } catch (e) {
          if (verify === 'text') errors.push({ code: 'V_TEXT_UNAVAILABLE', ...tag(rec.bai), msg: 'Không đọc lại được văn bản trên hình (' + clipS(e.message, 160) + '). Mở trang và dựng hình trước, hoặc dùng verify="off" và báo thầy bài này chưa kiểm bằng máy.' });
          else info.push({ code: 'I_TEXT_UNAVAILABLE', ...tag(rec.bai), msg: 'Chưa đọc lại được văn bản trên hình (' + clipS(e.message, 160) + '). Hồ sơ kiểm chứng vẫn được dùng.' });
        }
      }
    }
  }

  /* 3) ghi kết quả vào sổ (trạng thái từng bài), rồi trả lời */
  const verdict = errors.length ? 'CẦN SỬA' : 'ĐẠT';
  for (const rec of records) {
    if (!rec.key) continue;
    const mine = e => !e.bai || e.bai === rec.bai, es = errors.filter(mine), ws = warnings.filter(mine);
    await j.audited({ key: rec.key, label: rec.bai, verdict: es.length ? 'CẦN SỬA' : 'ĐẠT', errors: es.length, warnings: ws.length, verify, textCheck: textCheck ? (textCheck.sai || textCheck.trung_hop ? 'có câu sai' : 'ĐÚNG hết') : undefined, claims: rec.claims || undefined, firstError: es[0] && es[0].msg });
  }
  const next = verdict === 'ĐẠT'
    ? 'ĐẠT. Hand over exactly this text as the solution (it must stay clean: no trace of the machine in it). Tell the teacher in ONE line in the chat which facts were machine-checked' + (verify === 'off' ? ' (this problem was NOT machine-checked: say so)' : '') + '. The verification stays in the draft: gs_ledger {action:"draft"}.' + (warnings.length ? ' Read the warnings: the cheap ones are worth fixing, they make the solution look less like a teacher\'s.' : '')
    : 'CẦN SỬA. Fix every item in "errors", then call gs_audit_solution again with the COMPLETE new text. Errors named V_* concern the verification record: fix them with gs_draw_figure / gs_check_facts (editing the text cannot fix them). Do not hand the solution to the teacher while the verdict is CẦN SỬA.';
  return {
    verdict, bai: a.problems.map(p => p.label || args.bai || undefined).filter(Boolean), errors: trunc(errors, 40), ...(errors.length > 40 ? { errors_more: errors.length - 40 } : {}), warnings: trunc(warnings, 25), info: trunc(info, 15), stats: a.stats,
    problems: a.problems.map(p => ({ bai: p.label || args.bai || undefined, parts: p.parts, items: p.items, words: p.words, has_solution: p.hasSolution, has_statement: p.hasStatement })),
    verification: { mode: verify, per_problem: records.map(r => ({ bai: r.bai || undefined, claims_verified: r.claims })) }, ...(textCheck ? { text_check: textCheck } : {}), next,
  };
}

/* ---------- gs_ledger ---------- */
async function ledgerRun(args, ctx) {
  const j = J(ctx), act = args.action;
  if (act === 'plan') {
    const r = await j.plan({ problems: Array.isArray(args.problems) ? args.problems : [], global: args.global, reset: !!args.reset });
    return { ok: true, ...r, next: r.total ? `Planned ${r.total} problem(s). Work through them IN ORDER, each with the same full process (gs_draw_figure title = the id -> gs_read_figure -> gs_check_facts to ALL_VERIFIED -> clean solution -> gs_audit_solution to ĐẠT). Start with ${r.next_problem}. gs_ledger {action:"show"} lists what is left.` : 'No problem registered: send problems:[{id:"Bài 1", method?, parts?}].' };
  }
  if (act === 'show') { const r = await j.show(); return { ok: true, ...r, next: r.total ? (r.next_problem ? `Next: ${r.next_problem}.` : 'Every problem is xong.') : 'The ledger is empty: register the problems with action "plan".' }; }
  if (act === 'note') return await j.note({ bai: args.bai, text: String(args.text == null ? '' : args.text), append: args.append !== false });
  if (act === 'mark') return await j.mark({ bai: args.bai, state: args.state, why: args.why });
  if (act === 'reset') return await j.reset({ bai: args.bai });
  if (act === 'draft') {
    const md = await j.draft({ bai: args.bai });
    return { ok: true, bai: args.bai || 'all', report: md, next: 'This is the DRAFT: the verification record the machine wrote by itself (construction, configuration facts, verified claims). It is NOT part of the solution. Keep it for yourself; give it to the teacher only if they ask for it (as a separate message or file), never inside the solution file.' };
  }
  throw Object.assign(new Error('Unknown action: ' + act), { hint: 'action is one of plan, show, note, mark, draft, reset.' });
}

export function makeTools() {
  const page = (op, timeoutMs) => (args, ctx) => ctx.callPage(op, args, { timeoutMs });
  /* như page(), nhưng sau khi trang trả lời thì ghi vào sổ (ghi hỏng không làm hỏng công cụ) */
  const pageJ = (op, timeoutMs, after) => async (args, ctx) => {
    const res = await ctx.callPage(op, args, { timeoutMs });
    try { await after(J(ctx), args || {}, res); } catch (e) { /* bỏ qua */ }
    return res;
  };
  return [
    {
      name: 'gs_status', title: 'Connection and page status', annotations: RO,
      description: 'Check whether the user\'s Geometry Studio page is connected and get its current state: module (plane/space/table), object count, undo availability, engine availability, export settings. Call this first. If nothing is connected the result says so (it is not an error) and what to ask the user.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      async run(args, ctx) {
        const pages = ctx.pages();
        const first = { read_first: 'To SOLVE or PROVE a problem: call gs_help(topic="giai") FIRST (workflow + house style of the solution); for a batch of problems also gs_help(topic="hang_loat").' };
        const led = await J(ctx).summary().catch(() => null);
        const ledger = led ? { ledger: led } : {};
        if (!pages.length) return { connected: false, ...first, ...ledger, message: 'No Geometry Studio page is connected right now.', hint: 'Ask the user to open their Geometry Studio website, click the link-icon button "Kết nối Claude" in the top bar (next to the theme button) and switch the connection on (green dot). / Nhờ thầy/cô mở trang Geometry Studio, bấm nút Claude và bật kết nối.' };
        try { const st = await ctx.callPage('status', {}, { timeoutMs: 15000 }); return { connected: true, pages: pages.length, ...st, ...first, ...ledger }; }
        catch (e) { return { connected: true, pages: pages.length, pageReply: false, ...first, ...ledger, message: 'A page is connected but did not answer: ' + e.message, hint: e.hint }; }
      },
    },
    {
      name: 'gs_help', title: 'Command and workflow reference', annotations: RO,
      description: 'Reference for THIS app (read once before drawing). Topics: ' + TOPICS.join(', ') + '. "giai" = READ FIRST when asked to SOLVE or PROVE: the workflow and the house style of a finished solution (written like a teacher: short, \\hfill $\\blacksquare$ per part, no clutter); "trinh_bay" = detailed writing rules; "hang_loat" = how to do a BATCH of 5-100 problems with the same quality for each; "mau" = the gold sample solution (LaTeX); "khung" = skeleton .tex for several problems; "quickstart" = the essentials and golden rules; "commands" = full command list with syntax; "styles" = how to colour/dash/label; "tikz" = export options; "engine" = pose optimizer, evaluation, lint; "worksheet" = recipe for worksheets with many figures; "examples" = tested command sets for common problems; "facts" = SOLVING/PROVING protocol with the GSFacts fact-checker (claim syntax, verdicts, construction recipes); "limits" = what the page cannot do.',
      inputSchema: { type: 'object', properties: { topic: { type: 'string', enum: TOPICS, description: 'Default "quickstart".' } }, additionalProperties: false },
      async run(args) { return { topic: args.topic || 'quickstart', text: helpText(args.topic || 'quickstart') }; },
    },
    {
      name: 'gs_run', title: 'Run command lines', annotations: WR,
      description: 'Type command lines into the app\'s command bar exactly like a person (GeoGebra-like: A=(0,0), B=(6,0), Polygon(A,B,C), M=Midpoint(B,C), c=Circle(A,B,C) ...). Lines run in order; each result lists the objects created (name, type, definition, value). With stop_on_error (default) the first failing line stops the batch; the lines before it stay. One call = one undo step. Read gs_help(commands) for syntax. Works in the plane module.',
      inputSchema: { type: 'object', properties: { commands: { type: 'array', items: STR, minItems: 1, maxItems: 200, description: 'Command lines. Comment lines starting with # or // are ignored.' }, stop_on_error: { type: 'boolean', description: 'Default true.' } }, required: ['commands'], additionalProperties: false },
      run: pageJ('run', 40000, (j, a, r) => j.ran('gs_run', a, r)),
    },
    {
      name: 'gs_get_scene', title: 'List objects on the page', annotations: RO,
      description: 'List the objects of the current figure: name, kind, definition (the command that builds it), value (coordinates, length, angle...), visibility, dependencies and style. Use it to understand what is on the page before editing (the teacher may have drawn things).',
      inputSchema: { type: 'object', properties: { names: NAMES, detail: { type: 'string', enum: ['brief', 'full'], description: 'brief (default): name/kind/definition/value. full: adds style keys and dependencies.' } }, additionalProperties: false },
      run: page('scene', 20000),
    },
    {
      name: 'gs_edit', title: 'Edit existing objects', annotations: DS,
      description: 'Change objects that already exist: style (colour, width, dash, fill, point shape/size, label text/visibility/position, equal-length ticks, visibility...), move a FREE point (or a Point(c) sitting on a line/circle: it snaps to the nearest position), rename, edit a numeric parameter, delete (also deletes everything that depends on the object: the result lists them). Several actions in one call; one undo step. Use gs_run to create objects.',
      inputSchema: {
        type: 'object', required: ['actions'], additionalProperties: false,
        properties: {
          actions: {
            type: 'array', minItems: 1, maxItems: 100,
            items: {
              type: 'object', required: ['action'], additionalProperties: false,
              properties: {
                action: { type: 'string', enum: ['style', 'move', 'rename', 'param', 'delete', 'show', 'hide'] },
                names: NAMES,
                name: { type: 'string', description: 'Single object name (move, rename, param).' },
                to: { type: 'string', description: 'New name for rename (letters/digits, may end with an apostrophe).' },
                x: { type: 'number' }, y: { type: 'number' },
                index: { type: 'integer', description: 'Parameter index for action "param" (see gs_get_scene full: params).' },
                value: { description: 'New parameter value (number or text).' },
                set: STYLE_SET,
                reset: { type: 'array', items: STR, description: 'Style keys to reset to the role default, e.g. ["color","width"].' },
              },
            },
          },
        },
      },
      run: pageJ('edit', 30000, (j, a, r) => j.ran('gs_edit', a, r)),
    },
    {
      name: 'gs_view', title: 'View, module and figure settings', annotations: WR,
      description: 'Change what a person would change in the view/settings panels: switch module (plane = Hình phẳng, space = Hình không gian, table = Bảng và sơ đồ), grid, axes, axis numbers, decimals, snap, zoom to fit / zoom / centre / window, figure colour theme (mau = ink blue + red pen, den = black & white print, sgk = textbook) and the persistent TikZ export settings (export: same keys as gs_tikz options, saved in the page).',
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: {
          module: { type: 'string', enum: ['plane', 'space', 'table'] },
          grid: { type: 'boolean' }, axes: { type: 'boolean' }, numbers: { type: 'boolean' }, pi_axis: { type: 'boolean' }, snap: { type: 'boolean' },
          decimals: { type: 'integer', minimum: 0, maximum: 8 },
          fit: { type: 'boolean', description: 'Zoom so that all visible objects fill the page.' },
          zoom: { type: 'number', description: 'Multiply the current zoom by this factor.' },
          center: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 },
          window: { type: 'object', properties: { xmin: { type: 'number' }, xmax: { type: 'number' }, ymin: { type: 'number' }, ymax: { type: 'number' } }, required: ['xmin', 'xmax', 'ymin', 'ymax'], additionalProperties: false },
          figure_theme: { type: 'string', enum: ['mau', 'den', 'sgk'] },
          ui_theme: { type: 'string', enum: ['light', 'dark'] },
          export: TIKZ_OPTIONS,
        },
      },
      run: page('view', 20000),
    },
    {
      name: 'gs_tikz', title: 'Generate TikZ code', annotations: RO,
      description: 'Return the TikZ/LaTeX code of the current figure exactly as the "Xuất LaTeX/TikZ" room would (the engine chooses figure size and label positions when mode="auto"). options are temporary overrides. Default wrap="tikz" = bare tikzpicture to paste into a document; use wrap="standalone" or "article" to get a file that compiles on its own (for testing). Also returns the figure size in cm.',
      inputSchema: { type: 'object', properties: { options: TIKZ_OPTIONS }, additionalProperties: false },
      run: page('tikz', 30000),
    },
    {
      name: 'gs_optimize', title: 'Pose optimizer ("Thế hình đẹp")', annotations: WR,
      description: 'Run the engine that makes the figure look good WITHOUT changing the problem: it moves only free points (and the whole orientation, figure size, label positions) while keeping every construction property and every displayed measure. apply=false (default) only reports scores and what it would change; apply=true applies the best candidate (one undo step). Returns before/after scores, parts of the score, notes and the figure size chosen.',
      inputSchema: { type: 'object', properties: { options: OPT_OPTS, apply: { type: 'boolean', description: 'Apply the chosen candidate to the page.' }, candidate: { type: 'integer', minimum: 0, description: 'Candidate index to apply (default 0 = best).' } }, additionalProperties: false },
      run: pageJ('optimize', 120000, (j, a, r) => j.ran('gs_optimize', a, r)),
    },
    {
      name: 'gs_evaluate', title: 'Evaluate the figure (lint)', annotations: RO,
      description: 'Engine evaluation of the current figure (also for figures the teacher drew): overall verdict and score, presentation defects (dangling points, points too close, labels overlapping strokes, near-collinear, near-right angles, too-short strokes, fake "almost equal" lengths, sharp crossing angles), recommended figure size and slot. Use it to check your own result.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: page('evaluate', 60000),
    },
    {
      name: 'gs_screenshot', title: 'Picture of the figure', annotations: RO,
      description: 'Return a PNG image of the figure so you can SEE it. target="tikz" (default) = the preview of what the exported TikZ will look like (same size, labels and line weights as in the worksheet); target="canvas" = the editing canvas as the teacher sees it (with grid/axes if enabled).',
      inputSchema: { type: 'object', properties: { target: { type: 'string', enum: ['tikz', 'canvas'] }, width: { type: 'integer', minimum: 300, maximum: 1600, description: 'Image width in px (default 900).' } }, additionalProperties: false },
      run: page('screenshot', 40000),
    },
    {
      name: 'gs_history', title: 'Undo, redo, new figure, snapshots', annotations: DS,
      description: 'undo / redo (steps), new (empty page, keeps settings), save (name) / restore (name) / list / delete snapshots kept in the teacher\'s browser. Use "save" before risky edits or to keep each figure of a worksheet; "restore" brings it back.',
      inputSchema: { type: 'object', required: ['action'], additionalProperties: false, properties: { action: { type: 'string', enum: ['undo', 'redo', 'new', 'save', 'restore', 'list', 'delete'] }, steps: { type: 'integer', minimum: 1, maximum: 50 }, name: { type: 'string' } } },
      run: pageJ('history', 20000, (j, a, r) => j.ran('gs_history', a, r)),
    },
    {
      name: 'gs_draw_figure', title: 'Draw one finished figure (clear, build, optimize, TikZ, preview)', annotations: DS,
      description: 'ONE-CALL pipeline for worksheet figures: (1) clear the page (clear=true, default), (2) run the command lines, (3) apply optional styles, (4) run the pose optimizer and apply it (optimize: "none"|"quick"(default)|"full"), (5) evaluate, (6) return TikZ code and a preview image. Stops at the first failing command and returns what was built so far, so you can fix with gs_run/gs_edit. Everything is one undo step. Use this once per problem when making worksheets. When the task is to SOLVE or PROVE the problem, build the figure here from the givens (by constructions), then continue with gs_read_figure and gs_check_facts (gs_help topic "facts").',
      inputSchema: {
        type: 'object', required: ['commands'], additionalProperties: false,
        properties: {
          title: { type: 'string', description: 'Label for the activity log, e.g. "Bài 2".' },
          commands: { type: 'array', items: STR, minItems: 1, maxItems: 200 },
          clear: { type: 'boolean', description: 'Start from an empty page (default true).' },
          view: { type: 'object', description: 'Optional page settings applied first (same fields as gs_view, e.g. {decimals:0} to print 110° instead of 110.00°, {figure_theme:"den"}).' },
          hide: { ...NAMES, description: 'Helper objects to hide after building (lines, circles or points used only to construct). Infinite lines are drawn across the whole figure unless hidden; draw the strokes the problem needs with Segment instead.' },
          styles: { type: 'array', items: { type: 'object', properties: { names: NAMES, set: STYLE_SET, reset: { type: 'array', items: STR } }, required: ['names'], additionalProperties: false }, description: 'Styles applied after the commands (same keys as gs_edit style).' },
          optimize: { type: 'string', enum: ['none', 'quick', 'full'], description: 'Pose optimizer effort (default quick).' },
          optimize_options: OPT_OPTS,
          tikz_options: TIKZ_OPTIONS,
          include_tikz: { type: 'boolean', description: 'Default true.' },
          include_preview: { type: 'boolean', description: 'Default true.' },
          include_evaluation: { type: 'boolean', description: 'Default true.' },
          save_as: { type: 'string', description: 'Also save a snapshot with this name (see gs_history).' },
        },
      },
      run: pageJ('draw_figure', 150000, (j, a, r) => j.drew(a, r)),
    },
    {
      name: 'gs_read_figure', title: 'GSFacts: read the facts of the figure', annotations: RO,
      description: 'GSFacts engine READS the figure on the page (from its real coordinates) and lists what is TRUE in it: collinear / concyclic point sets, right angles, equal segments and angles, parallel and perpendicular lines, special triangles and quadrilaterals (with the right vertex ORDER), points between / inside, similar triangles, special points, plus the construction recipe taken from the page. It reports facts, never solutions. Facts under "TRÙNG HỢP" hold only in this drawing (not given, not provable): never use them as true. Call it right after building the figure and compare with the problem; call gs_help(topic="facts") once for the whole protocol. Plane module only.',
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: {
          focus: { type: 'array', items: STR, description: 'Point names, e.g. ["H","M"]: list only the facts that involve at least one of them (for big figures).' },
          coords: { type: 'boolean', description: 'Also list point coordinates (only to CHECK numbers; never use them as proof). Default false.' },
          include_hidden: { type: 'boolean', description: 'Include hidden points (helper points). Default false.' },
          instances: { type: 'integer', minimum: 0, maximum: 40, description: 'How many re-drawn copies of the figure (free points nudged, construction re-evaluated) are compared to tell real properties from coincidences. Default 12; 0 = off.' },
          max_chars: { type: 'integer', minimum: 3000, maximum: 40000, description: 'Maximum length of the report (default 9000).' },
        },
      },
      async run(args, ctx) { const out = factsRead(await ctx.callPage('facts_read', normFactsArgs(args), { timeoutMs: 55000 })); await J(ctx).read(); return out; },
    },
    {
      name: 'gs_check_facts', title: 'GSFacts: verify claims about the figure', annotations: RO,
      description: 'Verify claims about the CURRENT figure with the GSFacts engine. You write the claims (one per element) in the compact syntax, e.g. "right B A C", "cycquad A B D C", "sim A B C ~ D E F", "foot H A | B C", "eq AB*AC = AH*BC", "ang A B C = 90"; Vietnamese sentences / LaTeX are accepted too but the compact syntax is exact. The engine checks EXACTLY what you wrote (it never guesses, never ignores part of a claim, never judges your reasoning). Verdicts: ĐÚNG (true, exact) / SAI (false) / GẦN ĐÚNG (only approximately) / SUY BIẾN (degenerate) / THIẾU ĐIỂM (a point does not exist on the page) / LỖI CÚ PHÁP / KHÔNG HỖ TRỢ. Claims that are true but only in THIS drawing are flagged: they are coincidences, not facts of the configuration. The reply has a "status": ALL_VERIFIED only when every claim is ĐÚNG and holds in the re-drawn copies too; otherwise fix what the report lists and resend ALL claims. Send every assertion of your solution (up to 300) in ONE call. Full syntax and protocol: gs_help(topic="facts").',
      inputSchema: {
        type: 'object', required: ['claims'], additionalProperties: false,
        properties: {
          claims: { type: 'array', items: STR, minItems: 1, maxItems: 300, description: 'One claim per element, compact syntax (vertex order matters: quadrilaterals in order around the perimeter, angle names with the vertex in the MIDDLE, similar triangles in corresponding order). Lines starting with # are ignored.' },
          include_hidden: { type: 'boolean', description: 'Allow claims about hidden points. Default false.' },
          instances: { type: 'integer', minimum: 0, maximum: 40, description: 'Re-drawn copies used to tell real properties from coincidences. Default 12; 0 = off (then nothing can be ALL_VERIFIED).' },
          max_chars: { type: 'integer', minimum: 3000, maximum: 40000, description: 'Maximum length of the report (default 12000).' },
        },
      },
      async run(args, ctx) { const raw = await ctx.callPage('facts_check', normFactsArgs(args), { timeoutMs: 60000 }), out = factsCheck(raw); await J(ctx).checked('claims', args, raw, out); return out; },
    },
    {
      name: 'gs_check_solution', title: 'GSFacts: cross-check a written solution', annotations: RO,
      description: 'Give the whole written solution (plain Vietnamese or LaTeX). A RULE-BASED extractor (not an AI, it can misread) pulls out the statements about the figure (right angle, collinear, parallel, similar triangles, cyclic quadrilateral, equal angles/segments, midpoint, bisector...) and checks each one on the page like gs_check_facts. Use it as a second pair of eyes AFTER gs_check_facts: read its "unparsed" lines (statements it could not read: check those yourself) and any claim that is not ĐÚNG. Same statuses and rules as gs_check_facts. Up to 60000 characters.',
      inputSchema: {
        type: 'object', required: ['text'], additionalProperties: false,
        properties: {
          text: { type: 'string', maxLength: 60000, description: 'The written solution.' },
          include_hidden: { type: 'boolean' },
          instances: { type: 'integer', minimum: 0, maximum: 40 },
          max_chars: { type: 'integer', minimum: 3000, maximum: 40000 },
        },
      },
      async run(args, ctx) { const raw = await ctx.callPage('facts_solution', normFactsArgs(args), { timeoutMs: 65000 }), out = factsCheck(raw); await J(ctx).checked('solution', args, raw, out); return out; },
    },
    {
      name: 'gs_audit_solution', title: 'Audit the CLEAN solution before handing it over', annotations: WRI,
      description: 'Audit the FINAL clean solution (LaTeX or plain text) BEFORE giving it to the teacher; call it again until the verdict is ĐẠT. One call checks: (1) STYLE of a teacher\'s solution: every part ends with \\hfill $\\blacksquare$, parts are enumerate items, no \\section for "Câu 1", no "Bước 1", no figure captions, no lemma / auxiliary-point / Greek-letter clutter, no remarks about the configuration ("xét thế hình"), no trace of the machine (ticks, GSFacts), no knowledge beyond the grade unless allowed, no over-long paragraphs, balanced LaTeX and the packages it needs; (2) METHOD: if the teacher asked for a method (e.g. "phương tích") the solution must use it; (3) VERIFICATION: the server\'s own record must show that the figure of THIS problem reached ALL_VERIFIED after its last change (you cannot claim it), and, for ONE problem whose figure is on the page, the machine re-reads the clean text and checks every statement it can read. Works for one problem or a whole file of several (headers like \\textbf{Bài 3}: each problem is judged separately; the text re-read is then skipped, so audit each problem right after verifying it). Returns verdict ĐẠT / CẦN SỬA with errors (must fix), warnings (should fix), info, stats. The audit is mechanical help, not a judge of beauty: still read your solution like a teacher.',
      inputSchema: {
        type: 'object', required: ['text'], additionalProperties: false,
        properties: {
          text: { type: 'string', maxLength: 120000, description: 'The clean solution: LaTeX (a whole .tex file, or just the \\textbf{Bài n} + statement + \\textbf{Lời giải.} part) or plain text. The TikZ code may be included.' },
          bai: { type: 'string', description: 'Label of the problem, e.g. "Bài 3", the SAME as the title used in gs_draw_figure. Needed when the text has no "Bài n" header; defaults to the figure currently on the page.' },
          method: { type: 'string', description: 'Method the teacher required, e.g. "phương tích" or "đồng dạng; đường trung bình" (";" = all required; "hoặc" = any). Also read from gs_ledger plan.' },
          allow: { type: 'array', items: STR, description: 'Knowledge the teacher allowed beyond the grade, e.g. ["tọa độ", "vectơ", "Ceva", "nghịch đảo"].' },
          grade: { type: 'string', enum: ['thcs', 'thpt'], description: 'Default "thcs" (lớp 6-9, advanced tools are errors); "thpt" only warns.' },
          parts: { type: 'integer', minimum: 1, maximum: 12, description: 'Number of parts (ý a, b, c...) of the problem, when the statement is not inside the text. Every part must have its own \\item.' },
          statement: { type: 'string', description: 'The problem statement, when it is not inside the text (used to count its parts).' },
          verify: { type: 'string', enum: ['full', 'text', 'off'], description: '"full" (default): the server must hold an ALL_VERIFIED record of this problem\'s figure (+ the text re-read). "text": no record needed, only the re-read of the text on the figure now on the page (a figure the teacher drew himself). "off": no machine check (solid geometry or a figure that cannot be drawn): say so to the teacher.' },
          check_text: { type: 'boolean', description: 'Default true. Set false ONLY if the rule-based reader misreads a correct sentence (e.g. a proof by contradiction states something false on purpose), and tell the teacher.' },
        },
      },
      async run(args, ctx) { return auditSolution(args, ctx); },
    },
    {
      name: 'gs_ledger', title: 'Batch ledger: plan, progress, notes and the verification draft', annotations: WR,
      description: 'Bookkeeping for SOLVING several problems (a batch of 5, 20 or 100 from text, images or files) and for the DRAFT. The server keeps it (it survives pauses), so quality never depends on your memory of the earlier problems. Actions: "plan" = register ALL problems BEFORE solving ({problems:[{id:"Bài 1", method?:"phương tích", parts?:2, allow?:[...], title?, note?}], global:{method?, allow?, grade?, note?}}; ids must be the SAME text you use as title in gs_draw_figure); "show" = progress table; "note" = a short note about a problem (idea found, trap, what the teacher said); "mark" = set a state by hand (chua_lam, dang_lam, xong, can_sua); "draft" = the verification DRAFT in Markdown, written by the machine from what it recorded (construction commands, configuration facts checked, every verified claim, last failures, notes): this is the "file nháp", it never goes into the solution; "reset" = clear one problem (bai) or everything. States change by themselves: drawing a figure -> dang_lam; an audit ĐẠT -> xong; an audit CẦN SỬA -> can_sua; editing the figure of a finished problem -> can_sua.',
      inputSchema: {
        type: 'object', required: ['action'], additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['plan', 'show', 'note', 'mark', 'draft', 'reset'] },
          problems: { type: 'array', maxItems: 300, description: 'For plan: the problems, in the order to solve them.', items: { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string', description: 'Label, e.g. "Bài 3" (use the same everywhere).' }, title: { type: 'string', description: 'Few words about the problem.' }, method: { type: 'string', description: 'Method required for THIS problem (e.g. "phương tích").' }, parts: { type: 'integer', minimum: 1, maximum: 12 }, allow: { type: 'array', items: STR }, note: { type: 'string' } } } },
          global: { type: 'object', additionalProperties: false, description: 'For plan: requirements that hold for EVERY problem.', properties: { method: { type: 'string', description: 'Method required for all problems, e.g. "phương tích".' }, allow: { type: 'array', items: STR, description: 'Knowledge allowed beyond the grade.' }, grade: { type: 'string', enum: ['thcs', 'thpt'] }, note: { type: 'string' } } },
          reset: { type: 'boolean', description: 'For plan: clear the ledger first.' },
          bai: { type: 'string', description: 'Problem label for note / mark / draft / reset (default: the problem being worked on).' },
          text: { type: 'string', description: 'For note.' }, append: { type: 'boolean', description: 'For note: default true (false replaces the notes).' },
          state: { type: 'string', enum: ['chua_lam', 'dang_lam', 'xong', 'can_sua'], description: 'For mark.' }, why: { type: 'string', description: 'For mark: short reason.' },
        },
      },
      async run(args, ctx) { return ledgerRun(args, ctx); },
    },
    {
      name: 'gs_ui', title: 'Operate the page UI like a person', annotations: DS,
      description: 'Last-resort control of any visible button, checkbox, select or text field of the page (for features the other tools do not cover). action "list" returns the visible controls with a stable selector and label; "click" / "set" (checkbox, select, input) / "type" (text, optional Enter) / "press" (key) act on a selector. File downloads, uploads and the Claude connection panel itself are blocked.',
      inputSchema: { type: 'object', required: ['action'], additionalProperties: false, properties: { action: { type: 'string', enum: ['list', 'click', 'set', 'type', 'press'] }, selector: { type: 'string' }, text: { type: 'string' }, value: {}, key: { type: 'string' }, enter: { type: 'boolean' }, scope: { type: 'string', description: 'For list: CSS selector of a container to list (default: the whole page, open dialog first).' }, limit: { type: 'integer', minimum: 1, maximum: 300 } } },
      run: pageJ('ui', 20000, (j, a, r) => j.ran('gs_ui', a, r)),
    },
  ];
}

export const RESOURCES = [
  { uri: 'geometry://help/quickstart', name: 'quickstart', title: 'Geometry Studio: quickstart for Claude', description: 'Golden rules and the shortest path to a good figure.', text: () => helpText('quickstart') },
  { uri: 'geometry://help/commands', name: 'commands', title: 'Geometry Studio: command reference', description: 'All command-bar commands with syntax.', text: () => helpText('commands') },
  { uri: 'geometry://help/facts', name: 'facts', title: 'GSFacts: protocol to verify every statement about the figure', description: 'How to solve/prove a geometry problem so that every assertion is machine-checked: claim syntax, verdicts, construction recipes.', text: () => helpText('facts') },
  { uri: 'geometry://help/worksheet', name: 'worksheet', title: 'Geometry Studio: worksheet recipe', description: 'How to produce a geometry worksheet with figures.', text: () => helpText('worksheet') },
  { uri: 'geometry://skill/giai', name: 'skill_giai', title: 'Giải hình học: quy trình + văn phong lời giải chuẩn (ĐỌC TRƯỚC)', description: 'Read FIRST when asked to solve or prove a geometry problem: the workflow (draw, explore, verify, write clean, audit) and the house style of the finished solution.', text: () => helpText('giai') },
  { uri: 'geometry://skill/trinh_bay', name: 'skill_trinh_bay', title: 'Giải hình học: quy tắc trình bày chi tiết', description: 'Detailed writing rules of a clean solution (what to cut, how to break lines, how to write parts).', text: () => helpText('trinh_bay') },
  { uri: 'geometry://skill/hang_loat', name: 'skill_hang_loat', title: 'Giải hình học: làm cả loạt bài mà chất lượng không tụt', description: 'How to solve a batch of 5-100 problems from text, images or files with the same quality for each and the requested method.', text: () => helpText('hang_loat') },
  { uri: 'geometry://skill/mau', name: 'skill_mau', title: 'Lời giải mẫu chuẩn (LaTeX)', description: 'The gold sample: a clean, short solution written the way the teacher wants (LaTeX).', mimeType: 'text/x-tex', text: () => helpText('mau') },
  { uri: 'geometry://skill/khung', name: 'skill_khung', title: 'Khung tệp .tex cho nhiều bài', description: 'Skeleton of a .tex file with several problems, figures and clean solutions.', mimeType: 'text/x-tex', text: () => helpText('khung') },
];

const txt = v => (typeof v === 'string' && v.trim() ? v.trim() : '');
const WHOLE = 'Đọc trước khi làm (lần lượt): gs_status; gs_help(topic="giai") (quy trình + văn phong lời giải chuẩn: BẮT BUỘC); từ hai bài trở lên thì gs_help(topic="hang_loat"); cần xuất tệp .tex thì gs_help(topic="mau") và gs_help(topic="khung"); cú pháp khẳng định của GSFacts: gs_help(topic="facts").';

export const PROMPTS = [
  {
    name: 'giai_hinh_hoc', title: 'Giải bài hình học (một bài hay cả loạt: chữ, ảnh hoặc tệp)',
    description: 'Giải/chứng minh hình học theo văn phong lời giải của giáo viên (ngắn, đẹp, mỗi ý kết thúc bằng ■), có dựng hình và kiểm chứng GSFacts ghi ở bản nháp. Đề có thể là chữ dán vào, ảnh hoặc tệp đính kèm, một bài hay hàng chục bài: ô nhập đề KHÔNG bắt buộc, có thể bỏ trống rồi gửi ảnh/tệp ở tin nhắn kế tiếp.',
    arguments: [
      { name: 'de_bai', description: '(Không bắt buộc) Đề bài dạng chữ. Bỏ trống nếu đề nằm trong ảnh/tệp đính kèm hoặc thầy/cô sẽ gửi ngay sau đó.', required: false },
      { name: 'yeu_cau', description: '(Không bắt buộc) Yêu cầu riêng: phương pháp bắt buộc (ví dụ phương tích), được/không được dùng kiến thức nào, trả tệp .tex hay trả lời trong chat…', required: false },
    ],
    get: a => `Giải các bài hình học thầy/cô đưa (chữ ở cuối tin này, hoặc ảnh/tệp đính kèm, hoặc tin nhắn kế tiếp) bằng Geometry Studio. Lời giải phải như của một giáo viên giỏi: ngắn gọn, đẹp, ĐÚNG tuyệt đối và đúng phương pháp được yêu cầu.
${WHOLE}
Quy trình cho MỖI bài (bài thứ 30 cũng đầy đủ như bài thứ nhất, không bài nào làm qua loa):
- gs_ledger plan (một lần: liệt kê hết các bài và phương pháp được yêu cầu);
- gs_draw_figure(title="Bài n"): dựng hình từ GIẢ THIẾT bằng phép dựng (không đoán toạ độ điểm suy ra), xem ảnh;
- gs_read_figure rồi khám phá để tìm cách giải ngắn nhất, đẹp nhất, đúng phương pháp được yêu cầu;
- gs_check_facts cho mọi nhận định, kể cả thế hình (nằm giữa, cùng phía, tứ giác lồi…), tới khi status là ALL_VERIFIED;
- viết lời giải SẠCH rồi gs_audit_solution, sửa tới khi ĐẠT.
Kiểm chứng của máy chỉ nằm ở bản nháp (gs_ledger, action "draft"). Lời giải gửi thầy/cô KHÔNG có "Bước", chú thích hình, bổ đề rườm rà, xét thế hình, dấu kiểm hay dấu vết nào của máy. Trong khung chat chỉ nói ngắn bài nào máy đã kiểm các khẳng định về hình (nói "đã kiểm các khẳng định về hình", không nói "đã kiểm chứng chứng minh"), bài nào chưa kiểm được.${txt(a.yeu_cau) ? '\nYêu cầu riêng của thầy/cô: ' + txt(a.yeu_cau) : ''}
${txt(a.de_bai) ? 'Đề bài: ' + txt(a.de_bai) : 'Đề bài: không có chữ ở ô nhập này; đề nằm trong ảnh/tệp đính kèm hoặc ở tin nhắn của thầy/cô. Đọc kỹ từng ảnh/tệp, chép lại đề từng bài (chỗ nào mờ thì hỏi lại đúng chỗ đó) rồi mới làm.'}`,
  },
  {
    name: 'phieu_bai_tap_hinh_hoc', title: 'Làm phiếu bài tập hình học có hình',
    description: 'Soạn phiếu bài tập hình học (đề + hình TikZ do engine vẽ, có thể kèm lời giải theo văn phong chuẩn), từ chủ đề thầy/cô nêu hoặc từ chính các bài thầy/cô đã có (chữ, ảnh, tệp). Mọi ô nhập đều không bắt buộc.',
    arguments: [
      { name: 'chu_de', description: '(Không bắt buộc) Chủ đề / lớp, ví dụ: Đường tròn, lớp 9. Bỏ trống nếu thầy/cô đã có sẵn các bài.', required: false },
      { name: 'so_bai', description: '(Không bắt buộc) Số bài khi AI tự soạn (mặc định 5).', required: false },
      { name: 'de_bai', description: '(Không bắt buộc) Các bài thầy/cô đã có (dán chữ; hoặc để trống và đính kèm ảnh/tệp).', required: false },
    ],
    get: a => `Làm một phiếu bài tập hình học có hình. ${txt(a.de_bai) ? 'Dùng đúng các bài thầy/cô đưa ở cuối tin này (không tự đổi đề).' : txt(a.chu_de) ? `Tự soạn ${txt(a.so_bai) || 5} bài về chủ đề "${txt(a.chu_de)}", từ dễ đến khó, mỗi bài một ý tưởng rõ ràng.` : 'Dùng các bài trong ảnh/tệp đính kèm hoặc ở tin nhắn của thầy/cô; nếu chưa có gì thì hỏi thầy/cô chủ đề và số bài.'}
Cách làm: gs_status; gs_help(topic="worksheet") (cách làm phiếu); gs_help(topic="khung") (khung tệp .tex nhiều bài). Mỗi bài một lần gs_draw_figure(title="Bài n"): dựng hình bằng lệnh dựng, giữ đúng tính chất của đề, chỉ vẽ các nét đề nói tới; xem ảnh xem trước và kết quả đánh giá, sửa nếu còn lỗi.
Kết quả: tệp LaTeX (XeLaTeX, tiếng Việt) gồm đề bài + mã TikZ của từng hình (dán NGUYÊN VĂN mã TikZ trả về; không chú thích hình, không \\section cho từng câu). Chỉ khi thầy/cô cần lời giải/đáp án mới giải, và khi đó làm theo gs_help(topic="giai") (thêm gs_help(topic="hang_loat") nếu nhiều bài).${txt(a.de_bai) ? '\nCác bài: ' + txt(a.de_bai) : ''}`,
  },
  {
    name: 've_hinh_tu_de_bai', title: 'Vẽ hình từ đề bài',
    description: 'Vẽ hình hình học đẹp từ đề bài (một hay nhiều bài; chữ, ảnh hoặc tệp) và trả mã TikZ. Ô nhập đề không bắt buộc.',
    arguments: [{ name: 'de_bai', description: '(Không bắt buộc) Đề bài dạng chữ; bỏ trống nếu đề nằm trong ảnh/tệp đính kèm hoặc ở tin nhắn kế tiếp.', required: false }],
    get: a => `Vẽ hình trong Geometry Studio cho ${txt(a.de_bai) ? 'đề bài sau' : 'các bài trong ảnh/tệp đính kèm (hoặc ở tin nhắn của thầy/cô)'} rồi cho tôi mã TikZ (mỗi bài một hình).
Dùng gs_help(topic="quickstart") nếu chưa đọc, dựng bằng lệnh dựng (không đoán toạ độ điểm suy ra), gs_draw_figure(title="Bài n") cho từng bài, kiểm tra ảnh xem trước và đánh giá, rồi gửi mã TikZ nguyên văn.${txt(a.de_bai) ? '\nĐề bài: ' + txt(a.de_bai) : ''}`,
  },
  {
    name: 'chuan_hoa_loi_giai', title: 'Chuẩn hóa lời giải về văn phong chuẩn (gọn, đẹp)',
    description: 'Nhận một lời giải đã có (của thầy/cô, của AI, bản dài dòng), giữ nguyên ý tưởng và trình tự lập luận nhưng viết lại theo văn phong chuẩn: bỏ bổ đề rườm rà, xét thế hình, ẩn phụ vô ích, "Bước 1/2", chú thích hình, section từng câu, dấu kiểm và phụ lục; mỗi ý kết thúc bằng ■. Phần kiểm chứng chuyển sang bản nháp.',
    arguments: [
      { name: 'loi_giai', description: '(Không bắt buộc) Lời giải cần chuẩn hóa (dán chữ hoặc LaTeX). Bỏ trống nếu nằm trong tệp/ảnh đính kèm.', required: false },
      { name: 'yeu_cau', description: '(Không bắt buộc) Yêu cầu riêng: giữ phương pháp nào, bỏ thêm gì…', required: false },
    ],
    get: a => `Chuẩn hóa lời giải ${txt(a.loi_giai) ? 'ở cuối tin này' : 'trong tệp/ảnh đính kèm (hoặc ở tin nhắn của thầy/cô)'} về văn phong chuẩn. GIỮ NGUYÊN ý tưởng và trình tự lập luận (không tự đổi cách giải, không bỏ bước thật sự cần), chỉ bỏ những thứ rườm rà và viết lại cho gọn, đẹp.
Làm lần lượt: gs_status; gs_help(topic="giai"), gs_help(topic="trinh_bay"), gs_help(topic="mau") (đọc kỹ mẫu); dựng hình theo đề bằng gs_draw_figure(title="Bài n"), gs_read_figure, rồi kiểm các nhận định của lời giải bằng gs_check_facts tới ALL_VERIFIED để chắc bản gọn vẫn đúng. Nếu có bước sai hoặc thiếu căn cứ thì nói rõ cho thầy/cô (đừng im lặng sửa) và đề xuất cách sửa ngắn nhất. Viết lại, rồi gs_audit_solution tới khi ĐẠT.
Cần bỏ khỏi bài: "Bước 1/2/3", chú thích hình, \\section cho từng câu, bổ đề rườm rà, xét thế hình rườm rà, ẩn phụ α β γ vô ích, dấu kiểm ✓, phụ lục kiểm chứng. Phần nào của bản gốc là kiểm chứng/xét thế hình thì chuyển sang bản nháp (gs_ledger, action "draft"), không để trong bài. Mỗi ý kết thúc bằng \\hfill $\\blacksquare$; bài nhiều ý dùng enumerate.${txt(a.yeu_cau) ? '\nYêu cầu riêng của thầy/cô: ' + txt(a.yeu_cau) : ''}${txt(a.loi_giai) ? '\nLời giải cần chuẩn hóa:\n' + txt(a.loi_giai) : ''}`,
  },
];
