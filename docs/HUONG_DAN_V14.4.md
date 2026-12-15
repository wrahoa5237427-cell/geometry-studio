# Geometry Studio v14.4: bản chính + Soi fact + Kết nối Claude

> **Tóm lại:** v14.4 = v14.3 (bản chính: engine "Thế hình đẹp", đồ thị, quy hoạch tuyến tính, xuất TikZ…) **ghép với** những thứ mới của nhánh web v9.6: **Soi fact** (kiểm chứng *sự thật về hình* cho AI), **Kết nối Claude** (để Claude vẽ ngay trên trang đang mở) và **Worker MCP** (cầu nối, 18 công cụ). Từ bản này chỉ còn **một dòng mã**: không còn "bản v9.x" riêng nữa. Engine thế hình đẹp của hai nhánh vốn đã giống nhau (bản chính còn mới hơn), nên không phải sửa engine.
>
> Soi fact: khi AI viết "ABCD nội tiếp", "tam giác BDC", "∠AEH = ∠CED (hai góc đối đỉnh)", Soi fact đối chiếu với **toạ độ thật của hình đang vẽ** rồi trả lời ĐÚNG / SAI / SUY BIẾN kèm lý do. Nó **không giải bài, không chấm lập luận**: chỉ nói câu AI vừa viết về hình có thật hay không.

---

## Có gì mới so với v14.3

| Mới | Ghi chú |
|---|---|
| Nút **Soi fact** (hình kính lúp) trên thanh đầu trang | 3 tab: *Đọc hình*, *Kiểm khẳng định*, *Kiểm lời giải*. Dùng được với **bất kỳ AI nào** (Gemini, ChatGPT…), không cần Claude, không gửi dữ liệu đi đâu. |
| Nút **Kết nối Claude** (hình mắt xích, có chấm trạng thái) | Nằm ngay cạnh nút Soi fact, cùng một cụm, trước nút sáng/tối. Chấm: xám = chưa bật, vàng = đang nối, xanh = đã nối, đỏ = lỗi. |
| **Worker** (thư mục `worker/`) | Cầu nối Cloudflare cho Claude, 18 công cụ `gs_*`. **Phải deploy lại** nếu thầy đã có Worker cũ. |
| **v14.4.1** (15/12/2026, **chỉ Worker 1.1**) | Giải bài theo chuẩn của thầy: bài sạch như thầy viết (mỗi ý `\hfill $\blacksquare$`, không Bước / `\section` / chú thích hình), kiểm chứng ghi vào **bản nháp**, làm **cả loạt** 20 đến 100 bài mà chất lượng không tụt, đúng phương pháp được yêu cầu. Thêm công cụ `gs_audit_solution`, `gs_ledger`, mẫu lời nhắc thứ tư, ô nhập đề không còn bắt buộc. **Web không đổi.** Xem mục B10. |
| Sổ tay `gs_help` của Claude **biết hết lệnh của bản chính** | Trước đây sổ tay chỉ biết lệnh của web v9.x. Nay có thêm: tâm tam giác (`Orthocenter`, `Centroid`, `Incenter`, `Circumcenter`, `Excenter`, `TriangleCenter`), đường tròn nội/bàng tiếp/chín điểm (`Incircle`, `Excircle`, `NinePointCircle`), `RadicalAxis`, `CommonTangent`, `Family` và `Envelope`, tích phân, bất phương trình và quy hoạch tuyến tính (`Region`, `Vertices()`, `Maximize`, `Minimize`), kèm 2 ví dụ mới (Bài 9: tam giác ngoại tiếp đường tròn; Bài 10: tiếp tuyến chung). |
| Mẫu lời nhắc mới | **"Giải bài hình học (một bài hay cả loạt: chữ, ảnh hoặc tệp)"** (v14.4.1: bốn mẫu, ô nhập không bắt buộc) |
| Thanh nút trên cùng | Thêm 2 nút nên chật hơn: ở bề rộng 561 đến 680 px dải nút tự cuộn ngang bên trong thanh (không làm cả trang cuộn), nút *Xuất TikZ* luôn thấy. |
| Mã nguồn | Gộp một chỗ: `m13/` (web) + `worker/` + `gsfact/` (engine Soi fact) + `e2e/` (kiểm thử đầu-cuối) + `docs/`. Dựng web: `python3 -I m13/build.py`. |
| Chưa làm (để v14.5) | (1) Ô nhập công thức kiểu GeoGebra (MF) vẫn là việc tiếp theo trong `HANDOFF.md`. (2) Soi fact chưa đọc được **đường tròn** tạo bằng lệnh `Incircle` / `Excircle` / `NinePointCircle` (tâm của chúng đọc bình thường): báo cáo sẽ ghi rõ một dòng *"Chưa đọc được đường tròn …"* và cách vòng qua (mục A6). |

