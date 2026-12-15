# Geometry Studio: kết nối Claude (cài đặt)

Đây là Phần B của `HUONG_DAN_V14.4.md`, tách riêng cho người chỉ cần nối Claude. Soi fact (Phần A), danh sách gói và cách chạy kiểm thử (Phụ lục) xem trong `HUONG_DAN_V14.4.md`.

Nếu thầy đã cài kết nối từ v9.5 hoặc v9.6 thì **chỉ cần deploy lại Worker** (mục B3, Bước 4) và web mới. Phần này giữ nguyên để thầy tra khi cần.

> **Về kết nối Claude:** thầy bật một công tắc trong Geometry Studio, thêm một địa chỉ vào Claude, rồi chỉ việc nhờ: *"Làm phiếu 5 bài hình học 9 về đường tròn, mỗi bài có hình."* Claude sẽ vẽ **ngay trên trang Geometry Studio đang mở của thầy**: gõ lệnh, thế hình đẹp bằng engine, kiểm tra, chụp ảnh xem lại, rồi trả mã TikZ để dán vào LaTeX. Thầy nhìn hình hiện ra trên màn hình, sai chỗ nào bấm **Ctrl+Z**.

Toàn bộ **miễn phí**: Cloudflare Workers (gói Free) + Claude (gói Free được thêm 1 trình kết nối tùy chỉnh, đúng thứ ta cần).

---

## B0. Cách hoạt động (30 giây)

```
 Claude (claude.ai) ─► Cloudflare Worker (miễn phí) ─► tab Geometry Studio
   "vẽ giúp tôi…"       cầu nối, thầy tự deploy        chạy lệnh · thế đẹp · TikZ
```

- Claude chỉ điều khiển **đúng tab Geometry Studio đã bật kết nối**, không động tới tab hay tệp nào khác của máy.
- **Mỗi thao tác của Claude là 1 bước hoàn tác** (Ctrl+Z). Thầy luôn lùi lại được. (Làm lại: Ctrl+Y.)
- **Tab phải đang mở** (thu nhỏ cũng được, đừng đóng tab, đừng để máy ngủ). Đóng tab thì Claude báo "chưa thấy trang".
- Hộp thoại *Kết nối Claude* có mục **"Claude vừa làm gì"** liệt kê từng thao tác (dòng *xong N ms* hoặc *Lỗi: …*).
- **Soi fact** (Phần A của HUONG_DAN_V14.4.md) chạy ngay trong trang, không cần Worker và không gửi dữ liệu đi đâu. Chỉ khi nối Claude thì Claude mới gọi được nó.
- Tính năng **"Thế hình đẹp" bằng tay** trên giao diện vẫn như cũ (xem thử → Áp dụng/Hoàn tác), không tự áp dụng. Chỉ khi **Claude** gọi thì mới tự áp dụng, vì đó là việc thầy nhờ.

---

## B1. Chuẩn bị (5 phút)

| Cần | Ghi chú |
|---|---|
| Tài khoản **Cloudflare** | Thầy đã có vì đang đưa web lên Cloudflare. |
| Tài khoản **Claude** (claude.ai) | Gói Free cũng được: thêm được **1** trình kết nối tùy chỉnh. |
| **Node.js** bản LTS | Chỉ dùng để deploy Worker **một lần**. Tải ở <https://nodejs.org> → nút **LTS** → cài như phần mềm thường (Next → Next). Kiểm tra: mở cửa sổ lệnh, gõ `node -v`, thấy `v20…` trở lên là được. |
| Hai gói zip của bản này, đã giải nén | `geometry-studio-dist-v14.4.zip` (web, để đưa lên Cloudflare Pages) và `geometry-studio-src-v14.4.1.zip` (mã nguồn: có `worker/`, `docs/`, `m13/`…). |

---

## B2. Đưa web v14.4 lên (giống cách thầy vẫn làm)

