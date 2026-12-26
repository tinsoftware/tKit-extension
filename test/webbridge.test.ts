// Kiểm thử src/webbridge.ts – origin được phép + danh sách lệnh dành cho web. / Allowed origins + web command list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originAllowed, originMatches, checkWebRequest, WEB_METHODS } from '../src/webbridge.ts';

const PROD = ['https://tnetkit.tinsoftware.net/*'];
const DEV = [...PROD, 'http://localhost/*', 'http://127.0.0.1/*'];

test('origin khớp mẫu externally_connectable / origin vs match patterns', () => {
  assert.ok(originAllowed('https://tnetkit.tinsoftware.net', PROD));
  assert.ok(!originAllowed('http://tnetkit.tinsoftware.net', PROD));
  assert.ok(!originAllowed('https://evil-tnetkit.tinsoftware.net', PROD));
  assert.ok(!originAllowed('https://tnetkit.tinsoftware.net.evil.com', PROD));
  assert.ok(!originAllowed('http://localhost:8787', PROD), 'bản cửa hàng không có localhost / store build has no localhost');
  assert.ok(originAllowed('http://localhost:8787', DEV), 'không ghi cổng = mọi cổng / any port');
  assert.ok(originAllowed('http://127.0.0.1:5173', DEV));
  assert.ok(!originAllowed('https://localhost', DEV));
  assert.ok(!originAllowed(undefined, DEV));
  assert.ok(!originAllowed('null', DEV));
  assert.ok(!originAllowed('https://tnetkit.tinsoftware.net/path', PROD), 'phải là origin thuần / bare origin only');
  assert.ok(originMatches('https://a.tinsoftware.net', 'https://*.tinsoftware.net/*'));
  assert.ok(originMatches('https://tinsoftware.net', 'https://*.tinsoftware.net/*'));
  assert.ok(!originMatches('https://xtinsoftware.net', 'https://*.tinsoftware.net/*'));
});

test('chỉ lệnh dành cho web / web command allow-list', () => {
  assert.deepEqual([...WEB_METHODS.tnk].sort(), ['tkit.hello', 'tnk.local', 'tnk.ping', 'tnk.scan']);
  for (const m of WEB_METHODS.tnk) assert.equal(checkWebRequest({ type: 'tkit', app: 'tnk', method: m, params: {} }), null, m);
  for (const m of ['tkit.open', 'tnk.ports', 'tnk.whois', 'tkit.status'])
    assert.equal(checkWebRequest({ type: 'tkit', app: 'tnk', method: m })?.code, 'forbidden', m);
  assert.equal(checkWebRequest({ type: 'tkit', app: 'tfa', method: 'tfa.open' })?.code, 'forbidden');
  assert.equal(checkWebRequest({ type: 'tkit', app: 'tva', method: 'tkit.hello' })?.code, 'forbidden');
  assert.equal(checkWebRequest({ type: 'tkit', app: '__proto__', method: 'x' })?.code, 'forbidden');
  assert.equal(checkWebRequest({ type: 'tkit', app: 'constructor', method: 'x' })?.code, 'forbidden');
  assert.equal(checkWebRequest({ type: 'x' })?.code, 'bad_params');
  assert.equal(checkWebRequest(null)?.code, 'bad_params');
  assert.equal(checkWebRequest({ type: 'tkit', app: 'tnk', method: 'tnk.scan', params: [] })?.code, 'bad_params');
  assert.equal(checkWebRequest({ type: 'tkit', app: 'tnk', method: 'tnk.scan', params: { value: 'x'.repeat(3000) } })?.code, 'bad_params');
});
