<script setup lang="ts">
import ThemeToggle from './ThemeToggle.vue';
import BrandMark from './BrandMark.vue';
import { useAuthStore } from '../stores/auth';

const authStore = useAuthStore();
authStore.listen();
</script>

<template>
  <header class="app-header always-dark">
    <BrandMark tag="h1" />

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

    <ThemeToggle class="app-header__theme" />
  </header>
</template>

<style scoped>
.app-header {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Extends under the status bar when installed full-screen on iOS (--safe-top). */
  height: calc(var(--app-header-height) + var(--safe-top));
  padding: var(--safe-top) 1.5rem 0;
  background-color: var(--color-header-bg);
  background-image: var(--header-mesh);
  border-bottom: 1px solid var(--color-border);
  z-index: 10;
}

.auth-button {
  position: absolute;
  left: 1.5rem;
  top: calc(50% + var(--safe-top) / 2);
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

.app-header__theme {
  position: absolute;
  right: 1.5rem;
  top: calc(50% + var(--safe-top) / 2);
  transform: translateY(-50%);
}

@media (max-width: 760px) {
  .app-header {
    /* Equal on both sides (room for the wider theme toggle), so the logo stays truly centred. */
    padding: var(--safe-top) 5.4rem 0;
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

  .app-header__theme {
    right: 1rem;
  }
}

@media (max-width: 340px) {
  .app-header {
    padding: var(--safe-top) 5rem 0;
  }

  .auth-button {
    left: 0.75rem;
  }
}
</style>
