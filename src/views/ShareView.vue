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
      <BrandMark class="share__brand" />
      <div class="share__title">
        <template v-if="listName">
          <h1>{{ listName }}</h1>
          <p class="share__list-name">
            {{ displayName ? `${displayName}'s visited countries` : 'Shared visited countries' }}
          </p>
        </template>
        <h1 v-else>
          <span v-if="displayName">{{ displayName }}'s</span>
          <span v-else>Someone's</span>
          visited countries
        </h1>
      </div>
      <div class="share__actions">
        <router-link to="/" class="share__cta">
          <span class="share__cta-long">Track your own trips</span>
          <span class="share__cta-short">Try Tripmapr</span>
        </router-link>
        <ThemeToggle />
      </div>
    </header>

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
  min-height: 4.5rem;
  padding: 0.75rem 1.5rem;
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

.share__header h1 {
  margin: 0;
  font-size: 1.3rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share__list-name {
  margin: 0.15rem 0 0;
  font-size: 0.9rem;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.share__cta-short {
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
  /* Two rows on phones: brand (centred) + toggle, then the list title + link. */
  .share__header {
    min-height: 3.5rem;
    padding: 0.5rem 1rem 0.65rem;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    grid-template-areas:
      '. brand toggle'
      'title title cta';
    row-gap: 0.5rem;
    column-gap: 0.75rem;
  }

  .share__actions {
    display: contents;
  }

  .share__actions > .share__cta {
    grid-area: cta;
    justify-self: end;
  }

  .share__actions > :last-child {
    grid-area: toggle;
    justify-self: end;
  }

  /* Phones have less width: let a long list name wrap to two lines before truncating. */
  .share__header h1 {
    font-size: 1.05rem;
    line-height: 1.25;
    white-space: normal;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .share__list-name {
    font-size: 0.8rem;
  }

  .share__cta-long {
    display: none;
  }

  .share__cta-short {
    display: inline;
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
