import { TypingSession, rate, mergeKeyStats, streak } from '../src/ui/js/engine.js';
import { BUILTIN_LAYOUTS, checkLayout, compileLayout, modifierFor } from '../src/ui/js/layouts.js';
import { buildCurriculum, lessonText, prepareText, weakChars } from '../src/ui/js/curriculum.js';
import { BASE_THEMES, COLOR_NAMES, FINGER_NAMES, PALETTE, contrast, currentTheme, luminance, readable, validTheme } from '../src/ui/js/themes.js';
import { PART_IDS, isShown } from '../src/ui/js/parts.js';
import { readSettings } from '../src/ui/js/store.js';
import { TEXTS } from '../src/ui/js/words.js';

const results = [];
function test(name, fn) {
  try { fn(); results.push([true, name]); } catch (e) { results.push([false, `${name}\n     ${e.message}`]); }
}
function equal(got, want, what = '') {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  if (a !== b) throw new Error(`${what} got ${a}, wanted ${b}`);
}
const ok = (value, what) => { if (!value) throw new Error(what); };
const typeAll = (s, text, step = 200, from = 0) => { let t = from; for (const c of text) { s.type(c, t); t += step; } return t; };

test('60 wpm at one key per 200 ms', () => {
  const s = new TypingSession('hello world');
  typeAll(s, 'hello world');
  ok(s.done, 'should be done');
  equal(Math.round(s.result().wpm), 60);
  equal(s.result().accuracy, 1);
});
test('stop mode waits for the right key and counts the miss once per spot', () => {
  const s = new TypingSession('ab');
  equal(s.type('x', 0), 'wrong'); equal(s.type('y', 100), 'wrong'); equal(s.pos, 0);
  equal(s.type('a', 200), 'right'); equal(s.marks[0], 'fixed');
  s.type('b', 300);
  equal(s.keyStats.a, { n: 1, err: 1, ms: 0, tn: 0 });
  equal(s.result().accuracy, 0.5);
});
test('free mode moves on and Backspace repairs', () => {
  const s = new TypingSession('abc', { mode: 'free' });
  s.type('a', 0); s.type('x', 100); equal(s.pos, 2); equal(s.marks[1], 'bad');
  ok(s.backspace(), 'backspace'); s.type('b', 200); s.type('c', 300);
  equal(s.marks, ['ok', 'fixed', 'ok']); equal(s.result().correct, 3);
});
test('free mode leaves uncorrected mistakes out of the speed', () => {
  const s = new TypingSession('aaaaaa', { mode: 'free' });
  typeAll(s, 'abbbba', 1000);
  equal(s.result().correct, 2);
});
test('long pauses are capped', () => {
  const s = new TypingSession('abc');
  s.type('a', 0); s.type('b', 600000); s.type('c', 600100);
  equal(s.elapsed(), 5100);
});
test('timed test ends on time and ignores later keys', () => {
  const s = new TypingSession('a'.repeat(500), { limitMs: 1000 });
  s.type('a', 0); s.type('a', 500);
  ok(!s.tick(900), 'too early'); ok(s.tick(1000), 'should end');
  equal(s.type('a', 1100), 'done'); equal(s.result().keystrokes, 2); equal(s.result().ms, 1000);
});
test('a pause stops the clock, however long it lasts', () => {
  const s = new TypingSession('abcd');
  s.type('a', 0); s.type('b', 200); s.pause(300); s.pause(9000);
  equal(s.elapsed(60000), 300);
  s.type('c', 60000); s.type('d', 60200);
  equal(s.elapsed(), 500); equal(s.keyStats.c.tn, 0);
  const timed = new TypingSession('aaaa', { limitMs: 1000 });
  timed.pause(0); timed.type('a', 100); timed.pause(200);
  ok(!timed.tick(99999), 'a paused test must not run out');
});
test('settings from before the Customize menu carry over', () => {
  const s = readSettings({ layout: 'de', keyboard: true, hands: false, fingerColors: false, liveStats: false });
  equal(s.show, { hands: false, fingercolors: false, speed: false, accuracy: false });
  ok(!('hands' in s) && s.layout === 'de' && s.target === 30, 'other settings');
  equal(readSettings({ show: { hint: false } }).show, { hint: false });
  equal(readSettings({ show: null }).show, {});
});
test('hiding the keyboard hides what sits on it', () => {
  const s = { show: { keyboard: false } };
  equal(['keyboard', 'labels', 'hands', 'guide', 'hint'].map((id) => isShown(s, id)), [false, false, false, false, true]);
  equal(new Set(PART_IDS).size, PART_IDS.length);
});
test('nothing typed gives a sane result', () => equal(new TypingSession('abc').result().wpm, 0));
test('ratings', () => {
  equal(rate({ accuracy: 0.89, wpm: 99 }, 30), 0);
  equal(rate({ accuracy: 0.92, wpm: 99 }, 30), 1);
  equal(rate({ accuracy: 0.96, wpm: 25 }, 30), 2);
  equal(rate({ accuracy: 1, wpm: 30 }, 30), 3);
  equal(rate({ accuracy: 1, wpm: 2 }, 30), 1);
});
test('key statistics fade', () => {
  const total = {};
  for (let i = 0; i < 100; i++) mergeKeyStats(total, { a: { n: 10, err: 1, ms: 1000, tn: 10 } });
  ok(total.a.n <= 300, `n is ${total.a.n}`);
});
test('streak counts days and forgives an unfinished today', () => {
  const now = new Date(2026, 2, 30, 12).getTime(); // crosses the March clock change
  const day = (n) => ({ t: new Date(2026, 2, 30 - n, 9).getTime() });
  equal(streak([day(0), day(1), day(2), day(4)], now), 3);
  equal(streak([day(1), day(2)], now), 2);
  equal(streak([day(2)], now), 0);
});

