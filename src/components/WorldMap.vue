<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { geoNaturalEarth1, geoPath, type GeoPath, type GeoProjection } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom as d3Zoom, zoomIdentity, zoomTransform, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { useVisitedStore } from '../stores/visited';
import { countries, type Country } from '../data/countries.generated';
import { loadCountryFeatures, topoKey } from '../lib/mapData';

const props = defineProps<{
  selectedCode: string | null;
  continentFilter: Set<string>;
  visitedCodes?: Set<string> | null;
}>();

const emit = defineEmits<{
  (e: 'select', code: string): void;
  (e: 'clear'): void;
}>();

const visited = useVisitedStore();

const byTopoId = new Map(countries.map((c) => [c.topoId, c] as const));

interface Shape {
  /** Unique per map feature: see featureKey(). */
  key: string;
  topoId: string;
  country: Country | null;
  d: string;
}

/**
 * Identity of one map feature. topoId alone isn't unique: Ashmore and Cartier Is.
 * shares Australia's 036, and keying by topoId made lookups return the reef for
 * Australia (fly-to aimed at the reef, and the 10m upgrade replaced mainland
 * Australia with the reef's outline). The name tells them apart in both 50m and 10m.
 */
function featureKey(f: any): string {
  return `${topoKey(f)}|${f.properties?.name ?? ''}`;
}



const shapes = ref<Shape[]>([]);
const hoveredId = ref<string | null>(null);
const loadError = ref(false);
const zoomScale = ref(1);
const highDetailLoaded = ref(false);

const VIEWBOX_WIDTH = 960;
const VIEWBOX_HEIGHT = 500;
const MIN_ZOOM = 1;
// Deep enough that microstates and small islands (Malta, Andorra, Monaco, San Marino,
// most Caribbean/Pacific islands) are comfortably clickable; at the old 8x limit most
// were under 3px across. Only Vatican City stays tiny, and it's reachable via search.
const MAX_ZOOM = 256;
// Each +/- button press doubles/halves the zoom, so the full range is 8 presses.
const ZOOM_STEP = 2;
// Past this zoom level we swap country borders for the 10m-resolution dataset.
const HIGH_DETAIL_ZOOM = 2.5;

const svgEl = ref<SVGSVGElement | null>(null);
const zoomGroup = ref<SVGGElement | null>(null);
let zoomBehavior: ZoomBehavior<SVGSVGElement, unknown> | null = null;
let projection: GeoProjection | null = null;
let pathGen: GeoPath | null = null;
let baseFeaturesByKey: Map<string, any> = new Map();
// Every feature currently drawn (50m, plus 10m-only extras once loaded), by featureKey.
const featuresByKey = new Map<string, any>();
// Bottom of the pannable area: Antarctica is left out of the fitted view (it's huge
// in this projection but rarely matters) yet stays reachable by panning down.
let panBottom = VIEWBOX_HEIGHT;
// Antarctica's ISO 3166-1 numeric code.
const ANTARCTICA_ID = '010';
// Deepest zoom used when flying to a country (deeper only by hand): keeps some context.
const FOCUS_MAX_ZOOM = 64;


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
    const features = await loadCountryFeatures('10m');
    const byKey = new Map(features.map((f) => [featureKey(f), f]));
    const upgraded = shapes.value.map((shape) => {
      const f = byKey.get(shape.key);
      const oldFeature = baseFeaturesByKey.get(shape.key);
      if (!f || !oldFeature || !isSaneUpgrade(oldFeature, f)) return shape;
      return { ...shape, d: pathGen!(f) ?? shape.d };
    });
    // A few small territories (Gibraltar, Tuvalu, U.S. Minor Outlying Is.) exist
    // only in the 10m data; add them now that it's loaded.
    const haveCountry = new Set(upgraded.map((s) => s.country?.code).filter(Boolean));
    for (const f of features) {
      const country = byTopoId.get(topoKey(f));
      if (!country || haveCountry.has(country.code)) continue;
      const [[x0, y0], [x1, y1]] = pathGen.bounds(f);
      if (x1 - x0 > VIEWBOX_WIDTH * 0.5 || y1 - y0 > VIEWBOX_HEIGHT * 0.5) continue; // corrupt geometry guard
      haveCountry.add(country.code);
      featuresByKey.set(featureKey(f), f);
      upgraded.push({ key: featureKey(f), topoId: topoKey(f), country, d: pathGen(f) ?? '' });
    }
    shapes.value = upgraded;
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
    const features = await loadCountryFeatures('50m');

    projection = geoNaturalEarth1().fitSize([VIEWBOX_WIDTH, VIEWBOX_HEIGHT], {
      type: 'FeatureCollection',
      features: features.filter((f) => topoKey(f) !== ANTARCTICA_ID),
    } as any);
    pathGen = geoPath(projection);
    baseFeaturesByKey = new Map(features.map((f) => [featureKey(f), f]));
    for (const [key, f] of baseFeaturesByKey) featuresByKey.set(key, f);
    const antarctica = features.find((f) => topoKey(f) === ANTARCTICA_ID);
    if (antarctica) panBottom = Math.max(VIEWBOX_HEIGHT, pathGen.bounds(antarctica)[1][1] + 8);

    shapes.value = features.map((f) => {
      const topoId = topoKey(f);
      return {
        key: featureKey(f),
        topoId,
        country: byTopoId.get(topoId) ?? null,
        d: pathGen!(f) ?? '',
      };
    });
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
        [VIEWBOX_WIDTH, panBottom],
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

