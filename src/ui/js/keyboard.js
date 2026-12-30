// The on-screen keyboard and hands, drawn as one SVG. One key is U units wide.
import { svg } from './dom.js';
import { ROW_CODES, modifierFor } from './layouts.js';

const U = 60;
const GAP = 5;

/** Position of every key: code -> { x, y, w } in key units. */
function geometry(iso) {
  const pos = {};
  const put = (y, x, entries) => { for (const [code, w] of entries) { pos[code] = { x, y, w }; x += w; } };
  const ones = (codes) => codes.map((c) => [c, 1]);
  put(0, 0, [...ones(ROW_CODES[0]), ['Backspace', 2]]);
  put(1, 0, [['Tab', 1.5], ...ones(ROW_CODES[1]), [iso ? 'Enter' : 'Backslash', 1.5]]);
  put(2, 0, [['CapsLock', 1.75], ...ones(ROW_CODES[2].slice(0, 11)), ...(iso ? [['Backslash', 1]] : [['Enter', 2.25]])]);
  put(3, 0, iso
    ? [['ShiftLeft', 1.25], ...ones(ROW_CODES[3]), ['ShiftRight', 2.75]]
    : [['ShiftLeft', 2.25], ...ones(ROW_CODES[3].slice(1)), ['ShiftRight', 2.75]]);
  put(4, 0, [['ControlLeft', 1.25], ['MetaLeft', 1.25], ['AltLeft', 1.25], ['Space', 6.25], ['AltRight', 1.25], ['MetaRight', 1.25], ['ContextMenu', 1.25], ['ControlRight', 1.25]]);
  return pos;
}

const CAPS = {
  Backspace: '⌫', Tab: 'Tab', CapsLock: 'Caps', Enter: 'Enter', ShiftLeft: 'Shift', ShiftRight: 'Shift',
  ControlLeft: 'Ctrl', ControlRight: 'Ctrl', MetaLeft: 'Win', MetaRight: 'Win', AltLeft: 'Alt', AltRight: 'Alt', ContextMenu: 'Menu',
};
const FINGER_GROUP = { p: 1, r: 2, m: 3, i: 4 };

// Where each finger grows out of the palm (left hand; the right one is mirrored around MIRROR).
const MIRROR = 13.5;
const KNUCKLES = { lp: [2.75, 5.25], lr: [3.4, 4.85], lm: [4.1, 4.75], li: [4.8, 4.95], lt: [4.75, 6.1] };
const HOME = { lp: 'KeyA', lr: 'KeyS', lm: 'KeyD', li: 'KeyF', ri: 'KeyJ', rm: 'KeyK', rr: 'KeyL', rp: 'Semicolon' };

function knuckle(finger) {
  const [x, y] = KNUCKLES[`l${finger[1]}`];
  return finger[0] === 'l' ? [x, y] : [MIRROR - x, y];
}

function fingerPath(finger, [tx, ty]) {
  const [kx, ky] = knuckle(finger);
  // Bend outwards a little, more for the thumb, so fingers look relaxed rather than ruled.
  const side = finger[0] === 'l' ? 1 : -1;
  const bend = finger[1] === 't' ? 0.35 * side : -0.1 * side;
  const cx = (kx + tx) / 2 + bend;
  const cy = (ky + ty) / 2 - (finger[1] === 't' ? -0.35 : 0.1);
  return `M${(kx * U).toFixed(1)} ${(ky * U).toFixed(1)}Q${(cx * U).toFixed(1)} ${(cy * U).toFixed(1)} ${(tx * U).toFixed(1)} ${(ty * U).toFixed(1)}`;
}

