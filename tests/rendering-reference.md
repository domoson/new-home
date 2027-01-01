# Fixed-camera rendering evidence (real HouseScene)

This opt-in suite uses the normal Vite app, real movement and editing controls,
the actual Three.js canvas, and the development-only `window.__house` hooks.
It never uses source images, a second model, automatic golden-image replacement
or an external service. Node 22 + the repository lockfile + Playwright Chromium.

Example:

```sh
npx playwright install chromium
RENDER_QA_DIR=/tmp/buckenhof-before npm run test:e2e -- \
  --config=playwright.rendering.config.ts --project=desktop -g 'fixed cameras'
RENDER_QA_DIR=/tmp/buckenhof-after RENDER_QA_ENFORCE=1 npm run test:e2e -- \
  --config=playwright.rendering.config.ts --project=desktop -g 'local opaque door'
RENDER_QA_DIR=/tmp/buckenhof-after RENDER_QA_CAPTURE=stats npm run test:e2e -- \
  --config=playwright.rendering.config.ts --project=desktop -g 'rebuild geometry'
```

Set `RENDER_QA_ESSENTIAL=1` for only the two dining reference frames. Remove
it for all five reference cameras (summer 13:30) plus living/kitchen/dining at
23:00 including exact camera returns, then kitchen/dining at 08:00 with
lamps off for low morning sun. Set `RENDER_QA_VARIANT=e3.1` to repeat the
same camera definitions in E3.1 (inspect the poses for free sight). Run against the same variant, viewport,
DPR/browser, camera and lighting profile for meaningful image comparison.
The dedicated config fixes browser viewport to 1040×740 and DPR=1; use
that same config on both runs. Set RENDER_QA_CHROMIUM to a known Chromium
executable if Playwright’s default installation is unavailable. The current reference suite uses a fresh Sitznische profile and
the app's approved default (summer, Eiche natur, lamps auto, blinds raised,
furnished). The reference capture saves actual canvas size, camera position
(capsule center y=.9; eye at 1.65 m), yaw/pitch/FOV, UI hour/season/lamp/shade
values, opening poses, and solve/atlas/batches/draw/render-memory diagnostics.
No screenshots depict hidden menu controls: image capture reads the rendered
WebGL canvas only, with the development renderer's preserveDrawingBuffer flag.

- `read-pixels` is the tested default; it reads the default framebuffer, flips
  rows and encodes PNG in Node. `RENDER_QA_CAPTURE=data-url` is an alternative.
- On software drivers that stall when reading the framebuffer,
  `RENDER_QA_CAPTURE=stats` saves all metadata and still tests fixed-camera
  revisions/poses, but deliberately does **not** make a pixel-comparison claim.
  Metadata is persisted *before* readback; use `RENDER_QA_READBACK_MS` to change
  the bounded wait (default 180000 ms; first actual software readbacks took over a minute).
- Idle callbacks are accelerated on test runs, not ray/atlas computation.
  `RENDER_QA_REAL_IDLE=1` preserves scheduling. Neither option is a benchmark
  for a physical phone; software-WebGL timings are only diagnostic.
- On newer renderer builds the suite waits on accepted/displayed state revision,
  completed interpolation, GI pending false, contact atlas and static batches.
  Old baseline revisions lack a displayed/settled/blend diagnostic; the suite
  additionally requires the last real draw to have been quiet for 350 ms
  (both old blends take 240 ms). Fallback images are not silently accepted.
- The opaque tech door at x≈2.47/z≈3.16 is behind the dining reference camera,
  so it cannot change the image via direct visible movement. Record the first
  frame after the action, its actual GI pending/displayed state, and settled
  response. Compare the normalized dining ROI plus whole-image difference;
  visually verify the chosen ROI is unrelated before enforcing the 2% luma
  threshold. Revisit the door from the near hall camera to quantify actual
  affected surfaces. A fast worker may finish before a capture; metadata
  distinguishes transient vs settled rather than claiming a false transient.
- The actual UI rebuild test checks furniture on → off → shrink kitchen
  window by 5 cm → on, and detailed West selection, using exclusive window
  edit mode. It confirms the requested UI value persists and waits for a new
  scene/lighting solve rather than trusting stale old hooks. Exact independent
  GI grid/occluder oracle tests belong in the renderer's model-level unit suite.

A clean run writes PNG/JSON pairs plus comparison JSON. A stats-only run
writes JSON and null pixel deltas; preserve this distinction in release notes.

For the integrated final evidence, combine the two essential PNGs and a
camera-return + compatible opaque-door **stats-only** smoke in the same
live renderer, avoiding another expensive GPU startup/readback:
```sh
RENDER_QA_DIR=/tmp/buckenhof-after RENDER_QA_ESSENTIAL=1 RENDER_QA_AFTER_SMOKE=1 \
  npm run test:e2e -- --config=playwright.rendering.config.ts -g 'fixed cameras'
```
The last smoke records actual returned camera/revision, first changed
door frame and rapid final state, but no additional pixel comparison.
Run `-g 'rebuild geometry'` with `RENDER_QA_CAPTURE=stats` separately.
The same optional smoke visits the stair foot, terrace outside, OG gallery,
DG hall and north child room via the real walker and checks the actual
floor badge plus unchanged GI revision/local lamp selection. Set
`RENDER_QA_UPPER_PNG=dgNorth` to capture one additional actual nighttime DG
frame (all other extra poses remain stats-only); omit it to save GPU time.