1. Thư mục web mới là **`geometry-studio-dist`**. Deploy lên Cloudflare Pages **đúng như cách thầy vẫn làm** (tải cả thư mục lên, thay bản cũ).
2. Mở trang. Trên thanh trên cùng, bên phải, trước nút đổi sáng/tối có hai nút mới nằm cạnh nhau: **kính lúp** (*Soi fact*) và **mắt xích** (*Kết nối Claude*) với một chấm nhỏ: **xám** = chưa bật, **xanh** = đã nối. Trên điện thoại hoặc cửa sổ hẹp, dải nút cuộn ngang được; kéo sang phải để thấy.

![Nút Soi fact và nút Kết nối Claude trên thanh đầu trang](anh/01_nut_tren_thanh_dau.png)

> Chưa deploy web cũng thử được: mở thư mục `geometry-studio-dist` bằng máy chủ web bất kỳ (ví dụ `python3 -m http.server`). Nhưng thầy sẽ dùng bản đã deploy.

---

## B3. Deploy Worker lên Cloudflare (làm **một lần**, khoảng 10 phút)

Worker là "cầu nối" nhỏ nằm trên Cloudflare: Claude gọi vào Worker, Worker chuyển lệnh xuống tab Geometry Studio của thầy.

**Bước 1 – Mở cửa sổ lệnh đúng thư mục.** Mở thư mục **`worker`** (trong gói nguồn) bằng File Explorer. Bấm vào **thanh địa chỉ** của cửa sổ, gõ `cmd`, nhấn **Enter**. Một cửa sổ đen mở ra, đang đứng đúng thư mục `worker`.

**Bước 2 – Cài thư viện** (đợi 1–2 phút, cảnh báo màu vàng cứ bỏ qua). Gõ rồi Enter:

```
npm install
```

**Bước 3 – Đăng nhập Cloudflare** (trình duyệt tự mở, bấm **Allow**):

```
npx wrangler login
```

**Bước 4 – Deploy:**

```
npx wrangler deploy
```

Lần đầu, Cloudflare có thể hỏi đăng ký **tên miền phụ `workers.dev`**: gõ một tên chữ thường không dấu (ví dụ `hoa-toan`) rồi Enter. Cuối cùng cửa sổ in ra địa chỉ dạng **`https://geometry-claude.<tên-của-thầy>.workers.dev`**. **Chép địa chỉ này lại.**

**Bước 5 – Kiểm tra.** Dán địa chỉ đó vào trình duyệt. Thấy trang *"Geometry Studio — cầu nối Claude"* là Worker đã chạy. (Thêm `/healthz` vào cuối địa chỉ, thấy chữ `ok`.)

**Nếu có lỗi** (xem thêm mục B9):

- Wrangler phàn nàn về `migrations` / `Durable Object`: mở `worker/wrangler.toml`, xóa 3 dòng `[[migrations]]…` và bỏ dấu `#` ở 3 dòng `[exports.GsRelay]…` ngay bên dưới (có chú thích trong tệp), rồi chạy lại `npx wrangler deploy`.
- Gõ `node -v` không ra gì: cài lại Node.js, **đóng và mở lại** cửa sổ lệnh.
- Cứ chép nguyên thông báo lỗi gửi cho Claude, kèm câu "deploy Worker bị lỗi này".

Cập nhật Worker sau này (ví dụ lên v14.4): vào lại thư mục `worker`, chạy `npx wrangler deploy`.

---

## B4. Nối trang web với Worker

1. Mở Geometry Studio (bản đã deploy), bấm **nút Kết nối Claude** (mắt xích).
2. Ở bước **1 – "Địa chỉ máy chủ cầu nối"**: dán địa chỉ Worker (`https://geometry-claude….workers.dev`) → bấm **Lưu và kết nối** (hoặc nhấn Enter). Chấm chuyển **xanh** và dòng chữ *"Claude có thể điều khiển trang này"* hiện ra.
3. Ở bước **2 – "Địa chỉ dán vào Claude"**: bấm **Sao chép**. Đây là địa chỉ dạng `https://….workers.dev/mcp/<mã bí mật>`. Bấm thử **"Thử nối (như Claude)"**: thấy dòng *"Kết nối tốt: Claude sẽ thấy trang này (plane, N đối tượng)"* là ổn. Nếu thấy *"Lỗi: …"* thì đọc lý do ngay sau đó (xem B9).

