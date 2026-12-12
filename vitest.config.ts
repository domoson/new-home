import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Use the same ESM entry as Vite in the browser, not the legacy UMD bundle.
  resolve: { alias: { 'three-gpu-pathtracer': 'three-gpu-pathtracer/src/index.js' } },
  test: { include: ['src/**/*.test.ts'] },
})
