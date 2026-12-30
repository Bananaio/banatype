// The typing screen: connects the engine to the page.
import { h, toast } from './dom.js';
import { TypingSession } from './engine.js';
import { createKeyboard } from './keyboard.js';
import { isCustomizing } from './customize.js';
import { FINGERS, modifierFor } from './layouts.js';
import { isShown } from './parts.js';
import { play } from './sound.js';

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** Splits text into word spans (a word keeps its trailing space) and returns every character's span. */
function renderText(text) {
  const box = h('div.text', { 'aria-hidden': 'true' });
  const spans = [];
  let word = null;
  for (const char of text) {
    word ||= box.appendChild(h('span.word'));
    const span = h('span.c', char === '\n' ? '⏎' : char);
    word.append(span);
    spans.push(span);
    if (char === '\n') box.append(h('br'));
    if (char === ' ' || char === '\n') word = null;
  }
  return { box, spans };
}

/**
 * Shows a typing session in `view`. Calls onDone(result, keyStats) at the end.
 * Returns a cleanup function to call before leaving the screen.
 */
export function openSession(view, { title, text, layout, settings, limitMs = 0, onDone, onLeave, onRestart, onCustomize }) {
  const engine = new TypingSession(text, { mode: settings.mode, limitMs });
  const { box, spans } = renderText(text);
  const keyboard = createKeyboard(layout, { shown: (id) => isShown(settings, id) });
  const wpm = h('b', '0');
  const accuracy = h('b', '100%');
  const time = h('b', clock(limitMs));
  const bar = h('i');
  const hint = h('p.hint.muted', { 'data-part': 'hint' });
  const windowEl = h('div.window', box);
  const catcher = h('textarea.catcher', { 'aria-label': `Type this: ${text.slice(0, 1000)}`, autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  const paused = h('div.paused', { hidden: true }, 'Paused. Click here to carry on.');
  const sheet = h('div.sheet', windowEl, catcher, paused);
  const aborter = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: aborter.signal });
  let lastCode = null;

  view.replaceChildren(h('div.session',
    h('div.session-head',
      h('button.quiet', { onclick: onLeave, 'data-part': 'buttons' }, 'Leave'),
      h('h2', h('span', { 'data-part': 'title' }, title)),
      h('div.live',
        h('span', { 'data-part': 'speed' }, wpm, ' wpm'), h('span', { 'data-part': 'accuracy' }, accuracy), h('span', { 'data-part': 'time' }, time)),
      h('button.quiet', { onclick: onRestart, 'data-part': 'buttons' }, 'Restart'),
      h('button.quiet', { onclick: onCustomize, 'data-part': 'buttons' }, 'Customize')),
    h('div.track', { 'data-part': 'bar' }, bar), sheet, hint, keyboard.el));

  function describe(char) {
    const press = layout.chars.get(char);
    if (!press) return ['Type ', h('kbd', char)];
    const mod = modifierFor(press);
    const name = char === ' ' ? 'Space' : char === '\n' ? 'Enter' : char;
    return [
      mod && [h('kbd', press.level === 'altgr' ? 'AltGr' : mod.code === 'ShiftLeft' ? 'Left Shift' : 'Right Shift'), ' + '],
      h('kbd', name), ` with your ${FINGERS[press.finger]}`,
    ].flat().filter(Boolean);
  }

  function scroll() {
    const current = spans[Math.min(engine.pos, spans.length - 1)];
    const line = parseFloat(getComputedStyle(box).lineHeight);
    const lines = Math.max(1, Math.min(4, Math.floor(sheet.clientHeight / line)));
    windowEl.style.maxHeight = `${lines * line}px`;
    // Keep one finished line in view above the current one when there's room.
    // Measured on screen: offsetTop changes its reference point once the text has been moved.
    const row = Math.floor((current.getBoundingClientRect().top - box.getBoundingClientRect().top) / line);
    const total = Math.round(box.scrollHeight / line);
    const topRow = Math.max(0, Math.min(row - (lines > 2 ? 1 : 0), total - lines));
    box.style.transform = `translateY(${-topRow * line}px)`;
  }

  function paint(from) {
    for (let i = Math.min(from, engine.pos); i <= Math.max(from, engine.pos) && i < spans.length; i++) {
      spans[i].className = `c ${engine.marks[i]}${i === engine.pos ? ' cur' : ''}`;
    }
    bar.style.width = `${limitMs ? (engine.elapsed() / limitMs) * 100 : (engine.pos / spans.length) * 100}%`;
    if (engine.done) return;
    hint.replaceChildren(...describe(engine.expected));
    keyboard.show(engine.expected);
    scroll();
  }

  function refreshStats(now) {
    const ms = engine.elapsed(now);
    const r = engine.result(now);
    wpm.textContent = ms > 2000 ? Math.round(r.wpm) : '0';
    accuracy.textContent = `${Math.floor(r.accuracy * 100)}%`;
    time.textContent = clock(limitMs ? Math.max(0, limitMs - ms) : ms);
  }

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    play('done', settings);
    onDone(engine.result(), engine.keyStats);
  }

  function typeChar(char, now) {
    const before = engine.pos;
    const outcome = engine.type(char, now);
    if (outcome === 'done') { finish(); return; }
    play(outcome, settings);
    if (outcome === 'wrong' && lastCode) keyboard.miss(lastCode);
    paint(before);
    if (engine.done) finish();
  }

  // Characters come from the text field rather than from key events, so Shift, AltGr
  // and accent keys all behave exactly as they do in any other app.
  on(catcher, 'input', (e) => {
    if (e.isComposing) return;
    const typed = e.inputType === 'insertLineBreak' ? '\n' : catcher.value;
    catcher.value = '';
    for (const char of typed) if (!engine.done) typeChar(char, performance.now());
  });
  on(catcher, 'compositionend', () => {
    const typed = catcher.value;
    catcher.value = '';
    for (const char of typed) if (!engine.done) typeChar(char, performance.now());
  });
  on(catcher, 'paste', (e) => e.preventDefault());
  on(catcher, 'drop', (e) => e.preventDefault());
  on(catcher, 'keydown', (e) => {
    lastCode = e.code;
    keyboard.press(e.code, true);
    if (e.repeat && e.key !== 'Backspace') { e.preventDefault(); return; } // a held key isn't typing
    if (e.key === 'Escape') { onLeave(); return; }
    if (e.key.toLowerCase() === 'r' && e.ctrlKey && !e.altKey) { e.preventDefault(); onRestart(); return; }
    if (e.key === 'Backspace') {
      e.preventDefault();
      const before = engine.pos;
      if (engine.backspace()) paint(before);
    }
  });
  on(window, 'keyup', (e) => keyboard.press(e.code, false));
  on(catcher, 'focus', () => { paused.hidden = true; });
  on(catcher, 'blur', () => {
    engine.pause(performance.now());
    paused.hidden = isCustomizing(); // keep the text in view while its look is being changed
    keyboard.releaseAll();
  });
  on(sheet, 'mousedown', (e) => { e.preventDefault(); catcher.focus(); });
  on(window, 'partschange', () => keyboard.update());
  const resized = new ResizeObserver(() => { if (!engine.done) scroll(); });
  resized.observe(sheet);

  const timer = setInterval(() => {
    if (finished) return;
    const now = performance.now();
    if (engine.tick(now)) { finish(); return; }
    if (engine.last !== null) refreshStats(now);
    if (limitMs) bar.style.width = `${(engine.elapsed(now) / limitMs) * 100}%`;
  }, 200);

  paint(0);
  catcher.focus({ preventScroll: true });
  if (document.activeElement !== catcher) toast('Click the text to start typing.');

  return () => { clearInterval(timer); resized.disconnect(); aborter.abort(); };
}
