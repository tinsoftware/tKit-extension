// Build: esbuild gói TypeScript → dist/chrome (Chrome/Edge/Brave/Cốc Cốc) + dist/firefox.
// Build: bundle TypeScript with esbuild → dist/chrome (Chrome/Edge/Brave/Cốc Cốc) and dist/firefox.
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const watch = process.argv.includes('--watch');
// --store: bản nộp cửa hàng, bỏ trường key (cửa hàng tự cấp ID) / store build without the dev key
const store = process.argv.includes('--store');
const ENTRIES = ['background', 'popup', 'result', 'options', 'permission', 'fxbridge'];
const STATIC = ['popup.html', 'result.html', 'options.html', 'permission.html', 'common.css', 'popup.css', 'result.css', 'options.css', 'permission.css', '_locales', 'fonts', 'icons'];
// Khoá công khai cố định ID bản dev (nijjajgpikhdjfnophlofihfamkgcmfd) – chỉ Chrome. / Pins the dev ID – Chrome only.
const DEV_KEY = (await readFile(path.join(ROOT, 'scripts', 'dev-key.b64'), 'utf8')).trim();
const GECKO_ID = 'tkit@tinsoftware.net';

const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
const base = JSON.parse(await readFile(path.join(SRC, 'manifest.json'), 'utf8'));
base.version = pkg.version;

// Cầu nối bản web (PROTOCOL mục 7): chỉ tnetkit.tinsoftware.net; bản dev thêm localhost / 127.0.0.1 để thử.
// Web bridge: only tnetkit.tinsoftware.net; dev builds add localhost / 127.0.0.1 for testing.
const WEB_ORIGINS = ['https://tnetkit.tinsoftware.net/*'];
const DEV_WEB_ORIGINS = ['http://localhost/*', 'http://127.0.0.1/*'];

function chromeManifest() {
  const externally_connectable = { matches: store ? [...WEB_ORIGINS] : [...WEB_ORIGINS, ...DEV_WEB_ORIGINS] };
  return store ? { ...base, externally_connectable } : { ...base, key: DEV_KEY, externally_connectable };
}

function firefoxManifest() {
  const m = structuredClone(base);
  delete m.minimum_chrome_version;
  // Firefox MV3: trang nền (event page) thay service worker. / Firefox MV3: event page instead of a service worker.
  m.background = { scripts: ['background.js'] };
  m.browser_specific_settings = { gecko: { id: GECKO_ID, strict_min_version: '115.0' } };
  // Firefox chưa hỗ trợ externally_connectable → cầu nối bản web qua content script fxbridge.js, CHỈ trên đúng các trang của
  // cầu nối (cùng danh sách với Chromium). / No externally_connectable in Firefox → bridge content script on the same pages only.
  m.content_scripts = [{ matches: store ? [...WEB_ORIGINS] : [...WEB_ORIGINS, ...DEV_WEB_ORIGINS], js: ['fxbridge.js'], run_at: 'document_start' }];
  return m;
}

async function bundle(outdir) {
  await build({
    entryPoints: ENTRIES.map((e) => path.join(SRC, `${e}.ts`)),
    outdir,
    bundle: true,
    format: 'iife',
    target: ['chrome116', 'firefox115'],
    loader: { '.svg': 'text' },
    legalComments: 'none',
    minify: false,
    sourcemap: false,
    logLevel: 'warning',
  });
}

async function one(name, manifest) {
  const out = path.join(DIST, name);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await bundle(out);
  for (const f of STATIC) await cp(path.join(SRC, f), path.join(out, f), { recursive: true });
  await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`✓ dist/${name}`);
}

if (!existsSync(path.join(SRC, 'icons', 'tkit-128.png'))) {
  console.error('Thiếu icons – chạy: npm run icons  /  Missing icons – run: npm run icons');
  process.exit(1);
}
await one('chrome', chromeManifest());
await one('firefox', firefoxManifest());
if (watch) console.log('(watch chưa hỗ trợ – chạy lại npm run build / watch not supported, re-run build)');