**Để dùng v14.4:**

1. Đưa thư mục `geometry-studio-dist` (trong `geometry-studio-dist-v14.4.zip`) lên Cloudflare Pages như mọi lần.
2. Đã có Worker của v9.5 hoặc v9.6: mở cửa sổ lệnh trong thư mục `worker` của gói nguồn, chạy `npx wrangler deploy`. Địa chỉ không đổi, không phải thêm lại connector trong Claude. Chưa có Worker: làm theo **Phần B**. **Với v14.4.1 chỉ cần bước này** (web giữ nguyên v14.4); deploy xong, mở cuộc trò chuyện Claude **mới**, vì cuộc cũ còn nhớ lời dặn cũ.
3. Nếu Claude chưa thấy công cụ mới hoặc lệnh mới: mở cuộc trò chuyện mới, hoặc Customize → Connectors → `Geometry` → tắt rồi bật lại.

---

# PHẦN A. SOI FACT

## A1. Soi fact là gì, và không là gì

- **Là:** một "người soát sự thật" chạy trên toạ độ thật của hình trên trang. Câu hỏi duy nhất nó trả lời: *"điều này nói về hình này có đúng không?"*
- **AI quyết định kiểm cái gì.** Soi fact không có danh sách định lý cố định và không đoán ý AI. AI viết khẳng định (cú pháp gọn, hoặc câu tiếng Việt/LaTeX), Soi fact kiểm **đúng cái được viết**. Khẳng định thừa một chữ, thiếu một điểm, sai số điểm thì báo `LỖI CÚ PHÁP`, không bao giờ kiểm nửa vời.
- **Bắt lỗi "hiểu sai thế hình":** viết ABCD trong khi thứ tự đúng là ABDC; ba điểm thẳng hàng bị coi là tam giác; tứ giác bị gọi nội tiếp/hình bình hành mà không phải; tam giác đồng dạng ghi sai thứ tự đỉnh; chân đường cao rơi ngoài đoạn; gọi góc sai chữ ở giữa; điểm "nằm trong" tam giác mà thực ra không; nhầm phân giác trong/ngoài; "hai góc đối đỉnh" mà thực ra là cùng một góc.
- **Không phải chứng minh.** Một sự thật đúng chưa phải là lý do. Lời giải vẫn phải có lập luận.
- **"Luôn đúng" hay "trùng hợp"?** Web vẽ lại hình khoảng 12 lần (điểm tự do nhích nhẹ, dựng lại đúng theo phép dựng) rồi so sánh. Đúng ở mọi bản vẽ thì ghi *LUÔN ĐÚNG (thuộc cấu hình)*. Chỉ đúng ở bản gốc thì ghi *TRÙNG HỢP* (ví dụ gõ toạ độ để M "là trung điểm": nhích một điểm là hết đúng). Đây là bằng chứng bằng số, mạnh nhưng **không phải chứng minh**.
- **Hiểu được khoảng 50 loại khẳng định:** thẳng hàng, nằm giữa, đồng viên, tứ giác nội tiếp, hình bình hành/chữ nhật/thoi/vuông/thang, tam giác vuông/cân/đều, đồng dạng/bằng nhau (đúng thứ tự đỉnh), vuông góc, song song, góc bằng, độ dài/tích/tỉ số/diện tích, phương tích, tiếp tuyến, phân giác trong/ngoài, trung điểm, trung trực, chân đường cao, đối xứng, tâm đặc biệt… Bảng cú pháp đầy đủ nằm ở tab *Kiểm khẳng định → "Cú pháp gọn và ví dụ"*.

