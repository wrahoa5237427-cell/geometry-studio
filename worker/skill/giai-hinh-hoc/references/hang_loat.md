# Giải nhiều bài một lượt (hai chục, một trăm bài; chữ, ảnh hoặc file)

Thầy thường gửi cả loạt bài (có khi theo một chủ đề như "mô hình trực tâm") và đòi bài nào cũng đẹp. Lỗi thường gặp ở số lượng lớn: càng về sau bài càng ngắn, ẩu, dùng kiến thức cao để chốt nhanh, học sinh đọc không hiểu. Quy trình này chặn các lỗi đó.

## 0. Tiếp nhận
1. Đọc hết đề (chữ, ảnh, file): đếm số bài, chép từng bài thành LaTeX, giữ số thứ tự của đề gốc. Chỗ mờ ghi `[?]`; gom thành MỘT câu hỏi cho thầy; không hỏi được thì nêu giả định.
2. Ghi yêu cầu chung: phương pháp bắt buộc (và áp dụng cho bài nào), cấp học, chủ đề, kiểu trình bày. Thầy không nói gì thì mặc định: gọn, đẹp, dễ hiểu nhất, kiến thức Mức 1, mẫu LaTeX chuẩn.
3. Lập kế hoạch: `gs_ledger` với action `plan` (liệt kê "Bài 1", "Bài 2"..., mỗi bài kèm tóm tắt một dòng và phương pháp nếu có). Báo thầy danh sách và cỡ đợt trong một hai dòng rồi làm luôn.

## 1. Vòng lặp: mọi bài cùng bảy bước
Không bước nào được bỏ vì số bài nhiều. Bài dễ thì mỗi bước nhanh, vẫn đủ. Nhãn bài ("Bài 7") dùng nhất quán ở `gs_draw_figure(title=...)`, `gs_audit_solution(bai=...)`, `gs_ledger`. Audit NGAY sau khi viết xong bài sạch của bài đó, lúc hình của nó còn trên trang: khi ấy máy đọc lại được từng câu của bài sạch trên hình. Audit cả file nhiều bài (ở cuối) chỉ để rà văn phong và hồ sơ kiểm chứng; lúc đó máy không đọc lại câu chữ được.

Sàn chất lượng của MỖI bài trước khi sang bài sau: hình dựng bằng lệnh dựng và đã xem ảnh; khám phá đã làm; ALL_VERIFIED cho mọi khẳng định gồm cả thế hình; bài sạch đúng mẫu; `gs_audit_solution` báo "ĐẠT"; đã ghi vào file.

## 2. Chống xuống cấp
- Trước mỗi bài: nhẩm lại năm điều không vi phạm và năm câu hỏi tự kiểm trong [[giai]]. Cứ năm bài, mở lại [[mau]] đối chiếu bài vừa viết.
- Bài sau không được ngắn hơn, khô hơn, ẩu hơn bài đầu. Không bỏ `\hfill $\blacksquare$`, không dồn nhiều ý vào một đoạn, không bỏ ý nào của đề.
- Đừng chốt nhanh bằng kiến thức cao. Chỉ thấy cách cao cấp thì tìm tiếp cách sơ cấp; hết cách mới dùng, phát biểu định lí một dòng, và ghi chú vào nháp.
- Chủ đề chung (ví dụ mô hình trực tâm): tính chất dùng chung như $BDHF$ nội tiếp hay $H$ là tâm nội tiếp tam giác $DEF$ được chứng minh một dòng ngay trong từng bài; KHÔNG tạo bổ đề hay chương riêng dùng chung.
- Đa dạng hợp lý: bài khác nhau dùng ý khác nhau; đừng ép mọi bài vào một khuôn.

## 3. Giữ ngữ cảnh gọn
- Ghi vào file ngay sau mỗi bài; không dán lại kết quả công cụ dài. `gs_read_figure` dùng `focus` và `max_chars`.
- Nhật ký kiểm chứng đã được máy ghi tự động; chỉ `note` điều máy không biết (hướng đã chọn, phần chưa kiểm được), mỗi bài vài dòng.
- Mất mạch (ngữ cảnh dài, vừa tiếp tục sau khi nghỉ): `gs_status` hoặc `gs_ledger` action `show` cho biết bài nào xong, bài nào dở, bài tiếp theo; đọc lại file .tex đã ghi rồi làm tiếp. Không làm lại bài đã "xong".

## 4. Giao theo đợt
Số bài lớn (từ khoảng 8 đến 10 bài trở lên mỗi lượt) thì hoàn thiện từng bài, giao đợt đầu, nói rõ phần còn lại, và làm tiếp khi thầy nhắn "tiếp". Giao ít mà chuẩn hơn giao nhiều mà ẩu. Tuyệt đối không giao bài chưa đạt rồi gọi là xong.

## 5. File kết quả
Một file .tex gộp theo khung [[khung]]: cùng phần đầu (preamble), mỗi bài một khối "Bài n.", đề, hình, "Lời giải.". Tên file chỉ gồm chữ, số, dấu cách, `.` `_` `-`. Nháp (`nhap_kiem_chung.md`, lấy từ `gs_ledger` action `draft`) chỉ làm khi có công cụ tạo file; không đưa vào file .tex.

## 6. Báo cáo cuối (trong khung chat)
Một bảng ngắn: Bài | trạng thái | ghi chú không quá 8 chữ (ví dụ "dùng phương tích như yêu cầu", "hai cách, chọn cách ngắn"). Thêm một hai dòng chung: tổng số khẳng định đã kiểm, bài nào còn lại hay chưa đạt, điều cần thầy quyết. Số liệu lấy từ `gs_ledger` action `show`, không từ trí nhớ.
