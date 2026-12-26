// Lớp mỏng trên API extension: Firefox có `browser` (Promise), Chromium có `chrome` (MV3 cũng trả Promise).
// Thin shim: Firefox exposes `browser` (Promise based), Chromium exposes `chrome` (MV3 also returns Promises).
export const ext: typeof chrome = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

export type Lang = 'vi' | 'en';
export type LangSetting = 'auto' | Lang;

export interface Settings {
  lang: LangSetting;        // ngôn ngữ giao diện + chữ trả về từ app / UI + app text language
  disabled: string[];       // app tắt khỏi menu chuột phải / apps hidden from the context menu
}

export const DEFAULT_SETTINGS: Settings = { lang: 'auto', disabled: [] };

export async function getSettings(): Promise<Settings> {
  const r = await ext.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...((r.settings as Partial<Settings>) ?? {}) };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const s = { ...(await getSettings()), ...patch };
  await ext.storage.local.set({ settings: s });
  return s;
}

export function autoLang(): Lang {
  const ui = (ext.i18n?.getUILanguage?.() || (globalThis.navigator?.language ?? 'en')).toLowerCase();
  return ui.startsWith('vi') ? 'vi' : 'en';
}

export async function getLang(): Promise<Lang> {
  const s = await getSettings();
  return s.lang === 'auto' ? autoLang() : s.lang;
}
