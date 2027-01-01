import { defineConfig } from '@playwright/test'

// Fixed geometry/camera pixel budget for reference comparisons only. Normal UI
// and mobile regression projects keep using playwright.config.ts.
const port=Number(process.env.RENDER_QA_PORT||5185)
const chromium=process.env.RENDER_QA_CHROMIUM
export default defineConfig({
  testDir:'./tests',
  testMatch:'rendering-reference.spec.ts',
  workers:1,
  timeout:900_000,
  expect:{timeout:120_000},
  use:{
    baseURL:`http://127.0.0.1:${port}`,
    deviceScaleFactor:1,
    screenshot:'off',
    launchOptions:{
      ...(chromium?{executablePath:chromium}:{}),
      args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage'],
    },
  },
  projects:[{name:'desktop',use:{viewport:{width:1040,height:740}}}],
  webServer:{
    command:`npm run dev -- --config vite.rendering.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url:`http://127.0.0.1:${port}`,reuseExistingServer:true,timeout:120_000,
  },
})
