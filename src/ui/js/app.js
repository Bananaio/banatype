import { banana, bananas, confirmBox, h, openFile, saveFile, toast } from './dom.js';
import { data, exportAll, host, importAll, inApp, load, onStoreProblem, resetProgress, save } from './store.js';
import { BUILTIN_LAYOUTS, checkLayout, compileLayout, detectLayout } from './layouts.js';
import { buildCurriculum, lessonText, prepareText, random, weakChars, wordDrill } from './curriculum.js';
import { mergeKeyStats, minutesToday, rate, ratingSteps, streak } from './engine.js';
import { BUILTIN_THEMES, COLOR_NAMES, applyLook, contrast, currentTheme, onSystemThemeChange, validTheme } from './themes.js';
import { TEXTS } from './words.js';
import { createKeyboard } from './keyboard.js';
import { lineChart } from './charts.js';
import { openSession } from './session.js';
import { toggleCustomize } from './customize.js';
import { PART_GROUPS, isShown } from './parts.js';

const view = document.getElementById('view');
const top = document.getElementById('top');
const LENGTHS = { short: 0.6, normal: 1, long: 1.7 };
const PAGES = { lessons: ['Lessons', lessonsPage], practice: ['Practice', practicePage], progress: ['Progress', progressPage], settings: ['Settings', settingsPage] };

let layout;
let units;
let page = 'lessons';
let detected = null;
let leaveSession = null;

