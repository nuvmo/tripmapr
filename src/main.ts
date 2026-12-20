import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome';
import '@fontsource-variable/plus-jakarta-sans';
// Real italics (e.g. the logo tagline's "ya"); without this the browser fakes a slant.
import '@fontsource-variable/plus-jakarta-sans/wght-italic.css';
import '@fontsource-variable/space-grotesk';
import './lib/icons';
import './style.css';
import App from './App.vue';
import router from './router';

createApp(App)
  .use(createPinia())
  .use(router)
  .component('FontAwesomeIcon', FontAwesomeIcon)
  .mount('#app');
