// IndexedDB 薄封裝。交易內不等待其他非同步工作；寫入失敗一律往外丟。
import { SYNC_STORES } from './model.js';
const NAME = 'sun-fitness-user', VERSION = 1; let dbp;
export const open = () => dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open(NAME, VERSION);
  r.onupgradeneeded = ev => {
    const db = r.result;
    if (ev.oldVersion < 1) {
      for (const s of SYNC_STORES) db.createObjectStore(s, { keyPath: 'id' });
      const l = r.transaction.objectStore('workoutLogs'); l.createIndex('performedAt', 'performedAt'); l.createIndex('exercise_time', ['exerciseId', 'performedAt']);
      r.transaction.objectStore('routines').createIndex('sortOrder', 'sortOrder');
      for (const s of ['sessionState', 'meta', 'images']) db.createObjectStore(s, { keyPath: 'key' });
    }
  };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
  r.onerror = () => { dbp = null; no(r.error); };
});
const run = async (stores, mode, fn) => { const db = await open(); return new Promise((ok, no) => { const tx = db.transaction(stores, mode); const out = fn(tx); tx.oncomplete = () => ok(out?.result); tx.onerror = tx.onabort = () => no(tx.error); }); };
export const getAll = s => run([s], 'readonly', t => t.objectStore(s).getAll());
export const get = (s, k) => run([s], 'readonly', t => t.objectStore(s).get(k));
/** 一次交易寫多個 store：全部成功或全部不變。 */
export const putMany = puts => { const e = Object.entries(puts).filter(([, l]) => l.length); return e.length ? run(e.map(x => x[0]), 'readwrite', t => { for (const [s, l] of e) for (const v of l) t.objectStore(s).put(v); }) : Promise.resolve(); };
export const del = (s, k) => run([s], 'readwrite', t => { t.objectStore(s).delete(k); });
