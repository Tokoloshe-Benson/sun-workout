// 內容包（唯讀）。隨程式附一份可離線開；線上有新版時整包下載、驗證後，下次開啟才切換。
export const appVersion = '0.1.3';
const PREFIX = 'sf-content-', FLAG = 'sf-content-active';
export const content = { exercises: [], byId: new Map() };
const newer = (a, b) => { const x = a.split(/[.-]/).map(Number), y = b.split(/[.-]/).map(Number); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const names = m => m.files.map(f => f.path);
async function readPack(read) {
  const manifest = await read('content/manifest.json'), out = {};
  await Promise.all(names(manifest).map(async p => { out[p.split('/').pop()] = await read(p); }));
  return { manifest, out };
}
export async function loadContent() {
  const bundled = p => fetch(p).then(r => { if (!r.ok) throw Error(p); return r.json(); });
  let pack = await readPack(bundled), active = localStorage.getItem(FLAG);
  if (active && newer(active, pack.manifest.contentVersion)) {
    try { const c = await caches.open(PREFIX + active); pack = await readPack(async p => { const r = await c.match(new URL(p, location.href).href); if (!r) throw Error('缺檔'); return r.json(); }); }
    catch { localStorage.removeItem(FLAG); active = null; } // 壞掉就退回附帶版本
  } else if (active) { localStorage.removeItem(FLAG); caches.delete(PREFIX + active); }
  const { manifest, out } = pack;
  content.exercises = Object.entries(out).filter(([n]) => n.startsWith('exercises-')).flatMap(([, l]) => l);
  Object.assign(content, { version: manifest.contentVersion, aliases: manifest.aliases, muscles: out['common.json'].muscles, defaultRoutines: out['common.json'].defaultRoutines, posture: out['posture-issues.json'].issues, disclaimer: out['posture-issues.json'].disclaimer, themes: out['themes.json'], byId: new Map(content.exercises.map(e => [e.id, e])) });
}
export const getEx = id => content.byId.get(id) || content.byId.get(content.aliases?.[id]) || null;
export async function checkContentUpdate() {
  if (!navigator.onLine || !globalThis.caches) return false;
  const m = await fetch('content/manifest.json?check=1', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!m || !newer(m.contentVersion, content.version) || m.schemaVersion !== 1 || newer(m.minAppVersion + '.0', appVersion + '.0') || localStorage.getItem(FLAG) === m.contentVersion) return false;
  const name = PREFIX + m.contentVersion, c = await caches.open(name);
  try {
    for (const f of m.files) {
      const r = await fetch(`${f.path}?check=${f.sha256.slice(0, 8)}`, { cache: 'no-store' }); if (!r.ok) throw Error(f.path);
      const buf = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (h !== f.sha256) throw Error('檔案驗證不符'); await c.put(new URL(f.path, location.href).href, new Response(buf, { headers: { 'Content-Type': 'application/json' } }));
    }
    await c.put(new URL('content/manifest.json', location.href).href, new Response(JSON.stringify(m)));
    localStorage.setItem(FLAG, m.contentVersion); for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== name) await caches.delete(k); return true;
  } catch { await caches.delete(name); return false; }
}
