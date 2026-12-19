# Aster acceptance tracker

## V2 scorecard

V2 implementation · starting revision `334b0a8` · 19 December 2026 · [Requirements](benchmark.md) · [Test method](test-method.md)

The [architecture milestones](architecture.md) added camera and selection continuity, terrain transitions, two coastal watersheds and HDR lighting. The current generator is `aster-3.1` (estuary bank correction). The benchmark remains open.

| ID | Result | Finding and next check |
|---|---|---|
| C1 · Control | Partial | [Endpoint tests](../test/flight-controller.test.js), pause and pole tests pass. Clear and Storm reached 2 m and returned to orbit. The accelerated long route used 41 swaps. Continuous swept collision and velocity through every transition remain unverified. |
| C2 · Destination | Partial | [Controller tests](../test/target-controller.test.js) cover all four seeds and coordinate replay. Chrome confirmed a zoomed, off-center pick after resize. Oblique [elevated lake and river picks](../test/navigation.test.js) reproject within 0.01 px in the numerical test. More end-to-end browser visits are needed. |
| W1 · Terrain | Partial | All [High profiles](#current-ridge-measurements) meet 2 px at p95. Aster peaks at 2.50 px. A near-field transition blends triangles, roots and collision. Analytic-to-mesh shoreline motion and distant ridge motion still need fixed-pose edge comparisons. |
| W2 · Geography | Partial | [Two catchments on each reference seed](../test/inland-water.test.js), downhill tributaries, lake, outlet and confluence. Four Aster probes meet the 5 cm replacement tolerance. Aster 3.1 removes artificial offshore banks from the local mesh. Orbital-to-local shoreline agreement, full river journeys and independent visual review are outstanding. |
| V1 · Sky and light | Partial | HDR composition, fallback, exposure controls, glow and terrain shadows run in Chrome. Self-shadowing is local. Atmospheric absorption, shadow bias, twilight and night need further review. |
| V2 · Clouds and water | Partial | Depth-aware cloud filtering, cloud shadows and reflections, planet-fixed foam and ripples. Waves remain normal perturbations. Flowing channels and displaced silhouettes are missing. Some repeated wave fronts remain visible. |
| V3 · Foreground | Partial | Wind phase follows persistent cells. Roots follow near-field interpolation and climate includes drainage and ridge exposure. Canopy shapes repeat and bare foreground remains conspicuous. |
| E1 · Tour and UI | Partial | Low tour completed in real time. Pose and environment comparisons cover both regional transfers. Console tests include 320 × 400. Missing shots can still reuse the coast. |
| P1 · Display performance | Unverified | Low, Medium, High and Ultra all lack distinct presented-frame measurements. Opt-in adaptive resolution is disabled in fixed-buffer runs. |
| P2 · Stability | Partial | The High Clear flight and walk runs returned tracked handles and allocated bytes to initial values. The 30-minute soak and full fault matrix are outstanding. |

## Estuary follow-up

The prior bank blend could lift seabed above sea level beyond the river mouth in both catchments of all four reference seeds. The correction keeps the river carve but removes bank uplift seaward of the mouth and eases it in over the first 600 m upstream. The new regression reproduces the uplift on `88b7574` and passes for all eight catchments after the correction; the full suite passes 86 tests. The matched High 1080p Mac comparison at Aster Reed shows the offshore strips removed from the **local terrain view**. The orbital approximation is unchanged. This is not a pass for fixed-pose shoreline agreement or same-landmark recognition.

## Verification runs (aster-3 baseline)

The development machine was an Apple M5 Mac on Darwin 27 arm64 with Node 26.14.0 and headless Chrome 159.0.8154.108 through ANGLE Metal. The final logic suite passed 85 tests. Implementation and verification took about 25 minutes of elapsed development time. Raw captures and logs stay in the ignored `evidence/` directory. The starting and latest views are in `baseline/` and `journey-final/` within that directory. This was a developer self-review. The runs used the four published seeds or Aster alone, without blind seeds or an independent reviewer.

- **Camera and picking.** The [journey smoke test](../tooling/journey-smoke.mjs) checked Escape at 44, 61.99, 62.01, 72, 84.49, 84.51, 94 and 101 seconds. The largest same-event eye difference was below 0.00001 m and all three axis differences were below 0.00001°. Clock, light, weather and exposure matched. A preliminary probe sampled after Playwright returned from Escape. Coasting could already have advanced the next frame. The final probe observes the key event synchronously. It also checked the marker within one CSS pixel on a viewport of 853 × 491 pixels.
- **Streaming.** [High controller run](../tooling/route-distance.mjs), Aster temperate forest, 50 ms steps, boosted motion and speed scale 6. A 1,001.30 m walk crossed 30 terrain replacements with a maximum eye correction below 0.000002 m. Two approximately 50 km flight legs crossed 11 replacements and returned within 4.36 m of the flight start. The fixture runs the actual terrain builder with no-op GL and synchronous idle work. In two Low Chrome walking samples the worker and staging took 367.5 and 382.3 ms to readiness, including 0.9 and 0.8 ms of main-thread upload work. Two samples cannot establish a latency distribution.
- **Water.** The [drainage tests](../test/inland-water.test.js) check 100 m main-channel steps and 50 m tributary steps on Reed and Vale. High triangles built in reverse ring order reproduced Aster lake, junction, fork and lower channel heights to within 5 cm from two frames. The [ripple check](../tooling/water-rebase.mjs) measured a maximum RMS difference below 3.6% of the wave signal on Low with two reframings per light and zero signal on dry land.
- **Visuals.** Matched High views at 1920 × 1080, DPR 1, include startup, ridge, forest, sea, cloud and terrain blend. The startup globe shows more distinct cloud masses after orbital filtering. Ocean reflections break up some straight bands. The ridge was hazy in both captures. A nearby trunk blocks the center of the forest view. Cloud and blend comparisons were inconclusive. The new Reed network, confluence and bank are separate world captures. An early candidate placed Reed in polar night on Aster, prompting a light term in outlet ranking. A forced 8-bit fallback also rendered a Low ocean view.
- **Tour and UI.** The [tour check](../tooling/tour-smoke.mjs) sampled 12 shots and nine interruptions and ran the full 116-second tour on Low at 640 × 400 CSS pixels. The [console check](../tooling/console-smoke.mjs) passed at 960 × 650, 375 × 667, 320 × 400 and 667 × 320.

### Recorded flights

Aster Automatic, High, fixed 1920 × 1080, 800 × 500 CSS viewport, DPR 1. Canvas recording and readback were enabled. The figures below measure requestAnimationFrame callback intervals. The [native procedure](test-method.md#native-performance) requires separate presentation evidence.

| Run | Descent p95 | Ascent p95 | Longest descent blend gap | Longest ascent blend gap |
|---|---:|---:|---:|---:|
| Clear with walking, lighting worktree | 16.8 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Storm, `89dc9b2` | 16.7 ms | 16.8 ms | 16.8 ms | 33.3 ms |
| Clear with walking, `298be55` | 16.7 ms | 16.7 ms | 116.6 ms | 16.8 ms |
| Clear with walking, startup pass preparation | 16.8 ms | 16.8 ms | 16.8 ms | 16.8 ms |

All four runs landed within 0.001 m of the 2 m clearance target and returned to 50,000 km. The first Clear recording has a sparse descent interval between 15,522 m and 15,286 m, so visual continuity there is inconclusive. The second Clear run reproduced a 116.6 ms gap on terrain entry. With the production startup preparation included in `5710cc0`, the longest blend gap in one repeat was 16.8 ms in both directions. The repeat had no callback gaps above 33.3 ms during descent or ascent. The effect on time to the first startup frame is unmeasured.

Three walking swaps at 4.7 m/s used staged props with zero refusals. At settled orbit the tracked GL buffer and texture requests totaled 47,952 and 33,958,592 bytes respectively before and after flight. These counts exclude driver overhead, browser memory and worker heap. Storm was a flight-only run. Recordings and JSON results are under `evidence/high-clear`, `evidence/high-storm`, `evidence/high-clear-final` and `evidence/high-clear-primed` in table order. The last run exercised the startup change before the elevated-water selection adjustment in the same commit.

## Current ridge measurements

High, 1080p, level camera 240 m above each frozen mountain site, lens 1.17. The [ridge probe](../tooling/ridge-error.mjs) supplies the same camera to the builder and the independent dense reference projection. Counts include all rings before culling.

| Seed | Height p95 / max (m) | Ridge p95 / max at 5 m (px) | Ridge p95 / max at 2.5 m (px) | Triangles |
|---|---:|---:|---:|---:|
| Aster | 3.13 / 32.93 | 0.74 / 2.50 | 0.74 / 2.50 | 271,808 |
| Voyager | 2.47 / 122.65 | 0.68 / 1.03 | 1.32 / 1.97 | 687,420 |
| Night | 3.17 / 75.46 | 0.87 / 1.55 | 0.85 / 1.61 | 452,242 |
| 123 | 2.51 / 40.99 | 0.71 / 1.00 | 0.74 / 1.00 | 495,080 |

## Terrain baseline

The [terrain probe](test-method.md#terrain-and-picking-probe) compares the active ring geometry with the procedural surface at 22,701 locations per seed. The projected ridge measurements use 61 columns of a 1080p camera over a 1–12 km depth interval. They estimate geometry error independently of clouds, shading and camera motion.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max |
|---|---:|---:|---:|---:|
| Aster | 85.34 m | 366.30 m | 35.89 px | 49.83 px |
| Voyager | 282.59 m | 646.98 m | 131.47 px | 160.97 px |
| Night | 91.10 m | 308.02 m | 41.41 px | 44.30 px |
| 123 | 169.75 m | 835.29 m | 41.47 px | 51.67 px |

The same High profiles on the M5 Mac after adaptive subdivision, measured with Node. The final column repeats the ridge test with half the 5 m sampling interval.

| Seed | Height error p95 | Height error max | Ridge error p95 | Ridge error max | Finer p95 |
|---|---:|---:|---:|---:|---:|
| Aster | 3.23 m | 39.36 m | 0.74 px | 2.50 px | 0.74 px |
| Voyager | 2.54 m | 122.65 m | 0.73 px | 1.21 px | 1.32 px |
| Night | 3.25 m | 75.46 m | 0.87 px | 1.55 px | 0.85 px |
| 123 | 2.60 m | 40.99 m | 0.99 px | 1.37 px | 0.98 px |

The 21 rings contain 237k–623k triangles before culling for these views. Voyager is sensitive to the sampling interval. Aster has one or more errors above 2 px. The test does not measure temporal stability or the orbital blend.
