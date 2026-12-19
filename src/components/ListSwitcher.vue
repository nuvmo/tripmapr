<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { MAIN_LIST_ID, useVisitedStore } from '../stores/visited';

const visited = useVisitedStore();

type Mode = 'idle' | 'create' | 'rename' | 'confirm-delete';
const mode = ref<Mode>('idle');
const draftName = ref('');
const nameInput = ref<HTMLInputElement | null>(null);

async function startEditing(next: 'create' | 'rename') {
  mode.value = next;
  draftName.value = next === 'rename' ? visited.activeList.name : '';
  await nextTick();
  nameInput.value?.focus();
  nameInput.value?.select();
}

function submitName() {
  const name = draftName.value.trim();
  if (!name) return;
  if (mode.value === 'create') visited.createList(name);
  else if (mode.value === 'rename') visited.renameList(visited.activeListId, name);
  mode.value = 'idle';
}

function cancel() {
  mode.value = 'idle';
}

async function confirmDelete() {
  mode.value = 'idle';
  await visited.deleteList(visited.activeListId);
}

function onSelect(event: Event) {
  visited.setActiveList((event.target as HTMLSelectElement).value);
  mode.value = 'idle';
}
</script>

<template>
  <section class="lists" aria-label="Your lists">
    <form v-if="mode === 'create' || mode === 'rename'" class="lists__row" @submit.prevent="submitName">
      <input
        ref="nameInput"
        v-model="draftName"
        type="text"
        class="lists__input"
        maxlength="60"
        :placeholder="mode === 'create' ? 'New list name, e.g. Bucket list' : 'List name'"
        :aria-label="mode === 'create' ? 'New list name' : 'Rename list'"
        @keydown.esc="cancel"
      />
      <button type="submit" class="lists__icon-btn lists__icon-btn--primary" :disabled="!draftName.trim()" :title="mode === 'create' ? 'Create list' : 'Save name'">
        <FontAwesomeIcon icon="check" />
      </button>
      <button type="button" class="lists__icon-btn" title="Cancel" @click="cancel">
        <FontAwesomeIcon icon="xmark" />
      </button>
    </form>

    <div v-else-if="mode === 'confirm-delete'" class="lists__row lists__confirm" role="alert">
      <span class="lists__confirm-text">Delete <strong>{{ visited.activeList.name }}</strong>? This can't be undone.</span>
      <button type="button" class="lists__text-btn lists__text-btn--danger" @click="confirmDelete">Delete</button>
      <button type="button" class="lists__text-btn" @click="cancel">Cancel</button>
    </div>

    <div v-else class="lists__row">
      <select class="lists__select" :value="visited.activeListId" aria-label="Active list" @change="onSelect">
        <option v-for="list in visited.orderedLists" :key="list.id" :value="list.id">
          {{ list.name }} ({{ list.entries.length }})
        </option>
      </select>
      <button type="button" class="lists__icon-btn" title="Rename this list" @click="startEditing('rename')">
        <FontAwesomeIcon icon="pen" />
      </button>
      <button
        v-if="visited.activeListId !== MAIN_LIST_ID"
        type="button"
        class="lists__icon-btn"
        title="Delete this list"
        @click="mode = 'confirm-delete'"
      >
        <FontAwesomeIcon icon="trash" />
      </button>
      <button type="button" class="lists__icon-btn lists__icon-btn--primary" title="Create a new list" @click="startEditing('create')">
        <FontAwesomeIcon icon="plus" />
      </button>
    </div>
  </section>
</template>

<style scoped>
.lists__row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.lists__select,
.lists__input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: 8px;
  padding: 0.45rem 0.6rem;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 600;
}

.lists__icon-btn {
  flex-shrink: 0;
  width: 2.1rem;
  height: 2.1rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text-muted);
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.85rem;
}

.lists__icon-btn:hover {
  background: var(--color-land-hover);
  color: var(--color-text);
}

.lists__icon-btn--primary {
  border-color: var(--color-accent);
  color: var(--color-accent-strong);
}

.lists__icon-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.lists__confirm {
  flex-wrap: wrap;
  font-size: 0.85rem;
}

.lists__confirm-text {
  flex: 1 1 100%;
}

.lists__text-btn {
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  border-radius: 8px;
  padding: 0.35rem 0.8rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.lists__text-btn--danger {
  border-color: #c0392b;
  background: #c0392b;
  color: #fff;
}
</style>
