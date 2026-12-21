<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../components/AppHeader.vue';
import LocatorMap from '../components/LocatorMap.vue';
import { countries } from '../data/countries.generated';
import { factsByCountry } from '../data/facts.generated';
import { useVisitedStore } from '../stores/visited';
import { continentName } from '../lib/continents';
import { usePageTitle } from '../lib/pageTitle';

const props = defineProps<{ code: string }>();
const router = useRouter();
const visited = useVisitedStore();

const country = computed(() => countries.find((c) => c.code === props.code.toUpperCase()));
const facts = computed(() => factsByCountry[props.code.toUpperCase()] ?? []);
const isVisited = computed(() => !!country.value && visited.isVisited(country.value.code));
usePageTitle(() => country.value?.name);

// Return to wherever we came from (the dashboard or a share page) so its kept-alive
// state is restored; fall back to the dashboard when opened directly via a link.
function goBack() {
  if (window.history.state?.back) router.back();
  else router.push('/');
}

const toneLabel: Record<string, string> = {
  fun: 'Fun fact',
  humorous: 'Humorous',
  surprising: 'Surprising',
  historical: 'Historical',
};
</script>

<template>
  <div class="page">
    <AppHeader />

    <main class="detail">
      <button type="button" class="detail__back" @click="goBack">
        <FontAwesomeIcon icon="arrow-left" /> Back to map
      </button>

      <template v-if="country">
        <header class="detail__header">
          <span class="detail__flag" aria-hidden="true">{{ country.flagEmoji }}</span>
          <div class="detail__names">
            <h2 class="detail__name">{{ country.name }}</h2>
            <p v-if="country.officialName" class="detail__official">{{ country.officialName }}</p>
          </div>
          <button
            type="button"
            class="detail__toggle"
            :class="{ 'detail__toggle--active': isVisited }"
            :aria-pressed="isVisited"
            @click="visited.toggle(country.code)"
          >
            <FontAwesomeIcon :icon="isVisited ? 'check' : 'plus'" />
            {{ isVisited ? 'Visited' : 'Mark as visited' }}
          </button>
        </header>

        <section class="detail__overview">
          <LocatorMap :code="country.code" :visited="isVisited" class="detail__globe" />
          <dl class="detail__meta">
            <div v-if="country.capital">
              <dt>Capital</dt>
              <dd>{{ country.capital }}</dd>
            </div>
            <div>
              <dt>Continent</dt>
              <dd>{{ continentName(country.continent) }}</dd>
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
        </section>

        <section class="detail__facts">
          <h3>Facts</h3>
          <ul>
            <li v-for="f in facts" :key="f.id">
              <span class="detail__tone">{{ toneLabel[f.tone] }}</span>
              <p>{{ f.text }}</p>
            </li>
          </ul>
          <p v-if="!facts.length" class="detail__empty">No facts yet for this one — check back soon.</p>
        </section>

        <p v-if="country.note" class="detail__note">{{ country.note }}</p>
      </template>

      <p v-else class="detail__empty">Unknown country code "{{ props.code }}".</p>
    </main>
  </div>
</template>

<style scoped>
.page {
  min-height: var(--visible-height);
  display: flex;
  flex-direction: column;
}

.detail {
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 1.25rem 1.25rem 3rem;
}

.detail__back {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.25rem;
  background: none;
  border: none;
  color: var(--color-accent-strong);
  cursor: pointer;
  padding: 0;
  margin-bottom: 0.75rem;
  font-size: 0.95rem;
  font-weight: 600;
}

.detail__header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  flex-wrap: wrap;
  margin-bottom: 1.25rem;
}

.detail__flag {
  font-size: 3rem;
  line-height: 1;
}

.detail__name {
  margin: 0;
  font-size: 2.1rem;
  line-height: 1.1;
}

.detail__official {
  margin: 0.2rem 0 0;
  color: var(--color-text-muted);
}

.detail__toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-left: auto;
  min-height: 2.6rem;
  border: 1px solid var(--color-accent);
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border-radius: 999px;
  padding: 0.5rem 1.15rem;
  cursor: pointer;
  font-weight: 600;
}

.detail__toggle:not(.detail__toggle--active):hover {
  background: var(--color-accent-hover);
  border-color: var(--color-accent-hover);
}

.detail__toggle--active {
  background: color-mix(in srgb, var(--color-accent) 14%, transparent);
  border-color: color-mix(in srgb, var(--color-accent) 40%, transparent);
  color: var(--color-accent-strong);
}

.detail__overview {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 1.5rem;
  align-items: center;
  padding: 1.25rem;
  margin-bottom: 1.75rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 16px;
}

.detail__globe {
  justify-self: center;
}

.detail__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem 1.25rem;
  margin: 0;
}

.detail__meta dt {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.detail__meta dd {
  margin: 0.15rem 0 0;
  font-size: 1.1rem;
  font-weight: 600;
}

.detail__facts h3 {
  margin: 0 0 0.75rem;
  font-size: 1.25rem;
}

.detail__facts ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.75rem;
}

.detail__facts li {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--color-accent);
  border-radius: 12px;
  padding: 0.9rem 1.1rem;
}

.detail__facts li p {
  margin: 0.3rem 0 0;
  font-size: 1.02rem;
  line-height: 1.5;
}

.detail__tone {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-accent-strong);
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

@media (max-width: 600px) {
  .detail__name {
    font-size: 1.6rem;
  }

  .detail__toggle {
    margin-left: 0;
    width: 100%;
    justify-content: center;
  }

  .detail__overview {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .detail__globe {
    max-width: 180px;
  }
}
</style>
