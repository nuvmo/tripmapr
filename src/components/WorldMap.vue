<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { geoNaturalEarth1, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import { feature } from 'topojson-client';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3Zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useVisitedStore } from '../stores/visited';
import { countries, type Country } from '../data/countries.generated';

const props = defineProps<{
  selectedCode: string | null;
  continentFilter: Set<string>;
}>();

const emit = defineEmits<{
  (e: 'select', code: string): void;
  (e: 'clear'): void;
}>();

const visited = useVisitedStore();

const byTopoId = new Map(countries.map((c) => [c.topoId, c] as const));

interface Shape {
  topoId: string;
  country: Country | null;
  d: string;
}

interface PhysicalShape {
  id: string;
  d: string;
}

const shapes = ref<Shape[]>([]);
const rivers = ref<PhysicalShape[]>([]);
const lakes = ref<PhysicalShape[]>([]);
const hoveredId = ref<string | null>(null);
const loadError = ref(false);
const zoomScale = ref(1);
const highDetailLoaded = ref(false);

const VIEWBOX_WIDTH = 960;
const VIEWBOX_HEIGHT = 500;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
// Past this zoom level we swap country borders for the 10m-resolution dataset
// and fade in rivers/lakes — both would just be noise at the world-view scale.
const HIGH_DETAIL_ZOOM = 2.5;

const svgEl = ref<SVGSVGElement | null>(null);
const zoomGroup = ref<SVGGElement | null>(null);
let zoomBehavior: ZoomBehavior<SVGSVGElement, unknown> | null = null;
let projection: GeoProjection | null = null;
let pathGen: GeoPath | null = null;
let baseFeaturesById: Map<string, any> = new Map();

const physicalOpacity = computed(() =>
  Math.min(1, Math.max(0, (zoomScale.value - 1.5) / (HIGH_DETAIL_ZOOM - 1.5))),
);

async function loadCountries(resolution: '50m' | '10m') {
  const res = await fetch(`${import.meta.env.BASE_URL}data/countries-${resolution}.json`);
  const topology = await res.json();
  const geojson = feature(topology, topology.objects.countries) as any;
  return geojson.features as any[];
}

async function loadPhysicalFeatures() {
  const res = await fetch(`${import.meta.env.BASE_URL}data/physical-features.json`);
  const data = await res.json();
  if (!pathGen) return;
  rivers.value = data.rivers.features.map((f: any, i: number) => ({
    id: `river-${i}`,
    d: pathGen!(f) ?? '',
  }));
  lakes.value = data.lakes.features.map((f: any, i: number) => ({
    id: `lake-${i}`,
    d: pathGen!(f) ?? '',
  }));
}

// world-atlas's 10m data has a handful of corrupt features (e.g. the Maldives)
// whose geometry spans almost the entire projection instead of their true
// extent. Reject a 10m swap whose bounding box is wildly bigger than the
// known-good 50m one rather than render that garbage over the whole map.
function isSaneUpgrade(oldFeature: any, newFeature: any): boolean {
  if (!pathGen) return false;
  const oldBounds = pathGen.bounds(oldFeature);
  const newBounds = pathGen.bounds(newFeature);
  const oldW = oldBounds[1][0] - oldBounds[0][0];
  const oldH = oldBounds[1][1] - oldBounds[0][1];
  const newW = newBounds[1][0] - newBounds[0][0];
  const newH = newBounds[1][1] - newBounds[0][1];
  const maxDimension = Math.max(newW, newH);
  if (maxDimension > VIEWBOX_WIDTH * 0.8) return false;
  const growthLimit = 25;
  if (newW > Math.max(oldW, 1) * growthLimit) return false;
  if (newH > Math.max(oldH, 1) * growthLimit) return false;
  return true;
}

