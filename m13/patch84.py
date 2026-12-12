#!/usr/bin/env python3
# patch84: ba lỗi người dùng báo ở v14.2
#  (a) "bôi đen" chữ (số trên trục, nhãn điểm) khi rê / kéo điểm / bấm đúp trên trang vẽ: GeoGebra không bao giờ bị thế
#      => tắt chọn chữ trên toàn giao diện, chỉ giữ ở ô nhập, vùng mã, văn bản trong hộp thoại
#  (b) xem trước khi dựng hình (đường song song, vuông góc, chân đường vuông góc, tiếp tuyến, v.v.) bị vẽ sai hoặc mất:
#      điểm ảo dưới con trỏ mang mã -1 và đối tượng ảo mang mã -2, trùng mã hai trục toạ độ (-1 = Ox, -2 = Oy) mà patch78 mang từ v9.6
#      sang (byId(-1) trả về trục Ox chứ không phải điểm ảo) => ghost vẽ theo trục Ox, hoặc không có ghost.
#      => mã của đối tượng ảo ≤ -1e9 (không thể trùng trục -1, -2 hay cạnh đa giác -1000…), byId tìm chúng trong objs;
#         ghost dùng cả đối tượng đang trỏ vào (đường thẳng đang hover) như một cú bấm thật sẽ làm.
#  (c) engine báo "Đang bật hệ trục toạ độ" dù trang vẽ không có trục: đó là tuỳ chọn trục của HỘP XUẤT TikZ (độc lập với trang vẽ),
#      và nó bị "dính" bật mãi sau khi từng vẽ một đồ thị rồi xoá.
#      => (1) tuỳ chọn trục của hình xuất tự theo hình khi người dùng chưa tự chọn (có đồ thị thì bật, hết đồ thị thì tắt lại);
#         (2) engine nêu rõ từng điều kiện dùng (✓/✗), chỉ đúng chỗ đặt (tên hộp, tên mục) và sửa bằng một cú bấm.
import re, sys, shutil
R = '/home/claude/gs/m13/'
APP, FEA, CSS = R + 'src/app.js', R + 'src/features.js', R + 'src/app.css'
BR, UI, ECSS = R + 'src/engine/gs_bridge.js', R + 'src/engine/gs_ui.js', R + 'src/engine/gs_engine.css'
rd = lambda p: open(p, encoding='utf-8').read()
wr = lambda p, s: open(p, 'w', encoding='utf-8').write(s)
t, f, c, br, ui, ec = rd(APP), rd(FEA), rd(CSS), rd(BR), rd(UI), rd(ECSS)
if 'function autoAxes(' in t:
    print('patch84 đã áp rồi'); sys.exit(0)
for p in (APP, FEA, CSS, BR, UI, ECSS):
    shutil.copyfile(p, p + '.bak-r84')

def rep1(s, old, new, tag):
    n = s.count(old); assert n == 1, (tag, n); return s.replace(old, new)

# ================= (b) mã của điểm ảo / đối tượng ảo =================
t = rep1(t, "let objs=[],nid=1;const byId=id=>id<0?pseudoObj(id):objs.find(o=>o.id===id);",
"""let objs=[],nid=1;
// id âm: -1, -2 là hai trục toạ độ; ≤ -1000 là cạnh đa giác (pseudoObj); ≤ -1e9 là điểm / đối tượng ẢO của bản xem trước khi dựng hình (nằm trong objs trong lúc vẽ)
const byId=id=>id<0?(id<=-1e9?objs.find(o=>o.id===id):pseudoObj(id)):objs.find(o=>o.id===id);""", 'byId')

