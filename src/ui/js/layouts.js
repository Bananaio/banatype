// Keyboard layouts. Each has four rows of characters, listed in the order of ROW_CODES:
// `base` is the plain key, `shift` with Shift, `altgr` with AltGr. A space means "nothing here".
// `dead` lists characters that wait for a second key, so lessons never ask for them alone.

export const ROW_CODES = [
  ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'],
  ['IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];

export const BUILTIN_LAYOUTS = [
  {
    id: 'us', name: 'US QWERTY', iso: false, text: 'en',
    base: ['`1234567890-=', 'qwertyuiop[]', "asdfghjkl;'\\", ' zxcvbnm,./'],
    shift: ['~!@#$%^&*()_+', 'QWERTYUIOP{}', 'ASDFGHJKL:"|', ' ZXCVBNM<>?'],
  },
  {
    id: 'uk', name: 'UK QWERTY', iso: true, text: 'en',
    base: ['`1234567890-=', 'qwertyuiop[]', "asdfghjkl;'#", '\\zxcvbnm,./'],
    shift: ['¬!"£$%^&*()_+', 'QWERTYUIOP{}', 'ASDFGHJKL:@~', '|ZXCVBNM<>?'],
    altgr: ['    €        ', '  é   úíó   ', 'á           ', '           '],
  },
  {
    id: 'de', name: 'German QWERTZ', iso: true, text: 'de',
    base: ['^1234567890ß´', 'qwertzuiopü+', 'asdfghjklöä#', '<yxcvbnm,.-'],
    shift: ['°!"§$%&/()=?`', 'QWERTZUIOPÜ*', "ASDFGHJKLÖÄ'", '>YXCVBNM;:_'],
    altgr: ['  ²³   {[]}\\ ', '@ €        ~', '            ', '|      µ   '],
    dead: '^´`',
  },
  {
    id: 'fr', name: 'French AZERTY', iso: true, text: 'en',
    base: ['²&é"\'(-è_çà)=', 'azertyuiop^$', 'qsdfghjklmù*', '<wxcvbn,;:!'],
    shift: [' 1234567890°+', 'AZERTYUIOP¨£', 'QSDFGHJKLM%µ', '>WXCVBN?./§'],
    altgr: ['  ~#{[|`\\^@]}', '  €        ¤', '            ', '           '],
    dead: '^¨~`',
  },
  {
    id: 'dvorak', name: 'US Dvorak', iso: false, text: 'en',
    base: ['`1234567890[]', "',.pyfgcrl/=", 'aoeuidhtns-\\', ' ;qjkxbmwvz'],
    shift: ['~!@#$%^&*(){}', '"<>PYFGCRL?+', 'AOEUIDHTNS_|', ' :QJKXBMWVZ'],
  },
  {
    id: 'colemak', name: 'Colemak', iso: false, text: 'en',
    base: ['`1234567890-=', 'qwfpgjluy;[]', "arstdhneio'\\", ' zxcvbkm,./'],
    shift: ['~!@#$%^&*()_+', 'QWFPGJLUY:{}', 'ARSTDHNEIO"|', ' ZXCVBKM<>?'],
  },
];

// Left/right hand, then pinky, ring, middle, index. Thumbs share the space bar.
export const FINGERS = {
  lp: 'left little finger', lr: 'left ring finger', lm: 'left middle finger', li: 'left index finger',
  ri: 'right index finger', rm: 'right middle finger', rr: 'right ring finger', rp: 'right little finger',
  th: 'thumb',
};

const DEFAULT_FINGERS = [
  'lp lp lr lm li li ri ri rm rr rp rp rp',
  'lp lr lm li li ri ri rm rr rp rp rp',
  'lp lr lm li li ri ri rm rr rp rp rp',
  'lp lp lr lm li li ri ri rm rr rp',
].map((row) => row.split(' '));

/** Returns a list of problems with a layout object; empty means it's usable. */
export function checkLayout(def) {
  const problems = [];
  if (!def || typeof def !== 'object') return ['The file is not a layout object.'];
  if (typeof def.name !== 'string' || !def.name.trim()) problems.push('"name" is missing.');
  for (const level of ['base', 'shift', 'altgr']) {
    if (level === 'altgr' && def.altgr === undefined) continue;
    const rows = def[level];
    if (!Array.isArray(rows) || rows.length !== 4) { problems.push(`"${level}" needs 4 rows.`); continue; }
    rows.forEach((row, r) => {
      const want = ROW_CODES[r].length;
      const got = typeof row === 'string' ? [...row].length : 0;
      if (got !== want) problems.push(`"${level}" row ${r + 1} has ${got} characters, it needs ${want}.`);
    });
  }
  return problems;
}

/** Turns a layout definition into lookup tables: code -> characters, character -> key press. */
export function compileLayout(def) {
  const keys = {};
  const chars = new Map();
  const dead = new Set(def.dead || '');
  const levels = ['base', 'shift', 'altgr'];
  ROW_CODES.forEach((codes, r) => codes.forEach((code, i) => {
    const finger = (def.fingers && def.fingers[code]) || DEFAULT_FINGERS[r][i];
    const key = { code, row: r, finger, hand: finger[0] };
    for (const level of levels) {
      const ch = def[level] ? [...def[level][r]][i] : ' ';
      key[level] = ch === ' ' ? '' : ch;
    }
    keys[code] = key;
  }));
  // Plain keys win over Shift, Shift over AltGr, when a character appears twice.
  for (const level of levels) {
    for (const key of Object.values(keys)) {
      const ch = key[level];
      if (ch && !dead.has(ch) && !chars.has(ch)) chars.set(ch, { ...key, level, char: ch });
    }
  }
  chars.set(' ', { code: 'Space', row: 4, finger: 'th', hand: 't', level: 'base', char: ' ' });
  chars.set('\n', { code: 'Enter', row: 2, finger: 'rp', hand: 'r', level: 'base', char: '\n' });
  return { ...def, keys, chars, dead };
}

/** Which modifier key to hold for a character: Shift goes on the opposite hand. */
export function modifierFor(press) {
  if (!press || press.level === 'base') return null;
  if (press.level === 'altgr') return { code: 'AltRight', finger: 'th' };
  return press.hand === 'l' ? { code: 'ShiftRight', finger: 'rp' } : { code: 'ShiftLeft', finger: 'lp' };
}

/** Picks the built-in layout that best matches what the system reports for each physical key. */
export async function detectLayout() {
  try {
    const map = await navigator.keyboard.getLayoutMap();
    let best = null;
    let bestScore = 0;
    for (const def of BUILTIN_LAYOUTS) {
      const { keys } = compileLayout(def);
      let score = 0;
      for (const [code, value] of map) if (keys[code] && keys[code].base === value) score++;
      if (score > bestScore) { best = def.id; bestScore = score; }
    }
    return best;
  } catch {
    return null;
  }
}