![Hộp thoại Kết nối Claude khi đã nối](anh/02_hop_thoai_da_noi.png)

> **Địa chỉ ở bước 2 là BÍ MẬT** (mã ngẫu nhiên 24 ký tự nằm trong địa chỉ). Ai có nó thì điều khiển được trang đang mở. Đừng đăng lên mạng. Lỡ lộ: bấm **Tạo mã mới** (có hộp xác nhận) rồi dán lại địa chỉ mới vào Claude.
>
> Thầy muốn mọi máy mở web đều có sẵn địa chỉ Worker? Điền vào `config.js` ở dòng `claudeServer: "https://geometry-claude….workers.dev"` rồi deploy lại web. (Mã bí mật vẫn riêng cho từng trình duyệt.)
>
> **Dùng trên máy/trình duyệt khác với cùng một connector:** ở ô bước 1 dán **nguyên địa chỉ dài** (có `/mcp/<mã>`). Hộp thoại tự tách ra máy chủ và mã.

---

## B5. Thêm vào Claude

1. Vào **claude.ai** → **Customize** (Tùy chỉnh) → **Connectors** (Trình kết nối) → **Add custom connector** (Thêm trình kết nối tùy chỉnh).
    *(Tên menu có thể hơi khác theo phiên bản giao diện; trước đây ở Settings → Connectors.)*
2. **URL máy chủ MCP**: dán địa chỉ vừa **Sao chép** ở mục B4. Nếu có ô **Tên**: đặt `Geometry`. Bấm **Add**.
    - Nếu hộp thoại có mục *Authentication*: chọn **No sign-in** (không đăng nhập). Không điền OAuth.
3. Mở một cuộc trò chuyện mới. Bấm dấu **+** ở ô nhập → **Connectors** → bật **Geometry** cho cuộc trò chuyện đó.
4. Lần đầu Claude sẽ xin phép dùng từng công cụ. Vì đây là máy chủ **của chính thầy**, thầy có thể chọn **Always allow** để khỏi bị hỏi lại.

---

## B6. Dùng thử ngay (2 phút)

Giữ tab Geometry Studio mở (chấm xanh), sang Claude gõ:

1. *"Kiểm tra kết nối Geometry Studio giúp tôi."* → Claude báo trang đang mở, số đối tượng, engine sẵn sàng.
2. *"Vẽ tam giác ABC vuông tại A, AB = 6, AC = 4,5, kẻ đường cao AH, thế hình đẹp rồi cho mình mã TikZ."* → thầy thấy hình hiện ra trên màn hình, và ở **góc dưới bên trái** có dòng báo **"Claude: … đang làm việc"** (trên điện thoại là một dải sát đáy màn hình). Dòng này không chặn thao tác chuột của thầy.

![Claude đang làm việc trên trang](anh/03_claude_dang_ve.png)

3. *"Đọc hình đang vẽ và cho mình biết trong hình có những gì thật sự đúng (dùng Soi fact)."* → Claude gọi `gs_read_figure` và kể lại các sự thật của hình. Cùng nội dung có ở nút **Soi fact → Đọc hình**.
4. *"Dựng tam giác ABC, tâm đường tròn nội tiếp I và đường tròn nội tiếp, tiếp điểm D, E, F."* → Claude dùng các lệnh của bản chính (`Incenter`, `Incircle`…) theo sổ tay mới.
5. Muốn lùi: **Ctrl+Z** (mỗi thao tác của Claude là một bước; các công cụ Soi fact chỉ đọc nên không tạo bước nào).

### Mẫu câu hay dùng