m = re.search(r"function addGhost\(\)\{.*?ghostDrawn=true;return out\}", t, re.S)
assert m and t.count('function addGhost(){') == 1, 'addGhost'
NEW_GHOST = r"""function addGhost(){ghostDrawn=false;for(let i=objs.length-1;i>=0;i--)if(objs[i].id<=-1e9)objs.splice(i,1);
 if(!mw||tool=='sel'||tool=='Hide'||(!GH[tool]&&tool!='RegPoly'))return[];
 // Xem trước = làm đúng như một cú bấm tại con trỏ: đối tượng đang trỏ vào (nếu hợp với ô còn thiếu) được chọn;
 // nếu chỉ còn thiếu một điểm thì điểm ảo nằm ngay con trỏ. Mã ảo ≤ -1e9 để không trùng trục toạ độ (-1, -2).
 const GP=-1e9,GR=-1e9-1,keep=pend,out=[];let as=null;
 try{const hv=hov.length===1?byId(hov[0]):null,ids=[...pend];
  if(hv&&!ids.includes(hv.id)&&assign().rem.some(c=>okt(hv,c)))ids.push(hv.id);
  pend=ids;let rm=assign().rem;
  if(rm.length===1&&rm[0]==='P'){const gp={id:GP,t:'P',a:[mw[0],mw[1]],s:{sh:0,ls:0},n:'',v:[mw[0],mw[1]]};objs.push(gp);out.push(gp);pend=[...ids,GP];rm=assign().rem}
  if(!rm.length)as=assign()}finally{pend=keep}
 if(!as){for(const g of out){const i=objs.indexOf(g);if(i>=0)objs.splice(i,1)}return[]}
 const mkg=(t,a,id)=>{const o={id,t,a,s:{c:'#2563eb',d:'7 5',w:1.8,ls:0,sz:3,fo:0.08},n:''};try{o.v=comp(o)}catch(e){o.v=null}objs.push(o);out.push(o);return o};
 if(tool=='RegPoly'){const n=lastN,ids=[as.args[0],as.args[1]];for(let k=2;k<n;k++)ids.push(mkg('RV',[as.args[0],as.args[1],k,n],GR-10-k).id);mkg('Poly',ids,GR)}else mkg(GH[tool],as.args,GR);
 ghostDrawn=true;return out}"""
t = t[:m.start()] + NEW_GHOST + t[m.end():]

# ================= (a) chọn chữ =================
t = rep1(t, "const _g=cv.getBoundingClientRect.bind(cv);cv.getBoundingClientRect=()=>R||(R=_g());",
"const _g=cv.getBoundingClientRect.bind(cv);cv.getBoundingClientRect=()=>R||(R=_g());\n// Bấm đúp / kéo trên trang vẽ không bao giờ \"bôi đen\" chữ (số trên trục, nhãn điểm) như GeoGebra\ncv.addEventListener('selectstart',e=>e.preventDefault());\naddEventListener('pointerdown',e=>{const tg=e.target;if(tg&&tg.closest&&!tg.closest('input,textarea,select,[contenteditable],dialog,pre,code,#toast,#aout')){const s=getSelection&&getSelection();if(s&&s.rangeCount&&!s.isCollapsed)s.removeAllRanges()}},true);", 'selectstart')

c += r"""
/* ===== patch84: không "bôi đen" chữ ngoài các chỗ cần chọn (như GeoGebra) =====
   Trang vẽ, thanh công cụ, danh sách, bảng thuộc tính: bấm đúp, kéo hay chạm giữ không còn chọn chữ.
   Vẫn chọn / sao chép được ở: ô nhập, vùng mã LaTeX, hộp thoại, thông báo, kết quả lệnh. */
html,body{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#cv,#cv *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#cv ::selection,#cv::selection{background:transparent;color:inherit}
input,textarea,select,[contenteditable],pre,code,dialog,#toast,#aout,.sel-ok{-webkit-user-select:text;user-select:text}
dialog button,dialog summary,dialog .i-btn,dialog .tzseg,dialog .theme,dialog .tzpv,dialog svg{-webkit-user-select:none;user-select:none}
"""

