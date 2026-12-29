// Trang kết quả: gọi app (connectNative, có tiến độ), hiển thị theo PROTOCOL mục 4.
// Result page: calls the app (connectNative with progress) and renders per PROTOCOL §4.
import { ext } from './ext';
import { appByKey, type KitApp } from './apps';
import { nativeCall, nativeStream, KitError, type KitResult, type Level, type Progress, type ResultButton } from './native';
import { icon } from './icons';
import { initI18n, t } from './i18n';
import { brandHtml, h, TINSOFTWARE_HTML, type ResultRequest } from './ui';

const main = document.getElementById('main')!;
const LV_ICON: Record<Level, string> = { ok: 'circle-check', warn: 'triangle-alert', err: 'circle-x', info: 'info' };
const lvOf = (l: unknown): Level => (['ok', 'warn', 'err', 'info'].includes(l as string) ? (l as Level) : 'info');

let app: KitApp;

function parseReq(): ResultRequest | null {
  try {
    const r = JSON.parse(new URLSearchParams(location.search).get('r') ?? '');
    return r && typeof r.app === 'string' && typeof r.method === 'string' ? r : null;
  } catch {
    return null;
  }
}

function card(level: Level, ...kids: (Node | null)[]) {
  return h('section', { class: `card lv-${level}` }, ...kids);
}

function summary(level: Level, text: string) {
  return h('div', { class: `summary lv-${level}` }, h('span', { html: icon(LV_ICON[level]) }), h('span', {}, text));
}

function copyBtn(text: string) {
  const b = h('button', { class: 'btn', html: `${icon('copy', 'sm')}<span>${t('copy')}</span>` });
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); b.lastElementChild!.textContent = t('copied'); } catch { /* bỏ qua */ }
  });
  return b;
}

function renderResult(r: KitResult) {
  const level = lvOf(r.level);
  const kids: (Node | null)[] = [];
  if (r.title) kids.push(h('h2', {}, r.title));
  if (r.summary) kids.push(summary(level, r.summary));
  if (Array.isArray(r.rows) && r.rows.length) {
    kids.push(h('table', {}, h('tbody', {}, ...r.rows.map((row) => h('tr', {}, h('td', {}, String(row?.[0] ?? '')), h('td', {}, String(row?.[1] ?? '')))))));
  }
  const tb = r.table;
  if (tb && Array.isArray(tb.cols) && Array.isArray(tb.rows)) {
    // bảng nhiều cột (PROTOCOL mục 4 – table) / multi-column table
    const cell = (v: unknown) => (v === null || v === undefined ? '' : String(v));
    kids.push(h('div', { class: 'grid-wrap' }, h('table', { class: 'grid' },
      h('thead', {}, h('tr', {}, ...tb.cols.map((c) => h('th', {}, cell(c))))),
      h('tbody', {}, ...tb.rows.map((row) => h('tr', {}, ...tb.cols.map((_, i) => h('td', {}, cell(Array.isArray(row) ? row[i] : '')))))))));
  }
  if (r.text) kids.push(h('pre', {}, r.text));
  if (!kids.length) kids.push(summary(level, r.ok ? t('done') : JSON.stringify(r)));
  const btns = h('div', { class: 'btns' });
  for (const b of Array.isArray(r.buttons) ? r.buttons : []) btns.append(actionButton(b));
  const tableText = tb && Array.isArray(tb.cols) && Array.isArray(tb.rows)
    ? [tb.cols.join('\t'), ...tb.rows.map((x) => (Array.isArray(x) ? x : []).map((v) => v ?? '').join('\t'))].join('\n') : '';
  const copyText = [r.title, r.summary, ...(r.rows ?? []).map((x) => `${x[0]}: ${x[1]}`), tableText, r.text].filter(Boolean).join('\n');
  if (copyText) btns.append(copyBtn(copyText));
  kids.push(btns);
  main.replaceChildren(card(level, ...kids));
}

function toast(text: string, lv: Level) {
  const old = main.querySelector('.toast');
  old?.remove();
  main.append(h('div', { class: `toast lv-${lv}` }, text));
}

