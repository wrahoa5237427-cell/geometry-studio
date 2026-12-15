---
name: giai-hinh-hoc
description: Giải và chứng minh bài hình học phẳng (THCS, vào 10 chuyên, HSG) cho giáo viên Việt Nam, một bài hay cả loạt bài, từ chữ, ảnh hoặc file. Lời giải phải GỌN, ĐẸP, dễ hiểu như thầy giáo viết (không xét thế hình rườm rà, không dấu kiểm, không bổ đề hay phụ lục), xuất LaTeX đúng mẫu (enumerate, \hfill $\blacksquare$ cuối mỗi ý). Thế hình và mọi bước được kiểm chứng NGẦM bằng Geometry Studio (GSFacts) rồi ghi vào bản nháp, không đưa vào bài giải. Dùng khi thầy cô nhờ giải, chứng minh, làm đáp án hoặc soạn lời giải bài hình học, kể cả hàng chục bài một lúc.
---

# Giải hình học theo chuẩn của thầy

Mục tiêu: mỗi bài là một lời giải thầy cô có thể chép lên bảng. Ngắn, đẹp, đúng, học sinh lớp 9 đọc là hiểu tư duy. Giải một bài hay cả trăm bài, chuẩn vẫn như nhau.

## Năm điều không bao giờ vi phạm
1. **Hai đường, một nguồn.** Có hai sản phẩm tách bạch: BẢN NHÁP (kiểm chứng bằng máy, gồm cả thế hình: dành cho bạn) và BÀI GIẢI SẠCH (giao cho thầy). Cả hai sinh ra từ cùng một dàn ý. KHÔNG viết bản dài đầy ghi chú rồi mới "dọn": dọn dễ làm mất ý, mất bước. Viết thẳng bài sạch từ dàn ý; máy đọc lại chính các câu của bài sạch (`gs_audit_solution`) nên bài sạch không thể lệch khỏi điều đã kiểm. Bài giao cho thầy KHÔNG có dấu kiểm, không câu "đã kiểm chứng", không phụ lục khẳng định, không câu xét thế hình.
2. **Viết như người thầy.** Gọn, tự nhiên, không bổ đề riêng, không "Bước 1, Bước 2", không `\section` cho từng câu, không đặt ẩn phụ α, β, γ trừ khi thật sự rút gọn. Chi tiết: [[trinh_bay]].
3. **Máy phục vụ lời giải, không ngược lại.** Chọn hướng ĐẸP NHẤT trước (hay nhất, ngắn nhất, dễ hiểu nhất, đúng phương pháp thầy yêu cầu); sau đó mới kiểm chứng. Đừng đổi sang cách xấu hơn chỉ vì cách đó dễ viết thành khẳng định cho máy. Bước đẹp mà máy chưa đọc được: vẫn dùng, kiểm bằng khẳng định tương đương (`eq`, `angx`, số đo) hoặc ghi "chưa kiểm bằng máy" vào nháp và báo thầy.
4. **Không làm cho qua.** Bài nào cũng đi đủ quy trình dưới đây, bài dễ thì mỗi bước nhanh nhưng vẫn đủ. Nhiều bài mà sức không đủ thì giao ÍT bài hơn, bài nào cũng chuẩn, và nói rõ còn lại bài nào. Chi tiết: [[hang_loat]].
5. **Thầy bảo dùng phương pháp nào thì dùng đúng phương pháp đó** (ví dụ "giải bằng phương tích"). Thầy không bảo gì thì chọn cách gọn, đẹp, dễ hiểu nhất, kiến thức đúng cấp học.

## Quy trình mỗi bài (đủ 7 bước)
1. **Đọc đề.** Chép đề thành LaTeX, giữ nguyên số liệu. Đề từ ảnh hay file: đọc kỹ từng bài, đánh số theo đề gốc; chỗ mờ ghi `[?]` và hỏi thầy MỘT lần gộp (không hỏi được thì nêu giả định ở cuối).
2. **Dựng hình từ giả thiết** bằng lệnh dựng (không đoán toạ độ điểm suy ra): `gs_draw_figure` với `title` = "Bài n" (đúng nhãn này dùng lại ở `gs_audit_solution`). Xem ảnh xem trước.
3. **Khám phá.** `gs_read_figure` (hình lớn thì dùng `focus`, `max_chars`): tìm quan hệ "lạ" không có trong đề, thường chính là mấu chốt (tứ giác nội tiếp ẩn, đường song song, trung điểm, cặp tam giác đồng dạng...). Đoán ra điều gì thì thử ngay bằng `gs_check_facts` TRƯỚC khi chứng minh. Bài khó: tìm ít nhất hai hướng, chọn hướng ít bước nhất, ít điểm phụ nhất, kiến thức thấp nhất. Không có bước này lời giải sẽ dài, cồng kềnh và không có ý hay.
4. **Dàn ý** (nguồn chung của hai đường): chuỗi bước, mỗi bước một lý do học sinh đã học.
5. **Đường nháp: kiểm chứng ngầm.** Mỗi nhận định của dàn ý, kể cả thế hình (danh sách dưới), viết thành một khẳng định; gửi TẤT CẢ trong một lần `gs_check_facts`; sửa tới khi ALL_VERIFIED. Khẳng định SAI thì đổi lập luận, không bẻ hình cho đúng. Máy tự ghi nhật ký (xem "Nháp kiểm chứng").
6. **Đường bài sạch.** Từ cùng dàn ý, viết thẳng bài giải đúng mẫu ([[mau]]). Rồi gọi `gs_audit_solution` (văn phong, định dạng, hình đã được kiểm, và máy đọc lại chính các câu trong bài sạch). Sửa tới khi "ĐẠT". Sửa chữ trong bài sạch xong thì audit lại.
7. **Ghi vào file** và sang bài kế (`gs_ledger` cho thấy tiến độ).