async function upgradeToHighDetail() {
  if (highDetailLoaded.value || !pathGen) return;
  highDetailLoaded.value = true; // set eagerly so we don't fire twice while loading
  try {
    const features = await loadCountries('10m');
    const byId = new Map(features.map((f) => [String(f.id), f]));
    shapes.value = shapes.value.map((shape) => {
      const f = byId.get(shape.topoId);
      const oldFeature = baseFeaturesById.get(shape.topoId);
      if (!f || !oldFeature || !isSaneUpgrade(oldFeature, f)) return shape;
      return { ...shape, d: pathGen!(f) ?? shape.d };
    });
  } catch (err) {
    console.error('Failed to load high-detail map data', err);
    highDetailLoaded.value = false;
  }
}

watch(zoomScale, (scale) => {
  if (scale >= HIGH_DETAIL_ZOOM) upgradeToHighDetail();
});

onMounted(async () => {
  try {
    const features = await loadCountries('50m');

    projection = geoNaturalEarth1().fitSize([VIEWBOX_WIDTH, VIEWBOX_HEIGHT], {
      type: 'FeatureCollection',
      features,
    } as any);
    pathGen = geoPath(projection);
    baseFeaturesById = new Map(features.map((f) => [String(f.id), f]));

    shapes.value = features.map((f) => {
      const topoId = String(f.id);
      return {
        topoId,
        country: byTopoId.get(topoId) ?? null,
        d: pathGen!(f) ?? '',
      };
    });

    loadPhysicalFeatures();
  } catch (err) {
    console.error('Failed to load map data', err);
    loadError.value = true;
  }

  if (svgEl.value && zoomGroup.value) {
    const group = zoomGroup.value;
    zoomBehavior = d3Zoom<SVGSVGElement, unknown>()
      .scaleExtent([MIN_ZOOM, MAX_ZOOM])
      .translateExtent([
        [0, 0],
        [VIEWBOX_WIDTH, VIEWBOX_HEIGHT],
      ])
      .on('zoom', (event) => {
        const transform: ZoomTransform = event.transform;
        group.setAttribute('transform', transform.toString());
        zoomScale.value = transform.k;
      });

    const selection = select(svgEl.value).call(zoomBehavior);
    // Double-click already toggles a country via our own click handler;
    // d3's default dblclick-to-zoom would fight with that.
    selection.on('dblclick.zoom', null);
  }
});

function zoomBy(factor: number) {
  if (!svgEl.value || !zoomBehavior) return;
  select(svgEl.value).transition().duration(200).call(zoomBehavior.scaleBy, factor);
}

function zoomReset() {
  if (!svgEl.value || !zoomBehavior) return;
  select(svgEl.value).transition().duration(200).call(zoomBehavior.transform, zoomIdentity);
}

function isVisited(code: string | null) {
  return code ? visited.isVisited(code) : false;
}

function isDimmedByFilter(country: Country | null) {
  if (!country) return false;
  if (props.continentFilter.size === 0) return false;
  return !props.continentFilter.has(country.continent);
}

function onShapeClick(shape: Shape) {
  if (!shape.country) return;
  emit('select', shape.country.code);
}

function onShapeKeydown(ev: KeyboardEvent, shape: Shape) {
  if (!shape.country) return;
  if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault();
    onShapeClick(shape);
  }
}

const hoveredShape = computed(() =>
  shapes.value.find((s) => s.topoId === hoveredId.value && s.country),
);
</script>

