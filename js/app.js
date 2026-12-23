// 畫面與路由。樣式只用 class，不在這裡寫死顏色。
import { h, toast, sheet, ask, chips, more } from './ui.js';
import { loadContent, checkContentUpdate, content, getEx, appVersion } from './content.js';
import * as store from './store.js'; import * as M from './model.js'; import { parseBackup, summarize, BackupError } from './backup.js';
import { drawChart, RANGES, inRange } from './chart.js'; import { applyTheme, artPair, paceOf, poster, companion, styleOptions, place, player, shrinkImage, youtubeId, saveVideoFile, saveYoutube, deleteVideo, contentVideos, downloadVideos } from './media.js';
import { initTraining, trainView, begin, startRest, isTraining, drawTimer, session } from './training.js'; import { isStandalone, isIOS, inAppBrowser, beep } from './device.js';

const view = document.getElementById('view'), MOD = [['strength', '重訓'], ['stretch', '伸展放鬆'], ['posture', '體態困擾']];
const PART = { strength: [['legs', '腿部'], ['glutes', '臀部'], ['back', '背部'], ['chest', '胸部'], ['shoulders', '肩部'], ['arms', '手臂'], ['core', '核心'], ['calves', '小腿']], stretch: [['neck', '頸肩'], ['chestShoulder', '胸口'], ['lowerBack', '腰背'], ['hip', '髖部'], ['hamstring', '腿後側'], ['calf', '小腿'], ['eyes', '眼睛']] };
const EQ = { bodyweight: '徒手', band: '彈力帶', dumbbell: '啞鈴', barbell: '槓鈴', machine: '固定器械', cable: '滑輪', pullupbar: '單槓', bench: '長椅' };
const LV = { beginner: '初學', strength: '肌力', hypertrophy: '肌肥大', stretch: '伸展' }, LVT = { beginner: '先把動作學穩', strength: '讓力氣變大', hypertrophy: '讓肌肉變大' }, ROLE = { agonist: '主要出力', synergist: '幫忙出力', stabilizer: '穩定身體' };
const partName = e => PART[e.module].find(p => p[0] === e.bodyPart)?.[1] || '', partOf = e => `${partName(e)}・${e.equipment.map(q => EQ[q]).join('＋')}`;
const go = x => { if (location.hash === x) render(); else location.hash = x; };
const day = t => new Date(t).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short' });
const wt = s => `${s.weightValue} ${M.UNIT[s.weightUnit]}`, sec = n => n >= 60 && n % 60 === 0 ? `${n / 60} 分鐘` : n > 60 ? `${Math.floor(n / 60)} 分 ${n % 60} 秒` : `${n} 秒`;
const plain = (d, ex) => `${ex.sides === 'left_right' ? '左右各' : ''}${d.holdSeconds != null ? `停 ${d.holdSeconds} 秒` : `做 ${d.repsMin}–${d.repsMax} 下`}、休息 ${sec(d.restSeconds)}、做 ${d.sets} 組`;
const link = (href, title, sub, extra) => h('a', { class: 'item', href }, h('span', { class: 'grow' }, title, sub && h('small', {}, sub)), extra || h('span', { 'aria-hidden': 'true' }, '›'));
const head = (title, back) => h('header', { class: 'row head' }, back && h('a', { class: 'btn round', href: back, 'aria-label': '返回' }, '‹'), h('h1', { class: 'grow' }, title));
const seg = (label, opts, val, f) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, opts.map(([v, t]) => h('button', { 'aria-pressed': String(v === val), onclick: () => f(v) }, t)));
const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);
const select = (opts, value, f) => h('select', { value, onchange: e => f(e.target.value) }, opts.map(([v, t]) => h('option', { value: v }, t)));
const check = (label, on, f) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: on, onchange: e => f(e.target.checked) }), h('span', {}, label));
const setS = async p => { await store.setSettings(p); applyTheme(store.settings()); render(); };

/* ===== 首頁 ===== */
function home() {
  const s = store.settings(), rs = store.routines(), r = rs.find(x => x.id === s.homeRoutineId) || rs[0], w = M.weekSummary(store.logs());
  return h('section', { class: 'stack' }, poster('welcome', s), notices(), h('h1', { class: 'sr' }, '首頁'),
    seg('場景', [['home', '在家'], ['gym', '健身房']], s.scene, v => setS({ scene: v })),
    isTraining() ? h('a', { class: 'btn primary big', href: '#/train' }, `繼續「${session.name}」`)
      : r ? [chips('選套餐', rs.map(x => [x.id, x.name, 'user-text']), r.id, v => setS({ homeRoutineId: v })), r.items.length ? h('button', { class: 'btn primary big', onclick: () => begin(r.name, r.items, r.id) }, `開始（${r.items.length} 個動作）`) : h('a', { class: 'btn primary big', href: '#/routine/' + encodeURIComponent(r.id) }, '加入動作')]
      : h('a', { class: 'btn primary big', href: '#/routines' }, '建立第一份套餐'),
    h('div', { class: 'entries' }, MOD.map(([m, t]) => h('a', { class: 'entry', href: '#/find?m=' + m, 'data-icon': m }, t))),
    h('p', { class: 'note center' }, `本週重訓 ${w.strengthDays} 天・伸展 ${w.stretchDays} 天`));
}
function notices() {
  if (!isStandalone() && isIOS()) return h('a', { class: 'notice', href: '#/install' }, h('b', {}, '先加入主畫面，再開始記錄'), h('span', {}, '在瀏覽器分頁裡，紀錄可能會被系統清掉。看怎麼加入 ›'));
  const first = store.logs().map(l => l.createdAt).sort()[0], base = store.meta.lastBackupAt || first;
  if (first && Date.now() - Date.parse(base) > store.settings().backupEveryDays * 864e5) return h('a', { class: 'notice', href: '#/backup' }, h('b', {}, '好一陣子沒備份了'), h('span', {}, '匯出一份存到雲端，換手機也不怕 ›'));
}