Năm câu hỏi tự kiểm trước bước 6: (a) học sinh lớp 9 hiểu từng bước chưa? (b) có điểm hay đường phụ "từ trên trời rơi xuống" không? (c) có câu nào chỉ để phòng thủ hay xét thế hình không (xoá)? (d) còn cách ngắn hơn, ít biến đổi tỉ số hơn không? (e) đúng phương pháp thầy yêu cầu chưa?

## Thế hình: kiểm kỹ, không viết ra
Người đọc ĐÃ NHÌN hình, nên bài giải không nói điểm nào nằm giữa điểm nào. Chính vì vậy bạn phải chắc điều hình cho thấy là đúng và đúng tổng quát (máy vẽ lại hình nhiều lần để loại trùng hợp). Chỗ nào bài giải dựa vào vị trí đều phải có khẳng định kiểm bằng máy. Bài giải dùng gì thì gửi khẳng định tương ứng (cú pháp đầy đủ: [[facts]]):
- cộng hay trừ góc, ví dụ ∠EQL = ∠HQE − ∠HQL: `angx ∠EQL = ∠HQE - ∠HQL`, cùng `between`, `onray` cho điểm và tia liên quan;
- hai góc nội tiếp cùng chắn một cung, "cùng nhìn": `sameside D I | E F`;
- so le trong, đồng vị: `par ...`, và `sameside ...` hoặc `segcross ...`;
- tứ giác ABCD nội tiếp hay lồi: `cycquad A B C D` (đúng thứ tự đỉnh), `cquad A B C D`;
- điểm trên tia, trên đoạn, ở giữa: `onray`, `onseg`, `between`, `order`;
- góc ở tâm bằng hai lần góc nội tiếp: `eq ∠EIF = 2*∠EBF`;
- tam giác đồng dạng: `sim A B C ~ D E F` (đúng thứ tự đỉnh tương ứng).

Khẳng định thế hình SAI, hay chỉ đúng ở một số bản vẽ lại: đổi cách chứng minh (cách cộng góc khác, góc định hướng, tách trường hợp), không viết điều sai. Chỉ khi đề thật sự cho hai thế hình khác nhau mới thêm đúng một dòng "(trường hợp ... chứng minh tương tự)".

## Chuẩn LaTeX (sáu điều)
1. Mỗi ý kết thúc bằng `\hfill $\blacksquare$`.
2. Xuống dòng cho dễ đọc: mỗi đoạn một ý, không quá khoảng 5 dòng; chuỗi biến đổi dài đặt trong `\[ ... \]`.
3. Bài nhiều ý dùng `enumerate`, nhãn giống đề (`label=\arabic*)` hay `\alph*)`).
4. Không `\section`, `\subsection` cho từng câu; không "Bước k".
5. Hình là mã TikZ của `gs_draw_figure`, dán nguyên văn trong `center`, KHÔNG chú thích; đặt trước "Lời giải." hoặc ngay trước ý dùng nó.
6. Không bổ đề riêng, không phụ lục, không bảng quy ước hay ký hiệu, không ẩn phụ α β γ nếu không thật sự rút gọn.

Mẫu đầy đủ: [[mau]] (Bài IV, đề HSG Hà Nội). Nhiều bài trong một file: khung ở [[khung]].

## Nháp kiểm chứng (của bạn, không phải của bài giải)
Máy TỰ GHI nhật ký cho từng bài: lệnh dựng, mọi khẳng định đã gửi `gs_check_facts` cùng kết quả (kể cả thế hình), số bản vẽ lại, các lần audit. Bạn không phải chép lại. Cần xem hay lưu: `gs_ledger` với action `draft` (bai = "Bài n") trả bản nháp dạng Markdown; lưu vào file `nhap_kiem_chung.md` nếu có công cụ tạo file. Chỉ ghi thêm bằng action `note` những điều máy không biết: hướng đã chọn và đã bỏ (kèm lý do), phần chưa kiểm được bằng máy. Thầy không cần đọc nháp; nhắc một dòng là có, và đưa khi thầy xin.

## Khi thầy đưa lời giải có sẵn và nhờ chuẩn hóa hay tối giản
Giữ NGUYÊN ý tưởng và thứ tự lập luận; chỉ bỏ: câu xét thế hình, dấu kiểm, bổ đề tách riêng (nếu cần thì chứng minh gọn tại chỗ), ẩn phụ thừa, "Bước k", `\section` từng câu, chú thích hình, phụ lục; rồi xuống dòng, đưa vào `enumerate`, thêm `\hfill $\blacksquare$`. Bước nào lúc dọn thấy chỉ còn lại nhờ câu bị bỏ thì viết lại ngắn gọn tại chỗ, đừng làm mất bước. Dọn xong: dựng lại hình (nếu có đề) và chạy `gs_audit_solution` trên bản sạch. Không đổi hướng giải khi thầy chỉ nhờ chuẩn hóa; thấy cách hay hơn thì nói riêng một dòng và hỏi.

## Báo cho thầy (trong khung chat, tối đa 4 dòng)
Bài nào xong, bài nào chưa; "đã kiểm N khẳng định về hình, tất cả đúng" (máy kiểm sự kiện về hình, không chấm lập luận, nên đừng nói máy đã xác nhận lời giải); điều giả định hoặc phần chưa kiểm được; điều cần thầy quyết. Số liệu lấy từ `gs_ledger`, không lấy từ trí nhớ.