## A2. Dùng ngay trên web (không cần Claude)

Bấm nút **Soi fact** (kính lúp) trên thanh đầu trang (di chuột vào sẽ thấy chú thích *"Soi fact: kiểm hình và lời giải bằng toạ độ thật"*). Chỉ dùng ở module **Hình phẳng**, và hình cần có ít nhất **3 điểm hiển thị tên chữ HOA**. Chữ trong báo cáo dùng từ thay cho ký hiệu: tiêu đề *"ĐÚNG (n):"*, *"KHÔNG ĐÚNG (n) — sửa lại hoặc bỏ trước khi viết tiếp:"*, dòng cảnh báo bắt đầu bằng *"Lưu ý:"*.

**Tab "Đọc hình":** liệt kê những gì thật sự có trong hình (thẳng hàng theo thứ tự, vuông góc, đồng viên, tam giác cân…) và các **bẫy** (ba điểm thẳng hàng không phải tam giác, tứ giác phải đọc là ABDC chứ không phải ABCD…). Nút **Sao chép cho AI**: dán vào Gemini/ChatGPT/Claude *trước khi* nhờ giải, để AI khỏi "hiểu sai thế hình".

![Soi fact: Đọc hình](anh/05_soi_fact_doc_hinh.png)

**Tab "Kiểm khẳng định":** mỗi dòng một khẳng định (cú pháp gọn hoặc câu tiếng Việt). Mỗi dòng ra một thẻ ĐÚNG/SAI/SUY BIẾN… kèm lý do và nhãn *LUÔN ĐÚNG / TRÙNG HỢP*. Có nút *Điền ví dụ*. Trong ảnh dưới: "tri B D C" bị báo SUY BIẾN vì B, D, C thẳng hàng.

![Soi fact: Kiểm khẳng định](anh/06_soi_fact_kiem_khang_dinh.png)

**Tab "Kiểm lời giải":** dán cả lời giải (LaTeX hoặc chữ thường) của **bất kỳ AI nào**. Một bộ đọc **theo luật (không phải AI, có thể đọc sai)** rút các khẳng định về hình ra rồi kiểm từng cái. Ra tổng kết ĐÚNG/SAI/SUY BIẾN và chip **"đọc một phần N câu"**: đó là những câu bộ đọc chưa hiểu hết, được **liệt kê ra chứ không bỏ qua im lặng**. Nút *Sao chép báo cáo cho AI* để dán lại cho AI sửa.

![Soi fact: Kiểm lời giải](anh/07_soi_fact_kiem_loi_giai.png)

## A3. Dùng với Claude: Claude được dặn gì

Khi connector đã nối, Claude có thêm 3 công cụ: `gs_read_figure` (đọc những gì đúng trong hình), `gs_check_facts` (kiểm các khẳng định Claude tự viết; **công cụ chính**), `gs_check_solution` (kiểm cả lời giải bằng bộ đọc theo luật, làm "người kiểm thứ hai"). Cả ba chỉ đọc. Ngoài ra có mẫu lời nhắc *"Giải bài hình học (một bài hay cả loạt: chữ, ảnh hoặc tệp)"* và sổ tay `gs_help` chủ đề `facts`. Từ v14.4.1 còn có `gs_audit_solution` (duyệt bài sạch) và `gs_ledger` (sổ nhiều bài, bản nháp): xem mục B10.

**Quy trình Claude phải theo** (tóm tắt từ sổ tay):

