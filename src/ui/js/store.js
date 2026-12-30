// Saves everything as small JSON documents: through the native host in the app,
// or in localStorage when the interface is opened in an ordinary browser.
export const DEFAULT_SETTINGS = {
  layout: '', language: 'en', theme: 'auto', colors: {}, scale: 100, resolution: 'full', target: 30, dailyMinutes: 10, length: 'normal',
  mode: 'stop', locked: false, show: {},
  textSize: 30, font: 'mono', customFont: '', sound: 'errors', volume: 0.4,
};

function sameShape(value, sample) {
  return value !== null && typeof value === 'object' && Array.isArray(value) === Array.isArray(sample);
}

// Themes from before Light, Dark and Black, and what comes closest now.
const OLD_THEMES = { ripe: 'light', paper: 'light', shake: 'light', night: 'dark', sea: 'dark', contrast: 'black' };

/** Fills in defaults, and carries over settings from earlier versions. */
export function readSettings(saved) {
  const { keyboard, hands, fingerColors, liveStats, ...rest } = saved;
  const settings = { ...DEFAULT_SETTINGS, ...rest };
  if (!sameShape(settings.show, {})) settings.show = {};
  if (!sameShape(settings.colors, {})) settings.colors = {};
  if (!(settings.scale >= 50 && settings.scale <= 300)) settings.scale = 100;
  settings.theme = OLD_THEMES[settings.theme] || settings.theme;
  const old = { keyboard, hands, fingercolors: fingerColors, speed: liveStats, accuracy: liveStats };
  settings.show = { ...Object.fromEntries(Object.entries(old).filter(([, v]) => v === false)), ...settings.show };
  return settings;
}
const EMPTY = { settings: DEFAULT_SETTINGS, progress: {}, history: [], keys: {}, lessons: [], themes: [], layouts: [] };
const HISTORY_LIMIT = 5000;

const webview = window.chrome && window.chrome.webview;
export const inApp = Boolean(webview);
const waiting = new Map();
let nextId = 1;
let onProblem = () => {};

if (inApp) {
  webview.addEventListener('message', ({ data }) => {
    const call = waiting.get(data.id);
    if (!call) return;
    waiting.delete(data.id);
    if (data.error) call.reject(new Error(data.error)); else call.resolve(data.result);
  });
}

export function host(type, args = {}) {
  if (!inApp) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    webview.postMessage({ id, type, ...args });
  });
}

export const data = structuredClone(EMPTY);
export const newId = (prefix) => `${prefix}-${Date.now().toString(36)}`;

export function onStoreProblem(handler) { onProblem = handler; }

export async function load() {
  let raw;
  if (inApp) raw = await host('load');
  else raw = Object.fromEntries(Object.keys(EMPTY).map((n) => [n, localStorage.getItem(`banatype.${n}`)]).filter(([, v]) => v));
  const damaged = [];
  for (const name of Object.keys(EMPTY)) {
    if (!raw[name]) continue;
    let value;
    try { value = JSON.parse(raw[name]); } catch { /* handled below */ }
    if (!sameShape(value, EMPTY[name])) {
      damaged.push(name);
      await host('setAside', { name });
      continue;
    }
    data[name] = name === 'settings' ? readSettings(value) : value;
  }
  if (damaged.length) onProblem(`Couldn't read ${damaged.join(', ')}. The damaged file was kept and you're starting with a fresh one.`);
}

export async function save(...names) {
  for (const name of names) {
    if (name === 'history' && data.history.length > HISTORY_LIMIT) data.history.splice(0, data.history.length - HISTORY_LIMIT);
    const json = JSON.stringify(data[name]);
    try {
      if (inApp) await host('save', { name, json }); else localStorage.setItem(`banatype.${name}`, json);
    } catch (error) {
      onProblem(`Couldn't save ${name}: ${error.message}`);
    }
  }
}

export function exportAll() {
  return JSON.stringify({ app: 'BanaType', format: 1, ...data }, null, 1);
}

export async function importAll(json) {
  const value = JSON.parse(json);
  if (value.app !== 'BanaType') throw new Error('This is not a BanaType export.');
  for (const name of Object.keys(EMPTY)) {
    if (value[name] !== undefined && !sameShape(value[name], EMPTY[name])) throw new Error(`"${name}" in this file is damaged.`);
  }
  for (const name of Object.keys(EMPTY)) {
    if (value[name] !== undefined) data[name] = name === 'settings' ? readSettings(value[name]) : value[name];
  }
  await save(...Object.keys(EMPTY));
}

export async function resetProgress() {
  data.progress = {}; data.history = []; data.keys = {};
  await save('progress', 'history', 'keys');
}
