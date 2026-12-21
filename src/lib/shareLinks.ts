import type { LocationQuery, RouteLocationRaw } from 'vue-router';

/**
 * Share links live on the home URL's query string: /tripmapr/?share=<uid>&list=<listId>.
 *
 * Why not a path like /tripmapr/share/<uid>? GitHub Pages has no rewrites, so any such
 * path is answered by 404.html with an HTTP 404, and link-preview services (Slack,
 * iMessage, WhatsApp, Facebook…) discard 404 responses and show no preview. The home URL
 * returns 200 with the Open Graph tags from index.html.
 */
export interface ShareTarget {
  uid: string;
  /** Omitted for the main list. */
  listId?: string;
}

const first = (v: LocationQuery[string] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** The shared list a home-URL query points at, if any. */
export function shareTargetFromQuery(query: LocationQuery): ShareTarget | null {
  const uid = first(query.share);
  if (!uid) return null;
  const listId = first(query.list);
  return listId ? { uid, listId } : { uid };
}

/** Router location for a shared list (resolve it with router.resolve to get a URL). */
export function shareLocation({ uid, listId }: ShareTarget): RouteLocationRaw {
  return { path: '/', query: listId ? { share: uid, list: listId } : { share: uid } };
}
