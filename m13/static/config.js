/* Cấu hình chạy (không đi qua bước build, sửa trực tiếp sau khi deploy).
   allowedOrigins: danh sách website được phép nhúng và điều khiển Geometry Studio
   qua postMessage. Để trống = chỉ trang đang nhúng (document.referrer) được phép. */
window.GS_CONFIG = {
  allowedOrigins: [],
  /* Kết nối Claude: địa chỉ Cloudflare Worker cầu nối của thầy/cô, ví dụ "https://geometry-claude.ten-ban.workers.dev".
     Để trống = nhập trong hộp "Kết nối Claude" của web (lưu trong trình duyệt). Điền ở đây thì mọi máy mở web đều có sẵn địa chỉ. */
  claudeServer: ""
};
