<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import WorldMap from '../components/WorldMap.vue';
import SearchBox from '../components/SearchBox.vue';
import FactCard from '../components/FactCard.vue';
import StatsPanel from '../components/StatsPanel.vue';
import VisitedList from '../components/VisitedList.vue';
import CountryListView from '../components/CountryListView.vue';
import { useVisitedStore } from '../stores/visited';
import { useThemeStore } from '../stores/theme';
import { useAuthStore } from '../stores/auth';
import { countries, type Country } from '../data/countries.generated';

const visited = useVisitedStore();
const theme = useThemeStore();
const authStore = useAuthStore();
const router = useRouter();
authStore.listen();

const shareUrl = computed(() => {
  if (!visited.syncedUid) return '';
  const { href } = router.resolve({ name: 'share', params: { uid: visited.syncedUid } });
  return `${window.location.origin}${href}`;
});
const shareCopied = ref(false);
let shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

async function toggleSharing() {
  await visited.setSharing(!visited.shareEnabled, authStore.displayName);
}

async function copyShareLink() {
  if (!shareUrl.value) return;
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    shareCopied.value = true;
    if (shareCopiedTimer) clearTimeout(shareCopiedTimer);
    shareCopiedTimer = setTimeout(() => {
      shareCopied.value = false;
    }, 2000);
  } catch {
    // clipboard API unavailable; the link is still shown for manual copy
  }
}

const byCode = new Map(countries.map((c) => [c.code, c] as const));
const headerFlags = countries.map((c) => c.flagEmoji).join(' ');
const selectedCode = ref<string | null>(null);
const selectedCountry = ref<Country | null>(null);
const showList = ref(false);

const continentFilter = ref<Set<string>>(new Set());
const continents: { code: string; label: string }[] = [
  { code: 'AF', label: 'Africa' },
  { code: 'AS', label: 'Asia' },
  { code: 'EU', label: 'Europe' },
  { code: 'NA', label: 'North America' },
  { code: 'OC', label: 'Oceania' },
  { code: 'SA', label: 'South America' },
  { code: 'AN', label: 'Antarctica' },
];

function toggleContinent(code: string) {
  const next = new Set(continentFilter.value);
  if (next.has(code)) next.delete(code);
  else next.add(code);
  continentFilter.value = next;
}

interface Toast {
  id: number;
  code: string;
  name: string;
  wasAdded: boolean;
}
const toast = ref<Toast | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastId = 0;

function selectCountry(code: string) {
  selectedCode.value = code;
  selectedCountry.value = byCode.get(code) ?? null;
}

function clearSelection() {
  selectedCode.value = null;
  selectedCountry.value = null;
}

function onSearchPick(country: Country) {
  selectCountry(country.code);
  if (!visited.isVisited(country.code)) {
    visited.add(country.code);
    showToast(country.code, country.name, true);
  }
}

function showToast(code: string, name: string, wasAdded: boolean) {
  toastId += 1;
  toast.value = { id: toastId, code, name, wasAdded };
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, 5000);
}

function undoToast() {
  if (!toast.value) return;
  visited.toggle(toast.value.code);
  toast.value = null;
}
</script>

<template>
  <div class="app">
    <header class="app-header">
      <div class="app-header__flags" aria-hidden="true">
        <span class="app-header__flags-row">{{ headerFlags }}</span>
      </div>
      <h1>Where have <em>you</em> been?</h1>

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
        <img v-if="authStore.photoURL" :src="authStore.photoURL" :alt="authStore.displayName ?? 'Account'" class="auth-button__avatar" />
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

    <div class="dashboard">
    <aside class="sidebar">
      <p class="sidebar__tagline">
        Search or click the map to explore, then mark the countries you've visited.
      </p>

      <SearchBox @pick="onSearchPick" />

      <StatsPanel />

      <VisitedList :selected-code="selectedCode" @select="selectCountry" />

      <div v-if="authStore.isSignedIn" class="share-panel">
        <button type="button" class="share-panel__toggle" @click="toggleSharing">
          <FontAwesomeIcon :icon="visited.shareEnabled ? 'xmark' : 'link'" />
          {{ visited.shareEnabled ? 'Stop sharing my list' : 'Share my list (read-only)' }}
        </button>
        <div v-if="visited.shareEnabled" class="share-panel__link">
          <input type="text" readonly :value="shareUrl" @focus="($event.target as HTMLInputElement).select()" />
          <button type="button" @click="copyShareLink">{{ shareCopied ? 'Copied!' : 'Copy' }}</button>
        </div>
      </div>

      <div class="sidebar__continents" role="group" aria-label="Filter map by continent">
        <button
          v-for="c in continents"
          :key="c.code"
          type="button"
          class="chip"
          :class="{ 'chip--active': continentFilter.has(c.code) }"
          @click="toggleContinent(c.code)"
        >
          {{ c.label }}
        </button>
        <button
          v-if="continentFilter.size"
          type="button"
          class="chip chip--clear"
          @click="continentFilter = new Set()"
        >
          Clear
        </button>
      </div>

      <FactCard v-if="selectedCountry" :country="selectedCountry" />
      <div v-else class="sidebar__hint">
        Search above or click any country on the map to see facts about it.
      </div>

      <button type="button" class="sidebar__list-toggle" @click="showList = !showList">
        <FontAwesomeIcon :icon="showList ? 'chevron-up' : 'chevron-down'" />
        {{ showList ? 'Hide full country list' : 'Show full country list (no map needed)' }}
      </button>
      <CountryListView v-if="showList" @select="selectCountry" />
    </aside>

    <main class="map-area">
      <WorldMap
        :selected-code="selectedCode"
        :continent-filter="continentFilter"
        @select="selectCountry"
        @clear="clearSelection"
      />
    </main>

    <div v-if="toast" class="toast" role="status">
      <span>
        <FontAwesomeIcon :icon="toast.wasAdded ? 'check' : 'xmark'" />
        {{ toast.wasAdded ? 'Added' : 'Removed' }} <strong>{{ toast.name }}</strong>
      </span>
      <button type="button" class="toast__undo" @click="undoToast">Undo</button>
    </div>
    </div>

    <footer class="app-footer">
      <img src="//nuvmo.github.io/media/img/old-dude.jpg" alt="Nuvmo logo" />
      a <a href="//nuvmo.github.io" rel="noopener noreferrer">Nuvmo</a> project
    </footer>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.app-header {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.3rem 1.5rem;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  overflow: hidden;
  z-index: 10;
}

