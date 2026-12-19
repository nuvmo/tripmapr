<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { geoCentroid, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { countries } from '../data/countries.generated';
import { largestPolygon, loadCountryFeatures, topoKey } from '../lib/mapData';

/** A small globe turned to face one country, with that country highlighted. */
const props = defineProps<{ code: string; visited?: boolean }>();

const SIZE = 240;
const features = ref<any[] | null>(null);
const failed = ref(false);

onMounted(async () => {
  try {
    features.value = await loadCountryFeatures('50m');
  } catch {
    failed.value = true;
  }
});

const view = computed(() => {
  const all = features.value;
  const country = countries.find((c) => c.code === props.code);
  if (!all || !country) return null;
  const targets = all.filter((f) => topoKey(f) === country.topoId);
  if (!targets.length) return null;

  // Centre on the main landmass across all the country's shapes, so France faces
  // Europe (not French Guiana) and Australia isn't centred on Ashmore and Cartier Is.
  const flat = geoPath();
  const area = (g: any) => flat.area(g);
  const main = targets
    .map((f) => largestPolygon(f, area))
    .reduce((best, poly) => (area(poly) > area(best) ? poly : best));
  const [lon, lat] = geoCentroid(main);

  const projection = geoOrthographic()
    .rotate([-lon, -lat])
    .translate([SIZE / 2, SIZE / 2])
    .scale(SIZE / 2 - 4)
    .clipAngle(90);
  const path = geoPath(projection);

  const highlight = targets.map((f) => path(f) ?? '').join(' ');
  // Countries that would be a speck on the globe get a ring so they can be found.
  const projectedArea = targets.reduce((sum, f) => sum + path.area(f), 0);
  const centre = projection([lon, lat]);

  return {
    sphere: path({ type: 'Sphere' } as any) ?? '',
    graticule: path(geoGraticule10()) ?? '',
    land: all.filter((f) => !targets.includes(f)).map((f) => path(f) ?? '').join(' '),
    highlight,
    ring: projectedArea < 40 && centre ? { x: centre[0], y: centre[1] } : null,
  };
});
</script>

<template>
  <figure class="locator">
    <svg
      v-if="view"
      :viewBox="`0 0 ${SIZE} ${SIZE}`"
      class="locator__svg"
      role="img"
      :aria-label="`Globe showing the location of ${countries.find((c) => c.code === code)?.name}`"
    >
      <path :d="view.sphere" class="locator__sphere" />
      <path :d="view.graticule" class="locator__graticule" />
      <path :d="view.land" class="locator__land" />
      <path :d="view.highlight" class="locator__highlight" :class="{ 'locator__highlight--visited': visited }" />
      <circle v-if="view.ring" :cx="view.ring.x" :cy="view.ring.y" r="10" class="locator__ring" />
    </svg>
    <div v-else class="locator__placeholder" aria-hidden="true">{{ failed ? 'Map unavailable' : '' }}</div>
  </figure>
</template>

<style scoped>
.locator {
  margin: 0;
  width: 100%;
  max-width: 240px;
  aspect-ratio: 1;
}

.locator__svg,
.locator__placeholder {
  width: 100%;
  height: 100%;
  display: block;
}

.locator__placeholder {
  border-radius: 50%;
  background: var(--color-ocean);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.locator__sphere {
  fill: var(--color-ocean);
  stroke: var(--color-border);
  stroke-width: 1;
}

.locator__graticule {
  fill: none;
  stroke: var(--color-land-border);
  stroke-opacity: 0.5;
  stroke-width: 0.5;
}

.locator__land {
  fill: var(--color-land);
  stroke: var(--color-land-border);
  stroke-width: 0.4;
}

.locator__highlight {
  fill: color-mix(in srgb, var(--color-accent) 55%, var(--color-land));
  stroke: var(--color-accent-strong);
  stroke-width: 1;
}

.locator__highlight--visited {
  fill: var(--color-accent);
}

.locator__ring {
  fill: none;
  stroke: var(--color-accent-strong);
  stroke-width: 2;
}
</style>