const settings = () => data.settings;
const allLayouts = () => [...BUILTIN_LAYOUTS, ...data.layouts];
const progress = () => (data.progress[layout.id] ||= {});
const keyStats = () => (data.keys[layout.id] ||= {});
const allLessons = () => units.flatMap((u) => u.lessons);
const target = (lesson) => settings().target * (lesson.pace || 1);
const percent = (x) => `${Math.floor(x * 100)}%`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}`;
const when = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function useLayout() {
  const def = allLayouts().find((l) => l.id === settings().layout) || BUILTIN_LAYOUTS[0];
  layout = compileLayout(def);
  units = buildCurriculum(layout);
}

function change(patch) {
  Object.assign(data.settings, patch);
  if ('layout' in patch) useLayout();
  applyLook(settings(), data.themes);
  save('settings');
}

/** Opens or closes the Customize menu; F2 does the same from anywhere. */
const customize = () => toggleCustomize(settings, (show) => change({ show }));

/** For a page whose parts have all been hidden. */
function emptyNote(group) {
  const ids = Object.keys(PART_GROUPS.find((g) => g.name === group).parts);
  return h('p.empty.all-hidden', { 'data-needs': ids.join(' ') }, 'Everything on this page is hidden. Press F2 to bring it back.');
}
function updateEmptyNotes() {
  for (const el of document.querySelectorAll('.all-hidden')) el.hidden = el.dataset.needs.split(' ').some((id) => isShown(settings(), id));
}

// ---------- Frame ----------

function closeSession() {
  if (leaveSession) leaveSession();
  leaveSession = null;
  top.hidden = false;
}

function go(name) {
  closeSession();
  page = name;
  drawTop();
  view.replaceChildren(PAGES[name][1]());
  updateEmptyNotes();
  view.scrollTop = 0;
}

/** Redraws the current page in place, keeping the scroll position. */
function refresh() {
  const y = view.scrollTop;
  drawTop();
  view.replaceChildren(PAGES[page][1]());
  updateEmptyNotes();
  view.scrollTop = y;
}

function drawTop() {
  const done = minutesToday(data.history);
  const goal = settings().dailyMinutes;
  top.replaceChildren(
    h('div.brand', { 'data-part': 'logo' }, banana(true), 'BanaType'),
    h('nav', { 'aria-label': 'Main' }, Object.entries(PAGES).map(([id, [name]]) => h('button', { onclick: () => go(id), 'aria-current': id === page ? 'page' : null, 'data-part': `tab${id}` }, name))),
    h('div.top-end', goal > 0 && h('div.today', { 'data-part': 'goal' }, h('span', `${Math.floor(done)} of ${goal} min today`),
      h('div.meter', { role: 'progressbar', 'aria-label': 'Daily goal', 'aria-valuenow': Math.min(goal, Math.floor(done)), 'aria-valuemax': goal },
        h('i', { style: `width:${Math.min(100, (done / goal) * 100)}%` }))),
    h('button.quiet', { onclick: customize, title: 'F2' }, 'Customize')));
}

// ---------- Sessions ----------

/** `job.text()` makes the text, so a retry can get a fresh variation. */
function start(job) {
  closeSession();
  const text = job.text();
  if (!text) { toast('There is nothing to type in this text.'); return; }
  top.hidden = true; // more room, fewer distractions
  leaveSession = openSession(view, {
    title: job.title, text, layout, settings: settings(), limitMs: job.limitMs,
    onLeave: () => go(page),
    onRestart: () => start(job),
    onCustomize: customize,
    onDone: (result, keys) => finished(job, result, keys),
  });
}

const seeds = {};
function startLesson(lesson) {
  start({
    title: `${lesson.number}. ${lesson.unit}: ${lesson.title}`, lesson,
    text: () => {
      const attempt = (progress()[lesson.id]?.n || 0) + (seeds[lesson.id] = (seeds[lesson.id] || 0) + 1);
      return lessonText(lesson, layout, settings().language, attempt, LENGTHS[settings().length] || 1);
    },
  });
}

function finished(job, result, keys) {
  closeSession();
  const goal = target(job.lesson || {});
  const count = rate(result, goal);
  const previous = job.lesson && progress()[job.lesson.id];
  if (result.keystrokes) {
    mergeKeyStats(keyStats(), keys);
    data.history.push({ t: Date.now(), layout: layout.id, title: job.title, wpm: +result.wpm.toFixed(1), acc: +result.accuracy.toFixed(4), ms: Math.round(result.ms) });
    if (job.lesson) {
      progress()[job.lesson.id] = {
        b: Math.max(count, previous?.b || 0), wpm: Math.max(+result.wpm.toFixed(1), previous?.wpm || 0),
        acc: Math.max(+result.accuracy.toFixed(4), previous?.acc || 0), n: (previous?.n || 0) + 1,
      };
    }
    save('keys', 'history', 'progress');
  }
  drawTop();

  const lessons = allLessons();
  const next = job.lesson && lessons[lessons.indexOf(job.lesson) + 1];
  const mayGoOn = next && isOpen(next);
  const steps = ratingSteps(goal);
  const headline = ['Not ripe yet', 'Lesson done', 'Nicely done', 'Perfectly ripe'][count];
  const advice = count === 3 ? 'Fast and accurate.'
    : count === 0 ? 'Slow down until 9 out of 10 keys are right. Speed follows by itself.'
      : `For ${plural(count + 1, 'banana')}: ${percent(steps[count].accuracy)} accuracy at ${steps[count].wpm} wpm.`;
  const missed = Object.entries(keys).filter(([, s]) => s.err).sort((a, b) => b[1].err - a[1].err).slice(0, 6);
  const again = h('button', { onclick: () => start(job) }, 'Try again');
  const onward = mayGoOn && h('button', { onclick: () => startLesson(next) }, `Next: ${next.title}`);
  const main = onward && count > 0 ? onward : again;
  main.classList.add('primary');

  view.replaceChildren(h('div.result',
    h('div', { 'data-part': 'rbananas' }, bananas(count, true)),
    h('div', { 'data-part': 'rmessage' }, h('h1', headline), h('p.muted', advice)),
    h('div.figures',
      h('div', { 'data-part': 'rspeed' }, h('b', Math.round(result.wpm)), h('span.muted', 'words per minute')),
      h('div', { 'data-part': 'raccuracy' }, h('b', percent(result.accuracy)), h('span.muted', 'accuracy')),
      h('div', { 'data-part': 'rtime' }, h('b', `${Math.round(result.ms / 1000)}s`), h('span.muted', 'time'))),
    missed.length > 0 && h('div.keys-line', { 'data-part': 'missed' }, h('span.muted', 'Missed most:'), missed.map(([c]) => h('span.chip', c === ' ' ? 'Space' : c === '\n' ? 'Enter' : c)),
      h('button.quiet', { onclick: () => startWeakKeys(missed.map(([c]) => c).filter((c) => c.trim())) }, 'Practice these')),
    h('div.row', h('button.quiet', { onclick: () => go(page) }, `Back to ${PAGES[page][0].toLowerCase()}`), main === onward ? again : onward, main)));
  view.scrollTop = 0;
  // Wait a moment, so keys still being typed don't press the button.
  setTimeout(() => { if (main.isConnected) main.focus(); }, 800);
}

// ---------- Lessons ----------

function isOpen(lesson) {
  if (!settings().locked) return true;
  const lessons = allLessons();
  const i = lessons.indexOf(lesson);
  return i === 0 || progress()[lesson.id] !== undefined || (progress()[lessons[i - 1].id]?.b || 0) > 0;
}

function lessonsPage() {
  const done = progress();
  const lessons = allLessons();
  const next = lessons.find((l) => !(done[l.id]?.b > 0)) || lessons[lessons.length - 1];
  const days = streak(data.history);
  const started = Object.keys(done).length > 0;
  return h('div.page',
    h('div.next-up', { 'data-part': 'nextup' },
      h('div', h('p.muted', started ? `Next up in ${next.unit.toLowerCase()}` : 'Start here'), h('h1', `${next.number}. ${next.title}`),
        days > 1 && h('p.muted', { 'data-part': 'streak' }, `${days} days in a row`)),
      h('button.primary', { onclick: () => startLesson(next) }, started ? 'Continue' : 'Start typing')),
    units.map((unit) => h('section.unit',
      h('div', h('h2', unit.title), h('p.muted', { 'data-part': 'unithints' }, unit.hint),
        h('p.count', { 'data-part': 'count' }, banana(true), `${unit.lessons.reduce((n, l) => n + (done[l.id]?.b || 0), 0)} of ${unit.lessons.length * 3}`)),
      h('div.tiles', unit.lessons.map((lesson) => {
        const p = done[lesson.id];
        return h(`button.tile${p?.b ? `.r${p.b}` : ''}${lesson === next ? '.current' : ''}`, {
          onclick: () => startLesson(lesson), disabled: !isOpen(lesson),
          title: p ? `Best: ${Math.round(p.wpm)} wpm, ${percent(p.acc)}` : null,
        }, h('span.num', { 'data-part': 'numbers' }, lesson.number), h('span', lesson.title), h('span.fruit', { 'data-part': 'bananas' }, bananas(p?.b || 0)));
      })))));
}

// ---------- Practice ----------

const language = () => TEXTS[settings().language] || TEXTS.en;
const freshRandom = () => random(`${Date.now()}${Math.random()}`);

function startWeakKeys(chars) {
  const letters = [...layout.chars.values()].filter((p) => p.level === 'base' && /\p{L}/u.test(p.char)).map((p) => p.char);
  const lower = [...new Set(chars.map((c) => (layout.chars.has(c.toLowerCase()) ? c.toLowerCase() : c)))];
  start({
    title: `Weak keys: ${chars.join(' ')}`,
    text: () => wordDrill(freshRandom(), language(), [...new Set([...letters, ...lower])], lower, 180 * LENGTHS[settings().length]),
  });
}

function startWords(minutes) {
  const known = [...layout.chars.keys()];
  start({
    title: `${plural(minutes, 'minute')} speed test`, limitMs: minutes * 60000,
    text: () => wordDrill(freshRandom(), language(), known, [], minutes * 1100),
  });
}

function practicePage() {
  const weak = weakChars(keyStats(), layout);
  const item = (part, name, about, ...actions) => h('div.item', { 'data-part': part }, h('div', h('h3', name), h('p', about)), h('div.row', actions));
  return h('div.page.stack',
    emptyNote('Practice page'),
    h('section.drills', h('div.section-head', h('h2', 'Drills')),
      h('div.list',
        item('weak', 'Weak keys', weak.length ? `Words full of the keys you miss or hesitate on: ${weak.join('  ')}` : 'Finish a few lessons first, so BanaType can see which keys slow you down.',
          h('button', { disabled: !weak.length, onclick: () => startWeakKeys(weak) }, 'Practice')),
        item('speedtest', 'Speed test', 'Common words against the clock.',
          [1, 2, 5].map((m) => h('button', { onclick: () => startWords(m) }, `${m} min`))),
        item('sentences', 'Sentences', 'A fresh mix with capitals and punctuation.',
          h('button', { onclick: () => start({
            title: 'Sentences',
            text: () => lessonText({ id: 'free', kind: 'sentences', focus: [], known: [] }, layout, settings().language, Math.random(), 1.6 * LENGTHS[settings().length]),
          }) }, 'Practice')))),
    h('section', { 'data-part': 'owntexts' }, h('div.section-head', h('h2', 'Your texts'), h('button', { onclick: () => editText() }, 'Add a text')),
      data.lessons.length
        ? h('div.list', data.lessons.map((own) => item(null, own.title, `${own.text.length} characters`,
          h('button.quiet', { onclick: () => editText(own) }, 'Edit'),
          h('button.quiet', { onclick: async () => {
            if (!await confirmBox('Delete this text?', `"${own.title}" will be gone for good.`, 'Delete')) return;
            data.lessons = data.lessons.filter((l) => l !== own);
            await save('lessons');
            refresh();
          } }, 'Delete'),
          h('button', { onclick: () => start({ title: own.title, text: () => ownText(own) }) }, 'Practice'))))
        : h('p.empty', 'Paste anything you like to type: song notes, vocabulary, code, a favourite page.')));
}

function ownText(own) {
  const { text, dropped } = prepareText(own.text, layout);
  if (dropped.length) toast(`Skipped, because ${layout.name} can't type them: ${dropped.slice(0, 12).join(' ')}`);
  return text;
}

