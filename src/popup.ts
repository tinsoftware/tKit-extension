// Popup: app tKit đã cài (phiên bản, bản mới, trạng thái), khung từng app, app chưa cài, hướng dẫn.
// Popup: installed tKit apps (version, update, status), per-app panel, missing apps, setup guide.
import { ext, getLang } from './ext';
import { KIT_APPS, appByKey, type KitApp } from './apps';
import { getDiscovery, nativeCall, KitError, type Discovery, type Hello, type Status } from './native';
import { icon } from './icons';
import { initI18n, t } from './i18n';
import { brandHtml, extBrandHtml, h, runAction, runPopupAction } from './ui';

const main = document.getElementById('main')!;
const refreshBtn = document.getElementById('refresh') as HTMLButtonElement;
let disc: Discovery | null = null;
let view: 'list' | 'app' = 'list'; // đang xem danh sách hay khung app / current view

function openTab(url: string) {
  void ext.tabs.create({ url });
  window.close();
}

function missingSection(d: Discovery): HTMLElement | null {
  const miss = KIT_APPS.filter((a) => !d.installed[a.key]);
  if (!miss.length) return null;
  return h('section', {},
    h('div', { class: 'sec' }, t('notInstalled')),
    h('div', { class: 'miss' }, ...miss.map((a) =>
      h('a', { href: a.page, title: t('openAppPage', a.name), onclick: (e: Event) => { e.preventDefault(); openTab(a.page); } },
        h('img', { src: a.logo, alt: '' }), h('span', { html: brandHtml(a.name) }), h('span', { html: icon('external-link', 'sm muted') })))),
  );
}

function introSection(): HTMLElement {
  return h('section', { class: 'intro' },
    h('p', {}, t('introText')),
    h('p', {}, h('b', {}, t('howTitle'))),
    h('ol', {},
      h('li', {}, t('howStep1')),
      h('li', { html: t('howStep2Html') }),
      h('li', {}, t('howStep3'))),
  );
}

function render(d: Discovery) {
  view = 'list';
  main.replaceChildren();
  const apps = KIT_APPS.filter((a) => d.installed[a.key]);
  if (!apps.length) {
    main.append(introSection());
  } else {
    const list = h('div', { class: 'list' });
    for (const a of apps) {
      const hi = d.installed[a.key];
      const st = h('div', { class: 'st' });
      const btn = h('button', { class: 'app', 'data-key': a.key, onclick: () => showApp(a, hi) },
        h('img', { src: a.logo, alt: '' }),
        h('div', { class: 'name' },
          h('span', { html: brandHtml(a.name) }),
          h('span', { class: 'ver num' }, `v${hi.version}`),
          hi.update ? h('span', { class: 'dot', title: t('updateAvailable', hi.update) }) : null),
        h('span', { class: 'go', html: icon('chevron-right') }),
        st);
      list.append(btn);
      void nativeCall<Status>(a.host, 'tkit.status', {}, 6000).then((s) => {
        for (const l of s?.lines ?? []) {
          const lv = ['ok', 'warn', 'err', 'info'].includes(l.level ?? '') ? l.level : 'info';
          st.append(h('div', { class: `lv-${lv}` }, h('span', { html: icon(l.icon ?? 'info', 'sm') }), h('span', { class: 'txt' }, l.text)));
        }
      }).catch(() => undefined);
    }
    main.append(h('div', { class: 'sec' }, t('installed')), list);
  }
  const miss = missingSection(d);
  if (miss) main.append(miss);
}

async function activeTabUrl(): Promise<string | undefined> {
  try {
    const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
    return tab?.url; // có nhờ activeTab khi người dùng mở popup / available via activeTab
  } catch {
    return undefined;
  }
}

function errText(e: KitError, app: KitApp): string {
  if (e.code === 'native') return t('notConnectedHint');
  if (e.code === 'timeout') return `${t('err_timeout')} – ${app.name}`;
  if (e.code === 'pro') return e.message || t('needPro');
  return `${e.message || e.code} (${e.code}) – ${app.name}`;
}

