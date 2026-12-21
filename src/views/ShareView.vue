<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { computeStats, type VisitedStats } from '../lib/stats';
import { countries, type Country } from '../data/countries.generated';
import WorldMap from '../components/WorldMap.vue';
import StatsPanel from '../components/StatsPanel.vue';
import VisitedList from '../components/VisitedList.vue';
import CountryPanel, { type PanelTab } from '../components/CountryPanel.vue';
import SheetSidebar from '../components/SheetSidebar.vue';
import ThemeToggle from '../components/ThemeToggle.vue';
import BrandMark from '../components/BrandMark.vue';
import { usePageTitle } from '../lib/pageTitle';

const props = defineProps<{ uid: string; listId?: string }>();

const byCode = new Map(countries.map((c) => [c.code, c] as const));

const loading = ref(true);
const notFound = ref(false);
const displayName = ref<string | null>(null);
const listName = ref<string | null>(null);
const codes = ref<string[]>([]);
const stats = ref<VisitedStats>(computeStats([]));
const selectedCode = ref<string | null>(null);
const selectedCountry = ref<Country | null>(null);
const panelOpen = ref(false);
const panelTab = ref<PanelTab>('facts');
const sheetExpanded = ref(false);
const mapRef = ref<InstanceType<typeof WorldMap> | null>(null);
const mapAreaEl = ref<HTMLElement | null>(null);
const visitedSet = computed(() => new Set(codes.value));
const noFilter = new Set<string>();

// Header title: the list name, or "<owner>'s visited countries"; owner line when named.
const titleText = computed(
  () => listName.value || `${displayName.value ?? 'Someone'}'s visited countries`,
);
const subtitleText = computed(() =>
  listName.value ? (displayName.value ? `${displayName.value}'s visited countries` : 'Shared visited countries') : null,
);
usePageTitle(() => {
  if (loading.value || notFound.value) return null;
  if (listName.value) return listName.value;
  return displayName.value ? `${displayName.value}'s visited countries` : 'Shared visited countries';
});

let unsubscribe: Unsubscribe | null = null;

async function selectCountry(code: string, mode: 'focus' | 'reveal' = 'focus') {
  selectedCode.value = code;
  selectedCountry.value = byCode.get(code) ?? null;
  panelTab.value = 'facts';
  panelOpen.value = true;
  sheetExpanded.value = false;
  await nextTick();
  setTimeout(() => {
    const rects = [mapAreaEl.value?.querySelector('.panel'), document.querySelector('.sheet')]
      .filter((el): el is Element => !!el)
      .map((el) => el.getBoundingClientRect());
    mapRef.value?.focusCountry(code, rects, mode === 'focus');
  }, 260);
}

function clearSelection() {
  selectedCode.value = null;
  selectedCountry.value = null;
  if (panelTab.value === 'facts') panelOpen.value = false;
}

onMounted(() => {
  unsubscribe = onSnapshot(
    props.listId ? doc(db, 'shares', props.uid, 'lists', props.listId) : doc(db, 'shares', props.uid),
    (snap) => {
      loading.value = false;
      if (!snap.exists()) {
        notFound.value = true;
        return;
      }
      notFound.value = false;
      const data = snap.data();
      const entries = (data.entries as { code: string }[] | undefined) ?? [];
      codes.value = entries.map((e) => e.code);
      stats.value = computeStats(codes.value);
      displayName.value = (data.displayName as string | null | undefined) ?? null;
      listName.value = (data.listName as string | null | undefined) ?? null;
    },
    () => {
      loading.value = false;
      notFound.value = true;
    },
  );
});

onBeforeUnmount(() => {
  unsubscribe?.();
});
</script>

