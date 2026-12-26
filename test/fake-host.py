#!/usr/bin/env python3
"""Chương trình nhận giả theo PROTOCOL.md – đóng vai tNetKit (net.tinsoftware.tnk) để thử extension.
Fake native messaging host per PROTOCOL.md – pretends to be tNetKit (net.tinsoftware.tnk) for extension tests.

Khung tin: 4 byte độ dài (uint32 LE) + JSON UTF-8. / Frame: 4-byte LE length + UTF-8 JSON.
Thử tay / manual:  python3 test/fake-host.py --selftest
"""
import json
import struct
import sys
import time

VI = {
    "pages": [("scan", "Quét mạng"), ("devices", "Kho thiết bị"), ("tools", "Công cụ"), ("license", "Bản quyền")],
    "status": [("wifi", "Mạng ổn · 17 thiết bị", "ok"), ("triangle-alert", "1 cảnh báo Uptime: NAS-01", "warn")],
}
EN = {
    "pages": [("scan", "Network scan"), ("devices", "Device inventory"), ("tools", "Tools"), ("license", "License")],
    "status": [("wifi", "Network OK · 17 devices", "ok"), ("triangle-alert", "1 Uptime alert: NAS-01", "warn")],
}


def L(lang, vi, en):
    return vi if lang == "vi" else en


def hello(lang):
    d = VI if lang == "vi" else EN
    return {
        "app": "tNetKit", "key": "tnk", "version": "0.1.16", "protocol": 1,
        "caps": ["page", "cli"], "pro": False, "update": "0.1.17",
        "page": "https://tinsoftware.net/app/tnetkit",
        "pages": [{"id": i, "label": l} for i, l in d["pages"]],
        "actions": [
            {"id": "tnk.ping", "label": "Ping", "icon": "activity", "contexts": ["selection"], "match": "ipOrHost", "kind": "read"},
            {"id": "tnk.ports", "label": L(lang, "Quét cổng nhanh", "Quick port scan"), "icon": "scan-line", "contexts": ["selection"], "match": "ipOrHost", "kind": "action"},
            {"id": "tnk.vendor", "label": L(lang, "Tra nhà sản xuất (MAC)", "MAC vendor lookup"), "icon": "fingerprint", "contexts": ["selection"], "match": "mac", "kind": "read"},
            {"id": "tnk.whois", "label": "WHOIS", "icon": "globe", "contexts": ["selection", "link", "page"], "match": "ipOrHost", "kind": "read"},
            {"id": "tnk.dns", "label": L(lang, "Tra DNS", "DNS lookup"), "icon": "network", "contexts": ["selection", "page"], "match": "host", "kind": "read"},
            {"id": "tnk.local", "label": L(lang, "Mạng của máy này", "This computer's network"), "icon": "network", "contexts": ["popup"], "match": "any", "kind": "read"},
            {"id": "tnk.scan", "label": L(lang, "Quét mạng của máy này", "Scan this computer's network"), "icon": "radar", "contexts": ["popup"], "match": "any", "kind": "action"},
        ],
    }


def send(obj):
    data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(data)) + data)
    sys.stdout.buffer.flush()


def read():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    (n,) = struct.unpack("<I", raw)
    return json.loads(sys.stdin.buffer.read(n).decode("utf-8"))


def handle(msg):
    mid = msg.get("id")
    method = msg.get("method", "")
    params = msg.get("params") or {}
    lang = msg.get("lang", "en")
    value = str(params.get("value", ""))
    if method == "tkit.hello":
        return send({"id": mid, "result": hello(lang)})
    if method == "tkit.status":
        d = VI if lang == "vi" else EN
        return send({"id": mid, "result": {"lines": [{"icon": i, "text": t, "level": l} for i, t, l in d["status"]], "badge": ""}})
    if method == "tkit.open":
        page = params.get("page")
        if page not in [p for p, _ in VI["pages"]]:
            return send({"id": mid, "error": {"code": "bad_params", "message": L(lang, "Trang không có", "Unknown page")}})
        return send({"id": mid, "result": {"ok": True}})
    if method == "tnk.ping":
        total = int(params.get("count", 4))
        times = [2, 3, 2, 1]
        for i in range(total):
            time.sleep(0.25)
            send({"id": mid, "progress": {"done": i + 1, "total": total,
                                           "text": L(lang, f"Trả lời từ {value}: {times[i % 4]} ms", f"Reply from {value}: {times[i % 4]} ms")}})
        return send({"id": mid, "result": {
            "title": f"Ping {value}",
            "summary": L(lang, f"{total}/{total} trả lời · trung bình 2 ms", f"{total}/{total} replies · average 2 ms"),
            "level": "ok",
            "rows": [[L(lang, "Địa chỉ", "Address"), value], [L(lang, "Nhà sản xuất", "Vendor"), "Routerboard.com"],
                     [L(lang, "Tên trong Kho thiết bị", "Inventory name"), "Router tầng 1"], ["TTL", "64"]],
            "text": "\n".join(f"seq={i + 1} time={times[i % 4]} ms ttl=64" for i in range(total)),
            "buttons": [{"label": L(lang, "Mở trong tNetKit", "Open in tNetKit"), "method": "tkit.open", "params": {"page": "tools"}},
                        {"label": L(lang, "Quét cổng", "Scan ports"), "method": "tnk.ports", "params": {"value": value}}],
        }})
    if method == "tnk.ports":
        return send({"id": mid, "error": {"code": "pro", "message": L(lang, "Quét cổng cần tNetKit Pro (dùng thử 30 ngày).", "Port scan needs tNetKit Pro (30-day trial).")}})
    if method == "tnk.vendor":
        return send({"id": mid, "result": {"title": value, "summary": "Routerboard.com (MikroTik)", "level": "info",
                                           "rows": [["OUI", value[:8]], [L(lang, "Loại", "Type"), L(lang, "MAC toàn cục", "Global MAC")]]}})
    if method in ("tnk.whois", "tnk.dns"):
        return send({"id": mid, "result": {"title": f"{method[4:].upper()} {value}", "summary": L(lang, "Dữ liệu mẫu", "Sample data"),
                                           "level": "info", "text": f"; {value}\nA     104.21.0.1\nAAAA  2606:4700::1\nMX    10 mail.{value}"}})
    if method == "tnk.local":
        return send({"id": mid, "result": local(lang)})
    if method == "tnk.scan":
        return scan(mid, value or "192.168.1.0/24", lang)
    return send({"id": mid, "error": {"code": "unknown_method", "message": method}})


