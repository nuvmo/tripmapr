<script setup lang="ts">
import PinMark from './PinMark.vue';

/**
 * The Tripmapr wordmark with its tagline, linking home. Used in both headers.
 * The dot of the "i" is a map pin (PinMark). Colours come from theme tokens, so
 * it works on dark (the always-dark header) and light backgrounds alike.
 */
withDefaults(defineProps<{ tag?: 'h1' | 'div' }>(), { tag: 'div' });
</script>

<template>
  <router-link to="/" class="brand" aria-label="Tripmapr home">
    <component :is="tag" class="brand__mark">
      <!-- Screen readers get plain text; the drawn wordmark uses a dotless ı + pin. -->
      <span class="visually-hidden">Tripmapr: where ya been?</span>
      <span class="brand__name" aria-hidden="true">
        <span class="brand__trip">Tr<span class="brand__i">ı<PinMark class="brand__pin" /></span>p</span><span class="brand__mapr">mapr</span>
      </span>
      <span class="brand__tagline" aria-hidden="true">where <em>ya</em> been?</span>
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
  padding: 0 1rem;
  /* Set explicitly: as a <div> it doesn't get the global h1 heading font. */
  font-family: var(--font-heading);
  font-weight: 600;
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
  color: var(--color-text);
}

/* "Trip" carries the meaning, so it takes the accent; "mapr" stays in the text colour. */
.brand__trip {
  color: var(--color-accent-strong);
}

/* The "i" is a pushpin: the font's dotless ı as the needle, with PinMark adding the
   rest of the needle and a round head (see PinMark.vue for the geometry). A hair of
   extra spacing keeps the head clear of the "r". */
.brand__i {
  position: relative;
  display: inline-block;
  margin: 0 0.02em;
}

.brand__pin {
  position: absolute;
  /* Centred on the ı stem (0.07–0.195em), from just below x-height (0.49em) up to 0.76em. */
  left: 0.1325em;
  bottom: 0.49em;
  width: 0.24em;
  height: 0.27em;
  transform: translateX(-50%);
}

.brand__tagline {
  margin-top: 0.3rem;
  font-family: var(--font-body, inherit);
  font-size: 0.82rem;
  font-weight: 500;
  letter-spacing: 0.01em;
  color: var(--color-text-muted);
}

/* A real italic (the wght-italic font file is loaded in main.ts), not a synthesised slant. */
.brand__tagline em {
  font-style: italic;
  font-weight: 700;
  color: var(--color-accent-strong);
}

@media (max-width: 760px) {
  .brand__mark {
    padding: 0;
  }

  .brand__name {
    font-size: 1.35rem;
    /* Tight tracking suits the 30px desktop size; it crowds at phone size. */
    letter-spacing: -0.015em;
  }

  .brand__tagline {
    margin-top: 0.25rem;
    font-size: 0.75rem;
  }
}

/* The very smallest phones: wordmark only. */
@media (max-width: 359px) {
  .brand__name {
    font-size: 1.2rem;
  }

  .brand__tagline {
    display: none;
  }
}
</style>
