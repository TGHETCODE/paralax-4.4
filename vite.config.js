import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// v4.0 Flagship: one build output (dist/index.html) holds JS + CSS inline,
// so the game opens directly from file:// as well as from a static server.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 4000
  }
})
