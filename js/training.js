// 訓練畫面與全域計時列
import { h, toast, more, ask } from './ui.js';
import * as S from './session.js'; import * as T from './timer.js'; import * as store from './store.js';
import { getEx, content } from './content.js'; import { UNIT, lastWeight, resolveForScene } from './model.js';
import { beep, unlockAudio, keepAwake } from './device.js'; import { artPair, paceOf, player, poster, companion } from './media.js';
export let session = null; let timer = null, busy = false, go = () => {}, rerender = () => {}, tickEl;
const PREP = 5, LATE = 3000, now = () => Date.now();
const onTrain = () => location.hash === '#/train';

export async function initTraining(o) {
  go = o.go; rerender = o.rerender; session = await store.loadState('active'); timer = await store.loadState('timer');
  if (session && !session.finished) keepAwake(store.settings().wakeLock);
  setInterval(tick, 250); for (const [t, e] of [[document, 'visibilitychange'], [window, 'pageshow'], [window, 'focus']]) t.addEventListener(e, tick); drawTimer();
}
const setTimer = t => { timer = t; store.saveState('timer', t); drawTimer(); };
const setSession = s => { session = s; return store.saveState('active', s); };
export const startRest = (sec, label = '休息') => { unlockAudio(); setTimer(T.startTimer('rest', sec, now(), { label })); };

export async function begin(name, items, routineId = null) {
  if (session && !session.finished && !await ask('已經有進行中的訓練', `「${session.name}」還沒結束。已完成的組數都有存下來。`, '改做這個')) return go('#/train');
  const set = store.settings(), logs = store.logs();
  const steps = items.map(i => { const own = getEx(i.exerciseId), ex = i.exact ? own : resolveForScene(own, set, getEx); return ex && S.makeStep(ex, i, set.level, lastWeight(logs, ex.id), set.weightUnit); }).filter(Boolean);
  if (!steps.length) return toast('這份套餐還沒有動作，先加幾個吧。');
  unlockAudio(); keepAwake(set.wakeLock); setTimer(null); await setSession(S.createSession(name, steps, now(), routineId)); go('#/train');
}

/* ---- 計時列：訓練畫面固定保留這一列（高度在 app.css），沒倒數時顯示「第 N 組進行中」，下面的按鈕才不會跳動 ---- */
export function drawTimer() {
  drawBuddy();
  const bar = document.getElementById('timer'), idle = !timer && isTraining() && onTrain(); bar.hidden = !timer && !idle;
  if (idle) { bar.className = 'timer idle'; bar.dataset.over = ''; return bar.replaceChildren(h('strong', { class: 'timer-time' }, `第 ${session.set} 組進行中`)); }
  if (!timer) return bar.replaceChildren();
  tickEl = { time: h('strong', { class: 'timer-time' }), text: h('span', { class: 'timer-text' }) };
  const over = T.isOver(timer, now()), b = (t, f, c = '') => h('button', { class: 'btn ' + c, onclick: f }, t), k = timer.kind;
  const buttons = k === 'rest' ? [b('＋30 秒', () => setTimer(T.addTime(timer, 30, now()))), b(over ? '好了' : '結束', () => setTimer(null))]
    : over && k === 'hold' ? [b('重做', () => startHold()), b('完成', () => finishHold(), 'primary')]
    : [b(T.isPaused(timer) ? '繼續' : '暫停', () => setTimer(T.isPaused(timer) ? T.resume(timer, now()) : T.pause(timer, now()))), b('取消', () => { setTimer(null); rerender(); })];
  bar.className = `timer ${k} ${over ? 'over' : ''}`; bar.replaceChildren(h('div', { class: 'grow' }, tickEl.text, tickEl.time), ...buttons); bar.dataset.over = over; paint();
}
/* 訓練中的角色：還沒完成任何一組是熱身，組間休息是陪伴，其他時候收起。只換這一格，不重畫整頁；放在按鈕下方，出現或收起都不會推動按鈕。 */
let buddy = null;
function drawBuddy() {
  if (!buddy) return; const pose = !session || session.finished ? '' : timer?.kind === 'rest' ? 'rest' : session.steps.some(x => x.done.length) ? '' : 'warmup';
  if (buddy.dataset.pose === pose) return; const p = pose && companion(pose, 'train', store.settings());
  // 已經捲到海報下面（在看教學）時，海報出現或收起要把捲動位置補回來，文字才不會跳
  const view = document.getElementById('view'), past = buddy.isConnected && buddy.nextElementSibling?.getBoundingClientRect().top <= view.getBoundingClientRect().top, before = view.scrollHeight, y = view.scrollTop;
  buddy.dataset.pose = pose; buddy.replaceChildren(...(p ? [p] : [])); if (past) view.scrollTop = y + view.scrollHeight - before;
}
function paint() {
  const n = now(), late = T.overdue(timer, n), over = T.isOver(timer, n);
  tickEl.time.textContent = over ? `超過 ${T.fmt(Math.floor(late / 1000) * 1000)}` : T.fmt(T.remaining(timer, n));
  tickEl.text.textContent = over ? (timer.kind === 'rest' ? '休息結束' : '停留時間到') : T.isPaused(timer) ? '已暫停' : timer.label;
}
function tick() {
  if (!timer || document.visibilityState === 'hidden') return;
  const n = now(), late = T.overdue(timer, n);
  if (T.isOver(timer, n) && !timer.notified) {
    timer = { ...timer, notified: true }; store.saveState('timer', timer);
    if (timer.kind === 'prep') { if (late > LATE) { setTimer(null); rerender(); return toast('剛才離開了一下，準備好再按開始。'); } if (store.settings().sound) beep(1); return startHold(true); }
    if (store.settings().sound) beep(2);
    if (timer.kind === 'hold' && late <= LATE) return finishHold();
    document.getElementById('live').textContent = timer.kind === 'rest' ? '休息結束' : '停留時間到';
  }
  if (String(T.isOver(timer, n)) !== document.getElementById('timer').dataset.over) drawTimer(); else paint();
}
function startHold(ready) {
  if (!session || session.finished) return setTimer(null); unlockAudio();
  const st = S.current(session), side = S.sideName(st.sides[session.side]);
  setTimer(ready ? T.startTimer('hold', st.holdSeconds, now(), { label: `停住 ${side}` }) : T.startTimer('prep', PREP, now(), { label: `準備 ${side}` }));
  rerender();
}
async function finishHold() { setTimer(null); await complete(); }

