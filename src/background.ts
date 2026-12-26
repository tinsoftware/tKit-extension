// Nền: khám phá app tKit đã cài, dựng menu chuột phải, xử lý bấm menu.
// Background: discover installed tKit apps, build the context menu, handle menu clicks.
import { ext, getSettings } from './ext';
import { KIT_APPS } from './apps';
import { discover, getDiscovery, nativeCall, type Context, type Discovery, type Status } from './native';
import { runAction } from './ui';

const ROOT_ID = 'tkit';
const CONTEXTS: Context[] = ['selection', 'link', 'video', 'page'];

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
  const all = (ctx: Context[]) => [...new Set(ctx)] as unknown as Ctxs;
  const rootCtx = all(entries.flatMap((x) => x.acts.flatMap((y) => y.contexts)));
  const create = (p: chrome.contextMenus.CreateProperties) =>
    new Promise<void>((res) => ext.contextMenus.create(p, () => { void ext.runtime.lastError; res(); }));
  await create({ id: ROOT_ID, title: 'tKit tinsoftware', contexts: rootCtx });
  for (const { a, acts } of entries) {
    const appId = `app:${a.key}`;
    await create({ id: appId, parentId: ROOT_ID, title: a.name, contexts: all(acts.flatMap((y) => y.contexts)) });
    for (const act of acts) {
      await create({
        id: `act:${a.key}:${act.id}`,
        parentId: appId,
        title: act.contexts.includes('selection') ? `${act.label}: “%s”` : act.label,
        contexts: all(act.contexts.filter((c) => CONTEXTS.includes(c))),
      });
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

ext.contextMenus.onClicked.addListener((info) => {
  const id = String(info.menuItemId);
  if (!id.startsWith('act:')) return;
  const [, key, ...rest] = id.split(':');
  const method = rest.join(':');
  // Đọc cache, KHÔNG gọi lại hello trước khi mở cửa sổ (giữ thao tác người dùng). / Use the cache only.
  void getDiscovery().then((d) => {
    const hello = d?.installed[key];
    const action = hello?.actions?.find((x) => x.id === method);
    if (!hello || !action) return;
    let raw: string | undefined;
    if (info.selectionText && action.contexts.includes('selection')) raw = info.selectionText;
    else if (info.linkUrl && action.contexts.includes('link')) raw = info.linkUrl;
    else if (info.srcUrl && info.mediaType === 'video' && action.contexts.includes('video')) raw = info.srcUrl;
    else raw = info.pageUrl;
    return runAction(hello, action, raw);
  });
});

// Tin từ popup / trang tuỳ chọn. / Messages from the popup / options page.
ext.runtime.onMessage.addListener((msg: { type?: string }, _sender, reply) => {
  if (msg?.type === 'refresh') {
    refresh().then(reply, (e) => reply({ error: String(e) }));
    return true;
  }
  if (msg?.type === 'menus') {
    getDiscovery().then(buildMenus).then(() => reply({ ok: true }));
    return true;
  }
  return false;
});
