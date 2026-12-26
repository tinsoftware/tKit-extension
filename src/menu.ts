// Chọn giá trị gửi cho app khi bấm menu chuột phải (PROTOCOL mục 3 – `contexts`).
// Pick the value sent to the app for a context-menu click (PROTOCOL §3 – `contexts`).
// Không import gì để test chạy thẳng bằng node:test. / No imports so node:test can run it directly.

/** Các context dựng được menu chuột phải (`popup` chỉ là nút trong popup). / Contexts that get a context-menu entry. */
export const MENU_CONTEXTS = ['selection', 'link', 'video', 'page'] as const;

export interface MenuClick {
  selectionText?: string;
  linkUrl?: string;
  srcUrl?: string;
  mediaType?: string;
  pageUrl?: string;
}

/** URL video tải được (bỏ blob: / data: / mediastream: – app không mở được). / A video URL the app can fetch. */
export function usableSrc(u: string | undefined): string | undefined {
  if (!u) return undefined;
  return /^(blob|data|mediastream|filesystem):/i.test(u) ? undefined : u;
}

/**
 * Thứ tự: chữ đang chọn → link (linkUrl) → video (srcUrl; không có src dùng được thì URL trang) → trang (pageUrl).
 * Order: selection → link → video (srcUrl, falls back to the page URL) → page.
 */
export function pickValue(info: MenuClick, contexts: readonly string[]): string | undefined {
  if (info.selectionText && contexts.includes('selection')) return info.selectionText;
  if (info.linkUrl && contexts.includes('link')) return info.linkUrl;
  if (info.mediaType === 'video' && contexts.includes('video')) return usableSrc(info.srcUrl) ?? info.pageUrl;
  return info.pageUrl;
}
