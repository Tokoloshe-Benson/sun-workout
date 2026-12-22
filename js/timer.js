// 計時器狀態：只存絕對截止時間，不數 tick。純函式。
export const startTimer = (kind, seconds, now, extra = {}) => ({ kind, totalMs: seconds * 1000, endAt: now + seconds * 1000, remainMs: null, notified: false, ...extra });
export const isPaused = t => t.endAt == null;
export const remaining = (t, now) => isPaused(t) ? t.remainMs : Math.max(0, t.endAt - now);
export const overdue = (t, now) => isPaused(t) ? 0 : Math.max(0, now - t.endAt);
export const isOver = (t, now) => !isPaused(t) && now >= t.endAt;
export const pause = (t, now) => isPaused(t) ? t : { ...t, remainMs: remaining(t, now), endAt: null };
export const resume = (t, now) => isPaused(t) ? { ...t, endAt: now + t.remainMs, remainMs: null } : t;
/** ＋30 秒：還在倒數就延長；已經到點就從現在起再給 30 秒。 */
export function addTime(t, seconds, now) {
  const ms = seconds * 1000;
  if (isPaused(t)) return { ...t, remainMs: t.remainMs + ms, totalMs: t.totalMs + ms };
  return isOver(t, now) ? { ...t, endAt: now + ms, totalMs: ms, notified: false } : { ...t, endAt: t.endAt + ms, totalMs: t.totalMs + ms };
}
export const fmt = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
