// Everything on screen that can be hidden. An element belongs to a part through its data-part
// attribute; parts that change a color rather than disappear have their own rules in app.css.
// Settings only record what's hidden (`show[id] === false`), so new parts start out visible.
export const PART_GROUPS = [
  { name: 'While typing', parts: {
    title: 'Lesson title', buttons: 'Buttons', speed: 'Speed', accuracy: 'Accuracy', time: 'Time', bar: 'Progress bar',
    hint: 'Finger hint', cursor: 'Marker on the next character', errors: 'Mistake colors in the text',
  } },
  { name: 'Keyboard', parts: {
    keyboard: 'Keyboard', labels: 'Letters on the keys', fingercolors: 'Finger colors', nextkey: 'Next key', pressed: 'Keys you press',
    miss: 'Flash on a wrong key', hands: 'Hands', guide: 'Moving finger',
  } },
  { name: 'After a lesson', parts: {
    rbananas: 'Bananas', rmessage: 'Message and tip', rspeed: 'Speed', raccuracy: 'Accuracy', rtime: 'Time', missed: 'Missed keys',
  } },
  { name: 'Lesson list', parts: {
    nextup: 'Next lesson', streak: 'Days in a row', unithints: 'Unit descriptions', count: 'Banana count', numbers: 'Lesson numbers',
    bananas: 'Bananas', ripeness: 'Ripening colors',
  } },
  { name: 'Practice page', parts: { weak: 'Weak keys', speedtest: 'Speed test', sentences: 'Sentences', owntexts: 'Your texts' } },
  { name: 'Progress page', parts: { figures: 'Key figures', chart: 'Speed over time', keymap: 'Your keys', sessions: 'Session list' } },
  { name: 'Top bar', parts: { logo: 'Logo and name', tabpractice: 'Practice tab', tabprogress: 'Progress tab', goal: 'Daily goal' } },
];
export const PART_IDS = PART_GROUPS.flatMap((g) => Object.keys(g.parts));

// These sit on the keyboard, and the moving finger is part of the hands.
export const NEEDS = {
  labels: 'keyboard', fingercolors: 'keyboard', nextkey: 'keyboard', pressed: 'keyboard', miss: 'keyboard', hands: 'keyboard', guide: 'hands',
};

export const isShown = (settings, id) => settings.show[id] !== false && (!NEEDS[id] || isShown(settings, NEEDS[id]));

const sheet = new CSSStyleSheet();
sheet.replaceSync(PART_IDS.map((id) => `[data-hide~="${id}"] [data-part~="${id}"] { display: none !important; }`).join('\n'));
document.adoptedStyleSheets.push(sheet);

export function applyParts(settings) {
  document.documentElement.dataset.hide = PART_IDS.filter((id) => !isShown(settings, id)).join(' ');
  window.dispatchEvent(new Event('partschange'));
}
