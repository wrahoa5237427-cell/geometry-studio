# Thư viện bên thứ ba (đã lưu cục bộ)

| Thư viện | Phiên bản | Giấy phép | Nguồn |
|---|---|---|---|
| KaTeX (`katex/katex.min.js`, `katex/katex.min.css`, `katex/fonts/*.woff2`) | 0.16.47 | MIT (xem `katex/LICENSE`) | gói npm `katex@0.16.47` (`dist/`; CSS lấy từ `katex-swap.min.css`, bỏ nguồn woff và ttf, chỉ giữ woff2) |

KaTeX dựng công thức ở hai nơi: `assets/math.js` (tọa độ, giá trị, tên đối tượng) và hàm `renderTex` trong app (hàm số, biểu thức), cả hai ở chế độ `htmlAndMathml`: hiển thị bằng phông KaTeX, kèm MathML cho trình đọc màn hình.
Hệ số cỡ chữ so với Roboto nằm ở `assets/refine.css`, mục "Công thức (KaTeX)".
Cập nhật: thay `katex.min.js`, `katex.min.css`, thư mục `fonts/` cùng một phiên bản.
