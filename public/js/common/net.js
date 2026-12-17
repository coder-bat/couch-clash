// Live link to the arcade server with auto-reconnect and server clock sync.
export function connect(onMsg, onStatus = () => {}) {
  let ws = null, retry = 0, offset = 0;
  const api = {
    hello: null,
    send(o) { if (o && ws && ws.readyState === 1) ws.send(JSON.stringify(o)); },
    now() { return Date.now() + offset; },
    get open() { return ws && ws.readyState === 1; },
  };
  function open() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { retry = 0; onStatus('open'); if (api.hello) api.send(api.hello()); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'time') { offset = m.now - Date.now(); return; }
      onMsg(m);
    };
    ws.onclose = () => { onStatus('closed'); setTimeout(open, Math.min(2500, 250 * ++retry)); };
    ws.onerror = () => {};
  }
  open();
  setInterval(() => api.send({ t: 'ping' }), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!ws || ws.readyState > 1)) open(); });
  return api;
}
