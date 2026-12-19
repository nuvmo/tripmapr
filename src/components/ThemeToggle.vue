<script setup lang="ts">
import { useThemeStore } from '../stores/theme';

/** Light/dark switch, shared by the app header and the share page header. */
const theme = useThemeStore();
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :class="{ 'theme-toggle--dark': theme.theme === 'dark' }"
    role="switch"
    :aria-checked="theme.theme === 'dark'"
    :aria-label="theme.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
    @click="theme.toggle()"
  >
    <span class="theme-toggle__track-icon theme-toggle__track-icon--sun" aria-hidden="true">
      <FontAwesomeIcon icon="sun" />
    </span>
    <span class="theme-toggle__track-icon theme-toggle__track-icon--moon" aria-hidden="true">
      <FontAwesomeIcon icon="moon" />
    </span>
    <span class="theme-toggle__thumb" aria-hidden="true">
      <FontAwesomeIcon :icon="theme.theme === 'dark' ? 'moon' : 'sun'" />
    </span>
  </button>
</template>

<style scoped>
.theme-toggle {
  position: relative;
  flex-shrink: 0;
  width: 3.6rem;
  height: 2rem;
  padding: 0.2rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  border-radius: 999px;
  cursor: pointer;
  transition: background 150ms ease;
}

.theme-toggle:hover {
  background: var(--color-bg);
}

.theme-toggle__track-icon {
  position: absolute;
  top: 0.2rem;
  width: 1.6rem;
  height: 1.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.theme-toggle__track-icon--sun {
  left: 0.2rem;
}

.theme-toggle__track-icon--moon {
  right: 0.2rem;
}

.theme-toggle__thumb {
  position: absolute;
  top: 0.2rem;
  left: 0.2rem;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  background: var(--color-bg);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  color: var(--color-accent-strong);
  transition: transform 200ms ease;
}

.theme-toggle--dark .theme-toggle__thumb {
  transform: translateX(1.6rem);
}
</style>