<template>
  <div class="share">
    <header class="share__header always-dark">
      <!-- Desktop: the list title sits in the header. Phones: it moves to the sub-bar below,
           so this header stays the same height as the main one. -->
      <div class="share__title share__title--in-header">
        <h1>{{ titleText }}</h1>
        <p v-if="subtitleText" class="share__list-name">{{ subtitleText }}</p>
      </div>
      <BrandMark class="share__brand" />
      <div class="share__actions">
        <router-link to="/" class="share__cta">Track your own trips</router-link>
        <ThemeToggle />
      </div>
    </header>

    <div class="share__subbar">
      <div class="share__title">
        <h1>{{ titleText }}</h1>
        <p v-if="subtitleText" class="share__list-name">{{ subtitleText }}</p>
      </div>
      <router-link to="/" class="share__cta">Try Tripmapr</router-link>
    </div>

    <p v-if="loading" class="share__status">Loading…</p>
    <p v-else-if="notFound" class="share__status">
      This list isn't shared anymore, or never existed.
    </p>

    <div v-else class="share__body">
      <SheetSidebar v-model:expanded="sheetExpanded" label="Shared countries">
        <StatsPanel :stats="stats" />
        <VisitedList :selected-code="selectedCode" :codes="codes" readonly @select="selectCountry($event)" />
        <p class="share__hint">Click any country on the map to see facts about it.</p>
      </SheetSidebar>

      <main
        ref="mapAreaEl"
        class="share__map has-country-panel"
        :class="{ 'has-country-panel--open': panelOpen }"
      >
        <WorldMap
          ref="mapRef"
          :selected-code="selectedCode"
          :continent-filter="noFilter"
          :visited-codes="visitedSet"
          @select="selectCountry($event, 'reveal')"
          @clear="clearSelection"
        />

        <CountryPanel
          v-model:open="panelOpen"
          v-model:tab="panelTab"
          :country="selectedCountry"
          :codes="codes"
          readonly
          @select="selectCountry($event)"
        />
      </main>
    </div>
  </div>
</template>

<style scoped>
.share {
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}

.share__header {
  flex-shrink: 0;
  /* Title | brand (centred, as in the main header) | link + toggle. */
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  grid-template-areas: 'title brand actions';
  align-items: center;
  gap: 1rem;
  height: calc(var(--app-header-height) + var(--safe-top));
  padding: var(--safe-top) 1.5rem 0;
  background-color: var(--color-header-bg);
  background-image: var(--header-mesh);
  border-bottom: 1px solid var(--color-border);
}

.share__brand {
  grid-area: brand;
}

.share__title {
  grid-area: title;
  min-width: 0;
}

.share__header h1,
.share__subbar h1 {
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share__list-name {
  margin: 0.15rem 0 0;
  font-size: 0.9rem;
  line-height: 1.3;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}


/* Phones only: the list title and link, under the header. */
.share__subbar {
  display: none;
}

.share__actions {
  grid-area: actions;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.share__cta {
  flex-shrink: 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-accent-strong);
  white-space: nowrap;
}

.share__status {
  padding: 2rem 1.5rem;
  color: var(--color-text-muted);
}

.share__body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.share__hint {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.share__map {
  flex: 1;
  min-width: 0;
  padding: 1rem;
  display: flex;
}

@media (max-width: 760px) {
  /* Phones: the header matches the main one (brand centred, toggle right); the list
     title and link drop into the sub-bar below it. */
  .share__header {
    grid-template-areas: '. brand actions';
    padding: var(--safe-top) 1rem 0;
    column-gap: 0.75rem;
  }

  .share__title--in-header,
  .share__header .share__cta {
    display: none;
  }

  .share__subbar {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.55rem 1rem;
    background: var(--color-surface);
    border-bottom: 1px solid var(--color-border);
  }

  .share__subbar .share__title {
    flex: 1;
  }

  .share__subbar h1 {
    font-size: 1rem;
  }

  .share__subbar .share__list-name {
    font-size: 0.78rem;
  }

  .share__body {
    flex-direction: column;
  }

  /* Full-screen map; the sidebar is a bottom sheet (SheetSidebar). */
  .share__map {
    flex: 1;
    min-height: 0;
    padding: 0.5rem 0.5rem calc(var(--drawer-peek) + 0.5rem);
  }
}
</style>