1. Dựng hình **từ giả thiết bằng phép dựng** (trung điểm, đường vuông góc, điểm thuộc đường tròn…), không gõ toạ độ đã tính sẵn. Nếu không, Soi fact sẽ coi điều đề cho là "trùng hợp".
2. `gs_read_figure`, đối chiếu với đề.
3. Giải bằng lập luận, ưu tiên cách thuần hình học gọn đẹp.
4. **Mỗi nhận định về hình viết thành một dòng khẳng định**, gửi tất cả bằng `gs_check_facts` (kiểm cả các bước trung gian, không chỉ kết luận).
5. Dòng nào không ĐÚNG thì **sửa lời giải hoặc thứ tự đỉnh, không bẻ hình cho khớp**.
6. Lặp đến khi trạng thái là `ALL_VERIFIED`.
7. (Tuỳ chọn) `gs_check_solution` trên văn bản cuối.
8. Trình bày lời giải, nói rõ phần nào máy đã kiểm và phần nào chưa; chỉ được nói "đã kiểm chứng *sự thật về hình*", không nói "đã kiểm chứng chứng minh". (Từ v14.4.1: lời giải gửi thầy là **bài sạch** theo chuẩn của thầy, không ghi dấu kiểm; phần "máy đã kiểm gì" nằm ở **bản nháp**, xem B10.)

**Trạng thái Claude nhận được** (chỉ `ALL_VERIFIED` mới được coi là xong):

| Trạng thái | Nghĩa |
|---|---|
| `ALL_VERIFIED` | Mọi khẳng định đúng, và đúng cả ở các bản vẽ lại. |
| `FIX_NEEDED` | Còn khẳng định SAI / SUY BIẾN / THIẾU ĐIỂM… phải sửa. |
| `TRUE_ONLY_IN_THIS_DRAWING` | Đúng nhưng chỉ do toạ độ (trùng hợp): không được dùng. |
| `TRUE_IN_THIS_DRAWING_NOT_TESTED_ELSEWHERE` | Hình không vẽ lại được (không có điểm tự do…), không loại trừ được trùng hợp. |
| `READ_PART_VERIFIED_SOME_TEXT_UNREAD` | Phần đọc được đều đúng, nhưng còn câu chưa đọc hoặc chỉ đọc một phần. |
| `NOTHING_CHECKED` | Không đọc được khẳng định nào. |

## A4. Bài nghiệm thu của thầy (làm với Claude thật)

1. Đã nối Claude (Phần B), tab Geometry Studio đang mở, chấm xanh.
2. Mở cuộc trò chuyện mới, bật connector `Geometry`. Chọn mẫu lời nhắc **"Giải bài hình học (một bài hay cả loạt: chữ, ảnh hoặc tệp)"** rồi dán đề (hoặc đính kèm ảnh/tệp đề). Hoặc gõ: *"Dùng Geometry Studio giải bài sau theo cách đẹp nhất. Mọi nhận định về hình phải qua gs_check_facts và đạt ALL_VERIFIED. Đề: …"*
3. Trong lúc Claude làm, mở hộp thoại **Kết nối Claude → "Claude vừa làm gì"**: phải thấy dòng *Soi fact: đọc hình*, rồi một hay nhiều dòng *Soi fact: kiểm N khẳng định*. Không thấy dòng nào nghĩa là Claude đã bỏ qua quy trình.
4. **Tự chấm, độc lập với Claude:** chép lời giải cuối của Claude, mở **Soi fact → Kiểm lời giải**, bấm *Kiểm lời giải*. **Đạt** khi `SAI = 0` và `SUY BIẾN = 0`. Chip "đọc một phần" thường chỉ là câu lý do/ghi chú; thầy đọc xem có vô hại không.
5. **Chưa đạt** nếu: lời giải cuối còn nhận định SAI; hoặc Claude nói "đã kiểm chứng" mà nhật ký không có dòng *Soi fact*; hoặc có bước máy không kiểm được mà Claude không nói rõ.
6. Gợi ý bộ đề thử, mỗi loại 2 đến 3 bài: (a) tam giác vuông + đường cao + đường tròn đường kính (như đề Gemini trong `demo_gemini/`); (b) tứ giác nội tiếp, hai cát tuyến, phương tích; (c) đề có điểm "nằm trong/ngoài", phân giác trong và ngoài; (d) đề có nhiều điểm phụ (giao điểm thứ hai, đối xứng, trung điểm); (e) **đề có đường tròn nội tiếp / bàng tiếp / chín điểm** (xem giới hạn ở A6: nên xem Claude có dựng thêm `Circle(tâm, điểm trên đường tròn)` để kiểm được không).
7. Có chỗ chưa đạt: gửi lại em **lời giải cuối + báo cáo Soi fact (nút "Sao chép báo cáo cho AI") + nhật ký "Claude vừa làm gì"**. Em sẽ biết lỗi nằm ở engine, bộ đọc hay lời dặn Claude.