# ================= (c) hệ trục của hình xuất =================
t = rep1(t, "// Có đồ thị trên trang thì tự bật hệ trục khi xuất TikZ (người dùng vẫn tắt được; lựa chọn của họ được nhớ)\nfunction graphDefaults(){try{if(!TZ._axSet&&!TZ.axes){TZ.axes=1;tzSave()}}catch(e){}}",
"""// Hệ trục của HÌNH XUẤT (TZ.axes, đặt trong hộp Xuất hình sang LaTeX) độc lập với hệ trục trên trang vẽ (G.axes).
// Khi người dùng chưa tự chọn (TZ._axSet) nó theo hình: có đồ thị (hàm số, đường cong, phương trình hai ẩn, bất phương trình) thì bật,
// hết đồ thị thì tắt lại. Trước đây bật một lần là dính mãi kể cả khi đã xoá hết đồ thị, làm engine từ chối với lời báo khó hiểu.
const GRAPH_AX=new Set(['Fn','Curve','Impl','IneqG']);
function autoAxes(){try{if(TZ._axSet)return;const w=objs.some(o=>GRAPH_AX.has(o.t)&&o.s&&o.s.sh!==0)?1:0;if(!!TZ.axes!==!!w){TZ.axes=w;tzSave()}}catch(e){}}
function graphDefaults(){autoAxes()}""", 'graphDefaults')

t = rep1(t, "function commitKeep(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}render();upl()}",
            "function commitKeep(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}autoAxes();render();upl()}", 'commitKeep')
t = rep1(t, "function commit(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}refresh()}",
            "function commit(){hist=hist.slice(0,hi+1);hist.push(snap());hi=hist.length-1;try{localStorage.setItem('gs',hist[hi])}catch(e){}autoAxes();refresh()}", 'commit')
t = rep1(t, "presOld(o)}recompute();sel=null;pend=[]}", "presOld(o)}recompute();sel=null;pend=[];autoAxes()}", 'load')

# "Đổi nhãn" từ menu chuột phải: nhóm Nhãn có thể đang gập
OLD_REN = "const i=document.querySelector('#props [data-k=lt]');if(i){i.focus();i.select()}return}"
NEW_REN = "const i=document.querySelector('#props [data-k=lt]');if(i){if(typeof pgReveal==='function')pgReveal(i);i.focus();i.select()}return}"
t = rep1(t, OLD_REN, NEW_REN, 'ren app'); f = rep1(f, OLD_REN, NEW_REN, 'ren feat')
t = rep1(t, "const fld=(label,help,ctl)=>`<div class=\"fld\"><span class=\"lb\">${label}${help?I(help):''}</span><div class=\"ctl\">${ctl}</div></div>`;",
"const fld=(label,help,ctl)=>`<div class=\"fld\"><span class=\"lb\">${label}${help?I(help):''}</span><div class=\"ctl\">${ctl}</div></div>`;\n// mở nhóm (details.pg) chứa một ô để đưa con trỏ vào đó\nfunction pgReveal(el){const d=el&&el.closest&&el.closest('details');if(d&&!d.open)d.open=true}", 'fld+pgReveal')

