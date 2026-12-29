// Gọi app tKit qua Native Messaging theo PROTOCOL.md. / Call tKit apps over Native Messaging per PROTOCOL.md.
import { ext, getLang, type Lang } from './ext';
import { KIT_APPS, type KitApp } from './apps';
import type { MatchKind } from './match';

export type Level = 'ok' | 'warn' | 'err' | 'info';
export type Context = 'selection' | 'link' | 'video' | 'page' | 'popup';

export interface KitAction {
  id: string;            // tên lệnh / method (tnk.ping)
  label: string;
  icon?: string;         // tên biểu tượng Lucide / Lucide icon name
  contexts: Context[];
  match?: MatchKind;
  kind?: 'read' | 'action';
}

export interface KitPage { id: string; label: string }

export interface Hello {
  app: string;
  key: string;
  version: string;
  protocol: number;
  caps?: string[];
  pro?: boolean;
  update?: string;
  page?: string;
  pages?: KitPage[];
  actions?: KitAction[];
}

export interface StatusLine { icon?: string; text: string; level?: Level }
export interface Status { lines?: StatusLine[]; badge?: string }

/** Bảng nhiều cột (PROTOCOL mục 4 – `table`). / Multi-column table. */
export interface ResultTable { cols: string[]; rows: (string | number | null)[][] }

export interface ResultButton { label: string; method: string; params?: Record<string, unknown> }
export interface KitResult {
  title?: string;
  summary?: string;
  level?: Level;
  rows?: [string, string][];
  table?: ResultTable;
  text?: string;
  buttons?: ResultButton[];
  ok?: boolean;
}

export interface Progress { done?: number; total?: number; text?: string }

/**
 * Lỗi theo PROTOCOL (code), lỗi kết nối (code = "native" – chưa cài / chưa kết nối / app đã gỡ) hoặc app không trả lời kịp
 * (code = "timeout" – app treo; KHÔNG phải "chưa kết nối").
 * Protocol error (code), connection error ("native" – not installed / removed) or no reply in time ("timeout" – app hung).
 */
export class KitError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

let seq = Math.floor(Math.random() * 1000);
const nextId = () => ++seq;

function asKitError(e: unknown): KitError {
  if (e instanceof KitError) return e;
  const msg = (e as Error)?.message ?? String(e);
  return new KitError('native', msg);
}

function unwrap(msg: any, id: number): unknown {
  if (!msg || typeof msg !== 'object') throw new KitError('internal', 'Empty reply');
  if (msg.id !== undefined && msg.id !== id) throw new KitError('internal', `Reply id ${msg.id} ≠ ${id}`);
  if (msg.error) throw new KitError(String(msg.error.code ?? 'internal'), String(msg.error.message ?? ''));
  if ('result' in msg) return msg.result;
  throw new KitError('internal', 'Reply has neither result nor error');
}

/** Lệnh ngắn: runtime.sendNativeMessage. / Short command: runtime.sendNativeMessage. */
export async function nativeCall<T = unknown>(host: string, method: string, params: Record<string, unknown> = {}, timeoutMs = 15000, langOverride?: Lang): Promise<T> {
  const id = nextId();
  const lang = langOverride ?? (await getLang());
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const reply = await Promise.race([
      ext.runtime.sendNativeMessage(host, { id, method, params, lang }),
      new Promise((_, rej) => (timer = setTimeout(() => rej(new KitError('timeout', 'Timeout')), timeoutMs))),
    ]);
    return unwrap(reply, id) as T;
  } catch (e) {
    throw asKitError(e);
  } finally {
    clearTimeout(timer);
  }
}

/** Lệnh có tiến độ im lặng quá chừng này (không progress, không kết quả) = app treo. / Silence limit for streaming calls. */
export const STREAM_IDLE_MS = 120_000;

/**
 * Lệnh có tiến độ: runtime.connectNative, giữ cổng tới khi có result / error. Im lặng quá `idleMs` (mỗi tin progress tính lại từ
 * đầu) → đóng cổng (trình duyệt dừng chương trình nhận) và báo lỗi "timeout" thay vì quay mãi.
 * Streaming call with progress. Silent for `idleMs` (reset by every progress message) → disconnect and fail with "timeout".
 */
export async function nativeStream<T = unknown>(
  host: string,
  method: string,
  params: Record<string, unknown>,
  onProgress: (p: Progress) => void,
  langOverride?: Lang,
  idleMs = STREAM_IDLE_MS,
): Promise<T> {
  const id = nextId();
  const lang = langOverride ?? (await getLang());
  return new Promise<T>((resolve, reject) => {
    let done = false;
    let port: chrome.runtime.Port;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      done = true;
      clearTimeout(timer);
    };
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (done) return;
        finish();
        try { port.disconnect(); } catch { /* đã đóng / already closed */ }
        reject(new KitError('timeout', 'Timeout'));
      }, idleMs);
    };
    try {
      port = ext.runtime.connectNative(host);
    } catch (e) {
      reject(asKitError(e));
      return;
    }
    port.onMessage.addListener((msg: any) => {
      if (done) return;
      if (msg && msg.progress && msg.id === id) {
        arm();
        onProgress(msg.progress as Progress);
        return;
      }
      finish();
      try {
        resolve(unwrap(msg, id) as T);
      } catch (e) {
        reject(asKitError(e));
      }
      port.disconnect();
    });
    port.onDisconnect.addListener((p) => {
      if (done) return;
      finish();
      const err = (ext.runtime.lastError ?? (p as unknown as { error?: Error }).error)?.message ?? 'Native host has exited.';
      reject(new KitError('native', err));
    });
    arm();
    port.postMessage({ id, method, params, lang });
  });
}

/** Lỗi kết nối Native Messaging → có phải "chưa cài / chưa kết nối" không. / Is it a "not installed / not connected" error? */
export function isNotConnected(e: KitError): boolean {
  return e.code === 'native' && /not found|forbidden|No such native application|Specified native messaging host/i.test(e.message);
}

export interface Discovery {
  installed: Record<string, Hello>;           // key → hello
  errors: Record<string, string>;             // key → lỗi (chưa cài…) / error message
  at: number;                                 // thời điểm / timestamp
  lang?: string;                              // ngôn ngữ đã hỏi (chữ menu) / language used for labels
}

/** Gửi tkit.hello tới từng app; lỗi = chưa cài. / Send tkit.hello to every app; failure = not installed. */
export async function discover(apps: KitApp[] = KIT_APPS): Promise<Discovery> {
  const out: Discovery = { installed: {}, errors: {}, at: Date.now(), lang: await getLang() };
  await Promise.all(
    apps.map(async (a) => {
      try {
        const h = await nativeCall<Hello>(a.host, 'tkit.hello', {}, 8000);
        if (!h || typeof h !== 'object' || !h.version) throw new KitError('internal', 'Bad hello');
        out.installed[a.key] = { ...h, key: a.key, actions: Array.isArray(h.actions) ? h.actions : [], pages: Array.isArray(h.pages) ? h.pages : [] };
      } catch (e) {
        out.errors[a.key] = asKitError(e).message;
      }
    }),
  );
  return out;
}

export async function getDiscovery(): Promise<Discovery | null> {
  const r = await ext.storage.local.get('discovery');
  return (r.discovery as Discovery) ?? null;
}
