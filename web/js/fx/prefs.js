// Preferencias de música / sonidos / efectos visuales (guardadas en el dispositivo)
const KEY = "aliano-navidad-2026-fx";
const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const defaults = { music: false, sfx: true, effects: !reduced };
const listeners = new Set();

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...defaults };
  }
}

export const prefs = load();

export function setPref(key, value) {
  prefs[key] = !!value;
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* modo privado */ }
  listeners.forEach((fn) => fn(prefs, key));
}

export function onPrefs(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
