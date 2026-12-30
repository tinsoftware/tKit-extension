// Kiểm tra / chuẩn hoá giá trị trước khi gửi cho app (PROTOCOL mục 3 – `match`).
// Validate / normalise a value before sending it to the app (PROTOCOL §3 – `match`).
// Không import gì để test chạy thẳng bằng node:test. / No imports so node:test can run it directly.

export type MatchKind = 'ip' | 'mac' | 'host' | 'ipOrHost' | 'url' | 'path' | 'any';

export interface MatchResult {
  ok: boolean;
  value: string; // giá trị đã chuẩn hoá (khi ok) / normalised value (when ok)
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

export function isIPv4(s: string): boolean {
  return IPV4.test(s);
}

export function isIPv6(s: string): boolean {
  let v = s;
  if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1);
  const pct = v.indexOf('%'); // vùng / zone id (fe80::1%eth0)
  if (pct >= 0) v = v.slice(0, pct);
  if (!v.includes(':') || !/^[0-9a-fA-F:.]+$/.test(v)) return false;
  // đuôi IPv4 / embedded IPv4 (::ffff:1.2.3.4) = 2 nhóm / counts as 2 groups
  const lastColon = v.lastIndexOf(':');
  const tail = v.slice(lastColon + 1);
  if (tail.includes('.')) {
    if (!isIPv4(tail)) return false;
    v = v.slice(0, lastColon + 1) + '0:0';
  }
  const dbl = v.split('::');
  if (dbl.length > 2) return false;
  const part = (x: string) => (x === '' ? [] : x.split(':'));
  const all = [...part(dbl[0]), ...(dbl.length === 2 ? part(dbl[1]) : [])];
  if (!all.every((g) => /^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  return dbl.length === 2 ? all.length <= 7 : all.length === 8;
}

export function isIP(s: string): boolean {
  return isIPv4(s) || isIPv6(s);
}

const LABEL = /^(?!-)[a-zA-Z0-9-]{1,63}(?<!-)$/;

/** Tên miền (có ít nhất một dấu chấm, TLD chữ) hoặc tên máy nội bộ một nhãn. / Domain name or single-label host name. */
export function isHostname(s: string, allowSingleLabel = true): boolean {
  let v = s.endsWith('.') ? s.slice(0, -1) : s;
  if (!v || v.length > 253) return false;
  try {
    // IDN → punycode (bücher.de → xn--bcher-kva.de)
    v = new URL(`http://${v}`).hostname;
  } catch {
    return false;
  }
  const labels = v.split('.');
  if (!labels.every((l) => LABEL.test(l))) return false;
  if (labels.length === 1) return allowSingleLabel && /[a-zA-Z]/.test(v);
  if (isIPv4(v)) return false;
  return /^(xn--[a-z0-9-]+|[a-zA-Z]{2,63})$/.test(labels[labels.length - 1]);
}

/** Lấy MAC đầu tiên trong chữ, trả dạng AA:BB:CC:DD:EE:FF. / First MAC address in text, normalised. */
export function findMac(s: string): string | null {
  const re =
    /(?<![0-9A-Fa-f])(?:([0-9A-Fa-f]{2})([:-])([0-9A-Fa-f]{2})\2([0-9A-Fa-f]{2})\2([0-9A-Fa-f]{2})\2([0-9A-Fa-f]{2})\2([0-9A-Fa-f]{2})|([0-9A-Fa-f]{4})\.([0-9A-Fa-f]{4})\.([0-9A-Fa-f]{4})|([0-9A-Fa-f]{12}))(?![0-9A-Fa-f])/;
  const m = re.exec(s);
  if (!m) return null;
  let hex: string;
  if (m[1]) hex = [m[1], m[3], m[4], m[5], m[6], m[7]].join('');
  else if (m[8]) hex = m[8] + m[9] + m[10];
  else hex = m[11];
  // 12 chữ số liền mà toàn số thập phân thì dễ là số điện thoại… vẫn chấp nhận nếu có chữ A–F
  // 12 bare decimal digits is more likely a number than a MAC – require at least one A–F letter
  if (m[11] && !/[A-Fa-f]/.test(hex)) return null;
  return hex.toUpperCase().match(/../g)!.join(':');
}

/** URL http(s) / ftp hợp lệ. / Valid http(s)/ftp URL. */
export function parseUrl(s: string): URL | null {
  try {
    const u = new URL(s);
    return ['http:', 'https:', 'ftp:'].includes(u.protocol) ? u : null;
  } catch {
    return null;
  }
}

// Ký tự không được có trong đường dẫn Windows (ngoài ":" sau ổ đĩa). / Characters not allowed in a Windows path.
const BAD_PATH = /[<>"|?*\u0000-\u001f]/;

/**
 * Đường dẫn tệp / thư mục → dạng app hiểu. / File or folder path → the form the app expects.
 * - Windows `C:\…` (chấp nhận `C:/…`, đổi `/` → `\`) · UNC `\\máy\chia-sẻ\…`
 * - URL `file:///C:/…` → `C:\…` · `file://máy/chia-sẻ/…` → `\\máy\chia-sẻ\…` · `file:///home/…` → `/home/…` (Linux / macOS)
 * Bỏ ngoặc kép bao quanh ("C:\Program Files\"). Trả null nếu không phải đường dẫn. / Returns null if not a path.
 */
export function parsePath(raw: string): string | null {
  let s = raw.trim();
  if (s.length >= 2 && ((s[0] === '"' && s.endsWith('"')) || (s[0] === "'" && s.endsWith("'")))) s = s.slice(1, -1).trim();
  if (!s || s.length > 32767) return null;
  if (/^file:/i.test(s)) {
    let u: URL;
    try {
      u = new URL(s);
    } catch {
      return null;
    }
    let p: string;
    try {
      p = decodeURIComponent(u.pathname);
    } catch {
      return null;
    }
    if (u.hostname && u.hostname !== 'localhost') {
      // file://máy/chia-sẻ/… → UNC
      const rest = p.replace(/^\/+/, '').replace(/\//g, '\\');
      return rest ? parsePath(`\\\\${u.hostname}\\${rest}`) : null;
    }
    if (/^\/[A-Za-z]:(\/|$)/.test(p)) return parsePath(p.slice(1));
    // đường dẫn Linux / macOS / Unix path
    return p.startsWith('/') && !/[\u0000-\u001f]/.test(p) ? p : null;
  }
  if (/^[A-Za-z]:([\\/]|$)/.test(s)) {
    const p = s[0].toUpperCase() + ':' + (s.slice(2).replace(/\//g, '\\') || '\\');
    return BAD_PATH.test(p.slice(2)) ? null : p;
  }
  if (/^(\\\\|\/\/)[^\\/\s]+[\\/][^\\/]+/.test(s)) {
    const p = s.replace(/\//g, '\\');
    return BAD_PATH.test(p) ? null : p;
  }
  return null;
}

function hostOf(s: string): string {
  // địa chỉ email (kể cả mailto:) → tên miền sau @ / e-mail address (incl. mailto:) → the domain after @
  const em = /^(?:mailto:)?[^\s@/:]+@([^\s@/?#]+)$/i.exec(s);
  if (em) s = em[1];
  // URL → tên máy; bỏ cổng ở dạng host:port / URL → host name; strip :port
  const u = parseUrl(s) ?? (/^[^\s/]+\//.test(s) ? parseUrl(`http://${s}`) : null);
  let h = u ? u.hostname : s;
  if (h.startsWith('[') && h.endsWith(']')) h = h.slice(1, -1);
  const m = /^([^:\s]+):(\d{1,5})$/.exec(h);
  if (m) h = m[1];
  return h.toLowerCase().replace(/\.$/, '');
}

/**
 * Kiểm tra `raw` theo `kind`, trả giá trị đã chuẩn hoá. / Check `raw` against `kind`, return normalised value.
 * - ip: IPv4 / IPv6 (chấp nhận URL chứa IP)
 * - mac: tìm MAC trong chữ / finds a MAC inside text
 * - host: tên miền (chấp nhận URL → lấy tên miền) / domain (URL → its host)
 * - ipOrHost: một trong hai / either
 * - url: http(s) URL
 * - path: đường dẫn Windows / UNC / URL file:/// (xem parsePath) / Windows, UNC or file:/// path
 * - any: chữ không rỗng / any non-empty text
 */
export function matchValue(kind: MatchKind | string | undefined, raw: string | undefined | null): MatchResult {
  const s = (raw ?? '').trim().replace(/\s+/g, ' ');
  const bad: MatchResult = { ok: false, value: s };
  if (!s) return bad;
  switch (kind) {
    case 'ip': {
      const h = hostOf(s);
      return isIP(h) ? { ok: true, value: h } : bad;
    }
    case 'mac': {
      const m = findMac(s);
      return m ? { ok: true, value: m } : bad;
    }
    case 'host': {
      const h = hostOf(s);
      return !isIP(h) && isHostname(h, false) ? { ok: true, value: h } : bad;
    }
    case 'ipOrHost': {
      const h = hostOf(s);
      return isIP(h) || isHostname(h) ? { ok: true, value: h } : bad;
    }
    case 'url': {
      const u = parseUrl(s);
      return u ? { ok: true, value: u.href } : bad;
    }
    case 'path': {
      // không gộp khoảng trắng (tên tệp có thể có 2 dấu cách) / keep inner spaces as typed
      const p = parsePath((raw ?? '').trim());
      return p ? { ok: true, value: p } : bad;
    }
    case 'any':
    case undefined:
    case '':
      return { ok: true, value: s.length > 4096 ? s.slice(0, 4096) : s };
    default:
      return bad; // loại không biết → từ chối / unknown kind → reject
  }
}
