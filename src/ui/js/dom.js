/** h('button.primary', { onclick }, 'Text', child, ...) builds an element. */
export function h(spec, props, ...children) {
  if (props instanceof Node || typeof props !== 'object' || Array.isArray(props) || props === null) { children.unshift(props); props = {}; }
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key in el && typeof value !== 'string') el[key] = value;
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) if (value !== undefined && value !== null) el.setAttribute(key, value);
  el.append(...children.filter((c) => c !== null && c !== undefined));
  return el;
}

export function banana(filled) {
  return svg('svg', { viewBox: '0 0 24 24', class: `banana${filled ? ' filled' : ''}`, 'aria-hidden': 'true' },
    svg('path', { d: 'M5.2 3.6c-.3 8.600 5 15.600 14.300 16.200 1.500.1 2.300-1.700 1.100-2.600C14.800 14.600 11 10.300 9.400 4.200z' }),
    svg('path', { class: 'stem', d: 'M4.900 2.200l3.800-.4.9 2.900-4.500.4z' }));
}

export function bananas(count, big) {
  return h(`span.bananas${big ? '.big' : ''}`, { role: 'img', 'aria-label': `${count} of 3 bananas` }, [0, 1, 2].map((i) => banana(i < count)));
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
}

/** Asks before something that can't be undone. Resolves to true or false. */
export function confirmBox(title, text, action) {
  return new Promise((resolve) => {
    const box = h('dialog', {},
      h('h2', title), h('p', text),
      h('div.row', h('button', { onclick: () => box.close('') }, 'Cancel'), h('button.danger', { onclick: () => box.close('yes') }, action)));
    box.addEventListener('close', () => { box.remove(); resolve(box.returnValue === 'yes'); });
    document.body.append(box);
    box.showModal();
  });
}

export function saveFile(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function openFile(accept) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept });
    input.addEventListener('change', async () => resolve(input.files[0] ? { name: input.files[0].name, text: await input.files[0].text() } : null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

/** Opens a JSON file; shows a message and returns null when that doesn't work out. */
export async function openJson() {
  const file = await openFile('.json,application/json');
  if (!file) return null;
  try { return JSON.parse(file.text); } catch { toast(`${file.name} is not a valid JSON file.`); return null; }
}