# ---------------- engine: gs_bridge.js ----------------
OLD_SUP = re.search(r"  GE\.supported = function \(\) \{.*?\n  \};\n", br, re.S)
assert OLD_SUP and br.count('GE.supported = function () {') == 1
NEW_SUP = r"""  /* Điều kiện dùng engine, từng cái một (✓/✗). supported() trả cái đầu tiên chưa đạt; hộp "Thế hình đẹp" liệt kê cả bốn kèm nút sửa.
   * Lưu ý: "hệ trục" ở đây là tuỳ chọn của HÌNH XUẤT (hộp Xuất hình sang LaTeX → Hệ trục và lưới → Vẽ hệ trục), không phải hệ trục trên trang vẽ. */
  const axState = () => (typeof G !== 'undefined' && G.axes) ? 'đang bật' : 'đang tắt';
  GE.checks = function () {
    const pl = planeOK();
    const pts = objs.some(o => isP(o) && o.v && o.s.sh !== 0);
    const g = objs.find(o => GRAPH_T.has(o.t) && o.s && o.s.sh !== 0);
    const ax = !!TZ.axes, win = TZ.win === 'custom' || TZ.win === 'view';
    return [
      { k: 'plane', ok: pl, label: 'Đang ở mục “Phẳng và đồ thị”', bad: 'Engine dùng cho hình phẳng (mục "Mặt phẳng").' },
      { k: 'pts', ok: !pl || pts, label: 'Trang có điểm để dựng hình', bad: 'Chưa có điểm nào để dựng hình.' },
      { k: 'graph', ok: !g, label: 'Không có đồ thị hàm số trên trang', bad: g ? 'Cảnh có đồ thị hàm số (' + (g.n || g.t) + '): engine chỉ xử lý hình hình học thuần tuý.' : '' },
      { k: 'axes', ok: !ax, label: 'Hình xuất ra không vẽ hệ trục toạ độ',
        bad: 'Hình xuất ra đang vẽ hệ trục: tuỳ chọn “Vẽ hệ trục” trong hộp Xuất hình sang LaTeX (mục Hệ trục và lưới), độc lập với trục trên trang vẽ (' + axState() + '). Engine chỉ xử lý hình hình học thuần tuý.',
        fix: { label: 'Tắt hệ trục của hình xuất', run() { TZ.axes = 0; TZ._axSet = 1; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },
      { k: 'win', ok: !win, label: 'Khung cắt hình của hình xuất ở “Tự động”',
        bad: 'Khung cắt hình đang đặt tay (“Cửa sổ nhìn”): đổi về Tự động để engine tính cỡ hình.',
        fix: { label: 'Đặt Cửa sổ nhìn về Tự động', run() { TZ.win = 'auto'; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },
    ];
  };
  GE.supported = function () {
    const c = GE.checks().find(x => !x.ok);
    return c ? { ok: false, why: c.bad, code: c.k, fix: c.fix, fixLabel: c.fix && c.fix.label } : { ok: true };
  };
  GE.applyFix = function (code) {
    const c = GE.checks().find(x => x.k === code && !x.ok && x.fix);
    if (!c) return false;
    c.fix.run(); return true;
  };
"""
br = br[:OLD_SUP.start()] + NEW_SUP + br[OLD_SUP.end():]

# ---------------- engine: gs_ui.js ----------------
ui = rep1(ui,
"    if (!sup.ok) return '<span class=\"eng-mut\">Engine không dùng được ở trạng thái này: ' + esc(sup.why) + '</span>';",
"    if (!sup.ok) return '<span class=\"eng-mut\">Engine chưa dùng được: ' + esc(sup.why) + '</span>' + (sup.fix ? ' <button type=\"button\" class=\"sm\" data-engfix=\"' + sup.code + '\">' + esc(sup.fixLabel) + '</button>' : '');",
'statText')

# hộp "Thế hình đẹp" khi chưa dùng được: liệt kê điều kiện + nút sửa (thay cho thông báo thoáng qua)
ui = rep1(ui, "  function relaxScene() { try { if (S.model) S.model.restore(); } catch (e) { /* bỏ qua */ } }",
"""  function relaxScene() { try { if (S.model) S.model.restore(); } catch (e) { /* bỏ qua */ } }
  // Engine chưa dùng được: nêu từng điều kiện (✓/✗), chỗ cần đổi và nút sửa; sửa xong thì chạy tiếp việc người dùng đang mở
  function viewBlocked() {
    S.mode = 'blocked';
    const cs = GE.checks(), bad = cs.filter(x => !x.ok), fixable = bad.length > 0 && bad.every(x => x.fix);
    body.innerHTML = '<p class="gsb-lead">Engine chỉ làm việc trên <b>hình hình học phẳng thuần tuý</b>. Hiện chưa đủ điều kiện:</p><ul class="gsb-chk">' +
      cs.map(x => `<li class="${x.ok ? 'ok' : 'bad'}"><span class="gsb-st" aria-hidden="true">${x.ok ? '✓' : '✗'}</span><span class="gsb-tx"><b>${esc(x.label)}</b>${x.ok ? '' : '<small>' + esc(x.bad) + '</small>'}</span>${!x.ok && x.fix ? `<button type="button" class="sm" data-a="fix" data-k="${x.k}">${esc(x.fix.label)}</button>` : ''}</li>`).join('') + '</ul>';
    foot.innerHTML = '<button type="button" data-a="close">Đóng</button>' + (fixable ? '<button type="button" class="primary" data-a="fixall">Sửa và tiếp tục</button>' : '');
  }
  function blocked(then, ttl) { S.then = then; openDlg(ttl, 'cần đủ điều kiện sau'); viewBlocked(); }
  function afterFix() { if (GE.supported().ok) { const f = S.then; S.then = null; if (f) f(); } else viewBlocked(); try { if (typeof tzBuild === 'function' && $1('#tz') && $1('#tz').open) { tzBuild(); tzSched(); } } catch (e) { /* bỏ qua */ } }""", 'viewBlocked')

