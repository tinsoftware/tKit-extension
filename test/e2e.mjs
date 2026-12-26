// Kiểm thử đầu-cuối: Playwright + Chromium nạp dist/chrome + chương trình nhận giả test/fake-host.py.
// End-to-end test: Playwright + Chromium loading dist/chrome + the fake native host.
//   npm run build && node test/e2e.mjs          (HEADED=1 → chạy có cửa sổ, cần xvfb-run / needs a display)
//   SHOTS=<thư mục> → nơi lưu ảnh chụp / screenshot folder
import { createRequire } from 'node:module';
import { execFileSync, execSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'dist', 'chrome');
const DEV_ID = 'nijjajgpikhdjfnophlofihfamkgcmfd';
const PROFILE = path.join(ROOT, 'test', '.profile');
const SHOTS = process.env.SHOTS || path.join(ROOT, 'test', 'shots');

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch { /* thử bản cài toàn máy / try the global install */ }
  const g = execSync('npm root -g').toString().trim();
  return require(path.join(g, 'playwright'));
}
const { chromium } = loadPlaywright();

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const p of ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'])
    if (existsSync(p)) return p;
  return undefined; // để Playwright tự chọn / let Playwright pick its bundled Chromium
}

let failed = 0;
async function step(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}\n     ${e?.stack?.split('\n').slice(0, 3).join('\n     ') ?? e}`);
  }
}

if (!existsSync(path.join(EXT, 'manifest.json'))) {
  console.error('Chưa build – chạy npm run build trước. / Build first: npm run build');
  process.exit(1);
}
rmSync(PROFILE, { recursive: true, force: true });
mkdirSync(PROFILE, { recursive: true });
mkdirSync(SHOTS, { recursive: true });
// Tệp khai báo host giả: thư mục người dùng + thư mục hồ sơ thử. / Fake host manifest: user dirs + test profile.
execFileSync('bash', [path.join(ROOT, 'test', 'install-fake-host.sh'), PROFILE], { stdio: 'ignore' });

const headed = !!process.env.HEADED;
const ctx = await chromium.launchPersistentContext(PROFILE, {
  executablePath: findChrome(),
  headless: !headed,
  locale: 'en-US',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-first-run', '--no-default-browser-check'],
});

let sw = ctx.serviceWorkers()[0];
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const base = `chrome-extension://${DEV_ID}`;

