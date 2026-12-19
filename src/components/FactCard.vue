<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Country } from '../data/countries.generated';
import { factsByCountry } from '../data/facts.generated';
import { useVisitedStore } from '../stores/visited';

const props = defineProps<{
  country: Country;
  readonly?: boolean;
  visited?: boolean;
}>();

const visited = useVisitedStore();

const facts = computed(() => factsByCountry[props.country.code] ?? []);
const factIndex = ref(0);

watch(
  () => props.country.code,
  () => {
    factIndex.value = 0;
  },
);

const currentFact = computed(() => facts.value[factIndex.value] ?? null);

const toneLabel: Record<string, string> = {
  fun: 'Fun fact',
  humorous: 'Humorous',
  surprising: 'Surprising',
  historical: 'Historical',
};

function shuffle() {
  if (facts.value.length <= 1) return;
  let next = Math.floor(Math.random() * facts.value.length);
  if (next === factIndex.value) next = (next + 1) % facts.value.length;
  factIndex.value = next;
}
</script>

<template>
  <div class="fact-card">
    <header class="fact-card__header">
      <div>
        <span class="fact-card__flag">{{ country.flagEmoji }}</span>
        <h2 class="fact-card__name">{{ country.name }}</h2>
        <p v-if="country.capital" class="fact-card__sub">Capital: {{ country.capital }}</p>
      </div>

      <button
        v-if="!readonly"
        type="button"
        class="fact-card__toggle"
        :class="{ 'fact-card__toggle--active': visited.isVisited(country.code) }"
        @click="visited.toggle(country.code)"
      >
        <FontAwesomeIcon :icon="visited.isVisited(country.code) ? 'check' : 'plus'" />
        {{ visited.isVisited(country.code) ? 'Visited — remove' : 'Mark as visited' }}
      </button>
      <span v-else-if="props.visited" class="fact-card__toggle fact-card__toggle--active fact-card__toggle--badge">
        <FontAwesomeIcon icon="check" /> Visited
      </span>
    </header>

    <div v-if="currentFact" class="fact-card__fact">
      <span class="fact-card__tone">{{ toneLabel[currentFact.tone] }}</span>
      <p>{{ currentFact.text }}</p>
      <button v-if="facts.length > 1" type="button" class="fact-card__shuffle" @click="shuffle">
        <FontAwesomeIcon icon="shuffle" /> Give me another
      </button>
    </div>

    <p v-else class="fact-card__empty">No facts yet for this one — check back soon.</p>

    <router-link :to="`/country/${country.code}`" class="fact-card__link">
      View full details <FontAwesomeIcon icon="arrow-right" />
    </router-link>

    <p v-if="country.note" class="fact-card__note">{{ country.note }}</p>
  </div>
</template>

<style scoped>
.fact-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.fact-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.fact-card__flag {
  font-size: 1.5rem;
  margin-right: 0.4rem;
}

.fact-card__name {
  display: inline;
  font-size: 1.3rem;
  margin: 0;
}

.fact-card__sub {
  margin: 0.2rem 0 0;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.fact-card__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  border: 1px solid var(--color-accent);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  cursor: pointer;
  white-space: nowrap;
  font-size: 0.85rem;
  font-weight: 600;
}

.fact-card__toggle:not(.fact-card__toggle--active):not(.fact-card__toggle--badge):hover {
  background: var(--color-accent-hover);
  border-color: var(--color-accent-hover);
}

/* Already visited: a calmer, tinted state, since the primary action is done. */
.fact-card__toggle--active {
  background: color-mix(in srgb, var(--color-accent) 14%, transparent);
  border-color: color-mix(in srgb, var(--color-accent) 40%, transparent);
  color: var(--color-accent-strong);
}

.fact-card__toggle--active:not(.fact-card__toggle--badge):hover {
  background: color-mix(in srgb, var(--color-warning) 12%, transparent);
  border-color: color-mix(in srgb, var(--color-warning) 45%, transparent);
  color: var(--color-warning);
}

.fact-card__toggle--badge {
  cursor: default;
}

.fact-card__fact {
  background: var(--color-bg);
  border-radius: 10px;
  padding: 0.9rem 1rem;
}

.fact-card__fact p {
  margin: 0.4rem 0 0.7rem;
  font-size: 1.02rem;
}

.fact-card__tone {
  display: inline-block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-accent-strong);
}

.fact-card__shuffle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  border: none;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.35rem 0.7rem;
  cursor: pointer;
  font-size: 0.85rem;
}

.fact-card__empty {
  color: var(--color-text-muted);
}

.fact-card__link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.9rem;
  font-weight: 600;
  align-self: flex-start;
}

.fact-card__note {
  margin: 0;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  border-top: 1px dashed var(--color-border);
  padding-top: 0.6rem;
}
</style>
