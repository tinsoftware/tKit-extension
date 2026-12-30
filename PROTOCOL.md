# Giao thức extension **tKit tinsoftware** ↔ app tKit (phiên bản 1 – bổ sung đợt 2)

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
- `contexts`: nơi hiện – menu chuột phải: `selection` (chữ đang chọn) · `link` · `video` · `page` (trang hiện tại);
  `popup`: **nút trong khung app của popup**, chạy không cần giá trị (`params` rỗng `{}`), vd. `tva.queue`, `tfa.downloads`, `tnk.scan`.
- `match` (kiểm tra giá trị trước khi gọi): `ip` · `mac` · `host` (tên miền) · `ipOrHost` · `url` ·
  `path` (đường dẫn tệp / thư mục – xem dưới) · `any`.
- `kind`: `read` (chỉ đọc) · `action` (làm thay đổi / chạy việc – chỉ khi người dùng bấm).
- Extension gửi giá trị trong `params.value` theo thứ tự: chữ đang chọn (đã cắt khoảng trắng) → `link`: URL của link (`linkUrl`) →
  `video`: URL video (`srcUrl`; video không có src tải được – `blob:` / `data:` / `mediastream:` (MSE, YouTube…) – thì gửi URL trang) →
  `page`: URL trang. Context `popup` không gửi `value`.
