# Geometry Studio: bàn giao sang khung chat mới

Khi người dùng đính zip này và gõ **"BẮT ĐẦU"**: tiếp tục ngay từ mục 5 (#48). Không chào hỏi, không tóm tắt lịch sử, không hỏi lại những gì đã ghi ở đây. Đọc hết file này một lần rồi làm.

## 0. Thiết lập (đúng thứ tự)

1. Giải nén zip vào một thư mục làm việc. Gán `S` = đường dẫn thư mục đó. Mọi lệnh dùng `$S`.
2. `cd $S && mkdir -p shots logs tex/out tex/scenes && python3 -I m13/build.py`
   Kết quả: `build/geometry-studio-dist/` (tên file có băm, ví dụ `assets/app.<hash>.js`).
3. Kiểm tra nhanh: `NODE_PATH=$(npm root -g) node gen/m13_fam.js $S | tail -1` phải ra `ALL PASS  (72/72)`.
4. Playwright và Chromium đã có sẵn. Không chạy `playwright install`, không cài lại.
5. TaskCreate các mục #48 đến #51 theo mục 5, gửi một ghi chú tiến độ ngắn bằng tiếng Việt, rồi làm #48.

## 1. Quy tắc cố định của người dùng

- Trả lời và ghi chú bằng **tiếng Việt**. Không xin phép, không đề xuất concept rồi chờ duyệt. Làm luôn, nêu quyết định và lý do trong ghi chú.
- Giao file bằng `SendUserFile`. Ghi chú giao file ngắn và thật thà: cái gì đã đổi, cái gì chưa đổi.
- Giao diện dùng font **Roboto**. Cỡ chữ tối thiểu **14px** (KaTeX tính theo cỡ chữ gốc).
- Không icon emoji. Không nút dạng pill. Mỗi màn hình một hành động chính.
- Không viền màu một cạnh ≥2px, không thanh inset, không thanh pseudo-element. `gen/r6.js` (AUDIT) kiểm tra việc này.
- Thiết kế theo `/frontend-design-bible`: chống "AI slop", mọi quyết định có lý do gắn với sản phẩm.
- **`refine.css` là lớp tùy chỉnh riêng của người dùng**: chép nguyên văn từ v12.1, KHÔNG sửa. Phải giống hệt `u12/geometry-studio-dist/assets/refine.css` (đã kèm trong zip; `m13/src/refine.css` giống hệt).
- **KHÔNG đổi** tính năng "Tự chọn" cỡ hình tự động. Chỉ được dùng nó (ví dụ khung 0 làm đơn vị khi xuất nhiều khung).
- **KHÔNG làm** đề xuất #3.
- Người dùng đôi khi đổi chuột trái/phải. Không gắn thao tác quan trọng duy nhất vào một nút. Hành vi chuột hiện tại xem trong HELP (`app.js`, mục "Chú giải i").
- Thư viện công cụ: công cụ mới chỉ có thẻ chữ, **không icon**. Không thêm công cụ thư viện ngoài những gì #48 đến #50 cần.
- **Tiết kiệm token** (người dùng rất để ý): không đọc lại cả `app.js` (~400KB). Dùng `grep -n` rồi `sed -n a,bp` (tối đa khoảng 40 dòng). Lọc đầu ra test bằng `tail -1` hoặc `grep -v "^OK "`. Không in lại file. Sau thay đổi nhỏ chỉ chạy bộ liên quan. Bộ đầy đủ chạy ở #51.
- Sửa mã: dùng patch Python có kiểm tra số lần khớp, tránh đọc cả file:
  ```python
  import sys
  f='m13/src/app.js'; s=open(f,encoding='utf8').read()
  def rep(old,new,cnt,tag):
      global s
      if s.count(old)!=cnt: sys.exit('LỖI %s: %d != %d'%(tag,s.count(old),cnt))
      s=s.replace(old,new)
  # ... rep(...) ...
  open(f,'w',encoding='utf8').write(s); print('OK')
  ```
  Chạy bằng `python3 -I m13/patchNN.py`, rồi `python3 -I m13/build.py`, rồi test. Trước khi sửa file lớn, sao lưu `*.bak-rNN` (các file này KHÔNG đưa vào zip giao).

## 2. Trạng thái

- **#1 đến #46: xong.**
- **#47 (họ đường, đường bao, vết, xuất nhiều khung hình): XONG.** Đã chạy lại sau bản vá cuối:
  - `m13_fam` 72/72, `m13_reg` 36/36, `m13_lib` (38 công cụ), `m13_x45`, `m13_ann`, `r6` AUDIT: đều đạt.
  - Đối chiếu pdfLaTeX 11pt, 8 cảnh `fam_*`: kích thước trang và vị trí chữ lệch ≤ 0,004pt, không cảnh báo. Điểm nút lệch tối đa khoảng 0,15pt (đo từ ảnh raster). Cần xem lại ở #51.
  - Các bộ còn lại (`m13_41`, `m13_split`, `m13_smoke`, `r4`, `r5`, `r5_touch`, `r7`, `behav`, `sizes`, `r10_*`, `r8_*`) chạy không lỗi JS.
- **#48: ĐANG LÀM, CHƯA CÓ MÃ.** Mã nguồn giống hệt trạng thái #47.
- **#49, #50, #51: chưa làm.**

## 3. Nội dung zip

- `PROMPT.md`: file này.
- `m13/src/`: mã nguồn, là nguồn chuẩn duy nhất.
  - `app.js`: mô hình đối tượng, hình học, công cụ, xuất TikZ, giao diện.
  - `features.js`: thư viện, chia cột kéo được, bàn phím.
  - `tzx.js`: trình dựng TikZ trong trình duyệt.
  - `app.css`, `index.html`, `math.js`, `refine.css`.
- `m13/static/`: vỏ tĩnh (`config.js`, `assets/`, `vendor/katex/`, `manifest`, `embed/`).
- `m13/build.py`: dựng bản giao.
- `gen/`: bộ kiểm thử Playwright. `gen/runall.sh $S tên1 tên2 …` chạy nhiều bộ và ghi `logs/summary.txt`.
- `tex/`: đối chiếu pdfLaTeX (`fid.py`, `texlib.py`, `pdftext.py`, `fid_sum.py`, `fid_fill.py`). Cần `pdflatex` (TeX Live), `pikepdf`, `numpy`, `Pillow`; `cv2` cho `fid_fill.py`.
- `u12/geometry-studio-dist/assets/refine.css`: bản v12.1 để so sánh. `r6.js` và `r7.js` đọc đường dẫn này.
- Thư mục rỗng: `shots/`, `logs/`, `tex/out/`, `tex/scenes/`.
- Không có: bản `*.bak*`, script patch cũ (đã áp dụng hết), `build/` (dựng lại được), ảnh chụp, zip cũ.

## 4. Bản đồ mã (để không phải đọc lại)

**app.js** (số dòng gần đúng, dùng `grep -n` để xác nhận):
- Đối tượng: `nm` ~671 (đặt tên), `mk` ~672 (`{id,t,a,n,s,v}`), `del` ~673 (xóa kéo theo phụ thuộc), `snap` ~674 (JSON, chỉ `{id,t,a,n,s}`), `load` ~675, `commit` ~676, `undo` ~677.
- Tính toán: `recompute` ~293 (tính lại mọi `v` theo thứ tự), `condOk` ~292, `refs`/`NR` ~294 (mặc định mọi `a` là id phụ thuộc), `comp0` ~87 (switch theo kiểu), `finite` ~164, `comp` ~165.
- Kiểu đối tượng: `Line/Ray/Vec/Seg [A,B]` → `v={p,d,lo,hi}`. `PBis [A,B]` là đường trung trực. `On [hostId,t]` là điểm trên đường/đường tròn. `Circ [O,P]`, `CircR [O,r]`, `Inter [a,b,k]`, `Poly [...]`. `Slider a=[val,lo,hi,step]`, `v={val}`. `Locus [Q,P]` lấy 241 bước, `v.pts` là các nhánh. `Fam [X,P]` là họ đường, `v={fam,kind}`. `Env [Fam]` là đường bao, `v.pts`. Điểm tự do là `t='P'` với `a=[x,y]`.
- Họ đường và đường bao: `sweepPar` ~171, `famRange` ~179, `famFull` ~181, `famTs` ~182, `envL` ~190, `envC` ~197, `famMake` ~214, `envMake` ~216.
- Tương tác: `hit` ~698, `draw` ~715 (SVG và canvas), `okt` ~782 (mã đầu vào: P, L, C, O, A, G, H, F, W), `click` ~783, `fin` ~797 (hoàn tất công cụ), `render` ~779, `refresh` ~825. Biến `pend`, `tool`, `sel`, `MS` (đa chọn), `hov`.
- Lệnh gõ: registry `CMDS` (ô `#ain`), ví dụ `Family`, `Envelope`. Dùng `grep -n "CMDS"` để xem vị trí.
- Vai trò nét: `ROLES` ~1429 (de, them, kq, nhan), `ROLE_DEFAULT` ~1436.
- Thư viện công cụ: `EXTRA` ~1609, `addExtra` ~1612 (nhãn, mã đầu vào, gợi ý, hàm dựng). Nhóm: Tam giác ~1617, Dựng hình ~1639, Đường tròn ~1649, Điểm đặc biệt ~1657, Tô miền ~1715, Quỹ tích ~1728, Chú thích ~1747.
- Chú thích sách giáo khoa (Dim, Brace, Call): ~1082. Dấu cạnh: `s.tk` là số dấu bằng nhau, `s.pm` là số dấu song song (~739 đến 741, 786).
- Bảng "Đối tượng" và "Trang vẽ": ~1806. `propsHTML` (thuộc tính): ~1809.
- Xuất TikZ: `tikz2` ~1375 (gồm Fam, Env, vết), `tzRender` ~1161, `tzBuild` ~1170, `tzSave` ~1207, `tzSched` ~1208 (debounce), `openTikz` ~1209, `tzGenerate` ~2166, nhiều khung: `mfCands` ~2168, `mfRange` ~2169, `mfInit` ~2170, `tzFrames` ~2171. Trạng thái xuất: `TZ` (`mf`, `mfd`, `mfn`, `mfc`, `mfl`).
- `toast` ~1247. `addGhost` ~1074. API nhúng iframe và postMessage: cuối file (~2405).
- Mục "Ghi/Xóa vết" và các thao tác chuột: menu chuột phải theo loại đối tượng nằm ở `features.js` ~160.

**features.js**: chia cột kéo được ~685, thư viện ~753 đến 815 (cửa sổ, popover, kéo thả), bàn phím ~885.

**tzx.js** (~840 dòng): trình dựng TikZ con. Hỗ trợ `\foreach` nhiều biến và `even odd rule`. Vòng tròn thành đường Bezier. `render` ~182.

## 5. Việc còn lại

### #48: Kiểm chứng quan hệ tự động (ĐANG LÀM)

Yêu cầu gốc: tự phát hiện quan hệ hình học (thẳng hàng, đồng quy, đồng viên, song song, vuông góc, bằng nhau), rồi thử kéo ngẫu nhiên để loại trường hợp trùng hợp.

Thiết kế đã thông báo cho người dùng:
- Nút "Tìm quan hệ…" trong bảng Đối tượng. Hộp thoại chỉ có chữ. Một hành động chính: "Ghi các mục đã chọn".
- Phạm vi: toàn hình hoặc chỉ các đối tượng đang chọn. Nếu số bộ ứng viên quá lớn (ví dụ >400), quét đối tượng đang chọn và báo rõ.
- Ứng viên: thẳng hàng (bộ 3 điểm), đồng quy (bộ 3 đường/đoạn), đồng viên (4 điểm trên cùng một đường tròn), song song và vuông góc (đường, đoạn), bằng nhau (hai đoạn, hai bán kính).
- Kiểm chứng: 30 lần thử ngẫu nhiên. Mỗi lần đặt lại vị trí mọi điểm tự do (`t='P'`), tham số của `On` (`a[1]`), giá trị `Slider` (`a[0]`), rồi `recompute()` và kiểm tra quan hệ với dung sai tương đối (ví dụ 1e-7 × kích thước hình). Dùng bộ sinh số ngẫu nhiên có hạt cố định (mulberry32) để kiểm thử lặp lại được. Lưu tọa độ trước khi thử, khôi phục và `recompute()` sau khi thử xong. Không ghi lịch sử hoàn tác trong lúc thử.
- Phân loại:
  - **Mới phát hiện**: đúng ở mọi lần thử và chưa có trong hình.
  - **Theo cách dựng**: đúng ở mọi lần thử nhưng đã được thể hiện bởi cấu trúc sẵn có (Mid, Perp, Par, PBis, Circ...). Không đề xuất lại.
  - **Chỉ đúng ở vị trí hiện tại**: đúng lúc này nhưng sai ở một lần thử. Đây là trùng hợp, không ghi.
- Ghi vào hình: bằng nhau gán cùng số dấu `s.tk` cho hai đoạn. Song song gán `s.pm`. Các quan hệ điểm/đường khác chỉ ghi khi có đối tượng dựng tương ứng (Perp, Mid, Par). Nếu không ghi được thì hộp thoại báo rõ, không im lặng.
- Chọn kỹ thuật đơn giản nhất đáp ứng yêu cầu và ghi chú lý do ngắn gọn.
- Kiểm thử: viết mới `gen/m13_rel.js`. Các ca: trung tuyến đồng quy (dựng sẵn và chưa dựng), thẳng hàng ngẫu nhiên (phải thành "Chỉ đúng ở vị trí hiện tại"), tứ giác nội tiếp dựng sẵn (đồng viên), song song và vuông góc, đoạn bằng nhau. Kiểm tra: quét không đổi tọa độ hay lịch sử; hoàn tác sau khi ghi đưa về đúng trạng thái. Mục tiêu: ALL PASS.

### #49: Công cụ tự định nghĩa (macro) và nhập/xuất thư viện

- Macro = tên + danh sách tham số (điểm đầu vào) + thân là các dòng lệnh gõ được (ví dụ `M=Mid(A,B)`, `l=Perp(M,AB)`), dựng bằng `CMDS`.
- Đăng ký macro vào `EXTRA` qua `addExtra`, để nó xuất hiện trong thư viện như công cụ thường (thẻ chữ, không icon). Người dùng chọn điểm đầu vào theo thứ tự như mọi công cụ.
- Xuất/nhập JSON danh sách macro (không kèm hình). Kiểm thử: `gen/m13_macro.js`.

### #50: Xuất tkz-euclide và nhập .ggb

- Xuất: thêm định dạng tkz-euclide (`\usepackage{tkz-euclide}`) cho hình phẳng. Ánh xạ điểm, đoạn, đường tròn, đa giác, giao, trung điểm, góc sang lệnh tkz (`tkzDefPoint`, `tkzDrawSegment`, `tkzDrawCircle`, `tkzDrawPolygon`, `tkzDefMidPoint`, `tkzInterLL`, `tkzMarkAngle`...). Đối tượng không hỗ trợ: báo trong hộp xuất, không bỏ im lặng.
- Nhập `.ggb`: file `.ggb` là zip chứa `geogebra.xml`. Đọc `<element type="point|line|segment|circle|polygon">` cùng `<coords>` và `<command>` cơ bản. Báo số đối tượng bỏ qua.
- PSTricks/Asymptote: mặc định bỏ, ghi rõ trong ghi chú giao.
- Kiểm thử: đối chiếu pdfLaTeX với gói tkz-euclide. Nếu TeX Live thiếu gói, ghi rõ trong ghi chú.

### #51: Kiểm thử tổng và đóng gói v13

- Chạy toàn bộ bộ test qua `gen/runall.sh`. `FID_PT=10,11,12` cho các cảnh `reg_*` và `fam_*`.
- `r6` AUDIT, `gen/final_zip.js` (ZIP == DIST), `refine.css` giống hệt bản u12.
- Đóng gói `geometry-studio-dist-v13.zip` từ `build/geometry-studio-dist` (loại `*.bak*`). Gửi bằng `SendUserFile` kèm ghi chú tiếng Việt: đã đổi / chưa đổi giữa v12.1 và v8.
- Nội dung ghi chú cần nói thật:
  - Xuất nhiều khung hình là nhiều khung trong MỘT `tikzpicture` (dùng scope), không phải nhiều file.
  - Họ đường được nén bằng `\foreach`.
  - Đã sửa lỗi có sẵn từ v12.1: công cụ "Quỹ tích" trên thanh công cụ tạo đối tượng `Loc` rỗng.
  - Điểm nút lệch ~0,15pt khi đối chiếu pdfLaTeX (nếu vẫn còn ở #51).
- Có thể gửi một zip trung gian sau #48 và #49 để người dùng dùng thử. Chỉ gửi khi người dùng muốn hoặc khi đã xong mục lớn.

## 6. Kiểm thử và công cụ

- Dựng: `cd $S && python3 -I m13/build.py`
- Một bộ: `NODE_PATH=$(npm root -g) node gen/<tên>.js $S | tail -1`
- Nhiều bộ chạy nền: `(nohup gen/runall.sh $S tên1 tên2 > /dev/null 2>&1 &)`, sau đó đọc `logs/summary.txt`. Riêng `m13_smoke.js` nhận tham số là đường dẫn dist và đường dẫn ảnh.
- Đối chiếu pdfLaTeX: `node gen/fid_fam.js $S` (sinh `tex/scenes/*.tex`), rồi `FID_PT=11 python3 -I tex/fid_sum.py fam_parab fam_ellipse …`. Chạy nền nếu lâu.
- Mẫu bộ test: Playwright chromium, hàm `ok(name, cond, extra)`, chặn font ngoài bằng `route` và `abort`, canvas khoảng 810×790 nên cảnh phải căn giữa theo canvas. Khi lấy mẫu pixel dùng tâm pixel. Hộp xuất (`#tzset`) có debounce `tzSched()`: đợi ~700ms hoặc gọi `tzRender()`. Ô lệnh là `#ain`. Ẩn `#cm` trước khi nhấp chuột phải.
- Kiểm tra viền: `gen/r6.js` (AUDIT). Chạy sau mọi thay đổi giao diện.

## 7. Bàn giao lần sau

Chỉ gồm mã nguồn hiện tại và một ghi chú ngắn. Không kèm bản cũ, zip, ảnh chụp hay thư mục kiểm tra.
