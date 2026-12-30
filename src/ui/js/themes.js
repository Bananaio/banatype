import { applyParts } from './parts.js';
import { host } from './store.js';

// A theme is six colors plus one per finger; everything else is mixed from them in app.css.
export const COLOR_NAMES = {
  bg: 'Background', surface: 'Panels and keys', ink: 'Text', accent: 'Accent', leaf: 'Correct', error: 'Mistake',
};
export const FINGER_NAMES = { f1: 'Little finger', f2: 'Ring finger', f3: 'Middle finger', f4: 'Index finger' };
const FINGERS = { f1: '#d9569b', f2: '#4c8ddb', f3: '#29a37a', f4: '#e08a2b' };

// Each can be recolored; the changes are kept in settings.colors, so they can always be reset.
export const BASE_THEMES = [
  { id: 'light', name: 'Light', colors: { bg: '#f5f6f4', surface: '#ffffff', ink: '#1c201d', accent: '#ffce1f', leaf: '#2f7d43', error: '#c9362b' } },
  { id: 'dark', name: 'Dark', colors: { bg: '#1c1f1d', surface: '#282c29', ink: '#e8ebe7', accent: '#ffd02e', leaf: '#7cc48a', error: '#ff7a66' } },
  { id: 'black', name: 'Black', colors: { bg: '#000000', surface: '#101110', ink: '#eceeeb', accent: '#ffd02e', leaf: '#7cc48a', error: '#ff7a66' } },
];

// Ten colors from dark to light, evenly spaced in OKLCH so the same step looks equally bright in every color.
export const SHADES = ['very dark', 'dark', 'medium', 'light', 'very light'];
export const PALETTE = {
  Gray: ['#000000', '#3b3b3b', '#777777', '#b9b9b9', '#ffffff'],
  Red: ['#540004', '#99020e', '#de3c37', '#fe8b7f', '#ffd6d1'],
  Orange: ['#421e00', '#7a3d02', '#c16302', '#f39856', '#fed9c0'],
  Yellow: ['#453600', '#7f6603', '#c5a008', '#f1ce5e', '#fdeec2'],
  Green: ['#00330c', '#016120', '#199a3c', '#72c87d', '#c8edcb'],
  Teal: ['#01302d', '#035d57', '#02948c', '#5fc5bc', '#c3ebe6'],
  Blue: ['#012854', '#014e9a', '#207fe8', '#7ab4fe', '#cfe3fe'],
  Violet: ['#330764', '#5e2ca4', '#8f60e1', '#bb9dff', '#e4dbfe'],
  Pink: ['#4f002f', '#90035a', '#cf428c', '#f985bb', '#fed4e5'],
  Brown: ['#38200c', '#613f24', '#8c6548', '#b8977f', '#e4d4c9'],
};

export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const isColor = (value) => /^#[0-9a-f]{6}$/i.test(value);

/** Only the colors a theme can have, and only real ones. */
export function cleanColors(colors) {
  return Object.fromEntries(Object.keys({ ...COLOR_NAMES, ...FINGER_NAMES }).filter((k) => isColor(colors?.[k])).map((k) => [k, colors[k]]));
}

export function validTheme(theme) {
  return Boolean(theme && typeof theme.name === 'string' && theme.colors && Object.keys(COLOR_NAMES).every((k) => isColor(theme.colors[k])));
}

const prefersDark = matchMedia('(prefers-color-scheme: dark)');

export function currentTheme(settings, custom) {
  const id = settings.theme === 'auto' ? (prefersDark.matches ? 'dark' : 'light') : settings.theme;
  const own = custom.find((t) => t.id === id);
  if (own) return { ...own, colors: { ...FINGERS, ...own.colors } };
  const base = BASE_THEMES.find((t) => t.id === id) || BASE_THEMES[0];
  return { ...base, colors: { ...FINGERS, ...base.colors, ...cleanColors(settings.colors[base.id]) } };
}

/** Any mix of colors can be picked, so make sure the text (and with it the way back) can always be seen. */
export function readable(colors) {
  const safe = { ...colors };
  if (contrast(safe.ink, safe.bg) < 3) safe.ink = contrast('#000000', safe.bg) > contrast('#ffffff', safe.bg) ? '#000000' : '#ffffff';
  if (contrast(safe.ink, safe.surface) < 3) safe.surface = safe.bg;
  return safe;
}

const FONTS = {
  mono: "'Cascadia Mono', Consolas, monospace",
  sans: "'Segoe UI Variable Text', 'Segoe UI', sans-serif",
  serif: "Sitka, Georgia, serif",
};

export function applyLook(settings, custom) {
  const colors = readable(currentTheme(settings, custom).colors);
  const root = document.documentElement;
  const dark = luminance(colors.bg) < 0.2;
  for (const [name, color] of Object.entries(cleanColors(colors))) root.style.setProperty(`--${name}`, color);
  const onAccent = contrast(colors.accent, '#141a14') > contrast(colors.accent, '#ffffff') ? '#141a14' : '#ffffff';
  root.style.setProperty('--on-accent', onAccent);
  root.style.colorScheme = dark ? 'dark' : 'light';
  applyParts(settings);
  const own = settings.customFont.replace(/["\\;{}]/g, '').trim();
  root.style.setProperty('--type-font', settings.font === 'custom' && own ? `"${own}", ${FONTS.mono}` : FONTS[settings.font] || FONTS.mono);
  root.style.setProperty('--type-size', `${settings.textSize}px`);
  host('titlebar', { color: colors.bg, dark });
  host('zoom', { percent: settings.scale });
  window.dispatchEvent(new Event('lookchange'));
}

export function onSystemThemeChange(handler) { prefersDark.addEventListener('change', handler); }
