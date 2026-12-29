// Nền: khám phá app tKit đã cài, dựng menu chuột phải, xử lý bấm menu.
// Background: discover installed tKit apps, build the context menu, handle menu clicks.
import { ext, getSettings } from './ext';
import { KIT_APPS, appByKey } from './apps';
import { discover, getDiscovery, nativeCall, nativeStream, KitError, type Context, type Discovery, type Hello, type Progress, type Status } from './native';
import { checkWebRequest, originAllowed, type WebError, type WebPerms } from './webbridge';
import type { Lang } from './ext';
import { runAction } from './ui';
import { MENU_CONTEXTS, pickValue } from './menu';
import { isTikTokUrl, isTikTokVideoUrl, pageMedia, type PageMedia } from './grab';

const ROOT_ID = 'tkit';
const CONTEXTS: readonly Context[] = MENU_CONTEXTS;

let chain: Promise<unknown> = Promise.resolve();

/** Làm mới (tuần tự): hello từng app → lưu cache → dựng lại menu → huy hiệu. / Serialised refresh. */
function refresh(): Promise<Discovery> {
  const run = chain.then(async () => {
    const d = await discover();
    await ext.storage.local.set({ discovery: d });
    await ext.storage.session?.set?.({ discoveredAt: d.at }).catch(() => undefined);
    await buildMenus(d);
    void updateBadge(d);
    return d;
  });
  chain = run.catch(() => undefined);
  return run;
}

async function buildMenus(d: Discovery | null): Promise<void> {
  await ext.contextMenus.removeAll();
  if (!d) return;
  const { disabled } = await getSettings();
  const apps = KIT_APPS.filter((a) => d.installed[a.key] && !disabled.includes(a.key));
  const entries = apps
    .map((a) => ({ a, acts: (d.installed[a.key].actions ?? []).filter((x) => x.contexts?.some((c) => CONTEXTS.includes(c))) }))
    .filter((x) => x.acts.length);
  if (!entries.length) return;
  type Ctxs = [chrome.contextMenus.ContextType, ...chrome.contextMenus.ContextType[]];
  // chỉ context của menu (bỏ `popup`…) / menu contexts only (drops `popup`…)
  const all = (ctx: Context[]) => [...new Set(ctx.filter((c) => CONTEXTS.includes(c)))] as unknown as Ctxs;
  const rootCtx = all(entries.flatMap((x) => x.acts.flatMap((y) => y.contexts)));
  const create = (p: chrome.contextMenus.CreateProperties) =>
    new Promise<void>((res) => ext.contextMenus.create(p, () => { void ext.runtime.lastError; res(); }));
  await create({ id: ROOT_ID, title: 'tKit tinsoftware', contexts: rootCtx });
  for (const { a, acts } of entries) {
    const appId = `app:${a.key}`;
    await create({ id: appId, parentId: ROOT_ID, title: a.name, contexts: all(acts.flatMap((y) => y.contexts)) });
    for (const act of acts) {
      const sel = act.contexts.includes('selection');
      const others = act.contexts.filter((c) => c !== 'selection' && CONTEXTS.includes(c));
      // có bôi đen: tên kèm “%s”; chỗ khác (trang / link / video): tên trơn – tránh “” rỗng khi không chọn gì
      // with a selection: label + “%s”; elsewhere (page / link / video): plain label – no empty “” when nothing is selected
      if (sel) await create({ id: `act:${a.key}:${act.id}`, parentId: appId, title: `${act.label}: “%s”`, contexts: ['selection'] });
      if (others.length)
        await create({ id: `act:${a.key}:${act.id}${sel ? '#o' : ''}`, parentId: appId, title: act.label, contexts: all(others) });
    }
  }
}

async function updateBadge(d: Discovery): Promise<void> {
  // badge ngắn từ tkit.status của app đầu tiên có badge / short badge from the first app reporting one
  let badge = '';
  for (const a of KIT_APPS) {
    if (!d.installed[a.key] || badge) continue;
    try {
      const s = await nativeCall<Status>(a.host, 'tkit.status', {}, 5000);
      badge = (s?.badge ?? '').slice(0, 3);
    } catch {
      /* không sao / ignore */
    }
  }
  await ext.action.setBadgeText({ text: badge });
  if (badge) await ext.action.setBadgeBackgroundColor({ color: '#3d9bff' });
}

