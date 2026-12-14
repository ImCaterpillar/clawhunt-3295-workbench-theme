import {useLayoutEffect, useSyncExternalStore} from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export const THEME_STORAGE_KEY = 'workbench.theme-mode';
export const COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const themeEvent = 'workbench-theme-changed';
let sessionMode: ThemeMode | undefined;

function preference(): ThemeMode {
  if (sessionMode) return sessionMode;
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function watchPreference(update: () => void) {
  function storageChanged(event: StorageEvent) {
    if (event.key === THEME_STORAGE_KEY || event.key === null) update();
  }
  window.addEventListener(themeEvent, update);
  window.addEventListener('storage', storageChanged);
  return () => {
    window.removeEventListener(themeEvent, update);
    window.removeEventListener('storage', storageChanged);
  };
}

function watchSystem(update: () => void) {
  const media = window.matchMedia(COLOR_SCHEME_QUERY);
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
}

function darkSystem() {
  return window.matchMedia(COLOR_SCHEME_QUERY).matches;
}

function setMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
    sessionMode = undefined;
  } catch {
    sessionMode = mode;
  }
  window.dispatchEvent(new Event(themeEvent));
}

export function useThemeMode() {
  const mode = useSyncExternalStore(watchPreference, preference, () => 'system' as const);
  const prefersDark = useSyncExternalStore(watchSystem, darkSystem, () => false);
  const resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
  useLayoutEffect(() => {
    document.documentElement.setAttribute('theme-mode', resolved);
  }, [resolved]);
  return {mode, resolved, setMode};
}
