// Builds the lesson list for any layout, and generates the text of each lesson.
// Lessons are defined by key *position*, so every layout gets a sensible course.
import { TEXTS } from './words.js';

const UNITS = [
  ['home', 'Home row', 'Where your fingers live', ['KeyF KeyJ', 'KeyD KeyK', 'KeyS KeyL', 'KeyA Semicolon', 'KeyG KeyH']],
  ['top', 'Top row', 'Reach up, then come back home', ['KeyE KeyI', 'KeyR KeyU', 'KeyT KeyY', 'KeyW KeyO', 'KeyQ KeyP']],
  ['bottom', 'Bottom row', 'Curl down, then come back home', ['KeyV KeyM', 'KeyB KeyN', 'KeyC Comma', 'KeyX Period', 'KeyZ Slash']],
];
const PUNCTUATION = [',.', ';:', '?!', '\'"', '-_', '()'];
const NUMBERS = ['45', '67', '38', '29', '10'];
const SYMBOLS = ['@#', '$%', '€&', '+=', '*/', '<>', '[]', '{}', '\\|'];

const isLetter = (ch) => /\p{L}/u.test(ch);
const show = (chars) => chars.map((c) => (isLetter(c) && c !== 'ß' ? c.toUpperCase() : c)).join(' and ');

/** Small seeded random generator, so a lesson's text can be reproduced. */
export function random(seed) {
  let a = 2166136261;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.codePointAt(0), 16777619);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n), pick: (items) => items[Math.floor(next() * items.length)] };
}

/** `pace` scales the user's target speed: new keys are expected to be slower than plain words. */
export function buildCurriculum(layout) {
  const units = [];
  const known = [];
  const taught = new Set();
  const typable = (group) => [...group].filter((c) => layout.chars.has(c));

  const keyUnit = (id, title, hint, groups, pace) => {
    const lessons = [];
    groups.forEach((focus, i) => {
      if (!focus.length) return;
      known.push(...focus);
      const base = { focus, known: [...known] };
      lessons.push({ ...base, id: `${id}-${i + 1}a`, title: show(focus), kind: 'new', pace: pace * 0.8 });
      lessons.push({ ...base, id: `${id}-${i + 1}b`, title: `Practice ${show(focus)}`, kind: 'mix', pace });
    });
    if (lessons.length) {
      lessons.push({ id: `${id}-review`, title: 'Review', kind: 'review', focus: groups.flat(), known: [...known], pace });
      units.push({ id, title, hint, lessons });
    }
  };

  for (const [id, title, hint, pairs] of UNITS) {
    const groups = pairs.map((pair) => pair.split(' ').map((code) => {
      taught.add(code);
      return layout.keys[code].base;
    }).filter((c) => layout.chars.has(c)));
    keyUnit(id, title, hint, groups, 0.6);
  }

  const extra = Object.values(layout.keys)
    .filter((k) => !taught.has(k.code) && k.base && isLetter(k.base) && layout.chars.has(k.base)).map((k) => k.base);
  const extraPairs = [];
  for (let i = 0; i < extra.length; i += 2) extraPairs.push(extra.slice(i, i + 2));
  keyUnit('extra', 'More letters', `The extra letters on ${layout.name}`, extraPairs, 0.6);

  const text = (id, title, kind, more) => ({ id, title, kind, focus: [], known: [...known], pace: 1, ...more });
  units.push({
    id: 'shift', title: 'Capitals', hint: 'Hold Shift with the opposite hand',
    lessons: [
      text('shift-1', 'Right Shift, left hand', 'caps', { hand: 'l', pace: 0.5 }),
      text('shift-2', 'Left Shift, right hand', 'caps', { hand: 'r', pace: 0.5 }),
      text('shift-3', 'Both Shift keys', 'caps', { pace: 0.6 }),
      text('shift-4', 'Names', 'names', { pace: 0.7 }),
      text('shift-5', 'First sentences', 'sentences', { pace: 0.8 }),
    ],
  });

  const marks = PUNCTUATION.map(typable).filter((g) => g.length);
  units.push({
    id: 'marks', title: 'Punctuation', hint: 'The marks that hold sentences together',
    lessons: [
      ...marks.map((focus, i) => text(`marks-${i + 1}`, focus.join('  '), 'marks', { focus, pace: 0.6 })),
      text('marks-review', 'Review', 'marks', { focus: marks.flat(), pace: 0.65 }),
    ],
  });

  const digits = NUMBERS.map(typable).filter((g) => g.length);
  units.push({
    id: 'numbers', title: 'Numbers', hint: 'The longest reach on the keyboard',
    lessons: [
      ...digits.map((focus, i) => text(`numbers-${i + 1}`, focus.join(' and '), 'digits', { focus, known: digits.slice(0, i + 1).flat(), pace: 0.5 })),
      text('numbers-mix', 'All numbers', 'digits', { focus: digits.flat(), known: digits.flat(), pace: 0.5 }),
      text('numbers-text', 'Numbers in text', 'numbertext', { focus: digits.flat(), pace: 0.65 }),
    ],
  });

  const symbols = SYMBOLS.map(typable).filter((g) => g.length);
  units.push({
    id: 'symbols', title: 'Symbols', hint: 'For email, money and code',
    lessons: [
      ...symbols.map((focus, i) => text(`symbols-${i + 1}`, focus.join('  '), 'marks', { focus, pace: 0.5 })),
      text('symbols-review', 'Review', 'marks', { focus: symbols.flat(), pace: 0.5 }),
    ],
  });

  units.push({
    id: 'flow', title: 'Fluency', hint: 'Real text at your target speed',
    lessons: [
      ...[1, 2, 3, 4].map((n) => text(`flow-w${n}`, `Common words ${n}`, 'words')),
      ...[1, 2, 3, 4].map((n) => text(`flow-s${n}`, `Sentences ${n}`, 'sentences')),
      ...[1, 2, 3, 4].map((n) => text(`flow-p${n}`, `Long text ${n}`, 'sentences', { size: 2.2 })),
    ],
  });

  let number = 0;
  for (const unit of units) for (const lesson of unit.lessons) { lesson.number = ++number; lesson.unit = unit.title; }
  return units;
}

