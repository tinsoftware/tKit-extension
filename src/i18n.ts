// Chữ giao diện từ _locales/<lang>/messages.json, theo tuỳ chọn ngôn ngữ (Tự động / Tiếng Việt / English).
// UI strings from _locales/<lang>/messages.json, following the language option (Auto / Vietnamese / English).
import { ext, getLang, type Lang } from './ext';

let dict: Record<string, { message: string }> = {};
export let uiLang: Lang = 'en';

export async function initI18n(root: ParentNode = document): Promise<void> {
  uiLang = await getLang();
  try {
    const res = await fetch(ext.runtime.getURL(`_locales/${uiLang}/messages.json`));
    dict = await res.json();
  } catch {
    dict = {};
  }
  if (typeof document !== 'undefined') document.documentElement.lang = uiLang;
  applyI18n(root);
}

/** Lấy chữ theo khoá, thay $1, $2… / Look up a string, substituting $1, $2… */
export function t(key: string, ...subs: (string | number)[]): string {
  let m = dict[key]?.message ?? ext.i18n.getMessage(key) ?? '';
  if (!m) m = key;
  subs.forEach((s, i) => (m = m.split(`$${i + 1}`).join(String(s))));
  return m;
}

/** data-i18n="key" → textContent; data-i18n-title / data-i18n-aria → thuộc tính. */
export function applyI18n(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((e) => (e.textContent = t(e.dataset.i18n!)));
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((e) => (e.title = t(e.dataset.i18nTitle!)));
  root.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.i18nAria!)));
}
