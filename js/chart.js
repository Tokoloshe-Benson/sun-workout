// 重量曲線：純 SVG。計算部分是純函式。
export const RANGES = [['1M', '1 個月', 30], ['3M', '3 個月', 91], ['1Y', '1 年', 365], ['all', '全部', Infinity]];
export const inRange = (pts, key, now = Date.now()) => { const d = RANGES.find(r => r[0] === key)[2]; return pts.filter(p => p.x >= now - d * 864e5); };
export function niceTicks(min, max, n = 4) {
  if (min === max) { const p = Math.abs(min) * .1 || 1; min -= p; max += p; }
  const raw = (max - min) / n, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag, step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
  const lo = Math.max(0, Math.floor(min / step) * step), out = [];
  for (let i = 0; ; i++) { const v = Math.round((lo + i * step) * 1e6) / 1e6; out.push(v); if (v >= max) return out; }
}
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a, ...c) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...c); return e; };
export function drawChart(points, unit, onPick) {
  const W = 340, H = 190, L = 40, R = 14, T = 14, B = 26, ticks = niceTicks(Math.min(...points.map(p => p.y)), Math.max(...points.map(p => p.y)));
  const x0 = points[0].x, x1 = points.at(-1).x, y0 = ticks[0], y1 = ticks.at(-1);
  const X = v => x1 === x0 ? (L + W - R) / 2 : L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - (v - y0) / (y1 - y0) * (H - T - B);
  const date = v => { const d = new Date(v); return `${x1 - x0 > 300 * 864e5 ? d.getFullYear() % 100 + '/' : ''}${d.getMonth() + 1}/${d.getDate()}`; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `重量曲線，共 ${points.length} 筆，最近 ${points.at(-1).y} ${unit}` });
  for (const t of ticks) svg.append(el('line', { x1: L, x2: W - R, y1: Y(t), y2: Y(t), class: 'chart-grid' }), el('text', { x: L - 6, y: Y(t) + 4, 'text-anchor': 'end', class: 'chart-text' }, String(t)));
  const n = Math.min(4, points.length);
  for (let i = 0; i < n; i++) { const v = n === 1 ? x0 : x0 + (x1 - x0) * i / (n - 1); svg.append(el('text', { x: X(v), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle', class: 'chart-text' }, date(v))); }
  svg.append(el('polyline', { points: points.map(p => `${X(p.x)},${Y(p.y)}`).join(' '), class: 'chart-line' }));
  if (points.length <= 60) for (const p of points) svg.append(el('circle', { cx: X(p.x), cy: Y(p.y), r: 3, class: 'chart-dot' }));
  const v = el('line', { y1: T, y2: H - B, class: 'chart-cursor' }), c = el('circle', { r: 6, class: 'chart-pick' }); svg.append(v, c);
  const pick = p => { v.setAttribute('x1', X(p.x)); v.setAttribute('x2', X(p.x)); c.setAttribute('cx', X(p.x)); c.setAttribute('cy', Y(p.y)); onPick(p); };
  const move = e => { const b = svg.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * W; pick(points.reduce((a, p) => Math.abs(X(p.x) - px) < Math.abs(X(a.x) - px) ? p : a)); };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
  pick(points.at(-1)); return svg;
}
