// 使用者資料的唯一出入口：先寫 IndexedDB，成功後才更新記憶體。
import * as db from './db.js';
import { SYNC_STORES, uuid, create, touch, remove, restore, alive, defaultSettings } from './model.js';
import { buildBackup, planMerge, planReplace } from './backup.js';
import { appVersion, content } from './content.js';
export const data = {}; export const meta = {}; let deviceId, onError = () => {}, onRemote = () => {};
const bc = 'BroadcastChannel' in globalThis ? new BroadcastChannel('sun-fitness') : null;
export async function init(handlers) {
  onError = handlers.onError; onRemote = handlers.onRemote; await reload();
  for (const m of await db.getAll('meta')) meta[m.key] = m.value;
  if (!meta.deviceId) await setMeta('deviceId', uuid()); deviceId = meta.deviceId;
  // 預設資料用固定 id 和很早的時間：兩台裝置各自產生也不會重複，任何修改都會贏過預設。
  const seed = { deviceId: 'default', version: 1, schemaVersion: 1, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null }, puts = {};
  if (!data.settings.length) puts.settings = [{ id: 'settings', ...defaultSettings, ...seed }];
  const miss = content.defaultRoutines.filter(r => !data.routines.some(x => x.id === r.id)); if (miss.length) puts.routines = miss.map(r => ({ ...r, ...seed }));
  await commit(puts, true);
  if (bc) bc.onmessage = async () => { await reload(); onRemote(); };
}
async function reload() { for (const s of SYNC_STORES) data[s] = await db.getAll(s); }
export async function commit(puts, silent) {
  try { await db.putMany(puts); } catch (e) { onError(e?.name === 'QuotaExceededError' ? '空間不夠，這次沒有存到。請先匯出備份，或刪除下載的影片。' : '這次沒有存到，請再試一次。'); throw e; }
  for (const [s, list] of Object.entries(puts)) if (data[s]) { const m = new Map(data[s].map(e => [e.id, e])); for (const e of list) m.set(e.id, e); data[s] = [...m.values()]; }
  if (!silent && Object.values(puts).some(l => l.length)) { bc?.postMessage(1); askPersist(); }
}
let asked; function askPersist() { if (asked || !matchMedia('(display-mode: standalone)').matches) return; asked = true; navigator.storage?.persist?.().catch(() => {}); }
export const find = (s, id) => data[s].find(e => e.id === id);
export async function add(s, fields) { const e = create(fields, deviceId); await commit({ [s]: [e] }); return e; }
export async function update(s, id, patch) { const e = touch(find(s, id), patch, deviceId); await commit({ [s]: [e] }); return e; }
export async function upsert(s, id, fields) { return find(s, id) ? update(s, id, { ...fields, deletedAt: null }) : add(s, { ...fields, id }); }
export const drop = (s, id) => commit({ [s]: [remove(find(s, id), deviceId)] });
export const undrop = (s, id) => commit({ [s]: [restore(find(s, id), deviceId)] });
export const settings = () => ({ ...defaultSettings, ...find('settings', 'settings') });
export const setSettings = p => update('settings', 'settings', p);
export const routines = () => alive(data.routines).sort((a, b) => a.sortOrder - b.sortOrder);
export const logs = () => alive(data.workoutLogs);
export const isFav = id => alive(data.favorites).some(f => f.exerciseId === id);
export const toggleFav = id => isFav(id) ? drop('favorites', 'fav:' + id) : upsert('favorites', 'fav:' + id, { exerciseId: id });
export const videoOf = id => alive(data.videos).find(v => v.exerciseId === id);
export async function setMeta(key, value) { meta[key] = value; await db.putMany({ meta: [{ key, value }] }); }
/* 進行中的訓練與計時器 */
export const loadState = async k => (await db.get('sessionState', k))?.value ?? null;
export const saveState = (key, value) => db.putMany({ sessionState: [{ key, value }] }).catch(() => onError('訓練進度沒有存到，請先不要關閉程式。'));
/* 備份 */
export const exportData = () => buildBackup(data, { appVersion, contentVersionAtExport: content.version, deviceId, deviceLabel: /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone／iPad' : /Android/.test(navigator.userAgent) ? 'Android' : '電腦' });
export const planFor = (mode, f) => mode === 'merge' ? planMerge(data, f.data) : planReplace(data, f.data, deviceId);
export async function applyImport(mode, f) {
  await setMeta('autoBackups', [exportData(), ...(meta.autoBackups || [])].slice(0, 3)); // 先留一份，失敗就不往下做
  await commit(planFor(mode, f).puts);
}
/* 圖片 */
export const putImage = (key, blob) => db.putMany({ images: [{ key, blob }] });
export const getImage = async key => (await db.get('images', key))?.blob ?? null;
export const delImage = key => db.del('images', key);
