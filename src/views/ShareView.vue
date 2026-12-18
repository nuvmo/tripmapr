<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { computeStats, type VisitedStats } from '../lib/stats';
import { countries, type Country } from '../data/countries.generated';
import WorldMap from '../components/WorldMap.vue';
import StatsPanel from '../components/StatsPanel.vue';
import VisitedList from '../components/VisitedList.vue';
import FactCard from '../components/FactCard.vue';

const props = defineProps<{ uid: string }>();

const byCode = new Map(countries.map((c) => [c.code, c] as const));

const loading = ref(true);
const notFound = ref(false);
const displayName = ref<string | null>(null);
const codes = ref<string[]>([]);
const stats = ref<VisitedStats>(computeStats([]));
const selectedCode = ref<string | null>(null);
const selectedCountry = ref<Country | null>(null);

let unsubscribe: Unsubscribe | null = null;

function selectCountry(code: string) {
  selectedCode.value = code;
  selectedCountry.value = byCode.get(code) ?? null;
}

function clearSelection() {
  selectedCode.value = null;
  selectedCountry.value = null;
}

onMounted(() => {
  unsubscribe = onSnapshot(
    doc(db, 'shares', props.uid),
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
    <header class="share__header">
      <h1>
        <span v-if="displayName">{{ displayName }}'s</span>
        <span v-else>Someone's</span>
        visited countries
      </h1>
      <router-link to="/" class="share__cta">Track your own trips</router-link>
    </header>

    <p v-if="loading" class="share__status">Loading…</p>
    <p v-else-if="notFound" class="share__status">
      This list isn't shared anymore, or never existed.
    </p>

    <div v-else class="share__body">
      <aside class="share__sidebar">
        <StatsPanel :stats="stats" />
        <VisitedList :selected-code="selectedCode" :codes="codes" readonly @select="selectCountry" />
        <FactCard
          v-if="selectedCountry"
          :country="selectedCountry"
          readonly
          :visited="codes.includes(selectedCountry.code)"
        />
        <p v-else class="share__hint">Click any country on the map to see facts about it.</p>
      </aside>

      <main class="share__map">
        <WorldMap
          :selected-code="selectedCode"
          :continent-filter="new Set()"
          :visited-codes="new Set(codes)"
          @select="selectCountry"
          @clear="clearSelection"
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
  overflow: hidden;
}

.share__header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 0.9rem 1.5rem;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

.share__header h1 {
  margin: 0;
  font-size: 1.3rem;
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

.share__sidebar {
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

.share__hint {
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
  .share__body {
    flex-direction: column;
  }

  .share__sidebar {
    width: auto;
    max-height: 45vh;
    border-right: none;
    border-bottom: 1px solid var(--color-border);
  }

  .share__map {
    flex: 1;
    min-height: 0;
  }
}
</style>
