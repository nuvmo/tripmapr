<script setup lang="ts">
/**
 * The pushpin that forms the "i" in the Tripmapr wordmark: a round head on the
 * letter's stem. In the wordmark only the top part is drawn (needle extension +
 * head), sitting on the font's own dotless ı so the stem weight matches exactly.
 *
 * Geometry is in hundredths of an em of Space Grotesk 700 (stem 0.125em wide,
 * x-height 0.5em; head 0.24em across with its top at 0.76em). The favicon and app
 * icon use a bolder version of the same pin, with a needle point (public/favicon.svg,
 * scripts/generate-brand-assets.mjs).
 */
</script>

<template>
  <!-- 24 wide × 27 tall: head (r=12) on a 12.5-wide needle down to x-height. -->
  <svg class="pin-mark" viewBox="0 0 24 27" aria-hidden="true" focusable="false">
    <rect x="5.75" y="12" width="12.5" height="15" />
    <circle class="pin-mark__head" cx="12" cy="12" r="12" />
  </svg>
</template>

<style scoped>
.pin-mark {
  display: block;
  fill: currentColor;
}

/* The head is a red pushpin; the needle keeps the letter's colour. */
.pin-mark__head {
  fill: var(--color-pin);
}
</style>
