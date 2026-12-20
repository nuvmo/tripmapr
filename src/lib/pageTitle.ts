import { onActivated, onBeforeUnmount, onDeactivated, onMounted, watch } from 'vue';

export const DEFAULT_TITLE = 'Tripmapr — where ya been?';

/**
 * Keep the browser tab title in step with the current page: "<title> · Tripmapr", or
 * the default when `getTitle` returns nothing. Safe inside <KeepAlive>: a cached page
 * whose data changes in the background (e.g. a share page's live listener) doesn't
 * overwrite the title of the page actually on screen.
 */
export function usePageTitle(getTitle: () => string | null | undefined) {
  let active = false;
  const apply = () => {
    if (!active) return;
    const title = getTitle();
    document.title = title ? `${title} · Tripmapr` : DEFAULT_TITLE;
  };
  const activate = () => {
    active = true;
    apply();
  };
  const deactivate = () => {
    active = false;
  };
  onMounted(activate);
  onActivated(activate);
  onDeactivated(deactivate);
  onBeforeUnmount(deactivate);
  watch(getTitle, apply);
}
