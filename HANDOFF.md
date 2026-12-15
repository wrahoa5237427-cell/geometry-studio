# HANDOFF — Geometry Studio

Cập nhật: 15/12/2026, sau khi giao v14.4.1 (chỉ Worker 1.1; web vẫn v14.4). Đọc file này trước, rồi đến NOTES.md (nhật ký đầy đủ) và PROMPT.md (quy tắc).

## 0. Cách nhận việc ở khung chat mới

Khung chat mới KHÔNG chia sẻ thư mục /home/claude/gs với khung này. Làm theo thứ tự:

1. Giải nén `geometry-studio-src-v14.4.1.zip` vào `/home/claude/gs`. Sau khi giải nén có `m13/`, `gen/`, `gsfact/`, `worker/`, `e2e/`, `docs/`, `tex/`, `NOTES.md`, `PROMPT.md`, `HANDOFF.md`.
2. Build: `cd /home/claude/gs && python3 -I m13/build.py` → sinh `build/geometry-studio-dist/`.
3. Xác nhận trạng thái trước khi sửa: chạy regression 44 bộ (mục 4 và 5), rồi các bộ e2e, Worker, gsfact (mục 4). Kỳ vọng ở mục 1.
4. Làm MF (mục 3), đóng gói v14.5, cập nhật NOTES.md, gửi kèm ghi chú tiếng Việt ngắn.

Người dùng không muốn bị hỏi xin phép. Quyết định nhỏ thì tự chọn rồi ghi vào NOTES.md. Người dùng viết tiếng Việt và hay nói "tiếp tục đi".

## 1. Trạng thái

- Bản đã giao: `geometry-studio-dist-v14.4.zip` (55 tệp, khoảng 1,0 MB; mã nguồn: `geometry-studio-src-v14.4.zip`, 362 tệp, khoảng 8 MB). Gói đã giải nén thử: dist giống hệt bản dựng (diff -r); dựng lại từ mã nguồn trong gói cho ra đúng cùng mã băm; m14_fact 61/61, m14_claude 103/103, Worker 60/60, gsfact, test_facts_mcp 36/36 và 10 ví dụ sổ tay đều đạt trên bản giải nén.
- Kết quả cuối v14.4: 44/44 bộ hồi quy web chính đạt, không dòng HỎNG hay FAIL (m14_ui 98, m14_fact 61, m14_claude 103). Engine: props 10, measures 16, robust 60, regress 39 và pw_regress 51 (so với "bản chuẩn thay thế"), lint 18, embed 20, race 6, tex 12; labels_auto 32. e2e: Soi fact trên web thật 76, Soi fact qua đường Claude 36, core 65, edge 31, more 37, cả 10 ví dụ trong sổ tay chạy được. Worker giả lập Cloudflare 60. Engine Soi fact: các bộ test_facts đều đạt, Gemini 64/64, bài mẫu 113 khẳng định (82 ĐÚNG, 27 SAI, 4 SUY BIẾN), kho 57 định lý / 570 hình / 0 lỗi thật, fuzz 0 lỗi.
- v14.4.1 (15/12/2026, CHỈ Worker 1.1.0): chế độ giải bài theo chuẩn của thầy, 18 công cụ (thêm `gs_audit_solution`, `gs_ledger`), sổ ghi nháp tự động, 4 prompt (ô nhập không bắt buộc), kỹ năng `giai-hinh-hoc`. Web dist KHÔNG đổi. Kết quả: Worker 130/130, lint 75/75, journal 70/70, e2e Bài IV 20/20 trên trang thật, e2e cũ nguyên vẹn (core 65, facts_mcp 36, edge 31, more 37). Người dùng phải deploy lại Worker (`cd worker && npx wrangler deploy`) rồi mở cuộc trò chuyện Claude MỚI. Gói: `geometry-studio-src-v14.4.1.zip` (379 tệp, khoảng 8 MB) và `giai-hinh-hoc.skill` (5 tệp, 13,8 KB); đã giải nén thử: `gen_skill_docs --check`, lint 75, journal 70, Worker 130 và e2e Bài IV 20/20 đều đạt trên bản giải nén. Dist không đổi: `diff -r` giống hệt `geometry-studio-dist-v14.4.zip` đã giao, nên KHÔNG giao lại gói web.
- Việc đang chờ: ô gõ công thức kiểu GeoGebra (MF), sẽ thành v14.5. Ứng viên thêm: engine Soi fact đọc thẳng đường tròn Incircle / Excircle / NinePointCircle (xem mục 2).
- Chưa kiểm được ở môi trường làm việc (không có mạng ngoài): Worker chạy thật trên Cloudflare, claude.ai thật nối được vào Worker, Claude thật có làm đúng quy trình Soi fact hay không. Bài nghiệm thu ở `docs/HUONG_DAN_V14.4.md` mục A4. Người dùng phải triển khai lại Worker: `cd worker && npx wrangler deploy`, vì sổ tay `gs_help` đã đổi.