- *"Làm phiếu 6 bài hình học 9 về góc nội tiếp và tiếp tuyến, mỗi bài có hình, xuất file .tex biên dịch bằng XeLaTeX."*
- *"Bài này: [dán đề]. Vẽ hình thật đẹp, đặt đúng số đo trong đề, cho mình TikZ."*
- *"Giải các bài trong ảnh (hoặc tệp) đính kèm, bài nào cũng bằng phương tích, theo chuẩn lời giải của thầy. Xong cho mình tệp .tex bài sạch và tệp nháp."*
- *"Chuẩn hóa lời giải này về văn phong chuẩn của thầy, giữ nguyên phương pháp: [dán lời giải]."*
- *"Xem hình đang có trên màn hình, chấm điểm và sửa cho đẹp hơn mà không đổi tính chất."*
- *"Hình này nhãn đang chồng nhau, chỉnh lại giúp."*
- *"Làm bản ngắn: hình đặt bên phải đề (rộng 5,5 cm)."*
- *"Dựng hai đường tròn cắt nhau, kẻ trục đẳng phương và một tiếp tuyến chung ngoài."*

**Mẹo:** ghi rõ **số đo trong đề** (AB = 6, góc 110°…). Claude sẽ dựng đúng và để engine **không đổi** các số đó khi thế hình đẹp. Thầy cũng có thể nhờ: *"giữ nguyên hình dạng, chỉ xoay/co/đặt nhãn"*.

Phiếu mẫu do chính kết nối này tạo (8 bài, XeLaTeX sạch lỗi) nằm trong thư mục **`mau/`** của gói nguồn.

![Phiếu bài tập mẫu](anh/04_phieu_mau_trang1.png)

---

## B7. Claude làm được gì (18 công cụ)

| Công cụ | Việc |
|---|---|
| `gs_status` | xem trang nào đang mở, module nào, bao nhiêu đối tượng, engine sẵn sàng chưa |
| `gs_help` | sổ tay lệnh/mẹo riêng của app này để Claude đọc trước khi vẽ (nay gồm cả lệnh của bản chính và cách giải bài theo chuẩn của thầy: chủ đề `giai`) |
| `gs_run` | gõ lệnh vào ô lệnh như người (`A=(0,0)`, `Polygon(A,B,C)`, `Circle(A,B,C)`, `Incircle(A,B,C)`…) |
| `gs_get_scene` | đọc toàn bộ cảnh: đối tượng, định nghĩa, giá trị, kiểu dáng |
| `gs_edit` | sửa màu, nét, nét đứt, tô, nhãn, ẩn/hiện, ký hiệu bằng nhau, dời điểm tự do, xóa, đổi tên |
| `gs_view` | đổi module, lưới, trục, số thập phân, khung nhìn |
| `gs_tikz` | xuất mã TikZ như phòng "Xuất LaTeX/TikZ" (kèm tùy chọn cỡ hình, khung, phông) |
| `gs_optimize` | **Thế hình đẹp** của engine (xem thử hoặc áp dụng), không đổi tính chất đề bài |
| `gs_evaluate` | chấm hình: điểm lơ lửng, điểm quá gần, nhãn chồng, góc nhọn, đoạn "gần bằng nhau"… |
| `gs_screenshot` | chụp ảnh hình (đúng như TikZ sẽ ra) để Claude **tự nhìn lại** |
| `gs_history` | hoàn tác / làm lại / trang mới / lưu và khôi phục bản chụp |
| `gs_draw_figure` | **cả quy trình một hình**: xóa → dựng → kiểu dáng → thế đẹp → chấm → TikZ + ảnh |
| `gs_read_figure` | **Soi fact:** đọc hình thật trên trang, liệt kê cái gì đúng (thẳng hàng, vuông góc, đồng viên…) và các bẫy |
| `gs_check_facts` | **Soi fact:** kiểm các khẳng định về hình do Claude viết (ĐÚNG / SAI / SUY BIẾN…), có đối chiếu nhiều bản vẽ |
| `gs_check_solution` | **Soi fact:** đưa cả lời giải, bộ đọc theo luật rút khẳng định ra kiểm, làm "người kiểm thứ hai" |
| `gs_audit_solution` | **Duyệt bài sạch** trước khi giao thầy: văn phong theo chuẩn, đúng phương pháp được yêu cầu, hình của bài đã kiểm xong, máy đọc lại từng câu của bài. Trả **ĐẠT** hoặc **CẦN SỬA** kèm lý do |
| `gs_ledger` | **Sổ nhiều bài:** lập kế hoạch cả loạt (phương pháp từng bài), ghi bài nào xong / cần sửa, và xuất **bản nháp** kiểm chứng (mọi lệnh dựng, khẳng định đã kiểm) |
| `gs_ui` | phương án cuối: bấm nút/ô/menu bất kỳ trên giao diện (cho phần 3D, bảng…) |

