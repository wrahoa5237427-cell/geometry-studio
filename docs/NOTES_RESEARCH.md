# Ghi chú nghiên cứu (tra 01–02/12/2026) — nền tảng cho connector Claude ↔ Geometry Studio

## Claude (claude.ai / app)
- Gói Free: được thêm 1 trình kết nối tùy chỉnh (đủ dùng: chỉ cần 1 máy chủ MCP của mình).
- Kết nối từ máy chủ Anthropic tới URL HTTPS công khai (dải IP 160.79.104.0/21; không cổng lạ). Hỗ trợ Streamable HTTP và SSE cũ.
- Kết quả công cụ: tối đa ~150.000 ký tự; công cụ chạy tối đa ~240 s; hỗ trợ ảnh (content type image) trong kết quả công cụ; hỗ trợ prompts/resources.
- Không xác thực (authless) được hỗ trợ: máy chủ không trả 401 thì Claude vào thẳng. Ai có URL là có quyền => URL phải giữ bí mật (mã ngẫu nhiên trong đường dẫn).

## Đặc tả MCP
- Bản mới nhất 2026-07-28 là "modern": KHÔNG có initialize/phiên; mỗi POST mang _meta["io.modelcontextprotocol/protocolVersion"] (+ clientInfo, clientCapabilities) và tiêu đề MCP-Protocol-Version, Mcp-Method, Mcp-Name (tools/call: params.name).
  - Server phải kiểm tra tiêu đề khớp thân: sai => HTTP 400 + lỗi -32020 (HeaderMismatch).
  - Phiên bản không hỗ trợ => HTTP 400 + {error:{code:-32022,message:"Unsupported protocol version",data:{supported:[...],requested:"..."}}}.
  - Method lạ => HTTP 404 + lỗi -32601.
  - server/discover BẮT BUỘC: result {resultType:"complete", supportedVersions:[...], capabilities:{tools:{}}, _meta:{"io.modelcontextprotocol/serverInfo":{name,version}}, instructions, ttlMs, cacheScope:"public"}.
  - tools/list result {resultType:"complete", tools:[...], ttlMs, cacheScope}; tools/call result {resultType:"complete", content:[{type:"text"|"image"...}], structuredContent?, isError}.
  - GET/DELETE => 405; bỏ qua Mcp-Session-Id; thông báo => 202 không thân.
- "Legacy" (2025-03-26, 2025-06-18, 2025-11-25): POST initialize => {protocolVersion, capabilities, serverInfo, instructions}; notifications/initialized => 202; ping => {}.
- Máy chủ "dual-era" chọn theo cách client mở: có _meta hiện đại => phục vụ không trạng thái; initialize => legacy.
- Tên công cụ: A-Z a-z 0-9 _ - . (≤128 ký tự). Lỗi nghiệp vụ trả isError:true (không phải lỗi giao thức).
- Origin: nếu có Origin mà không hợp lệ => 403 (claude.ai gọi từ máy chủ nên không có Origin).

## Cloudflare (gói Free)
- Workers Free: 100.000 yêu cầu/ngày, CPU 10 ms/lần gọi (chuyển tiếp JSON thì dư), script ≤ 3 MB; không cho eval/new Function.
- Durable Objects có trên Free nhưng PHẢI là lớp dùng SQLite: wrangler.toml [[migrations]] tag="v1" new_sqlite_classes=["GsRelay"]. 100k yêu cầu/ngày; tin WebSocket đến tính 20:1; tin đi không tính; ping giao thức không tính.
- WebSocket Hibernation API: ctx.acceptWebSocket(server, tags); webSocketMessage(ws,msg)/webSocketClose/webSocketError; ctx.getWebSockets(tag); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping","pong")); ws.serializeAttachment/deserializeAttachment. Yêu cầu đang chờ/setTimeout giữ DO thức.
