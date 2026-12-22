// 備份檔（也是手動同步檔）：純函式。格式改變時 SCHEMA_VERSION +1，並在 migrations 加一步。
import { SCHEMA_VERSION, SYNC_STORES, mergeList, remove, alive, toKg } from './model.js';
export const FORMAT = 'sun-fitness-backup';
/** migrations[n]：把第 n 版 data 轉成 n+1 版。資料庫升級也用同一組函式。 */
export const migrations = {};
export class BackupError extends Error {}

export function migrate(data, from, to = SCHEMA_VERSION, steps = migrations) {
  for (let v = from; v < to; v++) { if (!steps[v]) throw new BackupError(`缺少第 ${v} 版的升級方式`); data = steps[v](data); }
  return data;
}
export function buildBackup(stores, meta) {
  const data = Object.fromEntries(SYNC_STORES.map(s => [s, stores[s] || []]));
  data.videos = data.videos.filter(v => v.kind === 'youtube'); // 影片檔本體不進備份，只帶連結
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, ...meta, exportedAt: new Date(meta.now ?? Date.now()).toISOString(), now: undefined, data };
}
const isDate = s => typeof s === 'string' && !Number.isNaN(Date.parse(s));
const num = (v, max) => v == null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max);
const ref = i => i && typeof i.exerciseId === 'string';
const extra = {
  routines: e => typeof e.name === 'string' && Array.isArray(e.items) && e.items.every(ref),
  favorites: ref,
  workoutLogs: e => ref(e) && isDate(e.performedAt) && Array.isArray(e.sets) && e.sets.every(s => s && num(s.weightValue, 99999) && num(s.reps, 9999) && num(s.holdSeconds, 86400) && [undefined, null, 'kg', 'lb', 'plate'].includes(s.weightUnit)),
  settings: e => e.id === 'settings' && (e.homeEquipment === undefined || Array.isArray(e.homeEquipment)),
  videos: e => ref(e) && e.kind === 'youtube' && /^[\w-]{11}$/.test(e.youtubeId),
  customExercises: () => true
};
export function parseBackup(text) {
  let f; try { f = JSON.parse(text); } catch { throw new BackupError('這個檔案打不開，內容可能不完整。'); }
  if (f?.format !== FORMAT || !f.data || typeof f.data !== 'object') throw new BackupError('這不是本程式的備份檔。');
  if (!Number.isInteger(f.schemaVersion) || f.schemaVersion < 1) throw new BackupError('備份檔的版本資訊有問題。');
  if (f.schemaVersion > SCHEMA_VERSION) throw new BackupError('備份檔來自較新的版本，請先更新程式再匯入。');
  const raw = migrate(f.data, f.schemaVersion), data = {};
  for (const s of SYNC_STORES) {
    const list = raw[s] ?? []; if (!Array.isArray(list)) throw new BackupError('備份檔內容格式不對。');
    const ids = new Set();
    for (const e of list) {
      if (!e || typeof e.id !== 'string' || !isDate(e.updatedAt) || !isDate(e.createdAt) || !Number.isInteger(e.version) || typeof e.deviceId !== 'string' || (e.deletedAt != null && !isDate(e.deletedAt)) || !extra[s](e) || ids.has(e.id))
        throw new BackupError('備份檔裡有損壞的資料，沒有匯入任何內容。');
      ids.add(e.id);
    }
    data[s] = s === 'workoutLogs' ? list.map(l => ({ ...l, sets: l.sets.map(x => ({ ...x, weightKg: toKg(x.weightValue, x.weightUnit) })) })) : list;
  }
  return { ...f, data };
}
export function summarize(data) {
  const logs = alive(data.workoutLogs), t = logs.map(l => l.performedAt).sort();
  return { logs: logs.length, from: t[0] || null, to: t.at(-1) || null, routines: alive(data.routines).length, favorites: alive(data.favorites).length };
}
export function planMerge(local, incoming) {
  const total = { added: 0, updated: 0, deleted: 0, keptLocal: 0, same: 0 }, puts = {};
  for (const s of SYNC_STORES) { const r = mergeList(local[s] || [], incoming[s] || []); puts[s] = r.changed; for (const k in total) total[k] += r.stat[k]; }
  return { puts, stat: total };
}
/** 取代：備份內容蓋過本機；本機多出來的標成已刪除，之後同步不會復活。 */
export function planReplace(local, incoming, deviceId, now = Date.now()) {
  const puts = {}; let removed = 0, written = 0;
  for (const s of SYNC_STORES) {
    const ids = new Set((incoming[s] || []).map(e => e.id));
    const gone = (local[s] || []).filter(e => !ids.has(e.id) && !e.deletedAt && !(s === 'videos' && e.kind === 'file')).map(e => remove(e, deviceId, now));
    const cur = new Map((local[s] || []).map(e => [e.id, e]));
    const back = (incoming[s] || []).map(e => { const c = cur.get(e.id); // 讓取代後的版本比本機舊版新，否則別台再同步會被蓋回去
      return c && c.updatedAt > e.updatedAt ? { ...e, updatedAt: new Date(Math.max(now, Date.parse(c.updatedAt) + 1)).toISOString(), version: c.version + 1, deviceId } : e; });
    removed += gone.length; written += alive(back).length; puts[s] = [...back, ...gone];
  }
  return { puts, stat: { written, removed } };
}
