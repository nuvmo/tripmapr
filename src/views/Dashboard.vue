<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import SheetSidebar from '../components/SheetSidebar.vue';
import WorldMap from '../components/WorldMap.vue';
import SearchBox from '../components/SearchBox.vue';
import StatsPanel from '../components/StatsPanel.vue';
import VisitedList from '../components/VisitedList.vue';
import CountryPanel, { type PanelTab } from '../components/CountryPanel.vue';
import ListSwitcher from '../components/ListSwitcher.vue';
import { MAIN_LIST_ID, useVisitedStore } from '../stores/visited';
import { useAuthStore } from '../stores/auth';
import { countries, type Country } from '../data/countries.generated';
import { CONTINENT_ORDER, continentName } from '../lib/continents';
import { usePageTitle } from '../lib/pageTitle';
import { shareLocation } from '../lib/shareLinks';

const visited = useVisitedStore();
const authStore = useAuthStore();
const router = useRouter();
usePageTitle(() => null);

const shareUrl = computed(() => {
  if (!visited.syncedUid) return '';
  const { href } = router.resolve(
    shareLocation({
      uid: visited.syncedUid,
      listId: visited.activeListId !== MAIN_LIST_ID ? visited.activeListId : undefined,
    }),
  );
  return `${window.location.origin}${href}`;
});
const shareCopied = ref(false);
let shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;

async function toggleSharing() {
  await visited.setSharing(!visited.shareEnabled, authStore.displayName);
}

// Copies the page's own address, for opening it in a regular browser from an app's
// built-in one (where Google sign-in is blocked).
const pageLinkCopied = ref(false);
async function copyPageLink() {
  try {
    await navigator.clipboard.writeText(window.location.href);
    pageLinkCopied.value = true;
    setTimeout(() => (pageLinkCopied.value = false), 2000);
  } catch {
    // clipboard unavailable: the app's own "Open in browser" menu still works
  }
}

// "Delete my account": a two-step inline confirmation (the viewer has no confirm dialogs).
const confirmingDelete = ref(false);
const deletingAccount = ref(false);
async function deleteAccount() {
  deletingAccount.value = true;
  const ok = await authStore.deleteAccount();
  deletingAccount.value = false;
  confirmingDelete.value = false;
  if (ok) showNotice('Your account and all your lists have been deleted.');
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
const selectedCode = ref<string | null>(null);
const selectedCountry = ref<Country | null>(null);
const panelOpen = ref(false);
const panelTab = ref<PanelTab>('facts');
const sheetExpanded = ref(false);
const mapRef = ref<InstanceType<typeof WorldMap> | null>(null);
const mapAreaEl = ref<HTMLElement | null>(null);

// Suggestions on the first-visit welcome card.
const exampleCodes = ['FR', 'JP', 'BR', 'AU'];
const examples = exampleCodes.map((code) => byCode.get(code)).filter((c): c is Country => !!c);

function openList() {
  panelTab.value = 'list';
  panelOpen.value = true;
  sheetExpanded.value = false;
}

const continentFilter = ref<Set<string>>(new Set());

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
  /** A plain notice instead of "Added/Removed X" with Undo. */
  message?: string;
}
const toast = ref<Toast | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastId = 0;

/** Overlays covering parts of the map (side panel, phone bottom sheets). */
function mapObstructions(): DOMRect[] {
  const els = [mapAreaEl.value?.querySelector('.panel'), document.querySelector('.sheet')];
  return els.filter((el): el is Element => !!el).map((el) => el.getBoundingClientRect());
}

/**
 * Select a country and show its facts.
 * - 'focus': fly the map to it (search, lists, suggestions).
 * - 'reveal': keep the zoom, just pan it out from under the panel if needed (map clicks).
 */
async function selectCountry(code: string, mode: 'focus' | 'reveal' = 'focus') {
  selectedCode.value = code;
  selectedCountry.value = byCode.get(code) ?? null;
  panelTab.value = 'facts';
  panelOpen.value = true;
  sheetExpanded.value = false;
  await nextTick();
  // Let the panel and sheet settle so their final positions are measured.
  setTimeout(() => mapRef.value?.focusCountry(code, mapObstructions(), mode === 'focus'), 260);
}

function clearSelection() {
  selectedCode.value = null;
  selectedCountry.value = null;
  // Clicking empty ocean dismisses the facts panel, but leaves a browsing list open.
  if (panelTab.value === 'facts') panelOpen.value = false;
}

