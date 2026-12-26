#!/usr/bin/env python3
"""Dựng logo tKit (lục giác xanh đậm, chữ "t" vàng) + xuất PNG 16/32/48/128 cho extension.
Build the tKit logo (dark-blue hexagon, yellow "t") and export the extension PNG icons.

Chạy / run:  python3 scripts/icons.py   (cần / needs: cairosvg)
"""
import math
import pathlib

import cairosvg

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "icons"


def hexagon(cx: float, cy: float, r: float) -> str:
    pts = []
    for i in range(6):
        a = math.radians(-90 + 60 * i)  # đỉnh nhọn ở trên / pointy top
        pts.append(f"{cx + r * math.cos(a):.2f},{cy + r * math.sin(a):.2f}")
    return " ".join(pts)


SVG = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <!-- tKit tinsoftware – logo extension (sinh bởi scripts/icons.py) -->
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d4f91"/>
      <stop offset="1" stop-color="#0b2148"/>
    </linearGradient>
  </defs>
  <polygon points="{hexagon(64, 64, 58)}" fill="url(#bg)" stroke="#3d9bff" stroke-width="6" stroke-linejoin="round"/>
  <g fill="none" stroke="#FDE047" stroke-linecap="round" stroke-linejoin="round">
    <path d="M60 30 V78 Q60 94 76 94 H84" stroke-width="15"/>
    <path d="M42 50 H82" stroke-width="13"/>
  </g>
</svg>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "tkit.svg").write_text(SVG, encoding="utf-8")
    for size in (16, 32, 48, 128):
        cairosvg.svg2png(bytestring=SVG.encode(), write_to=str(OUT / f"tkit-{size}.png"),
                         output_width=size, output_height=size)
    print("ok:", ", ".join(f"tkit-{s}.png" for s in (16, 32, 48, 128)), "+ tkit.svg")


if __name__ == "__main__":
    main()
