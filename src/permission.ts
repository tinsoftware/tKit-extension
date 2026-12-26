// Cửa sổ xin phép cầu nối bản web: "Cho phép <origin> dùng tNetKit trên máy này?" – CHO PHÉP / TỪ CHỐI.
// Web bridge permission prompt: "Allow <origin> to use tNetKit on this computer?" – ALLOW / DENY.
import { ext } from './ext';
import { icon } from './icons';
import { initI18n, t } from './i18n';
import { extBrandHtml } from './ui';

async function answer(origin: string, allow: boolean) {
  const msg = document.getElementById('msg')!;
  document.querySelectorAll<HTMLButtonElement>('footer button').forEach((b) => (b.disabled = true));
  try {
    await ext.runtime.sendMessage({ type: 'web-perm', origin, allow });
    msg.className = 'msg lv-ok';
    msg.textContent = t('permDone');
    msg.hidden = false;
    setTimeout(() => window.close(), 250);
  } catch (e) {
    msg.className = 'msg lv-err';
    msg.textContent = String(e);
    msg.hidden = false;
  }
}

async function init() {
  await initI18n();
  document.getElementById('brand')!.innerHTML = extBrandHtml();
  document.querySelectorAll<HTMLElement>('[data-ic]').forEach((e) => (e.innerHTML = icon(e.dataset.ic, 'sm')));
  const origin = new URLSearchParams(location.search).get('origin') ?? '';
  let ok = false;
  try {
    ok = !!origin && new URL(origin).origin === origin;
  } catch {
    ok = false;
  }
  if (!ok) {
    document.getElementById('title')!.textContent = t('permBad');
    document.querySelectorAll<HTMLButtonElement>('footer button').forEach((b) => (b.disabled = true));
    return;
  }
  document.title = `tKit tinsoftware • ${origin}`;
  document.getElementById('title')!.textContent = t('permTitle');
  document.getElementById('origin')!.textContent = origin;
  document.getElementById('question')!.textContent = t('permQuestion', origin);
  document.getElementById('allow')!.addEventListener('click', () => void answer(origin, true));
  document.getElementById('deny')!.addEventListener('click', () => void answer(origin, false));
  (document.getElementById('allow') as HTMLButtonElement).focus();
}

void init();
