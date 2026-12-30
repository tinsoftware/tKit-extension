// Kiểm thử src/match.ts (node:test, Node ≥ 22.18 tự bỏ kiểu TypeScript).
// Tests for src/match.ts (node:test; Node ≥ 22.18 strips TS types natively).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchValue, isIPv4, isIPv6, isHostname, findMac } from '../src/match.ts';

const ok = (kind: string, raw: string, value: string) => assert.deepEqual(matchValue(kind, raw), { ok: true, value }, `${kind} ${raw}`);
const no = (kind: string, raw: string) => assert.equal(matchValue(kind, raw).ok, false, `${kind} ${raw} phải bị từ chối`);

test('IPv4', () => {
  assert.ok(isIPv4('192.168.1.1'));
  assert.ok(isIPv4('0.0.0.0'));
  assert.ok(!isIPv4('256.1.1.1'));
  assert.ok(!isIPv4('01.2.3.4'));
  assert.ok(!isIPv4('1.2.3'));
});

test('IPv6', () => {
  for (const s of ['::1', 'fe80::1', '2001:db8::8a2e:370:7334', '2001:0db8:0000:0000:0000:ff00:0042:8329', '::ffff:192.168.1.1', '[::1]', 'fe80::1%eth0', '::'])
    assert.ok(isIPv6(s), s);
  for (const s of ['1::2::3', '12345::1', 'abc', '1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7', '::ffff:300.1.1.1'])
    assert.ok(!isIPv6(s), s);
});

test('tên miền / hostname', () => {
  assert.ok(isHostname('tinsoftware.net'));
  assert.ok(isHostname('a-b.example.co.uk'));
  assert.ok(isHostname('bücher.de'));
  assert.ok(isHostname('router'));
  assert.ok(!isHostname('router', false));
  assert.ok(!isHostname('-bad.com'));
  assert.ok(!isHostname('exa mple.com'));
  assert.ok(!isHostname('example.123'));
});

test('MAC', () => {
  assert.equal(findMac('MAC: 00-1a-2B-3c-4D-5e trên cổng 3'), '00:1A:2B:3C:4D:5E');
  assert.equal(findMac('aa:bb:cc:dd:ee:ff'), 'AA:BB:CC:DD:EE:FF');
  assert.equal(findMac('001a.2b3c.4d5e'), '00:1A:2B:3C:4D:5E');
  assert.equal(findMac('001A2B3C4D5E'), '00:1A:2B:3C:4D:5E');
  assert.equal(findMac('0912345678901'), null);
  assert.equal(findMac('aa:bb-cc:dd:ee:ff'), null); // trộn dấu ngăn / mixed separators
  assert.equal(findMac('không có'), null);
});

test('matchValue: ip', () => {
  ok('ip', ' 192.168.1.1 ', '192.168.1.1');
  ok('ip', 'http://10.0.0.1:8080/login', '10.0.0.1');
  ok('ip', 'http://[fe80::1]/', 'fe80::1');
  no('ip', 'tinsoftware.net');
  no('ip', '');
});

test('matchValue: host', () => {
  ok('host', 'TinSoftware.net', 'tinsoftware.net');
  ok('host', 'https://www.tinsoftware.net/app/tnetkit?x=1', 'www.tinsoftware.net');
  ok('host', 'example.com:443', 'example.com');
  // địa chỉ email → tên miền (lệnh kiểm tra email tên miền) / e-mail → its domain
  ok('host', 'admin@Example.com', 'example.com');
  ok('host', 'mailto:ke-toan@cong-ty.vn', 'cong-ty.vn');
  ok('ipOrHost', 'it@192.0.2.10', '192.0.2.10');
  no('host', '1.1.1.1');
  no('host', 'router');
  no('host', 'hello world');
});

test('matchValue: ipOrHost', () => {
  ok('ipOrHost', '1.1.1.1', '1.1.1.1');
  ok('ipOrHost', 'router', 'router');
  ok('ipOrHost', 'google.com', 'google.com');
  ok('ipOrHost', 'https://192.168.88.1/webfig/', '192.168.88.1');
  no('ipOrHost', 'xin chào bạn');
  no('ipOrHost', '999.1.1.1.1');
});

test('matchValue: mac, url, any', () => {
  ok('mac', 'Thiết bị 00:1A:2B:3C:4D:5E', '00:1A:2B:3C:4D:5E');
  no('mac', '192.168.1.1');
  ok('url', 'https://tinsoftware.net', 'https://tinsoftware.net/');
  no('url', 'javascript:alert(1)');
  no('url', 'tinsoftware.net');
  ok('any', '  chữ   bất kỳ ', 'chữ bất kỳ');
  no('any', '   ');
  no('lạ', 'x');
});

test('match path: Windows / UNC / file:///', () => {
  ok('path', 'C:\\Users\\An\\Downloads', 'C:\\Users\\An\\Downloads');
  ok('path', '  "D:\\Ảnh cưới\\2024"  ', 'D:\\Ảnh cưới\\2024');
  ok('path', 'c:/Users/An/Tải về/', 'C:\\Users\\An\\Tải về\\');
  ok('path', 'E:', 'E:\\');
  ok('path', '\\\\NAS-01\\share\\Kế toán', '\\\\NAS-01\\share\\Kế toán');
  ok('path', '//nas/share/a b', '\\\\nas\\share\\a b');
  ok('path', 'file:///C:/Users/An/T%E1%BA%A3i%20v%E1%BB%81/a.pdf', 'C:\\Users\\An\\Tải về\\a.pdf');
  ok('path', 'file://nas/share/docs/x.txt', '\\\\nas\\share\\docs\\x.txt');
  ok('path', 'file:///home/an/Downloads', '/home/an/Downloads');
  ok('path', 'file://localhost/C:/Temp', 'C:\\Temp');
  // giữ 2 dấu cách trong tên / keeps double spaces in names
  ok('path', 'C:\\a  b', 'C:\\a  b');
  no('path', 'Downloads\\a.txt');
  no('path', 'https://example.com/a.pdf');
  no('path', 'C:\\a|b');
  no('path', 'C:\\a?b');
  no('path', '\\\\server');
  no('path', '/home/an');      // đường dẫn Unix trần không nhận (dễ nhầm) / bare Unix paths rejected
  no('path', 'file://nas/');
  no('path', '');
});