## 2. Đã làm ở v14.4 (chi tiết đầy đủ ở NOTES.md)

Yêu cầu 08/12 22:22: tích hợp phần mới của web v9.6 (Soi fact, Kết nối Claude, Worker MCP) vào dòng chính v14.3 và dung hợp cho khớp.

- Thư mục mới: `gsfact/` (engine Soi fact và bộ thử), `worker/` (Cloudflare Worker, 16 công cụ gs_*), `e2e/` (bộ thử đầu-cuối), `docs/` (hướng dẫn, ảnh, mẫu).
- Mô-đun trang: `m13/src/page/gs_facts.js|css` (nút Soi fact, hộp thoại 3 tab, cầu nối `window.GSFactsApp`) và `m13/src/page/gs_claude.js|css` (nút Kết nối Claude, WebSocket tới Worker, `window.GSClaude`, WEB_VER '14.4').
- Engine "Thế hình đẹp" KHÔNG đổi.
- Giao diện đã sửa theo luật dự án: không pill, viền đủ 4 phía, chữ ≥ 14px, không emoji. Cầu nối làm sạch ✓ ✗ ⚠ trong chữ do engine Soi fact sinh ra (hàm `clean/cleanDeep` trong gs_facts.js). Hai nút mới nằm chung một cụm trên thanh đầu; thanh "Claude đang làm" ở góc dưới trái.
- Soi fact chưa đọc được đường tròn của Incircle / Excircle / NinePointCircle (dòng chính lưu chúng bằng toạ độ cố định, engine Soi fact dựng lại từ tên điểm). Cầu nối báo một dòng "Chưa đọc được đường tròn …" và cách vòng qua: dựng thêm `Circle(tâm, điểm trên đường tròn)`.
- Sổ tay `gs_help` (worker/src/help.js) đã thêm lệnh dòng chính (tâm tam giác, đường tròn nội/bàng tiếp/chín điểm, RadicalAxis, CommonTangent, Family/Envelope, tích phân, bất phương trình, quy hoạch tuyến tính), hai ví dụ mới (incenter-incircle, common-tangents) và giới hạn của engine.

## 2b. Đã làm ở v14.4.1 (chỉ Worker; chi tiết ở NOTES.md, mục Tiến độ cuối cùng)

Yêu cầu 13/12 (thầy gửi lời giải gọn của chính thầy làm chuẩn): lời giải AI phải "đẹp như thầy viết" nhưng vẫn kiểm chứng đủ (xét thế hình, Soi fact) — phần kiểm chứng chuyển vào NHÁP, không vào bài gửi; và phải làm được CẢ LOẠT 20–100 bài mà chất lượng không tụt, đúng phương pháp được yêu cầu.

