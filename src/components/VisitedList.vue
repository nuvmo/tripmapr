<script setup lang="ts">
import { computed } from 'vue';
import { countries } from '../data/countries.generated';
import { useVisitedStore } from '../stores/visited';

const props = defineProps<{
  selectedCode: string | null;
  codes?: string[];
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'select', code: string): void;
}>();

const visited = useVisitedStore();
const byCode = new Map(countries.map((c) => [c.code, c] as const));

const visitedCountries = computed(() => {
  const codes = props.codes ?? visited.entries.map((e) => e.code);
  return codes
    .map((code) => byCode.get(code))
    .filter((c): c is NonNullable<typeof c> => !!c)
    .sort((a, b) => a.name.localeCompare(b.name));
});
</script>

<template>
  <section v-if="visitedCountries.length" class="visited-list" aria-label="Countries you've visited">
    <h2 class="visited-list__title">Visited ({{ visitedCountries.length }})</h2>
    <ul class="visited-list__items">
      <li v-for="c in visitedCountries" :key="c.code">
        <button
          type="button"
          class="visited-list__chip"
          :class="{ 'visited-list__chip--selected': c.code === selectedCode }"
          @click="emit('select', c.code)"
        >
          <span class="visited-list__flag">{{ c.flagEmoji }}</span>
          <span>{{ c.name }}</span>
        </button>
        <button
          v-if="!readonly"
          type="button"
          class="visited-list__remove"
          :aria-label="`Remove ${c.name} from visited`"
          @click="visited.remove(c.code)"
        >
          <FontAwesomeIcon icon="xmark" />
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.visited-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.visited-list__title {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.visited-list__items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  max-height: 160px;
  overflow-y: auto;
}

.visited-list__items li {
  display: flex;
  align-items: stretch;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-bg);
  overflow: hidden;
}

.visited-list__chip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  border: none;
  background: none;
  cursor: pointer;
  padding: 0.3rem 0.4rem 0.3rem 0.65rem;
  font-size: 0.82rem;
  color: var(--color-text);
  white-space: nowrap;
}

.visited-list__chip--selected {
  color: var(--color-accent-strong);
  font-weight: 600;
}

.visited-list__flag {
  font-size: 0.95rem;
}

.visited-list__remove {
  border: none;
  background: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 0 0.6rem;
  font-size: 0.9rem;
  line-height: 1;
}

.visited-list__remove:hover {
  color: var(--color-warning);
}
</style>