<template>
  <div class="map-wrap">
    <svg
      ref="svgEl"
      :viewBox="`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`"
      role="img"
      aria-label="World map. Select a country to mark it visited and see facts about it."
      class="map-svg"
      @click.self="emit('clear')"
    >
      <g ref="zoomGroup">
        <path
          v-for="shape in shapes"
          :key="shape.topoId"
          :d="shape.d"
          :tabindex="shape.country ? 0 : -1"
          :role="shape.country ? 'button' : undefined"
          :aria-label="shape.country ? `${shape.country.name}${isVisited(shape.country.code) ? ', visited' : ''}` : undefined"
          :aria-pressed="shape.country ? isVisited(shape.country.code) : undefined"
          class="country-shape"
          :class="{
            'country-shape--visited': isVisited(shape.country?.code ?? null),
            'country-shape--selected': shape.country?.code === props.selectedCode,
            'country-shape--dimmed': isDimmedByFilter(shape.country),
            'country-shape--unavailable': !shape.country,
          }"
          @click="onShapeClick(shape)"
          @keydown="onShapeKeydown($event, shape)"
          @mouseenter="hoveredId = shape.topoId"
          @mouseleave="hoveredId = null"
          @focus="hoveredId = shape.topoId"
          @blur="hoveredId = null"
        />

        <g class="physical-layer" :style="{ opacity: physicalOpacity }" aria-hidden="true">
          <path v-for="l in lakes" :key="l.id" :d="l.d" class="lake-shape" />
          <path v-for="r in rivers" :key="r.id" :d="r.d" class="river-shape" />
        </g>
      </g>
    </svg>

    <div class="map-zoom" role="group" aria-label="Map zoom controls">
      <button
        type="button"
        class="map-zoom__btn"
        :disabled="zoomScale >= MAX_ZOOM"
        aria-label="Zoom in"
        @click="zoomBy(1.5)"
      >
        <FontAwesomeIcon icon="plus" />
      </button>
      <button
        type="button"
        class="map-zoom__btn"
        :disabled="zoomScale <= MIN_ZOOM"
        aria-label="Zoom out"
        @click="zoomBy(1 / 1.5)"
      >
        <FontAwesomeIcon icon="minus" />
      </button>
      <button
        type="button"
        class="map-zoom__btn map-zoom__btn--reset"
        :disabled="zoomScale === MIN_ZOOM"
        aria-label="Reset zoom"
        @click="zoomReset"
      >
        <FontAwesomeIcon icon="arrow-rotate-left" />
      </button>
    </div>

    <p v-if="loadError" class="map-error" role="alert">
      Couldn't load the map data. You can still search and use the country list below.
    </p>

    <div v-if="hoveredShape?.country" class="map-tooltip" aria-hidden="true">
      <span class="map-tooltip__flag">{{ hoveredShape.country.flagEmoji }}</span>
      <span class="map-tooltip__name">{{ hoveredShape.country.name }}</span>
      <span v-if="isVisited(hoveredShape.country.code)" class="map-tooltip__badge">Visited</span>
    </div>
  </div>
</template>

<style scoped>
.map-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
}

.map-svg {
  width: 100%;
  height: 100%;
  display: block;
  background: var(--color-ocean);
  border-radius: 12px;
}

.country-shape {
  fill: var(--color-land);
  stroke: var(--color-land-border);
  stroke-width: 0.5;
  vector-effect: non-scaling-stroke;
  cursor: pointer;
  transition: fill 120ms ease;
  outline: none;
}

.country-shape:hover,
.country-shape:focus-visible {
  fill: var(--color-land-hover);
}

.country-shape--visited {
  fill: var(--color-accent);
}

.country-shape--visited:hover,
.country-shape--visited:focus-visible {
  fill: var(--color-accent-hover);
}

.country-shape--selected {
  stroke: var(--color-accent-strong);
  stroke-width: 1.5;
}

.country-shape--dimmed {
  opacity: 0.25;
}

.country-shape--unavailable {
  fill: var(--color-land-unavailable);
  cursor: default;
  pointer-events: none;
}

.physical-layer {
  pointer-events: none;
  transition: opacity 200ms ease;
}

.lake-shape {
  fill: var(--color-ocean);
  stroke: none;
}

.river-shape {
  fill: none;
  stroke: var(--color-ocean);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.map-zoom {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.map-zoom__btn {
  width: 2rem;
  height: 2rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 8px;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.1);
}

.map-zoom__btn:hover:not(:disabled) {
  background: var(--color-bg);
}

.map-zoom__btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.map-zoom__btn--reset {
  font-size: 1rem;
  margin-top: 0.2rem;
}

.map-error {
  margin-top: 0.75rem;
  color: var(--color-warning);
  font-size: 0.9rem;
}

.map-tooltip {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  padding: 0.35rem 0.6rem;
  font-size: 0.9rem;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.15);
  pointer-events: none;
}

.map-tooltip__flag {
  font-size: 1.1rem;
}

.map-tooltip__badge {
  background: var(--color-accent);
  color: var(--color-accent-contrast);
  border-radius: 999px;
  padding: 0.1rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
}
</style>
