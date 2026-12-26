# tKit tinsoftware – extension trình duyệt

Extension dùng chung cho mọi app tKit (tFolderAudit, tNetKit, tVideoAuto, tCleanKit, tMediaKit, tDesKit, tCamKit): làm **cầu nối**
giữa trình duyệt và app đã cài trên máy qua **Native Messaging**. Extension không tự làm việc gì – app trên máy làm, theo luật của app
(phạm vi quét, audit.log, Pro). Hợp đồng giao thức: [PROTOCOL.md](PROTOCOL.md).

- **Popup**: app đã cài (phiên bản, chấm cam khi có bản mới, vài dòng trạng thái), khung từng app (mở trang trong app, việc với trang hiện tại),
  app chưa cài (link trang giới thiệu), hướng dẫn kết nối.
- **Menu chuột phải** `tKit tinsoftware › <app> › <việc>` dựng từ `tkit.hello` của từng app; kết quả hiện trong cửa sổ nhỏ (tiến độ, bảng, nút).
  Hành động `contexts: ["popup"]` (vd. `tnk.scan`, `tva.queue`, `tfa.downloads`) hiện thành nút trong khung app của popup, chạy không cần giá trị.
- **Tuỳ chọn**: ngôn ngữ (Tự động / Tiếng Việt / English – cả giao diện lẫn chữ app trả về), bật / tắt từng app trong menu, kiểm tra kết nối,
  danh sách trang web đã cho phép / từ chối dùng app (Thu hồi).
- **Cầu nối bản web** (PROTOCOL mục 7): `https://tnetkit.tinsoftware.net` gọi `chrome.runtime.sendMessage(EXT_ID, …)` để nhờ tNetKit trên máy
  xem mạng của máy, quét LAN (chỉ dải nội bộ, ≤ /22), ping – chỉ 4 lệnh dành cho web; lần đầu mỗi trang extension hỏi **CHO PHÉP / TỪ CHỐI**.

## Quyền

`nativeMessaging` (nói chuyện với app trên máy) · `contextMenus` · `storage` (cache danh sách app, tuỳ chọn) · `activeTab` (địa chỉ trang hiện tại,
chỉ khi người dùng bấm). `externally_connectable` (không phải quyền, không hiện cảnh báo): chỉ `https://tnetkit.tinsoftware.net/*`
(bản dev thêm `http://localhost/*`, `http://127.0.0.1/*` để thử; `npm run build -- --store` bỏ). Không `host_permissions`, không `<all_urls>`,
không `tabs` / `history` / `webRequest`. Không thu thập, không gửi dữ liệu đi đâu.

## Build

```bash
npm install
npm run icons     # (khi đổi logo) dựng src/icons/tkit.svg + PNG 16/32/48/128 – cần python3 + cairosvg
npm run build     # → dist/chrome (Chrome, Edge, Brave, Cốc Cốc) + dist/firefox (gecko id tkit@tinsoftware.net)
```

Mã nguồn ở `src/` (TypeScript, không framework, gói bằng esbuild). Bản Chrome có trường `key` → ID bản dev cố định
`nijjajgpikhdjfnophlofihfamkgcmfd` (khớp `allowed_origins` mà app ghi); bản Firefox không có `key`, dùng trang nền thay service worker.

## Nạp thử

- Chrome / Edge / Brave / Cốc Cốc: `chrome://extensions` → bật *Developer mode* → **Load unpacked** → chọn `dist/chrome`.
- Firefox: `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → chọn `dist/firefox/manifest.json`.
- Trong app tKit: **Cài đặt › Ứng dụng liên kết › KẾT NỐI TRÌNH DUYỆT**, rồi bấm Làm mới trong popup.
- Chưa có app thật: `bash test/install-fake-host.sh` đăng ký chương trình nhận giả `test/fake-host.py` (đóng vai tNetKit) cho Chromium / Chrome
  trên Linux (`--uninstall` để gỡ).

## Kiểm thử

```bash
npm test          # tsc + test match / menu / webbridge (node:test) + build + e2e Playwright (Chromium nạp dist/chrome + host giả + trang web thử ở localhost)
SHOTS=/đường/dẫn npm run test:e2e   # lưu ảnh chụp popup / kết quả / tuỳ chọn (sáng + tối) vào thư mục đó (mặc định test/shots)
HEADED=1 xvfb-run -a npm run test:e2e   # chạy có cửa sổ
```

E2E chạy headless (Chromium mới hỗ trợ extension ở headless); trình duyệt tìm ở `/usr/bin/chromium` hoặc `google-chrome`, đặt `CHROME=` để chọn khác.

## Phát hành (người dùng tự nộp)

1. `npm run build -- --store` (bỏ trường `key` của bản dev), nén **nội dung** từng thư mục: `cd dist/chrome && zip -r ../tkit-chrome.zip .` (tương tự `dist/firefox`).
2. Chrome Web Store / Edge Add-ons: nộp `tkit-chrome.zip` (cửa hàng cấp ID riêng) – lần đầu ở chế độ *không công khai*
   để lấy ID, rồi thêm ID đó vào `allowed_origins` trong `tkit_browser.pas` của mọi app. Firefox Add-ons: nộp `tkit-firefox.zip`.
3. Giải trình quyền `nativeMessaging`: chỉ để nói chuyện với app tKit đã cài trên chính máy người dùng; chính sách quyền riêng tư ở tinsoftware.net/privacy.