## A5. Ví dụ thật: lời giải của Gemini

Thư mục `demo_gemini/` có lời giải Gemini cho bài thầy đưa ở đầu dự án, kèm báo cáo Soi fact. Kết quả: trích được **113 khẳng định về hình → 82 ĐÚNG, 27 SAI, 4 SUY BIẾN**, 7 câu chỉ đọc được một phần. Kiểm chéo trên 41 bản vẽ của cùng cấu hình: 82/82 khẳng định ĐÚNG đúng ở mọi bản vẽ, và 31/31 khẳng định bị báo sai thì sai ở mọi bản vẽ. Ví dụ lỗi bị bắt:

- "∠AEH = ∠CED (hai góc đối đỉnh)": thực ra hai góc này là **cùng một góc** (tia EA trùng tia EC).
- "△EHA ∼ △BAC": hai tam giác đồng dạng nhưng **sai thứ tự đỉnh** (đúng phải là △EHA ∼ △BCA).
- "tứ giác HMCF": C, H, F **thẳng hàng** nên không tạo thành tứ giác.

(Báo cáo mẫu trong `demo_gemini/` đã được đổi hai tiêu đề cho khớp cách in của v14.4: bỏ ký hiệu ✓ ✗ đứng trước chữ *ĐÚNG* / *KHÔNG ĐÚNG*; nội dung kiểm giữ nguyên.)

## A6. Giới hạn (nói thẳng)

- **Soi fact kiểm sự thật về hình, không kiểm lập luận.** Một lời giải có thể đúng hết từng "sự thật" mà lý luận vẫn hở.
- **Bộ đọc lời giải theo luật không phải AI.** Nó có thể đọc sót hoặc đọc sai. Câu không đọc được hoặc đọc một phần được liệt kê (`unparsed`/`partial`), nhưng không thể cam đoan bắt hết 100%. Cách chắc nhất: Claude tự viết khẳng định bằng cú pháp gọn và gửi `gs_check_facts`.
- **Giả thiết lấy từ đề.** Engine không biết đề nói gì; nếu Claude dựng hình sai giả thiết thì mọi thứ sau đó "đúng trên hình sai". Vì vậy quy trình bắt đầu bằng đọc hình và đối chiếu với đề, và thầy nên liếc hình xem có khớp đề không.
- **Số đo cho trước (AB = 6, góc 50°…) viết bằng toạ độ sẽ bị coi là trùng hợp.** Muốn tính chất được xác nhận "luôn đúng", hình phải dựng bằng phép dựng (`Midpoint`, `PerpendicularLine` + `Point(đường)`, `Circle` + `Point(đường tròn)`, `Rotate`…). Sổ tay `facts` có sẵn công thức dựng cho từng loại điều kiện.
- **"Luôn đúng" nghĩa là đúng trên khoảng 12 bản vẽ lại**, không phải chứng minh.
- Đường tròn đi qua điểm ẩn bị bỏ qua. Góc nhỏ hơn khoảng 0,1° coi là suy biến. Cần ít nhất 3 điểm hiển thị tên chữ HOA. Chỉ dùng cho **module Hình phẳng**.
- **Mới ở v14.4, đường tròn tạo bằng lệnh của bản chính:** `Incircle`, `Excircle`, `NinePointCircle` **chưa đọc được**. Lý do: khi vẽ lại hình, engine Soi fact dựng lại đường tròn từ **tên các điểm**, còn ba lệnh này lưu đường tròn bằng toạ độ cố định nên vẽ lại sẽ không còn đúng. Thay vì đoán, báo cáo ghi một dòng *"Chưa đọc được đường tròn k (lệnh Incircle / Excircle / NinePointCircle): …"*. **Cách vòng qua:** dựng thêm `Circle(tâm, điểm trên đường tròn)` (ví dụ `Circle(I, D)` với D là tiếp điểm), rồi viết khẳng định theo đường tròn đó (`(I;D)`). **Tâm** của chúng (`Incenter`, `Excenter`, `Orthocenter`, `Centroid`, `Circumcenter`…) là điểm thường và đọc bình thường. `Circumcenter` + `Circle(O, A)` (đường tròn ngoại tiếp) đọc được. **Em đã thử trên bản dựng cuối:** với `I=Incenter(A,B,C)`, `p=PerpendicularLine(I,bc)`, `D=Intersect(p,bc)`, `w=Circle(I,D)` thì `center I : A B C : I`, `tan B C | (I;D) : D`, `tan A B | (I;D)`, `tan A C | (I;D)` đều ĐÚNG và *LUÔN ĐÚNG* (13/13 bản vẽ); với `O=Circumcenter(A,B,C)`, `c=Circle(O,A)` thì `on (O;A) : A B C` và `cyc A B C` ĐÚNG. Việc cho engine đọc thẳng ba lệnh này là ứng viên của v14.5.
- **Em CHƯA kiểm chứng được hai việc** (môi trường làm việc của em không có mạng ra ngoài và không có claude.ai thật): (1) chưa deploy thử lên Cloudflare thật; (2) chưa biết Claude thật có **tuân thủ** quy trình trong lời dặn của máy chủ hay không. Em đã kiểm: công cụ chạy đúng trên web thật (Chrome), Worker chạy đúng trong môi trường giả lập Cloudflare, và nội dung lời dặn đúng như thiết kế. **Phần (2) chính là bài nghiệm thu A4** (với cách giải bài theo chuẩn của thầy: B10).