Có sẵn bốn **mẫu lời nhắc** trong menu của Claude: *"Giải bài hình học (một bài hay cả loạt: chữ, ảnh hoặc tệp)"*, *"Làm phiếu bài tập hình học có hình"*, *"Vẽ hình từ đề bài"* và (mới) *"Chuẩn hóa lời giải về văn phong chuẩn (gọn, đẹp)"*. **Ô nhập đề không còn bắt buộc:** đề nằm trong ảnh hoặc tệp đính kèm thì để trống ô và đính kèm. Cách giải bài theo chuẩn của thầy, kể cả cả loạt 20 đến 100 bài: xem **B10**.

---

## B8. An toàn và giới hạn (nói thẳng)

**An toàn**

- Địa chỉ ở bước B4.3 là "chìa khóa": giữ kín. Ai có nó điều khiển được **trang Geometry Studio đang mở** (vẽ, xóa, đổi cảnh — hoàn tác được bằng Ctrl+Z), nhưng **không** động được vào tab/tệp khác.
- Tăng bảo mật (tùy chọn): trong `worker/wrangler.toml` điền `ALLOWED_ORIGINS = "https://<web-của-thầy>"` rồi deploy lại Worker: chỉ website đó mới nối WebSocket được vào Worker.
- Claude kết nối **từ máy chủ của Anthropic** tới Worker, nên Worker phải ở địa chỉ HTTPS công khai (workers.dev là đúng).
- Khi web được nhúng vào trang khác (`?embed=1`), nút Soi fact và Kết nối Claude **không hiện**.

**Giới hạn của gói miễn phí** (theo tài liệu tra 01–04/12/2026, có thể thay đổi)

- Cloudflare Workers Free: 100.000 yêu cầu/ngày. Một phiếu 8 bài chỉ vài trăm yêu cầu, dư xa.
- Claude Free: 1 trình kết nối tùy chỉnh (đủ dùng); hạn mức tin nhắn của Claude vẫn áp dụng. Làm nhiều hình trong một cuộc trò chuyện sẽ tốn hạn mức.
- Mỗi lần Claude gọi công cụ tối đa khoảng 4 phút; kết quả trả về tối đa khoảng 150.000 ký tự (Worker tự cắt gọn).

**Giới hạn của chính Geometry Studio**

- Engine "thế hình đẹp" **không dùng được** cho hình có đồ thị hàm số, bất phương trình/miền nghiệm, tích phân, trục tọa độ hiển thị hoặc cửa sổ tùy chỉnh: Claude vẫn dựng và xuất TikZ được, còn `gs_optimize` / `gs_evaluate` báo rõ *"Engine không dùng được ở hình này…"*.
- Độ dài viết bằng **tọa độ thuần** không được engine bảo vệ: muốn giữ đúng số đo, Claude dùng đối tượng đo hiển thị hoặc tùy chọn *"giữ nguyên hình dạng"* (đã làm sẵn trong phiếu mẫu).
- Nhãn chữ là **văn bản thuần** (không công thức LaTeX trong nhãn); tên có chữ số hiện chỉ số dưới (H1 → H₁).
- **Quy tắc đặt tên** của app (Claude đã được dạy): chỉ chữ và số, không `'` hoặc `_`; tên mới không được là tích của các tên đang có (đặt `BC` khi đã có `B`, `C` sẽ lỗi), không trùng tên hàm (`tg`, `sin`, `e`…).
- Mô-đun **3D** và **Bảng/sơ đồ** chỉ điều khiển được qua `gs_ui` (bấm nút), không có công cụ riêng.