function editText(own) {
  const title = h('input', { type: 'text', value: own?.title || '', maxLength: 80, required: true });
  const text = h('textarea', { value: own?.text || '', maxLength: 50000, required: true, spellcheck: false });
  const form = h('form.page.editor', {
    onsubmit: async (e) => {
      e.preventDefault();
      const entry = { id: own?.id || newId('text'), title: title.value.trim() || 'Untitled', text: text.value };
      if (!prepareText(entry.text, layout).text) { toast('This text has nothing to type yet.'); return; }
      if (own) Object.assign(own, entry); else data.lessons.push(entry);
      await save('lessons');
      go('practice');
    },
  },
  h('h1', own ? 'Edit text' : 'Add a text'),
  h('label', 'Name', title), h('label', 'Text', text),
  h('div.row', h('button.primary', { type: 'submit' }, 'Save'), h('button', { type: 'button', onclick: () => go('practice') }, 'Cancel')));
  view.replaceChildren(form);
  title.focus();
}

// ---------- Progress ----------

let heatMode = 'accuracy';

function progressPage() {
  const all = data.history.filter((s) => s.layout === layout.id);
  if (!all.length) {
    return h('div.page', h('h1', 'Progress'), h('p.empty', `Nothing here for ${layout.name} yet. Your speed, accuracy and a map of your keys appear after the first lesson.`),
      h('button.primary', { onclick: () => go('lessons') }, 'Go to lessons'));
  }
  const last = all.slice(-60);
  const recent = all.slice(-10);
  const mean = (rows, f) => rows.reduce((sum, r) => sum + r[f], 0) / rows.length;
  const days = streak(data.history);
  const stat = (value, name) => h('div', h('b', value), h('span.muted', name));
  const stats = keyStats();

  const cell = (code) => {
    const key = layout.keys[code];
    const s = key && stats[key.base];
    if (!s || s.n < 5) return null;
    const accuracy = 1 - s.err / s.n;
    const speed = s.tn ? 12000 / (s.ms / s.tn) : 0;
    const share = heatMode === 'accuracy' ? (accuracy - 0.8) / 0.2 : speed / (settings().target * 1.3);
    return { level: Math.round(8 + 47 * Math.max(0, Math.min(1, share))), label: `${key.base}: ${percent(accuracy)} right, ${Math.round(speed)} wpm` };
  };
  const heatPick = h('select', { 'aria-label': 'Color keys by', onchange: (e) => { heatMode = e.target.value; refresh(); } },
    h('option', { value: 'accuracy', selected: heatMode === 'accuracy' }, 'Accuracy'), h('option', { value: 'speed', selected: heatMode === 'speed' }, 'Speed'));

  return h('div.page.stack',
    emptyNote('Progress page'),
    h('section.stats', { 'data-part': 'figures' },
      stat(Math.round(Math.max(...all.map((s) => s.wpm))), 'best wpm'),
      stat(Math.round(mean(recent, 'wpm')), `average wpm, last ${recent.length}`),
      stat(percent(mean(recent, 'acc')), `accuracy, last ${recent.length}`),
      h('div', { 'data-part': 'streak' }, h('b', plural(days, 'day')), h('span.muted', 'in a row'))),
    h('section', { 'data-part': 'chart' }, h('div.section-head', h('h2', 'Speed over time')),
      lineChart(last.map((s) => ({ y: s.wpm, title: `${s.title}, ${percent(s.acc)}`, when: when(s.t) })), {
        label: 'Words per minute', format: (v) => `${Math.round(v)} wpm`, target: settings().target,
      }),
      h('p.legend', h('span.dash'), `Your target, ${settings().target} wpm`)),
    h('section', { 'data-part': 'keymap' }, h('div.section-head', h('h2', 'Your keys'), heatPick),
      createKeyboard(layout, { heat: cell }).el,
      h('p.legend', { style: 'margin-top:10px' }, heatMode === 'accuracy' ? '80% or less' : 'Slow', h('i'), heatMode === 'accuracy' ? '100%' : 'Above target', h('span', 'Uncolored keys need more practice before they count.'))),
    h('details', { 'data-part': 'sessions' }, h('summary', 'Session list'),
      h('table', h('thead', h('tr', h('th', 'Date'), h('th', 'Session'), h('th.n', 'wpm'), h('th.n', 'Accuracy'), h('th.n', 'Time'))),
        h('tbody', all.slice(-50).reverse().map((s) => h('tr', h('td', when(s.t)), h('td', s.title), h('td.n', Math.round(s.wpm)), h('td.n', percent(s.acc)), h('td.n', `${Math.round(s.ms / 1000)}s`)))))));
}

