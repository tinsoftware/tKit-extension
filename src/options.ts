// Trang tuỳ chọn: ngôn ngữ, bật / tắt app trong menu, kiểm tra kết nối từng app.
// Options page: language, per-app menu toggle, per-app connection test.
import { ext, getSettings, saveSettings, type LangSetting } from './ext';
import { KIT_APPS, type KitApp } from './apps';
import { nativeCall, KitError, isNotConnected, type Hello } from './native';
import { icon } from './icons';
import { initI18n, t, applyI18n, uiLang } from './i18n';
import type { WebPerms } from './webbridge';
import { brandHtml, extBrandHtml, h, TINSOFTWARE_HTML } from './ui';

const tests = new Map<string, () => Promise<void>>();

function renderApps(disabled: string[]) {
  const box = document.getElementById('apps')!;
  box.replaceChildren();
  tests.clear();
  for (const a of KIT_APPS) box.append(appRow(a, !disabled.includes(a.key)));
}

function appRow(a: KitApp, enabled: boolean): HTMLElement {
  const state = h('div', { class: 'state muted' }, t('notTested'));
  const cb = h('input', { type: 'checkbox' }) as HTMLInputElement;
  cb.checked = enabled;
  cb.addEventListener('change', async () => {
    const s = await getSettings();
    const set = new Set(s.disabled);
    if (cb.checked) set.delete(a.key); else set.add(a.key);
    await saveSettings({ disabled: [...set] });
    await ext.runtime.sendMessage({ type: 'menus' }).catch(() => undefined);
  });
  const test = async () => {
    state.className = 'state muted';
    state.innerHTML = `${icon('loader-circle', 'sm spin')}<span>${t('checking')}</span>`;
    try {
      const hi = await nativeCall<Hello>(a.host, 'tkit.hello', {}, 8000);
      // app vừa nối mà danh sách đã lưu chưa có → làm mới để dựng menu chuột phải
      // app connected but missing from the cached list → refresh so the context menu is rebuilt
      const cached = ((await ext.storage.local.get('discovery')).discovery as { installed?: Record<string, unknown> } | undefined)?.installed;
      if (!cached?.[a.key]) void ext.runtime.sendMessage({ type: 'refresh' }).catch(() => undefined);
      state.className = 'state lv-ok';
      state.replaceChildren(h('span', { html: icon('circle-check', 'sm') }),
        h('span', {}, t('connected', hi.version ?? '?') + (hi.update ? ` · ${t('updateAvailable', hi.update)}` : '')));
    } catch (e) {
      const ke = e as KitError;
      state.className = 'state lv-err';
      const detail = ke.code === 'native' ? (isNotConnected(ke) ? t('notConnectedHint') : `${t('notConnectedHint')} – ${ke.message}`)
        : ke.code === 'timeout' ? t('err_timeout') : `${ke.message} (${ke.code})`;
      state.replaceChildren(h('span', { html: icon('circle-x', 'sm') }), h('span', {}, detail));
    }
  };
  tests.set(a.key, test);
  return h('div', { class: 'app', 'data-key': a.key },
    h('img', { src: a.logo, alt: '' }),
    h('div', { class: 'name', html: brandHtml(a.name) }),
    h('label', { class: 'switch' }, cb, h('span', {}, t('showInMenu'))),
    h('button', { class: 'btn', onclick: () => void test() }, h('span', { html: icon('plug', 'sm') }), t('testConnection')),
    state);
}

/** Danh sách trang web đã cho phép / từ chối (cầu nối bản web) + Thu hồi. / Allowed / denied websites + revoke. */
async function renderWeb() {
  const box = document.getElementById('web')!;
  const perms = ((await ext.storage.local.get('webPerms')).webPerms ?? {}) as WebPerms;
  const list = Object.entries(perms).sort((a, b) => b[1].at - a[1].at);
  if (!list.length) {
    box.replaceChildren(h('div', { class: 'muted small empty' }, t('webNone')));
    return;
  }
  const when = (at: number) => new Date(at).toLocaleString(uiLang === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });
  box.replaceChildren(...list.map(([origin, p]) =>
    h('div', { class: 'site', 'data-origin': origin },
      h('span', { class: p.allow ? 'lv-ok' : 'lv-err', html: icon(p.allow ? 'circle-check' : 'circle-x', 'sm') }),
      h('div', {},
        h('div', { class: 'o num' }, origin),
        h('div', { class: 'muted small' }, t(p.allow ? 'webAllowed' : 'webDenied', when(p.at)))),
      h('button', { class: 'btn', onclick: async () => {
        await ext.runtime.sendMessage({ type: 'web-revoke', origin });
        await renderWeb();
      } }, t(p.allow ? 'webRevoke' : 'webForget')))));
}

async function init() {
  await initI18n();
  document.getElementById('brand')!.innerHTML = extBrandHtml();
  document.getElementById('foot')!.innerHTML = `tKit · ${TINSOFTWARE_HTML} · <a href="https://tinsoftware.net" target="_blank" rel="noopener">tinsoftware.net</a>`;
  const s = await getSettings();
  const sel = document.getElementById('lang') as HTMLSelectElement;
  sel.value = s.lang;
  sel.addEventListener('change', async () => {
    await saveSettings({ lang: sel.value as LangSetting });
    await initI18n();
    applyI18n();
    renderApps((await getSettings()).disabled);
    setTestAll();
    await renderWeb();
    // chữ trên menu là chữ app trả về → hỏi lại app bằng ngôn ngữ mới / menu labels come from apps → re-query
    await ext.runtime.sendMessage({ type: 'refresh' }).catch(() => undefined);
  });
  renderApps(s.disabled);
  setTestAll();
  await renderWeb();
  // trang khác cho phép / thu hồi → cập nhật / refresh when permissions change elsewhere
  ext.storage.onChanged.addListener((ch) => { if (ch.webPerms) void renderWeb(); });
}

function setTestAll() {
  const b = document.getElementById('testAll') as HTMLButtonElement;
  b.innerHTML = `${icon('plug', 'sm')}<span>${t('testAll')}</span>`;
  b.onclick = async () => {
    b.disabled = true;
    await Promise.all([...tests.values()].map((f) => f()));
    b.disabled = false;
  };
}

void init();