/* ---- 完成一組：先存紀錄，再往下走 ---- */
async function saveLog(s, st) {
  const l = S.stepLog(s, st);
  if (l) { const { id, note, ...rest } = l; await store.upsert('workoutLogs', id, store.find('workoutLogs', id) ? rest : { ...rest, note }); }
  else { const old = store.find('workoutLogs', st.logId); if (old && !old.deletedAt) await store.drop('workoutLogs', st.logId); }
}
// 「完成」按下後按鈕留在原位，手滑連按兩下會多記一組，所以剛記完 0.8 秒內的點按不算
let savedAt = -1e9; const tapDone = () => { if (performance.now() - savedAt > 800) complete(); };
async function complete() {
  if (busy || !session || session.finished) return; busy = true;
  try {
    const st = S.current(session);
    if (st.type === 'reps' && !session.count) session = S.setCount(session, st.repsMax);
    const r = S.completeSet(session), i = session.index;
    await saveLog(r.session, r.session.steps[i]); await setSession(r.session); savedAt = performance.now();
    if (r.event === 'side') { if (st.type === 'hold') startHold(); else toast('換右邊'); }
    else if (r.event === 'finish') { setTimer(null); await done(); }
    else startRest(r.restSeconds, r.event === 'next' ? '休息，下一個動作' : '休息');
  } catch { /* 錯誤訊息已由 store 顯示，進度停在原地可重按 */ } finally { busy = false; rerender(); }
}
async function done() {
  keepAwake(false); const rs = store.routines().filter(r => r.items.length), i = rs.findIndex(r => r.id === session.routineId);
  if (i >= 0 && rs.length > 1) await store.setSettings({ homeRoutineId: rs[(i + 1) % rs.length].id });
}
const act = f => async () => { if (busy) return; busy = true; try { await f(); } catch {} finally { busy = false; rerender(); } };