/**
 * The area to fit when flying to a country: its largest landmass plus any sizeable
 * polygons close to it. Japan gets Hokkaido and Kyushu as well as Honshu; France
 * gets the mainland (and Corsica's neighbourhood) but not French Guiana; Australia
 * isn't pulled towards Ashmore and Cartier Is.
 */
function focusBounds(features: any[]): [[number, number], [number, number]] {
  const path = pathGen!;
  const polys: any[] = [];
  for (const f of features) {
    const g = f.geometry;
    if (g?.type === 'MultiPolygon') {
      for (const coordinates of g.coordinates) polys.push({ type: 'Polygon', coordinates });
    } else if (g) {
      polys.push(g);
    }
  }
  const main = polys.reduce((best, p) => (path.area(p) > path.area(best) ? p : best));
  const mainArea = path.area(main);
  let [[x0, y0], [x1, y1]] = path.bounds(main);
  const [mx, my] = path.centroid(main);
  const reach = 1.5 * Math.hypot(x1 - x0, y1 - y0);
  for (const p of polys) {
    if (p === main || path.area(p) < mainArea * 0.03) continue;
    const [px, py] = path.centroid(p);
    if (Math.hypot(px - mx, py - my) > reach) continue;
    const [[a0, b0], [a1, b1]] = path.bounds(p);
    x0 = Math.min(x0, a0);
    y0 = Math.min(y0, b0);
    x1 = Math.max(x1, a1);
    y1 = Math.max(y1, b1);
  }
  return [
    [x0, y0],
    [x1, y1],
  ];
}

/**
 * Bring a country into view, in the part of the map not covered by overlays
 * (the side panel on desktop; bottom sheets on phones).
 * - `zoom: true` (search / list picks): fly to the country and zoom to fit it.
 * - `zoom: false` (map clicks): keep the zoom, and only pan if the country is
 *   hidden behind an overlay.
 */