**Em CHƯA kiểm chứng được** (môi trường làm việc của em không có mạng ra ngoài)

- Chưa deploy thử lên Cloudflare **thật**, chưa thêm thử vào claude.ai **thật**. Thay vào đó em đã chạy: (1) đúng tệp `worker.js` + lớp Durable Object trong môi trường Cloudflare **giả lập** (130 kiểm tra, gồm cả sổ ghi nháp và công cụ duyệt bài), (2) máy chủ thử dùng **cùng mã MCP + cầu nối**, nối bằng WebSocket thật với **Chrome thật** chạy web v14.4 (`e2e/`: hết giờ, ngắt giữa chừng, nhiều tab…; riêng Soi fact: 76 kiểm tra trên web và 36 kiểm tra qua đúng đường Claude đi), (3) phía trang với WebSocket giả: hộp thoại, trạng thái, Ctrl+Z, 19 lệnh mới, giao diện sáng/tối/điện thoại (`gen/m14_claude.js`, 103 kiểm tra), (4) phiếu mẫu biên dịch XeLaTeX, (5) từ v14.4.1: đường giải bài theo chuẩn của thầy trên **Chrome thật** (`e2e/test_bai_iv.py`, 20 kiểm tra: dựng Bài IV, 91 khẳng định `ALL_VERIFIED`, bài mẫu của thầy duyệt **ĐẠT**, bản dài cũ bị bắt đủ 16 loại lỗi, sửa hình thì hồ sơ kiểm hết hiệu lực). Nếu bước nào trên thực tế khác, thầy gửi nguyên thông báo lỗi cho Claude là sửa được.
- **Chưa biết Claude thật có tuân thủ** quy trình Soi fact và cách giải bài theo chuẩn của thầy trong lời dặn của máy chủ hay không: đó là bài nghiệm thu ở mục A4 của HUONG_DAN_V14.4.md (Soi fact) và mục B10 (giải bài). Máy chỉ bảo đảm được **cơ chế** (duyệt, sổ, nháp); Claude có chịu làm theo hay không chỉ biết khi thầy thử.

---

## B9. Sự cố thường gặp

