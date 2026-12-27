# tKit-extension – quy ước cho Claude

Extension trình duyệt **tKit tinsoftware** (Manifest V3) – cầu nối Native Messaging tới các app tKit trên máy.

- **Theo TS-SKILL** (hệ sinh thái tinsoftware): tên app chữ **t** vàng `#FDE047` nền tối / đỏ `#F87171` nền sáng + phần còn lại xanh `#3d9bff`
  (`brandHtml()` trong `src/ui.ts`); "tinsoftware" viết thường, một dòng; phông Chakra Petch (tiêu đề, nút, số) + Exo 2 (nội dung) đóng gói trong
  `src/fonts/` – không tải phông / tài nguyên từ mạng; biểu tượng Lucide qua `src/icons.ts` (chỉ nhúng icon dùng tới, thêm icon = thêm import);
  nút chính VIẾT HOA; sáng / tối theo `prefers-color-scheme`.
- **PROTOCOL.md là hợp đồng** giữa extension và app. Đổi giao thức → sửa PROTOCOL.md **và** `src/tkit_browser.pas` bên tinsoftware/tFolderAudit
  (bản gốc, chép y nguyên sang mọi app) cùng lúc; cập nhật `test/fake-host.py` cho khớp.
- **Quyền**: chỉ `nativeMessaging`, `contextMenus`, `storage`, `activeTab`, `scripting` (đã bàn 12/2026 – chỉ dùng trong `tva.download` trên trang
  TikTok, tab vừa bấm: `src/grab.ts` đọc link file video trình phát đang dùng, không đọc cookie) + `externally_connectable` cho cầu nối bản web (đã bàn – chỉ
  `https://tnetkit.tinsoftware.net/*`, bản dev thêm localhost / 127.0.0.1 trong `scripts/build.mjs`); bản Firefox thay bằng content script
  `fxbridge.js` trên **đúng** các trang đó (Firefox chưa có `externally_connectable` – đã báo người dùng). Không thêm quyền / origin mới (kể cả `tabs`,
  `notifications`, host permissions) khi chưa bàn với người dùng.
- **Cầu nối bản web** (`src/webbridge.ts` + phần cuối `src/background.ts`, `permission.html`): chỉ lệnh trong `WEB_METHODS`
  (`tkit.hello`, `tnk.local`, `tnk.scan`, `tnk.ping`) – thêm lệnh cho web phải bàn trước và ghi PROTOCOL mục 7; lần đầu mỗi origin luôn hỏi phép.
- **Không thu thập dữ liệu**: không gửi gì về tinsoftware hay bên thứ ba, không đọc lịch sử, không chạy khi người dùng không bấm; hành động
  `kind: action` chỉ gọi từ thao tác người dùng (menu / nút).
- Chữ giao diện: `src/_locales/{vi,en}/messages.json` (cả hai ngôn ngữ, đủ dấu); chú thích mã tiếng Việt + tiếng Anh.
- Thêm app tKit: một dòng trong `src/apps.ts` + logo `src/icons/apps/<tên>.svg` (chép từ `assets/brand/apps/` của app).
- Kiểm tra trước khi giao: `npm run build && npm test` (tsc, test match, e2e Playwright với host giả); xem ảnh chụp sáng + tối.
- Commit: không ghi tên model vào commit / PR; kết thúc bằng các dòng ghi công theo nhắc của hệ thống. Không force-push.
