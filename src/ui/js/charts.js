import { h, svg } from './dom.js';

/** One line over sessions, with a target line, hover crosshair and arrow-key support. */
export function lineChart(points, { label, format, target, max }) {
  const W = 760, H = 220, L = 40, R = 14, T = 14, B = 26;
  const top = max || Math.ceil(Math.max(target || 0, ...points.map((p) => p.y), 10) / 10) * 10;
  const x = (i) => L + (points.length === 1 ? (W - L - R) / 2 : (i / (points.length - 1)) * (W - L - R));
  const y = (v) => T + (1 - v / top) * (H - T - B);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', tabindex: 0, 'aria-label': `${label}, last ${points.length} sessions` });
  const text = (tx, ty, value, anchor) => {
    const el = svg('text', { x: tx, y: ty, 'text-anchor': anchor });
    el.textContent = value;
    return el;
  };
  for (const v of [0, top / 2, top]) {
    root.append(svg('path', { class: 'grid', d: `M${L} ${y(v)}H${W - R}` }), text(L - 8, y(v) + 4, Math.round(v), 'end'));
  }
  if (target) root.append(svg('path', { class: 'target', d: `M${L} ${y(target)}H${W - R}` }));
  root.append(text(L, H - 6, points[0].when, 'start'));
  if (points.length > 1) root.append(text(W - R, H - 6, points[points.length - 1].when, 'end'));
  root.append(svg('path', { class: 'line', d: points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.y).toFixed(1)}`).join('') }));
  const cross = svg('path', { class: 'cross' });
  const dot = svg('circle', { class: 'dot', r: 5, cx: x(points.length - 1), cy: y(points[points.length - 1].y) });
  root.append(cross, dot);

  const tip = h('div.tip', { hidden: true });
  const box = h('div.chart-box', root, tip);
  let index = points.length - 1;
  const show = (i) => {
    index = Math.max(0, Math.min(points.length - 1, i));
    const p = points[index];
    dot.setAttribute('cx', x(index));
    dot.setAttribute('cy', y(p.y));
    cross.setAttribute('d', `M${x(index)} ${T}V${H - B}`);
    tip.replaceChildren(h('strong', format(p.y)), h('span', p.title), h('span', p.when));
    tip.hidden = false;
    const left = (x(index) / W) * 100;
    tip.style.left = `${left}%`;
    tip.style.transform = `translateX(${left > 50 ? 'calc(-100% - 12px)' : '12px'})`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('d', ''); };
  root.addEventListener('pointermove', (e) => {
    const r = root.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    show(Math.round(((px - L) / (W - L - R)) * (points.length - 1)));
  });
  root.addEventListener('pointerleave', hide);
  root.addEventListener('focus', () => show(index));
  root.addEventListener('blur', hide);
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { show(index + (e.key === 'ArrowLeft' ? -1 : 1)); e.preventDefault(); }
  });
  return box;
}
