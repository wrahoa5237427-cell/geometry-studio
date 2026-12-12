/* tools.js — các công cụ MCP mà Claude thấy. Phần lớn chỉ chuyển lệnh sang trang (callPage) rồi trả kết quả.
 * Tên công cụ giữ ASCII (gs_*) để mọi phiên bản Claude đều nhận. Mô tả viết bằng tiếng Anh (Claude chọn công cụ chuẩn hơn),
 * nội dung hướng dẫn (gs_help) có tiếng Việt vì lệnh/ nhãn của web là tiếng Việt. */
import { HELP, helpText, TOPICS } from './help.js';

export const SERVER_INFO = { name: 'geometry-studio', title: 'Geometry Studio', version: '1.0.0' };

export const INSTRUCTIONS = `You control the user's OPEN Geometry Studio page (a Vietnamese plane-geometry editor with a GeoGebra-like command bar that exports TikZ for LaTeX worksheets). Every tool acts on the live page: the teacher watches the figure appear, and each tool call is ONE undo step (Ctrl+Z).
START: call gs_status. If it says no page is connected, tell the user to open Geometry Studio, click the link-icon button "Kết nối Claude" in the top bar (next to the theme button) and switch the connection on. Call gs_help(topic="quickstart") once per conversation before drawing: the command syntax is specific to this app.
HOW TO DRAW: name EVERY intermediate object yourself (A=(0,0); g=Line(B,C); H=Intersect(PerpendicularLine(A,g),g)): nested calls create extra auto-named objects. Names are letters+digits only, no ' or _, and a new name must not be a product of existing names (do not call a line BC when B and C exist). Infinite lines (Line, PerpendicularLine, Tangent...) are drawn across the whole figure: hide helpers (hide / gs_edit) and draw needed strokes with Segment. Build figures by CONSTRUCTION (Midpoint, PerpendicularLine, Intersect, Circle(A,B,C), Tangent...) so the properties of the problem hold exactly. Use only a few free points with simple coordinates, never fake a property with rounded coordinates. Properties and strokes come from the problem statement: do not add strokes the problem does not mention. Do not guess coordinates of derived points.
WORKSHEETS: call gs_draw_figure once per problem (clear -> build -> pose optimizer -> evaluation -> TikZ + preview image). Look at the preview and the evaluation, fix with gs_run / gs_edit if needed, then paste the returned TikZ verbatim into the .tex. The pose optimizer (gs_optimize) only moves free points, orientation, figure size and labels: it never changes the properties or the measures shown on the figure.
SOLVING / PROVING: when the teacher asks you to SOLVE or PROVE a geometry problem (not just draw it), use the fact-checker GSFacts so that EVERY statement you make about the figure is true. Call gs_help(topic="facts") once and follow its protocol: build the figure from the givens by CONSTRUCTION -> gs_read_figure -> reason -> write one claim per assertion in the compact syntax -> gs_check_facts -> fix everything that is not "ĐÚNG" until status is ALL_VERIFIED -> only then write the final solution, saying which steps could not be machine-checked. The engine checks FACTS about the figure (never your reasoning) and only what you write; "true in this drawing only" (TRÙNG HỢP / TRUE_ONLY_IN_THIS_DRAWING) is NOT proof.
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

export function makeTools() {
  const page = (op, timeoutMs) => (args, ctx) => ctx.callPage(op, args, { timeoutMs });
  return [
    {
      name: 'gs_status', title: 'Connection and page status', annotations: RO,
      description: 'Check whether the user\'s Geometry Studio page is connected and get its current state: module (plane/space/table), object count, undo availability, engine availability, export settings. Call this first. If nothing is connected the result says so (it is not an error) and what to ask the user.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      async run(args, ctx) {
        const pages = ctx.pages();
        if (!pages.length) return { connected: false, message: 'No Geometry Studio page is connected right now.', hint: 'Ask the user to open their Geometry Studio website, click the link-icon button "Kết nối Claude" in the top bar (next to the theme button) and switch the connection on (green dot). / Nhờ thầy/cô mở trang Geometry Studio, bấm nút Claude và bật kết nối.' };
        try { const st = await ctx.callPage('status', {}, { timeoutMs: 15000 }); return { connected: true, pages: pages.length, ...st }; }
        catch (e) { return { connected: true, pages: pages.length, pageReply: false, message: 'A page is connected but did not answer: ' + e.message, hint: e.hint }; }
      },
    },
    {
      name: 'gs_help', title: 'Command and workflow reference', annotations: RO,
      description: 'Reference for THIS app (read once before drawing). Topics: ' + TOPICS.join(', ') + '. "quickstart" = the essentials and golden rules; "commands" = full command list with syntax; "styles" = how to colour/dash/label; "tikz" = export options; "engine" = pose optimizer, evaluation, lint; "worksheet" = recipe for worksheets with many figures; "examples" = tested command sets for common problems; "facts" = SOLVING/PROVING protocol with the GSFacts fact-checker (claim syntax, verdicts, construction recipes); "limits" = what the page cannot do.',
      inputSchema: { type: 'object', properties: { topic: { type: 'string', enum: TOPICS, description: 'Default "quickstart".' } }, additionalProperties: false },
      async run(args) { return { topic: args.topic || 'quickstart', text: helpText(args.topic || 'quickstart') }; },
    },
    {
      name: 'gs_run', title: 'Run command lines', annotations: WR,
      description: 'Type command lines into the app\'s command bar exactly like a person (GeoGebra-like: A=(0,0), B=(6,0), Polygon(A,B,C), M=Midpoint(B,C), c=Circle(A,B,C) ...). Lines run in order; each result lists the objects created (name, type, definition, value). With stop_on_error (default) the first failing line stops the batch; the lines before it stay. One call = one undo step. Read gs_help(commands) for syntax. Works in the plane module.',
      inputSchema: { type: 'object', properties: { commands: { type: 'array', items: STR, minItems: 1, maxItems: 200, description: 'Command lines. Comment lines starting with # or // are ignored.' }, stop_on_error: { type: 'boolean', description: 'Default true.' } }, required: ['commands'], additionalProperties: false },
      run: page('run', 40000),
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
      run: page('edit', 30000),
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
      run: page('optimize', 120000),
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
      run: page('history', 20000),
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
      run: page('draw_figure', 150000),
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
      async run(args, ctx) { return factsRead(await ctx.callPage('facts_read', normFactsArgs(args), { timeoutMs: 55000 })); },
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
      async run(args, ctx) { return factsCheck(await ctx.callPage('facts_check', normFactsArgs(args), { timeoutMs: 60000 })); },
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
      async run(args, ctx) { return factsCheck(await ctx.callPage('facts_solution', normFactsArgs(args), { timeoutMs: 65000 })); },
    },
    {
      name: 'gs_ui', title: 'Operate the page UI like a person', annotations: DS,
      description: 'Last-resort control of any visible button, checkbox, select or text field of the page (for features the other tools do not cover). action "list" returns the visible controls with a stable selector and label; "click" / "set" (checkbox, select, input) / "type" (text, optional Enter) / "press" (key) act on a selector. File downloads, uploads and the Claude connection panel itself are blocked.',
      inputSchema: { type: 'object', required: ['action'], additionalProperties: false, properties: { action: { type: 'string', enum: ['list', 'click', 'set', 'type', 'press'] }, selector: { type: 'string' }, text: { type: 'string' }, value: {}, key: { type: 'string' }, enter: { type: 'boolean' }, scope: { type: 'string', description: 'For list: CSS selector of a container to list (default: the whole page, open dialog first).' }, limit: { type: 'integer', minimum: 1, maximum: 300 } } },
      run: page('ui', 20000),
    },
  ];
}

export const RESOURCES = [
  { uri: 'geometry://help/quickstart', name: 'quickstart', title: 'Geometry Studio: quickstart for Claude', description: 'Golden rules and the shortest path to a good figure.', text: () => helpText('quickstart') },
  { uri: 'geometry://help/commands', name: 'commands', title: 'Geometry Studio: command reference', description: 'All command-bar commands with syntax.', text: () => helpText('commands') },
  { uri: 'geometry://help/facts', name: 'facts', title: 'GSFacts: protocol to verify every statement about the figure', description: 'How to solve/prove a geometry problem so that every assertion is machine-checked: claim syntax, verdicts, construction recipes.', text: () => helpText('facts') },
  { uri: 'geometry://help/worksheet', name: 'worksheet', title: 'Geometry Studio: worksheet recipe', description: 'How to produce a geometry worksheet with figures.', text: () => helpText('worksheet') },
];

export const PROMPTS = [
  {
    name: 'giai_hinh_hoc', title: 'Giải bài hình học (hình đẹp + kiểm chứng từng nhận định)', description: 'Giải/chứng minh một bài hình học: dựng hình đẹp bằng engine, giải, và kiểm chứng MỌI nhận định về hình bằng GSFacts trước khi trình bày.',
    arguments: [{ name: 'de_bai', description: 'Nội dung đề bài', required: true }],
    get: a => `Giải bài toán hình học sau thật đẹp và ĐÚNG TUYỆT ĐỐI bằng Geometry Studio và engine kiểm chứng GSFacts. Mọi nhận định về hình trong lời giải phải được máy kiểm chứng.\n1. gs_status; gs_help(topic="facts") (đọc kỹ quy trình), gs_help(topic="quickstart") nếu chưa đọc.\n2. Dựng hình từ GIẢ THIẾT bằng lệnh dựng (không đoán toạ độ điểm suy ra; điều đề cho phải đến từ phép dựng), gs_draw_figure, xem ảnh xem trước.\n3. gs_read_figure để biết hình thật có gì; đối chiếu với đề.\n4. Giải bằng lập luận (ưu tiên cách thuần hình học gọn đẹp: cộng góc, tam giác đồng dạng, phương tích, tứ giác nội tiếp…). Mỗi nhận định về hình viết thành MỘT dòng khẳng định cú pháp gọn, gửi tất cả bằng gs_check_facts, sửa mọi dòng không ĐÚNG, lặp tới khi status = ALL_VERIFIED.\n5. Trình bày lời giải cuối cùng (LaTeX nếu thầy cần) + mã TikZ của hình; nói rõ bước nào máy chưa kiểm chứng được. Không viết nhận định nào chưa qua kiểm chứng như thể đã chắc chắn.\nĐề bài: ${a.de_bai || '…'}`,
  },
  {
    name: 'phieu_bai_tap_hinh_hoc', title: 'Làm phiếu bài tập hình học có hình', description: 'Soạn phiếu bài tập hình học (đề + hình TikZ do engine vẽ) từ chủ đề thầy/cô nêu.',
    arguments: [{ name: 'chu_de', description: 'Chủ đề / lớp, ví dụ: Đường tròn, lớp 9', required: true }, { name: 'so_bai', description: 'Số bài (mặc định 5)', required: false }],
    get: a => `Hãy làm một phiếu bài tập hình học về "${a.chu_de || '…'}" gồm ${a.so_bai || 5} bài, mỗi bài có hình. Dùng công cụ Geometry Studio: gọi gs_status, đọc gs_help(topic="worksheet"), rồi với mỗi bài dùng gs_draw_figure (dựng hình bằng lệnh dựng, giữ đúng tính chất của đề, chỉ vẽ các nét đề nói tới), xem ảnh xem trước và kết quả đánh giá, sửa nếu còn lỗi. Cuối cùng viết tệp LaTeX (XeLaTeX, tiếng Việt) có đề bài + mã TikZ của từng hình, dán nguyên văn mã TikZ trả về.`,
  },
  {
    name: 've_hinh_tu_de_bai', title: 'Vẽ hình từ đề bài', description: 'Vẽ một hình hình học đẹp từ đề bài và trả mã TikZ.',
    arguments: [{ name: 'de_bai', description: 'Nội dung đề bài', required: true }],
    get: a => `Vẽ hình cho đề bài sau trong Geometry Studio rồi cho tôi mã TikZ: ${a.de_bai || '…'}\nDùng gs_help(topic="quickstart") nếu chưa đọc, dựng bằng lệnh dựng (không đoán toạ độ điểm suy ra), gs_draw_figure, kiểm tra ảnh xem trước và đánh giá.`,
  },
];
