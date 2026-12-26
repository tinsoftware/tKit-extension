// Cầu nối bản web (PROTOCOL mục 7): trang web được phép gọi vài lệnh tNetKit qua extension.
// Web bridge (PROTOCOL §7): allowed web pages may call a few tNetKit commands through the extension.
// Không import gì để test chạy thẳng bằng node:test. / No imports so node:test can run it directly.

/** Lệnh trang web được gọi – theo app. Không có tkit.open, tnk.ports hay lệnh app khác. / Commands a web page may call. */
export const WEB_METHODS: Record<string, readonly string[]> = {
  tnk: ['tkit.hello', 'tnk.local', 'tnk.scan', 'tnk.ping'],
};

/** Mẫu `externally_connectable.matches` ("https://tnetkit.tinsoftware.net/*") có khớp origin không. / Does a match pattern cover an origin? */
export function originMatches(origin: string, pattern: string): boolean {
  const m = /^(https?|\*):\/\/([^/]+)\//.exec(pattern);
  if (!m) return false;
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return false;
  }
  if (u.origin !== origin) return false; // phải là origin thuần / must be a bare origin
  const scheme = u.protocol.slice(0, -1);
  if (m[1] === '*' ? !['http', 'https'].includes(scheme) : m[1] !== scheme) return false;
  // mẫu không ghi cổng = mọi cổng (như Chrome) / no port in the pattern = any port (as Chrome)
  const [host, port] = m[2].split(':');
  if (port !== undefined && port !== '*' && port !== (u.port || (scheme === 'https' ? '443' : '80'))) return false;
  if (host.startsWith('*.')) return u.hostname === host.slice(2) || u.hostname.endsWith(host.slice(1));
  return u.hostname === host;
}

export function originAllowed(origin: string | undefined, patterns: readonly string[]): boolean {
  return !!origin && patterns.some((p) => originMatches(origin, p));
}

export interface WebRequest {
  type: 'tkit';
  app: string;
  method: string;
  params?: Record<string, unknown>;
}

export interface WebError { code: string; message: string }

/** Kiểm tra tin trang web gửi; trả lỗi (code `forbidden` / `bad_params`) hoặc null. / Validate a page message. */
export function checkWebRequest(msg: unknown): WebError | null {
  const m = msg as Partial<WebRequest> | null;
  if (!m || typeof m !== 'object' || m.type !== 'tkit') return { code: 'bad_params', message: 'type' };
  if (typeof m.app !== 'string' || typeof m.method !== 'string') return { code: 'bad_params', message: 'app / method' };
  if (m.params !== undefined && (typeof m.params !== 'object' || m.params === null || Array.isArray(m.params)))
    return { code: 'bad_params', message: 'params' };
  const allowed = Object.hasOwn(WEB_METHODS, m.app) ? WEB_METHODS[m.app] : undefined;
  if (!allowed) return { code: 'forbidden', message: `app: ${m.app}` };
  if (!allowed.includes(m.method)) return { code: 'forbidden', message: `method: ${m.method}` };
  // chỉ chuyển giá trị đơn giản, tối đa 2 KB / only plain values, at most 2 KB
  if (m.params && JSON.stringify(m.params).length > 2048) return { code: 'bad_params', message: 'params > 2 KB' };
  return null;
}

/** Quyết định đã nhớ cho từng origin (storage.local `webPerms`). / Remembered decision per origin. */
export interface WebPerm { allow: boolean; at: number }
export type WebPerms = Record<string, WebPerm>;
