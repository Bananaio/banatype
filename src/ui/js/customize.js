// The Customize menu: a panel beside the page, so every switch shows its effect right away.
import { h } from './dom.js';
import { NEEDS, PART_GROUPS, PART_IDS, isShown } from './parts.js';

let panel = null;
let returnTo = null;

export const isCustomizing = () => panel !== null;

export function closeCustomize() {
  if (!panel) return;
  panel.remove();
  panel = null;
  document.body.classList.remove('customizing');
  const next = document.querySelector('.catcher') || returnTo; // back to the text during a lesson
  if (next?.isConnected) next.focus();
}

// Esc closes the menu first, wherever the focus is; only the next Esc leaves the lesson.
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !panel || document.querySelector('dialog[open]')) return;
  e.stopPropagation();
  e.preventDefault();
  closeCustomize();
}, true);

/** `change(show)` receives the full new set of choices. */
export function toggleCustomize(settings, change) {
  if (panel) { closeCustomize(); return; }
  returnTo = document.activeElement;
  const boxes = {};
  const groupButtons = [];

  const sync = () => {
    for (const [id, box] of Object.entries(boxes)) {
      box.checked = settings().show[id] !== false;
      box.disabled = Boolean(NEEDS[id]) && !isShown(settings(), NEEDS[id]);
    }
    for (const [button, ids] of groupButtons) button.textContent = ids.some((id) => settings().show[id] !== false) ? 'Hide all' : 'Show all';
  };
  const set = (ids, on) => {
    change({ ...settings().show, ...Object.fromEntries(ids.map((id) => [id, on])) });
    sync();
  };

  panel = h('aside.customize', { 'aria-label': 'Customize' },
    h('div.customize-head', h('h2', 'Customize'), h('button.quiet', { onclick: closeCustomize }, 'Close')),
    h('div.customize-body',
      h('p.muted', 'Choose what you see. Press F2 to open or close this menu anywhere, even during a lesson.'),
      h('div.row', h('button', { onclick: () => set(PART_IDS, false) }, 'Hide everything'), h('button', { onclick: () => set(PART_IDS, true) }, 'Show everything')),
      PART_GROUPS.map(({ name, parts }) => {
        const ids = Object.keys(parts);
        const all = h('button.quiet', { 'aria-label': `Show or hide all: ${name}`, onclick: () => set(ids, !ids.some((id) => settings().show[id] !== false)) });
        groupButtons.push([all, ids]);
        return h('section', { role: 'group', 'aria-label': name }, h('div.customize-group', h('h3', name), all),
          ids.map((id) => h('label', { class: NEEDS[id] ? 'nested' : null }, h('span', parts[id]),
            boxes[id] = h('input', { type: 'checkbox', 'data-id': id, onchange: (e) => set([id], e.target.checked) }))),
          ids.includes('buttons') && h('p.muted', 'Without buttons: Esc leaves, Ctrl+R restarts.'));
      })));
  sync();
  document.body.classList.add('customizing');
  document.body.append(panel);
  panel.querySelector('button').focus();
}
