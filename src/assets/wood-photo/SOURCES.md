# Photographic interior wood atlas credits (CC0)

All original scans are from Poly Haven, explicitly released under [CC0 1.0](https://polyhaven.com/license). The graded JPEG atlases here are derivatives of those source scans, not screenshots or images of the house:

- Dimitrios Savva, [Wood Floor](https://polyhaven.com/a/wood_floor), diffuse / normal GL / roughness: actual photographic hardwood board faces, rearranged in 195 mm wide staggered installed floorboards, 3.12 × 6.4 m repeat. Neutral matte natural-oak colour grading, relief intensity and roughness adjusted for oiled flooring.
- Dimitrios Savva, [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), diffuse: continuous face cropped for solid oak furniture and stair treads.
- Charlotte Baglioni, [Hinoki Planks](https://polyhaven.com/a/hinoki_planks), diffuse: pale colour-graded photographed conifer (Hinoki is a visual proxy for spruce, not a confirmed spruce species sample), 150 mm lining-board layout and separate continuous beam face. Matte finish simulated without using the original satin gloss.

The published 1K files were retrieved from Poly Haven's asset-file API, hash-verified; compressed and arranged into small self-contained JPEGs encoded in `*.b64` text chunks. No network request to Poly Haven is made by the deployed app. No additional GPU draw passes; existing physically based materials sample these maps. `src/woodPhotos.ts` retains procedural fallback when loading/decoding is unavailable. The source wood swatches are visual approximations rather than a binding colour match to the builder's samples.

The stair finish uses the same bundled oak solid photograph at its decoded native 256 × 768 resolution; 72% of its sRGB colour variation remains. Its compatible shallow tangent-space relief and roughness maps are derived deterministically from the high-pass luminance of that scan rather than from a different wood. These are conservative appearance approximations, not measured PBR channels. The subtle end-grain material is generated procedurally. All textures remain local.

The four user-selectable oak floor finishes use this same seamless photographed
oak plank atlas, with the original 19.5 cm board scale/normal/roughness maps.
The white-oiled, sand-oiled and smoked colours are approximate pixel grades
of its existing colour map, not separate manufacturer samples. The small
preview JPEGs in `../oak-floor-swatches/` are crops of these same grades.
