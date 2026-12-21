import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [vue()],
  // Served from a GitHub Pages project page at /tripmapr/ in production (repo nuvmo/tripmapr);
  // keep the dev server at root so the local workflow is unaffected.
  base: command === 'build' ? '/tripmapr/' : '/',
  server: {
    // Listen on the local network too, so the dev server can be opened on a phone
    // (e.g. to test iOS browsers) at http://<this machine's LAN IP>:5173.
    host: true,
  },
  build: {
    outDir: 'docs',
  },
}))