.app-header__flags {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  pointer-events: none;
  mask-image: linear-gradient(
    to right,
    transparent 0%,
    black 20%,
    black 80%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0%,
    black 20%,
    black 80%,
    transparent 100%
  );
}

.app-header__flags-row {
  white-space: nowrap;
  font-size: 2rem;
  line-height: 1;
  letter-spacing: 0.4rem;
  opacity: 0.35;
}

.app-header h1 {
  position: relative;
  margin: 0;
  font-size: 2.1rem;
  text-align: center;
  background: var(--color-surface);
  padding: 0.3rem 1.5rem;
  border-radius: 999px;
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
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 150ms ease;
}

.auth-button:hover {
  background: var(--color-land-hover);
}

.auth-button--signed-in {
  padding: 0.3rem 0.9rem 0.3rem 0.3rem;
}

.auth-button__avatar {
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
}

.dashboard {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.sidebar {
  width: 380px;
  flex-shrink: 0;
  overflow-y: auto;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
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
  background: var(--color-bg);
  border-radius: 999px;
  cursor: pointer;
  transition: background 150ms ease;
}

.theme-toggle:hover {
  background: var(--color-land-hover);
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
  background: var(--color-surface);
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

.sidebar__tagline {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.sidebar__continents {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.share-panel {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.share-panel__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  align-self: flex-start;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.share-panel__toggle:hover {
  background: var(--color-land-hover);
}

.share-panel__link {
  display: flex;
  gap: 0.4rem;
}

.share-panel__link input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text-muted);
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
  font-size: 0.8rem;
}

.share-panel__link button {
  flex-shrink: 0;
  border: 1px solid var(--color-accent);
  background: transparent;
  color: var(--color-accent-strong);
  border-radius: 8px;
  padding: 0.4rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.chip {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  font-size: 0.82rem;
  cursor: pointer;
}

.chip--active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}

.chip--clear {
  color: var(--color-text-muted);
}

.sidebar__hint {
  background: var(--color-bg);
  border: 1px dashed var(--color-border);
  border-radius: 12px;
  padding: 1.1rem;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.sidebar__list-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: none;
  border: none;
  color: var(--color-accent-strong);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  padding: 0.3rem 0;
  text-align: left;
}

.map-area {
  flex: 1;
  min-width: 0;
  padding: 1rem;
  display: flex;
}

@media (max-width: 760px) {
  .app-header {
    padding: 1rem 5.6rem 1rem 3.2rem;
  }

  .app-header h1 {
    font-size: 1.1rem;
    padding: 0.3rem 0.9rem;
  }

  .app-header__flags-row {
    font-size: 1.4rem;
  }

  .auth-button {
    left: 1rem;
    padding: 0.4rem;
  }

  .auth-button--signed-in {
    padding: 0.25rem;
  }

  .auth-button__label {
    display: none;
  }

  .dashboard {
    flex-direction: column;
  }

  .sidebar {
    width: auto;
    max-height: 45vh;
    border-right: none;
    border-bottom: 1px solid var(--color-border);
  }

  .map-area {
    flex: 1;
    min-height: 0;
  }
}

@media (max-width: 340px) {
  .app-header {
    padding: 1rem 5.4rem 1rem 3rem;
  }

  .app-header h1 {
    font-size: 0.95rem;
    padding: 0.3rem 0.7rem;
  }

  .auth-button {
    left: 0.75rem;
  }
}

.toast {
  position: fixed;
  bottom: 1.5rem;
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-toast-bg);
  color: var(--color-toast-text);
  border-radius: 999px;
  padding: 0.6rem 1rem;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
  font-size: 0.9rem;
  z-index: 20;
}

.toast__undo {
  background: none;
  border: none;
  color: var(--color-toast-undo);
  font-weight: 700;
  cursor: pointer;
}

.app-footer {
  flex-shrink: 0;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
}

.app-footer img {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  vertical-align: middle;
}

.app-footer a {
  color: var(--color-accent-strong);
  text-decoration: none;
}

.app-footer a:hover {
  text-decoration: underline;
}
</style>