export function createKeyboard(layout, { shown = () => false, heat = null } = {}) {
  const pos = geometry(layout.iso);
  const guided = !heat; // the progress page shows a plain keyboard without hands
  const keys = {};
  const labels = {};
  const keyLayer = svg('g');
  const labelLayer = svg('g', { class: 'labels' });

  for (const [code, p] of Object.entries(pos)) {
    const key = layout.keys[code];
    const x = p.x * U + GAP / 2;
    const y = p.y * U + GAP / 2;
    const w = p.w * U - GAP;
    const side = U - GAP;
    let shape;
    if (code === 'Enter' && layout.iso) {
      const inset = 0.25 * U;
      const r = 8;
      shape = svg('path', {
        d: `M${x + r} ${y}H${x + w - r}q${r} 0 ${r} ${r}V${y + side + U - r}q0 ${r} ${-r} ${r}H${x + inset + r}q${-r} 0 ${-r} ${-r}V${y + side}H${x + r}q${-r} 0 ${-r} ${-r}V${y + r}q0 ${-r} ${r} ${-r}z`,
      });
    } else shape = svg('rect', { x, y, width: w, height: side, rx: 8 });
    const group = key && !heat ? FINGER_GROUP[key.finger[1]] : 0; // the heatmap needs the color to itself
    shape.setAttribute('class', `key${key ? ` f${group}` : ' plain'}`);
    if (heat) {
      const h = heat(code);
      if (h) {
        shape.classList.add('heat');
        shape.style.setProperty('--heat', `${h.level}%`);
        shape.append(svg('title', {}, h.label));
      }
    }
    keys[code] = shape;
    keyLayer.append(shape);

    labels[code] = svg('g');
    labelLayer.append(labels[code]);
    const label = (text, lx, ly, cls) => {
      const el = svg('text', { x: lx, y: ly, class: cls });
      el.textContent = text;
      labels[code].append(el);
    };
    if (key) {
      const letter = key.base && key.base.toUpperCase() === key.shift;
      if (letter) label(key.shift, x + 18, y + 25, 'cap');
      else {
        if (key.shift) label(key.shift, x + 16, y + 20, 'sub');
        if (key.base) label(key.base === 'ß' ? 'ß' : key.base, x + 16, y + 44, 'cap small');
      }
      if (key.altgr) label(key.altgr, x + side - 13, y + 45, 'sub faint');
    } else if (CAPS[code]) {
      const text = code === 'AltRight' && layout.altgr ? 'AltGr' : CAPS[code];
      label(text, x + (code === 'Enter' && layout.iso ? w / 2 + 6 : w / 2), y + 33, 'mod');
    }
  }
  for (const code of ['KeyF', 'KeyJ']) {
    const p = pos[code];
    labelLayer.append(svg('path', { class: 'bump', d: `M${p.x * U + 22} ${p.y * U + 49}h16` }));
  }

  // Little fingers press the near end of the wide right Shift key, not its middle.
  const centre = (code) => [pos[code].x + (code === 'ShiftRight' ? 0.6 : pos[code].w / 2), pos[code].y + 0.58];
  const rest = Object.fromEntries(Object.entries(HOME).map(([f, code]) => [f, centre(code)]));
  rest.lt = [6.0, 4.6];
  rest.rt = [MIRROR - 6.0, 4.6];
  const fingerEls = {};
  let handLayer = null;
  if (guided) {
    const flesh = svg('g', { class: 'hands' });
    const active = svg('g', { class: 'active-fingers' });
    for (const side of ['l', 'r']) {
      const mx = (x) => (side === 'l' ? x : MIRROR - x) * U;
      flesh.append(svg('path', {
        class: 'palm',
        d: `M${mx(2.75)} ${5.25 * U}L${mx(3.4)} ${4.95 * U}L${mx(4.1)} ${4.85 * U}L${mx(4.8)} ${5.05 * U}L${mx(4.85)} ${6.1 * U}L${mx(4.5)} ${7.6 * U}L${mx(3.1)} ${7.6 * U}L${mx(2.75)} ${6.3 * U}z`,
      }));
      for (const f of ['p', 'r', 'm', 'i', 't']) {
        const id = side + f;
        const d = fingerPath(id, rest[id]);
        const pair = [svg('path', { class: `finger ${f}`, d }), svg('path', { class: `finger ${f}`, d })];
        flesh.append(pair[0]);
        active.append(pair[1]);
        fingerEls[id] = pair;
      }
    }
    handLayer = svg('g', { 'data-part': 'hands' }, flesh, active);
  }

  const el = svg('svg', { class: 'keyboard', 'data-part': guided ? 'keyboard' : null, role: 'img', 'aria-label': `${layout.name} keyboard` }, keyLayer, handLayer, labelLayer);

  const fit = () => el.setAttribute('viewBox', `0 0 ${15 * U} ${(shown('hands') ? 6.6 : 5) * U}`);
  fit();

  let wanted;
  let lit = [];
  let moved = [];
  function move(finger, target, on) {
    const pair = fingerEls[finger];
    if (!pair) return;
    const d = fingerPath(finger, target);
    for (const path of pair) { path.setAttribute('d', d); path.style.setProperty('d', `path("${d}")`); }
    pair[1].classList.toggle('on', on);
  }

  const board = {
    el,
    /** Call after parts were shown or hidden. */
    update() { fit(); board.show(wanted); },
    /** Lights up the key for a character, plus Shift or AltGr, and moves the fingers there. */
    show(char) {
      wanted = char;
      for (const code of lit) { keys[code].classList.remove('next', 'hold'); labels[code].classList.remove('lit'); }
      for (const finger of moved) move(finger, rest[finger], false);
      lit = []; moved = [];
      const press = char === undefined ? null : layout.chars.get(char);
      if (!press) return;
      const aim = (code, finger, cls) => {
        const id = finger === 'th' ? 'rt' : finger;
        if (shown('nextkey')) { keys[code].classList.add(cls); labels[code].classList.add('lit'); lit.push(code); }
        if (!shown('guide')) return;
        move(id, code === 'Space' ? rest.rt : centre(code), true);
        moved.push(id);
      };
      const mod = modifierFor(press);
      if (mod) aim(mod.code, mod.finger, 'hold');
      aim(press.code, press.finger, 'next');
    },
    press(code, down) { if (keys[code]) keys[code].classList.toggle('down', down); },
    releaseAll() { for (const key of Object.values(keys)) key.classList.remove('down'); },
    miss(code) {
      const key = keys[code];
      if (!key) return;
      key.classList.remove('miss');
      key.getBoundingClientRect(); // restarts the animation
      key.classList.add('miss');
    },
  };
  return board;
}
