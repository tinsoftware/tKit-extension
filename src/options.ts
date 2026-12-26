// Trang tuỳ chọn: ngôn ngữ, bật / tắt app trong menu, kiểm tra kết nối từng app.
// Options page: language, per-app menu toggle, per-app connection test.
import { ext, getSettings, saveSettings, type LangSetting } from './ext';
import { KIT_APPS, type KitApp } from './apps';
import { nativeCall, KitError, isNotConnected, type Hello } from './native';
import { icon } from './icons';
import { initI18n, t, applyI18n } from './i18n';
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
      state.className = 'state lv-ok';
      state.replaceChildren(h('span', { html: icon('circle-check', 'sm') }),
        h('span', {}, t('connected', hi.version ?? '?') + (hi.update ? ` · ${t('updateAvailable', hi.update)}` : '')));
    } catch (e) {
      const ke = e as KitError;
      state.className = 'state lv-err';
      const detail = ke.code === 'native' ? (isNotConnected(ke) ? t('notConnectedHint') : `${t('notConnectedHint')} – ${ke.message}`) : `${ke.message} (${ke.code})`;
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
    // chữ trên menu là chữ app trả về → hỏi lại app bằng ngôn ngữ mới / menu labels come from apps → re-query
    await ext.runtime.sendMessage({ type: 'refresh' }).catch(() => undefined);
  });
  renderApps(s.disabled);
  setTestAll();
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
