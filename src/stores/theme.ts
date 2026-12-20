import { defineStore } from 'pinia';
import { STORAGE_KEYS } from '../lib/storage';

const STORAGE_KEY = STORAGE_KEYS.theme;
type Theme = 'light' | 'dark';

// Dark by default; a theme the user picked with the toggle wins.
// Keep in sync with the pre-paint script in index.html.
function loadInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // storage unavailable; fall through to the default
  }
  return 'dark';
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
}

export const useThemeStore = defineStore('theme', {
  state: () => ({
    theme: loadInitialTheme(),
  }),

  actions: {
    toggle() {
      this.theme = this.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(STORAGE_KEY, this.theme);
      applyTheme(this.theme);
    },
  },
});
