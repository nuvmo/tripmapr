import { createRouter, createWebHistory } from 'vue-router';
import Dashboard from '../views/Dashboard.vue';
import CountryDetail from '../views/CountryDetail.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // `/?share=<uid>&list=<listId>` renders the shared list instead of the dashboard;
    // App.vue makes that switch (see src/lib/shareLinks.ts for why shares use the query).
    { path: '/', name: 'dashboard', component: Dashboard },
    { path: '/country/:code', name: 'country', component: CountryDetail, props: true },
    // Anything else (a mistyped or outdated link) goes to the map rather than a blank page.
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

export default router;