function focusCountry(code: string, obstructions: DOMRect[] = [], zoom = true) {
  if (!svgEl.value || !zoomBehavior || !pathGen) return;
  const features = shapes.value
    .filter((s) => s.country?.code === code)
    .map((s) => featuresByKey.get(s.key))
    .filter(Boolean);
  if (!features.length) return;

  // Visible part of the map on screen, after subtracting overlays.
  const svgRect = svgEl.value.getBoundingClientRect();
  let visLeft = svgRect.left;
  let visTop = svgRect.top;
  let visRight = svgRect.right;
  let visBottom = svgRect.bottom;
  for (const r of obstructions) {
    if (r.width === 0 || r.right <= svgRect.left || r.left >= svgRect.right) continue;
    if (r.bottom <= svgRect.top || r.top >= svgRect.bottom) continue;
    if (r.width < svgRect.width * 0.8) visRight = Math.min(visRight, r.left); // side panel
    else visBottom = Math.min(visBottom, r.top); // full-width bottom sheet
  }

  // Screen → viewBox units (the SVG letterboxes the viewBox: preserveAspectRatio meet).
  const s = Math.min(svgRect.width / VIEWBOX_WIDTH, svgRect.height / VIEWBOX_HEIGHT);
  const offX = svgRect.left + (svgRect.width - VIEWBOX_WIDTH * s) / 2;
  const offY = svgRect.top + (svgRect.height - VIEWBOX_HEIGHT * s) / 2;
  const clampX = (v: number) => Math.min(VIEWBOX_WIDTH, Math.max(0, v));
  const clampY = (v: number) => Math.min(VIEWBOX_HEIGHT, Math.max(0, v));
  const vx0 = clampX((visLeft - offX) / s);
  const vx1 = clampX((visRight - offX) / s);
  const vy0 = clampY((visTop - offY) / s);
  const vy1 = clampY((visBottom - offY) / s);
  const visW = Math.max(vx1 - vx0, 1);
  const visH = Math.max(vy1 - vy0, 1);

  const [[x0, y0], [x1, y1]] = focusBounds(features);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;

  const current = zoomTransform(svgEl.value);
  let k = current.k;
  if (zoom) {
    const fit = 0.55 / Math.max((x1 - x0) / visW, (y1 - y0) / visH, 1e-6);
    k = Math.min(FOCUS_MAX_ZOOM, Math.max(MIN_ZOOM, fit));
  } else {
    // Only pan when the country's centre is outside the visible area.
    const sx = current.k * cx + current.x;
    const sy = current.k * cy + current.y;
    const margin = 12;
    if (sx > vx0 + margin && sx < vx1 - margin && sy > vy0 + margin && sy < vy1 - margin) return;
  }

  const tx = (vx0 + vx1) / 2 - k * cx;
  const ty = (vy0 + vy1) / 2 - k * cy;
  select(svgEl.value)
    .transition()
    .duration(zoom ? 750 : 450)
    .call(zoomBehavior.transform, zoomIdentity.translate(tx, ty).scale(k));
}

defineExpose({ focusCountry });

function isVisited(code: string | null) {
  if (!code) return false;
  if (props.visitedCodes) return props.visitedCodes.has(code);
  return visited.isVisited(code);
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

const selectedShapes = computed(() =>
  props.selectedCode ? shapes.value.filter((s) => s.country?.code === props.selectedCode) : [],
);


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
          v-for="(shape, i) in shapes"
          :key="`${shape.topoId}-${i}`"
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


        <!--
          The selected outline is drawn again on top of everything: on the shape
          itself, neighbours painted later would cover half the stroke on some
          borders, making the outline look patchy.
        -->
        <path
          v-for="(shape, i) in selectedShapes"
          :key="`selected-${shape.topoId}-${i}`"
          :d="shape.d"
          class="country-outline"
          aria-hidden="true"
        />
      </g>
    </svg>

    <div class="map-zoom" role="group" aria-label="Map zoom controls">
      <button
        type="button"
        class="map-zoom__btn"
        :disabled="zoomScale >= MAX_ZOOM"
        aria-label="Zoom in"
        @click="zoomBy(ZOOM_STEP)"
      >
        <FontAwesomeIcon icon="plus" />
      </button>
      <button
        type="button"
        class="map-zoom__btn"
        :disabled="zoomScale <= MIN_ZOOM"
        aria-label="Zoom out"
        @click="zoomBy(1 / ZOOM_STEP)"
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
  /* A darker edge as well as the fill, so visited isn't signalled by colour alone. */
  stroke: var(--color-accent-strong);
  stroke-width: 0.9;
}

/* A selected country you haven't visited gets a light accent tint, not just an outline. */
.country-shape--selected:not(.country-shape--visited) {
  fill: color-mix(in srgb, var(--color-accent) 30%, var(--color-land));
}

.country-shape--visited:hover,
.country-shape--visited:focus-visible {
  fill: var(--color-accent-hover);
}

.country-outline {
  fill: none;
  stroke: var(--color-accent-strong);
  stroke-width: 1.5;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}






.country-shape--dimmed {
  opacity: 0.25;
}

.country-shape--unavailable {
  fill: var(--color-land-unavailable);
  cursor: default;
  pointer-events: none;
}

.map-zoom {
  position: absolute;
  top: 0.75rem;
  /* Parent can set --map-right-inset to keep the controls clear of an overlay panel. */
  right: calc(0.75rem + var(--map-right-inset, 0px));
  transition: right 200ms ease;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.map-zoom__btn {
  width: 2.25rem;
  height: 2.25rem;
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

@media (pointer: coarse) {
  .map-zoom__btn {
    width: 2.75rem;
    height: 2.75rem;
  }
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
  bottom: 0.75rem;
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