DEVICES = [
    ("192.168.1.1", "router", "4C:5E:0C:11:22:33", "Routerboard.com", "router", [53, 80, 443]),
    ("192.168.1.10", "PC-KETOAN", "00:1A:2B:3C:4D:5E", "Dell Inc.", "pc", [135, 445]),
    ("192.168.1.20", "NAS-01", "00:11:32:AA:BB:CC", "Synology", "nas", [80, 443, 5000]),
    ("192.168.1.64", "", "BC:AD:28:11:22:31", "Hikvision", "camera", [80, 554]),
]
KINDS = {"router": ("Router / cổng mạng", "Router / gateway"), "pc": ("Máy tính", "Computer"),
         "nas": ("NAS", "NAS"), "camera": ("Camera / đầu ghi", "Camera / NVR")}


def local(lang):
    return {
        "title": L(lang, "Mạng của máy này", "This computer's network"), "summary": "192.168.1.0/24", "level": "info",
        "rows": [["eth0", "192.168.1.50/24 · gateway 192.168.1.1"]],
        "nets": ["192.168.1.0/24"],
        "ifaces": [{"name": "eth0", "desc": "", "ip": "192.168.1.50", "prefix": 24, "mask": "255.255.255.0",
                    "gateway": "192.168.1.1", "mac": "00:15:5D:01:02:03", "net": "192.168.1.0/24"}],
    }


def private(ip):
    a, b = [int(x) for x in ip.split(".")[:2]]
    return a == 10 or a == 127 or (a == 172 and 16 <= b <= 31) or (a == 192 and b == 168) or (a == 169 and b == 254) or (a == 100 and 64 <= b <= 127)


def scan(mid, rng, lang):
    base = rng.split("/")[0].split("-")[0]
    if not private(base):
        return send({"id": mid, "error": {"code": "scope", "message": L(lang, f"{base} không thuộc mạng nội bộ – bản web chỉ quét dải riêng.", f"{base} is not a private address – the web bridge only scans private ranges.")}})
    total = 254
    for done in (64, 128, 192, 254):
        time.sleep(0.15)
        send({"id": mid, "progress": {"done": done, "total": total, "text": L(lang, f"Đang quét {rng}…", f"Scanning {rng}…")}})
    k = 0 if lang == "vi" else 1
    devs = [{"ip": ip, "name": n, "mac": m, "vendor": v, "kind": KINDS[kd][k], "kindId": kd, "ports": ps,
             "self": False, "gateway": ip.endswith(".1")} for ip, n, m, v, kd, ps in DEVICES]
    return send({"id": mid, "result": {
        "title": L(lang, f"Quét mạng {rng}", f"Network scan {rng}"),
        "summary": L(lang, f"{len(devs)} thiết bị đang bật / {total} địa chỉ · 1 s", f"{len(devs)} devices up / {total} addresses · 1 s"),
        "level": "ok", "range": rng, "total": total,
        "table": {"cols": L(lang, ["IP", "Tên", "MAC", "Nhà sản xuất", "Loại", "Cổng mở"], ["IP", "Name", "MAC", "Vendor", "Type", "Open ports"]),
                  "rows": [[d["ip"], d["name"], d["mac"], d["vendor"], d["kind"], ", ".join(map(str, d["ports"]))] for d in devs]},
        "devices": devs,
        "buttons": [{"label": L(lang, "Mở trong tNetKit", "Open in tNetKit"), "method": "tkit.open", "params": {"page": "scan"}}],
    }})


def main():
    if "--selftest" in sys.argv:
        print(json.dumps(hello("vi"), ensure_ascii=False, indent=1))
        return
    while True:
        msg = read()
        if msg is None:
            break
        try:
            handle(msg)
        except Exception as e:  # noqa: BLE001
            send({"id": msg.get("id"), "error": {"code": "internal", "message": str(e)}})


if __name__ == "__main__":
    main()
