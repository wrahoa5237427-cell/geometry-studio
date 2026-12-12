/* gs_ui.js — GIAO DIỆN engine "Thế hình đẹp" cho Geometry Studio v9:
 *   · nút trên thanh đầu trang + nhóm cài đặt "Engine thế hình" trong hộp Xuất hình sang LaTeX (cỡ chữ tài liệu, khung đặt hình, nhãn, cỡ hình)
 *   · hộp thoại "Thế hình đẹp": tuỳ chọn → chạy (thanh tiến độ, huỷ) → so TRƯỚC/SAU → Áp dụng (Ctrl+Z hoàn tác)
 *   · hộp thoại "Đánh giá hình": đo hình của thầy (k = 0): lỗi trình bày, cỡ hình, khung, hướng
 *   · API nhúng: getTikz (có docpt/place/slotW/engLab/engSize), gs_optimize, gs_evaluate, gs_lint
 * Không sửa app.js/features.js: chỉ dùng hàm/biến toàn cục của web và bọc lại tikz2/draw/tzAutoUnit/wrapTikz/tzBuild/tzRender (xem gs_bridge.js).
 */
(function (root) {
  'use strict';
  const GE = root.GSEngine; if (!GE) return;
  const miss = ['GSCore', 'PoseOpt', 'placeLabels', 'GSMetrics'].filter(k => !root[k]);
  if (miss.length) { console.warn('[GS-engine] thiếu: ' + miss.join(', ')); return; }
  if (typeof TZ === 'undefined' || typeof tikz2 !== 'function' || typeof objs === 'undefined') { console.warn('[GS-engine] không thấy mã Geometry Studio'); return; }
  const doc = document, $1 = s => doc.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (x, d) => (+x).toFixed(d == null ? 1 : d).replace('.', ',');
  const on = v => v == null ? true : !!+v;

  /* ------------------------------------------------------------------ mặc định + lớp bọc */
  if (TZ.docpt == null) TZ.docpt = '12';
  TZ.docpt = String(TZ.docpt);
  if (TZ.place == null) TZ.place = 'center';
  if (TZ.slotW == null) TZ.slotW = 8;
  if (TZ.engLab == null) TZ.engLab = 0;
  if (TZ.engSize == null) TZ.engSize = 0;
  GE.syncDocPt();
  GE.install();
  try { TZ_OPEN.eng = 1; } catch (e) { /* TZ_OPEN là const nhưng sửa khoá được */ }

  try {
    Object.assign(HELP, {
      'eng.docpt': { t: 'Cỡ chữ tài liệu', b: ['Cỡ chữ của tệp .tex mà thầy dán hình vào (\\documentclass[12pt]…). Engine đo nhãn theo đúng cỡ này; chọn sai thì nhãn có thể sát hoặc lệch so với bản in.', 'Chữ trong hình theo \\small của cỡ này (tài liệu 12 pt: 10,95 pt).'] },
      'eng.place': { t: 'Đặt hình', b: ['Chỗ hình sẽ nằm trong trang: giữa trang, cạnh đề bài, hai hình một hàng, hoặc dưới đề riêng một hàng.', 'Engine giới hạn cỡ hình theo khung này và chỉ ĐỀ XUẤT khung lớn hơn khi hình quá dày; không tự đổi khung.'] },
      'eng.size': { t: 'Cỡ hình do engine chọn', b: ['Khi "Cỡ hình" là Tự chọn, engine thử nhiều cỡ và lấy cỡ nhỏ nhất mà nhãn, chấm và nét vẫn thoáng (đã học từ 145 hình phiếu).', 'Tắt mục này thì dùng cách chọn cỡ cũ của web.'] },
      'eng.lab': { t: 'Nhãn do engine đặt', b: ['Engine đặt nhãn điểm theo hộp mực thật của chữ để không đè nét, chấm khác hay nhãn khác. Nhãn thầy đã tự kéo/dịch/chọn hướng thì giữ nguyên.', 'Áp dụng khi xuất TikZ và trên bản xem trước; không làm đổi hình trong trang vẽ.'] },
    });
  } catch (e) { /* HELP không có thì thôi */ }

  const PLACES = [['center', 'Giữa trang'], ['side', 'Cạnh đề bài'], ['pair', 'Hai hình một hàng'], ['wide', 'Dưới đề, riêng một hàng']];
  const PART_VN = { label: 'Nhãn vướng', pp: 'Chấm quá sát nhau', ps: 'Chấm sát nét', pc: 'Chấm sát đường tròn', col: 'Gần thẳng hàng', sa: 'Hai nét cắt góc nhọn', right: 'Gần vuông', len: 'Nét quá ngắn', eq: 'Gần bằng nhau', cs: 'Gần tiếp xúc', cc: 'Hai đường tròn gần tiếp xúc', ca: 'Đường tròn gần tiếp xúc', ext: 'Hình bị kéo giãn', mk: 'Dấu góc chật', ang: 'Góc của đa giác', orient: 'Hướng đặt hình', aspect: 'Khung quá dẹt', mem: 'Giữ cấu trúc', fid: 'Xa hình gốc', ratio: 'Tỉ lệ nét', cd: 'Đường kính giả' };

  /* ------------------------------------------------------------------ nhóm cài đặt trong hộp Xuất hình sang LaTeX */
  function statText() {
    const sup = GE.supported();
    if (!sup.ok) return '<span class="eng-mut">Engine chưa dùng được: ' + esc(sup.why) + '</span>' + (sup.fix ? ' <button type="button" class="sm" data-engfix="' + sup.code + '">' + esc(sup.fixLabel) + '</button>' : '');
    const parts = [];
    const slot = GE.slot();
    if (TZ.mode === 'auto' && on(TZ.engSize)) {
      const pend = GE.auto.pending.size > 0, e = GE.auto.last;
      parts.push(pend ? 'Engine đang tính cỡ hình…' : (TZ._autoEng && TZ._auto ? 'Cỡ hình do engine chọn: <b>' + f1(TZ._auto) + ' cm</b> (khung ' + esc(slot.label.toLowerCase()) + ')' : 'Cỡ hình: web tự chọn'));
      if (e && e.escalate && TZ._autoEng) parts.push('<span class="eng-warn">Hình dày: khung «' + esc(e.escalate.label) + '» sẽ thoáng hơn (cỡ ' + f1(e.escalate.size) + ' cm).</span>');
    } else parts.push(TZ.mode === 'auto' ? '<span class="eng-mut">Cỡ hình: web tự chọn như cũ. Bật “engine chọn khi Tự chọn” nếu muốn engine quyết định cỡ.</span>' : '<span class="eng-mut">Chọn "Cỡ hình: Tự chọn" rồi bật “engine chọn khi Tự chọn” để engine quyết định cỡ.</span>');
    return parts.join('<br>');
  }
  function updateStat() { const el = $1('#engstat'); if (el) el.innerHTML = statText(); }
  function injectSettings() {
    const host = $1('#tzset');
    if (!host || (typeof GS_CUR !== 'undefined' && GS_CUR !== 'plane') || host.querySelector('[data-grp="eng"]')) return;
    const sel = (k, arr) => `<select data-z="${k}" aria-label="${k}">${arr.map(([v, l]) => `<option value="${v}"${String(TZ[k]) === String(v) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    const chk = (k, l) => `<label class="chk"><input type="checkbox" data-z="${k}"${on(TZ[k]) ? ' checked' : ''}>${l}</label>`;
    const row = (l, h, c) => fld(l, h, c);
    const html = `<details class="grp" data-grp="eng"${TZ_OPEN.eng ? ' open' : ''}><summary>Engine thế hình<small>khung, cỡ hình, nhãn</small></summary><div class="gb">` +
      row('Đặt hình', 'eng.place', sel('place', PLACES) + (TZ.place === 'side' ? `<input type="number" data-z="slotW" value="${TZ.slotW}" min="4" max="16" step="0.5" style="width:70px" aria-label="Bề rộng khung cạnh đề (cm)"><span class="val">cm</span>` : '')) +
      row('Cỡ hình', 'eng.size', chk('engSize', 'engine chọn khi "Tự chọn"')) +
      row('Nhãn điểm', 'eng.lab', chk('engLab', 'engine đặt nhãn tránh nét, chấm')) +
      `<div class="eng-box"><div id="engstat" class="eng-stat">${statText()}</div><div class="eng-btns"><button type="button" class="primary" data-eng="opt">Thế hình đẹp…</button><button type="button" data-eng="eval">Đánh giá hình…</button></div></div>` +
      '</div></details>';
    const before = host.querySelector('[data-grp="axes"]') || host.querySelector('[data-grp="out"]');
    if (before) before.insertAdjacentHTML('beforebegin', html); else host.insertAdjacentHTML('beforeend', html);
  }
  const _tzBuild = root.tzBuild;
  root.tzBuild = function () { const r = _tzBuild.apply(this, arguments); try { injectSettings(); } catch (e) { console.warn('[GS-engine]', e); } return r; };
  const _tzRender = root.tzRender;
  root.tzRender = function () {
    const r = _tzRender.apply(this, arguments);
    try {
      const el = $1('#tzinfo');
      if (el && TZ.mode === 'auto' && GE.supported().ok && on(TZ.engSize)) el.textContent += GE.auto.pending.size ? ' · engine đang tính cỡ…' : (TZ._autoEng ? ' · cỡ do engine chọn' : '');
      updateStat();
    } catch (e) { /* bỏ qua */ }
    return r;
  };
  GE.onAuto = () => { try { tzSched(); updateStat(); } catch (e) { /* bỏ qua */ } };
  const tzset = $1('#tzset');
  if (tzset) {
    tzset.addEventListener('input', e => {                       // chạy SAU bộ xử lý chung của web (đăng ký trước)
      const k = e.target && e.target.dataset && e.target.dataset.z;
      if (!k) return;
      if (k === 'docpt') { GE.syncDocPt(); tzSave(); tzSched(); }
      else if (k === 'place') { GE.auto.cache.clear(); tzSave(); tzBuild(); tzSched(); }
      else if (k === 'slotW') { GE.auto.cache.clear(); tzSave(); tzSched(); }
      else if (k === 'engSize') { GE.syncDocPt(); GE.auto.cache.clear(); tzSave(); tzSched(); }
      else if (k === 'engLab') { GE.syncDocPt(); tzSave(); tzSched(); }
    });
    tzset.addEventListener('click', e => {
      const fx = e.target.closest && e.target.closest('[data-engfix]');
      if (fx) { if (GE.applyFix(fx.dataset.engfix)) { try { tzSave(); tzBuild(); tzSched(); } catch (er) { /* bỏ qua */ } } return; }
      const b = e.target.closest && e.target.closest('[data-eng]'); if (!b) return;
      if (b.dataset.eng === 'opt') openOptimize(); else openEval();
    });
  }

  /* ------------------------------------------------------------------ hộp thoại */
  const ICON_OPT = '<svg class="ic" viewBox="0 0 24 24" focusable="false"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/></svg>';
  const ICON_EVAL = '<svg class="ic" viewBox="0 0 24 24" focusable="false"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.3 1.3L7 5M3.5 12l1.3 1.3L7 11M3.5 18l1.3 1.3L7 17"/></svg>';
  doc.body.insertAdjacentHTML('beforeend', '<dialog id="gsb" aria-labelledby="gsbt"><div class="gsb-h"><h2 id="gsbt">Thế hình đẹp</h2><span class="gsb-sub" id="gsbs"></span><button type="button" class="ghost" data-a="close">Đóng</button></div><div class="gsb-b" id="gsbb"></div><div class="gsb-f" id="gsbf"></div></dialog>');
  const dlg = $1('#gsb'), body = $1('#gsbb'), foot = $1('#gsbf'), title = $1('#gsbt'), sub = $1('#gsbs');
  const S = { mode: null, model: null, out: null, sel: 0, shape: true, free: false, keepM: true, level: 'quick', fixed: new Set(), token: null, thumbs: null, useAuto: true, ev: null };

  function openDlg(t, s) { title.textContent = t; sub.textContent = s || ''; if (!dlg.open) dlg.showModal(); }
  const waitHTML = t => '<div class="gsb-wait"><span class="gsb-spin" aria-hidden="true"></span><span>' + esc(t) + '</span></div>';
  function showErr(e) {
    S.mode = 'err';
    body.innerHTML = '<div class="gsb-err"><b>Engine chưa làm được:</b> ' + esc((e && e.message) || e) + '</div>';
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button>';
    console.warn('[GS-engine]', e);
  }
  function relaxScene() { try { if (S.model) S.model.restore(); } catch (e) { /* bỏ qua */ } }
  // Engine chưa dùng được: nêu từng điều kiện (✓/✗), chỗ cần đổi và nút sửa; sửa xong thì chạy tiếp việc người dùng đang mở
  function viewBlocked() {
    S.mode = 'blocked';
    const cs = GE.checks(), bad = cs.filter(x => !x.ok), fixable = bad.length > 0 && bad.every(x => x.fix);
    body.innerHTML = '<p class="gsb-lead">Engine chỉ làm việc trên <b>hình hình học phẳng thuần tuý</b>. Hiện chưa đủ điều kiện:</p><ul class="gsb-chk">' +
      cs.map(x => `<li class="${x.ok ? 'ok' : 'bad'}"><span class="gsb-st" aria-hidden="true">${x.ok ? '✓' : '✗'}</span><span class="gsb-tx"><b>${esc(x.label)}</b>${x.ok ? '' : '<small>' + esc(x.bad) + '</small>'}</span>${!x.ok && x.fix ? `<button type="button" class="sm" data-a="fix" data-k="${x.k}">${esc(x.fix.label)}</button>` : ''}</li>`).join('') + '</ul>';
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button>' + (fixable ? '<button type="button" class="primary" data-a="fixall">Sửa và tiếp tục</button>' : '');
  }
  function blocked(then, ttl) { S.then = then; openDlg(ttl, 'cần đủ điều kiện sau'); viewBlocked(); }
  function afterFix() { if (GE.supported().ok) { const f = S.then; S.then = null; if (f) f(); } else viewBlocked(); try { if (typeof tzBuild === 'function' && $1('#tz') && $1('#tz').open) { tzBuild(); tzSched(); } } catch (e) { /* bỏ qua */ } }

  // ---- 1. TUỲ CHỌN
  async function openOptimize() {
    const sup = GE.supported();
    if (!sup.ok) { blocked(openOptimize, 'Thế hình đẹp'); return; }
    S.mode = 'prep'; S.out = null; S.thumbs = null;
    openDlg('Thế hình đẹp', 'engine chỉnh vị trí điểm tự do, chọn hướng, cỡ hình và nhãn');
    body.innerHTML = waitHTML('Engine đang phân tích hình…');
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button>';
    try { relaxScene(); S.model = await GE.prepare({ slot: GE.slot() }); S.fixed = new Set(); S.keepM = true; viewOptions(); }
    catch (e) { showErr(e); }
  }
  function chipsHTML(m) {
    const desc = GE.describeModel(m);
    return desc.map(e => {
      const why = e.why.length ? ' title="' + esc(e.why.join('; ')) + '"' : '';
      if (e.gauge) return `<span class="gsb-chip base" title="Dùng làm mốc toạ độ của hình (giữ nguyên để tránh thừa bậc tự do)">${esc(e.name)} <small>mốc</small></span>`;
      if (e.free === 0) return `<span class="gsb-chip lock"${why}>${esc(e.name)} <small>${S.fixed.has(e.name) ? 'giữ nguyên' : 'khoá'}</small></span>`;
      const partial = e.free < e.n ? ' <small>một phần</small>' : '';
      return `<label class="gsb-chip"${why}><input type="checkbox" data-fx="${esc(e.name)}" checked>${esc(e.name)}${partial}</label>`;
    }).join('');
  }
  function lockedHTML(m) {
    const items = GE.describeModel(m).filter(e => e.why.length);
    if (!items.length) return '';
    return '<details class="gsb-det"><summary>Vì sao một số điểm bị khoá (' + items.length + ')</summary><ul class="gsb-ul">' + items.map(e => `<li><b>${esc(e.name)}</b>: ${esc(e.why.join('; '))}</li>`).join('') + '</ul></details>';
  }
  function viewOptions() {
    S.mode = 'opt';
    const m = S.model, slot = GE.slot();
    const pair = GE.orientPair(m, S.free);
    GE.finalize(m, { pairNames: pair.pair, fixedNames: [...S.fixed], shape: S.shape, keepMeasures: S.keepM });
    const sc = m.f0.sc, nFree = m.free.length;
    const orientTxt = !m.rotOK ? 'Hình có đối tượng phụ thuộc toạ độ tuyệt đối nên không xoay được.' : S.free ? 'Xoay tự do theo quy ước hình học (tam giác: đáy nằm ngang, đỉnh ở trên).' : (pair.lock != null ? `Giữ hướng đã vẽ: đáy <b>${esc(pair.pair.join(''))}</b> xoay tối đa ±${pair.lock}° để nét thẳng hẳn.` : `Không có nét nằm ngang: engine xoay mềm theo nét dài nhất <b>${esc(pair.pair.join(''))}</b>.`);
    const ml = GE.measuresOf(), measTxt = ml.length ? ml.slice(0, 4).map(esc).join('; ') + (ml.length > 4 ? '; … (' + ml.length + ' số đo)' : '') : '';
    const placeSel = '<select data-o="place" aria-label="Đặt hình">' + PLACES.map(([v, l]) => `<option value="${v}"${TZ.place === v ? ' selected' : ''}>${l}</option>`).join('') + '</select>' + (TZ.place === 'side' ? `<input type="number" data-o="slotW" value="${TZ.slotW}" min="4" max="16" step="0.5" style="width:70px" aria-label="Bề rộng khung (cm)"> cm` : '');
    body.innerHTML = `<p class="gsb-lead">Hình có <b>${sc.P.length}</b> điểm, <b>${sc.S.length}</b> nét, <b>${sc.Cc.length}</b> đường tròn. Engine chỉ <b>nhích nhẹ</b> vị trí các điểm tự do cho thoáng; mọi tính chất (thuộc, thẳng hàng, song song, vuông góc, bằng nhau, tiếp xúc…) được giữ nguyên.</p>
<div class="gsb-hint gsb-typed">Lưu ý: độ dài hay góc của đề mà thầy gõ thẳng thành toạ độ số (ví dụ <code>B=(5,0)</code> vì AB = 5) thì engine không biết đó là giả thiết. Muốn giữ, bỏ dấu ✓ ở điểm đó hoặc chọn «Giữ nguyên dạng hình».</div>
<div class="gsb-opts">
 <fieldset><legend>Cách làm</legend>
  <label class="gsb-r"><input type="radio" name="gsb-sh" data-o="shape" value="1"${S.shape ? ' checked' : ''}> <span><b>Thế hình đẹp</b>: nhích điểm tự do, chọn hướng, cỡ và nhãn</span></label>
  <label class="gsb-r"><input type="radio" name="gsb-sh" data-o="shape" value="0"${S.shape ? '' : ' checked'}> <span><b>Giữ nguyên dạng hình</b>: chỉ chọn hướng, cỡ và nhãn</span></label>
  ${measTxt ? `<label class="gsb-r gsb-keepm"><input type="checkbox" data-o="keepm"${S.keepM ? ' checked' : ''}${S.shape ? '' : ' disabled'}> <span><b>Giữ nguyên số đo đang hiện trên hình</b>: ${measTxt}</span></label>` : ''}
 </fieldset>
 <fieldset><legend>Hướng</legend>
  <label class="gsb-r"><input type="checkbox" data-o="free"${S.free ? ' checked' : ''}${m.rotOK ? '' : ' disabled'}> <span>Cho phép xoay tự do</span></label>
  <div class="gsb-hint">${orientTxt}</div>
 </fieldset>
 <fieldset><legend>Đặt hình và mức tìm</legend>
  <div class="gsb-line"><span>Đặt hình</span>${placeSel}</div>
  <div class="gsb-line"><span>Mức tìm</span><label class="gsb-r"><input type="radio" name="gsb-lv" data-o="level" value="quick"${S.level === 'quick' ? ' checked' : ''}> Nhanh (vài giây)</label><label class="gsb-r"><input type="radio" name="gsb-lv" data-o="level" value="full"${S.level === 'full' ? ' checked' : ''}> Kỹ (lâu hơn)</label></div>
 </fieldset>
</div>
${S.shape ? `<div class="gsb-sec"><div class="gsb-secT">Các điểm được phép nhích${nFree ? '' : ' (không có)'}</div><div class="gsb-chips">${chipsHTML(m)}</div>${nFree ? '' : '<div class="gsb-hint">Mọi điểm đều bị khoá bởi tính chất của hình (hoặc đã được giữ nguyên) nên engine chỉ chọn hướng, cỡ và nhãn.' + (m.keepM ? ' Nếu các số đo đang hiện chỉ để xem (không phải giả thiết của đề), bỏ dấu ✓ «Giữ nguyên số đo đang hiện trên hình» ở trên để engine được nhích điểm.' : '') + '</div>'}${lockedHTML(m)}</div>` : ''}
${m.notes.length ? '<div class="gsb-note">' + m.notes.map(esc).join('<br>') + '</div>' : ''}
${m.unknownLabels && m.unknownLabels.length ? '<div class="gsb-hint">Nhãn chưa có số đo thật (ước lượng): ' + m.unknownLabels.map(esc).join(', ') + '</div>' : ''}`;
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button><button type="button" class="primary" data-a="run">Chạy thế hình đẹp</button>';
  }

  // ---- 2. CHẠY
  function setProgress(f, n) {
    const bar = $1('#gsbp'), tx = $1('#gsbpt');
    if (bar) bar.style.width = Math.round(100 * f) + '%';
    if (tx) tx.textContent = Math.round(100 * f) + '% · ' + n + ' lần dựng hình';
  }
  async function doRun() {
    S.mode = 'run'; S.token = { cancel: false }; S.thumbs = null;
    body.innerHTML = '<div class="gsb-run"><div class="gsb-run-t">Đang tìm thế hình đẹp nhất…</div><div class="gsb-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="gsbp"></i></div><div class="gsb-hint" id="gsbpt">0%</div><div class="gsb-hint">Thầy cứ để yên: hình trong trang vẽ không bị đổi cho đến khi bấm Áp dụng.</div></div>';
    foot.innerHTML = '<button type="button" data-a="cancel">Huỷ</button>';
    const slot = GE.slot();
    try {
      const out = await GE.run({ model: S.model, shape: S.shape, freeRotate: S.free, keepMeasures: S.keepM, level: S.level, fixedNames: [...S.fixed], slot }, setProgress, S.token);
      S.out = out; S.sel = 0;
      try { S.thumbs = { before: GE.renderState(out, 'before', 'b'), cands: out.cands.slice(0, 3).map((c, i) => GE.renderState(out, i, 'c' + i)) }; } catch (e) { console.warn('[GS-engine] không vẽ được hình thu nhỏ', e); S.thumbs = null; }
      viewResult();
    } catch (e) {
      relaxScene();
      if (e && e.cancelled) { viewOptions(); toast('Đã huỷ.'); } else showErr(e);
    }
  }

  // ---- 3. KẾT QUẢ
  function partsTable(a, b) {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})].filter(k => !['mem', 'fid'].includes(k)));
    const rows = [...keys].map(k => ({ k, a: (a && a[k]) || 0, b: (b && b[k]) || 0 })).filter(r => r.a > 0.5 || r.b > 0.5).sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b)).slice(0, 8);
    if (!rows.length) return '<div class="gsb-hint">Không có điểm phạt đáng kể ở cả hai bản.</div>';
    return '<table class="gsb-tb"><thead><tr><th>Điểm trừ</th><th>Trước</th><th>Sau</th></tr></thead><tbody>' + rows.map(r => `<tr><td>${esc(PART_VN[r.k] || r.k)}</td><td>${f1(r.a, 0)}</td><td class="${r.b < r.a - 0.5 ? 'good' : r.b > r.a + 0.5 ? 'badv' : ''}">${f1(r.b, 0)}</td></tr>`).join('') + '</tbody></table>';
  }
  function viewResult() {
    S.mode = 'res';
    const o = S.out, c = o.cands[S.sel], bef = o.before && o.before.at_size;
    const th = S.thumbs, cap = (t, x) => `<div class="gsb-cap">${t}</div>`;
    const phiDeg = (c.phi || 0) * 180 / Math.PI;
    const ratio = bef && bef.total > 0 ? c.score / bef.total : null;
    const verdict = ratio == null ? '' : ratio <= 0.5 ? '<span class="good">đẹp hơn rõ rệt</span>' : ratio <= 0.85 ? '<span class="good">đẹp hơn</span>' : ratio <= 1.05 ? '<span>gần như không đổi (hình đã ổn)</span>' : '<span class="badv">không tốt hơn bản hiện tại</span>';
    const pv = (t) => t ? `<div class="gsb-pv">${t.svg}</div>` : '<div class="gsb-pv none">(không vẽ được bản xem trước)</div>';
    const candBtns = o.cands.slice(0, 3).map((x, i) => `<button type="button" class="gsb-cb${i === S.sel ? ' on' : ''}" data-a="pick" data-i="${i}" aria-pressed="${i === S.sel}">Phương án ${i + 1}<small>${f1(x.score, 0)} điểm · ${f1(x.size)} cm${x.tag === 'goc' ? ' · giữ dạng gốc' : ''}</small></button>`).join('');
    const eff = th && th.cands[S.sel] ? th.cands[S.sel].eff : null;
    const esc2 = o.escalate ? `<div class="gsb-note warn">Hình khá dày ở khung «${esc(o.slot.label)}» (điểm phụ thuộc cỡ ${f1(o.escalate.d_base, 0)}). Ở khung «${esc(o.escalate.label)}» sẽ thoáng hơn (${f1(o.escalate.d_alt, 0)}, cỡ ${f1(o.escalate.size)} cm). <button type="button" class="sm" data-a="wide">Dùng khung này và chạy lại</button></div>` : '';
    const pinTxt = o.model.pins.length ? `<details class="gsb-det"><summary>Tính chất được giữ nguyên (${o.model.pins.length} tham số bị khoá)</summary><ul class="gsb-ul">${o.model.pins.slice(0, 40).map(p => `<li><b>${esc(p.name)}</b>: ${esc(p.why)}</li>`).join('')}</ul></details>` : '';
    body.innerHTML = `<div class="gsb-two">
  <div class="gsb-card">${cap('Hiện tại')}${pv(th && th.before)}<div class="gsb-sc">Điểm phạt: <b>${bef ? f1(bef.total, 0) : '—'}</b></div></div>
  <div class="gsb-card after">${cap('Đề xuất · phương án ' + (S.sel + 1))}${pv(th && th.cands[S.sel])}<div class="gsb-sc">Điểm phạt: <b>${f1(c.score, 0)}</b> ${verdict}</div></div>
</div>
<div class="gsb-cands">${candBtns}</div>
<ul class="gsb-sum">
 <li><b>Cỡ hình</b>: ${f1(eff || c.size)} cm trong khung «${esc(o.slot.label)}»${S.useAuto ? '' : ''}</li>
 <li><b>Hướng</b>: ${o.allowRot ? (Math.abs(phiDeg) < 0.05 ? 'giữ nguyên' : 'xoay ' + (phiDeg > 0 ? '+' : '') + f1(phiDeg, 1) + '°') + (o.freeMode ? ' (xoay tự do)' : (o.lockDeg != null ? ' (khoá ±' + o.lockDeg + '°, đáy ' + esc(o.pair.pair.join('')) + ')' : '')) : 'không xoay (hình có phụ thuộc toạ độ tuyệt đối)'}</li>
 <li><b>Điểm tự do được nhích</b>: ${o.k ? esc([...new Set(o.model.free.map(p => p.name))].join(', ')) : (S.shape ? 'không (mọi điểm bị khoá bởi tính chất hoặc số đo đang hiện của hình)' : 'không (bạn chọn giữ nguyên dạng hình)')}</li>
</ul>
${partsTable(bef && bef.parts, c.parts)}
${esc2}${pinTxt}
${o.notes && o.notes.length ? '<div class="gsb-hint">' + o.notes.map(esc).join('<br>') + '</div>' : ''}
<label class="gsb-r gsb-auto"><input type="checkbox" data-o="useAuto"${S.useAuto ? ' checked' : ''}> <span>Dùng cỡ hình do engine chọn (đặt "Cỡ hình" = Tự chọn, không co giãn)</span></label>
<div class="gsb-hint">Làm xong trong ${f1(o.ms / 1000)} giây, ${o.evals} lần dựng hình. Bản gốc chưa bị đổi: chỉ khi bấm Áp dụng mới ghi vào trang vẽ, và Ctrl+Z hoàn tác được.</div>`;
    foot.innerHTML = '<button type="button" data-a="close">Đóng, không áp dụng</button><button type="button" data-a="again">Chọn lại tuỳ chọn</button><button type="button" class="primary" data-a="apply">Áp dụng</button>';
  }
  function doApply() {
    const o = S.out, idx = S.sel;
    try {
      GE.apply(o, idx);
      if (S.useAuto && (TZ.mode !== 'auto' || TZ.fit)) { TZ.mode = 'auto'; TZ.fit = false; tzSave(); }
      commit();
      S.out = null; S.model = null; S.thumbs = null; S.mode = null;
      dlg.close();
      toast('Đã áp dụng thế hình đẹp (phương án ' + (idx + 1) + '). Ctrl+Z để hoàn tác.');
      const tz = $1('#tz'); if (tz && tz.open) { tzBuild(); tzSched(); }
    } catch (e) { showErr(e); }
  }

  // ---- 4. ĐÁNH GIÁ HÌNH
  const LV = { bad: ['gsb-lv bad', 'Lỗi'], warn: ['gsb-lv warn', 'Nên xem'], info: ['gsb-lv info', 'Gợi ý'] };
  function sparkBars(tab, chosen) {
    if (!tab || !tab.length) return '';
    if (Math.max(...tab.map(t => t.d)) < 1) return '<div class="gsb-hint">Ở mọi cỡ thử (' + f1(tab[0].s) + '–' + f1(tab[tab.length - 1].s) + ' cm) chấm, nét và nhãn đều thoáng nên engine lấy cỡ nhỏ nhất vẫn rõ chữ.</div>';
    const mx = Math.max(...tab.map(t => t.d), 1), W = 300, H = 56, bw = W / tab.length;
    const bars = tab.map((t, i) => { const h = Math.max(2, Math.round((H - 14) * Math.min(1, t.d / mx))); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${H - 12 - h}" width="${(bw - 4).toFixed(1)}" height="${h}" rx="2" class="${t.s === chosen ? 'sel' : ''}"><title>${f1(t.s)} cm: điểm phụ thuộc cỡ ${f1(t.d, 0)}</title></rect><text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 1}" text-anchor="middle">${f1(t.s, 1)}</text>`; }).join('');
    return `<svg class="gsb-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="Điểm phạt phụ thuộc cỡ hình theo từng cỡ thử">${bars}</svg>`;
  }
  async function openEval() {
    const sup = GE.supported();
    if (!sup.ok) { blocked(openEval, 'Đánh giá hình'); return; }
    S.mode = 'eval';
    openDlg('Đánh giá hình', 'engine đo hình hiện tại, không sửa gì');
    body.innerHTML = waitHTML('Engine đang đo hình…');
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button>';
    try { S.ev = await GE.evaluate(); viewEval(S.ev); } catch (e) { showErr(e); }
  }
  function viewEval(r) {
    if (!r.ok) { showErr(new Error(r.why)); return; }
    const nb = r.lint.filter(q => q.lv === 'bad').length, nw = r.lint.filter(q => q.lv === 'warn').length, ni = r.lint.filter(q => q.lv === 'info').length;
    const head = r.verdict === 'ok' ? '<div class="gsb-ver ok"><b>Hình ổn.</b> Engine không thấy lỗi trình bày' + (ni ? ' (có ' + ni + ' gợi ý nhỏ)' : '') + '.</div>'
      : r.verdict === 'warn' ? `<div class="gsb-ver warn"><b>Có ${nw} chỗ nên xem lại.</b> Không có lỗi nặng.</div>` : `<div class="gsb-ver bad"><b>Có ${nb} lỗi trình bày cần sửa</b>${nw ? ', ' + nw + ' chỗ nên xem lại' : ''}.</div>`;
    const sz = r.size;
    const sizeTxt = `Đang dùng <b>${f1(sz.used)} cm</b> (${({ auto: 'tự chọn', max: 'chiều lớn nhất', width: 'theo chiều rộng', height: 'theo chiều cao', unit: '1 đơn vị =' })[sz.mode] || sz.mode})` + (sz.recommended != null ? `; engine khuyên <b>${f1(sz.recommended)} cm</b>` : '') + ` · khung «${esc(sz.slotLabel)}»`;
    const LINT_CAP = 10;
    const liHTML = q => { const names = (q.objs || []).filter(Boolean); return `<li class="${LV[q.lv][0]}"><span class="tag">${LV[q.lv][1]}</span><span class="msg">${esc(q.msg)}</span>${names.length ? `<button type="button" class="sm" data-a="select" data-n="${esc(names.join(','))}">Chọn trên hình</button>` : ''}</li>`; };
    // danh sách dài (hình dày) chỉ hiện 10 mục đầu (đã xếp nặng → nhẹ); phần còn lại mở bằng nút
    const items = r.lint.length ? '<ul class="gsb-lint">' + r.lint.slice(0, LINT_CAP).map(liHTML).join('') + '</ul>'
      + (r.lint.length > LINT_CAP ? `<button type="button" class="sm gsb-more" data-a="more">Xem thêm ${r.lint.length - LINT_CAP} mục…</button><ul class="gsb-lint" hidden>` + r.lint.slice(LINT_CAP).map(liHTML).join('') + '</ul>' : '') : '';
    const esc2 = sz.escalate ? `<div class="gsb-note warn">Hình khá dày: ở khung «${esc(sz.escalate.label)}» sẽ thoáng hơn (cỡ ${f1(sz.escalate.size)} cm).</div>` : '';
    const ori = r.orient ? `<li><b>Hướng</b>: đáy theo luật mặc định là <b>${esc(r.orient.base.join(''))}</b> (${esc(r.orient.why)})${r.orient.lock != null ? ', được giữ ±' + r.orient.lock + '°' : ''}.</li>` : '';
    body.innerHTML = head + `<ul class="gsb-sum"><li><b>Cỡ hình</b>: ${sizeTxt}.</li><li><b>Khung</b>: hình rộng ${f1(r.frame.w)} × ${f1(r.frame.h)} cm (khung ${f1(r.frame.capw)} × ${f1(r.frame.caph)} cm).</li>${ori}<li><b>Thành phần</b>: ${r.counts.points} điểm, ${r.counts.strokes} nét, ${r.counts.circles} đường tròn${r.score ? '; điểm phạt tổng ' + f1(r.score.total, 0) : ''}.</li></ul>` + (r.lint.length ? '<div class="gsb-secT">Phát hiện</div>' + items : '') + esc2 + (sz.table ? '<div class="gsb-secT">Điểm phạt phụ thuộc cỡ hình (thấp là thoáng)</div>' + sparkBars(sz.table, sz.grid) : '') +
      (r.unknownLabels && r.unknownLabels.length ? '<div class="gsb-hint">Nhãn chưa có số đo thật (ước lượng): ' + r.unknownLabels.map(esc).join(', ') + '</div>' : '') + (r.autoError ? '<div class="gsb-hint">Không đo được cỡ hình: ' + esc(r.autoError) + '</div>' : '');
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button><button type="button" class="primary" data-a="opt">Thế hình đẹp…</button>';
  }
  function selectNames(names) {
    const ids = objs.filter(o => isP(o) && names.includes(o.n)).map(o => o.id);
    if (!ids.length) return;
    dlg.close(); const tz = $1('#tz'); if (tz && tz.open) tz.close();
    try { msSet(ids); refresh(); } catch (e) { /* bỏ qua */ }
  }

  /* ------------------------------------------------------------------ sự kiện chung của hộp thoại */
  dlg.addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a) return;
    switch (a.dataset.a) {
      case 'close': relaxScene(); S.then = null; dlg.close(); break;
      case 'fix': if (GE.applyFix(a.dataset.k)) afterFix(); break;
      case 'fixall': { for (const x of GE.checks()) if (!x.ok && x.fix) x.fix.run(); afterFix(); break; }
      case 'cancel': if (S.token) S.token.cancel = true; break;
      case 'run': doRun(); break;
      case 'again': viewOptions(); break;
      case 'apply': doApply(); break;
      case 'pick': S.sel = +a.dataset.i; viewResult(); break;
      case 'wide': TZ.place = 'wide'; tzSave(); GE.auto.cache.clear(); doRun(); break;
      case 'opt': openOptimize(); break;
      case 'select': selectNames(a.dataset.n.split(',')); break;
      case 'more': { const nx = a.nextElementSibling; if (nx) nx.hidden = false; a.remove(); break; }
    }
  });
  dlg.addEventListener('change', e => {
    const t = e.target; if (!t.dataset) return;
    if (t.dataset.fx != null) { if (t.checked) S.fixed.delete(t.dataset.fx); else S.fixed.add(t.dataset.fx); viewOptions(); return; }
    switch (t.dataset.o) {
      case 'shape': S.shape = t.value === '1'; viewOptions(); break;
      case 'keepm': S.keepM = !!t.checked; viewOptions(); break;
      case 'free': S.free = t.checked; viewOptions(); break;
      case 'level': S.level = t.value; break;
      case 'place': TZ.place = t.value; tzSave(); GE.auto.cache.clear(); viewOptions(); break;
      case 'slotW': { const v = +t.value; if (v >= 4 && v <= 16) { TZ.slotW = v; tzSave(); GE.auto.cache.clear(); } break; }
      case 'useAuto': S.useAuto = t.checked; break;
    }
  });
  dlg.addEventListener('cancel', e => { if (S.mode === 'run') { e.preventDefault(); if (S.token) S.token.cancel = true; } });
  dlg.addEventListener('close', () => { if (S.mode !== 'run') relaxScene(); });

  /* ------------------------------------------------------------------ nút trên thanh đầu trang */
  const topA = $1('.top-actions'), thmBtn = $1('#thm');
  function mkBtn(id, svg, titleTxt, fn) {
    const b = doc.createElement('button'); b.id = id; b.type = 'button'; b.className = 'ib'; b.title = titleTxt; b.setAttribute('aria-label', titleTxt); b.innerHTML = svg;
    b.addEventListener('click', fn); if (topA && thmBtn) topA.insertBefore(b, thmBtn); else if (topA) topA.appendChild(b); return b;
  }
  const bOpt = mkBtn('gsbBtn', ICON_OPT, 'Thế hình đẹp: engine chỉnh vị trí điểm, hướng, cỡ hình, nhãn (không đổi tính chất)', () => openOptimize());
  const bEval = mkBtn('gsbEval', ICON_EVAL, 'Đánh giá hình: engine đo lỗi trình bày của hình hiện tại', () => openEval());
  function syncBtns() { const ok = typeof GS_CUR === 'undefined' || GS_CUR === 'plane'; [bOpt, bEval].forEach(b => { b.hidden = !ok; }); }
  syncBtns(); doc.addEventListener('click', () => setTimeout(syncBtns, 60), true);

  /* ------------------------------------------------------------------ API NHÚNG (iframe): getTikz mở rộng + gs_optimize / gs_evaluate / gs_lint */
  (function embed() {
    if (root.parent === root) return;
    const allowed = new Set((root.GS_CONFIG && root.GS_CONFIG.allowedOrigins) || []);
    let ref = null; try { ref = doc.referrer ? new URL(doc.referrer).origin : null; } catch (e) { /* bỏ qua */ }
    const okOrigin = o => allowed.size ? allowed.has(o) : (o === ref || o === location.origin);
    const post = (m, o) => { try { parent.postMessage(Object.assign({ gs: 1 }, m), o); } catch (e) { /* bỏ qua */ } };
    const TIKZ_KEYS = ['size', 'mode', 'fit', 'font', 'lw', 'pt', 'prec', 'wrap', 'cap', 'lab', 'engine'], ENG_KEYS = ['docpt', 'place', 'slotW', 'engLab', 'engSize'];
    const ops = {
      async getTikz(a) {
        const opts = a.options || {}, o = {}, kept = {};
        for (const k of TIKZ_KEYS) if (k in opts) o[k] = opts[k];
        for (const k of ENG_KEYS) if (k in opts) { kept[k] = TZ[k]; TZ[k] = k === 'docpt' ? String(opts[k]) : opts[k]; }
        try {
          if ('docpt' in kept || 'engLab' in kept || 'engSize' in kept) GE.syncDocPt();
          if ('place' in kept || 'slotW' in kept || 'engSize' in kept) GE.auto.cache.clear();
          await GE.ensureAuto(o);
          const out = tzGenerate(o);   // bản chính để article luôn 12 pt; chỉ khi gọi API với docpt thì đổi tiêu đề theo cỡ đã chọn
          return ('docpt' in kept && o.wrap === 'article' && [10, 11, 12].includes(+TZ.docpt)) ? out.replace(/\\documentclass\[([^\]]*?)12pt([^\]]*)\]\{article\}/, (m, a, b) => '\\documentclass[' + a + (+TZ.docpt) + 'pt' + b + ']{article}') : out;
        } finally { for (const k in kept) TZ[k] = kept[k]; if ('docpt' in kept || 'engLab' in kept || 'engSize' in kept) GE.syncDocPt(); if ('place' in kept || 'slotW' in kept || 'engSize' in kept) GE.auto.cache.clear(); }
      },
      async gs_evaluate() { return GE.evaluate(); },
      async gs_lint() { const r = await GE.evaluate(); return r.ok ? { ok: true, verdict: r.verdict, lint: r.lint, orient: r.orient } : r; },
      async gs_optimize(a) {
        const opts = a.options || {}, sup = GE.supported(); if (!sup.ok) throw new Error(sup.why);
        const slot = GE.slot(opts.place, opts.slotW), model = await GE.prepare({ slot });
        const out = await GE.run({ model, shape: opts.shape !== false, freeRotate: !!opts.freeRotate, keepMeasures: opts.keepMeasures !== false, level: opts.level, fixedNames: opts.fixedNames || [], slot });
        const res = {
          ok: true, ms: Math.round(out.ms), evals: out.evals, slot: out.slot.id, orient: { base: out.pair.pair, why: out.pair.why, lock: out.lockDeg },
          free: [...new Set(out.model.free.map(p => p.name))], pins: out.model.pins, notes: out.notes, escalate: out.escalate,
          before: out.before && out.before.at_size ? { score: out.before.at_size.total, parts: out.before.at_size.parts } : null,
          candidates: out.cands.map(c => ({ tag: c.tag, score: c.score, size: c.size, phiDeg: +(((c.phi || 0) * 180 / Math.PI).toFixed(2)), parts: c.parts })),
          applied: false,
        };
        if (opts.apply) { GE.apply(out, Math.max(0, Math.min(out.cands.length - 1, +opts.candidate || 0))); commit(); res.applied = true; }
        return res;
      },
    };
    const hasOp = op => typeof op === 'string' && Object.prototype.hasOwnProperty.call(ops, op);
    const onMsg = e => {
      const d = e.data;
      if (!d || d.gs !== 1 || e.source !== parent || !okOrigin(e.origin) || !hasOp(d.op)) return;
      e.stopImmediatePropagation();                                    // chặn bộ xử lý cũ (nó sẽ trả lời "Lệnh không hỗ trợ" hoặc getTikz cũ)
      Promise.resolve().then(() => ops[d.op](d)).then(v => post({ id: d.id, ok: true, value: v }, e.origin), x => post({ id: d.id, ok: false, error: String((x && x.message) || x) }, e.origin));
    };
    /* Chrome chạy các bộ xử lý 'message' của window theo THỨ TỰ ĐĂNG KÝ (không ưu tiên pha bắt), mà bộ xử lý cũ của app.js đăng ký trước.
       Vì vậy index.html có đoạn nhận thư đặt TRƯỚC app.js (window.__gsEarly): nó giữ lệnh của engine trong hàng đợi tới khi engine nạp xong rồi mới giao cho onMsg. */
    const E = root.__gsEarly;
    if (E) { E.h = onMsg; E.q.splice(0).forEach(onMsg); }
    else root.addEventListener('message', onMsg, true);               // index.html cũ không có đoạn nhận sớm: dùng pha bắt (chỉ đủ trên trình duyệt chạy pha bắt trước)
  })();

  GE.ui = { openOptimize, openEval, state: S };
  console.info('[GS-engine] sẵn sàng · cỡ chữ tài liệu ' + GE.docpt + ' pt');
})(window);
