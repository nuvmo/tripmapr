<script setup lang="ts">
/** The Tripmapr wordmark with its tagline, linking home. Used in both headers. */
withDefaults(defineProps<{ tag?: 'h1' | 'div' }>(), { tag: 'div' });
</script>

<template>
  <router-link to="/" class="brand" aria-label="Tripmapr home">
    <component :is="tag" class="brand__mark">
      <span class="brand__name">Trip<span class="brand__name-accent">mapr</span></span>
      <span class="brand__tagline">where <em>ya</em> been?</span>
    </component>
  </router-link>
</template>

<style scoped>
.brand {
  color: inherit;
  text-decoration: none;
}

.brand__mark {
  margin: 0;
  /* Set explicitly: as a <div> it doesn't get the global h1 heading font. */
  font-family: var(--font-heading);
  font-weight: 600;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
  /* The tagline lines up with the right edge of the name; the pair stays centred. */
  align-items: flex-end;
  line-height: 1;
}

.brand__name {
  font-size: 1.85rem;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.brand__name-accent {
  color: var(--color-accent-strong);
}

.brand__tagline {
  margin-top: 0.3rem;
  font-family: var(--font-body, inherit);
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: 0.01em;
  color: var(--color-text-muted);
}

.brand__tagline em {
  font-style: italic;
  font-weight: 700;
  color: var(--color-accent-strong);
  /* The italic leans into the following space; give it a little back. */
  margin-right: 0.12em;
}

@media (max-width: 760px) {
  .brand__mark {
    padding: 0;
  }

  .brand__name {
    font-size: 1.35rem;
  }

  .brand__tagline {
    margin-top: 0.15rem;
    font-size: 0.7rem;
  }
}

@media (max-width: 340px) {
  .brand__name {
    font-size: 1.15rem;
  }

  .brand__tagline {
    font-size: 0.65rem;
  }
}
</style>
