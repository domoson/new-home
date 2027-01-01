# D3: bounded physical source correction at the real dining floor

D2's four-probe interpolation audit found no material improvement. D3 instead
computes **new incident-source samples** at the actual floor receiver, with
current aperture visibility, shade transmission, sun-bounce and lamp geometry,
and the actual opaque table/chair/bench meshes omitted by the simplified coarse
GI BVH. It is not a second diffuse layer, a light intensity boost, or ambient
occlusion painted onto furniture.

For each receiver, the existing solver's linear transported residual
`total - coarseDirect` is sampled at the identical same-room trilinear points.
The exact fine direct contribution (RGB and directional moment) replaces the
coarse direct term before encoding. The GPU's selected local light has its
exact corresponding incident scalar removed once, using stable source IDs
and C's current compact direct slots. Energy is clamped only after combining
the residual and direct term, using the same safety bound as the raster.
The local surface output replaces the raster with edge and validity confidence
rather than adding to it. The contact atlas continues to attenuate the
transported component; its attenuation is reduced proportionally to the
luminance fraction of the locally resolved direct contribution so the same
short furniture visibility is not counted twice. That fraction is a bounded
approximation, not a separate path-traced residual contact solution.

## CPU audit before runtime rollout

Reproduce the two actual furnished models, 10 cm sample grids, day and night:
```sh
GI_D3_AUDIT_OUTPUT=/tmp/d3.jsonl npx vitest run src/gi/surface-direct-audit.test.ts
```

The audit compares same-room coarse direct + the same transported residual
against exact direct with local opaque furniture + that residual, including
the corresponding selected GPU direct subtraction and directional response.
These are relative simulated brightness values, not real-world lux or image
perceptual scores.

| Metric | E3.1 | Sitznische |
|---|---:|---:|
| Actual floor texels | 675 | 648 |
| Actual selected opaque furniture triangles | 16,812 | 14,976 |
| Valid raster-supported samples | 675 | 648 |
| p95 relative directional response change, day | 26.9% | 38.8% |
| p95 relative directional response change, night | 55.0% | 56.6% |
| >10% change, day | 73.6% | 78.2% |
| >10% change, night | 98.7% | 95.2% |
| Median relative beneath table, day | −17.2% | −18.8% |
| Median relative beneath table, night | −52.7% | −55.3% |
| Additional visibility rays, day | 135,989 | 134,215 |
| Additional visibility rays, night | 39,347 | 35,061 |
| Audit CPU time, day (contended software) | 2.00 s | 1.06 s |
| Audit CPU time, night (contended software) | 0.48 s | 0.29 s |

The physical result is materially stronger than D2's 2–5% reweighting:
actual furniture blocks direct source visibility underneath the tabletop.
Only the direct term is altered; coarse transported light survives.

## Production implementation and constraints

- One bounded actual layout-specific east EG dining floor footprint, extended
  by 40 cm and smoothly faded over 26 cm. Nominal 15 cm mobile, 10 cm desktop;
  hard maximum 512 / 1024 samples, and 22,000 selected opaque triangles.
  If model complexity/budget/region coverage exceeds limits the optional
  patch is disabled. No patch if furniture hidden, no West-house changes.
- Static visibility of each fixed emitter sample is cached in the worker.
  A moving door/window frame is rechecked against the current dynamic BVH
  every solve. Sun-bounce emitter positions may change and are retraced.
  Static extra furniture BVH is built once per geometry worker revision.
- Surface result arrays travel atomically with the exact main worker revision
  (no independent surface worker or stale map). C's old-compatible display,
  local fallback, rapid-change freeze, decoded linear blend and exact
  submitted-lamp-ID direct-slot remapping are shared. Unsupported samples
  fade to the primary field. On optional failure/absence, confidence fades
  back rather than blacking out the image.
- Exactly one packed Float32 sampler, three RGBA texels per point for
  linear energy/validity, directional moment, direct slot scalars and
  resolved direct luminance. Manual bilinear sampling with texelFetch does
  not require optional float-linear filtering. Shader compile definition
  restricted to the real east slab top material (shared oak floor program),
  actual floor plane, matching region and patch bounds. Other surfaces
  compile without the extra sampler. A conservative texture-unit budget
  gate is used; competing optional aperture-specular feature is disabled on
  this floor when texture budget cannot safely support both.
- `gi.setSurfaceRefinement(false|true)` is an internal A/B test hook, not
  another user-facing rendering mode. It preserves geometry, sources,
  exposure, revision, camera and the existing contact atlas. Debug stats
  report actual enabled patch dimensions, validity, rays and CPU time.
- Further patches are not automatically enabled. This is not a substitute
  for the Techdemo's full dense surface-baked transport; it corrects incident
  source visibility only in one experimentally supported region. True dense
  reflected transport, wider room/furniture surfaces, or further specular
  refinements require separate measured work. Physical Android frame time is
  not implied by the CPU/Software-WebGL evidence.