ui = rep1(ui, "    const sup = GE.supported();\n    if (!sup.ok) { toast(sup.why); return; }\n    S.mode = 'prep'; S.out = null; S.thumbs = null;",
              "    const sup = GE.supported();\n    if (!sup.ok) { blocked(openOptimize, 'Thế hình đẹp'); return; }\n    S.mode = 'prep'; S.out = null; S.thumbs = null;", 'openOptimize')
ui = rep1(ui, "    const sup = GE.supported();\n    if (!sup.ok) { toast(sup.why); return; }\n    S.mode = 'eval';",
              "    const sup = GE.supported();\n    if (!sup.ok) { blocked(openEval, 'Đánh giá hình'); return; }\n    S.mode = 'eval';", 'openEval')
ui = rep1(ui, "      case 'close': relaxScene(); dlg.close(); break;",
"""      case 'close': relaxScene(); S.then = null; dlg.close(); break;
      case 'fix': if (GE.applyFix(a.dataset.k)) afterFix(); break;
      case 'fixall': { for (const x of GE.checks()) if (!x.ok && x.fix) x.fix.run(); afterFix(); break; }""", 'dispatch')
ui = rep1(ui, "      const b = e.target.closest && e.target.closest('[data-eng]'); if (!b) return;\n      if (b.dataset.eng === 'opt') openOptimize(); else openEval();",
"""      const fx = e.target.closest && e.target.closest('[data-engfix]');
      if (fx) { if (GE.applyFix(fx.dataset.engfix)) { try { tzSave(); tzBuild(); tzSched(); } catch (er) { /* bỏ qua */ } } return; }
      const b = e.target.closest && e.target.closest('[data-eng]'); if (!b) return;
      if (b.dataset.eng === 'opt') openOptimize(); else openEval();""", 'engfix click')

ec += """
/* patch84: danh sách điều kiện dùng engine (✓ đạt / ✗ chưa đạt) kèm nút sửa */
.gsb-chk{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:var(--s2)}
.gsb-chk li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:var(--s2);align-items:center;padding:var(--s2) var(--s3);border:1px solid var(--line);border-radius:var(--r);background:var(--paper)}
.gsb-chk li.bad{border-color:var(--warn);background:var(--panel)}
.gsb-chk .gsb-st{font-weight:700;text-align:center;color:var(--mu)}
.gsb-chk li.ok .gsb-st{color:var(--ok,#15803d)}
.gsb-chk li.bad .gsb-st{color:var(--danger)}
.gsb-chk .gsb-tx{display:flex;flex-direction:column;gap:2px;min-width:0}
.gsb-chk .gsb-tx small{color:var(--mu);line-height:1.4;font-size:var(--t-1)}
.eng-stat button.sm{margin-left:var(--s1)}
"""

for p, s in ((APP, t), (FEA, f), (CSS, c), (BR, br), (UI, ui), (ECSS, ec)):
    wr(p, s)
print('patch84 ok')