---

# PHẦN B. KẾT NỐI CLAUDE (cài đặt)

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
- **Soi fact** (Phần A) chạy ngay trong trang, không cần Worker và không gửi dữ liệu đi đâu. Chỉ khi nối Claude thì Claude mới gọi được nó.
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
- **Chưa biết Claude thật có tuân thủ** quy trình Soi fact và cách giải bài theo chuẩn của thầy trong lời dặn của máy chủ hay không: đó là bài nghiệm thu ở mục A4 (Soi fact) và mục B10 (giải bài). Máy chỉ bảo đảm được **cơ chế** (duyệt, sổ, nháp); Claude có chịu làm theo hay không chỉ biết khi thầy thử.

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

---

# PHỤ LỤC

## C1. Trong gói này có gì

Gói web (đưa lên Cloudflare Pages): **`geometry-studio-dist-v14.4.zip`** → thư mục `geometry-studio-dist/` (index.html, assets, config.js, `_headers`…).

Từ v14.4.1 (chỉ Worker) gói web **không đổi**. Có thêm tệp kỹ năng tùy chọn **`giai-hinh-hoc.skill`** (xem B10).

Gói nguồn: **`geometry-studio-src-v14.4.1.zip`**:

```
├─ HANDOFF.md PROMPT.md NOTES.md   bàn giao, luật dự án, nhật ký
├─ m13/                            mã nguồn web chính (src/, static/, build.py)
│  └─ src/page/                    mô-đun Soi fact + Kết nối Claude
├─ gsfact/engine/                  engine GSFacts, bộ đọc lời giải, kiểm thử
│  ├─ zoo/                         kho 57 định lý, hình ngẫu nhiên, fuzz
│  └─ gemini_case/                 bài Gemini dựng bằng số
├─ worker/                         Cloudflare Worker (MCP, 18 công cụ), skill/, test/
├─ e2e/                            kiểm thử đầu-cuối (Chrome thật, Node 22)
├─ gen/                            kiểm thử giao diện/engine của web chính
├─ docs/                           hướng dẫn (.md .html .pdf), ảnh, mẫu
└─ tex/ …                          tư liệu LaTeX của dự án
```

