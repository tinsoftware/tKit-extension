// Danh sách app tKit mà extension biết (khớp KIT_APPS) – thêm app mới = thêm một dòng.
// Known tKit apps (mirrors KIT_APPS) – adding an app = adding one line.

export interface KitApp {
  key: string;      // khoá ngắn / short key (tnk…)
  name: string;     // tên thương hiệu / brand name (tNetKit…)
  host: string;     // tên chương trình nhận Native Messaging / native host name
  page: string;     // trang giới thiệu / product page
  logo: string;     // đường dẫn logo trong extension / logo path inside the extension
}

const mk = (key: string, name: string, logo?: string): KitApp => ({
  key,
  name,
  host: `net.tinsoftware.${key}`,
  page: `https://tinsoftware.net/app/${name.toLowerCase()}`,
  // app chưa có logo riêng → dùng logo tKit chung / apps without their own logo → generic tKit logo
  logo: logo ? `icons/apps/${logo}.svg` : 'icons/tkit.svg',
});

export const KIT_APPS: KitApp[] = [
  mk('tfa', 'tFolderAudit', 'tfolderaudit'),
  mk('tnk', 'tNetKit', 'tnetkit'),
  mk('tva', 'tVideoAuto', 'tvideoauto'),
  mk('tck', 'tCleanKit', 'tcleankit'),
  mk('tmk', 'tMediaKit', 'tmediakit'),
  mk('tdk', 'tDesKit', 'tdeskit'),
  mk('tcc', 'tCamKit', 'tcamkit'),
];

export function appByKey(key: string): KitApp | undefined {
  return KIT_APPS.find((a) => a.key === key);
}
