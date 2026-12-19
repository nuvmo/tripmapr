import { feature } from 'topojson-client';

export type MapResolution = '50m' | '10m';

const cache = new Map<MapResolution, Promise<any[]>>();

/**
 * Country features for a map resolution, fetched once and shared by every map
 * on the page (the world map and the details page's locator globe).
 */
export function loadCountryFeatures(resolution: MapResolution): Promise<any[]> {
  let pending = cache.get(resolution);
  if (!pending) {
    pending = fetch(`${import.meta.env.BASE_URL}data/countries-${resolution}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((topology) => (feature(topology, topology.objects.countries) as any).features as any[]);
    // Let a failed load be retried rather than caching the failure.
    pending.catch(() => cache.delete(resolution));
    cache.set(resolution, pending);
  }
  return pending;
}

/**
 * Key linking a map feature to a country's `topoId`. Features with no ISO numeric
 * id (Kosovo, N. Cyprus, Somaliland, ...) are keyed by name; `String(f.id)` would
 * make them all "undefined" and indistinguishable. Must match generate-data.mjs.
 */
export function topoKey(f: any): string {
  return f.id != null ? String(f.id) : `name:${f.properties?.name}`;
}

/** The largest polygon of a (Multi)Polygon feature — e.g. mainland France, not French Guiana. */
export function largestPolygon(f: any, area: (g: any) => number): any {
  const geom = f.geometry;
  if (geom?.type !== 'MultiPolygon') return f;
  let best: any = f;
  let bestArea = -1;
  for (const coordinates of geom.coordinates) {
    const poly = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates } };
    const a = area(poly);
    if (a > bestArea) {
      bestArea = a;
      best = poly;
    }
  }
  return best;
}
