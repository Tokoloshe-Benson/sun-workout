// 動作圖、海報、影片。缺圖一律退回示意，不出現空白。
import { h } from './ui.js'; import { content } from './content.js'; import * as store from './store.js';
const MEDIA = 'sf-media';
const placeholder = t => h('div', { class: 'art-empty' }, h('span', {}, t), h('small', {}, '示範圖準備中'));
const POSTURE = { standing: '站姿', 'bent-over': '俯身・臉朝下', seated: '坐姿', kneeling: '跪姿', quadruped: '四足跪姿・臉朝下', prone: '俯臥・臉朝下', supine: '仰臥・臉朝上', 'side-lying': '側躺', hanging: '懸吊' }, VIEW = { front: '圖是正面', side: '圖是側面', back: '圖是背面', top: '圖是從上往下看' }, SIDE = { left: '圖中做左邊', right: '圖中做右邊' };
/** 方向標示：沒填就不出現；「左右各做」來自動作本來的設定 */
const poseTags = ex => { const o = ex.orientation || {}, l = [[POSTURE[o.posture], 'posture'], [VIEW[o.view], 'view'], [SIDE[o.side], 'side'], [ex.sides === 'left_right' && '單邊・左右各做', 'sides']].filter(x => x[0]); return l.length > 0 && h('ul', { class: 'pose-tags', 'aria-label': '姿勢與方向' }, l.map(([t, k]) => h('li', { 'data-tag': k }, t))); };
export const artPair = (ex, styleId) => [poseTags(ex), pairOf(ex, styleId)];
function pairOf(ex, styleId) {
  const st = ex.media?.styles || {}, set = st[styleId] || st[content.themes.fallback.exerciseArtStyleId] || Object.values(st)[0];
  return h('div', { class: 'art-pair' }, [['start', '開始'], ['end', '結束']].map(([k, label]) => {
    if (!set?.[k]) return placeholder(label);
    const img = h('img', { src: set[k], alt: `${ex.nameZh} ${label}姿勢`, loading: 'lazy' }), b = h('button', { class: 'art-btn', 'aria-label': `放大${label}姿勢圖`, onclick: () => zoom(set[k], img.alt) }, img, h('span', {}, label));
    img.onerror = () => b.replaceWith(placeholder(label)); return b;
  }));
}
/** 呼吸與節奏，沒填就不出現 */
export const paceOf = ex => { const l = [['呼吸', ex.breathing], ['節奏', ex.tempo]].filter(x => x[1]); return l.length > 0 && h('div', { class: 'pace' }, l.map(([a, b]) => h('p', {}, h('b', {}, a), b))); };
function zoom(src, alt) { const d = h('dialog', { class: 'zoom', onclick: () => d.close(), onclose: () => d.remove() }, h('img', { src, alt }), h('button', { class: 'btn' }, '關閉')); document.body.append(d); d.showModal(); }
const pickName = (list, id, fb) => list.find(x => x.id === id) || list.find(x => x.id === fb);
const dark = matchMedia('(prefers-color-scheme: dark)'); dark.addEventListener('change', () => applyTheme(store.settings()));
export function applyTheme(s) {
  const t = content.themes, r = document.documentElement;
  r.dataset.theme = pickName(t.colorThemes, s.colorThemeId, t.fallback.colorThemeId).id; r.dataset.stylePack = pickName(t.stylePacks, s.stylePackId, t.fallback.stylePackId).id;
  r.dataset.mode = s.colorMode === 'auto' ? (dark.matches ? 'dark' : 'light') : s.colorMode; r.toggleAttribute('data-low-key', !!s.lowKey); r.toggleAttribute('data-motion', !!s.motion);
}
/** 海報區。pose：welcome／warmup／rest／done／stretch。沒有圖就只顯示配色底。 */
export function poster(pose, s, { force } = {}) {
  if (s.lowKey && !force) return null;
  const t = content.themes, ch = pickName(t.characters, s.characterId, 'none'), pack = ch.posters?.[s.stylePackId] || ch.posters?.[t.fallback.stylePackId] || Object.values(ch.posters || {})[0];
  const box = h('div', { class: 'poster', 'data-pose': pose, 'data-character': ch.id }), src = pack?.[pose] || pack?.welcome;
  const show = url => { const img = h('img', { src: url, alt: '', draggable: 'false' }), { x, y, scale } = s.backgroundTransform || {}; place(img, { x: x || 0, y: y || 0, scale: scale || 1 }); img.onerror = () => { img.remove(); box.classList.add('is-empty'); }; box.classList.remove('is-empty'); box.append(img); };
  if (s.backgroundImageId) { box.classList.add('is-empty'); store.getImage(s.backgroundImageId).then(b => { if (b) { const u = URL.createObjectURL(b); show(u); box.querySelector('img').onload = () => URL.revokeObjectURL(u); } else if (src) show(src); }).catch(() => {}); }
  else if (src) show(src); else box.classList.add('is-empty');
  if (ch.id !== 'none' && !s.backgroundImageId) box.append(h('span', { class: 'poster-name' }, ch.name));
  return box;
}
/** 陪伴海報：只在有選角色、沒開低調模式時出現，否則回傳 null。
    place：train／stretch／routines／logs／empty，給 CSS 用。固定用角色圖，不套用首頁的自選圖片和拖移位置。
    找圖順序：這個畫風的姿勢 → 這個畫風的 welcome → 電影風的姿勢 → 電影風的 welcome；載不到就換下一張，全部沒有就整塊收起。 */
