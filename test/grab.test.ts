// Kiểm thử src/grab.ts – nhận trang / link bài TikTok. / Tests for TikTok page detection.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTikTokUrl, isTikTokVideoUrl, pageMedia } from '../src/grab.ts';

test('trang TikTok / TikTok pages', () => {
  assert.ok(isTikTokUrl('https://www.tiktok.com/foryou'));
  assert.ok(isTikTokUrl('https://tiktok.com/@a'));
  assert.ok(!isTikTokUrl('https://tiktok.com.evil.example/x'));
  assert.ok(!isTikTokUrl('https://example.com/?u=tiktok.com'));
  assert.ok(!isTikTokUrl(undefined));
  assert.ok(!isTikTokUrl('không phải link'));
});

test('link bài TikTok / TikTok post links', () => {
  assert.ok(isTikTokVideoUrl('https://www.tiktok.com/@cohai/video/7722869887353294098?lang=vi-VN'));
  assert.ok(!isTikTokVideoUrl('https://www.tiktok.com/@cohai'));
  assert.ok(!isTikTokVideoUrl('https://evil.example/@a/video/7722869887353294098'));
});

test('pageMedia tự chứa (chạy trong trang) / self-contained for executeScript', () => {
  // executeScript tuần tự hoá hàm – không được tham chiếu biến / import ngoài / no outer references
  const src = pageMedia.toString();
  assert.ok(!/isTikTok|import|require/.test(src), src);
});