/* ===== 找動作 ===== */
function find(q) {
  const m = q.get('m') || 'strength', set = (k, v) => { const n = new URLSearchParams(q); v ? n.set(k, v) : n.delete(k); history.replaceState(null, '', '#/find?' + n); render(true); };
  const tabs = seg('模組', MOD, m, v => go('#/find?m=' + v));
  if (m === 'posture') return h('section', { class: 'stack' }, head('體態困擾'), tabs, h('p', { class: 'note' }, '用生活情境幫你找到輕量練習，不是診斷。'), h('div', { class: 'list' }, content.posture.map(p => link('#/posture/' + p.id, p.name, p.lifeContextSubtitle))));
  const s = store.settings(), out = h('div', { class: 'list' }), num = h('p', { class: 'note' });
  const list = () => {
    let l = content.exercises.filter(e => e.module === m && (!q.get('part') || e.bodyPart === q.get('part')) && (!q.get('eq') || e.equipment.includes(q.get('eq'))) && (!q.get('fav') || store.isFav(e.id)) && (q.get('all') || M.canDo(e, s)));
    l = M.searchExercises(l, q.get('q') || '', content.muscles); num.textContent = `${l.length} 個動作`;
    out.replaceChildren(...(l.length ? l.map(e => link('#/ex/' + e.id, e.nameZh, `${partOf(e)}`, store.isFav(e.id) && h('span', { 'aria-label': '已收藏' }, '★'))) : [h('div', { class: 'card' }, h('p', {}, q.get('fav') ? '還沒有收藏。打開動作頁，點「收藏」就會出現在這裡。' : '找不到符合的動作。'), h('button', { class: 'btn', onclick: () => go('#/find?m=' + m + '&all=1') }, '清除篩選，看全部'))]));
  };
  const input = h('input', { type: 'search', class: 'search', placeholder: '找動作、肌肉或英文名', 'aria-label': '搜尋動作', value: q.get('q') || '', oninput: e => { e.target.value ? q.set('q', e.target.value) : q.delete('q'); history.replaceState(null, '', '#/find?' + q); list(); } });
  list();
  return h('section', { class: 'stack' }, head('找動作'), tabs, m === 'stretch' && companion('stretch', 'stretch', s), input,
    chips('部位', [['', '全部部位'], ...PART[m]], q.get('part') || '', v => set('part', v)),
    m === 'strength' && chips('器材', [['', '全部器材'], ...Object.entries(EQ).filter(([k]) => k !== 'bench')], q.get('eq') || '', v => { if (v && s.scene === 'home' && !s.homeEquipment.includes(v)) q.set('all', '1'); set('eq', v); }),
    h('div', { class: 'chips' }, h('button', { class: 'chip', 'aria-pressed': String(!!q.get('fav')), onclick: () => set('fav', q.get('fav') ? '' : '1') }, '★ 只看收藏'), m === 'strength' && s.scene === 'home' && h('button', { class: 'chip', 'aria-pressed': String(!q.get('all')), onclick: () => set('all', q.get('all') ? '' : '1') }, '在家可練')), num, out);
}

