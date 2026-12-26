// Kiểm thử src/menu.ts – giá trị gửi cho app khi bấm menu chuột phải. / Tests for context-menu value picking.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickValue, usableSrc, MENU_CONTEXTS } from '../src/menu.ts';

const page = 'https://www.example.com/watch?v=1';

test('popup không phải context menu / popup is not a menu context', () => {
  assert.ok(!(MENU_CONTEXTS as readonly string[]).includes('popup'));
});

test('selection → chữ đã chọn / selected text', () => {
  assert.equal(pickValue({ selectionText: '192.168.1.1', pageUrl: page }, ['selection', 'page']), '192.168.1.1');
  // action không có selection → bỏ qua chữ chọn / ignored if the action lacks "selection"
  assert.equal(pickValue({ selectionText: 'x', pageUrl: page }, ['page']), page);
});

test('link → linkUrl', () => {
  assert.equal(pickValue({ linkUrl: 'https://cdn.x/v.mp4', pageUrl: page }, ['link', 'video', 'page']), 'https://cdn.x/v.mp4');
  assert.equal(pickValue({ linkUrl: 'https://a/b', pageUrl: page }, ['page']), page);
});

test('video → srcUrl; không có src dùng được → pageUrl / falls back to the page URL', () => {
  assert.equal(pickValue({ mediaType: 'video', srcUrl: 'https://cdn.x/v.mp4', pageUrl: page }, ['video']), 'https://cdn.x/v.mp4');
  assert.equal(pickValue({ mediaType: 'video', pageUrl: page }, ['video']), page);
  assert.equal(pickValue({ mediaType: 'video', srcUrl: 'blob:https://www.example.com/9f0c', pageUrl: page }, ['video']), page);
  assert.equal(pickValue({ mediaType: 'image', srcUrl: 'https://x/a.png', pageUrl: page }, ['video', 'page']), page);
  assert.equal(usableSrc('mediastream:abc'), undefined);
  assert.equal(usableSrc('https://x/a.mp4'), 'https://x/a.mp4');
});

test('page → pageUrl', () => {
  assert.equal(pickValue({ pageUrl: page }, ['page']), page);
});
