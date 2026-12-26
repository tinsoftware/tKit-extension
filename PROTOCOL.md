# Giao thức extension **tKit tinsoftware** ↔ app tKit (phiên bản 1)

Phương án tổng: `docs/tkit-extension.md` ở tinsoftware/tFolderAudit (bản gốc). Tài liệu này là **hợp đồng chi tiết** – đổi thì sửa ở đây
**và** `src/tkit_browser.pas` (bản gốc tFolderAudit, chép y nguyên sang mọi app).

## 1. Kết nối

- Native Messaging của Chrome / Edge / Chromium / Brave / Firefox. Tên chương trình nhận: `net.tinsoftware.<key>` – `key` theo `KIT_APPS`:
  `tfa` tFolderAudit · `tnk` tNetKit · `tva` tVideoAuto · `tck` tCleanKit · `tmk` tMediaKit · `tdk` tDesKit · `tcc` tCamKit.
- Trình duyệt chạy **bản dòng lệnh** của app (`tNetKit-cli.exe`…). App tự nhận ra mình được trình duyệt gọi: tham số 1 bắt đầu bằng
  `chrome-extension://` (Chromium) hoặc tham số 2 = `tkit@tinsoftware.net` (Firefox). Không cần cờ riêng.
- Khung tin: 4 byte độ dài (uint32 little-endian) + JSON UTF-8. App → extension tối đa 1 MB / tin.
- ID extension được phép (`allowed_origins`): bản dev `chrome-extension://nijjajgpikhdjfnophlofihfamkgcmfd/` (cố định bằng `key` trong
  `manifest.json`); ID Chrome Web Store / Edge Add-ons thêm khi có. Firefox: `allowed_extensions: ["tkit@tinsoftware.net"]`.
- Extension gọi một lần (`runtime.sendNativeMessage`) cho lệnh ngắn; lệnh có tiến độ dùng `runtime.connectNative` (giữ cổng tới khi có `result` / `error`).

## 2. Tin nhắn

```jsonc
// extension → app
{ "id": 7, "method": "tnk.ping", "params": { "host": "192.168.1.1" }, "lang": "vi" }   // lang: vi | en – ngôn ngữ chữ trả về
// app → extension
{ "id": 7, "progress": { "done": 2, "total": 4, "text": "…" } }      // 0..n lần (chỉ khi connectNative)
{ "id": 7, "result": { … } }                                          // hoặc
{ "id": 7, "error": { "code": "scope", "message": "…" } }
```
Mã lỗi: `unknown_method` · `bad_params` · `scope` (ngoài phạm vi được phép quét) · `pro` (cần Pro – extension hiện nút *Kích hoạt Pro* → `tkit.open` trang `license`) ·
`busy` · `not_found` · `internal`.

## 3. Lệnh chung (mọi app)

### `tkit.hello` → thông tin app
```jsonc
{ "app": "tNetKit", "key": "tnk", "version": "0.1.16", "protocol": 1, "caps": ["page", …],
  "pro": true,                       // đang có Pro / dùng thử
  "update": "",                      // bản mới (nếu app đã biết), rỗng = không / chưa kiểm tra
  "page": "https://tinsoftware.net/app/tnetkit",
  "pages":   [ { "id": "scan", "label": "Quét mạng" }, … ],                 // trang mở được bằng tkit.open
  "actions": [ { "id": "tnk.ping", "label": "Ping", "icon": "activity",
                 "contexts": ["selection"], "match": "ipOrHost", "kind": "read" }, … ] }
```
- `contexts`: nơi hiện trong menu chuột phải – `selection` (chữ đang chọn) · `link` · `video` · `page` (trang hiện tại).
- `match` (kiểm tra giá trị trước khi gọi): `ip` · `mac` · `host` (tên miền) · `ipOrHost` · `url` · `any`.
- `kind`: `read` (chỉ đọc) · `action` (làm thay đổi / chạy việc – chỉ khi người dùng bấm).
- Extension gửi giá trị đã chọn trong `params.value` (chữ đã cắt khoảng trắng; link / video: URL; page: URL trang).

### `tkit.open` – mở app chính ở một trang
`{ "page": "scan" }` → `{ "ok": true }`. Chỉ trang có trong `pages` (app chạy `<exe> --page <trang>` như skill tkit-link mục 5).

### `tkit.status` – vài dòng cho popup
`{ "lines": [ { "icon": "wifi", "text": "Mạng ổn · 17 thiết bị", "level": "ok" } ], "badge": "" }` – `level`: `ok` · `warn` · `err` · `info`;
`badge` ngắn (≤ 3 ký tự) để extension hiện trên biểu tượng (rỗng = không).

## 4. Kết quả của hành động (`tnk.*`, `tva.*` … – dạng chung để extension hiển thị)
```jsonc
{ "title": "Ping 192.168.1.1", "summary": "4/4 trả lời · trung bình 2 ms", "level": "ok",
  "rows": [ ["Địa chỉ", "192.168.1.1"], ["Nhà sản xuất", "Routerboard.com"] ],   // bảng 2 cột (tuỳ chọn)
  "text": "…",                                                                    // khối chữ đơn cách (tuỳ chọn)
  "buttons": [ { "label": "Mở trong tNetKit", "method": "tkit.open", "params": { "page": "tools" } } ] }
```
Không bao giờ chứa mật khẩu / khoá (Wi-Fi, SNMP, token).

## 5. Lệnh riêng – đợt 1: tNetKit (`tnk`)

| Lệnh | params | kind | Ghi chú |
|---|---|---|---|
| `tnk.ping` | `value` (IP / tên máy), `count` (mặc định 4) | read | ICMP; chặn thì báo |
| `tnk.ports` | `value` (IP / tên máy) | action | cổng nhanh (16); theo phạm vi được phép quét, ghi audit.log |
| `tnk.vendor` | `value` (MAC hoặc chữ có MAC) | read | nhà sản xuất (IEEE OUI), MAC ngẫu nhiên |
| `tnk.whois` | `value` (tên miền / IP / URL) | read | RDAP |
| `tnk.dns` | `value` (tên miền / URL) | read | A / AAAA / MX / TXT … |
| `tnk.device` | `value` (IP / MAC / URL trang quản trị) | read | thiết bị trong Kho thiết bị: tên, nhóm, ghi chú, nhà sản xuất, cổng switch, lần cuối thấy |

## 6. Kiểm tra
- App: `printf` khung tin vào stdin của `<app>-cli chrome-extension://nijjajgpikhdjfnophlofihfamkgcmfd/` → đọc khung tin trả về (test trong CI từng app).
- Extension: Playwright Chromium nạp extension (`--load-extension`) + chương trình nhận giả `test/fake-host.py` (cùng giao thức) hoặc bản thật.
