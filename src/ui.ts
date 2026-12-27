// Tiện ích giao diện dùng chung: tên thương hiệu 2 màu, dựng phần tử, mở cửa sổ kết quả.
// Shared UI helpers: two-colour brand names, element builder, result window.
import { ext } from './ext';
import { matchValue } from './match';
import type { Hello, KitAction } from './native';

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** "tNetKit" → <t>t</t><b>NetKit</b> (chữ t vàng nền tối / đỏ nền sáng, phần còn lại xanh). */
export function brandHtml(name: string): string {
  if (!/^t[A-Z]/.test(name)) return `<span class="brand"><span class="b-rest">${esc(name)}</span></span>`;
  return `<span class="brand"><span class="b-t">t</span><span class="b-rest">${esc(name.slice(1))}</span></span>`;
}

/** "tinsoftware": "tin" vàng/đỏ + "software" xanh, viết thường, một dòng. */
export const TINSOFTWARE_HTML = '<span class="brand tinsw"><span class="b-t">tin</span><span class="b-rest">software</span></span>';

/** Logo + "tKit tinsoftware". */
export function extBrandHtml(): string {
  return `${brandHtml('tKit')} ${TINSOFTWARE_HTML}`;
}

type Attrs = Record<string, string | boolean | undefined | ((ev: Event) => void)>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') e.addEventListener(k.replace(/^on/, ''), v);
    else if (k === 'html') e.innerHTML = String(v);
    else if (k === 'class') e.className = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}

export interface ResultRequest {
  app: string;                      // khoá app / app key
  method: string;
  params: Record<string, unknown>;
  label?: string;                   // nhãn hành động / action label
  bad?: string;                     // giá trị không khớp `match` → báo lỗi, không gọi app / failed `match`
  match?: string;
}

export function resultUrl(req: ResultRequest): string {
  const q = new URLSearchParams({ r: JSON.stringify(req) });
  return ext.runtime.getURL(`result.html?${q.toString()}`);
}

/** Mở trang kết quả trong cửa sổ popup nhỏ (~520×640). / Open the result page in a small popup window. */
export async function openResult(req: ResultRequest): Promise<void> {
  const url = resultUrl(req);
  try {
    await ext.windows.create({ url, type: 'popup', width: 520, height: 640, focused: true });
  } catch {
    await ext.tabs.create({ url }); // vd. Firefox Android không có windows / e.g. no windows API
  }
}

/** Kiểm tra giá trị theo `match` rồi mở trang kết quả. / Validate against `match` then open the result page. */
export async function runAction(hello: Hello, action: KitAction, raw: string | undefined, extra: Record<string, unknown> = {}): Promise<void> {
  const m = matchValue(action.match ?? 'any', raw);
  const base: ResultRequest = { app: hello.key, method: action.id, params: {}, label: action.label };
  if (!m.ok) return openResult({ ...base, bad: (raw ?? '').trim().slice(0, 300), match: action.match });
  return openResult({ ...base, params: { ...extra, value: m.value } });
}

/** Hành động context "popup": không cần giá trị, params rỗng. / A "popup" action: no value, empty params. */
export async function runPopupAction(hello: Hello, action: KitAction): Promise<void> {
  return openResult({ app: hello.key, method: action.id, params: {}, label: action.label });
}