- Nguồn duy nhất: `worker/skill/giai-hinh-hoc/` (SKILL.md, references/, assets/). `node gen_skill_docs.mjs` sinh `worker/src/skill_docs.js` (ĐỪNG sửa tay; `--check` kiểm lệch). `python3 pack_skill.py <ra.skill>` đóng gói kỹ năng cho Claude (tùy chọn: Worker đã chứa cùng nội dung qua `gs_help`).
- `worker/src/lint.js` (kiểm văn phong + phương pháp), `worker/src/journal.js` (sổ tự ghi trong Durable Object storage), `tools.js` (18 công cụ, 4 prompt, 9 tài nguyên, INSTRUCTIONS đoạn SOLVING / PROVING).
- Bài mẫu chuẩn: `worker/test/fixtures/mau_bai_IV.tex` (lời giải của thầy, NGUYÊN VĂN, phải ĐẠT không một cảnh báo); bản dài cũ `bai_IV_dai_dong.tex` (phải trượt). Đừng sửa lint theo hướng làm bài mẫu của thầy trượt.
- Việc có thể làm tiếp (nếu thầy phản hồi sau khi thử với Claude thật): chỉnh ngưỡng lint (E_LONG_PARA, E_TOO_LONG, W_FRAC…), thêm mẫu cho dạng bài khác (bài có hình tròn nhiều ý, bài quỹ tích), thêm bảng phương pháp vào METHOD_TESTS, cho `gs_audit_solution` đọc lại văn bản nhiều bài (hiện chỉ một bài mỗi lần).

Lịch sử các đợt trước (v14.3 trở về trước): xem NOTES.md, mục Tiến độ.

## 3. Việc tiếp theo: MF — ô gõ công thức kiểu GeoGebra (v14.5)

Yêu cầu gốc (01/12): "cái lệnh gõ của ông nó xấu thế, không đẹp như geogebra. làm lại đi". Mục tiêu: ô nhập lệnh hiển thị công thức dạng toán khi gõ (phân số, mũ, căn…), nhưng lệnh chạy vẫn dựa trên văn bản gốc. Thiết kế đã chốt nằm ở NOTES.md, mục "Thiết kế bộ gõ công thức (MF)".

Hiện trạng:
- `m13/src/mf.js` (684 dòng, viết ngày 02/12) đã có nhưng CHƯA nối vào. `build.py` không tham chiếu mf.js, không có CSS, không có test.
- Cần sửa trước khi dùng: `wrapExp` (dòng ~185) và `wrapDen` (dòng ~192). Khi chuyển đổi phải giữ nguyên văn bản gốc.
- Ô nhập hiện tại: `<input id="ain">` trong index.html (dòng ~65), và `#aed` để sửa tại chỗ ở danh sách.
- Mọi chỗ đọc/ghi ô nhập:
  - app.js ~1632–1639: aPrev, sự kiện input và keydown.
  - app.js ~1967–1969: gợi ý lệnh (showSug, applySug) và insTxt.
  - features.js ~121–127: `document.activeElement===$('#ain')` để chèn tên đối tượng khi đang gõ.
  - Lưu ý: KHÔNG có hàm `ainFocused` trong mã. Tóm tắt cũ ghi nhầm.
- Test đang dùng `#ain` ở 16 tệp, tổng 57 chỗ. Hai mô-đun mới (gs_facts.js, gs_claude.js) KHÔNG đụng `#ain`: Claude chạy lệnh qua `GSClaude.ops.run`, không gõ vào ô.

Các bước:
1. Đọc mf.js, sửa wrapExp và wrapDen, bảo đảm giữ văn bản gốc.
2. Nối MF vào build, CSS, và ô `#ain`/`#aed`. Giữ API văn bản cho insTxt, applySug, aPrev để không vỡ gợi ý lệnh và chèn tên.
3. Thêm helper `setCmd(value)` cho test và đổi các chỗ test dùng `#ain`.
4. Viết `gen/m14_mf.js`: hiển thị công thức, giữ văn bản, chạy lệnh, gợi ý, chèn tên.
5. Chạy đầy đủ regression (mục 4). Chụp ô nhập ở chế độ sáng, tối, và điện thoại. Chụp lại ảnh hướng dẫn nếu giao diện đổi.
6. Đóng gói `geometry-studio-dist-v14.5.zip` (python zipfile, arc prefix `geometry-studio-dist/`, bỏ `*.bak*`) và `geometry-studio-src-v14.5.zip`. Cập nhật NOTES.md và docs. Gửi kèm ghi chú tiếng Việt ngắn.

