# Vegetation draw batches

Tree, stone and grass instance data are grouped spatially within each preset density tier. Each preset is still a contiguous prefix, so the cached shadow pass still draws the same caster set without camera-dependent culling. The main view skips a batch only when its bounding sphere is wholly beyond the animation-safe range or view bound. Batches that intersect the per-vertex range cutoff use the previous shader path. The seed, instance transforms, renderer geometry and density thresholds are unchanged. The upload groups the same attributes into one existing buffer per kind.

The default High forest view lowered submitted vegetation geometry from 1,661,894 to 601,154 triangles. This trades three large draws for 167 smaller partial draws. It does not imply that the GPU used fewer resources everywhere. Packing adds work when a landing patch changes; check that cost independently from steady draws.

To reproduce the fixed-pose comparison, run `PLANET_EVIDENCE=/tmp/aster-prop-candidate node tooling/prop-batch-views.mjs`. Use the same harness on the parent revision with a different output directory. It takes six paused poses, including reduced density, maximum wind, Low and Medium presets, and an orbital control. It saves one raw RGBA buffer and 12 readback-fenced draw samples per pose after three warm-ups. Match starting camera, seed and framebuffer, then compare the raw buffers. The timings include explicit readback and are not GPU timers, real-time cadence, or native FPS.

## Verification

Linux Chromium/SwiftShader, with the High forest buffer at 520 × 340: the M38 parent and the grouped build produced byte-identical output for all six poses. Steady forest draw plus synchronous readback had median 369 ms on the last parent repeat and 250 ms on the final candidate. Earlier parent repeats gave 408–413 ms; two prototype repeats gave 252–263 ms. The empty orbital control was unchanged within the run spread (about 49–52 ms). These are fixed software draws, not presented-frame timings.

Two separate four-swap normal walking runs (420 × 270 viewport, Low/Clear, about 4.7 m/s) remained 2 m above terrain with no omitted samples. The candidate's maximum eye adjustment was 5.4 cm. Commit-through-props medians were 2.5 ms on the parent and 4.3 ms on the candidate; both runs included one fallback and three staged swaps. The replacement path is not necessarily faster, and the small sample does not characterize stalls.