| Hiện tượng | Nguyên nhân hay gặp | Cách xử lý |
|---|---|---|
| Chấm **đỏ/vàng**, hộp thoại ghi *"Chưa nối được"* hoặc *"Đang kết nối"* mãi | Địa chỉ Worker sai; hoặc `ALLOWED_ORIGINS` chưa gồm website của thầy; hoặc mất mạng | Mở `<địa chỉ Worker>/healthz` phải thấy `ok`. Hộp thoại sẽ ghi rõ nếu do `ALLOWED_ORIGINS`: sửa `wrangler.toml` rồi `npx wrangler deploy`. |
| Claude nói **"chưa thấy trang Geometry Studio"** | Tab đóng; công tắc đang tắt; dán sai địa chỉ vào Claude; Chrome đã "ngủ đông" tab | Mở tab, bật công tắc, bấm **Thử nối (như Claude)**. Chrome → Cài đặt → Hiệu suất → Tiết kiệm bộ nhớ → *Luôn giữ các trang web này hoạt động* → thêm website của thầy (để Chrome không tự tắt tab). |
| Thêm vào Claude báo **không kết nối được máy chủ** | Địa chỉ thiếu `/mcp/<mã>`; Worker chưa deploy; có khoảng trắng thừa | Dùng nút **Sao chép** ở bước 2 rồi dán lại; mở `<địa chỉ Worker>` trên trình duyệt xem có trang cầu nối không. |
| Claude báo **"thao tác quá lâu / TIMEOUT"** | Engine đang bận (hình quá phức tạp) hoặc trình duyệt đang lag | Nhờ Claude thử lại ở mức `quick`, chia hình thành bước nhỏ, hoặc đóng bớt tab nặng. |
| Sau **Tạo mã mới** Claude không thấy trang | Địa chỉ cũ trong Claude hết hiệu lực | Claude → Customize → Connectors → sửa URL của `Geometry` thành địa chỉ mới (hoặc xóa và thêm lại). |
| Mở **hai tab** Geometry Studio cùng mã | Cả hai nối vào cùng cầu nối | Claude chọn tab đang **hiện** và mới hoạt động nhất. Muốn chắc ăn chỉ để một tab bật kết nối. |
| Claude báo **"Trang này chưa có mô-đun Soi fact"** | Trang web đang mở là bản cũ (trước v14.4) | Tải lại trang (Ctrl+F5) sau khi deploy web v14.4. |
| Claude chạy lệnh mới của bản chính mà báo **"Lệnh … không có"** | Cuộc trò chuyện cũ vẫn dùng sổ tay cũ của Worker | Deploy lại Worker (`npx wrangler deploy`), rồi mở cuộc trò chuyện mới. |
| Claude trả lời kiểu cũ: có **"Bước 1, Bước 2"**, `\section` cho từng câu, chú thích hình, dấu ✓ | Worker chưa deploy bản 1.1, hoặc đang ở cuộc trò chuyện cũ | `npx wrangler deploy` trong thư mục `worker`, rồi mở cuộc trò chuyện **mới**. Hoặc nhắc: *"đọc gs_help chủ đề giai trước rồi làm"*. |
| `gs_audit_solution` báo **CẦN SỬA** dù bài trông ổn | Hình của bài đã bị sửa sau lần kiểm cuối (hồ sơ kiểm hết hiệu lực), hoặc chưa đủ số khẳng định đã kiểm, hoặc một câu của bài sạch bị máy báo SAI | Xem câu bị báo trước: thường là lỗi thật (hoặc máy đọc nhầm ký hiệu). Nhờ Claude kiểm lại hình bằng `gs_check_facts` đến `ALL_VERIFIED` rồi duyệt lại. Chỉ khi chắc là máy đọc nhầm mới bảo Claude bỏ bước "đọc lại câu chữ", và Claude phải nói rõ việc đó. |

## B10. Giải bài theo chuẩn của thầy: hàng loạt, nháp và bài sạch (từ v14.4.1)

Chuẩn lấy từ lời giải gọn Bài IV (HSG Hà Nội) của chính thầy. Nguyên văn bài đó nằm trong Worker (`gs_help` chủ đề `mau`) và là bài mẫu mà máy phải duyệt **ĐẠT** không một cảnh báo.

**Bài sạch** (thứ giao cho thầy) viết đúng văn phong của thầy:

- Mỗi ý kết thúc bằng `\hfill $\blacksquare$`; nhiều ý thì dùng `enumerate`; xuống dòng hợp lý.
- Không `\section` cho từng câu, không "Bước 1, Bước 2", không chú thích hình, không bổ đề rườm rà, không ẩn phụ α β γ vô ích, không "xét thế hình", không dấu ✓, không phụ lục.
- Ít điểm phụ, như người thầy viết.

**Hai đường, một nguồn.** Quy trình kiểm chứng (xét thế hình, Soi fact, dấu ✓ xanh) vẫn chạy đủ, nhưng nằm ở **bản nháp**, không lọt vào bài sạch:

| | Bản nháp | Bài sạch |
|---|---|---|
| Chứa | mọi lệnh dựng, các câu xét thế hình (nằm giữa, cùng phía…), khẳng định đã kiểm, số lần vẽ lại, các lần duyệt | chỉ lời giải |
| Ai ghi | **máy tự ghi** khi Claude vẽ và kiểm | Claude viết theo dàn ý đã chọn |
| Cách lấy | nói *"cho mình bản nháp"* | là bài Claude trả mặc định, sau khi duyệt **ĐẠT** |