function onSearchPick(country: Country) {
  selectCountry(country.code);
  if (!visited.isVisited(country.code)) {
    visited.add(country.code);
    showToast(country.code, country.name, true);
  }
}

function onRemove(code: string) {
  visited.remove(code);
  showToast(code, byCode.get(code)?.name ?? code, false);
}

function showToast(code: string, name: string, wasAdded: boolean) {
  toastId += 1;
  toast.value = { id: toastId, code, name, wasAdded };
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, 5000);
}

function showNotice(message: string) {
  toastId += 1;
  toast.value = { id: toastId, code: '', name: '', wasAdded: true, message };
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, 5000);
}

// An undo toast refers to the list it was raised on; drop it when switching lists.
watch(
  () => visited.activeListId,
  () => {
    toast.value = null;
  },
);

function undoToast() {
  if (!toast.value) return;
  visited.toggle(toast.value.code);
  toast.value = null;
}
</script>

<template>
  <div class="app">
    <AppHeader />

    <div class="dashboard">
      <SheetSidebar v-model:expanded="sheetExpanded" label="Your countries">
        <ListSwitcher v-if="authStore.isSignedIn" />

        <div v-if="authStore.error" class="sync-error" role="alert">
          <span>{{ authStore.error }}</span>
          <button
            v-if="authStore.inAppBrowser"
            type="button"
            class="sync-error__action"
            @click="copyPageLink"
          >
            {{ pageLinkCopied ? 'Copied!' : 'Copy link' }}
          </button>
          <button type="button" aria-label="Dismiss" @click="authStore.clearError()">
            <FontAwesomeIcon icon="xmark" />
          </button>
        </div>

        <div v-if="visited.syncError" class="sync-error" role="alert">
          <span>{{ visited.syncError }}</span>
          <button type="button" aria-label="Dismiss" @click="visited.clearSyncError()">
            <FontAwesomeIcon icon="xmark" />
          </button>
        </div>

        <section v-if="!visited.entries.length" class="welcome" aria-label="Getting started">
          <h2 class="welcome__title">
            <FontAwesomeIcon icon="earth-europe" class="welcome__icon" />
            Start your map
          </h2>
          <p class="welcome__text">
            Search for a country you've been to, or click one on the map, then mark it as visited.
            Your stats and map fill in as you go.
          </p>
          <div class="welcome__examples">
            <span class="welcome__try">Try</span>
            <button
              v-for="c in examples"
              :key="c.code"
              type="button"
              class="chip"
              @click="selectCountry(c.code)"
            >
              {{ c.flagEmoji }} {{ c.name }}
            </button>
          </div>
        </section>

        <!-- Below the list picker / welcome card, above the stats. -->
        <SearchBox @pick="onSearchPick" />

        <StatsPanel v-if="visited.entries.length" />

        <VisitedList :selected-code="selectedCode" @select="selectCountry($event)" @remove="onRemove" />

        <div v-if="authStore.isSignedIn" class="share-panel">
          <button type="button" class="share-panel__toggle" @click="toggleSharing">
            <FontAwesomeIcon :icon="visited.shareEnabled ? 'xmark' : 'link'" />
            {{ visited.shareEnabled ? 'Stop sharing this list' : 'Share this list (read-only)' }}
          </button>
          <div v-if="visited.shareEnabled" class="share-panel__link">
            <input type="text" readonly :value="shareUrl" @focus="($event.target as HTMLInputElement).select()" />
            <button type="button" @click="copyShareLink">{{ shareCopied ? 'Copied!' : 'Copy' }}</button>
          </div>
          <p class="share-panel__note">
            {{ visited.shareEnabled ? 'Anyone with the link can see' : 'Sharing lets anyone with the link see' }}
            this list's countries and your name<template v-if="authStore.displayName">
              ({{ authStore.displayName }})</template>.
          </p>
        </div>

        <div v-if="authStore.isSignedIn" class="delete-account">
          <button
            v-if="!confirmingDelete"
            type="button"
            class="delete-account__start"
            @click="confirmingDelete = true"
          >
            Delete my account
          </button>
          <div v-else class="delete-account__confirm" role="group" aria-label="Confirm account deletion">
            <p>
              This permanently deletes all your lists, your share links and your sign-in.
              Google may ask you to confirm it's you.
            </p>
            <div class="delete-account__buttons">
              <button
                type="button"
                class="delete-account__yes"
                :disabled="deletingAccount"
                @click="deleteAccount"
              >
                <FontAwesomeIcon icon="trash" />
                {{ deletingAccount ? 'Deleting…' : 'Delete everything' }}
              </button>
              <button
                type="button"
                class="delete-account__no"
                :disabled="deletingAccount"
                @click="confirmingDelete = false"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>

        <div v-if="authStore.ready && !authStore.isSignedIn" class="signin-prompt">
          <FontAwesomeIcon icon="cloud-arrow-up" class="signin-prompt__icon" />
          <p>Sign in to save across devices, keep multiple lists, and share them.</p>
          <p v-if="authStore.inAppBrowserMessage" class="signin-prompt__warning">
            {{ authStore.inAppBrowserMessage }}
          </p>
          <button
            v-if="authStore.inAppBrowser"
            type="button"
            class="signin-prompt__button"
            @click="copyPageLink"
          >
            <FontAwesomeIcon icon="link" />
            {{ pageLinkCopied ? 'Link copied' : 'Copy link to this page' }}
          </button>
          <button v-else type="button" class="signin-prompt__button" @click="authStore.signIn()">
            <FontAwesomeIcon :icon="['fab', 'google']" />
            Sign in
          </button>
        </div>

        <button type="button" class="sidebar__list-toggle" @click="openList">
          <FontAwesomeIcon icon="list" />
          Browse all countries (no map needed)
        </button>

        <footer class="sidebar__credit">
          <img src="//nuvmo.github.io/media/img/old-dude.jpg" alt="" />
          a <a href="//nuvmo.github.io" rel="noopener noreferrer">Nuvmo</a> project
        </footer>
      </SheetSidebar>

      <main
        ref="mapAreaEl"
        class="map-area has-country-panel"
        :class="{ 'has-country-panel--open': panelOpen }"
      >
        <WorldMap
          ref="mapRef"
          :selected-code="selectedCode"
          :continent-filter="continentFilter"
          @select="selectCountry($event, 'reveal')"
          @clear="clearSelection"
        />

        <div class="map-filters" role="group" aria-label="Filter map by continent">
          <button
            v-for="code in CONTINENT_ORDER"
            :key="code"
            type="button"
            class="chip chip--map"
            :class="{ 'chip--active': continentFilter.has(code) }"
            :aria-pressed="continentFilter.has(code)"
            @click="toggleContinent(code)"
          >
            {{ continentName(code) }}
          </button>
          <button
            v-if="continentFilter.size"
            type="button"
            class="chip chip--map chip--clear"
            @click="continentFilter = new Set()"
          >
            <FontAwesomeIcon icon="xmark" /> Clear
          </button>
        </div>

        <CountryPanel
          v-model:open="panelOpen"
          v-model:tab="panelTab"
          :country="selectedCountry"
          @select="selectCountry($event)"
        />
      </main>

      <div v-if="toast" :key="toast.id" class="toast" role="status">
        <span v-if="toast.message">
          <FontAwesomeIcon icon="check" />
          {{ toast.message }}
        </span>
        <template v-else>
          <span>
            <FontAwesomeIcon :icon="toast.wasAdded ? 'check' : 'xmark'" />
            {{ toast.wasAdded ? 'Added' : 'Removed' }} <strong>{{ toast.name }}</strong>
          </span>
          <button type="button" class="toast__undo" @click="undoToast">Undo</button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.dashboard {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.welcome {
  border-radius: 14px;
  padding: 1.1rem 1.1rem 1rem;
  background:
    radial-gradient(ellipse 80% 90% at 0% 0%, color-mix(in srgb, var(--color-accent) 14%, transparent), transparent 70%),
    var(--color-bg);
  border: 1px solid var(--color-border);
}

.welcome__title {
  margin: 0;
  font-size: 1.15rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.welcome__icon {
  color: var(--color-accent);
}

.welcome__text {
  margin: 0.45rem 0 0.85rem;
  font-size: 0.88rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}

.welcome__examples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.welcome__try {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-right: 0.15rem;
}

.signin-prompt {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 0.7rem;
  align-items: start;
  padding: 0.85rem 1rem;
  border-radius: 12px;
  border: 1px dashed var(--color-border);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.signin-prompt__icon {
  margin-top: 0.15rem;
  color: var(--color-accent);
}

.signin-prompt p {
  margin: 0;
  line-height: 1.45;
}

.signin-prompt__warning {
  grid-column: 2;
  color: var(--color-warning);
}

.signin-prompt__button {
  grid-column: 2;
  justify-self: start;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.1rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.3rem 0.9rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.signin-prompt__button:hover {
  background: var(--color-bg);
}

.sidebar__credit {
  margin-top: auto;
  padding-top: 0.5rem;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.sidebar__credit img {
  width: 18px;
  height: 18px;
  border-radius: 50%;
}

.sidebar__credit a {
  color: var(--color-accent-strong);
  text-decoration: none;
}

.sidebar__credit a:hover {
  text-decoration: underline;
}

.map-area {
  flex: 1;
  min-width: 0;
  padding: 1rem;
  display: flex;
}

/* Continent filters float along the top of the map, clear of zoom controls and panel. */
.map-filters {
  position: absolute;
  top: 1.75rem;
  left: 1.75rem;
  right: calc(1.75rem + 3rem + var(--map-right-inset, 0px));
  display: flex;
  gap: 0.35rem;
  overflow-x: auto;
  scrollbar-width: none;
  pointer-events: none;
  transition: right 200ms ease;
  /* Fade out at the right edge rather than cutting a chip off mid-word. */
  mask-image: linear-gradient(to right, black calc(100% - 2rem), transparent);
  -webkit-mask-image: linear-gradient(to right, black calc(100% - 2rem), transparent);
  padding-right: 1.5rem;
}

.map-filters::-webkit-scrollbar {
  display: none;
}

.map-filters > * {
  pointer-events: auto;
  flex-shrink: 0;
}

.chip {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.3rem 0.8rem;
  min-height: 2rem;
  font-size: 0.82rem;
  cursor: pointer;
  white-space: nowrap;
}

.chip:hover {
  background: var(--color-bg);
}

.chip--map {
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.1);
}

.chip--active,
.chip--active:hover {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}

.chip--clear {
  color: var(--color-text-muted);
}

@media (pointer: coarse) {
  .chip {
    min-height: 2.5rem;
  }
}

@media (max-width: 760px) {
  .dashboard {
    flex-direction: column;
  }

  /* The map fills the screen; the sidebar becomes a bottom sheet over it. */
  .map-area {
    flex: 1;
    min-height: 0;
    padding: 0.5rem 0.5rem calc(var(--drawer-peek) + 0.5rem);
  }

  .map-filters {
    top: 1rem;
    left: 1rem;
    right: calc(1rem + 3.5rem);
  }

}

.sync-error {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  border: 1px solid #c0392b;
  background: rgb(192 57 43 / 0.08);
  color: var(--color-text);
  border-radius: 8px;
  padding: 0.6rem 0.8rem;
  font-size: 0.85rem;
}

.sync-error span {
  flex: 1;
}

.sync-error button {
  flex-shrink: 0;
  border: none;
  background: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 0.1rem;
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

.share-panel__note {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--color-text-muted);
}

.delete-account__start {
  align-self: flex-start;
  border: none;
  background: none;
  padding: 0.3rem 0;
  min-height: 2rem;
  color: var(--color-text-muted);
  font-size: 0.8rem;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.delete-account__start:hover {
  color: var(--color-warning);
}

.delete-account__confirm {
  border: 1px solid color-mix(in srgb, var(--color-warning) 60%, transparent);
  background: color-mix(in srgb, var(--color-warning) 8%, transparent);
  border-radius: 8px;
  padding: 0.6rem 0.8rem;
  font-size: 0.82rem;
}

.delete-account__confirm p {
  margin: 0 0 0.6rem;
  line-height: 1.45;
}

.delete-account__buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.delete-account__buttons button {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2rem;
  border-radius: 999px;
  padding: 0.3rem 0.9rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.delete-account__buttons button:disabled {
  opacity: 0.6;
  cursor: default;
}

.delete-account__yes {
  border: 1px solid var(--color-warning);
  background: var(--color-warning);
  color: var(--color-bg);
}

.delete-account__no {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
}

.sync-error__action {
  font-weight: 600;
  color: var(--color-accent-strong) !important;
  white-space: nowrap;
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

@media (max-width: 760px) {
  /* Below the header, clear of the bottom sheets. */
  .toast {
    top: calc(var(--app-header-height) + var(--safe-top) + 0.75rem);
    bottom: auto;
    white-space: nowrap;
  }
}

.toast__undo {
  min-height: 2rem;
}
</style>
