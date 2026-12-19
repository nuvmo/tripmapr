import { createRouter, createWebHistory } from 'vue-router';
import Dashboard from '../views/Dashboard.vue';
import CountryDetail from '../views/CountryDetail.vue';
import ShareView from '../views/ShareView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'dashboard', component: Dashboard },
    { path: '/country/:code', name: 'country', component: CountryDetail, props: true },
    { path: '/share/:uid/:listId?', name: 'share', component: ShareView, props: true },
  ],
  scrollBehavior() {
    return { top: 0 };
  },
});

export default router;
