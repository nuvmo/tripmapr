<script setup lang="ts">
import { ref } from 'vue';

/**
 * The left sidebar on desktop. On phones (≤760px) it becomes a bottom sheet over a
 * full-screen map: collapsed it shows a "peek" (handle + the top of the content, e.g.
 * search and the headline stat); tap or swipe the handle, or focus anything inside,
 * to expand it.
 */
const expanded = defineModel<boolean>('expanded', { default: false });

defineProps<{ label: string }>();

let startY: number | null = null;

function onPointerDown(ev: PointerEvent) {
  startY = ev.clientY;
}

function onPointerUp(ev: PointerEvent) {
  if (startY === null) return;
  const dy = ev.clientY - startY;
  startY = null;
  if (Math.abs(dy) < 10) expanded.value = !expanded.value; // a tap
  else expanded.value = dy < 0; // swipe up expands, down collapses
}

const sheetEl = ref<HTMLElement | null>(null);

function onFocusIn(ev: FocusEvent) {
  // Ignore focus landing on the handle itself (that's handled as a tap).
  if ((ev.target as HTMLElement).closest('.sheet__handle')) return;
  if (window.matchMedia('(max-width: 760px)').matches) expanded.value = true;
}
</script>

<template>
  <aside
    ref="sheetEl"
    class="sidebar sheet"
    :class="{ 'sheet--expanded': expanded }"
    :aria-label="label"
    @focusin="onFocusIn"
  >
    <button
      type="button"
      class="sheet__handle"
      :aria-expanded="expanded"
      :aria-label="expanded ? `Collapse ${label}` : `Expand ${label}`"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="startY = null"
      @keydown.enter.prevent="expanded = !expanded"
      @keydown.space.prevent="expanded = !expanded"
    >
      <span class="sheet__grip" aria-hidden="true" />
    </button>
    <div class="sheet__content">
      <slot />
    </div>
  </aside>
</template>

<style scoped>
.sheet {
  width: 380px;
  flex-shrink: 0;
  overflow-y: auto;
  background: var(--color-surface);
  /* A card matching the map: same 1rem margin (the map area's own left padding
     supplies the gap between them) and the same 12px corners. */
  margin: 1rem 0 1rem 1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.sheet__content {
  min-height: 100%;
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.sheet__handle {
  display: none;
}

/* Never squash children (e.g. the stats card) to fit; the sheet scrolls instead. */
.sheet__content > :deep(*) {
  flex-shrink: 0;
}

@media (max-width: 760px) {
  .sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 12;
    width: auto;
    height: var(--drawer-peek);
    margin: 0;
    overflow: hidden;
    border: 1px solid var(--color-border);
    border-bottom: none;
    border-radius: 18px 18px 0 0;
    box-shadow: 0 -8px 24px rgb(0 0 0 / 0.12);
    display: flex;
    flex-direction: column;
    transition: height 250ms ease;
  }

  .sheet--expanded {
    height: min(calc(var(--visible-height) * 0.82), var(--sheet-max-height));
  }

  .sheet__handle {
    display: flex;
    flex-shrink: 0;
    justify-content: center;
    align-items: center;
    height: 1.75rem;
    border: none;
    background: none;
    cursor: grab;
    touch-action: none;
  }

  .sheet__grip {
    width: 2.75rem;
    height: 0.3rem;
    border-radius: 999px;
    background: var(--color-border);
  }

  .sheet__content {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    padding: 0.1rem 1rem calc(1.25rem + var(--safe-bottom));
    gap: 0.9rem;
  }

  .sheet--expanded .sheet__content {
    overflow-y: auto;
  }
}
</style>
