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
    return send({"id": mid, "error": {"code": "unknown_method", "message": method}})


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
