<script setup lang="ts">
import { computed } from 'vue';
import { useVisitedStore } from '../stores/visited';
import type { VisitedStats } from '../lib/stats';

const props = defineProps<{
  stats?: VisitedStats;
}>();

const visited = useVisitedStore();
const stats = computed(() => props.stats ?? visited.stats);

function formatPercent(value: number): string {
  if (value === 0) return '0%';
  if (value < 0.1) return '<0.1%';
  return `${value < 10 ? value.toFixed(1) : Math.round(value)}%`;
}
</script>

<template>
  <section class="stats" role="status" aria-live="polite" aria-label="Your travel stats">
    <div class="stats__hero">
      <p class="stats__count">
        <span class="stats__count-value">{{ stats.count }}</span>
        <span class="stats__count-label">
          {{ stats.count === 1 ? 'country' : 'countries' }} &amp; territories visited
        </span>
      </p>
      <div
        class="stats__bar"
        role="progressbar"
        :aria-valuenow="Math.round(stats.percentOfWorld)"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="`${formatPercent(stats.percentOfWorld)} of the world's ${stats.totalCountries} countries and territories`"
      >
        <div class="stats__bar-fill" :style="{ width: `${Math.max(stats.percentOfWorld, stats.count ? 1.5 : 0)}%` }" />
      </div>
      <p class="stats__bar-label">
        <strong>{{ formatPercent(stats.percentOfWorld) }}</strong> of {{ stats.totalCountries }}
      </p>
    </div>

    <dl class="stats__row">
      <div>
        <dt>World population</dt>
        <dd>{{ formatPercent(stats.percentOfPopulation) }}</dd>
      </div>
      <div>
        <dt>Continents</dt>
        <dd>{{ stats.continentsVisited }}<span class="stats__of">/{{ stats.totalContinents }}</span></dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.stats {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  overflow: hidden;
}

.stats__hero {
  padding: 1rem 1.1rem 0.9rem;
}

.stats__count {
  margin: 0;
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.stats__count-value {
  font-family: var(--font-heading);
  font-size: 2.6rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--color-accent-strong);
}

.stats__count-label {
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.stats__bar {
  margin-top: 0.8rem;
  height: 0.5rem;
  border-radius: 999px;
  background: var(--color-bg);
  overflow: hidden;
}

.stats__bar-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-accent), var(--color-accent-strong));
  transition: width 400ms ease;
}

.stats__bar-label {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.stats__bar-label strong {
  color: var(--color-text);
}

.stats__row {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  border-top: 1px solid var(--color-border);
  background: var(--color-bg);
}

.stats__row > div {
  padding: 0.6rem 1.1rem;
}

.stats__row > div + div {
  border-left: 1px solid var(--color-border);
}

.stats__row dt {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.stats__row dd {
  margin: 0.1rem 0 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.stats__of {
  color: var(--color-text-muted);
  font-weight: 500;
}
</style>