for (const def of BUILTIN_LAYOUTS) {
  test(`${def.name}: well formed`, () => equal(checkLayout(def), []));
  const layout = compileLayout(def);
  test(`${def.name}: has the whole alphabet, both cases`, () => {
    for (const c of 'abcdefghijklmnopqrstuvwxyz') { ok(layout.chars.has(c), c); ok(layout.chars.has(c.toUpperCase()), c.toUpperCase()); }
  });
  const lessons = buildCurriculum(layout).flatMap((u) => u.lessons);
  test(`${def.name}: ${lessons.length} lessons, unique ids`, () => equal(new Set(lessons.map((l) => l.id)).size, lessons.length));
  test(`${def.name}: every lesson can be typed, using only keys taught so far`, () => {
    for (const lesson of lessons) for (const lang of Object.keys(TEXTS)) for (const seed of [1, 2, 3]) {
      const text = lessonText(lesson, layout, lang, seed);
      ok(text.length > 40 && text.length < 600, `${lesson.id} ${lang}: ${text.length} characters`);
      ok(!/undefined|NaN/.test(text), `${lesson.id}: ${text}`);
      for (const c of text) ok(layout.chars.has(c), `${lesson.id} ${lang}: can't type "${c}"`);
      if (['new', 'mix', 'review'].includes(lesson.kind)) {
        for (const c of text) ok(c === ' ' || lesson.known.includes(c), `${lesson.id}: "${c}" wasn't taught yet in: ${text}`);
        if (lesson.kind !== 'review') for (const c of lesson.focus) ok(text.includes(c), `${lesson.id}: never asks for "${c}"`);
      }
    }
  });
}
test('German keyboard positions', () => {
  const { chars } = compileLayout(BUILTIN_LAYOUTS.find((l) => l.id === 'de'));
  const at = (c) => [chars.get(c).code, chars.get(c).level];
  equal(at('z'), ['KeyY', 'base']); equal(at('y'), ['KeyZ', 'base']); equal(at('ö'), ['Semicolon', 'base']);
  equal(at('ß'), ['Minus', 'base']); equal(at('?'), ['Minus', 'shift']); equal(at('@'), ['KeyQ', 'altgr']);
  equal(at('€'), ['KeyE', 'altgr']); equal(at('{'), ['Digit7', 'altgr']); equal(at('}'), ['Digit0', 'altgr']);
  equal(at('['), ['Digit8', 'altgr']); equal(at('\\'), ['Minus', 'altgr']); equal(at('~'), ['BracketRight', 'altgr']);
  equal(at('|'), ['IntlBackslash', 'altgr']); equal(at('-'), ['Slash', 'base']); equal(at('#'), ['Backslash', 'base']);
  ok(!chars.has('^'), 'dead keys are not asked for');
});
test('French digits need Shift, accents do not', () => {
  const { chars } = compileLayout(BUILTIN_LAYOUTS.find((l) => l.id === 'fr'));
  equal([chars.get('1').level, chars.get('é').code, chars.get('a').code, chars.get('@').code], ['shift', 'Digit2', 'KeyQ', 'Digit0']);
});
test('Shift goes on the opposite hand', () => {
  const { chars } = compileLayout(BUILTIN_LAYOUTS[0]);
  equal([modifierFor(chars.get('A')).code, modifierFor(chars.get('J')).code, modifierFor(chars.get('a'))], ['ShiftRight', 'ShiftLeft', null]);
});
test('a broken layout is explained', () => {
  ok(checkLayout({ name: 'x', base: ['a'], shift: [] }).length === 2, 'two problems');
  ok(checkLayout(null).length === 1, 'null');
});
test('the same seed gives the same text, another seed a new one', () => {
  const layout = compileLayout(BUILTIN_LAYOUTS[0]);
  const lesson = buildCurriculum(layout)[0].lessons[3];
  equal(lessonText(lesson, layout, 'en', 1), lessonText(lesson, layout, 'en', 1));
  ok(lessonText(lesson, layout, 'en', 1) !== lessonText(lesson, layout, 'en', 2), 'should differ');
});
test('pasted text is cleaned up', () => {
  const layout = compileLayout(BUILTIN_LAYOUTS[0]);
  equal(prepareText('“Hi” – it’s\r\n\r\n  me…  日', layout), { text: '"Hi" - it\'s\nme...', dropped: ['日'] });
});
test('weak keys are the missed and slow ones', () => {
  const layout = compileLayout(BUILTIN_LAYOUTS[0]);
  const s = (err, ms) => ({ n: 20, err, ms: ms * 20, tn: 20 });
  equal(weakChars({ a: s(0, 200), b: s(8, 200), c: s(0, 600), d: s(0, 200) }, layout).slice(0, 2), ['b', 'c']);
});
test('Light, Dark and Black are valid and readable', () => {
  equal(BASE_THEMES.map((t) => t.name), ['Light', 'Dark', 'Black']);
  for (const t of BASE_THEMES) {
    ok(validTheme(t), t.name);
    for (const [a, b] of [['ink', 'bg'], ['ink', 'surface'], ['error', 'bg'], ['leaf', 'bg']]) {
      const c = contrast(t.colors[a], t.colors[b]);
      ok(c >= 4.5, `${t.name}: ${a} on ${b} is only ${c.toFixed(2)}`);
    }
  }
});
const swatches = Object.values(PALETTE).flat();
test('the palette has 10 colors in 5 shades, all different, from dark to light', () => {
  equal(Object.keys(PALETTE).length, 10);
  for (const [name, shades] of Object.entries(PALETTE)) {
    equal(shades.length, 5, name);
    ok(shades.every((s, i) => /^#[0-9a-f]{6}$/.test(s) && (!i || luminance(s) > luminance(shades[i - 1]))), name);
  }
  equal(new Set(swatches).size, 50);
});
test('text stays readable with every mix of text, background and panel color', () => {
  for (const bg of swatches) for (const ink of swatches) for (const surface of swatches) {
    const safe = readable({ bg, ink, surface });
    ok(contrast(safe.ink, safe.bg) >= 3 && contrast(safe.ink, safe.surface) >= 3, `${ink} on ${bg} and ${surface}`);
  }
  const fine = BASE_THEMES[0].colors;
  equal(readable(fine), fine);
});
test('recolored themes keep their changes apart', () => {
  const settings = readSettings({ theme: 'dark', colors: { dark: { accent: '#207fe8', f1: '#de3c37', bg: 'url(x)', other: '#000000' } } });
  const { colors } = currentTheme(settings, []);
  equal([colors.accent, colors.f1, colors.bg], ['#207fe8', '#de3c37', BASE_THEMES[1].colors.bg]);
  equal(Object.keys(colors).sort(), Object.keys({ ...COLOR_NAMES, ...FINGER_NAMES }).sort());
  equal(currentTheme({ ...settings, theme: 'light' }, []).colors.accent, BASE_THEMES[0].colors.accent);
});
test('themes from earlier versions carry over', () => {
  equal(['ripe', 'sea', 'contrast', 'auto', 'theme-abc'].map((theme) => readSettings({ theme }).theme), ['light', 'dark', 'black', 'auto', 'theme-abc']);
  const own = { id: 'theme-abc', name: 'Mine', colors: { ...BASE_THEMES[0].colors, accent: '#123456' } };
  const { colors } = currentTheme(readSettings({ theme: 'theme-abc' }), [own]);
  equal([colors.accent, Boolean(colors.f1)], ['#123456', true]);
  const odd = readSettings({ colors: [], scale: 'big' });
  equal([odd.colors, odd.scale], [{}, 100]);
});

const failed = results.filter(([pass]) => !pass);
document.getElementById('out').replaceChildren(...results.map(([pass, name]) => {
  const line = document.createElement('div');
  line.className = pass ? '' : 'fail';
  line.textContent = `${pass ? 'ok  ' : 'FAIL'} ${name}`;
  return line;
}), `\n${results.length - failed.length} of ${results.length} passed`);
document.title = failed.length ? `${failed.length} failed` : 'All passed';