## C2. Chạy lại bộ kiểm thử (tùy chọn, cần Node 22 và Python + Playwright)

Chạy trong thư mục gốc của gói nguồn (đặt `NODE_PATH=$(npm root -g)` nếu Playwright cài toàn cục):

```
# dựng web vào build/geometry-studio-dist
python3 -I m13/build.py
# engine Soi fact: các bộ test_facts + Gemini + kho định lý + fuzz
bash gsfact/engine/run_tests.sh
# Worker: kỹ năng sinh ra khớp nguồn, văn phong (75), sổ ghi nháp (70), Cloudflare giả lập (130)
node worker/gen_skill_docs.mjs --check
node worker/test/test_audit.mjs
node worker/test/test_journal.mjs
node worker/test/test_worker.mjs
# Soi fact (nút, hộp thoại, giao diện) và Kết nối Claude (WebSocket giả)
node gen/m14_fact.js .
node gen/m14_claude.js .
# Soi fact trên web thật (Chrome), và qua đúng đường Claude đi
python3 e2e/test_facts_web.py --web build/geometry-studio-dist
python3 e2e/test_facts_mcp.py build/geometry-studio-dist
# giải bài theo chuẩn của thầy trên Chrome thật (Bài IV, 20 kiểm tra)
python3 e2e/test_bai_iv.py build/geometry-studio-dist
# kiểm thử đầu-cuối (tham số 2, nếu có, là thư mục ghi ảnh và kết quả)
python3 e2e/test_e2e_core.py build/geometry-studio-dist
python3 e2e/test_e2e_edge.py build/geometry-studio-dist
python3 e2e/test_e2e_more.py build/geometry-studio-dist out_more
# chạy từng ví dụ trong sổ tay Claude
python3 e2e/test_help_examples.py build/geometry-studio-dist out_help
# làm lại phiếu mẫu
python3 e2e/make_worksheet.py build/geometry-studio-dist mau_moi
# toàn bộ bộ kiểm thử web chính (danh sách ở HANDOFF.md, mục 5)
bash gen/runall.sh "$PWD" behav m13_41 …
```

Ghi chú: Windows gõ `python` thay `python3`; cần `pip install playwright` và Chrome (Chrome ở chỗ lạ: đặt biến `CHROME_PATH`). Bộ thử chạy ngay trên máy thầy, không cần mạng, không đụng Cloudflare hay Claude thật. Vài bộ cũ cần dữ liệu ngoài gói (kho hình IMO/Hà Nội `v8/03-du-lieu-hinh`): thiếu thì in `SKIP`, không tính là lỗi.

**Kết quả lần chạy cuối trước khi đóng gói:** 44/44 bộ hồi quy web chính đạt, không dòng HỎNG hay FAIL (m14_ui 98, m14_fact 61, m14_claude 103). Engine: props 10, measures 16, robust 60, regress 39 và pw_regress 51 (so với "bản chuẩn thay thế"), lint 18, embed 20, race 6, tex 12; labels_auto 32. e2e: Soi fact trên web thật 76, Soi fact qua đường Claude 36, core 65, edge 31, more 37, cả 10 ví dụ trong sổ tay chạy được. Worker giả lập Cloudflare 60. **Cập nhật v14.4.1:** Worker 130 (gồm sổ ghi nháp và công cụ duyệt bài), văn phong 75, sổ 70, e2e Bài IV trên Chrome thật 20; mã web không đổi so với v14.4 nên các bộ hồi quy web ở trên giữ nguyên kết quả của v14.4. Engine Soi fact: các bộ test_facts đều đạt, Gemini 64/64, bài mẫu 113 khẳng định (82 ĐÚNG, 27 SAI, 4 SUY BIẾN), kho 57 định lý / 570 hình / 0 lỗi thật, fuzz 0 lỗi.

## C3. Dựng lại web, cập nhật engine