export function companion(pose, place, s) {
  const t = content.themes, ch = t.characters.find(x => x.id === s.characterId); if (s.lowKey || !ch || ch.id === 'none') return null;
  const urls = [...new Set([s.stylePackId, t.fallback.stylePackId].flatMap(p => [ch.posters?.[p]?.[pose], ch.posters?.[p]?.welcome]).filter(Boolean))]; if (!urls.length) return null;
  const img = h('img', { src: urls.shift(), alt: '', draggable: 'false' }), box = h('div', { class: 'poster companion', 'data-pose': pose, 'data-place': place, 'data-character': ch.id }, img, h('span', { class: 'poster-name' }, ch.name));
  img.onerror = () => { if (urls.length) img.src = urls.shift(); else box.remove(); }; return box;
}
/** 畫風選單：素材還沒做的，在名稱後面標示會沿用什麼。 */
export function styleOptions(s) {
  const t = content.themes, all = t.characters.filter(c => c.id !== 'none'), chosen = all.filter(c => c.id === s.characterId), chars = chosen.length ? chosen : all, fb = t.fallback;
  const mark = (list, has, base, note) => list.map(x => [x.id, x.id === base || has(x.id) ? x.name : `${x.name}（${note}）`]);
  return { packs: mark(t.stylePacks, id => chars.some(c => Object.keys(c.posters?.[id] || {}).length), fb.stylePackId, '沿用電影風'), arts: mark(t.exerciseArtStyles, id => content.exercises.some(e => e.media?.styles?.[id]), fb.exerciseArtStyleId, '沿用線條圖') };
}
/** x、y 是海報寬高的百分比，換螢幕大小位置不會跑掉。 */
export const place = (img, t) => { img.style.transform = `translate(${t.x}%, ${t.y}%) scale(${t.scale})`; };
export async function shrinkImage(file) {
  const url = URL.createObjectURL(file); try { const i = new Image(); i.src = url; await i.decode(); const k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error()), 'image/jpeg', .88)); } finally { URL.revokeObjectURL(url); }
}
/* 影片 */
export const youtubeId = t => { const m = /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/.exec(t.trim()); return m ? m[1] : /^[\w-]{11}$/.test(t.trim()) ? t.trim() : null; };
const urlOf = id => new URL('user-media/' + id, location.href).href;
export async function saveVideoFile(exerciseId, file) {
  const old = store.videoOf(exerciseId), c = await caches.open(MEDIA), id = crypto.randomUUID();
  await c.put(urlOf(id), new Response(file, { headers: { 'Content-Type': file.type || 'video/mp4', 'Content-Length': String(file.size), 'Accept-Ranges': 'bytes' } }));
  try { await store.add('videos', { id, kind: 'file', exerciseId, title: file.name, size: file.size }); } catch (e) { await c.delete(urlOf(id)); throw e; }
  if (old) await deleteVideo(old);
}
export async function saveYoutube(exerciseId, youtubeId) { const old = store.videoOf(exerciseId); await store.add('videos', { kind: 'youtube', exerciseId, youtubeId, title: 'YouTube 影片' }); if (old) await deleteVideo(old); }
export async function deleteVideo(v) { await store.drop('videos', v.id); if (v.kind === 'file') await (await caches.open(MEDIA)).delete(urlOf(v.id)); }
export function player(v) {
  if (v.kind === 'file') {
    const el = h('video', { controls: true, muted: true, loop: true, playsinline: true, preload: 'metadata', crossorigin: 'anonymous' }), box = h('div', { class: 'video' }, el);
    const say = t => box.replaceChildren(h('p', { class: 'note' }, t));
    caches.open(MEDIA).then(c => c.match(urlOf(v.id))).then(async r => { if (!r) return say('這支影片不在這台裝置上，請刪除後重新加入。'); el.onerror = () => say('這台裝置播不了這個影片格式，請換成 MP4 影片。'); el.src = navigator.serviceWorker?.controller ? urlOf(v.id) : URL.createObjectURL(await r.blob()); }); return box;
  }
  const box = h('div', { class: 'video' });
  const load = () => navigator.onLine ? box.replaceChildren(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${v.youtubeId}?playsinline=1&rel=0`, title: v.title || '示範影片', allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin', allowfullscreen: true })) : box.replaceChildren(h('p', { class: 'note' }, '現在沒有網路，連網後可以看影片。圖文步驟可以照常使用。'), h('button', { class: 'btn', onclick: load }, '再試一次'));
  box.append(h('button', { class: 'video-facade', onclick: load }, '▶ 播放影片（需要網路）')); return box;
}
export const contentVideos = ids => ids.map(id => content.byId.get(id)).filter(e => e?.media?.video).map(e => ({ id: e.id, name: e.nameZh, url: new URL(e.media.video, location.href).href }));
export async function downloadVideos(list, onStep) { const c = await caches.open(MEDIA); let n = 0; for (const v of list) { if (!await c.match(v.url)) await c.add(v.url); onStep?.(++n, list.length); } }
