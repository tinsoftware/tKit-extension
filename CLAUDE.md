# tKit-extension – quy ước cho Claude

Extension trình duyệt **tKit tinsoftware** (Manifest V3) – cầu nối Native Messaging tới các app tKit trên máy.

- **Theo TS-SKILL** (hệ sinh thái tinsoftware): tên app chữ **t** vàng `#FDE047` nền tối / đỏ `#F87171` nền sáng + phần còn lại xanh `#3d9bff`
  (`brandHtml()` trong `src/ui.ts`); "tinsoftware" viết thường, một dòng; phông Chakra Petch (tiêu đề, nút, số) + Exo 2 (nội dung) đóng gói trong
  `src/fonts/` – không tải phông / tài nguyên từ mạng; biểu tượng Lucide qua `src/icons.ts` (chỉ nhúng icon dùng tới, thêm icon = thêm import);
  nút chính VIẾT HOA; sáng / tối theo `prefers-color-scheme`.
- **PROTOCOL.md là hợp đồng** giữa extension và app. Đổi giao thức → sửa PROTOCOL.md **và** `src/tkit_browser.pas` bên tinsoftware/tFolderAudit
  (bản gốc, chép y nguyên sang mọi app) cùng lúc; cập nhật `test/fake-host.py` cho khớp.
- **Quyền**: chỉ `nativeMessaging`, `contextMenus`, `storage`, `activeTab`. Không thêm quyền mới (kể cả `tabs`, `notifications`, host permissions,
  `externally_connectable`) khi chưa bàn với người dùng.
- **Không thu thập dữ liệu**: không gửi gì về tinsoftware hay bên thứ ba, không đọc lịch sử, không chạy khi người dùng không bấm; hành động
  `kind: action` chỉ gọi từ thao tác người dùng (menu / nút).
- Chữ giao diện: `src/_locales/{vi,en}/messages.json` (cả hai ngôn ngữ, đủ dấu); chú thích mã tiếng Việt + tiếng Anh.
- Thêm app tKit: một dòng trong `src/apps.ts` + logo `src/icons/apps/<tên>.svg` (chép từ `assets/brand/apps/` của app).
- Kiểm tra trước khi giao: `npm run build && npm test` (tsc, test match, e2e Playwright với host giả); xem ảnh chụp sáng + tối.
- Commit: không ghi tên model vào commit / PR; kết thúc bằng các dòng ghi công theo nhắc của hệ thống. Không force-push.
