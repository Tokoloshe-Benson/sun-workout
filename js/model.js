// 使用者資料模型：純函式，不碰瀏覽器 API。
export const SCHEMA_VERSION = 1;
export const SYNC_STORES = ['routines', 'favorites', 'workoutLogs', 'customExercises', 'settings', 'videos'];
const LB = 0.45359237;

export const uuid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

export function create(fields, deviceId, now = Date.now()) {
  const t = new Date(now).toISOString();
  return { id: uuid(), ...fields, createdAt: t, updatedAt: t, deletedAt: null, deviceId, version: 1, schemaVersion: SCHEMA_VERSION };
}
/** 修改：updatedAt 一定往前走，裝置時鐘倒退也不會讓新修改輸給舊資料。 */
export function touch(entity, patch, deviceId, now = Date.now()) {
  const t = new Date(Math.max(now, Date.parse(entity.updatedAt) + 1)).toISOString();
  return { ...entity, ...patch, id: entity.id, createdAt: entity.createdAt, updatedAt: t, deviceId, version: entity.version + 1 };
}
export const remove = (entity, deviceId, now) => { const e = touch(entity, {}, deviceId, now); return { ...e, deletedAt: e.updatedAt }; };
export const restore = (entity, deviceId, now) => touch(entity, { deletedAt: null }, deviceId, now);
export const alive = list => list.filter(e => !e.deletedAt);

export function compare(a, b) {
  return Date.parse(a.updatedAt) - Date.parse(b.updatedAt) || a.version - b.version || (a.deviceId < b.deviceId ? -1 : a.deviceId > b.deviceId ? 1 : 0);
}
/** 合併兩份清單；結果與順序無關，重複執行不變。 */
export function mergeList(local, incoming) {
  const map = new Map(local.map(e => [e.id, e]));
  const stat = { added: 0, updated: 0, deleted: 0, keptLocal: 0, same: 0 }, changed = [];
  for (const inc of incoming) {
    const cur = map.get(inc.id);
    if (!cur) { map.set(inc.id, inc); changed.push(inc); if (!inc.deletedAt) stat.added++; continue; }
    const c = compare(inc, cur);
    if (c > 0) { map.set(inc.id, inc); changed.push(inc); if (inc.deletedAt && !cur.deletedAt) stat.deleted++; else stat.updated++; }
    else if (c < 0) stat.keptLocal++; else stat.same++;
  }
  return { list: [...map.values()], changed, stat };
}

/* 重量 */
export const toKg = (value, unit) => value == null || unit === 'plate' ? null : Math.round((unit === 'lb' ? value * LB : value) * 1000) / 1000;
export const UNIT = { kg: '公斤', lb: '磅', plate: '格' };
export function makeSet({ weightValue = null, weightUnit = 'kg', reps = null, holdSeconds = null, side = null, rpe = null }) {
  return { weightValue, weightUnit, weightKg: toKg(weightValue, weightUnit), reps, holdSeconds, side, rpe };
}
export const epley = (w, reps) => reps === 1 ? w : w * (1 + reps / 30);

export function lastWeight(logs, exerciseId, equipmentLabel) {
  let best = null;
  for (const l of logs) {
    if (l.deletedAt || l.exerciseId !== exerciseId || (equipmentLabel != null && (l.equipmentLabel || '') !== equipmentLabel)) continue;
    const s = l.sets.findLast(s => s.weightValue != null);
    if (s && (!best || l.performedAt > best.performedAt)) best = { ...s, performedAt: l.performedAt, equipmentLabel: l.equipmentLabel || '' };
  }
  return best;
}
/** 曲線分組：公斤與磅換算後同一組；「格」每台器材各自一組。 */
export function seriesKeys(logs, exerciseId) {
  const keys = new Map();
  for (const l of alive(logs)) if (l.exerciseId === exerciseId) for (const s of l.sets) if (s.weightValue != null)
    s.weightUnit === 'plate' ? keys.set('plate|' + (l.equipmentLabel || ''), `格｜${l.equipmentLabel || '未命名器材'}`) : keys.set('kg', '公斤');
  return [...keys].map(([key, label]) => ({ key, label }));
}
export function chartPoints(logs, exerciseId, key, metric) {
  const out = [];
  for (const l of alive(logs)) {
    if (l.exerciseId !== exerciseId) continue;
    if (key !== 'kg' && key !== 'plate|' + (l.equipmentLabel || '')) continue;
    const sets = l.sets.filter(s => s.weightValue != null && (key === 'kg') === (s.weightUnit !== 'plate')).map(s => ({ w: key === 'kg' ? s.weightKg : s.weightValue, r: s.reps || 0 }));
    if (!sets.length) continue;
    const top = sets.reduce((a, b) => b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a);
    const valid = sets.filter(s => s.r > 0);
    const y = metric === 'max' ? top.w : metric === 'e1rm' ? (valid.length ? Math.max(...valid.map(s => epley(s.w, s.r))) : null) : valid.reduce((n, s) => n + s.w * s.r, 0) || null;
    if (y != null) out.push({ x: Date.parse(l.performedAt), y: Math.round(y * 10) / 10, reps: top.r, label: l.equipmentLabel || '', id: l.id });
  }
  return out.sort((a, b) => a.x - b.x);
}

/* 週檢視：星期一開始 */
export function weekSummary(logs, now = Date.now()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  const days = { strength: new Set(), stretch: new Set() }; let eyeRest = 0;
  for (const l of alive(logs)) {
    const t = new Date(l.performedAt); if (t < d || t > now) continue;
    if (l.kind === 'eyeRest') eyeRest++; else days[l.kind]?.add(t.toDateString());
  }
  return { strengthDays: days.strength.size, stretchDays: days.stretch.size, eyeRest };
}

/* 場景：動作需要的器材是否都有 */
export const canDo = (ex, settings) => settings.scene === 'gym' || ex.equipment.every(q => settings.homeEquipment.includes(q));
/** 在家做不了就換成內容包指定的替代動作；沒有替代就保留原動作。 */
export function resolveForScene(ex, settings, get) {
  if (!ex || canDo(ex, settings)) return ex;
  const alt = ex.homeAltId && get(ex.homeAltId);
  return alt && canDo(alt, settings) ? alt : ex;
}

export const defaultSettings = {
  scene: 'home', homeEquipment: ['bodyweight', 'band'], level: 'beginner', weightUnit: 'kg', homeRoutineId: 'routine:full',
  sound: true, wakeLock: true, colorMode: 'auto', colorThemeId: 'default', characterId: 'none', stylePackId: 'cinematic', exerciseArtStyleId: 'line-diagram',
  backgroundImageId: null, backgroundTransform: { x: 0, y: 0, scale: 1 }, lowKey: false, motion: false, backupEveryDays: 14
};

const norm = s => s.toLowerCase().normalize('NFKC').replace(/[\s\-_、，]/g, '');
export function searchExercises(list, q, muscles) {
  const words = q.trim().split(/\s+/).map(norm).filter(Boolean); if (!words.length) return list;
  return list.filter(e => {
    e._s ??= norm([e.nameZh, e.nameEn, ...(e.aliases || []), ...e.muscles.filter(m => m.role === 'agonist').flatMap(m => [muscles[m.muscleId]?.nameZh, muscles[m.muscleId]?.nameEn])].join('|'));
    return words.every(w => e._s.includes(w));
  });
}
