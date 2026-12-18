<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { countries } from '../data/countries.generated';
import { factsByCountry } from '../data/facts.generated';
import { useVisitedStore } from '../stores/visited';

const props = defineProps<{ code: string }>();
const router = useRouter();
const visited = useVisitedStore();

const country = computed(() => countries.find((c) => c.code === props.code.toUpperCase()));
const facts = computed(() => factsByCountry[props.code.toUpperCase()] ?? []);

const toneLabel: Record<string, string> = {
  fun: 'Fun fact',
  humorous: 'Humorous',
  surprising: 'Surprising',
  historical: 'Historical',
};
</script>

<template>
  <div class="detail">
    <button type="button" class="detail__back" @click="router.push('/')">
      <FontAwesomeIcon icon="arrow-left" /> Back to map
    </button>

    <template v-if="country">
      <header class="detail__header">
        <span class="detail__flag">{{ country.flagEmoji }}</span>
        <div>
          <h1>{{ country.name }}</h1>
          <p v-if="country.officialName" class="detail__official">{{ country.officialName }}</p>
        </div>
        <button
          type="button"
          class="detail__toggle"
          :class="{ 'detail__toggle--active': visited.isVisited(country.code) }"
          @click="visited.toggle(country.code)"
        >
          <FontAwesomeIcon :icon="visited.isVisited(country.code) ? 'check' : 'plus'" />
          {{ visited.isVisited(country.code) ? 'Visited — remove' : 'Mark as visited' }}
        </button>
      </header>

      <dl class="detail__meta">
        <div v-if="country.capital">
          <dt>Capital</dt>
          <dd>{{ country.capital }}</dd>
        </div>
        <div>
          <dt>Continent</dt>
          <dd>{{ country.continent }}</dd>
        </div>
        <div v-if="country.population">
          <dt>Population</dt>
          <dd>{{ country.population.toLocaleString() }}</dd>
        </div>
        <div v-if="country.areaKm2">
          <dt>Area</dt>
          <dd>{{ country.areaKm2.toLocaleString() }} km²</dd>
        </div>
      </dl>

      <section class="detail__facts">
        <h2>Facts</h2>
        <ul>
          <li v-for="f in facts" :key="f.id">
            <span class="detail__tone">{{ toneLabel[f.tone] }}</span>
            {{ f.text }}
          </li>
        </ul>
        <p v-if="!facts.length" class="detail__empty">No facts yet for this one.</p>
      </section>

      <p v-if="country.note" class="detail__note">{{ country.note }}</p>
    </template>

    <p v-else class="detail__empty">Unknown country code "{{ props.code }}".</p>
  </div>
</template>

<style scoped>
.detail {
  max-width: 720px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}

.detail__back {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: none;
  border: none;
  color: var(--color-accent-strong);
  cursor: pointer;
  padding: 0;
  margin-bottom: 1rem;
  font-size: 0.95rem;
}

.detail__header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.detail__flag {
  font-size: 2.5rem;
}

.detail__header h1 {
  margin: 0;
}

.detail__official {
  margin: 0.15rem 0 0;
  color: var(--color-text-muted);
}

.detail__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-left: auto;
  border: 1px solid var(--color-accent);
  background: transparent;
  color: var(--color-accent-strong);
  border-radius: 999px;
  padding: 0.45rem 1rem;
  cursor: pointer;
  font-weight: 600;
}

.detail__toggle--active {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
}

.detail__meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.75rem;
  margin: 0 0 1.5rem;
  padding: 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.detail__meta dt {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.detail__meta dd {
  margin: 0.1rem 0 0;
  font-weight: 600;
}

.detail__facts ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.detail__facts li {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  padding: 0.8rem 1rem;
}

.detail__tone {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--color-accent-strong);
  margin-bottom: 0.25rem;
}

.detail__empty {
  color: var(--color-text-muted);
}

.detail__note {
  margin-top: 1.25rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  border-top: 1px dashed var(--color-border);
  padding-top: 0.8rem;
}
</style>
