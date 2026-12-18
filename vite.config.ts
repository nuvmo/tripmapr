import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [vue()],
  // Served from a GitHub Pages project page at /where-have-you-been/ in production;
  // keep the dev server at root so the local workflow is unaffected.
  base: command === 'build' ? '/where-have-you-been/' : '/',
  build: {
    outDir: 'docs',
  },
}))
