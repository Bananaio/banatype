// The "Look" tab of the Customize menu: theme, colors, size and resolution.
import { confirmBox, h, openJson, saveFile, toast } from './dom.js';
import { data, host, inApp, newId, save } from './store.js';
import { BASE_THEMES, COLOR_NAMES, FINGER_NAMES, PALETTE, SHADES, cleanColors, contrast, currentTheme, readable, validTheme } from './themes.js';

const SIZES = [70, 80, 90, 100, 110, 125, 150, 175, 200];
const COLUMNS = Object.keys(PALETTE).length;

export function lookTab(settings, change) {
  const root = h('div.customize-tab');
  let open = null; // the color whose palette is showing
  let display = null;

  // Redraws after every change, wherever it came from, and puts the focus back.
  const draw = () => {
    const focused = root.contains(document.activeElement) && document.activeElement.dataset.key;
    root.replaceChildren(...[themes(), colors(), screen()].filter(Boolean));
    if (focused) root.querySelector(`[data-key="${focused}"]`)?.focus();
  };
  const onLook = () => { if (root.isConnected) draw(); else window.removeEventListener('lookchange', onLook); };
  window.addEventListener('lookchange', onLook);

  const ownTheme = () => data.themes.find((t) => t.id === settings().theme);
  const redraw = () => change({}); // after editing data.themes directly

  function themes() {
    const card = (id, name, c) => h('button.theme', { 'data-key': `theme-${id}`, 'aria-pressed': String(settings().theme === id), onclick: () => change({ theme: id }) },
      h('span.sample', { style: `background:${c.bg}` }, ['surface', 'ink', 'leaf', 'accent'].map((k) => h('i', { style: `background:${c[k]}` }))),
      h('span.name', name));
    const look = (id) => readable(currentTheme({ ...settings(), theme: id }, data.themes).colors);
    return h('section', { role: 'group', 'aria-label': 'Theme' }, h('div.customize-group', h('h3', 'Theme'), h('button.quiet', { onclick: importTheme }, 'Import')),
      h('div.themes', [...BASE_THEMES, { id: 'auto', name: 'Match Windows' }, ...data.themes].map((t) => card(t.id, t.name, look(t.id)))));
  }

  function setColor(key, color) {
    const own = ownTheme();
    if (own) {
      if (color) own.colors[key] = color; else delete own.colors[key];
      save('themes');
      redraw();
      return;
    }
    const { id } = currentTheme(settings(), data.themes);
    const changed = { ...settings().colors[id] };
    if (color) changed[key] = color; else delete changed[key];
    change({ colors: { ...settings().colors, [id]: changed } });
  }

  function colors() {
    const own = ownTheme();
    const theme = currentTheme(settings(), data.themes);
    const changed = own ? own.colors : cleanColors(settings().colors[theme.id]);
    const grid = (names) => {
      const keys = Object.keys(names);
      return h('div.swatches', keys.flatMap((key, i) => {
        const button = h('button.quiet', { 'data-key': `color-${key}`, 'aria-expanded': String(open === key), onclick: () => { open = open === key ? null : key; draw(); } },
          h('i', { style: `background:${theme.colors[key]}` }), names[key]);
        // The palette opens below the pair of buttons it belongs to.
        const pair = keys.slice(i - (i % 2), i + 1);
        const here = (i % 2 || i === keys.length - 1) && pair.find((k) => k === open);
        // Your own theme has no original to go back to, except for the finger colors.
        return [button, here && palette(here, names[here], theme.colors[here], here in changed && (!own || here in FINGER_NAMES))];
      }));
    };
    const safe = readable(theme.colors);
    const note = safe.ink !== theme.colors.ink || safe.surface !== theme.colors.surface
      ? 'These colors are too close to read text on, so the text or panel color is adjusted until they differ more.'
      : Math.min(contrast(safe.ink, safe.bg), contrast(safe.ink, safe.surface), contrast(safe.error, safe.bg)) < 4.5
        ? 'Some text will be hard to read with these colors. Try more contrast.' : '';
    return h('section', { role: 'group', 'aria-label': 'Colors' },
      h('div.customize-group', h('h3', `Colors of ${theme.name}`),
        !own && Object.keys(changed).length > 0 && h('button.quiet', { onclick: () => change({ colors: { ...settings().colors, [theme.id]: {} } }) }, 'Reset')),
      grid(COLOR_NAMES), h('h4', 'Finger colors'), grid(FINGER_NAMES),
      note && h('p.notice', { role: 'status' }, note),
      own ? ownTools(own) : h('button.wide', { onclick: async () => {
        const copy = { id: newId('theme'), name: `My ${theme.name.toLowerCase()}`, colors: { ...theme.colors } };
        data.themes.push(copy);
        await save('themes');
        change({ theme: copy.id });
      } }, 'Save as a new theme'));
  }

  function palette(key, name, current, canReset) {
    const names = Object.keys(PALETTE);
    const cells = SHADES.flatMap((shade, row) => names.map((color) => {
      const hex = PALETTE[color][row];
      const label = `${color}, ${shade}`;
      return h('button', { style: `background:${hex}`, title: label, 'aria-label': label, 'aria-pressed': String(hex === current.toLowerCase()), 'data-key': `pick-${hex}`, onclick: () => setColor(key, hex) });
    }));
    const onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.key];
      const next = step && cells[cells.indexOf(e.target) + step];
      if (!step) return;
      e.preventDefault();
      if (next) next.focus();
    };
    return h('div.palette', { role: 'group', 'aria-label': `Pick a color: ${name}` },
      h('div.palette-grid', { onkeydown }, cells),
      canReset && h('button.quiet', { onclick: () => setColor(key, null) }, 'Back to the original'));
  }

  function ownTools(own) {
    return h('div.own-theme',
      h('label', 'Name', h('input', { type: 'text', value: own.name, maxLength: 40, onchange: (e) => {
        own.name = e.target.value.trim() || 'My theme';
        save('themes');
        // Not a full redraw: that would swallow the click that ended the typing.
        root.querySelector(`[data-key="theme-${own.id}"] .name`).textContent = own.name;
      } })),
      h('div.row',
        h('button', { onclick: () => saveFile(`${own.name}.banatheme.json`, JSON.stringify({ name: own.name, colors: own.colors }, null, 1)) }, 'Export'),
        h('button.danger', { onclick: async () => {
          if (!await confirmBox('Delete this theme?', `"${own.name}" will be gone for good.`, 'Delete')) return;
          data.themes = data.themes.filter((t) => t !== own);
          await save('themes');
          change({ theme: 'auto' });
        } }, 'Delete')));
  }

  async function importTheme() {
    const theme = await openJson();
    if (!theme) return;
    if (!validTheme(theme)) { toast(`A theme needs a name and six colors like #ffce1f: ${Object.keys(COLOR_NAMES).join(', ')}.`); return; }
    const added = { id: newId('theme'), name: theme.name.slice(0, 40), colors: cleanColors(theme.colors) };
    data.themes.push(added);
    await save('themes');
    change({ theme: added.id });
  }

  function screen() {
    if (!inApp) return null; // a normal browser has its own zoom
    const sizes = SIZES.includes(settings().scale) ? SIZES : [...SIZES, settings().scale].sort((a, b) => a - b);
    return h('section', { role: 'group', 'aria-label': 'Display' }, h('div.customize-group', h('h3', 'Display')),
      h('label', 'Size of everything', h('select', { 'data-key': 'size', onchange: (e) => change({ scale: Number(e.target.value) }) },
        sizes.map((v) => h('option', { value: String(v), selected: v === settings().scale }, `${v}%`)))),
      display && resolution(display));
  }

  function resolution({ width, height, scale, reduced }) {
    const size = (by) => `${Math.round(width / by)} × ${Math.round(height / by)}`;
    // At 100% Windows scaling both choices are the same picture.
    if (scale <= 1 && !reduced) return h('p.muted', `Resolution: ${size(1)}, the highest your monitor has.`);
    const pick = async (e) => {
      const value = e.target.value;
      if (!await confirmBox('Restart BanaType?', 'A new resolution needs a restart. Your progress is saved, but a lesson you are in the middle of starts over.', 'Restart')) { draw(); return; }
      data.settings.resolution = value;
      await save('settings');
      host('restart');
    };
    return [h('label', 'Resolution', h('select', { 'data-key': 'resolution', onchange: pick },
      h('option', { value: 'full', selected: !reduced }, `Highest, ${size(1)}`),
      h('option', { value: 'reduced', selected: reduced }, `Reduced, ${size(scale)}`))),
    h('p.muted', reduced ? 'Reduced looks blurry. Choose Highest for a sharp picture.' : 'Highest uses every pixel of your monitor. Reduced is blurry, but easier on a slow PC.')];
  }

  draw();
  if (inApp) host('display').then((d) => { display = d; draw(); });
  return root;
}
