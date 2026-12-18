import { defineStore } from 'pinia';

const STORAGE_KEY = 'wyb:theme';
type Theme = 'light' | 'dark';

function loadInitialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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
