<script setup lang="ts">
import type { Country } from '../data/countries.generated';
import FactCard from './FactCard.vue';
import CountryListView from './CountryListView.vue';

export type PanelTab = 'facts' | 'list';

defineProps<{
  open: boolean;
  tab: PanelTab;
  country: Country | null;
  /** Share page: no editing, visited state comes from `codes`. */
  readonly?: boolean;
  codes?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:open', open: boolean): void;
  (e: 'update:tab', tab: PanelTab): void;
  (e: 'select', code: string): void;
}>();

function openList() {
  emit('update:tab', 'list');
  emit('update:open', true);
}

function close() {
  emit('update:open', false);
}
</script>

<!--
  Overlays the right-hand side of its (position: relative) parent — the map area —
  so opening it never resizes the map. On phones it becomes a bottom sheet. While
  closed, it shows a small "All countries" launcher button instead.
-->
<template>
  <button v-if="!open" type="button" class="panel-launcher" @click="openList">
    <FontAwesomeIcon icon="list" />
    All countries
  </button>

  <Transition name="panel">
  <aside v-if="open" class="panel" :class="{ 'panel--fit': tab === 'facts' }" aria-label="Country facts and list" @keydown.esc="close">
    <header class="panel__header">
      <div class="panel__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="panel__tab"
          :class="{ 'panel__tab--active': tab === 'facts' }"
          :aria-selected="tab === 'facts'"
          @click="emit('update:tab', 'facts')"
        >
          Facts
        </button>
        <button
          type="button"
          role="tab"
          class="panel__tab"
          :class="{ 'panel__tab--active': tab === 'list' }"
          :aria-selected="tab === 'list'"
          @click="emit('update:tab', 'list')"
        >
          All countries
        </button>
      </div>
      <button type="button" class="panel__close" aria-label="Close panel" @click="close">
        <FontAwesomeIcon icon="xmark" />
      </button>
    </header>

    <div class="panel__body" :class="{ 'panel__body--list': tab === 'list' }" role="tabpanel">
      <template v-if="tab === 'facts'">
        <FactCard
          v-if="country"
          :country="country"
          :readonly="readonly"
          :visited="codes ? codes.includes(country.code) : undefined"
        />
        <p v-else class="panel__hint">
          Click a country on the map, or pick one from
          <button type="button" class="panel__link" @click="emit('update:tab', 'list')">the full list</button>,
          to see facts about it.
        </p>
      </template>
      <CountryListView
        v-else
        embedded
        :codes="codes"
        :readonly="readonly"
        :selected-code="country?.code ?? null"
        @select="emit('select', $event)"
      />
    </div>
  </aside>
  </Transition>
</template>

<style scoped>
.panel {
  position: absolute;
  top: 1rem;
  right: 1rem;
  bottom: 1rem;
  width: var(--panel-width);
  z-index: 5;
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.18);
  overflow: hidden;
}

.panel__header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.6rem 0.6rem 0.6rem 0.8rem;
  border-bottom: 1px solid var(--color-border);
}

/* A quiet segmented control, so the tabs don't compete with "Mark as visited". */
.panel__tabs {
  display: inline-flex;
  gap: 0.2rem;
  padding: 0.2rem;
  border-radius: 10px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
}

.panel__header > .panel__tabs {
  margin-right: auto;
}

.panel__tab {
  min-height: 2rem;
  border: none;
  background: none;
  color: var(--color-text-muted);
  border-radius: 7px;
  padding: 0.3rem 0.85rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.panel__tab:hover {
  color: var(--color-text);
}

.panel__tab--active {
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

.panel__close {
  flex-shrink: 0;
  width: 2.25rem;
  height: 2.25rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  color: var(--color-text-muted);
  border-radius: 8px;
  cursor: pointer;
  font-size: 1rem;
}

.panel__close:hover {
  background: var(--color-bg);
  color: var(--color-text);
}

/* On the Facts tab the panel shrinks to its content instead of a mostly-empty column. */
.panel--fit {
  bottom: auto;
  max-height: calc(100% - 2rem);
}

.panel__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 1rem;
}

.panel__body--list {
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.panel__body :deep(.fact-card) {
  border: none;
  padding: 0;
}

.panel__hint {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.panel__link {
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  color: var(--color-accent-strong);
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
}
.panel-launcher {
  position: absolute;
  right: 1.75rem;
  bottom: 1.75rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 999px;
  padding: 0.5rem 1rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.15);
}

.panel-launcher:hover {
  background: var(--color-bg);
}

.panel-enter-active,
.panel-leave-active {
  transition:
    transform 200ms ease,
    opacity 200ms ease;
}

.panel-enter-from,
.panel-leave-to {
  transform: translateX(1.5rem);
  opacity: 0;
}

@media (max-width: 760px) {
  .panel {
    position: fixed;
    top: auto;
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    height: min(calc(var(--visible-height) * 0.75), var(--sheet-max-height));
    border-radius: 16px 16px 0 0;
    border-bottom: none;
    z-index: 15;
  }

  .panel__body {
    padding-bottom: calc(1rem + var(--safe-bottom));
  }

  .panel--fit {
    height: auto;
    max-height: min(calc(var(--visible-height) * 0.75), var(--sheet-max-height));
  }

  /* Sit above the collapsed sidebar sheet (see SheetSidebar). */
  .panel-launcher {
    right: 1.5rem;
    bottom: calc(var(--drawer-peek, 0px) + 1rem);
  }

  .panel-enter-from,
  .panel-leave-to {
    transform: translateY(2rem);
  }
}
</style>
