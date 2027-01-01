import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: ['index.html', 'licht.html'] } },
  plugins: [react()],
  optimizeDeps: { exclude: ['three-mesh-bvh/worker'] },
})