/* ---- 畫面 ---- */
export function trainView() {
  if (!session) return h('section', { class: 'stack' }, h('h1', {}, '還沒開始訓練'), h('p', {}, '選一份套餐，或從動作頁直接開始。'), h('a', { class: 'btn primary', href: '#/' }, '回首頁選套餐'));
  if (session.finished) return finishView();
  const s = session, st = S.current(s), ex = getEx(st.exerciseId), side = S.sideName(st.sides[s.side]), v = store.videoOf(st.exerciseId);
  const target = st.type === 'hold' ? `停 ${st.holdSeconds} 秒` : st.repsMin === st.repsMax ? `目標 ${st.repsMax} 下` : `目標 ${st.repsMin}–${st.repsMax} 下`;
  const running = timer && ['prep', 'hold'].includes(timer.kind);
  const cnt = h('strong', { class: 'count-num' }, s.count), doneBtn = h('button', { class: 'btn primary big', onclick: tapDone });
  const label = () => { cnt.textContent = session.count; doneBtn.textContent = session.count ? `完成，記 ${session.count} 下` : `完成，記 ${st.repsMax} 下`; };
  const count = d => () => { if (timer?.kind === 'rest') setTimer(null); setSession(S.setCount(session, session.count + d)); label(); };
  label(); buddy = h('div', { class: 'buddy' }); drawBuddy();
  const patch = p => setSession(S.patchStep(session, p));
  const wv = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 9999, step: 'any', value: st.weightValue ?? '', placeholder: '不記', 'aria-label': '重量', onchange: e => patch({ weightValue: e.target.value === '' ? null : Math.max(0, +e.target.value) }) });
  const bump = d => () => { const x = Math.max(0, Math.round(((+wv.value || 0) + d) * 100) / 100); wv.value = x; patch({ weightValue: x }); };
  return h('section', { class: 'stack train' },
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuenow': Math.round(S.progress(s) * 100), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': '訓練進度' }, h('i', { style: `width:${S.progress(s) * 100}%` })),
    h('header', {}, h('h1', {}, st.name, side && h('span', { class: 'side' }, side)), h('p', { class: 'lead' }, `第 ${s.set} 組，共 ${st.sets} 組・${target}`), st.originalId !== st.exerciseId && h('p', { class: 'note' }, `在家替代「${getEx(st.originalId)?.nameZh}」`)),
    st.weighted && h('div', { class: 'row weight' }, h('button', { class: 'btn round', 'aria-label': '減少重量', onclick: bump(-2.5) }, '−'), wv, h('select', { 'aria-label': '單位', value: st.weightUnit, onchange: e => patch({ weightUnit: e.target.value }) }, Object.entries(UNIT).map(([k, t]) => h('option', { value: k }, t))), h('button', { class: 'btn round', 'aria-label': '增加重量', onclick: bump(2.5) }, '＋')),
    st.type === 'reps'
      ? [h('div', { class: 'counter' }, h('button', { class: 'btn round', 'aria-label': '減一下', onclick: count(-1) }, '−'), h('button', { class: 'count', 'aria-label': '加一下', onclick: count(1) }, cnt, h('span', {}, '點一下，加一下'))), doneBtn]
      : running ? h('p', { class: 'lead center' }, '跟著上方倒數，呼吸保持順順的。') : h('button', { class: 'btn primary big', onclick: () => startHold() }, `開始${side ? side + '，' : ''}停 ${st.holdSeconds} 秒`),
    h('p', { class: 'safety' }, ex ? ex.safetyNotes[0] : '不舒服就停下來。'), buddy,
    v && more('跟影片做', player(v)),
    ex && more('動作怎麼做', artPair(ex, store.settings().exerciseArtStyleId), h('ol', {}, Object.values(ex.steps).map(x => h('li', {}, x))), paceOf(ex)),
    more(`全部動作（${s.index + 1}／${s.steps.length}）`, h('ul', { class: 'list' }, s.steps.map((x, i) => h('li', {}, h('button', { class: 'item', 'aria-current': i === s.index ? 'step' : null, onclick: act(async () => { setTimer(null); await setSession(S.goTo(session, i)); }) }, h('span', { class: 'grow' }, x.name), h('small', {}, x.skipped ? '略過' : `${Math.floor(x.done.length / x.sides.length)}／${x.sets} 組`)))))),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn small', disabled: !s.steps.some(x => x.done.length), onclick: act(async () => { const b = session, n = S.undoSet(b); if (n === b) return; setTimer(null); await saveLog(n, n.steps[n.index]); await setSession(n); toast('已復原上一組'); }) }, '復原上一組'),
      h('button', { class: 'btn small', onclick: act(async () => { setTimer(null); await setSession(S.skipStep(session)); if (session.finished) await done(); }) }, st.optional ? '這個不做' : '略過這個動作'),
      h('button', { class: 'btn small', onclick: act(async () => { if (await ask('結束訓練', '已完成的組數都有存下來。', '結束')) { setTimer(null); await setSession({ ...session, finished: true }); await done(); } }) }, '結束訓練')),
    h('p', { class: 'note' }, '畫面開著才會準時提醒；鎖住螢幕再回來，會顯示正確的剩餘或超過時間。'));
}
function finishView() {
  const did = session.steps.filter(x => x.done.length), eye = did.filter(x => x.kind === 'eyeRest');
  return h('section', { class: 'stack' }, poster('done', store.settings()), h('h1', {}, did.length ? '完成了，做得好！' : '這次先到這裡'),
    h('ul', { class: 'list' }, did.map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, x.name), h('small', {}, `${Math.ceil(x.done.length / x.sides.length)} 組`)))),
    eye.map(x => h('div', { class: 'card' }, h('p', {}, '眼睛現在感覺如何？'), h('div', { class: 'row' }, ['不太舒服', '普通', '比較舒服'].map((t, i) => h('button', { class: 'btn grow', 'aria-pressed': String(store.find('workoutLogs', x.logId)?.comfort === i + 1), onclick: act(() => store.update('workoutLogs', x.logId, { comfort: i + 1 })) }, t))))),
    h('button', { class: 'btn primary big', onclick: async () => { await setSession(null); setTimer(null); go('#/'); } }, '回首頁'), did.length > 0 && h('a', { class: 'btn', href: '#/logs' }, '看紀錄'));
}
export const isTraining = () => session && !session.finished;