## 4. Lệnh kiểm tra

Đặt `W=/home/claude/gs/build/geometry-studio-dist`, `NODE_PATH=$(npm root -g)`. Playwright đã cài sẵn toàn cục, KHÔNG chạy `playwright install`.

- Build: `cd /home/claude/gs && python3 -I m13/build.py`
- Regression, 44 bộ (chạy song song, khoảng 8 phút, log ở `logs/summary.txt`, kết thúc bằng dòng DONE): `bash gen/runall.sh /home/claude/gs <danh sách ở mục 5>`. Trong lúc chạy đừng build lại và đừng mở thêm trình duyệt.
- Giao diện: `NODE_PATH=$(npm root -g) node gen/m14_ui.js /home/claude/gs` (98 kiểm tra), `node gen/m14_fact.js /home/claude/gs` (61), `node gen/m14_claude.js /home/claude/gs` (103).
- Engine, cả bộ: `GS_APP=$W GS_OLD=<thư mục dist bản trước> python3 -I gen/eng/run_all.py props measures robust lint embed race tex` (props 10, measures 16, robust 60, lint 18, embed 20, race 6, tex 12).
- Nhãn engine: `GS_APP=$W GS_ENG_ON=1 python3 -I gen/eng/labels_auto.py` (32 kiểm tra).
- So với bản trước: `GS_APP=$W GS_OLD=<dist bản trước> python3 -I gen/eng/regress.py` (39) và `pw_regress_v94.py` (51). Muốn so với v14.4 thì giải nén `geometry-studio-dist-v14.4.zip`.
- e2e (Chrome thật + máy chủ thử Node): chạy trong `cd /home/claude/gs/e2e`, KHÔNG dùng `-I` (các tệp import `e2e_lib` ở cùng thư mục): `python3 test_facts_web.py --web $W --shots <thư mục ảnh>` (76), `python3 test_facts_mcp.py $W <out>` (36), `test_e2e_core.py` (65), `test_e2e_edge.py` (31), `test_e2e_more.py` (37), `test_help_examples.py` (in `FAILS: []`). Các bộ còn lại cùng cú pháp `python3 <tệp> $W <thư mục ra>`.
- Worker: `cd /home/claude/gs/worker && npm test` = `node gen_skill_docs.mjs --check && node test/test_audit.mjs` (75) `&& node test/test_journal.mjs` (70) `&& node test/test_worker.mjs` (130; chạy trực tiếp `node test/test_worker.mjs` nếu không có npm). Đường Bài IV trên trang thật: `cd e2e && python3 test_bai_iv.py $W` (20). `test_e2e_more.py` và `test_help_examples.py` cần thêm tham số thứ hai (thư mục ra).
- Engine Soi fact: `bash gsfact/engine/run_tests.sh` (in ALL PASS: gemini 64/64, soi_fact 113 khẳng định = 82 ĐÚNG, 27 SAI, 4 SUY BIẾN, zoo 57 định lý / 570 hình, fuzz 0 lỗi). Đừng sửa `gs-facts-engine.js` bằng tay: nó sinh ra từ `gsfact/engine/build_facts.py`.
- Dựng hướng dẫn: CHỈ sửa `docs/HUONG_DAN_V14.4.md` (nguồn duy nhất). Rồi `python3 e2e/split_guide.py docs/HUONG_DAN_V14.4.md docs/HUONG_DAN_KET_NOI_CLAUDE.md` (tách Phần B ra tệp riêng; ĐỪNG sửa tay tệp tách), rồi `python3 e2e/build_guide.py <tệp .md> docs/anh docs` cho từng tệp (HTML + PDF; chạy không có `-I`).

## 5. Danh sách 44 bộ regression