/* ===== 動作頁 ===== */
function exercise(id) {
  const e = getEx(id); if (!e) return missing(); const s = store.settings(), last = M.lastWeight(store.logs(), e.id), v = store.videoOf(e.id);
  const sib = content.exercises.filter(x => x.module === e.module && x.bodyPart === e.bodyPart), i = sib.indexOf(e), prev = sib[i - 1], next = sib[i + 1];
  const d = e.dosage.find(x => x.level === s.level) || e.dosage[0], fav = store.isFav(e.id), eye = e.logKind === 'eyeRest';
  return h('section', { class: 'stack' }, head(e.nameZh, '#/find?m=' + e.module), h('p', { class: 'note' }, `${e.nameEn}・${partOf(e)}`),
    e.redFlags?.length > 0 && flags({ emergency: [], soon: e.redFlags, clinic: [] }, '出現這些情況先不要練，立即就醫'),
    artPair(e, s.exerciseArtStyleId),
    h('div', { class: 'card dose' }, e.dosage.length > 1 && chips('目標', e.dosage.map(x => [x.level, LV[x.level]]), d.level, x => setS({ level: x })), LVT[d.level] && h('small', {}, `${LV[d.level]}：${LVT[d.level]}`), h('p', { class: 'lead' }, plain(d, e)),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary grow', onclick: () => begin(e.nameZh, [{ exerciseId: e.id, exact: true }]) }, '開始做'), h('button', { class: 'btn', onclick: () => startRest(d.restSeconds) }, `計時休息 ${sec(d.restSeconds)}`)),
      h('p', { class: 'safety' }, e.safetyNotes.join(' ')), h('small', {}, `參考劑量，可依當天狀態調整。${e.dosageNote || ''}`)),
    h('div', { class: 'row' }, h('button', { class: 'btn grow', 'aria-pressed': String(fav), onclick: async () => { await store.toggleFav(e.id); render(true); } }, fav ? '★ 已收藏' : '☆ 收藏'), h('button', { class: 'btn grow', onclick: () => addTo(e) }, '＋ 加入套餐')),
    h('div', { class: 'card' }, h('h2', {}, '怎麼做'), h('ol', { class: 'steps' }, [['準備', e.steps.preparation], ['動作', e.steps.action], ['控制', e.steps.control]].map(([a, b]) => h('li', {}, h('b', {}, a), b))), paceOf(e)),
    e.module === 'strength' && weightCard(e, last),
    more('常見錯誤', h('ul', {}, e.commonErrors.map(x => h('li', {}, h('b', {}, x.error), '：', x.correction)))),
    (e.muscles.length > 0 || e.biomechanics?.length > 0) && more(!e.muscles.length ? '為什麼這樣做' : e.biomechanics?.length > 1 ? '肌肉與發力重點' : '用到哪些肌肉', Object.keys(ROLE).map(r => { const l = e.muscles.filter(x => x.role === r); return l.length > 0 && h('p', { class: 'muscle ' + r }, h('b', {}, ROLE[r]), l.map(x => content.muscles[x.muscleId].nameZh).join('、')); }), e.biomechanics?.length > 1 ? h('ul', {}, e.biomechanics.map(x => h('li', {}, x))) : h('p', { class: 'note' }, e.biomechanics?.[0])),
    swaps(e),
    more(v ? '示範影片' : '加入示範影片', videoBox(e, v)),
    eye && h('p', { class: 'note' }, '這是眼睛休息提醒，不是視力治療。'),
    more('內容來源', h('p', {}, e.source.name, e.source.url && [' ', h('a', { href: e.source.url, target: '_blank', rel: 'noopener' }, e.source.id)]), h('p', {}, `整理日期 ${e.reviewedAt}・${e.reviewStatus === 'placeholder' ? '暫用內容，之後會更新' : '尚未經專業人員審閱'}`)),
    h('div', { class: 'row' }, prev ? h('a', { class: 'btn grow', href: '#/ex/' + prev.id }, '‹ ' + prev.nameZh) : h('span', { class: 'grow' }), next ? h('a', { class: 'btn grow', href: '#/ex/' + next.id }, next.nameZh + ' ›') : h('span', { class: 'grow' })));
}
/** 換個動作：退階、進階、替代、同肌群。沒填的組不出現；原本就有的「在家替代」併進替代動作 */
function swaps(e) {
  const alt = [...(e.alternatives || [])]; if (e.homeAltId && !alt.some(x => x.id === e.homeAltId)) alt.push({ id: e.homeAltId, why: '在家也能做' });
  const row = x => { const t = x.id && getEx(x.id); return t ? link('#/ex/' + t.id, t.nameZh, x.why || partOf(t)) : x.name && h('div', { class: 'item' }, h('span', { class: 'grow' }, x.name, x.why && h('small', {}, x.why))); };
  const g = [['太難的話（退階）', e.regressions], ['想更有挑戰（進階）', e.progressions], ['換一個做（替代動作）', alt], ['同肌群還可以做', e.sameMuscle]].map(([t, l]) => [t, (l || []).map(row).filter(Boolean)]).filter(x => x[1].length);
  return g.length > 0 && more('換個動作', g.map(([t, l]) => h('div', { class: 'swap' }, h('h3', {}, t), h('div', { class: 'list' }, l))));
}
function weightCard(e, last) {
  const s = store.settings(), logs = store.logs(), labels = [...new Set(logs.filter(l => l.exerciseId === e.id && l.equipmentLabel).map(l => l.equipmentLabel))], pts = M.seriesKeys(logs, e.id);
  const w = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 9999, step: 'any', required: true, value: last?.weightValue ?? '' }), r = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 999, value: last?.reps ?? 10 }), u = select(Object.entries(M.UNIT), last?.weightUnit ?? s.weightUnit, () => {}), q = h('input', { class: 'user-text', list: 'eq-labels', maxlength: 40, placeholder: '例如：一樓靠窗', value: last?.equipmentLabel ?? '' });
  q.addEventListener('change', () => { const l = M.lastWeight(logs, e.id, q.value.trim()); if (l) { w.value = l.weightValue; u.value = l.weightUnit; } });
  return h('div', { class: 'card' }, h('h2', {}, '重量'), h('p', { class: 'lead' }, last ? ['上次 ', wt(last), last.reps ? `・${last.reps} 下` : '', h('small', {}, `${day(last.performedAt)}`, last.equipmentLabel && h('span', { class: 'user-text' }, `・${last.equipmentLabel}`))] : '還沒有紀錄'),
    h('details', {}, h('summary', {}, '記一筆'), h('form', { class: 'form', onsubmit: async ev => { ev.preventDefault(); await store.add('workoutLogs', { kind: 'strength', exerciseId: e.id, exerciseNameSnapshot: e.nameZh, equipmentLabel: q.value.trim(), performedAt: new Date().toISOString(), sets: [M.makeSet({ weightValue: +w.value, weightUnit: u.value, reps: +r.value || null })], note: '' }); toast('已記錄'); render(true); } },
      h('div', { class: 'row' }, field('重量', w), field('單位', u), field('次數', r)), field('器材名稱（可不填）', q), h('datalist', { id: 'eq-labels' }, labels.map(x => h('option', { value: x }))), h('button', { class: 'btn primary' }, '存下來'))),
    pts.length > 0 && h('details', { open: curve.id === e.id }, h('summary', {}, '進步曲線'), curveBox(e, logs, pts)));
}
const curve = { id: null, key: null, metric: 'max', range: '3M' };
function curveBox(e, logs, keys) {
  const box = h('div', { class: 'stack' }), pick = p => { Object.assign(curve, p, { id: e.id }); draw(); };
  const draw = () => {
    const key = keys.some(k => k.key === curve.key) ? curve.key : keys[0].key, unit = key === 'kg' ? '公斤' : '格', all = M.chartPoints(logs, e.id, key, curve.metric), p = inRange(all, curve.range), info = h('p', { class: 'chart-info' });
    box.replaceChildren(...[keys.length > 1 && chips('器材', keys.map(k => { const n = k.key.startsWith('plate|') && k.key.slice(6); return [k.key, n ? ['格｜', h('span', { class: 'user-text' }, n)] : k.label]; }), key, v => pick({ key: v })), chips('看什麼', [['max', '最大重量'], ['e1rm', '推估一次最大'], ['volume', '總訓練量']], curve.metric, v => pick({ metric: v })), seg('期間', RANGES, curve.range, v => pick({ range: v })),
      p.length >= 2 ? drawChart(p, unit, x => { info.replaceChildren(`${day(x.x)}・${x.y} ${unit}${x.reps ? `・${x.reps} 下` : ''}`, x.label ? h('span', { class: 'user-text' }, `・${x.label}`) : ''); }) : h('p', { class: 'note' }, '這段期間至少要有 2 筆紀錄，才會畫出曲線。'), p.length >= 2 && info,
      curve.metric === 'e1rm' && h('small', {}, '用重量和次數推算，只供參考。'), h('ul', { class: 'list' }, all.slice(-5).reverse().map(x => h('li', { class: 'item' }, h('span', { class: 'grow' }, day(x.x), x.label && h('small', { class: 'user-text' }, x.label)), `${x.y} ${unit}`)))].filter(Boolean));
  };
  draw(); return box;
}
function videoBox(e, v) {
  if (v) return h('div', { class: 'stack' }, player(v), h('small', { class: 'user-text' }, v.title), h('button', { class: 'btn small', onclick: async () => { if (await ask('刪除影片', '只會刪掉這台裝置上的影片，不影響訓練紀錄。', '刪除', true)) { await deleteVideo(v); render(true); } } }, '刪除影片'));
  const yt = h('input', { type: 'url', placeholder: '貼上 YouTube 網址' });
  return h('div', { class: 'stack' }, h('label', { class: 'btn' }, '從手機選影片', h('input', { type: 'file', accept: 'video/*', class: 'sr', onchange: async ev => { const f = ev.target.files[0]; if (!f) return; toast('正在存影片…'); try { await saveVideoFile(e.id, f); toast('已存到這台裝置，沒有網路也能看'); } catch { toast('影片沒有存到，可能是空間不夠。'); } render(true); } })),
    h('div', { class: 'row' }, yt, h('button', { class: 'btn', onclick: async () => { const id = youtubeId(yt.value); if (!id) return toast('這不是 YouTube 影片網址。'); await saveYoutube(e.id, id); render(true); } }, '加入')));
}
function addTo(e) {
  const box = h('div', { class: 'list' }), draw = () => box.replaceChildren(...store.routines().map(r => { const on = r.items.some(i => i.exerciseId === e.id); return h('button', { class: 'item', 'aria-pressed': String(on), onclick: async () => { await store.update('routines', r.id, { items: on ? r.items.filter(i => i.exerciseId !== e.id) : [...r.items, { exerciseId: e.id }] }); draw(); } }, h('span', { class: 'grow user-text' }, r.name), on ? '✓ 已加入' : '＋'); }));
  draw(); sheet('加入哪份套餐？', box);
}
function flags(f, title = '出現這些情況先不要練，去看醫生') {
  const g = (t, l, c) => l.length > 0 && h('div', { class: 'flag ' + c }, h('b', {}, t), h('ul', {}, l.map(x => h('li', {}, x))));
  return h('div', { class: 'card flags', role: 'note' }, h('h2', {}, title), g('立即去急診或打 119', f.emergency, 'emergency'), g('盡快就醫', f.soon, 'soon'), g('安排門診檢查', f.clinic, 'clinic'));
}