async function waitDiscovery() {
  for (let i = 0; i < 60; i++) {
    const d = await sw.evaluate(() => chrome.storage.local.get('discovery').then((r) => r.discovery ?? null));
    if (d && d.installed) return d;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Không thấy discovery / no discovery');
}

async function setStorage(obj) {
  await sw.evaluate((o) => chrome.storage.local.set(o), obj);
}

async function shot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

async function openPage(url, width, height, scheme) {
  const p = await ctx.newPage();
  await p.setViewportSize({ width, height });
  await p.emulateMedia({ colorScheme: scheme });
  await p.goto(url);
  return p;
}

const resultUrl = (req) => `${base}/result.html?${new URLSearchParams({ r: JSON.stringify(req) })}`;
let disc;

await step('ID extension cố định bằng "key" / extension ID pinned by key', async () => {
  assert.equal(new URL(sw.url()).host, DEV_ID);
});

await step('khám phá app: tNetKit đã cài qua host giả / discovery finds tNetKit', async () => {
  disc = await waitDiscovery();
  assert.equal(disc.installed.tnk?.version, '0.1.16', JSON.stringify(disc.errors));
  assert.ok(!disc.installed.tva, 'tVideoAuto không cài / not installed');
});

await step('menu chuột phải đã dựng / context menu built', async () => {
  // update() lỗi nếu mục không tồn tại / update() rejects for a missing item
  await sw.evaluate(() => chrome.contextMenus.update('act:tnk:tnk.ping', {}));
  await sw.evaluate(() => chrome.contextMenus.update('tkit', {}));
  const missing = await sw.evaluate(() => chrome.contextMenus.update('act:tva:tva.download', {}).then(() => false, () => true));
  assert.ok(missing);
});

for (const scheme of ['light', 'dark']) {
  await setStorage({ settings: { lang: 'vi', disabled: [] } });
  await step(`popup (${scheme}, vi): thấy tNetKit + phiên bản`, async () => {
    const p = await openPage(`${base}/popup.html`, 360, 520, scheme);
    const row = p.locator('button.app[data-key="tnk"]');
    await row.waitFor();
    await p.waitForFunction(() => !document.querySelector('#refresh').disabled); // hỏi lại bằng tiếng Việt / re-query in vi
    assert.match(await row.innerText(), /tNetKit/);
    assert.match(await row.innerText(), /v0\.1\.16/);
    assert.equal(await row.locator('.dot').count(), 1, 'chấm bản mới / update dot');
    await p.locator('button.app[data-key="tnk"] .st div').first().waitFor({ timeout: 5000 });
    assert.match(await row.innerText(), /17 thiết bị/);
    assert.match(await p.locator('.miss').innerText(), /tVideoAuto/);
    // màu chữ t theo nền / "t" colour follows the scheme
    const tColor = await row.locator('.b-t').evaluate((e) => getComputedStyle(e).color);
    assert.equal(tColor, scheme === 'dark' ? 'rgb(253, 224, 71)' : 'rgb(248, 113, 113)');
    const font = await row.locator('.brand').evaluate((e) => getComputedStyle(e).fontFamily);
    assert.match(font, /Chakra Petch/);
    assert.ok(await p.evaluate(() => document.fonts.check('700 15px "Chakra Petch"')), 'phông Chakra Petch nạp được');
    await shot(p, `popup-${scheme}`);
    await row.click();
    await p.locator('button.row[data-page="scan"]').waitFor();
    assert.match(await p.locator('main').innerText(), /Có bản mới 0\.1\.17/);
    assert.match(await p.locator('main').innerText(), /Quét mạng/);
    await p.locator('button.row[data-page="scan"]').click();
    await p.locator('.note.lv-ok').waitFor();
    await shot(p, `popup-app-${scheme}`);
    if (scheme === 'light') {
      // hành động "page" → mở cửa sổ result.html / a page action opens the result window
      const [win] = await Promise.all([ctx.waitForEvent('page'), p.locator('button.row[data-action="tnk.whois"]').click()]);
      await win.waitForLoadState();
      assert.match(win.url(), /result\.html\?r=/);
      assert.match(decodeURIComponent(win.url()), /"method":"tnk.whois"/);
      await win.close();
    }
    if (!p.isClosed()) await p.close();
  });

  await step(`result.html tnk.ping (${scheme}): tiến độ + bảng + nút`, async () => {
    const p = await openPage(resultUrl({ app: 'tnk', method: 'tnk.ping', params: { value: '192.168.1.1' }, label: 'Ping' }), 520, 640, scheme);
    await p.locator('.bar').waitFor();
    await p.locator('h2', { hasText: 'Ping 192.168.1.1' }).waitFor({ timeout: 10000 });
    const txt = await p.locator('main').innerText();
    assert.match(txt, /4\/4 trả lời/);
    assert.match(txt, /Routerboard\.com/);
    assert.match(txt, /seq=4/);
    assert.equal(await p.locator('.card.lv-ok').count(), 1);
    await shot(p, `result-ping-${scheme}`);
    await p.locator('button', { hasText: 'Mở trong tNetKit' }).click();
    await p.locator('.toast.lv-ok').waitFor();
    await p.close();
  });

  await step(`result.html tnk.ports (${scheme}): lỗi pro → KÍCH HOẠT PRO`, async () => {
    const p = await openPage(resultUrl({ app: 'tnk', method: 'tnk.ports', params: { value: '192.168.1.1' }, label: 'Quét cổng nhanh' }), 520, 640, scheme);
    const btn = p.locator('button.primary', { hasText: 'KÍCH HOẠT PRO' });
    await btn.waitFor({ timeout: 10000 });
    await shot(p, `result-pro-${scheme}`);
    await btn.click();
    await p.locator('.toast.lv-ok').waitFor();
    await p.close();
  });
}

await step('result.html: giá trị không khớp match → báo, không gọi app', async () => {
  const p = await openPage(resultUrl({ app: 'tnk', method: 'tnk.vendor', params: {}, label: 'Tra MAC', bad: 'xin chào', match: 'mac' }), 520, 640, 'light');
  await p.locator('h2', { hasText: 'Giá trị không phù hợp' }).waitFor();
  assert.match(await p.locator('main').innerText(), /một địa chỉ MAC/);
  await p.close();
});

await step('result.html: app chưa cài → hướng dẫn kết nối', async () => {
  const p = await openPage(resultUrl({ app: 'tva', method: 'tva.download', params: { value: 'https://x.y/v.mp4' } }), 520, 640, 'dark');
  await p.locator('h2', { hasText: 'Chưa kết nối' }).waitFor({ timeout: 10000 });
  assert.match(await p.locator('main').innerText(), /Ứng dụng liên kết/);
  await shot(p, 'result-notconnected-dark');
  await p.close();
});

await step('popup English + empty state / tiếng Anh + chưa có app', async () => {
  await setStorage({ settings: { lang: 'en', disabled: [] } });
  let p = await openPage(`${base}/popup.html`, 360, 520, 'light');
  await p.locator('button.app[data-key="tnk"]').waitFor();
  assert.match(await p.locator('main').innerText(), /installed apps/i);
  await shot(p, 'popup-en-light');
  await p.close();
  const saved = (await sw.evaluate(() => chrome.storage.local.get('discovery'))).discovery;
  await setStorage({ settings: { lang: 'vi', disabled: [] }, discovery: { installed: {}, errors: {}, at: Date.now() } });
  for (const scheme of ['light', 'dark']) {
    p = await openPage(`${base}/popup.html`, 360, 520, scheme);
    await p.locator('.intro').waitFor();
    assert.match(await p.locator('.intro').innerText(), /KẾT NỐI TRÌNH DUYỆT/);
    await shot(p, `popup-empty-${scheme}`);
    await p.close();
  }
  await setStorage({ discovery: saved });
});

await step('popup: LÀM MỚI gọi lại hello / refresh re-runs discovery', async () => {
  const p = await openPage(`${base}/popup.html`, 360, 520, 'light');
  await p.locator('button.app[data-key="tnk"]').waitFor();
  const before = (await sw.evaluate(() => chrome.storage.local.get('discovery'))).discovery.at;
  await p.locator('#refresh').click();
  await p.waitForFunction(() => !document.querySelector('#refresh').disabled);
  const after = (await sw.evaluate(() => chrome.storage.local.get('discovery'))).discovery.at;
  assert.ok(after > before);
  await p.close();
});

await step('options: kiểm tra kết nối từng app', async () => {
  await setStorage({ settings: { lang: 'vi', disabled: [] } });
  const p = await openPage(`${base}/options.html`, 900, 900, 'light');
  await p.locator('#testAll').click();
  await p.locator('.app[data-key="tnk"] .state.lv-ok').waitFor({ timeout: 10000 });
  await p.locator('.app[data-key="tva"] .state.lv-err').waitFor({ timeout: 10000 });
  assert.match(await p.locator('.app[data-key="tva"] .state').innerText(), /Chưa kết nối – mở app › Cài đặt › Ứng dụng liên kết › Kết nối trình duyệt/);
  await shot(p, 'options-light');
  // tắt tNetKit khỏi menu → mục menu biến mất / disabling removes the menu entry
  await p.locator('.app[data-key="tnk"] input[type=checkbox]').uncheck();
  await p.waitForTimeout(400);
  const gone = await sw.evaluate(() => chrome.contextMenus.update('act:tnk:tnk.ping', {}).then(() => false, () => true));
  assert.ok(gone, 'mục menu phải mất / menu item should be gone');
  await p.locator('.app[data-key="tnk"] input[type=checkbox]').check();
  await p.close();
});

await ctx.close();
rmSync(PROFILE, { recursive: true, force: true });
console.log(failed ? `\n${failed} bước lỗi / step(s) failed` : `\nTất cả đạt / all passed · ảnh / shots: ${SHOTS}`);
process.exit(failed ? 1 : 0);