- `match: "path"` nhận và chuẩn hoá: `C:\…` (cả `C:/…` → `C:\…`, `E:` → `E:\`) · UNC `\\máy\chia-sẻ\…` (cả `//máy/…`) ·
  URL `file:///C:/…` → `C:\…`, `file://máy/chia-sẻ/…` → `\\máy\chia-sẻ\…`, `file:///home/…` → `/home/…` (giải mã `%xx`);
  bỏ ngoặc kép bao quanh; từ chối đường dẫn tương đối, có `< > " | ? *`, đường dẫn Unix trần (`/home/…` – dễ nhầm với chữ thường).

### `tkit.open` – mở app chính ở một trang
`{ "page": "scan" }` → `{ "ok": true }`. Chỉ trang có trong `pages` (app chạy `<exe> --page <trang>` như skill tkit-link mục 5).

### `tkit.status` – vài dòng cho popup
`{ "lines": [ { "icon": "wifi", "text": "Mạng ổn · 17 thiết bị", "level": "ok" } ], "badge": "" }` – `level`: `ok` · `warn` · `err` · `info`;
`badge` ngắn (≤ 3 ký tự) để extension hiện trên biểu tượng (rỗng = không).

## 4. Kết quả của hành động (`tnk.*`, `tva.*` … – dạng chung để extension hiển thị)
```jsonc
{ "title": "Ping 192.168.1.1", "summary": "4/4 trả lời · trung bình 2 ms", "level": "ok",
  "rows": [ ["Địa chỉ", "192.168.1.1"], ["Nhà sản xuất", "Routerboard.com"] ],   // bảng 2 cột (tuỳ chọn)
  "table": { "cols": ["IP", "Tên", "MAC"], "rows": [ ["192.168.1.1", "router", "4C:5E:0C:11:22:33"] ] },  // bảng nhiều cột (tuỳ chọn)
  "text": "…",                                                                    // khối chữ đơn cách (tuỳ chọn)
  "buttons": [ { "label": "Mở trong tNetKit", "method": "tkit.open", "params": { "page": "tools" } } ] }
```
- `table` (từ đợt 2): bảng nhiều cột – `cols` tiêu đề, `rows` mỗi dòng một mảng cùng số phần tử (chuỗi / số / `null`); extension hiện
  dưới `rows`, cột đầu không xuống dòng, hẹp thì cuộn ngang; nút *Chép* chép dạng TSV. App có thể thêm trường riêng (vd. `devices`) cho trang web đọc.
- Không bao giờ chứa mật khẩu / khoá (Wi-Fi, SNMP, token).

## 5. Lệnh riêng – đợt 1: tNetKit (`tnk`)

| Lệnh | params | kind | Ghi chú |
|---|---|---|---|
| `tnk.ping` | `value` (IP / tên máy), `count` (mặc định 4) | read | ICMP; chặn thì báo |
| `tnk.ports` | `value` (IP / tên máy) | action | cổng nhanh (16); theo phạm vi được phép quét, ghi audit.log |
| `tnk.vendor` | `value` (MAC hoặc chữ có MAC) | read | nhà sản xuất (IEEE OUI), MAC ngẫu nhiên |
| `tnk.whois` | `value` (tên miền / IP / URL) | read | RDAP |
| `tnk.dns` | `value` (tên miền / URL) | read | A / AAAA / MX / TXT … |
| `tnk.device` | `value` (IP / MAC / URL trang quản trị) | read | thiết bị trong Kho thiết bị: tên, nhóm, ghi chú, nhà sản xuất, cổng switch, lần cuối thấy |

## 6. Lệnh riêng – đợt 2

| Lệnh | params | kind | contexts · match | Ghi chú |
|---|---|---|---|---|
| `tva.download` | `value` (URL), `rule?` (id quy tắc tải), `media?`, `ua?` | action | `link` · `video` · `page` · `url` | giao link cho tVideoAuto: đang chạy thì thêm vào hàng đợi, chưa chạy thì mở app. Trên trang TikTok extension đọc (chỉ tab vừa bấm, `activeTab` + `scripting`, `src/grab.ts`) link file video **trình phát của trang đang dùng** → `media` (https) + `ua` (UA trình duyệt); `value` = link bài `/@tên/video/<số>` của video đang phát. App dùng `media` chỉ khi công cụ tải không lấy được video (TikTok Shop – chỉ có nhạc nền), chỉ máy chủ video của TikTok, kèm cookie trình duyệt đã chọn trong app |
| `tva.queue` | – | read | `popup` | đang tải gì: `table` (tên · tiến độ · tốc độ · trạng thái) hoặc `rows` |
| `tfa.open` | `value` (đường dẫn), `page?` (mặc định `tree`) | action | `selection` · `link` · `page` · `path` | mở tFolderAudit quét thư mục đó; không đọc tệp từ trình duyệt |
| `tfa.downloads` | – | action | `popup` | quét thư mục Tải về của người dùng (`--page tree`) |
| `tnk.local` | – | read | `popup` (và cầu nối web) | mạng của máy này – xem dưới |
| `tnk.scan` | `value?` (CIDR / dải; mặc định mạng của máy này) | action | `popup` (và cầu nối web) | quét LAN – xem dưới |

**`tnk.local`** → dạng mục 4 + trường cho trang web:
```jsonc
{ "title": "Mạng của máy này", "summary": "192.168.1.0/24", "level": "info", "rows": [ ["Ethernet", "192.168.1.50/24 · gateway 192.168.1.1"] ],
  "nets": ["192.168.1.0/24"],                     // LocalSubnets – các dải nội bộ quét được (bỏ card ảo / VPN)
  "ifaces": [ { "name": "Ethernet", "desc": "Intel(R) I219-V", "ip": "192.168.1.50", "prefix": 24, "mask": "255.255.255.0",
                "gateway": "192.168.1.1", "mac": "00:15:5D:01:02:03", "net": "192.168.1.0/24" } ] }
```
**`tnk.scan`** – **chỉ dải nội bộ** (RFC 1918, CGNAT, link-local, loopback – kể cả khi Cài đặt cho phép quét công cộng), tối đa /22
(1024 địa chỉ), theo `CheckScope`, ghi `audit.log` (`extension-web-scan`); có `progress`; **không** ghi lịch sử quét / Kho thiết bị / cảnh báo.
Lỗi: `scope` (ngoài dải nội bộ) · `bad_params` (dải sai / quá /22) · `busy`.
```jsonc
{ "title": "Quét mạng 192.168.1.0/24", "summary": "4 thiết bị đang bật / 254 địa chỉ · 6 s", "level": "ok",
  "range": "192.168.1.0/24", "total": 254,
  "table": { "cols": ["IP", "Tên", "MAC", "Nhà sản xuất", "Loại", "Cổng mở"], "rows": [ ["192.168.1.1", "router", "4C:5E:…", "Routerboard.com", "Router / cổng mạng", "53, 80, 443"] ] },
  "devices": [ { "ip": "192.168.1.1", "name": "router", "mac": "4C:5E:0C:11:22:33", "vendor": "Routerboard.com",
                 "kind": "Router / cổng mạng", "kindId": "router", "ports": [53, 80, 443], "self": false, "gateway": true } ],
  "buttons": [ { "label": "Mở trong tNetKit", "method": "tkit.open", "params": { "page": "scan" } } ] }
```
`kindId`: `unknown` · `router` · `pc` · `server` · `printer` · `camera` · `nas` · `phone` · `iot` · `network` · `vm`.

## 6a. Lệnh riêng tNetKit bổ sung (công cụ mới 12/2026)

| Lệnh | `params` | kind | contexts · match | Làm gì |
|---|---|---|---|---|
| `tnk.swhealth` | `value` (IP / tên switch) | read | `selection` · `page` · `ipOrHost` | sức khoẻ cổng & PoE từ lần đọc SNMP gần nhất |
| `tnk.email` | `value` (tên miền hoặc địa chỉ email – extension lấy phần sau `@`) | read | `selection` · `page` · `host` | MX / SPF / DKIM / DMARC / MTA-STS / TLS-RPT / BIMI |
| `tnk.speed` | – | action | `popup` | đo tốc độ Internet (tiến độ), dòng tốc độ trong `tkit.status` |
| `tnk.cve` | `value` (thiết bị / CPE) | read | `selection` | lỗ hổng đã công bố (NVD) + CISA KEV |

## 6b. Lệnh riêng – đợt 3

Mọi lệnh chỉ **mở app giao diện** (`KitNativeLaunch`) hoặc **đọc** – không xoá / sửa tệp, không tự kết nối, không trả mật khẩu / mã truy cập.

| Lệnh | `params` | kind | contexts · match | Làm gì |
|---|---|---|---|---|
| `tck.clean` | – | action | `popup` | mở tCleanKit `--page clean` |
| `tck.browsers` | – | action | `popup` | mở `--page browser` (Dọn lọc nhóm rác trình duyệt) |
| `tck.scan` | – | read | `popup` | quét chỉ đọc quy tắc đang chọn (bỏ Docker / lệnh hệ thống), tối đa 10 s (`partial: true` nếu dừng sớm) → `table` + `bytes` |
| `tmk.open` | `value` (đường dẫn / `file:///`), `mode?` (`tvid`·`tkar`·`taud`·`tpix`) | action | `selection` · `link` · `page` · `path` | mở tệp media trong tMediaKit; không có tệp → `not_found`, loại lạ → `bad_params` |
| `tmk.home` | – | action | `popup` | mở Trang chính tMediaKit |
| `tdk.connect` | `value` (IPv4[:cổng] / ID 9 số / tên máy) | action | `selection` · `any` | mở `tDesKit --mode tremote --connect <x>` – **chỉ điền sẵn**, người dùng tự bấm Kết nối, máy kia vẫn hỏi |
| `tdk.tremote` · `tdk.trecord` · `tdk.tshare` | – | action | `popup` | mở chế độ tương ứng |
| `tdk.discover` | – | read | `popup` | máy tDesKit trong LAN (~1,5 s): `table` tên · IP · ID + nút `tdk.connect` |
| `tcc.open` | `value` (IP / tên máy / URL camera – chỉ lấy host, bỏ tài khoản) | action | `selection` · `page` · `ipOrHost` | mở `tCamKit --camera <host>`: chọn thiết bị đã có, chưa có thì hộp Thêm camera điền sẵn (không lưu tài khoản) |
| `tcc.live` · `tcc.find` · `tcc.rec` · `tcc.health` | – | action | `popup` | mở `--page live` / `scan` / `rec` / `health` |
| `tcc.status` | – | read | – | như `tkit.status`: số thiết bị / kênh đã thêm |

`pages` (`tkit.open`): tCleanKit `clean, details, storage, ai, apps, software, history, settings` (rác trình duyệt: lệnh `tck.browsers`); tMediaKit `tvid, tkar, taud, tpix`;
tDesKit `tremote, trecord, tshare, ttvkit`; tCamKit `live, scan, rec, tool, health, overview, events`.

## 7. Cầu nối bản web

Trang web của tinsoftware gọi app trên máy **qua extension** (không mở cổng mạng trên máy):

- `externally_connectable.matches`: `https://tnetkit.tinsoftware.net/*`; bản build dev thêm `http://localhost/*` và `http://127.0.0.1/*`
  (mọi cổng) để thử; bản `--store` chỉ có tên miền thật. Firefox chưa hỗ trợ `externally_connectable` → bản Firefox dùng **content script `fxbridge.js`** chỉ chạy trên đúng các trang đó
  (cùng danh sách): trang gửi `window.postMessage({type:"tkit-req", id, msg, stream?}, origin)` (`msg` như `sendMessage` ở trên; `stream: true` = có
  tiến độ) và nhận `{type:"tkit-res", id, progress}` 0..n lần rồi `{type:"tkit-res", id, reply}`. Cùng luật xin phép, cùng `WEB_METHODS`.
  Trang nên thử `sendMessage(EXT_ID)` trước, không có thì thử đường `postMessage` (VD `web/public/lan.js` của tNetKit).
- Trang gửi: `chrome.runtime.sendMessage(EXT_ID, msg)` → nhận `{ "ok": true, "result": … }` hoặc `{ "ok": false, "error": { "code", "message" } }`.
  Lệnh lâu (`tnk.scan`) có thể dùng cổng: `port = chrome.runtime.connect(EXT_ID); port.postMessage(msg)` → `{ "progress": {done,total,text} }` 0..n lần
  rồi đúng một tin `{ ok, result | error }`, extension đóng cổng.
- `EXT_ID`: bản dev `nijjajgpikhdjfnophlofihfamkgcmfd`; ID Chrome Web Store / Edge Add-ons thêm khi có (trang web thử lần lượt).

```jsonc
{ "type": "tkit-ping" }                    // extension có mặt không – không cần xin phép
→ { "ok": true, "result": { "ext": "tkit", "version": "0.1.0", "protocol": 1, "apps": { "tnk": true },
                            "tnk": { "version": "0.1.16", "update": "" },   // null nếu chưa cài / chưa kết nối app
                            "granted": true } }                             // true / false đã chọn · null chưa hỏi
{ "type": "tkit", "app": "tnk", "method": "tnk.scan", "params": { "value": "192.168.1.0/24" }, "lang": "vi" }   // lang tuỳ chọn
```
- **Lệnh dành cho web** (chỉ các lệnh này, chỉ app `tnk`): `tkit.hello` (extension chỉ trả `app` · `key` · `version` · `protocol` · `pro` ·
  `update` · `page` – không `exe`, `pages`, `actions`) · `tnk.local` · `tnk.scan` · `tnk.ping`. Lệnh khác (`tkit.open`, `tnk.ports`,
  `tnk.whois`…, mọi app khác) → lỗi `forbidden` (không hỏi phép, không gọi app). `params` phải là object, tối đa 2 KB.
- **Xin phép**: lần đầu mỗi origin extension mở cửa sổ *“Cho phép <origin> dùng tNetKit trên máy này (quét mạng nội bộ, ping)?”* –
  **CHO PHÉP** / **TỪ CHỐI**; lựa chọn nhớ trong `storage.local` (`webPerms`), lần sau không hỏi. Đóng cửa sổ không bấm = từ chối lần đó (không nhớ).
  Trang tuỳ chọn liệt kê các trang đã cho phép / từ chối, **Thu hồi** / **Xoá** để hỏi lại.
- Mã lỗi thêm: `forbidden` (origin / lệnh không được phép) · `denied` (người dùng từ chối) · `busy` (trang đang có một lần quét) ·
  `native` (chưa cài / chưa kết nối app) · `timeout` (app không trả lời: lệnh ngắn quá thời hạn, lệnh có tiến độ im lặng quá 120 giây –
  extension đóng cổng) · `gone` (đường `postMessage` của Firefox: phần nền của extension đóng cầu nối giữa chừng – tải lại / bị dừng)
  + mã lỗi của app (mục 2).
- Extension không gửi gì lên máy chủ; trang web nhận kết quả và tự chịu trách nhiệm (bản web tNetKit chỉ hiển thị trong trình duyệt).

## 8. Kiểm tra
- App: `printf` khung tin vào stdin của `<app>-cli chrome-extension://nijjajgpikhdjfnophlofihfamkgcmfd/` → đọc khung tin trả về (test trong CI từng app).
- Extension: Playwright Chromium nạp extension (`--load-extension`) + chương trình nhận giả `test/fake-host.py` (cùng giao thức) hoặc bản thật;
  cầu nối web: trang thử phục vụ ở `http://localhost:<cổng>` gọi `sendMessage` → cửa sổ xin phép → CHO PHÉP → kết quả; lần 2 không hỏi; lệnh cấm bị từ chối.
