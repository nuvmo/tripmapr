<script setup lang="ts">
import { computed } from 'vue';
import { useVisitedStore } from '../stores/visited';
import type { VisitedStats } from '../lib/stats';

const props = defineProps<{
  stats?: VisitedStats;
}>();

const visited = useVisitedStore();
const stats = computed(() => props.stats ?? visited.stats);
</script>

<template>
  <div class="stats" role="status" aria-live="polite">
    <div class="stats__item">
      <span class="stats__value">{{ stats.count }}</span>
      <span class="stats__label">countries visited</span>
    </div>
    <div class="stats__item">
      <span class="stats__value">{{ stats.percentOfWorld.toFixed(1) }}%</span>
      <span class="stats__label">of {{ stats.totalCountries }} countries/territories</span>
    </div>
    <div class="stats__item">
      <span class="stats__value">{{ stats.percentOfPopulation.toFixed(2) }}%</span>
      <span class="stats__label">of world population</span>
    </div>
    <div class="stats__item">
      <span class="stats__value">{{ stats.continentsVisited }}/{{ stats.totalContinents }}</span>
      <span class="stats__label">continents covered</span>
    </div>
  </div>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.75rem;
}

.stats__item {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 0.75rem 0.9rem;
  display: flex;
  flex-direction: column;
}

.stats__value {
  font-size: 1.4rem;
  font-weight: 700;
}

.stats__label {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}
</style>
