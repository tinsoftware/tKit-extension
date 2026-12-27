// tVideoAuto › Tải bằng tVideoAuto trên trang TikTok: đọc link file video mà TRÌNH PHÁT CỦA TRANG đang dùng (người dùng đã đăng nhập,
// đang xem) – TikTok để trống link video với công cụ tải (video gắn giỏ hàng TikTok Shop). Chỉ chạy khi người dùng bấm menu,
// trên đúng tab đó (quyền activeTab + scripting); không đọc cookie, không gửi đi đâu ngoài app tVideoAuto trên máy.
// tVideoAuto on TikTok pages: read the video file URL the page's own player is using – only on a user click, on that tab
// (activeTab + scripting); no cookies are read, nothing leaves the machine except to the local tVideoAuto app.
// Không import gì để test chạy thẳng bằng node:test. / No imports so node:test can run it directly.

export interface PageMedia {
  media: string;   // https://… file video (không blob:) – '' nếu không thấy / '' when none
  page: string;    // link bài /@tên/video/<số> của video đang phát (feed) – '' nếu không thấy
  ua: string;      // UA của chính trình duyệt này (máy chủ video so khớp với phiên đăng nhập) / this browser's UA
}

/** Trang TikTok (có thể có video). / A TikTok page. */
export function isTikTokUrl(u: string | undefined): boolean {
  if (!u) return false;
  try {
    const h = new URL(u).hostname.toLowerCase();
    return h === 'tiktok.com' || h.endsWith('.tiktok.com');
  } catch {
    return false;
  }
}

/** Link bài TikTok dạng /@tên/video/<số>. / A TikTok post link. */
export function isTikTokVideoUrl(u: string | undefined): boolean {
  return isTikTokUrl(u) && /\/video\/\d{6,}/.test(String(u));
}

/**
 * Chạy TRONG trang (chrome.scripting.executeScript – hàm phải tự chứa, không dùng biến ngoài).
 * Runs INSIDE the page (must be self-contained). Picks the playing, visible video; else the most visible one.
 */
export function pageMedia(): PageMedia {
  const vids = Array.from(document.querySelectorAll('video'));
  const area = (v: HTMLVideoElement) => {
    const r = v.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    return w * h;
  };
  const shown = vids.filter((v) => area(v) > 0).sort((a, b) => area(b) - area(a));
  const pick = shown.find((v) => !v.paused) ?? shown[0] ?? vids[0];
  const ok = (u: string | null | undefined) => (u && /^https:\/\//i.test(u) ? u : '');
  let media = '';
  if (pick) {
    media = ok(pick.currentSrc) || ok(pick.src);
    if (!media) for (const s of Array.from(pick.querySelectorAll('source'))) if ((media = ok(s.src))) break;
  }
  // link bài: trang đang ở /video/<số>, không thì link /video/ gần thẻ video nhất (feed Dành cho bạn)
  let page = /\/video\/\d{6,}/.test(location.pathname) ? location.href : '';
  for (let e: Element | null = pick ?? null, i = 0; !page && e && i < 14; e = e.parentElement, i++) {
    const a = e.querySelector('a[href*="/video/"]') as HTMLAnchorElement | null;
    if (a && /\/video\/\d{6,}/.test(a.href)) page = a.href;
  }
  return { media, page, ua: navigator.userAgent };
}