function actionButton(b: ResultButton, primary = false) {
  const btn = h('button', { class: primary ? 'btn primary' : 'btn' }, b.label);
  btn.addEventListener('click', async () => {
    if (b.method === 'tkit.open') {
      btn.disabled = true;
      try {
        await nativeCall(app.host, 'tkit.open', b.params ?? {});
        toast(t('opened', app.name), 'ok');
      } catch (e) {
        toast(errMessage(e as KitError), 'err');
      } finally {
        btn.disabled = false;
      }
    } else {
      void run(b.method, b.params ?? {}, b.label);
    }
  });
  return btn;
}

function errMessage(e: KitError): string {
  if (e.code === 'native') return `${t('notConnectedHint')} (${e.message})`;
  if (e.code === 'timeout') return t('err_timeout');
  return e.message ? `${e.message} (${e.code})` : e.code;
}

function renderError(e: KitError) {
  if (e.code === 'pro') {
    main.replaceChildren(card('warn',
      h('h2', {}, t('needProTitle')),
      summary('warn', e.message || t('needPro')),
      h('div', { class: 'btns' }, actionButton({ label: t('activatePro'), method: 'tkit.open', params: { page: 'license' } }, true))));
    return;
  }
  const kids: (Node | null)[] = [h('h2', {}, t(e.code === 'native' ? 'notConnectedTitle' : 'errorTitle'))];
  if (e.code === 'native') {
    kids.push(summary('err', t('notConnectedHint')), h('pre', {}, e.message));
    kids.push(h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => void ext.tabs.create({ url: app.page }) }, t('openAppPage', app.name)),
      h('button', { class: 'btn', onclick: () => void ext.runtime.openOptionsPage() }, t('options'))));
  } else {
    const key = `err_${e.code}`;
    const known = t(key) !== key ? t(key) : '';
    kids.push(summary('err', e.message || known || e.code));
    if (known && e.message) kids.push(h('div', { class: 'muted small' }, known));
    kids.push(h('div', { class: 'muted small num' }, `code: ${e.code}`));
  }
  main.replaceChildren(card('err', ...kids));
}

async function run(method: string, params: Record<string, unknown>, label?: string) {
  document.getElementById('label')!.textContent = [label, typeof params.value === 'string' ? params.value : ''].filter(Boolean).join(' · ');
  const bar = h('div', { class: 'bar ind' }, h('i'));
  const txt = h('span', {}, t('running'));
  const cnt = h('span', { class: 'num muted' });
  main.replaceChildren(card('info', h('div', { class: 'prog' }, h('div', { class: 'row' }, txt, cnt), bar)));
  const onProgress = (p: Progress) => {
    if (p.text) txt.textContent = p.text;
    if (typeof p.total === 'number' && p.total > 0 && typeof p.done === 'number') {
      bar.classList.remove('ind');
      (bar.firstElementChild as HTMLElement).style.width = `${Math.min(100, Math.round((p.done / p.total) * 100))}%`;
      cnt.textContent = `${p.done}/${p.total}`;
    }
  };
  try {
    const r = await nativeStream<KitResult>(app.host, method, params, onProgress);
    renderResult(r ?? {});
  } catch (e) {
    renderError(e instanceof KitError ? e : new KitError('internal', String(e)));
  }
}

async function init() {
  await initI18n();
  document.getElementById('byline')!.innerHTML = `tKit · ${TINSOFTWARE_HTML}`;
  document.getElementById('close')!.addEventListener('click', () => window.close());
  const req = parseReq();
  const a = req ? appByKey(req.app) : undefined;
  if (!req || !a) {
    main.replaceChildren(card('err', h('h2', {}, t('errorTitle')), summary('err', 'Bad request')));
    return;
  }
  app = a;
  (document.getElementById('logo') as HTMLImageElement).src = a.logo;
  document.getElementById('appname')!.innerHTML = brandHtml(a.name);
  document.title = `${a.name} • ${req.label ?? req.method}`;
  if (req.bad !== undefined) {
    document.getElementById('label')!.textContent = req.label ?? req.method;
    main.replaceChildren(card('warn',
      h('h2', {}, t('badValueTitle')),
      summary('warn', t('badValue', req.label ?? req.method, t(`match_${req.match ?? 'any'}`))),
      req.bad ? h('pre', {}, req.bad) : null));
    return;
  }
  await run(req.method, req.params ?? {}, req.label);
}

void init();