/* ===== 體態 ===== */
function postureView(id) {
  const p = content.posture.find(x => x.id === id); if (!p) return missing(); const ul = l => h('ul', {}, l.map(x => h('li', {}, x)));
  return h('section', { class: 'stack' }, head(p.name, '#/find?m=posture'), h('p', {}, p.lifeContextSubtitle), flags(p.redFlags),
    h('div', { class: 'card' }, h('h2', {}, '這一頁要練什麼'), h('p', {}, p.goal)), more('自我檢查', ul(p.selfCheck), h('small', {}, '這是自我檢查，不是診斷。')), more('可能的原因', ul(p.causes)),
    h('div', { class: 'card' }, h('h2', {}, '輕量練習'), h('ol', { class: 'steps' }, p.practiceSteps.map(x => h('li', {}, x))), h('p', { class: 'lead' }, `口訣：${p.cue}`), h('button', { class: 'btn primary big', onclick: () => begin(p.name + '練習', p.relatedExerciseIds.map(exerciseId => ({ exerciseId, level: 'beginner' }))) }, '沒有上面的情況，開始練習')),
    more('常見錯誤', ul(p.commonErrors)), h('div', { class: 'list' }, p.relatedExerciseIds.map(getEx).map(e => link('#/ex/' + e.id, e.nameZh, partOf(e)))),
    more('參考資料與說明', h('ul', {}, p.references.map(r => h('li', {}, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.title)))), h('p', { class: 'note' }, content.disclaimer)));
}

