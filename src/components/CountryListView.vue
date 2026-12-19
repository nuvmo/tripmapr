<script setup lang="ts">
import { computed, ref } from 'vue';
import { countries } from '../data/countries.generated';
import { useVisitedStore } from '../stores/visited';
import { continentName } from '../lib/continents';

const props = defineProps<{
  /** Visited codes to show instead of the signed-in user's active list (share page). */
  codes?: string[];
  readonly?: boolean;
  /** Fill the parent's height (used inside the side panel) instead of a fixed-height card. */
  embedded?: boolean;
  selectedCode?: string | null;
}>();

const emit = defineEmits<{
  (e: 'select', code: string): void;
}>();

const visited = useVisitedStore();
const filter = ref<'all' | 'visited' | 'not-visited'>('all');


const isVisited = computed(() => {
  if (props.codes) {
    const set = new Set(props.codes);
    return (code: string) => set.has(code);
  }
  return visited.isVisited;
});

const rows = computed(() => {
  return countries
    .map((c) => ({ ...c, isVisited: isVisited.value(c.code) }))
    .filter((c) => {
      if (filter.value === 'visited') return c.isVisited;
      if (filter.value === 'not-visited') return !c.isVisited;
      return true;
    });
});
</script>

<template>
  <section class="list-view" :class="{ 'list-view--embedded': embedded }" aria-label="Plain list of all countries, as an alternative to the map">
    <div class="list-view__controls">
      <label for="list-filter">Show</label>
      <select id="list-filter" v-model="filter">
        <option value="all">All countries</option>
        <option value="visited">Visited only</option>
        <option value="not-visited">Not visited yet</option>
      </select>
      <span class="list-view__count">{{ rows.length }} shown</span>
    </div>

    <ul class="list-view__list">
      <li
        v-for="c in rows"
        :key="c.code"
        class="list-view__row"
        :class="{ 'list-view__row--selected': c.code === selectedCode }"
      >
        <button type="button" class="list-view__name" @click="emit('select', c.code)">
          <span>{{ c.flagEmoji }}</span>
          <span>{{ c.name }}</span>
          <span class="list-view__continent">{{ continentName(c.continent) }}</span>
        </button>
        <span v-if="readonly && c.isVisited" class="list-view__toggle list-view__toggle--active list-view__toggle--badge">
          <FontAwesomeIcon icon="check" /> Visited
        </span>
        <button
          v-else-if="!readonly"
          type="button"
          class="list-view__toggle"
          :class="{ 'list-view__toggle--active': c.isVisited }"
          :aria-pressed="c.isVisited"
          @click="visited.toggle(c.code)"
        >
          <FontAwesomeIcon v-if="c.isVisited" icon="check" />
          {{ c.isVisited ? 'Visited' : 'Mark visited' }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.list-view {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1rem;
}

.list-view__controls {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
}

.list-view__controls select {
  padding: 0.3rem 0.5rem;
  border-radius: 6px;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}

.list-view__count {
  margin-left: auto;
  color: var(--color-text-muted);
}

.list-view__list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 420px;
  overflow-y: auto;
}

.list-view__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.4rem 0.2rem;
  border-bottom: 1px solid var(--color-border);
}

.list-view__name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  padding: 0.2rem;
  color: var(--color-text);
  flex: 1;
  min-width: 0;
}

.list-view__continent {
  color: var(--color-text-muted);
  font-size: 0.78rem;
  margin-left: 0.3rem;
}

.list-view__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  border-radius: 999px;
  padding: 0.3rem 0.7rem;
  font-size: 0.78rem;
  cursor: pointer;
  white-space: nowrap;
}

.list-view--embedded {
  background: none;
  border: none;
  border-radius: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.list-view--embedded .list-view__list {
  flex: 1;
  min-height: 0;
  max-height: none;
}

.list-view__row--selected {
  background: var(--color-bg);
}

.list-view__toggle--badge {
  cursor: default;
}

.list-view__toggle--active {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: var(--color-accent-contrast);
}
</style>
