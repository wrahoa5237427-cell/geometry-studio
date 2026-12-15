# Worker cầu nối Claude ↔ Geometry Studio (Cloudflare, miễn phí)

Hướng dẫn từng bước bằng tiếng Việt nằm ở **`../docs/HUONG_DAN_KET_NOI_CLAUDE.md`** (Phần B của `../docs/HUONG_DAN_V14.4.md`; bản .pdf/.html cùng thư mục). Tóm tắt 3 lệnh (đứng trong thư mục này):

```
npm install
npx wrangler login
npx wrangler deploy
```

Cấu trúc:

| Tệp | Việc |
|---|---|
| `wrangler.toml` | cấu hình deploy: tên Worker, Durable Object `GsRelay` (SQLite, có trong gói Free) |
| `src/worker.js` | cổng vào: `/` (trang kiểm tra), `/healthz`, `/ws/<mã>` (trang web nối vào), `/mcp/<mã>` (địa chỉ dán vào Claude) + lớp Durable Object |
| `src/mcp_core.js` | giao thức MCP (cả bản 2026-07-28 không phiên lẫn các bản 2024-11-05 … 2025-11-25) |
| `src/relay.js` | cầu nối: chọn tab, gửi lệnh, chờ kết quả, hết hạn, ngắt kết nối |
| `src/tools.js`, `src/help.js` | 18 công cụ `gs_*` (13 công cụ vẽ + 3 công cụ Soi fact + `gs_audit_solution` + `gs_ledger`), 4 mẫu lời nhắc, 9 tài nguyên + sổ tay cho Claude (gs_help: lệnh của cả bản chính, quy trình Soi fact, cách giải bài theo chuẩn của thầy, ví dụ) |
| `src/lint.js` | kiểm văn phong lời giải sạch (`\hfill $\blacksquare$`, enumerate, không Bước/section/chú thích/bổ đề/dấu kiểm…), đúng phương pháp được yêu cầu |
| `src/journal.js` | sổ tự ghi trong Durable Object: nháp kiểm chứng từng bài, trạng thái nhiều bài |
| `skill/giai-hinh-hoc/` | NGUỒN DUY NHẤT của kỹ năng giải hình học (SKILL.md, references, mẫu .tex); `node gen_skill_docs.mjs` sinh `src/skill_docs.js` (không sửa tay) |
| `pack_skill.py` | đóng gói `giai-hinh-hoc.skill` (tùy chọn; Worker đã chứa cùng nội dung) |
| `test/` | `npm test`: văn phong (75), sổ (70) và chính `worker.js` bằng môi trường Cloudflare giả lập (130); không cần mạng |

Không có thư viện bên ngoài trong mã Worker (chỉ `wrangler` để deploy).
