# Ví dụ thật: Soi fact bắt lỗi "hiểu sai thế hình" trong lời giải của Gemini

Đây là bài thầy đưa ở đầu dự án (tam giác ABC vuông tại A, đường cao AH, đường tròn đường kính BC…). Lời giải do Gemini viết có nhiều chỗ nói sai về hình.

| Tệp | Nội dung |
|---|---|
| `loi_giai_gemini.tex` | Lời giải nguyên văn của Gemini (LaTeX) |
| `BAO_CAO_SOI_FACT.txt` | Báo cáo mà **AI nhận được** khi Soi fact kiểm lời giải này trên hình của đề |
| `BANG_LOI_GEMINI.md` | Bảng các khẳng định bị báo SAI / SUY BIẾN: câu gốc, khẳng định, lý do |

**Kết quả:** trích được 113 khẳng định về hình → **82 ĐÚNG, 27 SAI, 4 SUY BIẾN**, 7 câu chỉ đọc được một phần (được liệt kê, không bỏ qua im lặng). Kiểm chéo trên 41 bản vẽ của cùng cấu hình: 82/82 khẳng định ĐÚNG đúng ở mọi bản vẽ; 31/31 khẳng định bị báo sai thì sai ở mọi bản vẽ.

**Ví dụ các lỗi bị bắt**

- "∠AEH = ∠CED (hai góc đối đỉnh)": hai góc này thực ra là **cùng một góc** (tia EA trùng tia EC), không phải hai góc đối đỉnh.
- "△EHA ∼ △BAC": hai tam giác đồng dạng nhưng **sai thứ tự đỉnh**; đúng phải là △EHA ∼ △BCA, nên tỉ lệ thức viết theo cặp cạnh sai (EH/BA = AE/BC sai; EH·BA = AE·BC mới đúng).
- Tứ giác "HMCF": ba điểm C, H, F **thẳng hàng**, không tạo thành tứ giác.

**Chạy lại** (cần Node): trong thư mục `gsfact/engine/gemini_case` chạy `node soi_fact.js -v`.