function showApp(a: KitApp, hi: Hello) {
  view = 'app';
  main.replaceChildren();
  const note = h('div', { class: 'note', hidden: true });
  const say = (text: string, lv = 'info') => { note.hidden = false; note.className = `note lv-${lv}`; note.textContent = text; };
  const back = h('button', { class: 'icon-btn', title: t('back'), 'aria-label': t('back'), html: icon('chevron-left'), onclick: () => disc && render(disc) });
  main.append(h('div', { class: 'apphead' }, back,
    h('img', { src: a.logo, alt: '' }),
    h('div', {},
      h('div', { class: 'name', html: brandHtml(a.name) }),
      h('div', { class: 'muted num' }, `v${hi.version}${hi.pro ? ' · Pro' : ''}`))));
  if (hi.update) main.append(h('div', { class: 'upd' }, h('span', { class: 'dot' }), t('updateAvailable', hi.update)));

  const pages = hi.pages ?? [];
  if (pages.length) {
    main.append(h('div', { class: 'sec' }, t('openInApp')));
    main.append(h('div', { class: 'rows' }, ...pages.map((p) =>
      h('button', { class: 'row', 'data-page': p.id, onclick: async () => {
        try {
          await nativeCall(a.host, 'tkit.open', { page: p.id });
          say(t('opened', a.name), 'ok');
        } catch (e) {
          say(errText(e as KitError, a), 'err');
        }
      } }, h('span', { html: icon('external-link') }), h('span', { class: 'lbl' }, p.label)))));
  }

  // context "popup": nút chạy không cần giá trị (params rỗng) / runs without a value (empty params)
  const popActs = (hi.actions ?? []).filter((x) => x.contexts?.includes('popup'));
  if (popActs.length) {
    main.append(h('div', { class: 'sec' }, t('runInApp')));
    main.append(h('div', { class: 'rows' }, ...popActs.map((act) =>
      h('button', { class: 'row', 'data-popup': act.id, onclick: async () => {
        await runPopupAction(hi, act);
        window.close();
      } }, h('span', { html: icon(act.icon) }), h('span', { class: 'lbl' }, act.label),
        act.kind === 'action' ? h('span', { class: 'tag' }, t('kindAction')) : null))));
  }

  const pageActs = (hi.actions ?? []).filter((x) => x.contexts?.includes('page'));
  if (pageActs.length) {
    main.append(h('div', { class: 'sec' }, t('onThisPage')));
    main.append(h('div', { class: 'rows' }, ...pageActs.map((act) =>
      h('button', { class: 'row', 'data-action': act.id, onclick: async () => {
        await runAction(hi, act, await activeTabUrl());
        window.close();
      } }, h('span', { html: icon(act.icon) }), h('span', { class: 'lbl' }, act.label),
        act.kind === 'action' ? h('span', { class: 'tag' }, t('kindAction')) : null))));
  }
  main.append(note);
  const pageUrl = hi.page || a.page;
  main.append(h('div', { class: 'foot' },
    h('a', { href: pageUrl, onclick: (e: Event) => { e.preventDefault(); openTab(pageUrl); } }, t('productPage')),
    h('span', { class: 'muted' }, t('selectHint'))));
}

async function doRefresh(manual = false) {
  refreshBtn.disabled = true;
  refreshBtn.innerHTML = icon('rotate-cw', 'spin');
  if (!disc) main.replaceChildren(h('div', { class: 'busy' }, h('span', { html: icon('loader-circle', 'spin') }), t('checking')));
  try {
    const d = (await ext.runtime.sendMessage({ type: 'refresh' })) as Discovery;
    if (d && 'installed' in d) disc = d;
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.innerHTML = icon('rotate-cw');
  }
  if (disc && (view === 'list' || manual)) render(disc);
}

async function init() {
  await initI18n();
  document.getElementById('brand')!.innerHTML = extBrandHtml();
  refreshBtn.innerHTML = icon('rotate-cw');
  const settings = document.getElementById('settings')!;
  settings.innerHTML = icon('settings');
  settings.addEventListener('click', () => { void ext.runtime.openOptionsPage(); window.close(); });
  refreshBtn.addEventListener('click', () => void doRefresh(true));
  disc = await getDiscovery();
  if (disc) render(disc);
  // chưa có cache hoặc cache hỏi bằng ngôn ngữ khác → hỏi lại / no cache or other language → re-discover
  // cache cũ hơn 1 phút → hỏi lại ở nền (app vừa nối / vừa gỡ thì popup và menu chuột phải cập nhật theo)
  // cache older than a minute → re-discover (newly connected / removed apps update the popup and the context menu)
  if (!disc || (disc.lang && disc.lang !== (await getLang())) || Date.now() - (disc.at ?? 0) > 60_000) await doRefresh();
  // ?app=tnk mở thẳng khung app (dùng cho kiểm thử / ảnh chụp). / Deep link for tests & screenshots.
  const k = new URLSearchParams(location.search).get('app');
  const a = k ? appByKey(k) : undefined;
  if (a && disc?.installed[a.key]) showApp(a, disc.installed[a.key]);
}

void init();