ext.runtime.onInstalled.addListener(() => void refresh());
ext.runtime.onStartup.addListener(() => void refresh());

/**
 * tva.download trên trang TikTok: đọc link file video trình phát đang dùng (chỉ tab này, ngay lúc bấm – activeTab + scripting).
 * Trả { value: link bài, media, ua } – không đọc được (blob: / chưa phát / bị chặn) thì {}: app tải bằng link bài như cũ.
 * tva.download on TikTok: read the player's video file URL (this tab, at click time). Falls back to {} on any failure.
 */
async function tikTokMedia(tabId: number | undefined, url: string | undefined): Promise<{ page?: string; media?: string; ua?: string }> {
  if (tabId === undefined || !isTikTokUrl(url) || !ext.scripting?.executeScript) return {};
  try {
    const [r] = await ext.scripting.executeScript({ target: { tabId }, func: pageMedia });
    const m = r?.result as PageMedia | undefined;
    if (!m) return {};
    return { page: isTikTokVideoUrl(m.page) ? m.page : undefined, media: m.media || undefined, ua: m.ua ? m.ua.slice(0, 400) : undefined };
  } catch {
    return {};
  }
}

ext.contextMenus.onClicked.addListener((info, tab) => {
  const id = String(info.menuItemId);
  if (!id.startsWith('act:')) return;
  const [, key, ...rest] = id.split(':');
  const method = rest.join(':').replace(/#o$/, '');   // '#o' = mục không bôi đen / the no-selection twin
  // Đọc cache, KHÔNG gọi lại hello trước khi mở cửa sổ (giữ thao tác người dùng). / Use the cache only.
  void getDiscovery().then((d) => {
    const hello = d?.installed[key];
    const action = hello?.actions?.find((x) => x.id === method);
    if (!hello || !action) return;
    let value = pickValue(info, action.contexts);
    if (key !== 'tva' || method !== 'tva.download' || !isTikTokUrl(info.pageUrl ?? tab?.url)) return runAction(hello, action, value);
    return tikTokMedia(tab?.id, info.pageUrl ?? tab?.url).then((g) => {
      // bấm chuột phải lên video TikTok: srcUrl là file CDN → gửi link bài (yt-dlp hiểu), file CDN đi kèm ở `media`
      // right-click on a TikTok video: srcUrl is the CDN file → send the post link, the CDN file goes in `media`
      if (g.page && (!value || !isTikTokVideoUrl(value))) value = g.page;
      const extra: Record<string, unknown> = {};
      if (g.media && g.media !== value) {
        extra.media = g.media;
        if (g.ua) extra.ua = g.ua;
      }
      return runAction(hello, action, value, extra);
    });
  });
});

// Tin từ popup / trang tuỳ chọn. / Messages from the popup / options page.
ext.runtime.onMessage.addListener((msg: { type?: string }, _sender, reply) => {
  if (msg?.type === 'tkit-web') {
    // Firefox: trang web → fxbridge.js → đây (cùng luật như onMessageExternal) / Firefox web bridge
    const origin = fromBridgeScript(_sender);
    if (!origin) return false;
    handleWeb((msg as { msg?: unknown }).msg, origin).then(reply, (e) => reply(fail('internal', String(e))));
    return true;
  }
  if (msg?.type === 'refresh') {
    refresh().then(reply, (e) => reply({ error: String(e) }));
    return true;
  }
  if (msg?.type === 'web-perm' && _sender.id === ext.runtime.id && _sender.url?.startsWith(ext.runtime.getURL('permission.html'))) {
    // trang xin phép trả lời / answer from the permission page
    const m = msg as { origin?: string; allow?: boolean };
    if (!m.origin) return false;
    setWebPerm(m.origin, !!m.allow).then(() => {
      pendingPerm.get(m.origin!)?.resolve(!!m.allow);
      reply({ ok: true });
    });
    return true;
  }
  if (msg?.type === 'web-revoke' && _sender.id === ext.runtime.id) {
    const m = msg as { origin?: string };
    getWebPerms().then((p) => {
      if (m.origin) delete p[m.origin];
      return ext.storage.local.set({ webPerms: p });
    }).then(() => reply({ ok: true }));
    return true;
  }
  if (msg?.type === 'menus') {
    // xếp hàng sau refresh() đang chạy: hai lần dựng menu chồng nhau (removeAll giữa chừng) để lại menu thiếu / trùng id
    // queued behind a running refresh(): two overlapping rebuilds (removeAll midway) leave a partial menu
    const run = chain.then(() => getDiscovery().then(buildMenus));
    chain = run.catch(() => undefined);
    run.then(() => reply({ ok: true }), (e) => reply({ error: String(e) }));
    return true;
  }
  return false;
});

// ------------------------------------------------------------------ cầu nối bản web / web bridge (PROTOCOL mục 7)

const PERM_W = 460;
const PERM_H = 560;

interface Pending { promise: Promise<boolean>; resolve: (v: boolean) => void; windowId?: number }
const pendingPerm = new Map<string, Pending>();   // origin → cửa sổ xin phép đang mở / open permission prompt
const busyScan = new Set<string>();                 // origin đang quét / origins with a scan running

type WebReply = { ok: true; result: unknown } | { ok: false; error: WebError };
const fail = (code: string, message = ''): WebReply => ({ ok: false, error: { code, message } });

function webPatterns(): string[] {
  const m = ext.runtime.getManifest() as chrome.runtime.ManifestV3;
  // Chromium: externally_connectable · Firefox: content_scripts của cầu nối (fxbridge.js) – cùng danh sách trang
  // Chromium: externally_connectable · Firefox: the bridge content script's matches – same page list
  return m.externally_connectable?.matches ?? m.content_scripts?.find((c) => c.js?.includes('fxbridge.js'))?.matches ?? [];
}

/** Tin từ content script cầu nối (Firefox) – chỉ chấp nhận từ chính extension, trong một tab. / Bridge content script message (Firefox). */
function fromBridgeScript(sender: chrome.runtime.MessageSender): string | undefined {
  if (sender.id !== ext.runtime.id || !sender.tab || !sender.url) return undefined;
  try {
    return new URL(sender.url).origin;
  } catch {
    return undefined;
  }
}

function senderOrigin(sender: chrome.runtime.MessageSender): string | undefined {
  if (sender.id && sender.id !== ext.runtime.id && !sender.url) return undefined; // extension khác / another extension
  if (sender.origin && sender.origin !== 'null') return sender.origin;
  try {
    return sender.url ? new URL(sender.url).origin : undefined;
  } catch {
    return undefined;
  }
}

async function getWebPerms(): Promise<WebPerms> {
  return ((await ext.storage.local.get('webPerms')).webPerms as WebPerms) ?? {};
}

async function setWebPerm(origin: string, allow: boolean): Promise<void> {
  const p = await getWebPerms();
  p[origin] = { allow, at: Date.now() };
  await ext.storage.local.set({ webPerms: p });
}

/** Mở cửa sổ xin phép (một cửa sổ / origin); đóng cửa sổ không bấm = từ chối lần này (không nhớ). */
function askPermission(origin: string, lang?: string): Promise<boolean> {
  const old = pendingPerm.get(origin);
  if (old) return old.promise;
  let resolve!: (v: boolean) => void;
  const promise = new Promise<boolean>((r) => (resolve = r));
  const entry: Pending = { promise, resolve };
  pendingPerm.set(origin, entry);
  void promise.finally(() => pendingPerm.delete(origin));
  const q = new URLSearchParams({ origin, app: 'tnk' });
  if (lang) q.set('lang', lang);
  const url = ext.runtime.getURL(`permission.html?${q.toString()}`);
  ext.windows
    .create({ url, type: 'popup', width: PERM_W, height: PERM_H, focused: true })
    .then((w) => (entry.windowId = w?.id))
    .catch(() => ext.tabs.create({ url }).catch(() => resolve(false)));
  return promise;
}

ext.windows?.onRemoved?.addListener((id) => {
  for (const p of pendingPerm.values()) if (p.windowId === id) p.resolve(false);
});

async function webPing(origin: string): Promise<WebReply> {
  const tnk = appByKey('tnk')!;
  let hello = (await getDiscovery())?.installed?.tnk;
  if (!hello) {
    try {
      hello = await nativeCall<Hello>(tnk.host, 'tkit.hello', {}, 6000);
      void refresh(); // app vừa được kết nối → dựng lại menu / app just connected → rebuild menus
    } catch {
      hello = undefined;
    }
  }
  const perm = (await getWebPerms())[origin];
  return {
    ok: true,
    result: {
      ext: 'tkit', version: ext.runtime.getManifest().version, protocol: 1,
      apps: { tnk: !!hello },
      tnk: hello ? { version: hello.version, update: hello.update ?? '' } : null,
      granted: perm ? perm.allow : null,   // null = chưa hỏi / not asked yet
    },
  };
}

/** Xử lý một tin từ trang web (sendMessage hoặc cổng connect – có tiến độ). / Handle one page message. */
async function handleWeb(msg: any, origin: string | undefined, onProgress?: (p: Progress) => void): Promise<WebReply> {
  if (!originAllowed(origin, webPatterns())) return fail('forbidden', 'origin');
  if (msg?.type === 'tkit-ping') return webPing(origin!);
  const bad = checkWebRequest(msg);
  if (bad) return { ok: false, error: bad };
  const lang: Lang | undefined = msg.lang === 'vi' || msg.lang === 'en' ? msg.lang : undefined;
  const perm = (await getWebPerms())[origin!];
  if (perm && !perm.allow) return fail('denied', 'Denied in tKit tinsoftware › Options');
  if (!perm && !(await askPermission(origin!, lang))) return fail('denied', 'Denied by the user');
  const app = appByKey(msg.app)!;
  const params = (msg.params ?? {}) as Record<string, unknown>;
  if (msg.method === 'tnk.scan') {
    if (busyScan.has(origin!)) return fail('busy', 'A scan is already running');
    busyScan.add(origin!);
  }
  try {
    let result: unknown;
    if (msg.method === 'tkit.hello') {
      // chỉ trả trường công khai (không "exe" – đường dẫn có tên người dùng) / public fields only (no "exe" path)
      const hi = await nativeCall<Hello>(app.host, 'tkit.hello', {}, 8000, lang);
      result = { app: hi.app, key: hi.key, version: hi.version, protocol: hi.protocol, pro: !!hi.pro, update: hi.update ?? '', page: hi.page ?? '' };
    } else {
      result = await nativeStream(app.host, msg.method, params, onProgress ?? (() => undefined), lang);
    }
    return { ok: true, result };
  } catch (e) {
    const ke = e instanceof KitError ? e : new KitError('internal', String(e));
    return fail(ke.code, ke.message);
  } finally {
    if (msg.method === 'tnk.scan') busyScan.delete(origin!);
  }
}

ext.runtime.onMessageExternal?.addListener((msg, sender, reply) => {
  handleWeb(msg, senderOrigin(sender)).then(reply, (e) => reply(fail('internal', String(e))));
  return true;
});

// Cổng connect: trang nhận {progress} rồi {ok, result|error}. / Port: page gets {progress} then the reply.
ext.runtime.onConnectExternal?.addListener((port) => {
  const origin = port.sender ? senderOrigin(port.sender) : undefined;
  let gone = false;
  port.onDisconnect.addListener(() => (gone = true));
  port.onMessage.addListener((msg) => {
    void handleWeb(msg, origin, (p) => { if (!gone) port.postMessage({ progress: p }); }).then((r) => {
      if (gone) return;
      port.postMessage(r);
      port.disconnect();
    });
  });
});

// Firefox: cổng có tiến độ từ fxbridge.js / Firefox: progress port from the bridge content script
ext.runtime.onConnect?.addListener((port) => {
  if (port.name !== 'tkit-web') return;
  const origin = port.sender ? fromBridgeScript(port.sender) : undefined;
  let gone = false;
  port.onDisconnect.addListener(() => (gone = true));
  port.onMessage.addListener((msg) => {
    void handleWeb(msg, origin, (p) => { if (!gone) port.postMessage({ progress: p }); }).then((r) => {
      if (gone) return;
      port.postMessage(r);
      port.disconnect();
    });
  });
});