// ---------- Settings ----------

function choice(name, about, key, options, after) {
  return h('label.item', h('div', h('h3', name), about && h('p', about)),
    h('select', { onchange: (e) => { change({ [key]: e.target.value }); if (after) after(); } },
      options.map(([value, text]) => h('option', { value, selected: String(settings()[key]) === value }, text))));
}
function toggle(name, about, key) {
  return h('label.item', h('div', h('h3', name), about && h('p', about)),
    h('input', { type: 'checkbox', checked: settings()[key], onchange: (e) => change({ [key]: e.target.checked }) }));
}
function number(name, about, key, min, max) {
  return h('label.item', h('div', h('h3', name), about && h('p', about)),
    h('input', { type: 'number', min, max, value: String(settings()[key]), style: 'width:90px', onchange: (e) => {
      const value = Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min));
      e.target.value = value;
      change({ [key]: value });
      drawTop();
    } }));
}
function slider(name, key, min, max, step, format) {
  const out = h('span.muted', format(settings()[key]));
  return h('label.item', h('div', h('h3', name)), h('div.row', out,
    h('input', { type: 'range', min, max, step, value: String(settings()[key]), oninput: (e) => { const v = Number(e.target.value); out.textContent = format(v); change({ [key]: v }); } })));
}

function settingsPage() {
  const s = settings();
  const group = (title, ...items) => h('section', h('div.section-head', h('h2', title)), h('div.list', items));
  const systemLayout = detected && detected !== s.layout && BUILTIN_LAYOUTS.find((l) => l.id === detected);
  const ownLayout = data.layouts.find((l) => l.id === s.layout);

  return h('div.page.stack',
    h('div.item.boxed', h('div', h('h3', 'What you see'), h('p', 'Show or hide any part of the app: keyboard, hands, hints, numbers and more.')), h('button.primary', { onclick: customize }, 'Customize')),
    systemLayout && h('div.notice', h('span', `Windows is set to ${systemLayout.name}, but your lessons use ${layout.name}.`),
      h('button', { onclick: () => { change({ layout: detected }); refresh(); } }, `Use ${systemLayout.name}`)),
    group('Lessons',
      h('div.item', h('div', h('h3', 'Keyboard layout'), h('p', 'Each layout has its own course and progress.')),
        h('div.row',
          h('select', { 'aria-label': 'Keyboard layout', onchange: (e) => { change({ layout: e.target.value }); refresh(); } },
            allLayouts().map((l) => h('option', { value: l.id, selected: l.id === layout.id }, l.name))),
          ownLayout && h('button', { onclick: () => removeLayout(ownLayout) }, 'Delete'),
          h('button', { onclick: importLayout }, 'Import'),
          h('button', { onclick: exportLayout }, 'Export'))),
      choice('Practice language', 'The words and sentences you type.', 'language', Object.entries(TEXTS).map(([id, t]) => [id, t.name])),
      number('Target speed', 'Words per minute for three bananas. Lessons with new keys ask for less.', 'target', 5, 200),
      number('Daily goal', 'Minutes per day. Set it to 0 to hide it.', 'dailyMinutes', 0, 240),
      choice('Lesson length', null, 'length', [['short', 'Short'], ['normal', 'Normal'], ['long', 'Long']]),
      choice('When you hit a wrong key', null, 'mode', [['stop', 'Wait for the right key'], ['free', 'Move on, Backspace to fix']]),
      toggle('Unlock lessons in order', 'Each lesson needs one banana before the next one opens.', 'locked')),
    group('Typing screen',
      choice('Text font', null, 'font', [['mono', 'Monospace'], ['sans', 'Sans serif'], ['serif', 'Serif'], ['custom', 'Another font']], refresh),
      s.font === 'custom' && h('label.item', h('div', h('h3', 'Font name'), h('p', 'Any font installed on this PC.')),
        h('input', { type: 'text', value: s.customFont, placeholder: 'Comic Sans MS', onchange: (e) => change({ customFont: e.target.value }) })),
      slider('Text size', 'textSize', 18, 60, 2, (v) => `${v} px`),
      choice('Sounds', null, 'sound', [['off', 'Off'], ['errors', 'Mistakes and finish'], ['all', 'Every key']]),
      slider('Volume', 'volume', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`)),
    themeSection(),
    group('Your data',
      h('div.item', h('div', h('h3', 'Move or keep a copy'), h('p', 'Settings, progress, texts, themes and layouts in one file.')),
        h('div.row',
          h('button', { onclick: () => saveFile(`banatype-${new Date().toISOString().slice(0, 10)}.json`, exportAll()) }, 'Export'),
          h('button', { onclick: importData }, 'Import'))),
      inApp && h('div.item', h('div', h('h3', 'Data folder'), h('p', 'Everything is stored in the data folder next to the app. Keep that folder when you move or update BanaType.')), h('button', { onclick: () => host('openData') }, 'Open folder')),
      h('div.item', h('div', h('h3', 'Start over'), h('p', 'Clears progress and statistics. Settings, texts and themes stay.')),
        h('button.danger', { onclick: async () => {
          if (!await confirmBox('Clear all progress?', 'Bananas, history and key statistics for every layout will be gone for good. Export first if you might want them back.', 'Clear progress')) return;
          await resetProgress();
          refresh();
          toast('Progress cleared.');
        } }, 'Clear progress'))));
}

function themeSection() {
  const s = settings();
  const own = data.themes.find((t) => t.id === s.theme);
  const card = (id, name, colors) => h('button.theme', { 'aria-pressed': String(s.theme === id), onclick: () => { change({ theme: id }); refresh(); } },
    h('span.sample', { style: `background:${colors.bg}` }, ['surface', 'ink', 'leaf', 'accent'].map((c) => h('i', { style: `background:${colors[c]}` }))),
    h('span.name', name));
  const warning = h('p.muted');
  const check = () => {
    const { colors } = own;
    const low = Math.min(contrast(colors.ink, colors.bg), contrast(colors.ink, colors.surface), contrast(colors.error, colors.bg));
    warning.textContent = low < 4.5 ? 'Some text will be hard to read with these colors. Try more contrast.' : '';
  };
  if (own) check();
  return h('section', h('div.section-head', h('h2', 'Theme'),
    h('div.row',
      h('button', { onclick: async () => {
        const theme = { id: newId('theme'), name: 'My theme', colors: { ...currentTheme(s, data.themes).colors } };
        data.themes.push(theme);
        await save('themes');
        change({ theme: theme.id });
        refresh();
      } }, 'Make your own'),
      h('button', { onclick: importTheme }, 'Import'))),
  h('div.themes',
    card('auto', 'Match Windows', currentTheme({ theme: 'auto' }, []).colors),
    [...BUILTIN_THEMES, ...data.themes].map((t) => card(t.id, t.name, t.colors))),
  own && h('div', { style: 'margin-top:18px' },
    h('div.colors',
      h('label', 'Name', h('input', { type: 'text', value: own.name, maxLength: 40, style: 'width:130px', onchange: (e) => { own.name = e.target.value.trim() || 'My theme'; save('themes'); refresh(); } })),
      Object.entries(COLOR_NAMES).map(([key, name]) => h('label', name, h('input', { type: 'color', value: own.colors[key],
        oninput: (e) => { own.colors[key] = e.target.value; applyLook(settings(), data.themes); check(); },
        onchange: () => { save('themes'); refresh(); } })))),
    warning,
    h('div.row',
      h('button', { onclick: () => saveFile(`${own.name}.banatheme.json`, JSON.stringify({ name: own.name, colors: own.colors }, null, 1)) }, 'Export theme'),
      h('button.danger', { onclick: async () => {
        if (!await confirmBox('Delete this theme?', `"${own.name}" will be gone for good.`, 'Delete')) return;
        data.themes = data.themes.filter((t) => t !== own);
        await save('themes');
        change({ theme: 'auto' });
        refresh();
      } }, 'Delete theme'))));
}

/** Opens a JSON file; shows a message and returns null when that doesn't work out. */
async function openJson() {
  const file = await openFile('.json,application/json');
  if (!file) return null;
  try { return JSON.parse(file.text); } catch { toast(`${file.name} is not a valid JSON file.`); return null; }
}

async function importTheme() {
  const theme = await openJson();
  if (!theme) return;
  if (!validTheme(theme)) { toast(`A theme needs a name and six colors like #ffce1f: ${Object.keys(COLOR_NAMES).join(', ')}.`); return; }
  const colors = Object.fromEntries(Object.keys(COLOR_NAMES).map((k) => [k, theme.colors[k]]));
  const added = { id: newId('theme'), name: theme.name.slice(0, 40), colors };
  data.themes.push(added);
  await save('themes');
  change({ theme: added.id });
  refresh();
}

async function importLayout() {
  const def = await openJson();
  if (!def) return;
  const problems = checkLayout(def);
  if (problems.length) { toast(`This layout doesn't work: ${problems.slice(0, 2).join(' ')}`); return; }
  const added = {
    id: newId('layout'), name: def.name.slice(0, 40), iso: Boolean(def.iso), text: TEXTS[def.text] ? def.text : 'en',
    base: def.base, shift: def.shift, altgr: def.altgr, dead: String(def.dead || ''),
  };
  data.layouts.push(added);
  await save('layouts');
  change({ layout: added.id });
  refresh();
  toast(`Added ${added.name}.`);
}

function exportLayout() {
  const { name, iso, text, base, shift, altgr, dead } = allLayouts().find((l) => l.id === layout.id);
  saveFile(`${name}.banalayout.json`, JSON.stringify({ name, iso, text, base, shift, altgr, dead }, null, 1));
}

async function removeLayout(own) {
  if (!await confirmBox('Delete this layout?', `"${own.name}" and its progress will be gone for good.`, 'Delete')) return;
  data.layouts = data.layouts.filter((l) => l !== own);
  delete data.progress[own.id];
  delete data.keys[own.id];
  await save('layouts', 'progress', 'keys');
  change({ layout: detected || 'us' });
  refresh();
}

async function importData() {
  const file = await openFile('.json,application/json');
  if (!file) return;
  if (!await confirmBox('Replace everything?', `Your current progress and settings will be replaced by ${file.name}.`, 'Replace')) return;
  try {
    await importAll(file.text);
    useLayout();
    applyLook(settings(), data.themes);
    refresh();
    toast('Import finished.');
  } catch (error) {
    toast(`Couldn't import: ${error.message}`);
  }
}

// ---------- First start ----------

function welcome() {
  const guess = detected || 'us';
  const pickLayout = h('select', allLayouts().map((l) => h('option', { value: l.id, selected: l.id === guess }, l.name)));
  const pickLanguage = h('select', Object.entries(TEXTS).map(([id, t]) => h('option', { value: id }, t.name)));
  const pickTarget = h('select', [[20, 'Relaxed, 20 wpm'], [30, 'Steady, 30 wpm'], [45, 'Quick, 45 wpm'], [60, 'Fast, 60 wpm']].map(([v, t]) => h('option', { value: String(v), selected: v === 30 }, t)));
  top.hidden = true;
  view.replaceChildren(h('div.welcome',
    h('div.brand', banana(true), 'BanaType'),
    h('p', 'Learn to type with all ten fingers, a few keys at a time. Everything stays in the app\'s own folder.'),
    h('div.list',
      h('label.item', h('div', h('h3', 'Your keyboard'), h('p', detected ? 'Detected from Windows.' : 'Pick the one that matches your keys.')), pickLayout),
      h('label.item', h('div', h('h3', 'Practice language')), pickLanguage),
      h('label.item', h('div', h('h3', 'Target speed'), h('p', 'You can change it any time.')), pickTarget)),
    h('div', h('button.primary', { onclick: () => {
      change({ layout: pickLayout.value, language: pickLanguage.value, target: Number(pickTarget.value) });
      top.hidden = false;
      go('lessons');
    } }, 'Start learning'))));
}

window.addEventListener('keydown', (e) => {
  if (e.key !== 'F2' || e.repeat || !settings().layout) return;
  e.preventDefault();
  customize();
});
window.addEventListener('partschange', updateEmptyNotes);

window.addEventListener('keydown', (e) => {
  if (e.key !== 'F11' || e.repeat || !inApp) return;
  e.preventDefault();
  host('fullscreen');
});

onStoreProblem(toast);
await load();
detected = await detectLayout();
useLayout();
applyLook(settings(), data.themes);
onSystemThemeChange(() => applyLook(settings(), data.themes));
if (settings().layout) go('lessons'); else welcome();