Bài sạch **chưa được giao** cho đến khi `gs_audit_solution` trả **ĐẠT**. Máy duyệt bốn việc: (1) văn phong theo chuẩn; (2) đúng phương pháp thầy yêu cầu (phương tích, đồng dạng…); (3) hình của bài đó đã `ALL_VERIFIED` **sau** lần sửa hình cuối (hồ sơ do máy ghi, Claude không tự khai được); (4) máy **đọc lại từng câu** của bài sạch trên hình, để bài sạch không thể lệch khỏi điều đã kiểm. Hai đường dùng chung một dàn ý: không viết bản dài rồi "dọn" (dọn dễ làm mất ý), nên bài sạch vẫn đẹp và gọn.

**Làm cả loạt (20, 50, 100 bài).** Đính kèm ảnh hoặc tệp đề (hoặc dán chữ), chọn mẫu *"Giải bài hình học…"* và để trống ô nhập, hoặc gõ yêu cầu như *"mọi bài dùng phương tích"*, *"bài 3 dùng đồng dạng, bài 5 dùng phương tích"*. Claude lập kế hoạch **một lần** (`gs_ledger`, hành động `plan`), rồi **mỗi bài đi đủ quy trình như nhau**: dựng hình, đọc, kiểm đến `ALL_VERIFIED`, viết bài sạch, duyệt. Bài thứ 20 không được làm "cho qua". Số bài lớn thì Claude chia đợt: xong đợt nào gửi thầy đợt đó, thầy bảo *"tiếp tục"*; sổ do Worker giữ nên không mất giữa các đợt. Kết quả: tệp `.tex` nhiều bài (bài sạch) và, khi thầy cần, tệp nháp.

**Tệp kỹ năng `giai-hinh-hoc.skill` (tùy chọn).** Worker đã chứa cùng nội dung (Claude đọc qua `gs_help`), nên không bắt buộc. Nếu gói Claude của thầy cho thêm kỹ năng, có thể tải tệp này lên để Claude tự tìm đọc quy trình khi thầy nhờ giải bài hình.

**Bài nghiệm thu (làm với Claude thật)**

1. Deploy lại Worker, mở cuộc trò chuyện **mới**, bật `Geometry`; tab Geometry Studio đang mở, chấm xanh.
2. Chọn mẫu *"Giải bài hình học…"*, dán đề Bài IV (hoặc đính kèm ảnh đề). Xem bài trả về: mỗi ý có `\hfill $\blacksquare$`; không có Bước, `\section`, chú thích hình, dấu ✓.
3. Nói *"cho mình bản nháp"*: phải có các lệnh dựng và các khẳng định đã kiểm. Hỏi *"bài này duyệt ĐẠT chưa?"*: Claude phải nêu kết quả `gs_audit_solution`.
4. Thử 5 bài cùng yêu cầu *"bằng phương tích"*: bài nào không dùng phương tích mà Claude vẫn giao là **chưa đạt** (máy phải báo lỗi phương pháp).
5. **Chưa đạt** nếu: bài sạch còn "Bước", `\section`, chú thích hình, bổ đề rườm rà; Claude nói đã duyệt mà không gọi `gs_audit_solution`; bài cuối của loạt kém hẳn bài đầu; hoặc Claude hỏi lại đề thay vì đọc ảnh/tệp đính kèm. Gửi em lời giải cuối cùng với bản nháp là em biết lỗi nằm ở đâu.

**Giới hạn (nói thẳng)**

- Em **chưa thử được với Claude thật** (không có mạng ra ngoài): đã kiểm cơ chế duyệt, sổ và nháp; Claude có làm theo lời dặn hay không là bài nghiệm thu trên.
- Bước máy "đọc lại câu chữ" theo luật, không phải AI: có thể đọc nhầm hoặc sót. Câu máy không đọc được thì được liệt kê, không im lặng bỏ qua.
- Khi duyệt cả tệp nhiều bài một lượt, máy chỉ rà văn phong và hồ sơ (trên trang lúc đó chỉ còn hình của bài cuối nên không đọc lại câu chữ được). Vì vậy Claude duyệt **ngay sau khi viết xong từng bài**.
- Bài hình không gian (3D): máy chưa kiểm được hình. Claude phải nói rõ "chưa kiểm bằng máy" và chỉ rà văn phong.
