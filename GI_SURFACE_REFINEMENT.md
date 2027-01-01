# D2 decision — retain the validated contact patch for now

The corrected dynamic raster and the local contact atlas remain the production
solution. The optional direction-aware surface layer was evaluated on the
actual dining floor of both active layouts, at commit `bc3fa25` (D1).
Neither renderer, shader, geometry nor C's state-machine behavior was changed
for this experiment.

## Reproduction

```sh
GI_D2_AUDIT_OUTPUT=/tmp/d2.jsonl npx vitest run src/gi/surface-refinement-audit.test.ts
```

The test builds the full furnished house, uses the same opaque GI BVH and
mobile grid (70 cm), and constructs a 10 cm floor patch from actual dining
furniture bounds, including the 26 cm contact border. Candidate vectors start
6 cm above the floor (the production B2 first normal offset is 5.5 cm). Each
texel takes up to four nearest same-region probes with verified static sight,
short segment sampling in the actual room map, and rejection of any path
through conservative swept bounds of all EG movable openings. A sample with
fewer than two valid candidates is excluded, not forced into another room.

For summer at 13:30 with lamps off, and 23:00 with lamps on, the actual worker
solver is used. RGB energy is decoded into linear units. The candidate and
baseline sample the same field and subtract the matching selected GPU spot
direct contribution from the exact per-lamp worker array. Direction moments
are energy-weighted in this CPU comparison; the results are estimates of
the reweighting effect, not pixel or lux measurements. The baseline uses
B2's room-mean support fade. No extra light sources or transport are added.

## Results (software CPU; not phone timing)

| Metric | E3.1 | Sitznische |
|---|---:|---:|
| Eligible patch texels | 675 | 648 |
| At least two safe visible probes | 675 (100%) | 572 (88.3%) |
| Mean probe count, valid texels | 4 | 4 |
| Static sight rays | 2,700 | 3,399 |
| Candidates rejected by swept opening bounds | 0 | 260 |
| Mapping construction excluding existing BVH | 72 ms | 67 ms |
| Baseline sparse support (<0.19), valid detail texels | 0 | 0 |
| p95 absolute linear luma change, 13:30 | 0.082 | 0.097 |
| p95 relative linear luma change, 13:30 | 3.2% | 3.9% |
| p95 absolute linear luma change, 23:00 | 0.019 | 0.035 |
| p95 relative linear luma change, 23:00 | 2.0% | 4.8% |
| p95 direction-vector change, 13:30 | 0.011 | 0.023 |
| p95 direction-vector change, 23:00 | 0.014 | 0.028 |

An index/weight map using four Int32 and four Float32 values per texel would
consume about 21 KiB. A packed three-texel RGBA8 representation of the
refined irradiance, direction and local direct values would add about 8 KiB
(or ~16 KiB for 16-bit channels). The storage itself is modest. The cost
is in preserving exact source/slot association, linear interpolation and
validity through C's state transitions, plus an additional sampler, multiple
texture reads per visible texel and a separate lifecycle/update path. No
hardware mobile A/B or p95 frame measurement is available.

## Decision and next step

The existing raster already has full useful same-room support in the tested
floor patch. Reweighting the *same* coarse samples provides no new light
transport information and changes the p95 energy only around 2–5%. It even
loses 11.7% of the Sitznische patch when all movable-opening sweeps are excluded.
There is no physical ground-truth evidence that these small changes improve
the image, while introducing spatial transitions at those missing samples
and risks to C's validated stability. D1 already provides a separate high-density
contact patch using actual table/chair/bench support geometry exactly where
the visible refinement matters.

Do not ship an additional directional texture merely to satisfy an algorithm
description. Keep the existing renderer and tested contact patch. If a
different receiver (e.g. a reveal or stair junction) has demonstrably sparse
same-side probe support or a visually incorrect diffuse gradient, repeat
this audit there. A future candidate should use a bounded static index map
with same-side/segment visibility checks, dynamically update linear RGB,
energy-weighted direction and compact direct slots from C's actual displayed
field, replace the raster's local contribution (never add it), and fade to
the raster for unsupported texels. Enable only after side-by-side image and
real-device p95 tests establish an improvement.