/* ===== 套餐 ===== */
function routinesView() {
  const s = store.settings(), any = store.routines().length > 0;
  return h('section', { class: 'stack' }, head('套餐'), companion('welcome', any ? 'routines' : 'empty', s), !any && h('p', { class: 'card' }, '還沒有套餐。新增一份，把想做的動作放進去，之後一按就能開始。'), h('div', { class: 'list' }, store.routines().map(r => h('div', { class: 'item' }, h('a', { class: 'grow', href: '#/routine/' + encodeURIComponent(r.id) }, h('span', { class: 'user-text' }, r.name), h('small', {}, `${r.items.length} 個動作・點這裡編輯`)), r.items.length > 0 && h('button', { class: 'btn primary', onclick: () => begin(r.name, r.items, r.id) }, '開始')))),
    h('button', { class: 'btn', onclick: async () => { const r = await store.add('routines', { name: '新套餐', items: [], sortOrder: Math.max(0, ...store.routines().map(x => x.sortOrder)) + 1 }); go('#/routine/' + r.id); } }, '＋ 新增套餐'));
}
function routineView(id) {
  const r = store.find('routines', id); if (!r || r.deletedAt) return missing(); const s = store.settings(), save = async items => { await store.update('routines', id, { items }); render(true); };
  const row = (it, i) => {
    const e = getEx(it.exerciseId); if (!e) return h('div', { class: 'item' }, h('span', { class: 'grow' }, '這個動作已不在圖鑑裡'), h('button', { class: 'btn small', onclick: () => save(r.items.filter((_, k) => k !== i)) }, '移除'));
    const d = e.dosage.find(x => x.level === (it.level || s.level)) || e.dosage[0], alt = M.resolveForScene(e, s, getEx), set = (k, v) => save(r.items.map((x, n) => n === i ? { ...x, [k]: v === '' ? undefined : typeof v === 'string' && k !== 'level' ? Math.max(1, Math.round(+v)) : v } : x)), move = n => { const l = [...r.items]; [l[i], l[i + n]] = [l[i + n], l[i]]; save(l); };
    const n = (label, k, val, max) => field(label, h('input', { type: 'number', inputmode: 'numeric', min: 1, max, value: it[k] ?? val, onchange: ev => set(k, ev.target.value) }));
    const eff = { ...d, sets: it.setsOverride ?? d.sets, repsMin: it.repsOverride ?? d.repsMin, repsMax: it.repsOverride ?? d.repsMax, holdSeconds: d.holdSeconds != null ? it.holdSecondsOverride ?? d.holdSeconds : null, restSeconds: it.restSecondsOverride ?? d.restSeconds };
    return h('details', { class: 'card routine-item', open: openItem === id + i, ontoggle: ev => { if (ev.target.open) openItem = id + i; else if (openItem === id + i) openItem = null; } }, h('summary', {}, h('span', { class: 'grow' }, e.nameZh, h('small', {}, plain(eff, e).replace(/(\d+)–\1 下/, '$1 下')), alt !== e && h('small', {}, `在家會改做：${alt.nameZh}`))),
      e.dosage.length > 1 && chips('目標', [['', '照設定'], ...e.dosage.map(x => [x.level, LV[x.level]])], it.level || '', v => set('level', v)),
      h('div', { class: 'row' }, n('組數', 'setsOverride', d.sets, 20), d.holdSeconds != null ? n(d.holdMin ? `停留秒數（建議 ${d.holdMin}–${d.holdMax}）` : '停留秒數', 'holdSecondsOverride', d.holdSeconds, 600) : n('次數', 'repsOverride', d.repsMax, 200), n('休息秒數', 'restSecondsOverride', d.restSeconds, 900)),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn small', disabled: i === 0, onclick: () => move(-1) }, '往上'), h('button', { class: 'btn small', disabled: i === r.items.length - 1, onclick: () => move(1) }, '往下'), h('button', { class: 'btn small', onclick: async () => { const old = r.items; await save(old.filter((_, k) => k !== i)); toast('已移除', '復原', () => save(old)); } }, '移除'), h('a', { class: 'btn small', href: '#/ex/' + e.id }, '看動作')));
  };
  const vids = contentVideos(r.items.map(i => i.exerciseId));
  return h('section', { class: 'stack' }, head('編輯套餐', '#/routines'), field('套餐名稱', h('input', { class: 'user-text', maxlength: 30, value: r.name, onchange: async ev => { await store.update('routines', id, { name: ev.target.value.trim() || '未命名' }); toast('已儲存'); } })),
    r.items.length ? h('button', { class: 'btn primary big', onclick: () => begin(r.name, r.items, r.id) }, '開始') : h('p', { class: 'card' }, '還沒有動作。到「找動作」打開一個動作，點「加入套餐」。'), h('div', { class: 'stack' }, r.items.map(row)), h('a', { class: 'btn', href: '#/find' }, '＋ 找動作加入'),
    vids.length > 0 && h('button', { class: 'btn', onclick: async () => { try { await downloadVideos(vids, (a, b) => toast(`下載影片 ${a}／${b}`)); } catch { toast('有影片沒下載成功，請確認網路和空間。'); } } }, '下載這份套餐的影片'),
    h('button', { class: 'btn small danger', onclick: async () => { await store.drop('routines', id); go('#/routines'); toast('已刪除套餐', '復原', async () => { await store.undrop('routines', id); render(true); }); } }, '刪除套餐'));
}
let openItem = null;

/* ===== 紀錄 ===== */
function logsView() {
  const logs = store.logs().sort((a, b) => b.performedAt.localeCompare(a.performedAt)), w = M.weekSummary(logs);
  if (!logs.length) return h('section', { class: 'stack' }, head('紀錄'), companion('welcome', 'empty', store.settings()), h('p', { class: 'card' }, '還沒有紀錄。完成一組，這裡就會自動出現。'), h('a', { class: 'btn primary', href: '#/' }, '去首頁開始'));
  const latest = [...new Set(logs.map(l => l.exerciseId))].map(id => ({ id, name: getEx(id)?.nameZh || logs.find(l => l.exerciseId === id).exerciseNameSnapshot, w: M.lastWeight(logs, id) })).filter(x => x.w);
  const setText = l => { const g = []; for (const s of l.sets) { const t = [s.weightValue != null && wt(s), s.reps != null && `${s.reps} 下`, s.holdSeconds != null && `${s.holdSeconds} 秒`].filter(Boolean).join('×'), p = g.at(-1); if (p?.t === t) p.n++; else g.push({ t, n: 1 }); } return g.map(x => x.n > 1 ? `${x.t}（${x.n} 次）` : x.t).join('、'); };
  const byDay = Map.groupBy ? [...Map.groupBy(logs, l => new Date(l.performedAt).toDateString()).values()] : Object.values(logs.reduce((a, l) => ((a[new Date(l.performedAt).toDateString()] ??= []).push(l), a), {}));
  return h('section', { class: 'stack' }, head('紀錄'), companion('welcome', 'logs', store.settings()), h('div', { class: 'week' }, [['重訓', w.strengthDays + ' 天'], ['伸展', w.stretchDays + ' 天'], ['眼睛休息', w.eyeRest + ' 次']].map(([a, b]) => h('div', {}, h('strong', {}, b), h('small', {}, '本週' + a)))), w.strengthDays === 1 && h('p', { class: 'note' }, '這週已經練 1 天，很好。有力氣再加 1 天。'),
    latest.length > 0 && more('上次重量', h('div', { class: 'list' }, latest.map(x => link('#/ex/' + x.id, x.name, [day(x.w.performedAt), x.w.equipmentLabel && h('span', { class: 'user-text' }, `・${x.w.equipmentLabel}`)], h('b', {}, wt(x.w)))))),
    byDay.slice(0, logsShown).map(l => h('div', { class: 'card' }, h('h2', {}, day(l[0].performedAt)), l.map(x => h('div', { class: 'item' }, h('a', { class: 'grow', href: '#/ex/' + x.exerciseId }, x.exerciseNameSnapshot, h('small', {}, setText(x))), h('button', { class: 'btn small', 'aria-label': `刪除 ${x.exerciseNameSnapshot} 紀錄`, onclick: async () => { await store.drop('workoutLogs', x.id); render(true); toast('已刪除', '復原', async () => { await store.undrop('workoutLogs', x.id); render(true); }); } }, '刪除'))))),
    byDay.length > logsShown && h('button', { class: 'btn', onclick: () => { logsShown += 30; render(true); } }, '看更早的'));
}
let logsShown = 14;

/* ===== 設定 ===== */
function settingsView() {
  const s = store.settings();
  return h('section', { class: 'stack' }, head('設定'), h('div', { class: 'list' }, link('#/theme', '外觀與海報'), link('#/backup', '備份與換裝置'), link('#/storage', '影片與儲存空間'), !isStandalone() && link('#/install', '加入手機主畫面'), link('#/about', '安全說明與內容來源')),
    more('家裡有的器材', h('p', { class: 'note' }, '選「在家」時，只會安排這些器材的動作。'), Object.entries(EQ).filter(([k]) => ['band', 'dumbbell', 'bench', 'pullupbar', 'barbell'].includes(k)).map(([k, t]) => check(t, s.homeEquipment.includes(k), on => store.setSettings({ homeEquipment: on ? [...s.homeEquipment, k] : s.homeEquipment.filter(x => x !== k) }).then(() => render(true))))),
    h('div', { class: 'card' }, h('h2', {}, '訓練'), field('常用重量單位', select(Object.entries(M.UNIT), s.weightUnit, v => setS({ weightUnit: v }))), check('時間到發出聲音', s.sound, v => setS({ sound: v })), h('button', { class: 'btn small', onclick: () => beep(2) }, '試聽'), check('訓練時螢幕保持亮著', s.wakeLock, v => setS({ wakeLock: v })), h('p', { class: 'note' }, '鎖住螢幕或切到別的 App 時，沒辦法準時響。回來後會顯示正確時間。')));
}
function themeView() {
  const s = store.settings(), t = content.themes, so = styleOptions(s), opt = l => l.map(x => [x.id, x.name]), tr = { ...s.backgroundTransform }, box = poster('welcome', s, { force: true }); box.classList.add('editing');
  const img = () => box.querySelector('img'), show = () => img() && place(img(), tr), save = () => store.setSettings({ backgroundTransform: { ...tr } }), pts = new Map(); let base;
  const zoom = h('input', { type: 'range', min: 1, max: 4, step: .01, value: tr.scale, 'aria-label': '放大縮小', oninput: e => { tr.scale = +e.target.value; show(); }, onchange: save });
  const snap = () => { const p = [...pts.values()]; base = { ...tr, cx: p.reduce((a, x) => a + x.x, 0) / p.length, cy: p.reduce((a, x) => a + x.y, 0) / p.length, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); snap(); });
  box.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const p = [...pts.values()], cx = p.reduce((a, x) => a + x.x, 0) / p.length, cy = p.reduce((a, x) => a + x.y, 0) / p.length, c = v => Math.max(-150, Math.min(150, v)); tr.x = c(base.x + (cx - base.cx) / box.clientWidth * 100); tr.y = c(base.y + (cy - base.cy) / box.clientHeight * 100); if (p.length > 1 && base.d) { tr.scale = Math.max(1, Math.min(4, base.scale * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / base.d)); zoom.value = tr.scale; } show(); });
  for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, e => { pts.delete(e.pointerId); if (pts.size) snap(); else save(); });
  return h('section', { class: 'stack' }, head('外觀與海報', '#/settings'), box, h('p', { class: 'note' }, '拖一拖圖片可以移動，兩指或下面的拉桿可以放大。'), zoom,
    h('div', { class: 'row wrap' }, h('label', { class: 'btn' }, '換成自己的圖片', h('input', { type: 'file', accept: 'image/*', class: 'sr', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { const key = 'bg:' + crypto.randomUUID(), old = s.backgroundImageId; await store.putImage(key, await shrinkImage(f)); await setS({ backgroundImageId: key, backgroundTransform: { x: 0, y: 0, scale: 1 } }); if (old) store.delImage(old); } catch { toast('這張圖片打不開，換一張試試。'); } } })), h('button', { class: 'btn', onclick: () => setS({ backgroundTransform: { x: 0, y: 0, scale: 1 } }) }, '回到原位'), s.backgroundImageId && h('button', { class: 'btn', onclick: async () => { const k = s.backgroundImageId; await setS({ backgroundImageId: null }); store.delImage(k); } }, '拿掉圖片')),
    h('div', { class: 'card' }, field('角色', select(opt(t.characters), s.characterId, v => setS({ characterId: v, backgroundTransform: { x: 0, y: 0, scale: 1 } }))), t.characters.length > 1 && field('角色畫風', select(so.packs, s.stylePackId, v => setS({ stylePackId: v }))), field('配色', select(opt(t.colorThemes), s.colorThemeId, v => setS({ colorThemeId: v }))), field('明暗', select([['auto', '跟手機一樣'], ['light', '亮色'], ['dark', '深色']], s.colorMode, v => setS({ colorMode: v }))), field('動作圖', select(so.arts, s.exerciseArtStyleId, v => setS({ exerciseArtStyleId: v }))), check('低調模式（不顯示海報）', s.lowKey, v => setS({ lowKey: v })), check('海報輕微動態', s.motion, v => setS({ motion: v }))));
}
function backupView() {
  const auto = store.meta.autoBackups || [], last = store.meta.lastBackupAt;
  const exp = async () => {
    const f = store.exportData(), name = `sun-運動備份_${new Date().toLocaleDateString('sv-SE').replaceAll('-', '')}.json`, file = new File([JSON.stringify(f)], name, { type: 'application/json' });
    try {
      if ((isIOS() || /Android/.test(navigator.userAgent)) && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const u = URL.createObjectURL(file); h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
      await store.setMeta('lastBackupAt', new Date().toISOString()); render(true); toast('已匯出備份檔');
    } catch (e) { if (e.name !== 'AbortError') toast('沒有匯出成功，請再試一次。'); }
  };
  const preview = (f, restore) => {
    const a = summarize(f.data), m = store.planFor('merge', f).stat, r = store.planFor('replace', f).stat; let d;
    const run = async mode => { d.close(); if (mode === 'replace' && !await ask(restore ? '復原資料' : '用備份檔取代', `這台裝置上有 ${r.removed} 筆備份檔裡沒有的資料會被移除。匯入前會自動留一份，可以復原。`, restore ? '確定復原' : '取代', true)) return; try { await store.applyImport(mode, f); applyTheme(store.settings()); render(); toast(restore ? '已復原' : '匯入完成'); } catch { toast('沒有匯入成功，原本的資料沒有改變。'); } };
    d = sheet(restore ? '復原到這個時候' : '匯入前先看看', h('p', {}, `備份時間：${new Date(f.exportedAt).toLocaleString('zh-TW')}${f.deviceLabel ? `（${f.deviceLabel}）` : ''}`), h('p', {}, `紀錄 ${a.logs} 筆${a.from ? `（${day(a.from)} 到 ${day(a.to)}）` : ''}、套餐 ${a.routines} 份、收藏 ${a.favorites} 個`),
      !restore && h('p', { class: 'card' }, `合併後：新增 ${m.added}、更新 ${m.updated}、刪除 ${m.deleted}。這台比較新的 ${m.keptLocal} 筆會保留。`), !restore && h('button', { class: 'btn primary big', onclick: () => run('merge') }, '合併（建議）'), h('button', { class: restore ? 'btn primary big' : 'btn', onclick: () => run('replace') }, restore ? '復原' : '改用備份檔取代全部'));
  };
  return h('section', { class: 'stack' }, head('備份與換裝置', '#/settings'), h('p', {}, last ? `上次匯出：${new Date(last).toLocaleString('zh-TW')}` : '還沒有匯出過。'), h('button', { class: 'btn primary big', onclick: exp }, '匯出備份檔'), h('label', { class: 'btn' }, '匯入備份檔', h('input', { type: 'file', accept: '.json,application/json', class: 'sr', onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { if (f.size > 5e7) throw new BackupError('檔案太大，不像是備份檔。'); preview(parseBackup(await f.text())); } catch (x) { toast(x instanceof BackupError ? x.message : '這個檔案打不開。'); } } })),
    h('div', { class: 'card' }, h('h2', {}, '兩台裝置怎麼同步'), h('ol', { class: 'steps' }, ['在這台按「匯出備份檔」，存到你的雲端硬碟。', '另一台打開本程式，匯入同一個檔案，選「合併」。', '另一台再匯出一次，拿回這台合併，兩邊就一樣了。'].map(x => h('li', {}, x)))), h('p', { class: 'note' }, '備份不含影片檔和自己的海報圖片。'),
    auto.length > 0 && more('匯入前自動留的備份', h('div', { class: 'list' }, auto.map(b => h('button', { class: 'item', onclick: () => preview(parseBackup(JSON.stringify(b)), true) }, h('span', { class: 'grow' }, new Date(b.exportedAt).toLocaleString('zh-TW')), '查看')))));
}
function storageView() {
  const vids = M.alive(store.data.videos).filter(v => v.kind === 'file'), total = vids.reduce((n, v) => n + v.size, 0), mb = n => `${(n / 1048576).toFixed(1)} MB`, use = h('p', {}, '計算中…');
  (async () => { const e = await navigator.storage?.estimate?.().catch(() => null), p = await navigator.storage?.persisted?.().catch(() => false); use.textContent = e ? `程式目前約用 ${mb(e.usage || 0)}。${p ? '系統會盡量保留資料。' : '系統空間不足時可能清掉資料，請定期匯出備份。'}` : '這個瀏覽器看不到用量。'; })();
  return h('section', { class: 'stack' }, head('影片與儲存空間', '#/settings'), use, h('p', {}, `影片 ${vids.length} 支，共 ${mb(total)}`), total > 5e8 && h('p', { class: 'notice' }, '影片已經超過 500 MB，不常看的可以刪掉。'), h('div', { class: 'list' }, vids.map(v => h('div', { class: 'item' }, h('a', { class: 'grow', href: '#/ex/' + v.exerciseId }, getEx(v.exerciseId)?.nameZh || '動作', h('small', { class: 'user-text' }, `${v.title}・${mb(v.size)}`)), h('button', { class: 'btn small', onclick: async () => { if (await ask('刪除影片', v.title, '刪除', true)) { await deleteVideo(v); render(true); } } }, '刪除')))));
}
function installView() {
  const url = location.href.split('#')[0];
  return h('section', { class: 'stack' }, head('加入手機主畫面', '#/'), h('p', {}, '從主畫面圖示打開，紀錄比較不會不見，沒有網路也能用。'),
    inAppBrowser() && h('div', { class: 'notice' }, h('b', {}, '請先換到手機的瀏覽器'), h('span', {}, '複製網址，貼到 Safari 或 Chrome 打開。')), h('button', { class: 'btn', onclick: () => navigator.clipboard.writeText(url).then(() => toast('已複製網址'), () => toast(url)) }, '複製網址'),
    more('iPhone（用 Safari）', h('ol', { class: 'steps' }, ['點分享按鈕（方框加往上箭頭）。', '往下滑，點「加入主畫面」。', '點「加入」，之後都從主畫面的圖示打開。'].map(x => h('li', {}, x)))), more('Android（用 Chrome）', h('ol', { class: 'steps' }, ['點右上角的三個點。', '點「加到主畫面」或「安裝應用程式」。', '之後從主畫面的圖示打開。'].map(x => h('li', {}, x)))),
    h('p', { class: 'note' }, 'iPhone 的 Safari 和主畫面圖示，資料是分開的。如果已經在 Safari 記過，先匯出備份，再從圖示打開後匯入。'), store.logs().length > 0 && h('a', { class: 'btn', href: '#/backup' }, '去匯出備份'), h('a', { class: 'btn', href: '#/' }, '先看看就好'));
}
const aboutView = () => h('section', { class: 'stack' }, head('安全說明與內容來源', '#/settings'), h('p', { class: 'card' }, content.disclaimer),
  h('div', { class: 'card' }, h('h2', {}, '劑量參考'), h('p', {}, '以 ACSM 2026 和 WHO 2020 的方向為主，對象是一般健康成人。次數和休息秒數是本程式的實務預設，不是精確處方。'), h('ul', {}, [['ACSM 2026 阻力訓練', 'https://acsm.org/resistance-training-guidelines-update-2026/'], ['ACSM 2011 運動建議', 'https://pubmed.ncbi.nlm.nih.gov/21694556/'], ['WHO 2020 身體活動指引', 'https://www.who.int/publications/i/item/9789240015128'], ['AAO：眼部運動說明', 'https://www.aao.org/eye-health/tips-prevention/vision-training-not-proven-to-make-vision-sharper']].map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))))),
  h('div', { class: 'card' }, h('h2', {}, '內容來源'), h('p', {}, '動作與器材對照使用 free-exercise-db 的公有領域資料（The Unlicense），沒有使用它的圖片。中文說明為重新撰寫，尚未經專業人員逐項審閱。')), h('p', { class: 'note' }, `程式 ${appVersion}・內容 ${content.version}`));
