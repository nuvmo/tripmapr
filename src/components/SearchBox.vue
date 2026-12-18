<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { searchCountries } from '../lib/search';
import type { Country } from '../data/countries.generated';

const emit = defineEmits<{
  (e: 'pick', country: Country): void;
}>();

const query = ref('');
const isOpen = ref(false);
const activeIndex = ref(-1);
const inputEl = ref<HTMLInputElement | null>(null);

const results = computed(() => searchCountries(query.value));

function onInput() {
  isOpen.value = query.value.trim().length > 0;
  activeIndex.value = results.value.length ? 0 : -1;
}

function pick(country: Country) {
  emit('pick', country);
  query.value = '';
  isOpen.value = false;
  activeIndex.value = -1;
  nextTick(() => inputEl.value?.focus());
}

function onKeydown(ev: KeyboardEvent) {
  if (!isOpen.value || results.value.length === 0) return;

  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % results.value.length;
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    activeIndex.value = (activeIndex.value - 1 + results.value.length) % results.value.length;
  } else if (ev.key === 'Enter') {
    ev.preventDefault();
    const chosen = results.value[activeIndex.value] ?? results.value[0];
    if (chosen) pick(chosen);
  } else if (ev.key === 'Escape') {
    isOpen.value = false;
  }
}

function onBlur() {
  // Delay so a click on a result registers before the list closes.
  setTimeout(() => {
    isOpen.value = false;
  }, 150);
}
</script>

<template>
  <div class="search">
    <label for="country-search" class="visually-hidden">Search for a country</label>
    <input
      id="country-search"
      ref="inputEl"
      v-model="query"
      type="text"
      placeholder="Search countries you've visited… (try “Holland” or “Côte d'Ivoire”)"
      autocomplete="off"
      role="combobox"
      :aria-expanded="isOpen"
      aria-controls="country-search-results"
      :aria-activedescendant="activeIndex >= 0 ? `result-${activeIndex}` : undefined"
      class="search__input"
      @input="onInput"
      @keydown="onKeydown"
      @focus="onInput"
      @blur="onBlur"
    />

    <ul
      v-if="isOpen && results.length"
      id="country-search-results"
      role="listbox"
      class="search__results"
    >
      <li
        v-for="(country, i) in results"
        :id="`result-${i}`"
        :key="country.code"
        role="option"
        :aria-selected="i === activeIndex"
        class="search__result"
        :class="{ 'search__result--active': i === activeIndex }"
        @mousedown.prevent="pick(country)"
      >
        <span class="search__flag">{{ country.flagEmoji }}</span>
        <span>{{ country.name }}</span>
      </li>
    </ul>

    <p v-else-if="isOpen && query.trim()" class="search__empty">
      No country matches "{{ query }}".
    </p>
  </div>
</template>

<style scoped>
.search {
  position: relative;
  width: 100%;
}

.search__input {
  width: 100%;
  padding: 0.75rem 1rem;
  font-size: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface);
  color: var(--color-text);
}

.search__input:focus {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

.search__results {
  position: absolute;
  z-index: 10;
  top: calc(100% + 0.25rem);
  left: 0;
  right: 0;
  margin: 0;
  padding: 0.25rem;
  list-style: none;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
  max-height: 320px;
  overflow-y: auto;
}

.search__result {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.55rem 0.7rem;
  border-radius: 8px;
  cursor: pointer;
}

.search__result--active,
.search__result:hover {
  background: var(--color-bg);
}

.search__flag {
  font-size: 1.2rem;
}

.search__empty {
  position: absolute;
  top: calc(100% + 0.25rem);
  left: 0;
  right: 0;
  margin: 0;
  padding: 0.75rem 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 10px;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}
</style>