- Dựng web: `python3 -I m13/build.py` (kết quả ở `build/geometry-studio-dist`). Tệp `m13/src/index.html` có các chỗ giữ chỗ, mỗi chỗ đúng một lần; tệp trong `assets/` có mã băm trong tên; `m13/static/` được chép nguyên (gồm `_headers`, `config.js`).
- Engine Soi fact được ghép từ nhiều phần: `cd gsfact/engine && python3 build_facts.py` sinh `gs-facts-engine.js` (**đừng sửa tệp sinh ra**, sửa các phần `facts_v2/`, `facts_v3/`, `facts_v4/`). Bộ đọc lời giải là `gs-facts-extract.js` (sửa trực tiếp được). Sau khi đổi engine phải dựng lại web (`build.py` đọc thẳng hai tệp này).
- Sau khi đổi engine, cập nhật bảng cú pháp trong sổ tay của Claude: `node worker/gen_facts_syntax.mjs gsfact/engine/gs-facts-engine.js`, rồi `npx wrangler deploy`.
- Sổ tay của Claude (lệnh, ví dụ, giới hạn) ở `worker/src/help.js`; sửa xong chạy `node worker/test/test_worker.mjs` và `python3 e2e/test_help_examples.py …`.
- Cách giải bài theo chuẩn của thầy (văn phong, quy trình, hàng loạt) có **một nguồn duy nhất** là `worker/skill/giai-hinh-hoc/`. Sửa ở đó rồi chạy `node worker/gen_skill_docs.mjs` (sinh `worker/src/skill_docs.js`, **đừng sửa tay**), sau đó `npm test` trong `worker/`, rồi `npx wrangler deploy`. Đóng gói tệp kỹ năng: `python3 -I worker/pack_skill.py giai-hinh-hoc.skill`.
- Hai tệp `m13/patch90.py` và `m13/patch91.py` là **bộ cài lịch sử** đã dùng để ghép v9.6 vào v14.3. **Đừng chạy lại** (patch90 khôi phục các tệp `src/page/gs_*` về bản v9.6 rồi áp lại phần chỉnh sửa; mọi sửa tay sau đó sẽ mất). Từ v14.4 sửa thẳng các tệp trong `m13/src/page/`.

## C4. Gỡ bỏ

- Trong Claude: Customize → Connectors → `Geometry` → Remove. Trong web: hộp thoại Kết nối Claude → tắt công tắc.
- Xóa hẳn Worker trên Cloudflare: vào thư mục `worker`, chạy `npx wrangler delete`.

## C5. Các câu hỏi nhanh

- **Có tốn tiền không?** Không: Cloudflare Free và Claude Free đủ dùng. Nếu Claude hay hết hạn mức thì đó là hạn mức tin nhắn của Claude, không phải của kết nối.
- **Claude có xem được các tab khác của thầy không?** Không. Chỉ tab Geometry Studio đã bật kết nối, qua các công cụ ở mục B7.
- **Tắt máy/ngủ máy, hay không mở máy thì sao?** Kết nối đứt, Claude báo "chưa thấy trang"; mở lại tab là tự nối lại. Hiện luôn cần một tab đang mở (chạy trình duyệt trên Cloudflare là gói trả phí, ngoài phạm vi bản này).
- **Soi fact có gửi dữ liệu đi đâu không?** Không. Nó chạy hoàn toàn trong trình duyệt của thầy. Chỉ khi thầy dùng kết nối Claude thì kết quả mới đi qua Worker tới Claude.
- **Soi fact có dùng được với Gemini/ChatGPT không?** Được: bấm *Đọc hình → Sao chép cho AI* để đưa hình cho AI trước khi nhờ giải, và dán lời giải của AI vào *Kiểm lời giải* để soát.
- **Thế hình đẹp của v9.6 và của bản chính khác nhau không?** Không: engine của v9.6 chính là bản chính ở một thời điểm cũ hơn, nên ghép vào không đổi gì ở engine; bản chính còn có thêm các cải tiến về sau.
- **Web cũ (v9.x) của thầy còn dùng được không?** Dùng được như trước, nhưng sổ tay Claude chỉ nói về lệnh của web v14.4; nên chuyển hẳn sang v14.4.