/** Repeats make() until the text is about `length` characters long. Avoids the same token twice in a row. */
function fill(length, make) {
  const out = [];
  let size = 0;
  while (size < length) {
    let token = make(out.length);
    for (let i = 0; i < 4 && token === out[out.length - 1]; i++) token = make(out.length);
    out.push(token);
    size += token.length + 1;
  }
  return out.join(' ');
}

/** A pronounceable-ish made-up word from the given letters, leaning on the focus letters. */
function madeUpWord(rng, letters, focus) {
  const vowels = letters.filter((c) => /[aeiouyäöü]/.test(c));
  const others = letters.filter((c) => !vowels.includes(c));
  const length = 3 + rng.int(3);
  let vowel = rng.next() < 0.4;
  let word = '';
  for (let i = 0; i < length; i++) {
    const pool = vowels.length && others.length ? (vowel ? vowels : others) : letters;
    const wanted = pool.filter((c) => focus.includes(c));
    word += wanted.length && rng.next() < 0.5 ? rng.pick(wanted) : rng.pick(pool);
    vowel = !vowel;
  }
  if (focus.length && !focus.some((c) => word.includes(c))) word += rng.pick(focus);
  return word;
}

/** Words that can be typed with `known`, most of them using a `focus` letter. */
export function wordDrill(rng, language, known, focus, length) {
  const allowed = new Set(known);
  const letters = known.filter(isLetter);
  const letterFocus = focus.filter(isLetter);
  const marks = focus.filter((c) => !isLetter(c) && c !== ' ');
  const usable = [...new Set(language.words)].filter((w) => w.length > 1 && [...w].every((c) => allowed.has(c)));
  const byLetter = new Map(letterFocus.map((c) => [c, usable.filter((w) => w.includes(c))]));
  return fill(length, (i) => {
    let word;
    // Take turns, so a rare letter like Q gets as much practice as its partner.
    const letter = letterFocus[i % letterFocus.length];
    if (letter && rng.next() < 0.8) {
      const words = byLetter.get(letter);
      word = rng.next() < words.length / 8 ? rng.pick(words) : madeUpWord(rng, letters, [letter]);
    } else word = usable.length >= 8 ? rng.pick(usable) : madeUpWord(rng, letters, letterFocus);
    if (marks.length && rng.next() < (letterFocus.length ? 0.3 : 0.6)) word += rng.pick(marks);
    return word;
  });
}

