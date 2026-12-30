// Biểu tượng Lucide nhúng sẵn – chỉ các icon dùng tới (lucide-static, ISC).
// Embedded Lucide icons – only the ones used (lucide-static, ISC). Thêm icon: thêm import + một dòng trong ICONS.

import activity from 'lucide-static/icons/activity.svg';
import wifi from 'lucide-static/icons/wifi.svg';
import network from 'lucide-static/icons/network.svg';
import search from 'lucide-static/icons/search.svg';
import globe from 'lucide-static/icons/globe.svg';
import shieldCheck from 'lucide-static/icons/shield-check.svg';
import scanLine from 'lucide-static/icons/scan-line.svg';
import scan from 'lucide-static/icons/scan.svg';
import router from 'lucide-static/icons/router.svg';
import cpu from 'lucide-static/icons/cpu.svg';
import info from 'lucide-static/icons/info.svg';
import plug from 'lucide-static/icons/plug.svg';
import download from 'lucide-static/icons/download.svg';
import video from 'lucide-static/icons/video.svg';
import folderOpen from 'lucide-static/icons/folder-open.svg';
import externalLink from 'lucide-static/icons/external-link.svg';
import rotateCw from 'lucide-static/icons/rotate-cw.svg';
import settings from 'lucide-static/icons/settings.svg';
import chevronLeft from 'lucide-static/icons/chevron-left.svg';
import chevronRight from 'lucide-static/icons/chevron-right.svg';
import circleCheck from 'lucide-static/icons/circle-check.svg';
import triangleAlert from 'lucide-static/icons/triangle-alert.svg';
import circleX from 'lucide-static/icons/circle-x.svg';
import crown from 'lucide-static/icons/crown.svg';
import keyRound from 'lucide-static/icons/key-round.svg';
import copy from 'lucide-static/icons/copy.svg';
import lock from 'lucide-static/icons/lock.svg';
import sparkles from 'lucide-static/icons/sparkles.svg';
import monitor from 'lucide-static/icons/monitor.svg';
import camera from 'lucide-static/icons/camera.svg';
import trashTwo from 'lucide-static/icons/trash-2.svg';
import film from 'lucide-static/icons/film.svg';
import laptop from 'lucide-static/icons/laptop.svg';
import server from 'lucide-static/icons/server.svg';
import list from 'lucide-static/icons/list.svg';
import clock from 'lucide-static/icons/clock.svg';
import hardDrive from 'lucide-static/icons/hard-drive.svg';
import zap from 'lucide-static/icons/zap.svg';
import power from 'lucide-static/icons/power.svg';
import radar from 'lucide-static/icons/radar.svg';
import fingerprint from 'lucide-static/icons/fingerprint.svg';
import bookOpen from 'lucide-static/icons/book-open.svg';
import circleDot from 'lucide-static/icons/circle-dot.svg';
import loaderCircle from 'lucide-static/icons/loader-circle.svg';
import x from 'lucide-static/icons/x.svg';
import listChecks from 'lucide-static/icons/list-checks.svg';

// công cụ mới tNetKit (sức khoẻ cổng, email, NTP, tốc độ, CVE) / new tNetKit tools
import cable from 'lucide-static/icons/cable.svg';
import mailCheck from 'lucide-static/icons/mail-check.svg';
import clock from 'lucide-static/icons/clock.svg';
import gauge from 'lucide-static/icons/gauge.svg';
import shieldAlert from 'lucide-static/icons/shield-alert.svg';
const ICONS: Record<string, string> = {
  'activity': activity,
  'wifi': wifi,
  'network': network,
  'search': search,
  'globe': globe,
  'shield-check': shieldCheck,
  'scan-line': scanLine,
  'scan': scan,
  'router': router,
  'cpu': cpu,
  'info': info,
  'plug': plug,
  'download': download,
  'video': video,
  'folder-open': folderOpen,
  'external-link': externalLink,
  'rotate-cw': rotateCw,
  'settings': settings,
  'chevron-left': chevronLeft,
  'chevron-right': chevronRight,
  'circle-check': circleCheck,
  'triangle-alert': triangleAlert,
  'circle-x': circleX,
  'crown': crown,
  'key-round': keyRound,
  'copy': copy,
  'lock': lock,
  'sparkles': sparkles,
  'monitor': monitor,
  'camera': camera,
  'trash-2': trashTwo,
  'film': film,
  'laptop': laptop,
  'server': server,
  'list': list,
  'clock': clock,
  'hard-drive': hardDrive,
  'zap': zap,
  'power': power,
  'radar': radar,
  'fingerprint': fingerprint,
  'book-open': bookOpen,
  'circle-dot': circleDot,
  'loader-circle': loaderCircle,
  'x': x,
  'list-checks': listChecks,
  'cable': cable,
  'mail-check': mailCheck,
  'clock': clock,
  'gauge': gauge,
  'shield-alert': shieldAlert,
};

// Tên cũ / tên khác app có thể gửi → tên hiện hành. / Legacy names an app may send → current names.
const ALIAS: Record<string, string> = {
  'check-circle': 'circle-check', 'check-circle-2': 'circle-check', 'alert-triangle': 'triangle-alert',
  'x-circle': 'circle-x', 'loader': 'loader-circle', 'loader-2': 'loader-circle', 'refresh': 'rotate-cw',
  'refresh-cw': 'rotate-cw', 'ping': 'activity', 'whois': 'globe', 'dns': 'globe', 'mac': 'fingerprint',
  'ports': 'scan-line', 'device': 'router', 'key': 'key-round', 'trash': 'trash-2', 'folder': 'folder-open',
};

export function hasIcon(name: string): boolean {
  return !!ICONS[ALIAS[name] ?? name];
}

/** SVG chuỗi của icon (mặc định circle-dot nếu không có). / SVG markup for an icon (falls back to circle-dot). */
export function icon(name: string | undefined, cls = ''): string {
  const raw = ICONS[ALIAS[name ?? ''] ?? name ?? ''] ?? ICONS['circle-dot'];
  return raw
    .replace(/<!--[\s\S]*?-->/, '')
    .replace(/class="[^"]*"/, `class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"`)
    .replace(/\s*width="24"\s*height="24"/, '')
    .replace(/\s+/g, ' ')
    .trim();
}
