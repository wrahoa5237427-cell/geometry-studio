/* landing.js — trang chủ của Worker: cho thầy biết máy chủ chạy rồi và các bước nối tiếp theo. Không tải gì từ ngoài. */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function landingHtml(origin) {
  const o = esc(origin);
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cầu nối Claude ↔ Geometry Studio</title>
<style>
:root{color-scheme:light dark;--bg:#f6f7fb;--card:#fff;--ink:#16275e;--mu:#5f6b86;--line:#d9dfec;--ok:#15803d;--ac:#2f5bd8}
@media (prefers-color-scheme:dark){:root{--bg:#0f1424;--card:#171e33;--ink:#e8ecf8;--mu:#9aa6c4;--line:#2a3452;--ok:#4ade80;--ac:#8fb0ff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:32px 18px 64px}h1{font-size:1.5rem;margin:.2em 0 .1em}
.ok{display:inline-flex;gap:8px;align-items:center;color:var(--ok);font-weight:700}.ok i{width:10px;height:10px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 4px color-mix(in srgb,var(--ok) 22%,transparent)}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 20px;margin:18px 0}
ol{padding-left:1.2em}li{margin:.5em 0}code{background:color-mix(in srgb,var(--ink) 9%,transparent);padding:2px 6px;border-radius:6px;font-size:.92em;word-break:break-all}
.mu{color:var(--mu)}a{color:var(--ac)}
</style></head><body><main>
<div class="ok"><i></i> Máy chủ đang chạy</div>
<h1>Cầu nối Claude ↔ Geometry Studio</h1>
<p class="mu">Để Claude vẽ hình, đặt nhãn, chấm lỗi và xuất TikZ ngay trên trang Geometry Studio của thầy.</p>
<div class="card"><b>3 bước nối</b>
<ol>
<li>Mở website Geometry Studio của thầy → bấm nút <b>Kết nối Claude</b> (biểu tượng mắt xích) trên thanh đầu trang → dán địa chỉ máy chủ này: <code>${o}</code> → bật kết nối (chấm xanh).</li>
<li>Cũng trong hộp thoại đó, bấm <b>Sao chép địa chỉ cho Claude</b> (dạng <code>${o}/mcp/&lt;mã&gt;</code>).</li>
<li>Vào claude.ai → <b>Cài đặt → Trình kết nối → Thêm trình kết nối tùy chỉnh</b>, đặt tên <i>Geometry</i>, dán địa chỉ vừa sao chép, bấm <b>Thêm</b>.</li>
</ol>
Xong: để tab Geometry Studio mở, rồi nhờ Claude, ví dụ: <i>“Làm phiếu bài tập 5 bài hình học 9 về đường tròn, mỗi bài có hình.”</i></div>
<div class="card mu">Địa chỉ <code>/mcp/&lt;mã&gt;</code> là <b>bí mật</b> (ai có nó thì điều khiển được trang đang mở): đừng gửi cho người khác. Nghi lộ thì bấm <b>Tạo mã mới</b> trong hộp thoại Claude của web.</div>
</main></body></html>`;
}