const missing = () => h('section', { class: 'stack' }, h('h1', {}, '找不到這一頁'), h('a', { class: 'btn primary', href: '#/' }, '回首頁'));

/* ===== 路由 ===== */
const NAV = [['#/', '首頁', 'home'], ['#/find', '找動作', 'find'], ['#/routines', '套餐', 'routine'], ['#/logs', '紀錄', 'logs'], ['#/settings', '設定', 'settings']];
function render(keep) {
  const [path, qs] = (location.hash.slice(1) || '/').split('?'), [, a, b] = path.split('/').map(decodeURIComponent), y = view.scrollTop, open = keep === true ? [...view.querySelectorAll('details')].map(d => d.open) : null;
  const pages = { '': home, find: () => find(new URLSearchParams(qs)), ex: () => exercise(b), posture: () => postureView(b), routines: routinesView, routine: () => routineView(b), train: trainView, logs: logsView, settings: settingsView, theme: themeView, backup: backupView, storage: storageView, install: installView, about: aboutView };
  let el; try { el = (pages[a] || missing)(); } catch (e) { console.error(e); el = h('section', { class: 'stack' }, h('h1', {}, '這一頁出了點問題'), h('p', {}, '你的紀錄沒有受影響。'), h('button', { class: 'btn primary', onclick: () => location.reload() }, '重新整理')); }
  view.replaceChildren(el); view.scrollTop = keep === true ? y : 0;
  if (open) { const n = [...view.querySelectorAll('details')]; if (n.length === open.length) n.forEach((d, i) => { d.open = open[i]; }); }
  document.body.dataset.page = a || 'home'; drawTimer(); const tab = { ex: 'find', posture: 'find', routine: 'routines', theme: 'settings', backup: 'settings', storage: 'settings', about: 'settings', install: 'settings', train: '' }[a] ?? a;
  document.getElementById('nav').replaceChildren(...NAV.map(([u, t, i]) => h('a', { href: u, 'data-icon': i, 'aria-current': u === '#/' + tab ? 'page' : null }, t)));
}
function banner() {
  const b = document.getElementById('banner'); b.replaceChildren(...[!navigator.onLine && h('p', { class: 'offline' }, '目前離線，訓練和記錄都可以照常使用'), waiting && !isTraining() && h('button', { class: 'update', onclick: () => waiting.postMessage('SKIP_WAITING') }, '有新版，點這裡更新')].filter(Boolean));
}
let waiting = null;
async function serviceWorker() {
  if (!('serviceWorker' in navigator)) return; const had = !!navigator.serviceWorker.controller; let once = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
  const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }), seen = w => { if (w && navigator.serviceWorker.controller) { waiting = w; banner(); } };
  if (r.active && navigator.onLine) r.active.postMessage('REPAIR');
  seen(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') seen(w); }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
}
async function main() {
  try { await loadContent(); await store.init({ onError: m => toast(m), onRemote: () => { applyTheme(store.settings()); if (location.hash !== '#/train') render(true); } }); }
  catch (e) { console.error(e); return view.replaceChildren(h('section', { class: 'stack' }, h('h1', {}, '現在打不開'), h('p', {}, '可能是無痕模式，或手機空間不足。你的紀錄沒有被刪除。'), h('button', { class: 'btn primary', onclick: () => location.reload() }, '再試一次'))); }
  applyTheme(store.settings()); await initTraining({ go, rerender: () => { if (location.hash === '#/train') render(true); banner(); } });
  addEventListener('hashchange', () => { render(); banner(); }); addEventListener('online', banner); addEventListener('offline', banner); render(); banner();
  serviceWorker().catch(() => {}); setTimeout(() => checkContentUpdate().catch(() => {}), 3000);
}
main();