function sentenceText(rng, language, layout, length) {
  const usable = language.sentences.filter((s) => [...s].every((c) => layout.chars.has(c)));
  const deck = [...usable];
  for (let i = deck.length - 1; i > 0; i--) { const j = rng.int(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  let n = 0;
  return fill(length, () => deck[n++ % deck.length]);
}

const PAIRS = { '(': ')', '[': ']', '{': '}', '<': '>', '"': '"', "'": "'" };
const CLOSERS = ')]}>';

function markToken(rng, mark, word) {
  if (CLOSERS.includes(mark)) mark = Object.keys(PAIRS).find((open) => PAIRS[open] === mark);
  if (PAIRS[mark]) return mark + word() + PAIRS[mark];
  if (',.;:?!%'.includes(mark)) return (mark === '%' ? String(1 + rng.int(99)) : word()) + mark;
  if ('$€#'.includes(mark)) return mark + (1 + rng.int(99));
  if ('&+=*|'.includes(mark)) return `${word()} ${mark} ${word()}`;
  return word() + mark + word(); // - _ / \ @
}

/** The text to type for a lesson. The same lesson and seed always give the same text. */
export function lessonText(lesson, layout, languageId, seed, lengthFactor = 1) {
  if (lesson.kind === 'custom') return lesson.text;
  const rng = random(`${lesson.id}/${seed}`);
  const language = TEXTS[languageId] || TEXTS.en;
  const canType = (w) => [...w].every((c) => layout.chars.has(c));
  const length = Math.round(110 * (lesson.size || 1) * lengthFactor);
  const { focus, known } = lesson;
  const shortWords = language.words.filter((w) => w.length > 1 && w.length < 7 && canType(w));

  switch (lesson.kind) {
    case 'new': {
      const [a, b = a] = focus;
      const old = known.filter((c) => !focus.includes(c));
      const warmUp = [a + a + a, b + b + b, a + a + a, b + b + b];
      const shapes = [a + b, b + a, a + a + b, b + b + a, a + b + a, b + a + b, a + a, b + b, a + b + b, b + a + a];
      return fill(length * 0.8, (i) => {
        if (i < warmUp.length) return warmUp[i];
        if (!old.length || rng.next() < 0.55) return rng.pick(shapes);
        const o = rng.pick(old);
        const f = rng.pick(focus);
        return rng.pick([f + o + f, o + f + o, o + f, f + o, f + f + o]);
      });
    }
    case 'mix':
    case 'review': {
      // Letters like ä or ß barely occur in English, so borrow words from the layout's own language.
      const foreign = (lesson.kind === 'mix' || lesson.id.startsWith('extra')) && focus.some((c) => isLetter(c) && c > '\u007f');
      return wordDrill(rng, foreign ? TEXTS[layout.text] || language : language, known, focus, length);
    }
    case 'caps': {
      const capitals = [...layout.chars.values()].filter((p) => p.level === 'shift' && isLetter(p.char)
        && (!lesson.hand || p.hand === lesson.hand)
        && p.char !== p.char.toLowerCase() && layout.chars.has(p.char.toLowerCase()));
      return fill(length * 0.8, (i) => {
        const c = rng.pick(capitals).char;
        const word = shortWords.filter((w) => w[0] === c.toLowerCase());
        return i > 5 && word.length ? c + rng.pick(word).slice(1) : c + c.toLowerCase() + c;
      });
    }
    case 'names': return fill(length, () => rng.pick(language.names.filter(canType)));
    case 'marks': return fill(length, () => markToken(rng, rng.pick(focus), () => rng.pick(shortWords)));
    case 'digits': return fill(length * 0.8, () => {
      let n = rng.pick(focus);
      for (let i = rng.int(3) + 1; i > 0; i--) n += rng.pick(rng.next() < 0.6 ? focus : known);
      return n;
    });
    case 'numbertext': return fill(length, (i) => (i % 2 ? rng.pick(shortWords) : String(rng.int(rng.pick([10, 100, 1000, 2100])))));
    case 'words': return fill(length * 1.3, () => rng.pick(language.words.filter(canType)));
    case 'sentences': return sentenceText(rng, language, layout, length * 1.2);
    default: throw new Error(`Unknown lesson kind: ${lesson.kind}`);
  }
}

/** Letters worth practising, worst first, judged by mistakes and slowness. */
export function weakChars(stats, layout, count = 5) {
  const rows = Object.entries(stats || {}).filter(([c, s]) => s.n >= 8 && c !== ' ' && layout.chars.has(c));
  if (!rows.length) return [];
  const pace = (s) => (s.tn ? s.ms / s.tn : 0);
  const typical = rows.reduce((sum, [, s]) => sum + pace(s), 0) / rows.length || 1;
  return rows.map(([c, s]) => ({ c, score: (s.err / s.n) * 5 + Math.max(0, pace(s) / typical - 1) }))
    .filter((r) => r.score > 0.1).sort((a, b) => b.score - a.score).slice(0, count).map((r) => r.c);
}

const LOOKALIKES = {
  '“': '"', '”': '"', '„': '"', '«': '"', '»': '"', '‘': "'", '’': "'", '‚': "'", '–': '-', '—': '-', '…': '...',
  '\u00a0': ' ', '\u202f': ' ', '\t': ' ',
};

/** Makes pasted text typable: swaps curly quotes and the like, and reports what had to be dropped. */
export function prepareText(raw, layout) {
  const dropped = new Set();
  const text = [...raw.normalize('NFC').replace(/\r\n?/g, '\n')].map((c) => {
    if (layout.chars.has(c)) return c;
    const swap = LOOKALIKES[c];
    if (swap && [...swap].every((s) => layout.chars.has(s))) return swap;
    dropped.add(c);
    return '';
  }).join('').replace(/ {2,}/g, ' ').replace(/ *\n\s*/g, '\n').trim();
  return { text, dropped: [...dropped] };
}
