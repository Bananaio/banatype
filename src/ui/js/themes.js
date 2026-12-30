import { applyParts } from './parts.js';
import { host } from './store.js';

// A theme is six colors; everything else in the interface is mixed from them in app.css.
export const COLOR_NAMES = {
  bg: 'Background', surface: 'Panels and keys', ink: 'Text', accent: 'Accent', leaf: 'Correct', error: 'Mistake',
};
export const BUILTIN_THEMES = [
  { id: 'ripe', name: 'Ripe', colors: { bg: '#eef4e6', surface: '#ffffff', ink: '#1d2b1f', accent: '#ffce1f', leaf: '#2f7d43', error: '#c9362b' } },
  { id: 'night', name: 'Night jungle', colors: { bg: '#161d17', surface: '#212c23', ink: '#e6eddd', accent: '#ffd02e', leaf: '#7cc48a', error: '#ff7a66' } },
  { id: 'paper', name: 'Paper', colors: { bg: '#f3f4f6', surface: '#ffffff', ink: '#22252b', accent: '#3563d9', leaf: '#23795a', error: '#c0342b' } },
  { id: 'shake', name: 'Milkshake', colors: { bg: '#fbeaf0', surface: '#fffafc', ink: '#3c2030', accent: '#f0789a', leaf: '#23776a', error: '#a8231b' } },
  { id: 'sea', name: 'Deep sea', colors: { bg: '#0f1e2e', surface: '#182d43', ink: '#dce8f2', accent: '#4fd1c5', leaf: '#8fb8ff', error: '#ff8474' } },
  { id: 'contrast', name: 'High contrast', colors: { bg: '#000000', surface: '#0c0c0c', ink: '#ffffff', accent: '#ffe600', leaf: '#5cff8f', error: '#ff7070' } },
];

export function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function validTheme(theme) {
  return Boolean(theme && typeof theme.name === 'string' && theme.colors
    && Object.keys(COLOR_NAMES).every((k) => /^#[0-9a-f]{6}$/i.test(theme.colors[k])));
}

const prefersDark = matchMedia('(prefers-color-scheme: dark)');

export function currentTheme(settings, custom) {
  const id = settings.theme === 'auto' ? (prefersDark.matches ? 'night' : 'ripe') : settings.theme;
  return [...BUILTIN_THEMES, ...custom].find((t) => t.id === id) || BUILTIN_THEMES[0];
}

const FONTS = {
  mono: "'Cascadia Mono', Consolas, monospace",
  sans: "'Segoe UI Variable Text', 'Segoe UI', sans-serif",
  serif: "Sitka, Georgia, serif",
};

export function applyLook(settings, custom) {
  const { colors } = currentTheme(settings, custom);
  const root = document.documentElement;
  const dark = luminance(colors.bg) < 0.2;
  for (const name of Object.keys(COLOR_NAMES)) root.style.setProperty(`--${name}`, colors[name]);
  const onAccent = contrast(colors.accent, '#141a14') > contrast(colors.accent, '#ffffff') ? '#141a14' : '#ffffff';
  root.style.setProperty('--on-accent', onAccent);
  root.style.colorScheme = dark ? 'dark' : 'light';
  applyParts(settings);
  const own = settings.customFont.replace(/["\\;{}]/g, '').trim();
  root.style.setProperty('--type-font', settings.font === 'custom' && own ? `"${own}", ${FONTS.mono}` : FONTS[settings.font] || FONTS.mono);
  root.style.setProperty('--type-size', `${settings.textSize}px`);
  host('titlebar', { color: colors.bg, dark });
}

export function onSystemThemeChange(handler) { prefersDark.addEventListener('change', handler); }
