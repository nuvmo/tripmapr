<script setup lang="ts">
import { computed, ref } from 'vue';
import { countries, type Country } from '../data/countries.generated';
import { useVisitedStore } from '../stores/visited';
import { CONTINENT_ORDER, continentName } from '../lib/continents';

const props = defineProps<{
  selectedCode: string | null;
  codes?: string[];
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'select', code: string): void;
  (e: 'remove', code: string): void;
}>();

const visited = useVisitedStore();
const byCode = new Map(countries.map((c) => [c.code, c] as const));

const visitedCountries = computed(() => {
  const codes = props.codes ?? visited.entries.map((e) => e.code);
  return codes
    .map((code) => byCode.get(code))
    .filter((c): c is Country => !!c)
    .sort((a, b) => a.name.localeCompare(b.name));
});

const groups = computed(() =>
  CONTINENT_ORDER.map((code) => ({
    code,
    name: continentName(code),
    countries: visitedCountries.value.filter((c) => c.continent === code),
  })).filter((g) => g.countries.length),
);

// Continent groups start collapsed, showing just the headers and counts; tap one to open it.
const openGroups = ref<Set<string>>(new Set());

function isOpen(code: string) {
  return openGroups.value.has(code);
}

// When the user adds a country, open its continent so they can see it land. Hooked
// to the store's add action (search, facts panel, country list, undoing a removal),
// not to the entries themselves, so loading, cloud sync and switching lists don't
// burst groups open. Not on share pages, which show someone else's fixed list.
if (!props.codes) {
  visited.$onAction(({ name, args, after }) => {
    if (name !== 'add') return;
    after(() => {
      const continent = byCode.get(args[0] as string)?.continent;
      if (continent && !openGroups.value.has(continent)) {
        openGroups.value = new Set(openGroups.value).add(continent);
      }
    });
  });
}

function toggleGroup(code: string) {
  const next = new Set(openGroups.value);
  if (next.has(code)) next.delete(code);
  else next.add(code);
  openGroups.value = next;
}
</script>

<template>
  <section v-if="visitedCountries.length" class="visited-list" aria-label="Countries visited">
    <h2 class="visited-list__title">Visited</h2>

    <div v-for="g in groups" :key="g.code" class="visited-list__group">
      <button
        type="button"
        class="visited-list__group-header"
        :aria-expanded="isOpen(g.code)"
        @click="toggleGroup(g.code)"
      >
        <FontAwesomeIcon :icon="isOpen(g.code) ? 'chevron-down' : 'chevron-right'" class="visited-list__chevron" />
        <span>{{ g.name }}</span>
        <span class="visited-list__count">{{ g.countries.length }}</span>
      </button>

      <ul v-if="isOpen(g.code)" class="visited-list__items">
        <li v-for="c in g.countries" :key="c.code">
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
            :title="`Remove ${c.name}`"
            @click="emit('remove', c.code)"
          >
            <FontAwesomeIcon icon="xmark" />
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.visited-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.visited-list__title {
  margin: 0 0 0.15rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.visited-list__group-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 2.25rem;
  border: none;
  background: none;
  color: var(--color-text);
  font-weight: 600;
  font-size: 0.9rem;
  padding: 0.3rem 0.4rem;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
}

.visited-list__group-header:hover {
  background: var(--color-bg);
}

.visited-list__chevron {
  width: 0.7rem;
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.visited-list__count {
  margin-left: auto;
  min-width: 1.6rem;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: 0.78rem;
  text-align: center;
}

.visited-list__items {
  list-style: none;
  margin: 0.15rem 0 0.4rem;
  padding: 0 0 0 1.6rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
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
  min-height: 2rem;
  border: none;
  background: none;
  cursor: pointer;
  padding: 0.25rem 0.2rem 0.25rem 0.7rem;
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

/* A full-height, 2rem-wide target rather than a bare icon. */
.visited-list__remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  border: none;
  background: none;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 0.85rem;
}

.visited-list__remove:hover {
  color: var(--color-warning);
  background: var(--color-land-hover);
}

@media (pointer: coarse) {
  .visited-list__chip {
    min-height: 2.5rem;
  }

  .visited-list__remove {
    width: 2.5rem;
  }

  .visited-list__group-header {
    min-height: 2.75rem;
  }
}
</style>
