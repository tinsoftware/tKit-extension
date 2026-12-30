// Firefox: cầu nối bản web qua content script – Firefox chưa hỗ trợ externally_connectable (PROTOCOL mục 7).
// Chỉ chạy trên đúng các trang của cầu nối web (manifest Firefox: content_scripts.matches = externally_connectable của Chromium).
// Trang gửi window.postMessage({type:"tkit-req", id, msg, stream?}) → script này chuyển cho nền (cùng luật xin phép, cùng danh sách lệnh)
// → trả {type:"tkit-res", id, progress?|reply}. Không đọc gì khác của trang.
// Firefox: web bridge through a content script (no externally_connectable in Firefox); runs only on the bridge pages.
const api: any = (globalThis as any).browser ?? (globalThis as any).chrome;
const ORIGIN = location.origin;

window.addEventListener('message', (ev: MessageEvent) => {
  if (ev.source !== window || ev.origin !== ORIGIN) return;
  const d = ev.data;
  if (!d || d.type !== 'tkit-req' || typeof d.id !== 'number') return;
  const post = (o: Record<string, unknown>) => window.postMessage({ type: 'tkit-res', id: d.id, ...o }, ORIGIN);
  if (d.stream) {
    const port = api.runtime.connect({ name: 'tkit-web' });
    let answered = false;
    port.onMessage.addListener((m: any) => {
      if (m && m.progress) post({ progress: m.progress });
      else {
        answered = true;
        post({ reply: m });
        port.disconnect();
      }
    });
    // nền đóng cổng mà chưa trả lời (extension tải lại / nền bị dừng) → báo trang, không để trang chờ mãi
    // background closed the port without a reply (extension reloaded / stopped) → tell the page instead of hanging
    port.onDisconnect.addListener(() => {
      if (!answered) post({ reply: { ok: false, error: { code: 'gone', message: 'Port closed' } } });
      answered = true;
    });
    port.postMessage(d.msg);
  } else {
    Promise.resolve(api.runtime.sendMessage({ type: 'tkit-web', msg: d.msg })).then(
      (r: unknown) => post({ reply: r }),
      (e: unknown) => post({ reply: { ok: false, error: { code: 'gone', message: String(e) } } }),
    );
  }
});
window.postMessage({ type: 'tkit-ready', ext: 'tkit' }, ORIGIN);