behav m13_41 m13_ann m13_fam m13_ggb m13_lib m13_macro m13_reg m13_split m13_tkz m13_x45 m14_edit m14_lp m14_misc m14_perf m14_sp m14_win m14_xpt m14_ui r10_attr r10_code r10_cover r10_drag r10_err r10_kx2 r10_kxlong r10_misc r10_open r10_tex r10_touch r10_vis r4 r5 r5_sizes r5_touch r6 r7 r8_ang r8_ang2 r8_code r8_kx sizes m14_fact m14_claude

Kết quả v14.4: 44/44 rc=0, không có dòng HỎNG, FAIL hay Traceback.

## 6. Cạm bẫy và điều cần biết

- `eng_all.sh` in ĐẠT ngay cả khi số kiểm tra hỏng. Phải đọc số n/m, không chỉ nhìn ĐẠT. `regress.py` đã sửa; bộ chạy thì chưa.
- regress.py đặt lại TZ.axes và TZ._axSet trước mỗi cảnh. Lý do: trục hình xuất giờ tự tắt khi hết đồ thị (đúng thiết kế).
- Mô-đun trang (`m13/src/page/gs_*.js|css`): từ v14.4 SỬA THẲNG các tệp này. `m13/patch90.py` (cài mô-đun, khôi phục bản v9.6 rồi áp lại) và `patch91.py` (sổ tay) là bộ cài LỊCH SỬ. patch90 có khóa `--force` vì chạy lại sẽ mất mọi sửa tay. Đừng chạy.
- Test cũ đã sửa cho khỏi phụ thuộc tệp ngoài gói: gen/r6.js, gen/r7.js (so refine.css với u12 nếu có, không thì so SHA-1), gen/m14_misc.js (mục D1–D5 in SKIP nếu thiếu `/home/claude/merge/v8/03-du-lieu-hinh/*.json`). Đó là lỗi môi trường, không phải lỗi mã.
- Bản chuẩn cho regress.py và pw_regress_v94.py: ở v14.4 không còn v14.1/v9.3 nên đã dùng "bản chuẩn thay thế" = bản dựng bỏ 3 thẻ script và 2 link CSS của mô-đun mới (39/39 và 51/51). Lần sau dùng dist v14.4 làm `GS_OLD`.
- Hoàn tác của Claude: mỗi thao tác của Claude là đúng một bước Ctrl+Z (chỉ số `hi` tăng 1). Làm lại là Ctrl+Y, KHÔNG phải Ctrl+Shift+Z. Soi fact chỉ đọc, không tạo bước hoàn tác.
- Soi fact cần ≥ 3 điểm hiện, tên viết hoa. Ít hơn thì báo "cần ≥ 3".
- Thanh trên: nút mới đã vào bảng `CL` trong features.js (`gsfBtn:3, gscBtn:3, thm:4`). Từ 1000px thanh cao 56px; 741–820px cao thêm một hàng (đã chấp nhận); 561–680px dải nút cuộn ngang. Nhãn "Xuất TikZ" xuống 2 dòng là có sẵn từ v14.3.
- Build: `m13/src/index.html` mỗi chỗ giữ chỗ (placeholder) phải xuất hiện đúng một lần. `m13/static/` chép nguyên. Tên tệp trong `assets/` có mã băm; tên mô-đun mới là `gs-claude.*`, `gs-facts.*`, `gs-facts-core.*`.
- Không đóng gói `*.bak*`. Hiện có `*.bak-r90`, `*.bak-r91`, `*.bak-r92` trong cây mã nguồn (sao lưu của bộ cài), và `worker/src/help.js.bak-r91`; chỉ để lại ở máy làm việc.
- Worker 1.1: sửa nội dung hướng dẫn giải bài ở `worker/skill/giai-hinh-hoc/**` rồi chạy `node gen_skill_docs.mjs`, không sửa `src/skill_docs.js`. Trong tools.js, INSTRUCTIONS và prompt là template literal: nhớ nhân đôi dấu `\` (`\\hfill`, `\\blacksquare`, `\\item`), nếu không `\b` thành ký tự lùi và dấu `\` biến mất.
- `m13_rel` chỉ là tên log cũ, không phải bộ test.
- Đường dẫn: vài bộ test có thể còn đường dẫn cứng. Nếu giải nén ở chỗ khác /home/claude/gs, kiểm tra trước khi chạy.
- Ở môi trường làm việc, Bash không có mạng: không pip/npm install được. Dùng cái đã cài sẵn (python `markdown`, xelatex/pdflatex, Playwright, Chromium).
- Chưa kiểm tra bằng ảnh (từ v14.3, còn nguyên): hộp Thư viện công cụ (#lib); hộp Nhập GeoGebra và tkz-euclide; bảng 3D (#sright) và bảng dữ liệu (#dright).
- `refine.css`: KHÔNG SỬA (mtime 20/11, SHA-1 662154a3761516c3faac556ae0c3d389289a8c1c).

## 7. Bản đồ mã nguồn

- `m13/src/app.js` (~540 KB): lõi (objs, recompute, commit/refresh, runInput, assign, hov/mw, ghost GH), giao diện phải (propsHTML, setHTML, multiHTML, tzBuild, pgroup, pgsub), ô lệnh và gợi ý.
- `m13/src/features.js`: menuAt (menu chuột phải), thanh trên (bảng `CL` xếp cụm nút), xử lý chuột (~121–127).
- `m13/src/tzx.js`: xuất TikZ (tzGenerate, TZ).
- `m13/src/engine/` (gs_bridge.js, gs_ui.js, gs_engine.css): engine "Thế hình đẹp" (GE.checks, supported, applyFix).
- `m13/src/page/`: gs_facts.js|css (Soi fact) và gs_claude.js|css (Kết nối Claude).
- `gsfact/engine/`: engine Soi fact (`gs-facts-engine.js` sinh bởi `build_facts.py`, `gs-facts-extract.js`), bộ thử `test_facts*.js`, `zoo/`, `gemini_case/`.
- `worker/`: Cloudflare Worker (`src/worker.js`, `relay.js` Durable Object, `mcp_core.js`, `tools.js` 18 công cụ gs_*, `help.js` sổ tay gs_help, `lint.js` kiểm văn phong, `journal.js` sổ tự ghi, `skill_docs.js` SINH RA từ `skill/giai-hinh-hoc/`, `landing.js`), `gen_skill_docs.mjs`, `pack_skill.py`, `wrangler.toml`, `test/test_worker.mjs`, `test/test_audit.mjs`, `test/test_journal.mjs`, `README.md`.
- `e2e/`: bộ thử đầu-cuối (`devserver.mjs`, `e2e_lib.py`, `test_*.py`), `shots_ui.py` (chụp giao diện sáng/tối/điện thoại), `build_guide.py` (md → HTML/PDF), `make_worksheet.py`.
- `docs/`: `HUONG_DAN_V14.4.md` (hướng dẫn đầy đủ), `HUONG_DAN_KET_NOI_CLAUDE.md` (phần B của hướng dẫn, giao diện nhắc tới tệp này), `anh/`, `mau/`, `demo_gemini/`, `NOTES_RESEARCH.md`.
- `m13/src/app.css`: giao diện. `m13/src/refine.css`: KHÔNG SỬA.
- `m13/src/mf.js`: bản nháp MF, chưa dùng.
- Các module phụ: macro.js, xchg.js, math.js, present.js.
- Patch: `m13/patch84.py` … `m13/patch91.py`. Sao lưu: `*.bak-r84` … `*.bak-r92`. Build bỏ qua `*.bak*`.

## 8. Quy tắc cố định (tóm tắt, PROMPT.md có đầy đủ)

- Giao diện tiếng Việt. Roboto ≥ 14px.
- Không emoji, không pill, không viền một cạnh ≥ 2px, không icon bằng pseudo-element.
- Không sửa refine.css.
- Mỗi patch là script python: assert khớp đúng một lần, sao lưu `*.bak-rNN` trước khi ghi.
- Mỗi đợt xong: đóng gói zip, gửi bằng SendUserFile kèm ghi chú tiếng Việt ngắn.
