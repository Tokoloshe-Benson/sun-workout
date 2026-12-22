// 小型 DOM 工具：所有文字都以文字節點放入，不使用 innerHTML。
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v; else if (k === 'value') e.value = v;
    else if (k === 'muted') e.muted = true; else e.setAttribute(k, v === true ? '' : v);
  }
  if (tag === 'select' && props?.value != null) queueMicrotask(() => { e.value = props.value; });
  e.append(...kids.flat(9).filter(k => k != null && k !== false).map(k => k instanceof Node ? k : String(k))); return e;
}
const live = () => document.getElementById('live');
export function toast(text, action, fn) {
  const box = document.getElementById('toast'); clearTimeout(toast.t);
  box.replaceChildren(h('span', {}, text), action ? h('button', { onclick: () => { box.replaceChildren(); fn(); } }, action) : ''); live().textContent = text;
  toast.t = setTimeout(() => box.replaceChildren(), action ? 7000 : 3500);
}
export function sheet(title, ...kids) {
  const d = h('dialog', { class: 'sheet', 'aria-label': title, onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } }, h('div', { class: 'sheet-body' }, h('div', { class: 'row between' }, h('h2', {}, title), h('button', { class: 'btn small', onclick: () => d.close() }, '關閉')), ...kids));
  document.body.append(d); d.showModal(); return d;
}
export const ask = (title, text, yes, danger) => new Promise(ok => {
  let r = false; const d = h('dialog', { class: 'sheet', 'aria-label': title, onclose: () => { d.remove(); ok(r); } }, h('div', { class: 'sheet-body' }, h('h2', {}, title), h('p', {}, text), h('div', { class: 'row' }, h('button', { class: 'btn grow', onclick: () => d.close() }, '取消'), h('button', { class: 'btn grow ' + (danger ? 'danger' : 'primary'), onclick: () => { r = true; d.close(); } }, yes))));
  document.body.append(d); d.showModal();
});
/** 一排可左右滑動的選項 */
export const chips = (label, items, value, onpick) => h('div', { class: 'chips', role: 'group', 'aria-label': label }, items.map(([v, t, cls]) => h('button', { class: 'chip ' + (cls || ''), 'aria-pressed': String(v === value), onclick: () => onpick(v) }, t)));
export const more = (title, ...kids) => h('details', { class: 'card' }, h('summary', {}, title), ...kids);
