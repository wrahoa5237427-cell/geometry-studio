#!/usr/bin/env python3
# patch75b (idempotent): chép lại mã engine v9.4 nguyên bản rồi áp các chỉnh sửa để hợp với bản chính:
#  1. engSize (engine chọn cỡ khi "Tự chọn") và engLab (engine đặt nhãn) mặc định TẮT: mã TikZ và "Tự chọn" giữ nguyên như trước.
#  2. bản chính đã có sẵn "Cỡ chữ bài của bạn" (TZ.docpt, mặc định 12) nên bỏ ô trùng của engine; engine chỉ đổi BẢNG cỡ chữ
#     (TZ_NAMED/TZ_PT, vốn là bảng 10 pt của web) khi người dùng bật engLab hoặc engSize; tắt cả hai thì trả đúng bảng gốc.
import shutil
R='/home/claude/gs/m13/src/engine/'; E='/home/claude/ext94/GS_Web_v9.4/engine/'
for f in ['place_labels.js','pose_opt.js','gs_metrics.js','gs_core.js','gs_bridge.js','gs_ui.js','gs_engine.css']:
    shutil.copyfile(E+f,R+f)
def rd(p): return open(R+p,encoding='utf-8').read()
def rep1(t,old,new,tag):
    c=t.count(old); assert c==1,(tag,c); return t.replace(old,new)
b=rd('gs_bridge.js')
b=rep1(b,"""    const n = [10, 11, 12].includes(+TZ.docpt) ? +TZ.docpt : 12, t = Met().NAMED[n];
    for (const k of Object.keys(t)) TZ_NAMED[k] = t[k];
    for (const k of Object.keys(TZ_PT)) if (t[k] != null) TZ_PT[k] = t[k];
    GE.docpt = n;""","""    const n = [10, 11, 12].includes(+TZ.docpt) ? +TZ.docpt : 12, use = on(TZ.engLab) || on(TZ.engSize);
    if (!GE._tab0) GE._tab0 = { n: Object.assign({}, TZ_NAMED), p: Object.assign({}, TZ_PT) };   // bảng gốc của web (tài liệu 10 pt)
    const t = use ? Met().NAMED[n] : GE._tab0.n, tp = use ? t : GE._tab0.p;
    for (const k of Object.keys(t)) TZ_NAMED[k] = t[k];
    for (const k of Object.keys(TZ_PT)) if (tp[k] != null) TZ_PT[k] = tp[k];
    GE.docpt = n; GE.tabOn = use;""",'sync')
open(R+'gs_bridge.js','w',encoding='utf-8').write(b)
u=rd('gs_ui.js')
u=rep1(u,"if (TZ.engLab == null) TZ.engLab = 1;","if (TZ.engLab == null) TZ.engLab = 0;",'engLab')
u=rep1(u,"if (TZ.engSize == null) TZ.engSize = 1;","if (TZ.engSize == null) TZ.engSize = 0;",'engSize')
u=rep1(u,"""} else parts.push('<span class="eng-mut">Chọn "Cỡ hình: Tự chọn" để engine quyết định cỡ.</span>');""",
       """} else parts.push(TZ.mode === 'auto' ? '<span class="eng-mut">Cỡ hình: web tự chọn như cũ. Bật “engine chọn khi Tự chọn” nếu muốn engine quyết định cỡ.</span>' : '<span class="eng-mut">Chọn "Cỡ hình: Tự chọn" rồi bật “engine chọn khi Tự chọn” để engine quyết định cỡ.</span>');""",'stat')
u=rep1(u,"""      row('Cỡ chữ tài liệu', 'eng.docpt', sel('docpt', [['10', '10 pt'], ['11', '11 pt'], ['12', '12 pt (khuyên dùng)']])) +\n""","",'docrow')
u=rep1(u,"else if (k === 'slotW' || k === 'engSize') { GE.auto.cache.clear(); tzSave(); tzSched(); }","else if (k === 'slotW') { GE.auto.cache.clear(); tzSave(); tzSched(); }\n      else if (k === 'engSize') { GE.syncDocPt(); GE.auto.cache.clear(); tzSave(); tzSched(); }",'size-h')
u=rep1(u,"else if (k === 'engLab') { tzSave(); tzSched(); }","else if (k === 'engLab') { GE.syncDocPt(); tzSave(); tzSched(); }",'lab-h')
u=rep1(u,"<summary>Engine thế hình<small>cỡ chữ, khung, nhãn</small></summary>","<summary>Engine thế hình<small>khung, cỡ hình, nhãn</small></summary>",'summary')
u=rep1(u,"          await GE.ensureAuto(o);\n          return tzGenerate(o);","          await GE.ensureAuto(o);\n          const out = tzGenerate(o);   // bản chính để article luôn 12 pt; chỉ khi gọi API với docpt thì đổi tiêu đề theo cỡ đã chọn\n          return ('docpt' in kept && o.wrap === 'article' && [10, 11, 12].includes(+TZ.docpt)) ? out.replace(/\\\\documentclass\\[([^\\]]*?)12pt([^\\]]*)\\]\\{article\\}/, (m, a, b) => '\\\\documentclass[' + a + (+TZ.docpt) + 'pt' + b + ']{article}') : out;",'api-article')
n=u.count("if ('docpt' in kept) GE.syncDocPt();"); assert n==2,('kept',n)
u=u.replace("if ('docpt' in kept) GE.syncDocPt();","if ('docpt' in kept || 'engLab' in kept || 'engSize' in kept) GE.syncDocPt();")
open(R+'gs_ui.js','w',encoding='utf-8').write(u)
print('patch75b ok')
