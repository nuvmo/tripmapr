<script setup lang="ts">
import { useThemeStore } from '../stores/theme';
import { useAuthStore } from '../stores/auth';

const theme = useThemeStore();
const authStore = useAuthStore();
authStore.listen();
</script>

<template>
  <header class="app-header">
    <router-link to="/" class="app-header__title-link">
      <h1>Where have <em>you</em> been?</h1>
    </router-link>

    <button
      v-if="!authStore.isSignedIn"
      type="button"
      class="auth-button"
      @click="authStore.signIn()"
    >
      <FontAwesomeIcon :icon="['fab', 'google']" />
      <span class="auth-button__label">Sign in</span>
    </button>
    <button
      v-else
      type="button"
      class="auth-button auth-button--signed-in"
      :title="`Signed in as ${authStore.displayName ?? 'you'} — click to sign out`"
      @click="authStore.signOutUser()"
    >
      <img
        v-if="authStore.photoURL"
        :src="authStore.photoURL"
        :alt="authStore.displayName ?? 'Account'"
        class="auth-button__avatar"
      />
      <FontAwesomeIcon v-else icon="arrow-right-from-bracket" />
      <span class="auth-button__label">Sign out</span>
    </button>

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
  </header>
</template>

<style scoped>
.app-header {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 4.5rem;
  padding: 0.75rem 1.5rem;
  background-color: var(--color-header-bg);
  background-image: var(--header-mesh);
  border-bottom: 1px solid var(--color-border);
  z-index: 10;
}

.app-header__title-link {
  color: inherit;
  text-decoration: none;
}

.app-header h1 {
  margin: 0;
  font-size: 1.75rem;
  text-align: center;
  padding: 0 1rem;
}

.app-header h1 em {
  font-style: italic;
  color: var(--color-accent-strong);
}

.auth-button {
  position: absolute;
  left: 1.5rem;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.25rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 150ms ease;
}

.auth-button:hover {
  background: var(--color-bg);
}

.auth-button--signed-in {
  padding: 0.25rem 0.9rem 0.25rem 0.25rem;
}

.auth-button__avatar {
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
}

.theme-toggle {
  position: absolute;
  right: 1.5rem;
  top: 50%;
  transform: translateY(-50%);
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

@media (max-width: 760px) {
  .app-header {
    min-height: 3.5rem;
    padding: 0.5rem 5.4rem 0.5rem 3.4rem;
  }

  .app-header h1 {
    font-size: 1.1rem;
    padding: 0;
  }

  .auth-button {
    left: 1rem;
    padding: 0.4rem;
    min-width: 2.25rem;
    justify-content: center;
  }

  .auth-button--signed-in {
    padding: 0.2rem;
  }

  .auth-button__label {
    display: none;
  }

  .theme-toggle {
    right: 1rem;
  }
}

@media (max-width: 340px) {
  .app-header {
    padding: 0.5rem 5rem 0.5rem 3rem;
  }

  .app-header h1 {
    font-size: 0.95rem;
  }

  .auth-button {
    left: 0.75rem;
  }
}
</style>
