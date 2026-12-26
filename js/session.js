// 訓練流程狀態機：純函式。每次回傳新的狀態，整包存進 IndexedDB，關掉重開可以接著做。
import { uuid, makeSet } from './model.js';
export const pickDose = (ex, level) => ex.dosage.find(d => d.level === level) || ex.dosage[0];

/** 把套餐項目變成可執行步驟；ex 已依場景換好。 */
export function makeStep(ex, item = {}, level = 'beginner', last = null, unit = 'kg') {
  const d = pickDose(ex, item.level || level);
  const isHold = d.holdSeconds != null;
  return {
    exerciseId: ex.id, name: ex.nameZh, kind: ex.logKind || ex.module, type: isHold ? 'hold' : 'reps', originalId: item.exerciseId || ex.id,
    sets: item.setsOverride ?? d.sets, repsMin: item.repsOverride ?? d.repsMin, repsMax: item.repsOverride ?? d.repsMax,
    holdSeconds: isHold ? item.holdSecondsOverride ?? d.holdSeconds : null, restSeconds: item.restSecondsOverride ?? d.restSeconds,
    sides: ex.sides === 'left_right' ? ['left', 'right'] : [null], optional: !!ex.optional,
    weighted: ex.module === 'strength' && !ex.equipment.every(q => ['bodyweight', 'band', 'pullupbar', 'bench'].includes(q)),
    weightValue: last?.weightValue ?? null, weightUnit: last?.weightUnit ?? unit, equipmentLabel: last?.equipmentLabel ?? '',
    logId: uuid(), done: [], skipped: false
  };
}
export const createSession = (name, steps, now, routineId = null) => ({ id: uuid(), name, routineId, startedAt: new Date(now).toISOString(), steps, index: 0, set: 1, side: 0, count: 0, finished: steps.length === 0 });
export const current = s => s.steps[s.index];
export const sideName = x => ({ left: '左邊', right: '右邊' }[x] || '');
export const setCount = (s, n) => ({ ...s, count: Math.max(0, Math.min(999, n)) });
export const patchStep = (s, patch) => ({ ...s, steps: s.steps.map((x, i) => i === s.index ? { ...x, ...patch } : x) });

const nextIndex = (steps, from) => { for (let i = from + 1; i < steps.length; i++) if (!steps[i].skipped) return i; return -1; };
export function goTo(s, index) {
  if (index < 0 || index >= s.steps.length) return s;
  const st = s.steps[index], per = st.sides.length, n = Math.min(st.done.length, st.sets * per - 1);
  return { ...s, index, set: Math.floor(n / per) + 1, side: n % per, count: 0, finished: false, steps: s.steps.map((x, i) => i === index ? { ...x, skipped: false } : x) };
}
/** 完成目前這一邊／這一組。event: 'side' 換邊、'rest' 組間休息、'next' 換動作、'finish' 全部完成 */
export function completeSet(s) {
  const st = current(s), side = st.sides[s.side];
  const rec = makeSet({ weightValue: st.weighted ? st.weightValue : null, weightUnit: st.weightUnit, reps: st.type === 'reps' ? s.count : null, holdSeconds: st.type === 'hold' ? st.holdSeconds : null, side });
  let n = patchStep({ ...s, count: 0 }, { done: [...st.done, rec] });
  if (s.side < st.sides.length - 1) return { session: { ...n, side: s.side + 1 }, event: 'side', restSeconds: 0 };
  if (s.set < st.sets) return { session: { ...n, set: s.set + 1, side: 0 }, event: 'rest', restSeconds: st.restSeconds };
  const i = nextIndex(n.steps, s.index);
  if (i < 0) return { session: { ...n, finished: true }, event: 'finish', restSeconds: 0 };
  return { session: { ...n, index: i, set: 1, side: 0 }, event: 'next', restSeconds: st.restSeconds };
}
/** 復原上一組（按錯時用）；只復原最近一次完成的內容。 */
export function undoSet(s) {
  let i = s.finished ? s.index : s.index;
  while (i >= 0 && !s.steps[i].done.length) i--;
  if (i < 0) return s;
  const st = s.steps[i], done = st.done.slice(0, -1), last = st.done.at(-1), per = st.sides.length;
  return { ...s, index: i, set: Math.floor(done.length / per) + 1, side: done.length % per, count: last.reps || 0, finished: false, steps: s.steps.map((x, k) => k === i ? { ...x, done } : x) };
}
export function skipStep(s) {
  const steps = s.steps.map((x, k) => k === s.index ? { ...x, skipped: true } : x), i = nextIndex(steps, s.index);
  return i < 0 ? { ...s, steps, finished: true, count: 0 } : { ...s, steps, index: i, set: 1, side: 0, count: 0 };
}
export const progress = s => { const all = s.steps.reduce((n, x) => n + (x.skipped ? x.done.length : x.sets * x.sides.length), 0); return all ? s.steps.reduce((n, x) => n + x.done.length, 0) / all : 0; };
/** 這個步驟對應的紀錄內容（沒有完成任何一組就回傳 null）。 */
export const stepLog = (s, st) => st.done.length ? { id: st.logId, kind: st.kind, exerciseId: st.exerciseId, exerciseNameSnapshot: st.name, equipmentLabel: st.equipmentLabel, performedAt: s.startedAt, sessionId: s.id, sets: st.done, note: '' } : null;
