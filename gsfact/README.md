# GSFacts: engine kiểm chứng "sự thật về hình" cho AI

GSFacts đọc toạ độ thật của một hình và kiểm một khẳng định về hình đó có đúng không (ĐÚNG / SAI / GẦN ĐÚNG / SUY BIẾN / THIẾU ĐIỂM / LỖI CÚ PHÁP). Nó **không giải bài, không chấm lập luận**; việc cần kiểm do AI tự viết ra. Hướng dẫn dùng: `../HUONG_DAN_V9.6.pdf` (Phần A).

## Thư mục `engine/`

| Tệp | Vai trò |
|---|---|
| `gs-facts-engine.js` | Engine (bản đã ghép, v4.0). **Đừng sửa tay**: sinh ra từ các phần bên dưới. |
| `gs-facts-engine.v1.js`, `facts_v2/`, `facts_v3/`, `facts_v4/` | Các phần mã nguồn của engine. Sửa ở đây rồi chạy `python3 build_facts.py`. |
| `gs-facts-extract.js` | Bộ đọc lời giải theo luật (v3.2): rút khẳng định về hình từ lời giải LaTeX/tiếng Việt. Câu không đọc được hoặc đọc một phần được liệt kê. |
| `facts_cli.js` | Dòng lệnh: kiểm khẳng định trên một hình viết bằng JSON. |
| `test_facts*.js`, `zoo/`, `gemini_case/` | Kiểm thử: các bộ test, kho 57 định lý × hình ngẫu nhiên (có đột biến và trọng tài độc lập), fuzz, bài Gemini. |
| `run_tests.sh` | Chạy tất cả. Kết quả cuối phải là **TẤT CẢ ĐẠT**. |

## Dùng nhanh (cần Node 22)

```
cd engine
bash run_tests.sh                    # chạy toàn bộ kiểm thử
node gemini_case/soi_fact.js -v      # soi lời giải Gemini (xem ../demo_gemini)
echo '{"op":"check","pts":{"A":[0,0],"B":[4,0],"C":[0,3]},"claim":"right B A C"}' | node facts_cli.js   # dòng lệnh: JSON vào, JSON ra
python3 build_facts.py               # ghép lại gs-facts-engine.js sau khi sửa các phần
```

Dùng trong mã (Node hoặc trình duyệt):

```js
const F = require('./gs-facts-engine.js');
const P = { A: [0, 0], B: [3, 0], C: [0, 4], M: [1.5, 2] };       // điểm và toạ độ
F.checkWith(P, 'right B A C');                                      // → { verdict: 'ĐÚNG', ... }
F.checkWith(P, 'mid M B C');                                        // → ĐÚNG
console.log(F.syntaxText());                                        // bảng cú pháp khẳng định
```

Trong web, engine nằm sẵn trong `web/geometry-studio-v9.6` (nút **Soi fact**). Dựng lại web: `python3 ../build_web.py --web <web v9.4> --out <thư mục ra> --facts engine`.
