import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 100000, modulePreload: false, chunkSizeWarningLimit: 950 },
})
